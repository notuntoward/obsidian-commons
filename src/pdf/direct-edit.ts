import {
    EncryptedPDFError, PDFArray, PDFBool, PDFContentStream, PDFContext, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber,
    PDFObjectParser, PDFOperator, PDFParser, PDFRawStream, PDFRef, PDFString, PDFXRefStreamParser, StandardFonts, closePath,
    decodePDFRawStream, degrees, drawText, fill, lineTo, moveTo, rectangle, rgb, setFillingRgbColor, setGraphicsState,
    setLineWidth, setStrokingRgbColor, stroke,
} from '@cantoo/pdf-lib';
import { PDF_DELETABLE_ANNOTATION_SUBTYPES } from './annotations';
import { inkColorNameForColor } from './ink-data';
import {
    cleanInkLines, inkStrokeBounds, outlineInkStroke,
    type InkColorName, type InkPoint, type InkRgb, type InkStroke,
} from '../ink';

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

export interface PdfFreeTextInfo {
    id: string;
    contents: string;
    rect: PdfAnnotationRect;
    fontSize: number;
    color: [number, number, number];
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

interface FindAnnotationOptions {
    subtypes?: readonly string[];
    /** `true` for any subtype, or only the listed ones. */
    allowForeignAppearance?: boolean | readonly string[];
    unsupportedMessage?: string;
}

function findAnnotationRef(
    pdf: PDFDocument,
    id: string,
    options: FindAnnotationOptions = {},
): { page: ReturnType<PDFDocument['getPage']>; ref: PDFRef; annotation: PDFDict } | null {
    const match = /^(\d+)R(\d+)?$/.exec(id);
    if (!match) return null;
    const objectNumber = Number(match[1]);
    const generationNumber = match[2] ? Number(match[2]) : 0;
    const allowed = options.subtypes ?? ['Highlight', 'Square', 'Text'];
    for (let index = 0; index < pdf.getPageCount(); index++) {
        const page = pdf.getPage(index);
        for (const ref of page.node.Annots()?.asArray() ?? []) {
            if (ref instanceof PDFRef && ref.objectNumber === objectNumber && ref.generationNumber === generationNumber) {
                const annotation = pdf.context.lookup(ref, PDFDict);
                const subtypeName = annotation.get(PDFName.of('Subtype'))?.toString().replace(/^\//, '') ?? '';
                if (!allowed.includes(subtypeName)) {
                    throw new Error(options.unsupportedMessage ?? 'Editing this PDF annotation type is not supported.');
                }
                const foreign = options.allowForeignAppearance;
                if (!(Array.isArray(foreign) ? foreign.includes(subtypeName) : foreign) && annotation.has(PDFName.of('AP')) &&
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
    const found = findAnnotationRef(pdf, id, {
        subtypes: ['Highlight', 'Square', 'Text', 'Ink'],
        // Only the comment changes, so another app's drawing keeps its own appearance.
        allowForeignAppearance: ['Ink'],
    });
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

function decodeAnnotationText(annotation: PDFDict, key: string): string | undefined {
    const value = annotation.lookupMaybe(PDFName.of(key), PDFString, PDFHexString);
    return value ? value.decodeText() : undefined;
}

function parsePdfColorFromAppearance(da: string | undefined, ds: string | undefined): [number, number, number] {
    const hex = ds?.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i)?.[1];
    if (hex) {
        const normalized = hex.length === 3 ? hex.split('').map((part) => part + part).join('') : hex;
        return [0, 2, 4].map((index) => Number.parseInt(normalized.slice(index, index + 2), 16) / 255) as [number, number, number];
    }
    const rgbValues = da?.match(/([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+rg\b/);
    if (rgbValues) {
        const values = rgbValues.slice(1, 4).map(Number) as [number, number, number];
        if (values.every((value) => Number.isFinite(value))) return values.map((value) => Math.min(1, Math.max(0, value))) as [number, number, number];
    }
    const gray = da?.match(/([\d.]+)\s+g\b/);
    if (gray) {
        const value = Number(gray[1]);
        if (Number.isFinite(value)) {
            const clamped = Math.min(1, Math.max(0, value));
            return [clamped, clamped, clamped];
        }
    }
    return [0, 0, 0];
}

function parseFreeTextStyle(annotation: PDFDict): { fontSize: number; color: [number, number, number] } {
    const da = decodeAnnotationText(annotation, 'DA');
    const ds = decodeAnnotationText(annotation, 'DS');
    const dsSize = ds?.match(/font-size\s*:\s*([\d.]+)\s*pt/i)?.[1];
    const daSize = da?.match(/\/[^\s]+\s+([\d.]+)\s+Tf\b/)?.[1];
    const parsedSize = Number(dsSize ?? daSize);
    const fontSize = Number.isFinite(parsedSize) && parsedSize > 0 ? Math.min(512, parsedSize) : 10;
    return { fontSize, color: parsePdfColorFromAppearance(da, ds) };
}

function annotationRect(annotation: PDFDict, label: string): PdfAnnotationRect {
    const array = annotation.lookupMaybe(PDFName.of('Rect'), PDFArray);
    if (!array || array.size() !== 4) throw new Error(`The ${label} has invalid bounds.`);
    const values = Array.from({ length: 4 }, (_, index) => array.lookup(index, PDFNumber).asNumber());
    if (!values.every(Number.isFinite)) throw new Error(`The ${label} has invalid bounds.`);
    return [Math.min(values[0], values[2]), Math.min(values[1], values[3]),
        Math.max(values[0], values[2]), Math.max(values[1], values[3])];
}

function freeTextInfo(annotation: PDFDict, id: string): PdfFreeTextInfo {
    const contents = decodeAnnotationText(annotation, 'Contents') ?? '';
    const rect = annotationRect(annotation, 'text box');
    return { id, contents, rect, ...parseFreeTextStyle(annotation) };
}

function colorToHex(color: readonly number[]): string {
    return `#${color.map((part) => Math.round(Math.min(1, Math.max(0, part)) * 255)
        .toString(16).padStart(2, '0')).join('')}`;
}

function formatPdfNumber(value: number): string {
    return Number(value.toFixed(4)).toString();
}

function updateFreeTextDefaultStyle(annotation: PDFDict, fontSize: number, color: readonly number[]): void {
    annotation.set(PDFName.of('DA'), text(
        `${formatPdfNumber(color[0])} ${formatPdfNumber(color[1])} ${formatPdfNumber(color[2])} rg /Helvetica ${formatPdfNumber(fontSize)} Tf`,
    ));
    const existing = decodeAnnotationText(annotation, 'DS') ?? '';
    const base = existing || 'color:#000000; font-family:Helvetica; font-size:10pt; font-style:normal; font-weight:normal; text-decoration:none; text-align:left; text-valign:top;';
    const updated = base
        .replace(/color\s*:\s*[^;]+/i, `color:${colorToHex(color)}`)
        .replace(/font-family\s*:\s*[^;]+/i, 'font-family:Helvetica')
        .replace(/font-size\s*:\s*[^;]+/i, `font-size:${formatPdfNumber(fontSize)}pt`);
    annotation.set(PDFName.of('DS'), text(updated));
}

function wrapFreeText(font: { widthOfTextAtSize(text: string, size: number): number }, contents: string, size: number, maxWidth: number): string[] {
    const lines: string[] = [];
    for (const paragraph of contents.replace(/\r\n?/g, '\n').split('\n')) {
        if (!paragraph.trim()) {
            lines.push('');
            continue;
        }
        let current = '';
        for (const word of paragraph.trim().split(/\s+/)) {
            const candidate = current ? `${current} ${word}` : word;
            if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
                current = candidate;
                continue;
            }
            if (current) lines.push(current);
            current = '';
            let piece = '';
            for (const character of Array.from(word)) {
                const next = piece + character;
                if (piece && font.widthOfTextAtSize(next, size) > maxWidth) {
                    lines.push(piece);
                    piece = character;
                } else {
                    piece = next;
                }
            }
            current = piece;
        }
        if (current) lines.push(current);
    }
    return lines.length ? lines : [''];
}

export async function readPdfFreeTextInfo(bytes: Uint8Array, id: string): Promise<PdfFreeTextInfo> {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const found = findAnnotationRef(pdf, id, { subtypes: ['FreeText'], allowForeignAppearance: true });
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    return freeTextInfo(found.annotation, id);
}

/** Replaces a text box's text, regenerating its appearance at the existing width and growing downward. */
export async function editPdfFreeText(bytes: Uint8Array, id: string, contents: string): Promise<Uint8Array> {
    const pdf = await loadIncremental(bytes);
    const found = findAnnotationRef(pdf, id, { subtypes: ['FreeText'], allowForeignAppearance: true });
    if (!found) throw new Error(`PDF annotation ${id} no longer exists.`);
    const { annotation } = found;
    const style = parseFreeTextStyle(annotation);
    const rect = annotationRect(annotation, 'text box');
    const width = rect[2] - rect[0];
    const top = rect[3];
    const originalHeight = rect[3] - rect[1];
    if (!(width > 0) || !(originalHeight > 0)) throw new Error('The text box has invalid bounds.');
    const normalized = contents.replace(/\r\n?/g, '\n');
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const charset = new Set(font.getCharacterSet());
    for (const character of Array.from(normalized)) {
        if (character === '\n' || character === '\r' || character === '\t') continue;
        const codepoint = character.codePointAt(0);
        if (codepoint === undefined || !charset.has(codepoint)) {
            throw new Error(`Helvetica cannot encode "${character}"; the text box was not changed.`);
        }
    }
    const padding = 1;
    const lines = wrapFreeText(font, normalized, style.fontSize, Math.max(1, width - padding * 2));
    const lineHeight = font.heightAtSize(style.fontSize) * 1.18;
    const ascent = font.heightAtSize(style.fontSize, { descender: false });
    const fullHeight = font.heightAtSize(style.fontSize);
    const neededHeight = padding * 2 + Math.max(0, lines.length - 1) * lineHeight + fullHeight;
    const newHeight = Math.max(originalHeight, Math.ceil(neededHeight * 100) / 100);
    const newRect: PdfAnnotationRect = [rect[0], top - newHeight, rect[2], top];
    const operators: PDFOperator[] = [];
    lines.forEach((line, index) => {
        const y = newHeight - padding - ascent - index * lineHeight;
        operators.push(...drawText(font.encodeText(line), {
            color: rgb(style.color[0], style.color[1], style.color[2]),
            font: 'Helvetica',
            size: style.fontSize,
            rotate: degrees(0),
            xSkew: degrees(0),
            ySkew: degrees(0),
            x: padding,
            y,
        }));
    });
    const appearance = pdf.context.formXObject(operators, {
        BBox: [0, 0, width, newHeight],
        Resources: { Font: { Helvetica: font.ref } },
    });
    const appearanceRef = pdf.context.register(appearance);
    const existingAppearances = annotation.lookupMaybe(PDFName.of('AP'), PDFDict);
    if (existingAppearances) existingAppearances.set(PDFName.of('N'), appearanceRef);
    else annotation.set(PDFName.of('AP'), pdf.context.obj({ N: appearanceRef }));
    annotation.set(PDFName.of('Contents'), text(normalized));
    annotation.delete(PDFName.of('RC'));
    annotation.set(PDFName.of('Rect'), pdf.context.obj(newRect));
    updateFreeTextDefaultStyle(annotation, style.fontSize, style.color);
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}

function cleanupDeletedAnnotationGroups(
    pdf: PDFDocument,
    deletedRefs: ReadonlySet<string>,
    deletedNames: ReadonlySet<string>,
): void {
    for (let pageIndex = 0; pageIndex < pdf.getPageCount(); pageIndex++) {
        const page = pdf.getPage(pageIndex);
        for (const ref of page.node.Annots()?.asArray() ?? []) {
            if (!(ref instanceof PDFRef) || deletedRefs.has(`${ref.objectNumber}:${ref.generationNumber}`)) continue;
            const annotation = pdf.context.lookupMaybe(ref, PDFDict);
            if (!annotation) continue;
            const replyTarget = annotation.get(PDFName.of('IRT'));
            if (replyTarget instanceof PDFRef && deletedRefs.has(`${replyTarget.objectNumber}:${replyTarget.generationNumber}`)) {
                annotation.delete(PDFName.of('IRT'));
                annotation.delete(PDFName.of('RT'));
            }
            const nesting = annotation.get(PDFName.of('GroupNesting'));
            if (nesting instanceof PDFArray) {
                const kept = nesting.asArray().filter((entry, index) =>
                    index === 0 || !deletedNames.has(entry instanceof PDFName ? entry.decodeText().replace(/^\//, '') : entry.toString()));
                if (kept.length <= 2) annotation.delete(PDFName.of('GroupNesting'));
                else annotation.set(PDFName.of('GroupNesting'), pdf.context.obj(kept));
            }
        }
    }
}

export async function deletePdfAnnotation(bytes: Uint8Array, idOrIds: string | readonly string[]): Promise<Uint8Array> {
    const ids = [...new Set(typeof idOrIds === 'string' ? [idOrIds] : idOrIds)];
    const pdf = await loadIncremental(bytes);
    const found = ids.map((id) => {
        const match = findAnnotationRef(pdf, id, {
            subtypes: PDF_DELETABLE_ANNOTATION_SUBTYPES,
            allowForeignAppearance: true,
            unsupportedMessage: 'Deleting this PDF annotation type is not supported.',
        });
        if (!match) throw new Error(`PDF annotation ${id} no longer exists.`);
        return match;
    });
    const deletedRefs = new Set(found.map(({ ref }) => `${ref.objectNumber}:${ref.generationNumber}`));
    const deletedNames = new Set(found.map(({ annotation }) => decodeAnnotationText(annotation, 'NM'))
        .filter((name): name is string => !!name));
    for (const match of found) {
        removeNotePopup(pdf, match.annotation);
        match.page.node.removeAnnot(match.ref);
    }
    cleanupDeletedAnnotationGroups(pdf, deletedRefs, deletedNames);
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}

export interface PdfInkAddStroke {
    /** Caller key used to map the created annotation id in the result. */
    key: string;
    page: number;
    lines: InkPoint[][];
    color: [number, number, number];
    width: number;
    opacity?: number;
    blendMode?: InkStroke['blendMode'];
    colorName?: InkColorName;
}

export type PdfInkOp =
    | { kind: 'add'; strokes: PdfInkAddStroke[] }
    | { kind: 'move'; ids: string[]; dx: number; dy: number }
    | { kind: 'recolor'; ids: string[]; color: [number, number, number]; colorName?: InkColorName; width?: number }
    | { kind: 'delete'; ids: string[] }
    | { kind: 'restore'; items: { id: string; page?: number }[] };

export interface PdfInkBatchResult {
    bytes: Uint8Array;
    ids: Record<string, string>;
}

export interface PdfInkStrokeRecord {
    id: string;
    page: number;
    stroke: InkStroke;
    opacity: number;
    owned: boolean;
}

const INK_PRIVATE_KEY = 'HTMLPlusPlusInk';

function inkNumber(value: number, digits = 3): number {
    const scale = 10 ** digits;
    return Math.round(value * scale) / scale;
}

function inkDigest(
    lines: readonly InkPoint[][], color: readonly number[], width: number, opacity: number,
): string {
    const canonical = JSON.stringify({
        lines: lines.map((line) => line.map((point) => [inkNumber(point.x), inkNumber(point.y)])),
        color: color.map((component) => inkNumber(component, 4)),
        width: inkNumber(width),
        opacity: inkNumber(opacity),
    });
    let hash = 0x811c9dc5;
    for (let index = 0; index < canonical.length; index++) {
        hash ^= canonical.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}

function withStoredPressure(
    lines: InkPoint[][], pressures: readonly number[][] | null,
): InkPoint[][] {
    if (!pressures) return lines;
    return lines.map((line, lineIndex) => {
        const pressureLine = pressures[lineIndex];
        if (!pressureLine || pressureLine.length !== line.length) return line;
        return line.map((point, pointIndex) => {
            const value = pressureLine[pointIndex];
            if (!Number.isFinite(value)) return point;
            return { ...point, pressure: Math.min(1, Math.max(0, value / 255)) };
        });
    });
}

function readInkPrivate(
    annotation: PDFDict, lines: readonly InkPoint[][], color: readonly number[], width: number, opacity: number,
): number[][] | null {
    const raw = decodeAnnotationText(annotation, INK_PRIVATE_KEY);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as { v?: unknown; d?: unknown; p?: unknown };
        if (parsed.v !== 1 || parsed.d !== inkDigest(lines, color, width, opacity) || !Array.isArray(parsed.p)) return null;
        const pressures = parsed.p;
        if (!pressures.every((line) => Array.isArray(line) && line.every((value) => typeof value === 'number'))) return null;
        if (pressures.length !== lines.length || pressures.some((line, index) => line.length !== lines[index].length)) return null;
        return pressures;
    } catch {
        return null;
    }
}

function writeInkPrivate(
    pdf: PDFDocument, annotation: PDFDict, lines: readonly InkPoint[][], color: readonly number[],
    width: number, opacity: number, pressures: readonly number[][] | null,
): void {
    const payload = JSON.stringify({
        v: 1,
        d: inkDigest(lines, color, width, opacity),
        p: pressures ?? lines.map((line) => line.map((point) => {
            const value = typeof point.pressure === 'number' && Number.isFinite(point.pressure)
                ? Math.min(1, Math.max(0, point.pressure)) : 1;
            return Math.round(value * 255);
        })),
    });
    annotation.set(PDFName.of(INK_PRIVATE_KEY), text(payload));
}

function readInkWidth(annotation: PDFDict): number {
    const border = annotation.lookupMaybe(PDFName.of('BS'), PDFDict);
    const borderWidth = border?.lookupMaybe(PDFName.of('W'), PDFNumber)?.asNumber();
    if (typeof borderWidth === 'number' && Number.isFinite(borderWidth) && borderWidth > 0) return borderWidth;
    const legacy = annotation.lookupMaybe(PDFName.of('Border'), PDFArray);
    if (legacy && legacy.size() >= 3) {
        const number = legacy.lookup(2, PDFNumber).asNumber();
        if (Number.isFinite(number) && number > 0) return number;
    }
    return 1;
}

function readInkOpacity(annotation: PDFDict): number {
    const value = annotation.lookupMaybe(PDFName.of('CA'), PDFNumber)?.asNumber();
    return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
}

function readInkColor(annotation: PDFDict): InkRgb {
    const raw = annotation.lookupMaybe(PDFName.of('C'), PDFArray);
    if (!raw) return [0, 0, 0];
    const components: number[] = [];
    for (let index = 0; index < raw.size(); index++) {
        const value = raw.lookup(index, PDFNumber)?.asNumber();
        if (typeof value !== 'number' || !Number.isFinite(value)) return [0, 0, 0];
        components.push(Math.min(1, Math.max(0, value)));
    }
    if (components.length === 1) return [components[0], components[0], components[0]];
    if (components.length === 3) return [components[0], components[1], components[2]];
    if (components.length === 4) {
        const [c, m, y, k] = components;
        return [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];
    }
    return [0, 0, 0];
}

function readInkLines(annotation: PDFDict): InkPoint[][] {
    const raw = annotation.lookupMaybe(PDFName.of('InkList'), PDFArray);
    if (!raw) return [];
    const lines: InkPoint[][] = [];
    for (let lineIndex = 0; lineIndex < raw.size(); lineIndex++) {
        const entry = raw.lookupMaybe(lineIndex, PDFArray);
        if (!entry) continue;
        const numbers: number[] = [];
        for (let index = 0; index < entry.size(); index++) {
            const value = entry.lookup(index, PDFNumber)?.asNumber();
            if (typeof value !== 'number' || !Number.isFinite(value)) continue;
            numbers.push(value);
        }
        const line: InkPoint[] = [];
        for (let index = 0; index + 1 < numbers.length; index += 2) line.push({ x: numbers[index], y: numbers[index + 1] });
        if (line.length) lines.push(line);
    }
    return lines;
}

function writeInkLines(context: PDFContext, lines: readonly InkPoint[][]): PDFArray {
    return context.obj(lines.map((line) => line.flatMap((point) => [point.x, point.y])));
}

function inkObjectBounds(lines: readonly InkPoint[][], width: number): PdfAnnotationRect {
    const bounds = inkStrokeBounds({ lines, width });
    if (!bounds || !bounds.every(Number.isFinite)) throw new Error('The ink stroke has invalid coordinates.');
    const pad = Math.max(0.5, width * 0.1);
    const left = bounds[0] - pad;
    const bottom = bounds[1] - pad;
    const right = bounds[2] + pad;
    const top = bounds[3] + pad;
    return [left, bottom, Math.max(right, left + 0.5), Math.max(top, bottom + 0.5)];
}

function inkAppearance(
    context: PDFContext, lines: readonly InkPoint[][], width: number,
    color: readonly [number, number, number], opacity: number, rect: PdfAnnotationRect,
    blendMode?: InkStroke['blendMode'],
): PDFContentStream {
    const [left, bottom, right, top] = rect;
    const widthPt = right - left;
    const heightPt = top - bottom;
    if (![left, bottom, right, top, width, opacity].every(Number.isFinite) || widthPt <= 0 || heightPt <= 0) {
        throw new Error('The ink appearance has invalid bounds.');
    }
    const polygons = outlineInkStroke({ lines, width });
    const operators: PDFOperator[] = [];
    const translucent = opacity < 1 || blendMode === 'multiply';
    if (translucent) operators.push(setGraphicsState(PDFName.of('InkAlpha')));
    operators.push(setFillingRgbColor(color[0], color[1], color[2]));
    for (const polygon of polygons) {
        const points = polygon.points;
        if (!points.length) continue;
        operators.push(moveTo(points[0].x - left, points[0].y - bottom));
        for (let index = 1; index < points.length; index++) {
            operators.push(lineTo(points[index].x - left, points[index].y - bottom));
        }
        operators.push(closePath());
    }
    if (polygons.length) operators.push(fill());
    return context.formXObject(operators, {
        BBox: [0, 0, widthPt, heightPt],
        Resources: translucent ? {
            ExtGState: { InkAlpha: { ca: opacity, ...(blendMode === 'multiply' ? { BM: PDFName.of('Multiply') } : {}) } },
        } : {},
    });
}

function readInkBlendMode(annotation: PDFDict): InkStroke['blendMode'] {
    const appearances = annotation.lookup(PDFName.of('AP'));
    if (!(appearances instanceof PDFDict)) return undefined;
    const appearance = appearances.lookup(PDFName.of('N'));
    if (!(appearance instanceof PDFRawStream)) return undefined;
    const resources = appearance.dict.lookup(PDFName.of('Resources'));
    if (!(resources instanceof PDFDict)) return undefined;
    const graphics = resources.lookup(PDFName.of('ExtGState'));
    if (!(graphics instanceof PDFDict)) return undefined;
    const state = graphics.lookup(PDFName.of('InkAlpha'));
    return state instanceof PDFDict && state.get(PDFName.of('BM')) === PDFName.of('Multiply') ? 'multiply' : undefined;
}

/** Adds, moves, recolors, deletes or restores standard PDF /Ink annotations in one incremental revision. */
export async function applyPdfInkOps(
    bytes: Uint8Array, ops: readonly PdfInkOp[],
): Promise<PdfInkBatchResult> {
    const pdf = await loadIncremental(bytes);
    const context = pdf.context;
    const ids: Record<string, string> = {};
    for (const op of ops) {
        if (op.kind === 'add') {
            for (const input of op.strokes) {
                const page = assertPage(pdf, input.page).page;
                const lines = cleanInkLines(input.lines);
                if (!lines.length) throw new Error('An ink stroke needs at least one point.');
                if (!(input.width > 0) || !Number.isFinite(input.width)) throw new Error('The ink stroke width is invalid.');
                const color = input.color.map((value) => Math.min(1, Math.max(0, value))) as [number, number, number];
                if (color.length !== 3 || !color.every(Number.isFinite)) throw new Error('The ink stroke color is invalid.');
                const opacity = Math.min(1, Math.max(0, input.opacity ?? 1));
                const rect = inkObjectBounds(lines, input.width);
                const appearance = inkAppearance(context, lines, input.width, color, opacity, rect, input.blendMode);
                const annotation = context.obj({
                    Type: PDFName.of('Annot'),
                    Subtype: PDFName.of('Ink'),
                    Rect: context.obj(rect),
                    InkList: writeInkLines(context, lines),
                    C: context.obj(color),
                    CA: context.obj(opacity),
                    F: context.obj(4),
                    BS: context.obj({ W: input.width, S: PDFName.of('S') }),
                    P: page.ref,
                    AP: { N: context.register(appearance) },
                    HTMLPlusPlusAppearance: PDFName.of('v1'),
                });
                const ref = context.register(annotation);
                const id = annotationRefId(ref);
                annotation.set(PDFName.of('NM'), text(id));
                writeInkPrivate(pdf, annotation, lines, color, input.width, opacity, null);
                page.node.addAnnot(ref);
                ids[input.key] = id;
            }
            continue;
        }
        if (op.kind === 'delete') {
            const unique = [...new Set(op.ids)];
            const found = unique.map((id) => {
                const match = findAnnotationRef(pdf, id, {
                    subtypes: ['Ink'], allowForeignAppearance: true,
                    unsupportedMessage: 'Only ink annotations can be erased as ink.',
                });
                if (!match) throw new Error(`PDF ink annotation ${id} no longer exists.`);
                return match;
            });
            const deletedRefs = new Set(found.map(({ ref }) => `${ref.objectNumber}:${ref.generationNumber}`));
            const deletedNames = new Set(found.map(({ annotation }) => decodeAnnotationText(annotation, 'NM'))
                .filter((name): name is string => !!name));
            for (const match of found) {
                removeNotePopup(pdf, match.annotation);
                match.page.node.removeAnnot(match.ref);
            }
            cleanupDeletedAnnotationGroups(pdf, deletedRefs, deletedNames);
            continue;
        }
        if (op.kind === 'restore') {
            for (const item of op.items) {
                const match = /^(\d+)R(\d+)?$/.exec(item.id);
                if (!match) throw new Error(`PDF ink annotation ${item.id} cannot be restored.`);
                const ref = PDFRef.of(Number(match[1]), match[2] ? Number(match[2]) : 0);
                const annotation = pdf.context.lookupMaybe(ref, PDFDict);
                if (!annotation || annotation.get(PDFName.of('Subtype')) !== PDFName.of('Ink')) {
                    throw new Error(`PDF ink annotation ${item.id} is unavailable for restore.`);
                }
                let page = item.page ? assertPage(pdf, item.page).page : undefined;
                if (!page) {
                    const pageRef = annotation.get(PDFName.of('P'));
                    if (pageRef instanceof PDFRef) {
                        for (let index = 0; index < pdf.getPageCount(); index++) {
                            const candidate = pdf.getPage(index);
                            if (candidate.ref === pageRef || (candidate.ref.objectNumber === pageRef.objectNumber &&
                                candidate.ref.generationNumber === pageRef.generationNumber)) {
                                page = candidate;
                                break;
                            }
                        }
                    }
                }
                if (!page) throw new Error(`PDF ink annotation ${item.id} has no page to restore to.`);
                const annots = page.node.Annots()?.asArray() ?? [];
                const present = annots.some((entry) => entry instanceof PDFRef && entry.objectNumber === ref.objectNumber &&
                    entry.generationNumber === ref.generationNumber);
                if (!present) page.node.addAnnot(ref);
            }
            continue;
        }
        const unique = [...new Set(op.ids)];
        const matches = unique.map((id) => {
            const match = findAnnotationRef(pdf, id, {
                subtypes: ['Ink'], allowForeignAppearance: true,
                unsupportedMessage: 'Only ink annotations can be edited as ink.',
            });
            if (!match) throw new Error(`PDF ink annotation ${id} no longer exists.`);
            return match;
        });
        if (op.kind === 'move') {
            if (!Number.isFinite(op.dx) || !Number.isFinite(op.dy)) throw new Error('The ink move is invalid.');
            for (const { annotation } of matches) {
                const lines = readInkLines(annotation);
                if (!lines.length) throw new Error('The PDF ink annotation has no InkList points.');
                const color = readInkColor(annotation);
                const width = readInkWidth(annotation);
                const opacity = readInkOpacity(annotation);
                const pressures = readInkPrivate(annotation, lines, color, width, opacity);
                const moved = lines.map((line) => line.map((point) => ({ ...point, x: point.x + op.dx, y: point.y + op.dy })));
                annotation.set(PDFName.of('InkList'), writeInkLines(context, moved));
                const rect = annotation.lookupMaybe(PDFName.of('Rect'), PDFArray);
                if (rect && rect.size() === 4) {
                    const values = Array.from({ length: 4 }, (_, index) => rect.lookup(index, PDFNumber).asNumber());
                    if (values.every(Number.isFinite)) {
                        annotation.set(PDFName.of('Rect'), context.obj([
                            values[0] + op.dx, values[1] + op.dy, values[2] + op.dx, values[3] + op.dy,
                        ]));
                    }
                }
                if (pressures) writeInkPrivate(pdf, annotation, moved, color, width, opacity, pressures);
                else annotation.delete(PDFName.of(INK_PRIVATE_KEY));
            }
            continue;
        }
        if (op.kind === 'recolor') {
            const color = op.color.map((value) => Math.min(1, Math.max(0, value))) as [number, number, number];
            if (color.length !== 3 || !color.every(Number.isFinite)) throw new Error('The ink color is invalid.');
            for (const { annotation } of matches) {
                const lines = readInkLines(annotation);
                if (!lines.length) throw new Error('The PDF ink annotation has no InkList points.');
                const oldColor = readInkColor(annotation);
                const oldWidth = readInkWidth(annotation);
                const opacity = readInkOpacity(annotation);
                const width = op.width !== undefined && Number.isFinite(op.width) && op.width > 0 ? op.width : oldWidth;
                const pressures = readInkPrivate(annotation, lines, oldColor, oldWidth, opacity);
                const styledLines = withStoredPressure(lines, pressures);
                const rect = annotation.lookupMaybe(PDFName.of('Rect'), PDFArray);
                const values = rect && rect.size() === 4
                    ? Array.from({ length: 4 }, (_, index) => rect.lookup(index, PDFNumber).asNumber()) : null;
                const bounds = inkObjectBounds(lines, width);
                const targetRect = values && values.every(Number.isFinite)
                    ? [values[0], values[1], values[2], values[3]] as PdfAnnotationRect : bounds;
                const appearance = inkAppearance(context, styledLines, width, color, opacity, targetRect, readInkBlendMode(annotation));
                const appearances = annotation.lookupMaybe(PDFName.of('AP'), PDFDict);
                if (appearances) appearances.set(PDFName.of('N'), context.register(appearance));
                else annotation.set(PDFName.of('AP'), context.obj({ N: context.register(appearance) }));
                annotation.set(PDFName.of('C'), context.obj(color));
                if (op.width !== undefined) annotation.set(PDFName.of('BS'), context.obj({ W: width, S: PDFName.of('S') }));
                writeInkPrivate(pdf, annotation, lines, color, width, opacity, pressures);
            }
            continue;
        }
        throw new Error('Unsupported PDF ink operation.');
    }
    return { bytes: await pdf.save({ useObjectStreams: false, updateFieldAppearances: false }), ids };
}

/** Reads stored /Ink annotations, preserving pressure when HTML++ wrote and has not been externally modified. */
export async function readPdfInkRecords(bytes: Uint8Array): Promise<PdfInkStrokeRecord[]> {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: false, preserveXFA: true });
    const records: PdfInkStrokeRecord[] = [];
    for (let index = 0; index < pdf.getPageCount(); index++) {
        const page = pdf.getPage(index);
        for (const ref of page.node.Annots()?.asArray() ?? []) {
            if (!(ref instanceof PDFRef)) continue;
            const annotation = pdf.context.lookupMaybe(ref, PDFDict);
            if (!annotation || annotation.get(PDFName.of('Subtype')) !== PDFName.of('Ink')) continue;
            const lines = readInkLines(annotation);
            if (!lines.length) continue;
            const color = readInkColor(annotation);
            const width = readInkWidth(annotation);
            const opacity = readInkOpacity(annotation);
            const pressures = readInkPrivate(annotation, lines, color, width, opacity);
            const styled = withStoredPressure(lines, pressures);
            const colorName = inkColorNameForColor(color, 0.01);
            const blendMode = readInkBlendMode(annotation);
            const referenceId = annotationRefId(ref);
            records.push({
                id: referenceId, page: index + 1, opacity,
                owned: annotation.get(PDFName.of('HTMLPlusPlusAppearance')) === PDFName.of('v1'),
                stroke: {
                    id: referenceId, lines: styled, color, width,
                    ...(opacity < 1 ? { opacity } : {}),
                    ...(blendMode ? { blendMode } : {}),
                    ...(colorName ? { colorName } : {}), page: index + 1, saved: true,
                },
            });
        }
    }
    return records;
}
