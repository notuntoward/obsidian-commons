export interface TextQuoteSelector {
    exact: string;
    prefix: string;
    suffix: string;
}

export interface TextQuoteResolution {
    start: number;
    end: number;
    exact: boolean;
    score: number;
}

export interface ResolveTextQuoteOptions {
    positionHint?: number;
    fuzzyThreshold?: number;
}

const DEFAULT_CONTEXT_LENGTH = 32;
const DEFAULT_FUZZY_THRESHOLD = 0.8;
const FUZZY_POSITION_RADIUS = 4096;
const MAX_UNHINTED_FUZZY_TEXT = 100_000;
const MAX_FUZZY_QUOTE_LENGTH = 256;

/** Collapse runs of whitespace and trim the result for stable text offsets. */
export function normalizeText(text: string): string {
    return text.replace(/\s+/gu, ' ').trim();
}

/** Create a quote selector using offsets in normalized text. */
export function createTextQuoteSelector(
    text: string,
    start: number,
    end: number,
    contextLength = DEFAULT_CONTEXT_LENGTH,
): TextQuoteSelector {
    const normalized = normalizeText(text);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > normalized.length) {
        throw new RangeError('Text quote offsets must select a non-empty range in normalized text.');
    }
    if (!Number.isInteger(contextLength) || contextLength < 0) {
        throw new RangeError('Text quote context length must be a non-negative integer.');
    }
    return {
        exact: normalized.slice(start, end),
        prefix: normalized.slice(Math.max(0, start - contextLength), start),
        suffix: normalized.slice(end, end + contextLength),
    };
}

function commonSuffixLength(first: string, second: string): number {
    let length = 0;
    while (length < first.length && length < second.length && first[first.length - 1 - length] === second[second.length - 1 - length]) {
        length++;
    }
    return length;
}

function commonPrefixLength(first: string, second: string): number {
    let length = 0;
    while (length < first.length && length < second.length && first[length] === second[length]) length++;
    return length;
}

function contextScore(text: string, start: number, end: number, selector: TextQuoteSelector): number {
    const before = text.slice(Math.max(0, start - selector.prefix.length), start);
    const after = text.slice(end, end + selector.suffix.length);
    return commonSuffixLength(before, selector.prefix) + commonPrefixLength(after, selector.suffix);
}

function resolveExact(
    text: string,
    selector: TextQuoteSelector,
    positionHint?: number,
): TextQuoteResolution | null {
    const matches: TextQuoteResolution[] = [];
    let start = text.indexOf(selector.exact);
    while (start !== -1) {
        const end = start + selector.exact.length;
        matches.push({ start, end, exact: true, score: contextScore(text, start, end, selector) });
        start = text.indexOf(selector.exact, start + 1);
    }
    if (matches.length === 0) return null;
    if (matches.length === 1) return matches[0];

    matches.sort((a, b) => {
        const contextDifference = b.score - a.score;
        if (contextDifference !== 0) return contextDifference;
        if (positionHint !== undefined) return Math.abs(a.start - positionHint) - Math.abs(b.start - positionHint);
        return 0;
    });
    const first = matches[0];
    const second = matches[1];
    if (first.score !== second.score) return first;
    if (positionHint !== undefined && Math.abs(first.start - positionHint) !== Math.abs(second.start - positionHint)) return first;
    return null;
}

