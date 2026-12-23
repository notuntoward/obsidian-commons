import {
    EncryptedPDFError, PDFArray, PDFBool, PDFContentStream, PDFContext, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber,
    PDFObjectParser, PDFParser, PDFRawStream, PDFRef, PDFString, PDFXRefStreamParser, decodePDFRawStream,
    fill, rectangle, setFillingRgbColor, setGraphicsState, setLineWidth, setStrokingRgbColor, stroke,
} from '@cantoo/pdf-lib';

export type PdfAnnotationRect = [number, number, number, number];
export type PdfAnnotationPoint = [number, number];

export interface PdfDirectEditPreflight {
    ok: boolean;
    reason?: 'encrypted' | 'signed' | 'forms' | 'damaged';
}

export interface PdfHighlightCreateOptions {
    page: number;
    rect: PdfAnnotationRect;
    quads: number[];
    /** User-authored comment, not the selected page text. */
    contents?: string;
    /** Optional copy of the selection; PDF.js does not expose this private field. */
    selectedText?: string;
    color: [number, number, number];
}

export interface PdfSquareCreateOptions {
    page: number;
    rect: PdfAnnotationRect;
    contents: string;
    color: [number, number, number];
}

export interface PdfTextNoteCreateOptions {
    page: number;
    /** Where other annotators draw the note icon. */
    point: PdfAnnotationPoint;
    contents: string;
    color?: [number, number, number];
    /** Card bounds in page coordinates, stored as the standard /Popup rectangle. */
    popupRect?: PdfAnnotationRect;
    /** False when the note is collapsed to its margin pin. */
    open?: boolean;
    /** The block or image the note is attached to. */
    anchor?: string;
    title?: string;
}

export interface PdfNoteUpdate {
    contents?: string;
    color?: [number, number, number];
    popupRect?: PdfAnnotationRect;
    open?: boolean;
    anchor?: string;
    point?: PdfAnnotationPoint;
}

export interface PdfNoteRecord {
    id: string;
    page: number;
    /** A text note, or a highlight whose comment is its linked note. */
    kind: 'text' | 'highlight';
    contents: string;
    color?: [number, number, number];
    rect: PdfAnnotationRect;
    popupRect?: PdfAnnotationRect;
    open?: boolean;
    anchor?: string;
    /** The standard Popup annotation, which viewers render separately and HTML++ hides. */
    popupId?: string;
}

const NOTE_ICON_HALF_SIZE = 8;

function text(value: string): PDFHexString {
    return PDFHexString.fromText(value);
}

interface XrefEntry {
    objectNumber: number;
    type: 0 | 1 | 2;
    field2: number;
    field3: number;
}

interface XrefSection {
    offset: number;
    entries: XrefEntry[];
    trailer: PDFDict;
    xrefStreamObject?: { objectNumber: number; generationNumber: number };
}

function isPdfWhitespace(character: string): boolean {
    return character === '\0' || character === '\t' || character === '\n' ||
        character === '\f' || character === '\r' || character === ' ';
}

function readPdfToken(source: string, initialOffset: number): { token: string; nextOffset: number } {
    let offset = initialOffset;
    while (offset < source.length) {
        if (isPdfWhitespace(source[offset])) {
            offset++;
        } else if (source[offset] === '%') {
            while (offset < source.length && source[offset] !== '\r' && source[offset] !== '\n') offset++;
        } else {
            break;
        }
    }
    const start = offset;
    while (offset < source.length && !isPdfWhitespace(source[offset]) &&
        !'()<>[]{}/%'.includes(source[offset])) offset++;
    if (offset === start) throw new Error('Invalid cross-reference token.');
    return { token: source.slice(start, offset), nextOffset: offset };
}

function requiredInteger(value: unknown, label: string, minimum = 0): number {
    if (!(value instanceof PDFNumber)) throw new Error(`Invalid cross-reference ${label}.`);
    const number = value.asNumber();
    if (!Number.isSafeInteger(number) || number < minimum) {
        throw new Error(`Invalid cross-reference ${label}.`);
    }
    return number;
}

function directInteger(dict: PDFDict, key: string, optional = false): number | undefined {
    const value = dict.get(PDFName.of(key));
    if (value === undefined && optional) return undefined;
    return requiredInteger(value, key);
}

function parseIndirectObjectAt(
    bytes: Uint8Array,
    source: string,
    offset: number,
    context: PDFContext,
): { objectNumber: number; generationNumber: number; object: ReturnType<PDFObjectParser['parseObject']> } {
    const header = /^(\d+)\s+(\d+)\s+obj\b/.exec(source.slice(offset, offset + 64));
    if (!header) throw new Error('Invalid indirect-object offset.');
    const objectNumber = Number(header[1]);
    const generationNumber = Number(header[2]);
    if (!Number.isSafeInteger(objectNumber) || objectNumber < 1 ||
        !Number.isSafeInteger(generationNumber) || generationNumber > 65535) {
        throw new Error('Invalid indirect-object header.');
    }
    const parser = PDFObjectParser.forBytes(bytes.subarray(offset + header[0].length), context);
    const object = parser.parseObject();
    return { objectNumber, generationNumber, object };
}

