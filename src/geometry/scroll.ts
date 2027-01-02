/** Pure scroll-centering math shared by previews and search matches. */

export interface ClientRectLike {
    top: number;
    left: number;
    right: number;
    bottom: number;
    width?: number;
    height?: number;
}

export const DEFAULT_SCROLL_PADDING = 8;

/** Distance to move a target so its center meets the viewport center on one axis. */
export function centerAxisDelta(
    targetStart: number,
    targetSize: number,
    viewportStart: number,
    viewportSize: number,
): number {
    return targetStart + targetSize / 2 - (viewportStart + viewportSize / 2);
}

export interface CenteringDelta {
    dx: number;
    dy: number;
}

/**
 * Deltas that center a client-space target inside a client-space viewport.
 * `horizontal` defaults to true: a zoomed preview should reveal the whole
 * target even when it is already partially visible sideways.
 */
export function centerScrollDelta(
    target: ClientRectLike,
    viewport: ClientRectLike,
    options: { horizontal?: boolean } = {},
): CenteringDelta {
    const width = target.width ?? target.right - target.left;
    const height = target.height ?? target.bottom - target.top;
    const viewportWidth = viewport.width ?? viewport.right - viewport.left;
    const viewportHeight = viewport.height ?? viewport.bottom - viewport.top;
    return {
        dx: options.horizontal === false ? 0 : centerAxisDelta(target.left, width, viewport.left, viewportWidth),
        dy: centerAxisDelta(target.top, height, viewport.top, viewportHeight),
    };
}

/** Centers a client-space target in a scrollable element, clamped by its scroll range. */
export function centerScrollRect(
    scroller: Element,
    target: ClientRectLike,
    options: { horizontal?: boolean } = {},
): CenteringDelta {
    const doc = scroller.ownerDocument;
    const win = doc?.defaultView;
    // A document scrolling element reports the whole document as its bounding
    // rect; its visible viewport is the window, not the document box.
    const isDocumentScroller = !!doc && (scroller === doc.scrollingElement || scroller === doc.documentElement || scroller === doc.body);
    const bounds = scroller.getBoundingClientRect();
    const viewport = isDocumentScroller && win
        ? { left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight, width: win.innerWidth, height: win.innerHeight }
        : {
            left: bounds.left + scroller.clientLeft,
            top: bounds.top + scroller.clientTop,
            right: bounds.left + scroller.clientLeft + scroller.clientWidth,
            bottom: bounds.top + scroller.clientTop + scroller.clientHeight,
            width: scroller.clientWidth,
            height: scroller.clientHeight,
        };
    const { dx, dy } = centerScrollDelta(target, viewport, options);
    if (typeof scroller.scrollBy === 'function') {
        scroller.scrollBy({ left: dx, top: dy, behavior: 'instant' });
    } else {
        scroller.scrollLeft += dx;
        scroller.scrollTop += dy;
    }
    return { dx, dy };
}

/** Dispatched on a preview scroller after the user scrolls it by keyboard, so auto-centering can stand down. */
export const USER_SCROLL_EVENT = 'commons:user-scroll';

/** Horizontal pan step; matches the vertical line step so Ctrl+F/B and Ctrl+N/P move the same distance. */
export const PAN_STEP_PX = 40;

export function panPreviewHorizontally(el: Element, direction: 'left' | 'right', step = PAN_STEP_PX): boolean {
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    if (!max) return false;
    el.scrollLeft = Math.min(max, Math.max(0, el.scrollLeft + (direction === 'left' ? -step : step)));
    return true;
}
