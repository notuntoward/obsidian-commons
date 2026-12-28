import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import {
    createPdfHighlight,
    createPdfSquare,
    createPdfTextNote,
    deletePdfAnnotation,
    editPdfAnnotationContents,
    preflightPdfDirectEdit,
    readPdfHighlightSelectedText,
    recolorPdfHighlight,
} from '../src/pdf/direct-edit';
import {
    decodePDFRawStream, PDFArray, PDFContext, PDFDict, PDFDocument, PDFHexString, PDFName, PDFObjectParser,
    PDFNumber, PDFRawStream, PDFRef, PDFStreamWriter, PDFString, PDFXRefStreamParser,
} from '@cantoo/pdf-lib';

async function fixture(): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]);
    return pdf.save({ useObjectStreams: false });
}

function latin1(bytes: Uint8Array): string {
    return new TextDecoder('latin1').decode(bytes);
}

function bytesFromLatin1(value: string): Uint8Array {
    return Uint8Array.from(value, (character) => character.charCodeAt(0));
}

function replaceStartXref(bytes: Uint8Array, offset: number): Uint8Array {
    const source = latin1(bytes);
    const match = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(source);
    if (!match) throw new Error('Missing startxref');
    const start = match.index + match[0].indexOf(match[1]);
    return bytesFromLatin1(`${source.slice(0, start)}${offset}${source.slice(start + match[1].length)}`);
}

async function compressibleFixture(): Promise<{
    bytes: Uint8Array;
    streamNumber: number;
    members: number[];
    first: number;
    compressedLength: number;
}> {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]);
    for (let index = 0; index < 180; index++) {
        pdf.context.register(pdf.context.obj({
            Repeated: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
        }));
    }
    const bytes = await PDFStreamWriter.forContext(pdf.context, 50, true, 250).serializeToBuffer();
    const source = latin1(bytes);
    const xrefOffset = Number(Array.from(source.matchAll(/startxref\s+(\d+)/g)).at(-1)?.[1]);
    const xrefHeader = /^(\d+)\s+(\d+)\s+obj\b/.exec(source.slice(xrefOffset, xrefOffset + 64));
    if (!xrefHeader) throw new Error('Missing fixture xref stream');
    const xref = PDFObjectParser.forBytes(
        bytes.subarray(xrefOffset + xrefHeader[0].length), PDFContext.create(),
    ).parseObject();
    if (!(xref instanceof PDFRawStream)) throw new Error('Missing fixture xref stream data');
    const entries = PDFXRefStreamParser.forStream(xref).parseIntoContext();
    const compressedEntries = entries.filter((entry) => entry.inObjectStream);
    const streamNumber = compressedEntries[0]?.offset;
    const streamEntry = entries.find((entry) => entry.ref.objectNumber === streamNumber);
    if (!streamEntry) throw new Error('Missing fixture object-stream entry');
    const streamHeader = /^(\d+)\s+(\d+)\s+obj\b/.exec(source.slice(streamEntry.offset, streamEntry.offset + 64));
    if (!streamHeader) throw new Error('Missing fixture object stream');
    const stream = PDFObjectParser.forBytes(
        bytes.subarray(streamEntry.offset + streamHeader[0].length), PDFContext.create(),
    ).parseObject();
    if (!(stream instanceof PDFRawStream)) throw new Error('Missing fixture object stream data');
    return {
        bytes,
        streamNumber,
        members: compressedEntries.map((entry) => entry.ref.objectNumber),
        first: stream.dict.lookup(PDFName.of('First'), PDFNumber).asNumber(),
        compressedLength: stream.contents.length,
    };
}