function parseTrailerDict(
    bytes: Uint8Array,
    offset: number,
): PDFDict {
    const context = PDFContext.create();
    const parser = PDFObjectParser.forBytes(bytes.subarray(offset), context);
    const object = parser.parseObject();
    if (!(object instanceof PDFDict)) throw new Error('Missing cross-reference trailer dictionary.');
    return object;
}

function parseClassicXref(source: string, bytes: Uint8Array, offset: number): XrefSection {
    const initial = readPdfToken(source, offset);
    if (initial.token !== 'xref') throw new Error('Invalid classic cross-reference target.');
    let cursor = initial.nextOffset;
    const entries: XrefEntry[] = [];
    const seenObjects = new Set<number>();
    while (true) {
        const token = readPdfToken(source, cursor);
        cursor = token.nextOffset;
        if (token.token === 'trailer') {
            const trailer = parseTrailerDict(bytes, cursor);
            return { offset, entries, trailer };
        }
        if (!/^\d+$/.test(token.token)) throw new Error('Invalid cross-reference subsection.');
        const firstObjectNumber = Number(token.token);
        const countToken = readPdfToken(source, cursor);
        cursor = countToken.nextOffset;
        if (!/^\d+$/.test(countToken.token)) throw new Error('Invalid cross-reference subsection count.');
        const count = Number(countToken.token);
        if (!Number.isSafeInteger(firstObjectNumber) || !Number.isSafeInteger(count) ||
            firstObjectNumber + count > 1_000_000) {
            throw new Error('Cross-reference subsection is too large.');
        }
        for (let index = 0; index < count; index++) {
            const offsetToken = readPdfToken(source, cursor);
            const generationToken = readPdfToken(source, offsetToken.nextOffset);
            const stateToken = readPdfToken(source, generationToken.nextOffset);
            cursor = stateToken.nextOffset;
            if (!/^\d+$/.test(offsetToken.token) || !/^\d+$/.test(generationToken.token) ||
                !/^[nf]$/.test(stateToken.token)) {
                throw new Error('Invalid classic cross-reference entry.');
            }
            const field2 = Number(offsetToken.token);
            const field3 = Number(generationToken.token);
            const objectNumber = firstObjectNumber + index;
            if (!Number.isSafeInteger(field2) || !Number.isSafeInteger(field3) || field3 > 65535 ||
                seenObjects.has(objectNumber)) {
                throw new Error('Invalid classic cross-reference entry.');
            }
            seenObjects.add(objectNumber);
            entries.push({ objectNumber, type: stateToken.token === 'n' ? 1 : 0, field2, field3 });
        }
    }
}

function arrayIntegers(value: PDFArray, label: string): number[] {
    return Array.from({ length: value.size() }, (_, index) =>
        requiredInteger(value.get(index), `${label}[${index}]`));
}

function readUnsigned(bytes: Uint8Array, offset: number, width: number): number {
    let value = 0;
    for (let index = 0; index < width; index++) {
        value = value * 256 + bytes[offset + index];
        if (!Number.isSafeInteger(value)) throw new Error('Cross-reference stream value is too large.');
    }
    return value;
}

