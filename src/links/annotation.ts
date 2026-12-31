import type { TextQuoteSelector } from '../text-anchor';

const HIGHLIGHT_ID = /^(?:[0-9]+|[a-z0-9]{8})$/i;
const NOTE_ID = /^[0-9]+$/;
const AREA_ID = /^[a-z0-9_-]{1,128}$/i;
const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export interface AreaAnnotationSubpath {
    type: 'area';
    id: string;
    anchor: string;
    rect: { left: number; top: number; right: number; bottom: number };
    layoutWidth: number;
    color?: string;
}

export type AnnotationSubpath =
    | { type: 'highlight'; id: string; color?: string }
    | { type: 'quote'; quote: TextQuoteSelector; color?: string; nth?: number }
    /** A SingleFile note by its native `data-note-id`, independent of any highlight it is attached to. */
    | { type: 'note'; id: string }
    /** Saved inline HTML ink SVG by its `data-hpp-ink-id`. */
    | { type: 'ink'; id: string; strokes?: string[] }
    | AreaAnnotationSubpath;

function exactlyOne(params: URLSearchParams, key: string): string | null {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : null;
}

function validArea(area: AreaAnnotationSubpath): boolean {
    const { left, top, right, bottom } = area.rect;
    return AREA_ID.test(area.id) && area.anchor.length > 0 && area.anchor.length <= 256 &&
        [left, top, right, bottom, area.layoutWidth].every(Number.isFinite) &&
        right > left && bottom > top && area.layoutWidth > 0;
}

/** Parse HTML++ annotation subpaths without interpreting unrelated heading/block links. */
export function parseAnnotationSubpath(subpath: string): AnnotationSubpath | null {
    const value = subpath.startsWith('#') ? subpath.slice(1) : subpath;
    const params = new URLSearchParams(value);
    if (params.has('area')) {
        for (const key of params.keys()) if (!['area', 'v', 'anchor', 'rect', 'width', 'color'].includes(key)) return null;
        const id = exactlyOne(params, 'area');
        const version = exactlyOne(params, 'v');
        const anchor = exactlyOne(params, 'anchor');
        const rect = exactlyOne(params, 'rect')?.split(',');
        const width = exactlyOne(params, 'width');
        const colors = params.getAll('color');
        if (id === null || version !== '1' || anchor === null || !rect || rect.length !== 4 ||
            rect.some((part) => !NUMBER.test(part)) || width === null || !NUMBER.test(width) || colors.length > 1) return null;
        const [left, top, right, bottom] = rect.map(Number);
        const area: AreaAnnotationSubpath = {
            type: 'area', id, anchor, rect: { left, top, right, bottom }, layoutWidth: Number(width),
            ...(colors[0] ? { color: colors[0] } : {}),
        };
        return validArea(area) ? area : null;
    }
    if (params.has('note')) {
        const noteId = exactlyOne(params, 'note');
        if (noteId === null || !NOTE_ID.test(noteId)) return null;
        for (const key of params.keys()) if (key !== 'note') return null;
        return { type: 'note', id: noteId };
    }
    if (params.has('ink')) {
        const inkId = exactlyOne(params, 'ink');
        if (inkId === null || !AREA_ID.test(inkId)) return null;
        for (const key of params.keys()) if (!['ink', 'strokes'].includes(key)) return null;
        if (!params.has('strokes')) return { type: 'ink', id: inkId };
        const strokes = exactlyOne(params, 'strokes')?.split(',');
        if (!strokes || strokes[0] !== inkId || strokes.some((id) => !AREA_ID.test(id)) ||
            new Set(strokes).size !== strokes.length) return null;
        return { type: 'ink', id: inkId, strokes };
    }
    const highlightId = exactlyOne(params, 'hl');
    const exact = exactlyOne(params, 'q');
    const colorValues = params.getAll('color');
    const color = colorValues.length === 0 ? undefined : colorValues.length === 1 ? colorValues[0] : null;
    if (color === null) return null;

    if (highlightId !== null) {
        if (!HIGHLIGHT_ID.test(highlightId) || exact !== null || params.has('p') || params.has('s') || params.has('t')) return null;
        for (const key of params.keys()) if (!['hl', 'color'].includes(key)) return null;
        return { type: 'highlight', id: highlightId, ...(color ? { color } : {}) };
    }

    if (exact === null || exact.length === 0 || params.getAll('q').length !== 1) return null;
    const prefix = exactlyOne(params, 'p');
    const suffix = exactlyOne(params, 's');
    if (prefix === null || suffix === null) return null;
    const nthValue = params.getAll('t');
    if (nthValue.length > 1) return null;
    let nth: number | undefined;
    if (nthValue.length === 1) {
        nth = Number(nthValue[0]);
        if (!Number.isSafeInteger(nth) || nth < 1) return null;
    }
    for (const key of params.keys()) if (!['q', 'p', 's', 't', 'color'].includes(key)) return null;
    return {
        type: 'quote',
        quote: { exact, prefix, suffix },
        ...(color ? { color } : {}),
        ...(nth ? { nth } : {}),
    };
}