async function replaceCompressedObjectsWithDirectObjects(
    bytes: Uint8Array,
    streamNumber: number,
    members: number[],
    options: { deleteStream?: boolean; leaveCompressed?: boolean } = {},
): Promise<Uint8Array> {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const source = latin1(bytes);
    const prev = Number(Array.from(source.matchAll(/startxref\s+(\d+)/g)).at(-1)?.[1]);
    const root = pdf.context.trailerInfo.Root;
    const size = pdf.context.trailerInfo.Size?.asNumber();
    if (!(root instanceof PDFRef) || size === undefined) throw new Error('Missing fixture trailer');
    let update = '\n';
    const offsets = new Map<number, number>();
    const updatedMembers = options.leaveCompressed ? [] : members;
    for (const objectNumber of [...updatedMembers, ...(options.deleteStream ? [] : [streamNumber])]) {
        offsets.set(objectNumber, bytes.length + update.length);
        const object = objectNumber === streamNumber ? 'null' : pdf.context.lookup(PDFRef.of(objectNumber, 0))?.toString();
        if (!object) throw new Error('Missing fixture compressed object');
        update += `${objectNumber} 0 obj\n${object}\nendobj\n`;
    }
    const xrefOffset = bytes.length + update.length;
    update += 'xref\n';
    for (const [objectNumber, offset] of offsets) {
        update += `${objectNumber} 1\n${String(offset).padStart(10, '0')} 00000 n \n`;
    }
    if (options.deleteStream) update += `${streamNumber} 1\n0000000000 00001 f \n`;
    update += `trailer\n<< /Size ${size} /Root ${root.toString()} /Prev ${prev} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    const updateBytes = bytesFromLatin1(update);
    const result = new Uint8Array(bytes.length + updateBytes.length);
    result.set(bytes);
    result.set(updateBytes, bytes.length);
    return result;
}

function damageCompressedXrefEntry(bytes: Uint8Array): Uint8Array {
    const source = latin1(bytes);
    const startXref = Array.from(source.matchAll(/startxref\s+(\d+)/g)).at(-1);
    if (!startXref) throw new Error('Missing startxref');
    const xrefOffset = Number(startXref[1]);
    const header = /^(\d+)\s+(\d+)\s+obj\b/.exec(source.slice(xrefOffset, xrefOffset + 64));
    if (!header) throw new Error('Missing xref stream object');
    const context = PDFContext.create();
    const stream = PDFObjectParser.forBytes(bytes.subarray(xrefOffset + header[0].length), context).parseObject();
    if (!(stream instanceof PDFRawStream)) throw new Error('Missing xref stream');
    const readNumbers = (array: PDFArray): number[] =>
        Array.from({ length: array.size() }, (_, index) => array.lookup(index, PDFNumber).asNumber());
    const widths = readNumbers(stream.dict.lookup(PDFName.of('W'), PDFArray));
    const indexArray = stream.dict.lookupMaybe(PDFName.of('Index'), PDFArray);
    const index = indexArray
        ? readNumbers(indexArray)
        : [0, stream.dict.lookup(PDFName.of('Size'), PDFNumber).asNumber()];
    const decoded = decodePDFRawStream(stream).decode();
    const [typeWidth, objectStreamWidth, generationWidth] = widths;
    if (typeWidth === undefined || objectStreamWidth === undefined || generationWidth === undefined) {
        throw new Error('Invalid xref stream field widths');
    }
    const readField = (offset: number, width: number): number =>
        Array.from(decoded.subarray(offset, offset + width)).reduce((value, byte) => value * 256 + byte, 0);
    const objectOffsets = new Map<number, number>();
    let cursor = 0;
    let compressedEntry: { objectStreamNumber: number; index: number; fieldOffset: number; width: number } | undefined;
    for (let range = 0; range < index.length; range += 2) {
        for (let entry = 0; entry < index[range + 1]; entry++) {
            const type = typeWidth === 0 ? 1 : readField(cursor, typeWidth);
            if (type === 2) {
                compressedEntry ??= {
                    objectStreamNumber: readField(cursor + typeWidth, objectStreamWidth),
                    index: readField(cursor + typeWidth + objectStreamWidth, generationWidth),
                    fieldOffset: cursor + typeWidth + objectStreamWidth,
                    width: generationWidth,
                };
            } else if (type === 1) {
                objectOffsets.set(index[range] + entry, readField(cursor + typeWidth, objectStreamWidth));
            }
            cursor += typeWidth + objectStreamWidth + generationWidth;
        }
    }
    if (!compressedEntry || compressedEntry.width === 0) {
        throw new Error('Fixture has no compressed-object xref entry');
    }
    const objectStreamOffset = objectOffsets.get(compressedEntry.objectStreamNumber);
    if (objectStreamOffset === undefined) throw new Error('Missing object stream xref entry');
    const objectStreamHeader = /^(\d+)\s+(\d+)\s+obj\b/.exec(source.slice(objectStreamOffset, objectStreamOffset + 64));
    if (!objectStreamHeader) throw new Error('Missing object stream object');
    const objectStream = PDFObjectParser.forBytes(
        bytes.subarray(objectStreamOffset + objectStreamHeader[0].length),
        PDFContext.create(),
    ).parseObject();
    if (!(objectStream instanceof PDFRawStream)) throw new Error('Missing object stream data');
    const objectCount = objectStream.dict.lookup(PDFName.of('N'), PDFNumber).asNumber();
    const invalidIndex = objectCount > 1
        ? (compressedEntry.index + 1) % objectCount
        : compressedEntry.index + 1;
    const damaged = decoded.slice();
    for (let index = 0; index < compressedEntry.width; index++) {
        const shift = (compressedEntry.width - index - 1) * 8;
        damaged[compressedEntry.fieldOffset + index] = (invalidIndex >> shift) & 0xff;
    }
    const compressed = deflateSync(damaged);
    const streamMatch = /\bstream\r?\n/.exec(source.slice(xrefOffset + header[0].length));
    if (!streamMatch) throw new Error('Missing xref stream data');
    const streamStart = xrefOffset + header[0].length + streamMatch.index + streamMatch[0].length;
    const streamEnd = streamStart + stream.contents.length;
    const objectPrefix = source.slice(xrefOffset, streamStart)
        .replace(/\/Length\s+\d+/, `/Length ${compressed.length}`);
    const prefix = bytesFromLatin1(objectPrefix);
    const damagedBytes = new Uint8Array(xrefOffset + prefix.length + compressed.length + bytes.length - streamEnd);
    damagedBytes.set(bytes.subarray(0, xrefOffset));
    damagedBytes.set(prefix, xrefOffset);
    damagedBytes.set(compressed, xrefOffset + prefix.length);
    damagedBytes.set(bytes.subarray(streamEnd), xrefOffset + prefix.length + compressed.length);
    return damagedBytes;
}

describe('PDF direct editing', () => {
    it('retrieves selected text independently of highlight comments', async () => {
        const result = await createPdfHighlight(await fixture(), {
            page: 1, rect: [30, 290, 220, 305],
            quads: [30, 305, 220, 305, 30, 290, 220, 290],
            selectedText: 'selected café', contents: 'comment', color: [1, 1, 0],
        });
        const edited = await editPdfAnnotationContents(result.bytes, result.id, 'changed');
        expect(await readPdfHighlightSelectedText(edited, result.id)).toBe('selected café');
        await expect(readPdfHighlightSelectedText(edited, '99999R')).rejects.toThrow('no longer exists');
    });

    it('keeps selected text separate from optional highlight comments', async () => {
        const original = await fixture();
        const highlight = await createPdfHighlight(original, {
            page: 1, rect: [30, 290, 220, 305],
            quads: [30, 305, 220, 305, 30, 290, 220, 290],
            selectedText: 'selected text', color: [1, 1, 0],
        });
        const pdf = await PDFDocument.load(highlight.bytes, { updateMetadata: false });
        const annotation = pdf.context.lookup(pdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(annotation.has(PDFName.of('Contents'))).toBe(false);
        expect(annotation.lookup(PDFName.of('HTMLPlusPlusSelectedText'), PDFHexString).decodeText()).toBe('selected text');
        expect(annotation.has(PDFName.of('Popup'))).toBe(false);

        const edited = await editPdfAnnotationContents(highlight.bytes, highlight.id, 'a real comment');
        const withComment = await PDFDocument.load(edited, { updateMetadata: false });
        const updated = withComment.context.lookup(withComment.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(updated.lookup(PDFName.of('Contents'), PDFHexString).decodeText()).toBe('a real comment');
        expect(updated.lookup(PDFName.of('HTMLPlusPlusSelectedText'), PDFHexString).decodeText()).toBe('selected text');
        const cleared = await editPdfAnnotationContents(edited, highlight.id, '');
        const clearedPdf = await PDFDocument.load(cleared, { updateMetadata: false });
        const clearedAnnotation = clearedPdf.context.lookup(clearedPdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(clearedAnnotation.has(PDFName.of('Contents'))).toBe(false);

        const explicit = await createPdfHighlight(original, {
            page: 1, rect: [30, 290, 220, 305],
            quads: [30, 305, 220, 305, 30, 290, 220, 290],
            contents: 'explicit comment', color: [1, 1, 0],
        });
        const explicitPdf = await PDFDocument.load(explicit.bytes, { updateMetadata: false });
        const explicitAnnotation = explicitPdf.context.lookup(explicitPdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(explicitAnnotation.lookup(PDFName.of('Contents'), PDFHexString).decodeText()).toBe('explicit comment');
        expect(await readPdfHighlightSelectedText(explicit.bytes, explicit.id)).toBeNull();
        const note = await createPdfTextNote(original, { page: 1, point: [50, 50], contents: 'explicit note' });
        const notePdf = await PDFDocument.load(note.bytes, { updateMetadata: false });
        const noteAnnotation = notePdf.context.lookup(notePdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(noteAnnotation.lookup(PDFName.of('Subtype'), PDFName)).toBe(PDFName.of('Text'));
        expect(noteAnnotation.lookup(PDFName.of('Contents'), PDFHexString).decodeText()).toBe('explicit note');
    });

    it('recolors only owned highlights and preserves their text and geometry', async () => {
        const result = await createPdfHighlight(await fixture(), {
            page: 1, rect: [30, 290, 220, 305],
            quads: [30, 305, 220, 305, 30, 290, 220, 290],
            selectedText: 'selected text', contents: 'comment', color: [1, 1, 0],
        });
        const recolored = await recolorPdfHighlight(result.bytes, result.id, [0.2, 0.4, 0.6]);
        const pdf = await PDFDocument.load(recolored, { updateMetadata: false });
        const annotation = pdf.context.lookup(pdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(annotation.lookup(PDFName.of('C'), PDFArray).asArray().map((n) => (n as PDFNumber).asNumber()))
            .toEqual([0.2, 0.4, 0.6]);
        expect(annotation.lookup(PDFName.of('Contents'), PDFHexString).decodeText()).toBe('comment');
        expect(annotation.lookup(PDFName.of('HTMLPlusPlusSelectedText'), PDFHexString).decodeText()).toBe('selected text');
        expect(annotation.lookup(PDFName.of('QuadPoints'), PDFArray).size()).toBe(8);
        const deleted = await deletePdfAnnotation(recolored, result.id);
        const reopened = await PDFDocument.load(deleted, { updateMetadata: false });
        expect(reopened.getPage(0).node.Annots()?.size() ?? 0).toBe(0);

        const foreign = await PDFDocument.create();
        const page = foreign.addPage();
        const ref = foreign.context.register(foreign.context.obj({
            Type: PDFName.of('Annot'), Subtype: PDFName.of('Highlight'), Rect: [10, 10, 30, 30],
            QuadPoints: [10, 30, 30, 30, 10, 10, 30, 10], AP: { N: {} },
        }));
        page.node.addAnnot(ref);
        await expect(recolorPdfHighlight(await foreign.save({ useObjectStreams: false }), `${ref.objectNumber}R`, [1, 0, 0]))
            .rejects.toThrow('appearance');
        const noAppearance = await PDFDocument.create();
        const barePage = noAppearance.addPage();
        const bareRef = noAppearance.context.register(noAppearance.context.obj({
            Type: PDFName.of('Annot'), Subtype: PDFName.of('Highlight'), Rect: [10, 10, 30, 30],
            QuadPoints: [10, 30, 30, 30, 10, 10, 30, 10],
        }));
        barePage.node.addAnnot(bareRef);
        await expect(recolorPdfHighlight(await noAppearance.save({ useObjectStreams: false }), `${bareRef.objectNumber}R`, [1, 0, 0]))
            .rejects.toThrow('owned appearance');

        const externallyChanged = await PDFDocument.load(result.bytes);
        const owned = externallyChanged.context.lookup(externallyChanged.getPage(0).node.Annots()!.get(0), PDFDict);
        const foreignStream = externallyChanged.context.register(externallyChanged.context.formXObject([], {
            BBox: [0, 0, 190, 15], Resources: {},
        }));
        owned.lookup(PDFName.of('AP'), PDFDict).set(PDFName.of('N'), foreignStream);
        await expect(recolorPdfHighlight(await externallyChanged.save({ useObjectStreams: false }), result.id, [1, 0, 0])
            .then(() => 'foreign appearance overwritten'))
            .rejects.toThrow('appearance');
    });

    it('recolors an owned square annotation without changing its bounds or contents', async () => {
        const square = await createPdfSquare(await fixture(), {
            page: 1, rect: [35, 150, 155, 210], contents: 'rectangle text', color: [1, 0, 0],
        });
        const recolored = await recolorPdfHighlight(square.bytes, square.id, [0.2, 0.4, 0.6]);
        const pdf = await PDFDocument.load(recolored, { updateMetadata: false });
        const annotation = pdf.context.lookup(pdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(annotation.lookup(PDFName.of('C'), PDFArray).asArray().map((n) => (n as PDFNumber).asNumber()))
            .toEqual([0.2, 0.4, 0.6]);
        expect(annotation.lookup(PDFName.of('Rect'), PDFArray).asArray().map((n) => (n as PDFNumber).asNumber()))
            .toEqual([35, 150, 155, 210]);
        expect(annotation.lookup(PDFName.of('Contents'), PDFHexString).decodeText()).toBe('rectangle text');
    });

    it('creates, edits and deletes supported annotations incrementally', async () => {
        const original = await fixture();
        const highlight = await createPdfHighlight(original, {
            page: 1,
            rect: [30, 290, 220, 305],
            quads: [30, 305, 220, 305, 30, 290, 220, 290],
            contents: 'highlight text',
            color: [1, 1, 0],
        });
        expect(highlight.bytes.subarray(0, original.length)).toEqual(original);

        const square = await createPdfSquare(highlight.bytes, {
            page: 1,
            rect: [35, 150, 155, 210],
            contents: 'rectangle text',
            color: [1, 0, 0],
        });
        const note = await createPdfTextNote(square.bytes, {
            page: 1,
            point: [200, 160],
            contents: 'sticky note',
        });
        const edited = await editPdfAnnotationContents(note.bytes, square.id, 'rectangle edited');
        const deleted = await deletePdfAnnotation(edited, square.id);
        const reopened = await PDFDocument.load(deleted, { updateMetadata: false });
        const annotations = reopened.getPage(0).node.Annots()?.asArray() ?? [];
        expect(annotations.filter((ref): ref is PDFRef => ref instanceof PDFRef).map((ref) => `${ref.objectNumber}R`)).not.toContain(square.id);
    });

    it('preflights an ordinary synthetic PDF and refuses damaged bytes', async () => {
        await expect(preflightPdfDirectEdit(await fixture())).resolves.toEqual({ ok: true });
        await expect(preflightPdfDirectEdit(new Uint8Array([37, 80, 68, 70]))).resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('edits PDFs with an unsigned AcroForm and leaves the form untouched', async () => {
        const empty = await PDFDocument.load(await fixture());
        empty.catalog.set(PDFName.of('AcroForm'), empty.context.obj({ Fields: [] }));
        await expect(preflightPdfDirectEdit(await empty.save())).resolves.toEqual({ ok: true });

        const filled = await PDFDocument.load(await fixture());
        const widget = filled.context.register(filled.context.obj({
            Type: PDFName.of('Annot'), Subtype: PDFName.of('Widget'), FT: PDFName.of('Tx'),
            T: PDFString.of('name'), V: PDFString.of('kept'), Rect: [40, 40, 140, 60],
        }));
        filled.getPage(0).node.addAnnot(widget);
        filled.catalog.set(PDFName.of('AcroForm'), filled.context.obj({ Fields: [widget] }));
        const original = await filled.save({ useObjectStreams: false });
        await expect(preflightPdfDirectEdit(original)).resolves.toEqual({ ok: true });

        const note = await createPdfTextNote(original, { page: 1, point: [200, 160], contents: 'form note' });
        expect(note.bytes.subarray(0, original.length)).toEqual(original);
        const reopened = await PDFDocument.load(note.bytes, { updateMetadata: false });
        const fields = reopened.catalog.lookup(PDFName.of('AcroForm'), PDFDict).lookup(PDFName.of('Fields'), PDFArray);
        expect(fields.asArray()).toEqual([widget]);
        const annots = reopened.getPage(0).node.Annots()!.asArray();
        expect(annots).toContain(widget);
        expect(annots.map((ref) => (ref as PDFRef).objectNumber)).toContain(Number(note.id.replace(/R.*$/, '')));
    });

    it('accepts classic, xref-stream, and incremental cross-reference chains', async () => {
        const classic = await fixture();
        const compressedPdf = await PDFDocument.create();
        compressedPdf.addPage([300, 400]);
        const xrefStream = await compressedPdf.save({ useObjectStreams: true });
        const incremental = await createPdfTextNote(classic, {
            page: 1,
            point: [100, 100],
            contents: 'incremental',
        });

        await expect(preflightPdfDirectEdit(classic)).resolves.toEqual({ ok: true });
        await expect(preflightPdfDirectEdit(xrefStream)).resolves.toEqual({ ok: true });
        await expect(preflightPdfDirectEdit(incremental.bytes)).resolves.toEqual({ ok: true });
    });

    it('accepts compressed object-stream headers longer than the compressed stream', async () => {
        const fixture = await compressibleFixture();
        expect(fixture.members.length).toBeGreaterThan(100);
        expect(fixture.first).toBeGreaterThan(fixture.compressedLength);
        await expect(preflightPdfDirectEdit(fixture.bytes)).resolves.toEqual({ ok: true });
    });

    it('accepts multiple incremental revisions on a compressed base', async () => {
        const fixture = await compressibleFixture();
        const first = await createPdfTextNote(fixture.bytes, {
            page: 1, point: [100, 100], contents: 'first revision',
        });
        const second = await createPdfTextNote(first.bytes, {
            page: 1, point: [120, 120], contents: 'second revision',
        });
        expect(second.bytes.subarray(0, first.bytes.length)).toEqual(first.bytes);
        await expect(preflightPdfDirectEdit(second.bytes)).resolves.toEqual({ ok: true });
    });

    it('validates old compressed entries against their own revision after stream replacement or deletion', async () => {
        const fixture = await compressibleFixture();
        for (const deleteStream of [false, true]) {
            const updated = await replaceCompressedObjectsWithDirectObjects(
                fixture.bytes, fixture.streamNumber, fixture.members, { deleteStream },
            );
            await expect(PDFDocument.load(updated, {
                forIncrementalUpdate: true, throwOnInvalidObject: true, updateMetadata: false, preserveXFA: true,
            })).resolves.toBeInstanceOf(PDFDocument);
            await expect(preflightPdfDirectEdit(updated)).resolves.toEqual({ ok: true });
        }
    });

    it('rejects replacing an object stream while current compressed entries still reference it', async () => {
        const fixture = await compressibleFixture();
        const updated = await replaceCompressedObjectsWithDirectObjects(
            fixture.bytes, fixture.streamNumber, fixture.members, { leaveCompressed: true },
        );
        await expect(PDFDocument.load(updated, {
            forIncrementalUpdate: true, throwOnInvalidObject: true, updateMetadata: false, preserveXFA: true,
        })).resolves.toBeInstanceOf(PDFDocument);
        await expect(preflightPdfDirectEdit(updated)).resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('rejects startxref offsets that point to an ordinary indirect object', async () => {
        const original = await fixture();
        const source = latin1(original);
        const objectOffset = source.search(/\d+\s+\d+\s+obj\b/);
        expect(objectOffset).toBeGreaterThanOrEqual(0);

        await expect(preflightPdfDirectEdit(replaceStartXref(original, objectOffset)))
            .resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('rejects a classic xref entry that points to another object', async () => {
        const original = await fixture();
        const source = latin1(original);
        const xrefMatch = /startxref\s+(\d+)/.exec(source);
        expect(xrefMatch).not.toBeNull();
        const xrefOffset = Number(xrefMatch![1]);
        const xrefText = source.slice(xrefOffset);
        const entries = Array.from(xrefText.matchAll(/^(\d{10})\s+(\d{5})\s+n\s*$/gm));
        expect(entries.length).toBeGreaterThan(1);
        const first = entries[0];
        const second = entries[1];
        const firstOffset = xrefOffset + first.index!;
        const damaged = bytesFromLatin1(
            `${source.slice(0, firstOffset)}${second[1]}${source.slice(firstOffset + first[1].length)}`,
        );

        await expect(preflightPdfDirectEdit(damaged)).resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('rejects a classic xref entry with the wrong object generation', async () => {
        const original = await fixture();
        const source = latin1(original);
        const xrefMatch = /startxref\s+(\d+)/.exec(source);
        expect(xrefMatch).not.toBeNull();
        const xrefOffset = Number(xrefMatch![1]);
        const entries = Array.from(source.slice(xrefOffset).matchAll(/^(\d{10})(\s+)(\d{5})(\s+n\s*)$/gm));
        expect(entries.length).toBeGreaterThan(0);
        const entry = entries[0];
        const generationStart = xrefOffset + entry.index! + entry[1].length + entry[2].length;
        const damaged = bytesFromLatin1(
            `${source.slice(0, generationStart)}00001${source.slice(generationStart + entry[3].length)}`,
        );

        await expect(preflightPdfDirectEdit(damaged)).resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('rejects a compressed-object entry with the wrong object-stream member index', async () => {
        const pdf = await PDFDocument.create();
        pdf.addPage([300, 400]);
        for (let index = 0; index < 8; index++) {
            pdf.context.register(pdf.context.obj({ Marker: index }));
        }
        const compressed = await pdf.save({ useObjectStreams: true });
        const damaged = damageCompressedXrefEntry(compressed);

        await expect(PDFDocument.load(damaged, {
            forIncrementalUpdate: true, throwOnInvalidObject: true, updateMetadata: false, preserveXFA: true,
        })).resolves.toBeInstanceOf(PDFDocument);
        await expect(preflightPdfDirectEdit(damaged))
            .resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('rejects a cyclic /Prev chain', async () => {
        const original = await fixture();
        const incremental = await createPdfTextNote(original, {
            page: 1,
            point: [100, 100],
            contents: 'incremental',
        });
        const source = latin1(incremental.bytes);
        const startXref = Array.from(source.matchAll(/startxref\s+(\d+)/g)).at(-1);
        expect(startXref).toBeDefined();
        const xrefOffset = Number(startXref![1]);
        const trailerIndex = source.indexOf('trailer', xrefOffset);
        const prevMatch = /\/Prev\s+(\d+)/.exec(source.slice(trailerIndex));
        expect(prevMatch).not.toBeNull();
        const prevOffset = trailerIndex + prevMatch!.index! + prevMatch![0].lastIndexOf(prevMatch![1]);
        const cyclic = bytesFromLatin1(
            `${source.slice(0, prevOffset)}${startXref![1]}${source.slice(prevOffset + prevMatch![1].length)}`,
        );

        await expect(preflightPdfDirectEdit(cyclic)).resolves.toEqual({ ok: false, reason: 'damaged' });
    });

    it('refuses truncated, encrypted, and compressed signature or permissions objects', async () => {
        const original = await fixture();
        await expect(preflightPdfDirectEdit(original.slice(0, -50))).resolves.toEqual({ ok: false, reason: 'damaged' });

        for (const entry of [
            { Type: PDFName.of('Sig'), ByteRange: [0, 1, 2, 3] },
            { Type: PDFName.of('DocTimeStamp') },
            { ByteRange: [0, 1, 2, 3] },
        ]) {
            const pdf = await PDFDocument.create();
            pdf.addPage();
            pdf.context.register(pdf.context.obj(entry));
            const bytes = await pdf.save({ useObjectStreams: true });
            await expect(preflightPdfDirectEdit(bytes)).resolves.toEqual({ ok: false, reason: 'signed' });
        }

        const restricted = await PDFDocument.create();
        restricted.addPage();
        restricted.catalog.set(PDFName.of('Perms'), restricted.context.obj({}));
        await expect(preflightPdfDirectEdit(await restricted.save())).resolves.toEqual({ ok: false, reason: 'signed' });

        const xfa = await PDFDocument.create();
        xfa.addPage();
        xfa.catalog.set(PDFName.of('AcroForm'), xfa.context.obj({ Fields: [], XFA: [] }));
        await expect(preflightPdfDirectEdit(await xfa.save())).resolves.toEqual({ ok: false, reason: 'forms' });

        const signedForm = await PDFDocument.create();
        signedForm.addPage();
        signedForm.catalog.set(PDFName.of('AcroForm'), signedForm.context.obj({ Fields: [], SigFlags: 3 }));
        await expect(preflightPdfDirectEdit(await signedForm.save())).resolves.toEqual({ ok: false, reason: 'signed' });

        const encrypted = await PDFDocument.create();
        encrypted.addPage();
        encrypted.encrypt({ userPassword: 'fixture', ownerPassword: 'fixture-owner' });
        await expect(preflightPdfDirectEdit(await encrypted.save())).resolves.toEqual({ ok: false, reason: 'encrypted' });
    });

    it('refuses to modify annotations with foreign appearance streams', async () => {
        const pdf = await PDFDocument.load(await fixture());
        const ref = pdf.context.register(pdf.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Square'),
            Rect: [10, 10, 30, 30],
            AP: { N: {} },
        }));
        pdf.getPage(0).node.addAnnot(ref);
        const original = await pdf.save({ useObjectStreams: false });
        const id = `${ref.objectNumber}R`;
        await expect(editPdfAnnotationContents(original, id, 'changed')).rejects.toThrow('appearance');
        const deleted = await deletePdfAnnotation(original, id);
        const reopened = await PDFDocument.load(deleted, { updateMetadata: false });
        expect(reopened.getPage(0).node.Annots()?.size() ?? 0).toBe(0);
    });

    it('refuses to edit or delete unsupported annotation types', async () => {
        const pdf = await PDFDocument.create();
        const page = pdf.addPage();
        const ref = pdf.context.register(pdf.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Link'),
            Rect: [10, 10, 30, 30],
        }));
        page.node.addAnnot(ref);
        const original = await pdf.save({ useObjectStreams: false });
        const id = `${ref.objectNumber}R`;
        await expect(deletePdfAnnotation(original, id).then(() => 'unsupported deletion accepted'))
            .rejects.toThrow('not supported');
        await expect(editPdfAnnotationContents(original, id, 'changed')).rejects.toThrow('not supported');
    });

    it('matches annotation references including their generation', async () => {
        const pdf = await PDFDocument.create();
        const page = pdf.addPage();
        const ref = PDFRef.of(40, 1);
        pdf.context.assign(ref, pdf.context.obj({
            Type: PDFName.of('Annot'),
            Subtype: PDFName.of('Text'),
            Rect: [10, 10, 30, 30],
        }));
        page.node.addAnnot(ref);
        const original = await pdf.save({ useObjectStreams: false });
        await expect(deletePdfAnnotation(original, '40R').then(() => 'wrong generation accepted'))
            .rejects.toThrow('no longer exists');
        const edited = await editPdfAnnotationContents(original, '40R1', 'generation one');
        const reopened = await PDFDocument.load(edited, { updateMetadata: false });
        const annotation = reopened.context.lookup(ref, PDFDict);
        expect(annotation.lookup(PDFName.of('Contents'), PDFHexString).decodeText()).toBe('generation one');
    });

    it('creates visible appearances for each highlight line and keeps its own marks editable', async () => {
        const original = await fixture();
        const result = await createPdfHighlight(original, {
            page: 1,
            rect: [30, 270, 220, 305],
            quads: [30, 305, 220, 305, 30, 295, 220, 295, 30, 280, 180, 280, 30, 270, 180, 270],
            contents: 'two lines',
            color: [1, 1, 0],
        });
        const pdf = await PDFDocument.load(result.bytes, { updateMetadata: false });
        const annotation = pdf.context.lookup(pdf.getPage(0).node.Annots()!.get(0), PDFDict);
        expect(annotation.has(PDFName.of('AP'))).toBe(true);
        const appearanceRef = annotation.lookup(PDFName.of('AP'), PDFDict).get(PDFName.of('N'));
        const appearance = pdf.context.lookup(appearanceRef);
        if (!(appearance instanceof PDFRawStream)) throw new Error('Missing highlight appearance stream');
        const drawing = new TextDecoder().decode(decodePDFRawStream(appearance).decode());
        expect(drawing.match(/\bre\b/g)).toHaveLength(2);
        const edited = await editPdfAnnotationContents(result.bytes, result.id, 'edited');
        const deleted = await deletePdfAnnotation(edited, result.id);
        const reopened = await PDFDocument.load(deleted, { updateMetadata: false });
        expect(reopened.getPage(0).node.Annots()?.size() ?? 0).toBe(0);
    });
});