function parseXrefStream(
    bytes: Uint8Array,
    source: string,
    offset: number,
): XrefSection {
    const context = PDFContext.create();
    const indirect = parseIndirectObjectAt(bytes, source, offset, context);
    if (!(indirect.object instanceof PDFRawStream)) throw new Error('Cross-reference stream is not a stream.');
    const stream = indirect.object;
    const type = stream.dict.get(PDFName.of('Type'));
    if (type !== PDFName.of('XRef')) throw new Error('Invalid cross-reference stream type.');
    const length = directInteger(stream.dict, 'Length');
    if (stream.contents.length !== length) throw new Error('Invalid cross-reference stream length.');
    if (stream.dict.has(PDFName.of('XRefStm'))) throw new Error('Hybrid cross-reference files are unsupported.');

    const size = directInteger(stream.dict, 'Size')!;
    const widthsObject = stream.dict.get(PDFName.of('W'));
    if (!(widthsObject instanceof PDFArray) || widthsObject.size() !== 3) {
        throw new Error('Invalid cross-reference stream widths.');
    }
    const widths = arrayIntegers(widthsObject, 'W');
    if (widths.some((width) => width > 4) || widths[0] + widths[1] + widths[2] === 0) {
        throw new Error('Unsupported cross-reference stream widths.');
    }

    const indexObject = stream.dict.get(PDFName.of('Index'));
    const index = indexObject === undefined
        ? [0, size]
        : indexObject instanceof PDFArray ? arrayIntegers(indexObject, 'Index') : [];
    if (!index.length || index.length % 2 !== 0) throw new Error('Invalid cross-reference stream index.');
    const ranges: Array<{ first: number; count: number }> = [];
    const seenObjects = new Set<number>();
    let entryCount = 0;
    for (let indexPosition = 0; indexPosition < index.length; indexPosition += 2) {
        const first = index[indexPosition];
        const count = index[indexPosition + 1];
        if (first + count > size || first + count > 1_000_000) {
            throw new Error('Invalid cross-reference stream range.');
        }
        for (let objectNumber = first; objectNumber < first + count; objectNumber++) {
            if (seenObjects.has(objectNumber)) throw new Error('Overlapping cross-reference stream ranges.');
            seenObjects.add(objectNumber);
        }
        ranges.push({ first, count });
        entryCount += count;
    }
    if (entryCount > 1_000_000) throw new Error('Cross-reference stream is too large.');

    const decoded = decodePDFRawStream(stream).decode();
    const entryWidth = widths[0] + widths[1] + widths[2];
    if (decoded.length !== entryCount * entryWidth) {
        throw new Error('Invalid cross-reference stream data length.');
    }
    const entries: XrefEntry[] = [];
    let cursor = 0;
    for (const range of ranges) {
        for (let indexPosition = 0; indexPosition < range.count; indexPosition++) {
            const type = widths[0] === 0 ? 1 : readUnsigned(decoded, cursor, widths[0]);
            cursor += widths[0];
            const field2 = widths[1] === 0 ? 0 : readUnsigned(decoded, cursor, widths[1]);
            cursor += widths[1];
            const field3 = widths[2] === 0 ? 0 : readUnsigned(decoded, cursor, widths[2]);
            cursor += widths[2];
            if (type !== 0 && type !== 1 && type !== 2) {
                throw new Error('Unsupported cross-reference stream entry type.');
            }
            if (type !== 2 && field3 > 65535) {
                throw new Error('Invalid cross-reference stream generation number.');
            }
            entries.push({ objectNumber: range.first + indexPosition, type, field2, field3 });
        }
    }

    const parsedEntries = PDFXRefStreamParser.forStream(stream).parseIntoContext();
    if (parsedEntries.length !== entries.length || parsedEntries.some((entry, indexPosition) =>
        entry.ref.objectNumber !== entries[indexPosition].objectNumber ||
        entry.offset !== entries[indexPosition].field2 ||
        entry.deleted !== (entries[indexPosition].type === 0) ||
        entry.inObjectStream !== (entries[indexPosition].type === 2))) {
        throw new Error('Cross-reference stream parser disagrees with its entries.');
    }
    return {
        offset,
        entries,
        trailer: stream.dict,
        xrefStreamObject: {
            objectNumber: indirect.objectNumber,
            generationNumber: indirect.generationNumber,
        },
    };
}

function parseXrefSection(bytes: Uint8Array, source: string, offset: number): XrefSection {
    if (source.startsWith('xref', offset) && isPdfWhitespace(source[offset + 4])) {
        return parseClassicXref(source, bytes, offset);
    }
    return parseXrefStream(bytes, source, offset);
}

function validateObjectOffset(
    source: string,
    offset: number,
    objectNumber: number,
    generationNumber: number,
    section: XrefSection,
): void {
    if (offset < 0 || offset >= source.length ||
        (offset >= section.offset && !(section.xrefStreamObject?.objectNumber === objectNumber &&
            section.xrefStreamObject.generationNumber === generationNumber && offset === section.offset))) {
        throw new Error('Cross-reference entry points outside its revision.');
    }
    const header = /^(\d+)\s+(\d+)\s+obj\b/.exec(source.slice(offset, offset + 64));
    if (!header || Number(header[1]) !== objectNumber || Number(header[2]) !== generationNumber) {
        throw new Error('Cross-reference entry does not match its indirect-object header.');
    }
}

function objectStreamMembers(
    bytes: Uint8Array,
    source: string,
    streamObjectNumber: number,
    entry: XrefEntry,
): number[] {
    if (entry.type !== 1 || entry.field3 !== 0) throw new Error('Invalid object-stream cross-reference entry.');
    const context = PDFContext.create();
    const indirect = parseIndirectObjectAt(bytes, source, entry.field2, context);
    if (indirect.objectNumber !== streamObjectNumber || indirect.generationNumber !== 0 ||
        !(indirect.object instanceof PDFRawStream)) {
        throw new Error('Invalid object-stream reference.');
    }
    const stream = indirect.object;
    if (stream.dict.get(PDFName.of('Type')) !== PDFName.of('ObjStm')) {
        throw new Error('Cross-reference entry points to a non-object stream.');
    }
    const length = directInteger(stream.dict, 'Length');
    if (stream.contents.length !== length) throw new Error('Invalid object-stream length.');
    const count = directInteger(stream.dict, 'N')!;
    const first = directInteger(stream.dict, 'First')!;
    if (count > 100_000) throw new Error('Invalid object-stream header.');
    const decoded = decodePDFRawStream(stream).decode();
    if (first > decoded.length) throw new Error('Invalid object-stream header offset.');
    const header = new TextDecoder('latin1').decode(decoded.subarray(0, first));
    const members: number[] = [];
    const seenMembers = new Set<number>();
    const offsets: number[] = [];
    let cursor = 0;
    for (let index = 0; index < count; index++) {
        const objectToken = readPdfToken(header, cursor);
        const offsetToken = readPdfToken(header, objectToken.nextOffset);
        cursor = offsetToken.nextOffset;
        if (!/^\d+$/.test(objectToken.token) || !/^\d+$/.test(offsetToken.token)) {
            throw new Error('Invalid object-stream member index.');
        }
        const objectNumber = Number(objectToken.token);
        const relativeOffset = Number(offsetToken.token);
        if (!Number.isSafeInteger(objectNumber) || objectNumber < 1 ||
            !Number.isSafeInteger(relativeOffset) || relativeOffset >= decoded.length - first ||
            seenMembers.has(objectNumber) ||
            (offsets.length > 0 && relativeOffset <= offsets[offsets.length - 1])) {
            throw new Error('Invalid object-stream member index.');
        }
        members.push(objectNumber);
        seenMembers.add(objectNumber);
        offsets.push(relativeOffset);
        const parser = PDFObjectParser.forBytes(decoded.subarray(first + relativeOffset), context);
        parser.parseObject();
    }
    if (cursor > first) throw new Error('Invalid object-stream first offset.');
    if (header.slice(cursor).split('').some((character) => !isPdfWhitespace(character))) {
        throw new Error('Invalid object-stream header padding.');
    }
    return members;
}

