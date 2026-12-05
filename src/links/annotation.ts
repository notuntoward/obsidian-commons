import type { TextQuoteSelector } from '../text-anchor';

const HIGHLIGHT_ID = /^(?:[0-9]+|[a-z0-9]{8})$/i;
const NOTE_ID = /^[0-9]+$/;

export type AnnotationSubpath =
    | { type: 'highlight'; id: string; color?: string }
    | { type: 'quote'; quote: TextQuoteSelector; color?: string; nth?: number }
    /** A SingleFile note by its native `data-note-id`, independent of any highlight it is attached to. */
    | { type: 'note'; id: string };

function exactlyOne(params: URLSearchParams, key: string): string | null {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : null;
}

/** Parse HTML++ annotation subpaths without interpreting unrelated heading/block links. */
export function parseAnnotationSubpath(subpath: string): AnnotationSubpath | null {
    const value = subpath.startsWith('#') ? subpath.slice(1) : subpath;
    const params = new URLSearchParams(value);
    if (params.has('note')) {
        const noteId = exactlyOne(params, 'note');
        if (noteId === null || !NOTE_ID.test(noteId)) return null;
        for (const key of params.keys()) if (key !== 'note') return null;
        return { type: 'note', id: noteId };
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
