/**
 * Perceived text size via x-height. `font-size` only scales a font's em box,
 * which differs wildly between typefaces (PDF LaTeX faces sit near 0.43em,
 * UI sans faces near 0.52em), so equal CSS pixel sizes can look very
 * different. Measuring `x` with the computed font gives the share of the em
 * that actually reads as lowercase body text, and lets the readable-size
 * calculation match perceived size across the note, HTML snapshots and PDFs.
 */
export interface FontSpec {
    style: string;
    weight: string;
    family: string;
    sizePx: number;
}

function xHeightPx(doc: Document, spec: FontSpec): number | null {
    if (!(spec.sizePx > 0) || !spec.family) return null;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
        ctx = doc.createElement('canvas').getContext('2d');
    } catch {
        return null;
    }
    if (!ctx) return null;
    try {
        ctx.font = `${spec.style || 'normal'} ${spec.weight || '400'} ${spec.sizePx}px ${spec.family}`;
        const metrics = ctx.measureText('x');
        const height = (metrics.actualBoundingBoxAscent ?? 0) + (metrics.actualBoundingBoxDescent ?? 0);
        return Number.isFinite(height) && height > 0 ? height : null;
    } catch {
        return null;
    }
}

function specFrom(style: CSSStyleDeclaration, sizePx: number): FontSpec {
    return { style: style.fontStyle, weight: style.fontWeight, family: style.fontFamily, sizePx };
}

function fontSizeOf(style: CSSStyleDeclaration): number {
    const textSize = Number.parseFloat(style.getPropertyValue('--font-text-size'));
    if (Number.isFinite(textSize) && textSize > 0) return textSize;
    return Number.parseFloat(style.fontSize);
}

function ratio(element: Element, sizePx: number): number | null {
    const win = element.ownerDocument.defaultView;
    if (!win || !(sizePx > 0)) return null;
    const style = win.getComputedStyle(element);
    // Canvas ink bounds are quantized at small sizes, especially on initially tiny PDF text.
    const sampleSizePx = 256;
    const x = xHeightPx(element.ownerDocument, specFrom(style, sampleSizePx));
    return x === null ? null : x / sampleSizePx;
}

function median(values: readonly number[]): number | null {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? null;
}

/** x-height ratio (x-height / font size) of the note's own text font. */
export function noteXHeightRatio(doc: Document, source?: Element | null): number | null {
    const win = (source?.ownerDocument ?? doc).defaultView;
    const element = source ?? doc.body ?? doc.documentElement;
    if (!win || !element) return null;
    const style = win.getComputedStyle(element);
    const sizePx = fontSizeOf(style);
    if (!Number.isFinite(sizePx) || sizePx <= 0) return null;
    return ratio(element, sizePx);
}

/** Median x-height ratio of the given elements' computed fonts (e.g. text spans of a PDF). */
export function elementsXHeightRatio(elements: readonly Element[]): number | null {
    const ratios: number[] = [];
    for (const element of elements) {
        const win = element.ownerDocument.defaultView;
        if (!win) continue;
        const sizePx = Number.parseFloat(win.getComputedStyle(element).fontSize);
        if (!Number.isFinite(sizePx) || sizePx <= 0) continue;
        const r = ratio(element, sizePx);
        if (r !== null) ratios.push(r);
    }
    return median(ratios);
}

/**
 * Adjust a measured font size so its perceived size matches the note font.
 * Pass the x-height ratios of the target font and the note font; returns the
 * input unchanged when either is unknown.
 */
export function perceivedFontPx(fontSizePx: number, targetRatio: number | null, noteRatio: number | null): number {
    if (!targetRatio || !noteRatio) return fontSizePx;
    return (fontSizePx * targetRatio) / noteRatio;
}