function validateXrefChain(bytes: Uint8Array): void {
    const source = new TextDecoder('latin1').decode(bytes);
    let end = source.length;
    while (end > 0 && isPdfWhitespace(source[end - 1])) end--;
    const endMarker = /startxref\s+(\d+)\s+%%EOF$/.exec(source.slice(0, end));
    if (!endMarker) throw new Error('Missing final startxref marker.');
    const startOffset = Number(endMarker[1]);
    if (!Number.isSafeInteger(startOffset) || startOffset < 0 || startOffset >= bytes.length) {
        throw new Error('Invalid final startxref offset.');
    }
    const sections: XrefSection[] = [];
    const visited = new Set<number>();
    let offset: number | undefined = startOffset;
    while (offset !== undefined) {
        if (visited.has(offset) || sections.length >= 1000) throw new Error('Cyclic cross-reference chain.');
        visited.add(offset);
        const section = parseXrefSection(bytes, source, offset);
        const size = directInteger(section.trailer, 'Size')!;
        if (size < 1 || size > 1_000_000) throw new Error('Invalid cross-reference size.');
        const entryObjects = new Set<number>();
        for (const entry of section.entries) {
            if (entry.objectNumber >= size || entryObjects.has(entry.objectNumber)) {
                throw new Error('Invalid cross-reference object number.');
            }
            entryObjects.add(entry.objectNumber);
            if (entry.type === 0) {
                if (entry.field2 >= size || entry.field3 > 65535) {
                    throw new Error('Invalid free cross-reference entry.');
                }
            } else if (entry.type === 1) {
                validateObjectOffset(source, entry.field2, entry.objectNumber, entry.field3, section);
            } else if (entry.field2 < 1 || entry.field3 >= size) {
                throw new Error('Invalid compressed-object cross-reference entry.');
            }
        }
        if (section.xrefStreamObject && !section.entries.some((entry) =>
            entry.type === 1 && entry.objectNumber === section.xrefStreamObject!.objectNumber &&
            entry.field2 === section.offset && entry.field3 === section.xrefStreamObject!.generationNumber)) {
            throw new Error('Cross-reference stream is missing its own entry.');
        }
        if (section.trailer.has(PDFName.of('XRefStm'))) {
            throw new Error('Hybrid cross-reference files are unsupported.');
        }
        const previous = directInteger(section.trailer, 'Prev', true);
        if (previous !== undefined && (previous >= offset || previous >= bytes.length)) {
            throw new Error('Invalid previous cross-reference offset.');
        }
        sections.push(section);
        offset = previous;
    }

    const effectiveEntries = new Map<number, XrefEntry>();
    const compressedByStream = new Map<number, Set<number>>();
    const objectStreams = new Map<XrefEntry, number[]>();
    // Validate compressed references against the stream version active in each revision.
    for (const section of sections.slice().reverse()) {
        const affectedStreams = new Set<number>();
        for (const entry of section.entries) {
            const previousEntry = effectiveEntries.get(entry.objectNumber);
            if (previousEntry?.type === 2) {
                compressedByStream.get(previousEntry.field2)?.delete(entry.objectNumber);
            }
            effectiveEntries.set(entry.objectNumber, entry);
            affectedStreams.add(entry.objectNumber);
            if (entry.type === 2) {
                let members = compressedByStream.get(entry.field2);
                if (!members) {
                    members = new Set<number>();
                    compressedByStream.set(entry.field2, members);
                }
                members.add(entry.objectNumber);
                affectedStreams.add(entry.field2);
            }
        }
        for (const streamNumber of affectedStreams) {
            const references = compressedByStream.get(streamNumber);
            if (!references?.size) continue;
            const objectStreamEntry = effectiveEntries.get(streamNumber);
            if (!objectStreamEntry) throw new Error('Missing compressed-object stream.');
            let members = objectStreams.get(objectStreamEntry);
            if (!members) {
                members = objectStreamMembers(bytes, source, streamNumber, objectStreamEntry);
                objectStreams.set(objectStreamEntry, members);
            }
            for (const objectNumber of references) {
                const entry = effectiveEntries.get(objectNumber)!;
                if (entry.field3 >= members.length || members[entry.field3] !== objectNumber) {
                    throw new Error('Compressed-object index does not match its object stream.');
                }
            }
        }
    }
    const root = sections[0].trailer.get(PDFName.of('Root'));
    if (!(root instanceof PDFRef)) throw new Error('Missing PDF root reference.');
    const rootEntry = effectiveEntries.get(root.objectNumber);
    if (!rootEntry || rootEntry.type === 0 ||
        (rootEntry.type === 1 && rootEntry.field3 !== root.generationNumber) ||
        (rootEntry.type === 2 && root.generationNumber !== 0)) {
        throw new Error('PDF root reference is not present in the cross-reference chain.');
    }
}

