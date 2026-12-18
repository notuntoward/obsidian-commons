/**
 * Shared "linked highlight" mark: a two-tone corner bracket at the top-right
 * of a highlight's final fragment, telling the reader the highlight has a
 * backlink from a note. PDF and HTML highlight layers place the same element
 * and style it with the same rules, and visibility is controlled purely by an
 * ancestor class, so showing or hiding marks never repaints highlights.
 */

export const LINKED_MARK_CLASS = 'commons-linked-mark';
/** Ancestor class that shows marks persistently (toggle/setting). */
export const LINKED_MARKS_SHOWN_CLASS = 'commons-linked-marks-shown';
/** Ancestor class that shows marks while the reveal key is held. */
export const LINKED_MARKS_REVEALED_CLASS = 'commons-linked-marks-revealed';

export function setLinkedMarksVisibility(host: Element, shown: boolean, revealed: boolean): void {
    host.classList.toggle(LINKED_MARKS_SHOWN_CLASS, shown);
    host.classList.toggle(LINKED_MARKS_REVEALED_CLASS, revealed);
}

/**
 * Bracket rules. `visibleWhen` is a selector for the ancestor (or `:host`
 * form) that makes marks visible; marks are hidden otherwise.
 */
export function linkedMarkCss(visibleWhen = `.${LINKED_MARKS_SHOWN_CLASS}, .${LINKED_MARKS_REVEALED_CLASS}`): string {
    const visible = visibleWhen.split(',').map((selector) => `${selector.trim()} .${LINKED_MARK_CLASS}`).join(',\n');
    return `
.${LINKED_MARK_CLASS} {
    position: absolute;
    display: none;
    box-sizing: border-box;
    width: calc(var(--commons-linked-mark-size, 9px) * var(--commons-linked-mark-scale, 1));
    height: calc(var(--commons-linked-mark-size, 9px) * var(--commons-linked-mark-scale, 1));
    transform: translate(-100%, 0);
    border-top: max(1px, calc(2px * var(--commons-linked-mark-scale, 1))) solid var(--commons-linked-mark-ink, #171a21);
    border-right: max(1px, calc(2px * var(--commons-linked-mark-scale, 1))) solid var(--commons-linked-mark-ink, #171a21);
    filter: drop-shadow(-1px 1px 0 var(--commons-linked-mark-halo, #fff));
    pointer-events: none;
    mix-blend-mode: normal;
}
${visible} {
    display: block;
}`;
}

export interface LinkedMarkCorner {
    /** Right edge of the final fragment, in the containing block's coordinates. */
    right: number;
    /** Top edge of the final fragment, in the containing block's coordinates. */
    top: number;
}

/** Create a mark whose top-right corner sits on the given fragment corner. */
export function createLinkedMark(doc: Document, corner: LinkedMarkCorner, color?: string): HTMLElement {
    const mark = doc.createElement('span');
    mark.className = LINKED_MARK_CLASS;
    mark.setAttribute('aria-hidden', 'true');
    mark.style.left = `${corner.right}px`;
    mark.style.top = `${corner.top}px`;
    if (color) mark.style.setProperty('--commons-linked-mark-color', color);
    return mark;
}