/** Build an encoded HTML++ subpath suitable for a wikilink or Markdown link. */
export function buildAnnotationSubpath(annotation: AnnotationSubpath): string {
    const params = new URLSearchParams();
    if (annotation.type === 'highlight') {
        if (!HIGHLIGHT_ID.test(annotation.id)) throw new TypeError('Highlight ids must be numeric SingleFile ids or eight base36 characters.');
        params.set('hl', annotation.id);
        if (annotation.color) params.set('color', annotation.color);
    } else if (annotation.type === 'note') {
        if (!NOTE_ID.test(annotation.id)) throw new TypeError('Note ids must be numeric SingleFile note ids.');
        params.set('note', annotation.id);
    } else if (annotation.type === 'ink') {
        if (!AREA_ID.test(annotation.id)) throw new TypeError('Ink ids must be safe snapshot element ids.');
        params.set('ink', annotation.id);
        if (annotation.strokes) {
            if (annotation.strokes[0] !== annotation.id || annotation.strokes.some((id) => !AREA_ID.test(id)) ||
                new Set(annotation.strokes).size !== annotation.strokes.length) {
                throw new TypeError('An ink drawing requires unique safe stroke ids starting with its primary id.');
            }
            params.set('strokes', annotation.strokes.join(','));
        }
    } else if (annotation.type === 'area') {
        if (!validArea(annotation)) throw new TypeError('Area annotations require a valid ID, anchor, bounds and layout width.');
        params.set('area', annotation.id);
        params.set('v', '1');
        params.set('anchor', annotation.anchor);
        params.set('rect', [annotation.rect.left, annotation.rect.top, annotation.rect.right, annotation.rect.bottom].join(','));
        params.set('width', String(annotation.layoutWidth));
        if (annotation.color) params.set('color', annotation.color);
    } else {
        if (!annotation.quote.exact) throw new TypeError('Quote selectors require non-empty exact text.');
        params.set('q', annotation.quote.exact);
        params.set('p', annotation.quote.prefix);
        params.set('s', annotation.quote.suffix);
        if (annotation.nth !== undefined) {
            if (!Number.isSafeInteger(annotation.nth) || annotation.nth < 1) throw new RangeError('Quote occurrence must be a positive integer.');
            params.set('t', String(annotation.nth));
        }
        if (annotation.color) params.set('color', annotation.color);
    }
    return '#' + params.toString();
}

export type LinkTemplateValues = Readonly<Record<string, string>>;

/** Substitute declared `{{variable}}` values; unknown variables are an explicit template error. */
export function renderLinkTemplate(template: string, values: LinkTemplateValues): string {
    return template.replace(/\{\{([^{}]+)\}\}/gu, (_match, rawName: string) => {
        const name = rawName.trim();
        if (!Object.prototype.hasOwnProperty.call(values, name)) {
            throw new Error('Unknown link template variable: ' + name);
        }
        return values[name];
    });
}