export async function preflightPdfDirectEdit(bytes: Uint8Array): Promise<PdfDirectEditPreflight> {
    let pdf: PDFDocument;
    try {
        pdf = await PDFDocument.load(bytes, {
            forIncrementalUpdate: true,
            ignoreEncryption: false,
            throwOnInvalidObject: true,
            updateMetadata: false,
            preserveXFA: true,
        });
    } catch (error) {
        if (error instanceof EncryptedPDFError) return { ok: false, reason: 'encrypted' };
        try {
            const context = await PDFParser.forBytesWithOptions(bytes).parseDocument();
            if (context.trailerInfo.Encrypt) return { ok: false, reason: 'encrypted' };
        } catch {
            return { ok: false, reason: 'damaged' };
        }
        return { ok: false, reason: 'damaged' };
    }
    if (pdf.isEncrypted || pdf.context.trailerInfo.Encrypt) return { ok: false, reason: 'encrypted' };
    try {
        validateXrefChain(bytes);
    } catch {
        return { ok: false, reason: 'damaged' };
    }
    // Annotations are appended incrementally and never touch the form, so an unsigned AcroForm is safe;
    // XFA forms can replace page rendering, and SigFlags declares signatures.
    const form = pdf.catalog.lookup(PDFName.of('AcroForm'));
    if (form instanceof PDFDict) {
        if (form.has(PDFName.of('XFA'))) return { ok: false, reason: 'forms' };
        const flags = form.lookup(PDFName.of('SigFlags'));
        if (flags instanceof PDFNumber && (flags.asNumber() & 3) !== 0) return { ok: false, reason: 'signed' };
    } else if (form) {
        return { ok: false, reason: 'damaged' };
    }
    if (pdf.catalog.has(PDFName.of('Perms')) || pdf.catalog.has(PDFName.of('DSS'))) {
        return { ok: false, reason: 'signed' };
    }
    for (const [, object] of pdf.context.enumerateIndirectObjects()) {
        const dictionary = object instanceof PDFDict ? object : object instanceof PDFRawStream ? object.dict : null;
        if (!dictionary) continue;
        if (dictionary.has(PDFName.of('XFA'))) return { ok: false, reason: 'forms' };
        const type = dictionary.get(PDFName.of('Type'));
        if (type === PDFName.of('Sig') || type === PDFName.of('DocTimeStamp') ||
            dictionary.get(PDFName.of('FT')) === PDFName.of('Sig') || dictionary.has(PDFName.of('ByteRange'))) {
            return { ok: false, reason: 'signed' };
        }
    }
    return { ok: true };
}

async function loadIncremental(bytes: Uint8Array): Promise<PDFDocument> {
    return PDFDocument.load(bytes, {
        forIncrementalUpdate: true,
        ignoreEncryption: false,
        throwOnInvalidObject: true,
        updateMetadata: false,
        preserveXFA: true,
    });
}

function annotationRefId(ref: PDFRef): string {
    return `${ref.objectNumber}R${ref.generationNumber || ''}`;
}

function assertPage(pdf: PDFDocument, pageNumber: number): { page: ReturnType<PDFDocument['getPage']> } {
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.getPageCount()) {
        throw new Error(`PDF page ${pageNumber} is not available.`);
    }
    return { page: pdf.getPage(pageNumber - 1) };
}

function markupAppearance(
    context: PDFContext, bounds: PdfAnnotationRect, color: [number, number, number], quads?: number[],
): PDFContentStream {
    const [left, bottom, right, top] = bounds;
    const width = right - left;
    const height = top - bottom;
    if (![...bounds, ...color].every(Number.isFinite) || width <= 0 || height <= 0) {
        throw new Error('The PDF annotation has invalid bounds or color.');
    }
    if (quads && (!quads.length || quads.length % 8 !== 0 || !quads.every(Number.isFinite))) {
        throw new Error('The PDF highlight has invalid quadrilaterals.');
    }
    const fragments = quads ? Array.from({ length: quads.length / 8 }, (_, index) => {
        const values = quads.slice(index * 8, index * 8 + 8);
        const xs = [values[0], values[2], values[4], values[6]];
        const ys = [values[1], values[3], values[5], values[7]];
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        return rectangle(x - left, y - bottom, Math.max(...xs) - x, Math.max(...ys) - y);
    }) : null;
    const appearance = fragments
        ? context.formXObject([
            setGraphicsState(PDFName.of('HighlightBlend')),
            setFillingRgbColor(...color),
            ...fragments,
            fill(),
        ], { BBox: [0, 0, width, height], Resources: { ExtGState: { HighlightBlend: { BM: 'Multiply' } } } })
        : context.formXObject([
            setStrokingRgbColor(...color),
            setLineWidth(1),
            rectangle(0.5, 0.5, Math.max(0, width - 1), Math.max(0, height - 1)),
            stroke(),
        ], { BBox: [0, 0, width, height], Resources: {} });
    return appearance;
}

