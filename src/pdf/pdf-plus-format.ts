export const PDF_PLUS_COMPAT_VERSION = '0.40';

export interface PdfSubpath {
    page?: number;
    selection?: [number, number, number, number];
    annotation?: string;
    /** Explicit ink stroke annotation IDs for a drawing link. */
    strokes?: string[];
    note?: string;
    rect?: [number, number, number, number];
    offset?: { left: number; top: number; zoom?: number };
    search?: string;
    color?: string;
    searchOptions?: Partial<Record<'phraseSearch' | 'caseSensitive' | 'matchDiacritics' | 'entireWord' | 'highlightAll', boolean>>;
}

export interface PdfTextSelection {
    page: number;
    range: [number, number, number, number];
    text: string;
}

export interface PdfViewPosition {
    page: number;
    left: number;
    top: number;
    zoom: number;
}

export function buildPdfRectSubpath(
    page: number,
    rect: readonly [number, number, number, number],
): string | null {
    if (!Number.isInteger(page) || page < 1 || !rect.every(Number.isFinite)) return null;
    const [x1, y1, x2, y2] = rect;
    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    const right = Math.max(x1, x2);
    const bottom = Math.max(y1, y2);
    if (left === right || top === bottom) return null;
    return `#page=${page}&rect=${left},${top},${right},${bottom}`;
}

export function buildPdfPageSubpath(page: number): string | null {
    if (!Number.isInteger(page) || page < 1) return null;
    return `#page=${page}`;
}

const PDF_ANNOTATION_ID = /^\d+R(?:\d+)?$/;

export function buildPdfNoteSubpath(page: number, annotation: string): string | null {
    if (!Number.isInteger(page) || page < 1 || !PDF_ANNOTATION_ID.test(annotation)) return null;
    const encoded = encodeURIComponent(annotation);
    return `#page=${page}&annotation=${encoded}&note=${encoded}`;
}

/** Build a PDF annotation destination; drawing links list every explicit ink stroke. */
export function buildPdfAnnotationSubpath(page: number, annotation: string, strokes?: readonly string[]): string | null {
    if (!Number.isInteger(page) || page < 1 || !PDF_ANNOTATION_ID.test(annotation)) return null;
    const ids: string[] = [];
    for (const id of [annotation, ...(strokes ?? [])]) {
        if (!PDF_ANNOTATION_ID.test(id)) return null;
        if (!ids.includes(id)) ids.push(id);
    }
    const suffix = strokes?.length ? `&strokes=${ids.join(',')}` : '';
    return `#page=${page}&annotation=${encodeURIComponent(annotation)}${suffix}`;
}

/** The annotation IDs a PDF annotation/drawing subpath addresses, in link order. */
export function pdfSubpathAnnotationIds(subpath: Pick<PdfSubpath, 'annotation' | 'strokes'>): string[] {
    const ids: string[] = [];
    if (subpath.annotation) ids.push(subpath.annotation);
    for (const id of subpath.strokes ?? []) if (!ids.includes(id)) ids.push(id);
    return ids;
}

export function buildPdfViewSubpath(position: Omit<PdfViewPosition, 'zoom'> & { zoom?: number }): string | null {
    const { page, left, top, zoom } = position;
    if (!Number.isInteger(page) || page < 1 ||
        ![left, top].every(Number.isFinite) ||
        (zoom !== undefined && (!Number.isFinite(zoom) || zoom <= 0))) return null;
    return `#page=${page}&offset=${left},${top}${zoom === undefined ? '' : `,${zoom}`}`;
}

export function buildPdfSelectionSubpath(selection: PdfTextSelection, color: string): string {
    const [startIndex, startOffset, endIndex, endOffset] = selection.range;
    const safeColor = /^[a-z][a-z0-9_-]*$/i.test(color) ? color : "yellow";
    return `#page=${selection.page}&selection=${startIndex},${startOffset},${endIndex},${endOffset}&color=${safeColor}`;
}

function numericTuple(value: string | null, lengths: readonly number[]): number[] | null {
    if (!value) return null;
    const parts = value.split(',').map((part) => part.trim());
    if (!lengths.includes(parts.length) || parts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(part))) return null;
    const values = parts.map(Number);
    return values.every(Number.isFinite) ? values : null;
}

export function parsePdfSubpath(subpath: string): PdfSubpath {
    const raw = subpath.startsWith('#') ? subpath.slice(1) : subpath;
    let params: URLSearchParams;
    try {
        params = new URLSearchParams(raw);
    } catch {
        return {};
    }
    const result: PdfSubpath = {};
    const page = Number(params.get('page'));
    if (Number.isInteger(page) && page > 0) result.page = page;
    const selection = numericTuple(params.get('selection'), [4]);
    if (selection) result.selection = selection as [number, number, number, number];
    const annotation = params.get('annotation');
    if (annotation) result.annotation = annotation;
    const strokes = params.get('strokes')?.split(',') ?? [];
    const validStrokes: string[] = [];
    for (const id of strokes) {
        if (PDF_ANNOTATION_ID.test(id) && !validStrokes.includes(id)) validStrokes.push(id);
    }
    if (validStrokes.length) result.strokes = validStrokes;
    const note = params.get('note');
    if (note && note === annotation) result.note = note;
    const rect = numericTuple(params.get('rect'), [4]);
    if (rect) result.rect = rect as [number, number, number, number];
    const offset = numericTuple(params.get('offset'), [2, 3]);
    if (offset) {
        const [left, top, zoom] = offset;
        result.offset = offset.length === 3 ? { left, top, zoom } : { left, top };
    }
    const search = params.get('search');
    const color = params.get('color');
    if (color) result.color = color;
    if (search) {
        result.search = search;
        for (const [parameter, option] of [
            ['phrase', 'phraseSearch'], ['caseSensitive', 'caseSensitive'],
            ['matchDiacritics', 'matchDiacritics'], ['entireWord', 'entireWord'], ['highlightAll', 'highlightAll'],
        ] as const) {
            const value = params.get(parameter);
            if (value === 'true' || value === 'false') (result.searchOptions ??= {})[option] = value === 'true';
        }
    }
    return result;
}