function resolveFuzzy(
    text: string,
    selector: TextQuoteSelector,
    options: ResolveTextQuoteOptions,
): TextQuoteResolution | null {
    const quote = selector.exact;
    const threshold = options.fuzzyThreshold ?? DEFAULT_FUZZY_THRESHOLD;
    if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1 || quote.length > MAX_FUZZY_QUOTE_LENGTH) return null;
    const positionHint = options.positionHint;
    if (positionHint === undefined && text.length > MAX_UNHINTED_FUZZY_TEXT) return null;

    const startLimit = positionHint === undefined ? 0 : Math.max(0, Math.floor(positionHint) - FUZZY_POSITION_RADIUS);
    const endLimit = positionHint === undefined ? text.length : Math.min(text.length, Math.ceil(positionHint) + FUZZY_POSITION_RADIUS + quote.length);
    const maxDistance = Math.floor(quote.length * (1 - threshold));
    if (maxDistance === 0) return null;

    const region = text.slice(startLimit, endLimit);
    let previousDistance = new Int32Array(region.length + 1);
    let currentDistance = new Int32Array(region.length + 1);
    let previousStart = new Int32Array(region.length + 1);
    let currentStart = new Int32Array(region.length + 1);
    let previousAmbiguous = new Uint8Array(region.length + 1);
    let currentAmbiguous = new Uint8Array(region.length + 1);
    for (let column = 0; column <= region.length; column++) previousStart[column] = column;

    let best: TextQuoteResolution | null = null;
    let tied = false;

    for (let row = 1; row <= quote.length; row++) {
        currentDistance.fill(maxDistance + 1);
        currentDistance[0] = row;
        currentStart[0] = 0;
        currentAmbiguous[0] = 0;

        for (let column = 1; column <= region.length; column++) {
            const deletion = previousDistance[column] + 1;
            const insertion = currentDistance[column - 1] + 1;
            const substitution = previousDistance[column - 1] +
                (quote[row - 1] === region[column - 1] ? 0 : 1);
            let distance = deletion;
            let start = previousStart[column];
            let ambiguous = previousAmbiguous[column] === 1;

            if (insertion < distance) {
                distance = insertion;
                start = currentStart[column - 1];
                ambiguous = currentAmbiguous[column - 1] === 1;
            } else if (insertion === distance) {
                const candidateStart = currentStart[column - 1];
                if (candidateStart !== start) {
                    if (positionHint !== undefined &&
                        Math.abs(startLimit + candidateStart - positionHint) <
                        Math.abs(startLimit + start - positionHint)) {
                        start = candidateStart;
                        ambiguous = currentAmbiguous[column - 1] === 1;
                    } else if (positionHint === undefined ||
                        Math.abs(startLimit + candidateStart - positionHint) ===
                        Math.abs(startLimit + start - positionHint)) {
                        ambiguous = true;
                    }
                } else {
                    ambiguous ||= currentAmbiguous[column - 1] === 1;
                }
            }

            if (substitution < distance) {
                distance = substitution;
                start = previousStart[column - 1];
                ambiguous = previousAmbiguous[column - 1] === 1;
            } else if (substitution === distance) {
                const candidateStart = previousStart[column - 1];
                if (candidateStart !== start) {
                    if (positionHint !== undefined &&
                        Math.abs(startLimit + candidateStart - positionHint) <
                        Math.abs(startLimit + start - positionHint)) {
                        start = candidateStart;
                        ambiguous = previousAmbiguous[column - 1] === 1;
                    } else if (positionHint === undefined ||
                        Math.abs(startLimit + candidateStart - positionHint) ===
                        Math.abs(startLimit + start - positionHint)) {
                        ambiguous = true;
                    }
                } else {
                    ambiguous ||= previousAmbiguous[column - 1] === 1;
                }
            }

            currentDistance[column] = distance;
            currentStart[column] = start;
            currentAmbiguous[column] = ambiguous ? 1 : 0;
        }

        if (row === quote.length) {
            for (let column = 1; column <= region.length; column++) {
                const start = currentStart[column];
                const distance = currentDistance[column];
                if (start >= column || distance > maxDistance) continue;
                const absoluteStart = startLimit + start;
                const end = startLimit + column;
                const length = column - start;
                const score = 1 - distance / Math.max(quote.length, length);
                const candidate: TextQuoteResolution = {
                    start: absoluteStart,
                    end,
                    exact: false,
                    score,
                };
                const candidateAmbiguous = currentAmbiguous[column] === 1;
                if (!best || candidate.score > best.score) {
                    best = candidate;
                    tied = candidateAmbiguous;
                } else if (candidate.score === best.score) {
                    if (positionHint !== undefined &&
                        Math.abs(absoluteStart - positionHint) < Math.abs(best.start - positionHint)) {
                        best = candidate;
                        tied = candidateAmbiguous;
                    } else if (positionHint === undefined ||
                        Math.abs(absoluteStart - positionHint) === Math.abs(best.start - positionHint)) {
                        tied = true;
                    }
                }
            }
        }

        [previousDistance, currentDistance] = [currentDistance, previousDistance];
        [previousStart, currentStart] = [currentStart, previousStart];
        [previousAmbiguous, currentAmbiguous] = [currentAmbiguous, previousAmbiguous];
    }
    return tied ? null : best;
}

/** Resolve exact quote/context first, then a bounded fuzzy match. Ambiguous ties remain unresolved. */
export function resolveTextQuoteSelector(
    text: string,
    selector: TextQuoteSelector,
    options: ResolveTextQuoteOptions = {},
): TextQuoteResolution | null {
    const normalizedText = normalizeText(text);
    const normalizedQuote = normalizeText(selector.exact ?? '');
    if (!normalizedQuote) return null;
    const normalizedSelector: TextQuoteSelector = {
        exact: normalizedQuote,
        prefix: selector.prefix ?? '',
        suffix: selector.suffix ?? '',
    };
    const exact = resolveExact(normalizedText, normalizedSelector, options.positionHint);
    if (exact) return exact;
    return resolveFuzzy(normalizedText, normalizedSelector, options);
}