export async function createPdfHighlight(
    bytes: Uint8Array,
    options: PdfHighlightCreateOptions,
): Promise<{ bytes: Uint8Array; id: string }> {
    const pdf = await loadIncremental(bytes);
    const { page } = assertPage(pdf, options.page);
    const context = pdf.context;
    const ref = context.register(context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('Highlight'),
        Rect: context.obj(options.rect),
        QuadPoints: context.obj(options.quads),
        C: context.obj(options.color),
        CA: context.obj(1),
        ...(options.contents ? { Contents: text(options.contents) } : {}),
        ...(options.selectedText ? { HTMLPlusPlusSelectedText: text(options.selectedText) } : {}),
        AP: { N: context.register(markupAppearance(context, options.rect, options.color, options.quads)) },
        HTMLPlusPlusAppearance: PDFName.of('v1'),
    }));
    page.node.addAnnot(ref);
    const output = await pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
    return { bytes: output, id: annotationRefId(ref) };
}

export async function createPdfSquare(
    bytes: Uint8Array,
    options: PdfSquareCreateOptions,
): Promise<{ bytes: Uint8Array; id: string }> {
    const pdf = await loadIncremental(bytes);
    const { page } = assertPage(pdf, options.page);
    const context = pdf.context;
    const ref = context.register(context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('Square'),
        Rect: context.obj(options.rect),
        C: context.obj(options.color),
        CA: context.obj(1),
        Border: context.obj([0, 0, 1]),
        Contents: text(options.contents),
        AP: { N: context.register(markupAppearance(context, options.rect, options.color)) },
        HTMLPlusPlusAppearance: PDFName.of('v1'),
    }));
    page.node.addAnnot(ref);
    const output = await pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
    return { bytes: output, id: annotationRefId(ref) };
}

function noteIconRect([x, y]: PdfAnnotationPoint): PdfAnnotationRect {
    if (![x, y].every(Number.isFinite)) throw new Error('The PDF note has an invalid position.');
    return [x - NOTE_ICON_HALF_SIZE, y - NOTE_ICON_HALF_SIZE, x + NOTE_ICON_HALF_SIZE, y + NOTE_ICON_HALF_SIZE];
}

function assertRect(rect: PdfAnnotationRect): PdfAnnotationRect {
    if (rect.length !== 4 || !rect.every(Number.isFinite) || rect[2] <= rect[0] || rect[3] <= rect[1]) {
        throw new Error('The PDF note card has invalid bounds.');
    }
    return rect;
}

function setNotePopup(
    pdf: PDFDocument, page: ReturnType<PDFDocument['getPage']>, ref: PDFRef, annotation: PDFDict,
    popupRect: PdfAnnotationRect | undefined, open: boolean | undefined,
): void {
    const existing = annotation.get(PDFName.of('Popup'));
    let popup = existing instanceof PDFRef ? pdf.context.lookupMaybe(existing, PDFDict) : undefined;
    if (!popup) {
        if (!popupRect) return;
        popup = pdf.context.obj({ Type: PDFName.of('Annot'), Subtype: PDFName.of('Popup'), Parent: ref });
        const popupRef = pdf.context.register(popup);
        annotation.set(PDFName.of('Popup'), popupRef);
        page.node.addAnnot(popupRef);
    }
    if (popupRect) popup.set(PDFName.of('Rect'), pdf.context.obj(assertRect(popupRect)));
    if (open !== undefined) popup.set(PDFName.of('Open'), open ? PDFBool.True : PDFBool.False);
}

function removeNotePopup(pdf: PDFDocument, annotation: PDFDict): void {
    const popupRef = annotation.get(PDFName.of('Popup'));
    annotation.delete(PDFName.of('Popup'));
    if (!(popupRef instanceof PDFRef)) return;
    for (let index = 0; index < pdf.getPageCount(); index++) {
        const annots = pdf.getPage(index).node.Annots();
        if (annots?.asArray().some((ref) => ref === popupRef)) pdf.getPage(index).node.removeAnnot(popupRef);
    }
}

export async function createPdfTextNote(
    bytes: Uint8Array,
    options: PdfTextNoteCreateOptions,
): Promise<{ bytes: Uint8Array; id: string }> {
    const pdf = await loadIncremental(bytes);
    const { page } = assertPage(pdf, options.page);
    const context = pdf.context;
    const open = options.open ?? true;
    const annotation = context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('Text'),
        Name: PDFName.of('Comment'),
        Rect: context.obj(noteIconRect(options.point)),
        Contents: text(options.contents),
        Open: open ? PDFBool.True : PDFBool.False,
        ...(options.color ? { C: context.obj(options.color) } : {}),
        ...(options.title ? { T: text(options.title) } : {}),
        ...(options.anchor ? { HTMLPlusPlusNoteAnchor: text(options.anchor) } : {}),
        HTMLPlusPlusNote: PDFName.of('v1'),
    });
    const ref = context.register(annotation);
    page.node.addAnnot(ref);
    setNotePopup(pdf, page, ref, annotation, options.popupRect, open);
    const output = await pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
    return { bytes: output, id: annotationRefId(ref) };
}

