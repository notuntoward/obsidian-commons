/**
 * Computes the preview's minimum readable text size from the window's own note
 * text size, so the threshold follows the user's reading size and pop-outs.
 * Both the note and the preview live in the same CSS-pixel space, so app zoom
 * scales them equally and needs no extra factor.
 */
export function minReadablePreviewPx(doc: Document, source?: Element | null): number {
    const win = (source?.ownerDocument ?? doc).defaultView;
    const element = source ?? doc.body;
    let textSize = 0;
    if (win && element) {
        const style = win.getComputedStyle(element);
        textSize = Number.parseFloat(style.getPropertyValue('--font-text-size'));
        if (!Number.isFinite(textSize) || textSize <= 0) textSize = Number.parseFloat(style.fontSize);
    }
    if (!Number.isFinite(textSize) || textSize <= 0) textSize = 16;
    return Math.max(11, textSize * 0.75);
}

export { noteXHeightRatio, elementsXHeightRatio, perceivedFontPx } from './xheight';
