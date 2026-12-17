export const PDF_PLUS_COMPAT_VERSION = '0.40';

export interface PdfSubpath {
    page?: number;
    selection?: [number, number, number, number];
    annotation?: string;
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