function readNumbers(dict: PDFDict, key: string, size: number): number[] | undefined {
    const value = dict.lookupMaybe(PDFName.of(key), PDFArray);
    if (!value || value.size() !== size) return undefined;
    const result = value.asArray().map((entry) => entry instanceof PDFNumber ? entry.asNumber() : NaN);
    return result.every(Number.isFinite) ? result : undefined;
}

function readBool(dict: PDFDict | undefined, key: string): boolean | undefined {
    const value = dict?.get(PDFName.of(key));
    return value instanceof PDFBool ? value.asBoolean() : undefined;
}

/** Lists Text notes and highlight comments that HTML++ can show and edit. */
export async function readPdfNotes(bytes: Uint8Array): Promise<PdfNoteRecord[]> {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: false, preserveXFA: true });
    const notes: PdfNoteRecord[] = [];
    for (let index = 0; index < pdf.getPageCount(); index++) {
        for (const ref of pdf.getPage(index).node.Annots()?.asArray() ?? []) {
            if (!(ref instanceof PDFRef)) continue;
            const annotation = pdf.context.lookupMaybe(ref, PDFDict);
            if (!annotation) continue;
            const subtype = annotation.get(PDFName.of('Subtype'));
            const owned = annotation.get(PDFName.of('HTMLPlusPlusAppearance')) === PDFName.of('v1');
            if (annotation.has(PDFName.of('AP')) && !owned) continue;
            const kind = subtype === PDFName.of('Text') ? 'text' : subtype === PDFName.of('Highlight') ? 'highlight' : null;
            if (!kind) continue;
            const contents = annotation.lookupMaybe(PDFName.of('Contents'), PDFString, PDFHexString)?.decodeText() ?? '';
            if (kind === 'highlight' && !contents) continue;
            const rect = readNumbers(annotation, 'Rect', 4);
            if (!rect) continue;
            const popupRef = annotation.get(PDFName.of('Popup'));
            const popup = popupRef instanceof PDFRef ? pdf.context.lookupMaybe(popupRef, PDFDict) : undefined;
            const color = readNumbers(annotation, 'C', 3);
            const popupRect = popup ? readNumbers(popup, 'Rect', 4) : undefined;
            const open = readBool(popup, 'Open') ?? readBool(annotation, 'Open');
            const anchor = annotation.lookupMaybe(PDFName.of('HTMLPlusPlusNoteAnchor'), PDFString, PDFHexString)?.decodeText();
            notes.push({
                id: annotationRefId(ref), page: index + 1, kind, contents,
                ...(color ? { color: color as [number, number, number] } : {}),
                rect: rect as PdfAnnotationRect,
                ...(popupRect ? { popupRect: popupRect as PdfAnnotationRect } : {}),
                ...(open !== undefined ? { open } : {}),
                ...(anchor ? { anchor } : {}),
                ...(popup && popupRef instanceof PDFRef ? { popupId: annotationRefId(popupRef) } : {}),
            });
        }
    }
    return notes;
}

/** Updates a note's text, card, collapsed state, color or anchor in one incremental revision. */
export async function updatePdfNote(bytes: Uint8Array, id: string, update: PdfNoteUpdate): Promise<Uint8Array> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id);
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    const { annotation, page, ref } = found;
    const isText = annotation.get(PDFName.of('Subtype')) === PDFName.of('Text');
    const isHighlight = annotation.get(PDFName.of('Subtype')) === PDFName.of('Highlight');
    if (!isText && !isHighlight) throw new Error('Only text notes and highlight comments are PDF notes.');
    if (update.color && !isText) throw new Error('Recolor a highlight with recolorPdfHighlight.');
    if ((update.point || update.anchor !== undefined) && !isText) {
        throw new Error('A highlight note stays attached to its highlight.');
    }
    if (update.contents !== undefined) {
        if (update.contents) annotation.set(PDFName.of('Contents'), text(update.contents));
        else annotation.delete(PDFName.of('Contents'));
    }
    if (update.color) annotation.set(PDFName.of('C'), pdf.context.obj(update.color));
    if (update.point) annotation.set(PDFName.of('Rect'), pdf.context.obj(noteIconRect(update.point)));
    if (update.anchor !== undefined) {
        if (update.anchor) annotation.set(PDFName.of('HTMLPlusPlusNoteAnchor'), text(update.anchor));
        else annotation.delete(PDFName.of('HTMLPlusPlusNoteAnchor'));
    }
    if (update.open !== undefined && isText) annotation.set(PDFName.of('Open'), update.open ? PDFBool.True : PDFBool.False);
    setNotePopup(pdf, page, ref, annotation, update.popupRect, update.open);
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}

/** Deletes a text note, or removes a highlight's linked note while keeping the highlight. */
export async function deletePdfNote(bytes: Uint8Array, id: string): Promise<Uint8Array> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id);
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    removeNotePopup(pdf, found.annotation);
    if (found.annotation.get(PDFName.of('Subtype')) === PDFName.of('Highlight')) {
        found.annotation.delete(PDFName.of('Contents'));
    } else {
        found.page.node.removeAnnot(found.ref);
    }
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}

function findAnnotationRef(pdf: PDFDocument, id: string): { page: ReturnType<PDFDocument['getPage']>; ref: PDFRef; annotation: PDFDict } | null {
    const match = /^(\d+)R(\d+)?$/.exec(id);
    if (!match) return null;
    const objectNumber = Number(match[1]);
    const generationNumber = match[2] ? Number(match[2]) : 0;
    for (let index = 0; index < pdf.getPageCount(); index++) {
        const page = pdf.getPage(index);
        for (const ref of page.node.Annots()?.asArray() ?? []) {
            if (ref instanceof PDFRef && ref.objectNumber === objectNumber && ref.generationNumber === generationNumber) {
                const annotation = pdf.context.lookup(ref, PDFDict);
                const subtype = annotation.get(PDFName.of('Subtype'));
                if (subtype !== PDFName.of('Highlight') && subtype !== PDFName.of('Square') && subtype !== PDFName.of('Text')) {
                    throw new Error('Editing this PDF annotation type is not supported.');
                }
                if (annotation.has(PDFName.of('AP')) &&
                    annotation.get(PDFName.of('HTMLPlusPlusAppearance')) !== PDFName.of('v1')) {
                    throw new Error('Annotations with appearance streams cannot be modified safely.');
                }
                return { page, ref, annotation };
            }
        }
    }
    return null;
}

export async function editPdfAnnotationContents(
    bytes: Uint8Array,
    id: string,
    contents: string,
): Promise<Uint8Array> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id);
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    if (contents) found.annotation.set(PDFName.of('Contents'), text(contents));
    else found.annotation.delete(PDFName.of('Contents'));
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}

export async function readPdfHighlightSelectedText(bytes: Uint8Array, id: string): Promise<string | null> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id);
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    if (found.annotation.get(PDFName.of('Subtype')) !== PDFName.of('Highlight')) {
        throw new Error('The PDF annotation is not a highlight.');
    }
    const value = found.annotation.lookupMaybe(PDFName.of('HTMLPlusPlusSelectedText'), PDFString, PDFHexString);
    return value?.decodeText() ?? null;
}

export async function recolorPdfHighlight(
    bytes: Uint8Array,
    id: string,
    color: [number, number, number],
): Promise<Uint8Array> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id);
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    const { annotation } = found;
    const subtype = annotation.get(PDFName.of('Subtype'));
    if ((subtype !== PDFName.of('Highlight') && subtype !== PDFName.of('Square')) ||
        annotation.get(PDFName.of('HTMLPlusPlusAppearance')) !== PDFName.of('v1') ||
        !annotation.has(PDFName.of('AP'))) {
        throw new Error('Only highlights and rectangles with an owned appearance can be recolored safely.');
    }
    const rect = annotation.lookup(PDFName.of('Rect'), PDFArray);
    const quads = subtype === PDFName.of('Highlight') ? annotation.lookup(PDFName.of('QuadPoints'), PDFArray) : undefined;
    const oldColor = annotation.lookup(PDFName.of('C'), PDFArray);
    if (rect.size() !== 4 || oldColor.size() !== 3) throw new Error('The PDF annotation has invalid bounds or color.');
    const numbers = (array: PDFArray): number[] =>
        Array.from({ length: array.size() }, (_, index) => array.lookup(index, PDFNumber).asNumber());
    const bounds = numbers(rect) as PdfAnnotationRect;
    const points = quads ? numbers(quads) : undefined;
    const expected = markupAppearance(pdf.context, bounds, numbers(oldColor) as [number, number, number], points);
    const appearances = annotation.lookup(PDFName.of('AP'), PDFDict);
    const current = appearances.lookup(PDFName.of('N'));
    const dictEntries = (dict: PDFDict): string[] => dict.entries()
        .filter(([key]) => key !== PDFName.of('Length'))
        .map(([key, value]) => `${key.toString()} ${value.toString()}`).sort();
    if (!(current instanceof PDFRawStream) ||
        JSON.stringify(dictEntries(current.dict)) !== JSON.stringify(dictEntries(expected.dict))) {
        throw new Error('The highlight appearance was changed by another editor.');
    }
    let currentBytes: Uint8Array;
    try {
        currentBytes = decodePDFRawStream(current).decode();
    } catch {
        throw new Error('The highlight appearance could not be decoded safely.');
    }
    const expectedBytes = expected.getUnencodedContents();
    if (currentBytes.length !== expectedBytes.length ||
        currentBytes.some((value, index) => value !== expectedBytes[index])) {
        throw new Error('The highlight appearance was changed by another editor.');
    }
    const appearance = markupAppearance(pdf.context, bounds, color, points);
    appearances.set(PDFName.of('N'), pdf.context.register(appearance));
    annotation.set(PDFName.of('C'), pdf.context.obj(color));
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}

export async function deletePdfAnnotation(bytes: Uint8Array, id: string): Promise<Uint8Array> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id);
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    removeNotePopup(pdf, found.annotation);
    found.page.node.removeAnnot(found.ref);
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}
