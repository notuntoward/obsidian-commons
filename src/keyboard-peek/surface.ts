import { panPreviewHorizontally, USER_SCROLL_EVENT } from '../geometry';
import type { PanAction, ScrollAction } from './keys';

/** Pixels per line for line-up and line-down. */
export const SCROLL_LINE_PX = 40;

/** Consumer hook: return the element to scroll inside the popover, or null to use generic discovery. */
export type ScrollSurfaceLocator = (popover: HTMLElement) => HTMLElement | null | undefined;

/**
 * A focusable, scrollable preview surface. `realm` is the window whose key
 * events belong to the surface: the owner window for an in-document Markdown
 * surface, the frame's own window for a same-origin iframe.
 */
export interface PreviewSurface {
    readonly element: HTMLElement;
    readonly realm: Window;
    /** True when a node (usually an event target) belongs to this surface. */
    contains(node: unknown): boolean;
    /** True while the surface is still attached and its window is open. */
    isAlive(): boolean;
    /**
     * Makes the surface focusable, focuses it, and returns an undo that removes
     * any temporary attribute. The undo runs on dismissal.
     */
    claimFocus(): () => void;
    /** True when the surface currently holds focus. */
    hasFocus(): boolean;
    scroll(action: ScrollAction): void;
    /** Move sideways by roughly half a viewport; used by the pinned pan chords. */
    pan?(direction: PanAction): void;
}

interface Scroller {
    el: Element;
    viewport: number;
}

function scrollerFor(surface: PreviewSurface): Scroller | null {
    const { element, realm } = surface;
    if (isIframe(element)) {
        const doc = element.contentDocument;
        if (!doc) return null;
        const el = doc.scrollingElement ?? doc.documentElement;
        return el ? { el, viewport: realm.innerHeight } : null;
    }
    return { el: element, viewport: element.clientHeight };
}

function applyScroll(scroller: Scroller, action: ScrollAction): void {
    const { el, viewport } = scroller;
    const max = Math.max(0, el.scrollHeight - viewport);
    const page = Math.max(SCROLL_LINE_PX, Math.floor(viewport * 0.9));
    const current = el.scrollTop;
    const target: Record<ScrollAction, number> = {
        'line-up': current - SCROLL_LINE_PX,
        'line-down': current + SCROLL_LINE_PX,
        'page-up': current - page,
        'page-down': current + page,
        top: 0,
        bottom: max,
    };
    el.scrollTop = Math.min(max, Math.max(0, target[action]));
    announceUserScroll(el);
}

function announceUserScroll(el: Element): void {
    const win = el.ownerDocument.defaultView;
    if (win) el.dispatchEvent(new win.Event(USER_SCROLL_EVENT));
}

function panSurface(el: Element, direction: PanAction): void {
    panPreviewHorizontally(el, direction);
    announceUserScroll(el);
}

function isIframe(element: Element): element is HTMLIFrameElement {
    return element.tagName === 'IFRAME';
}

function isSameDocumentNode(node: unknown, doc: Document | null | undefined): boolean {
    return !!doc && !!node && typeof node === 'object' && (node as Node).ownerDocument === doc;
}

function elementSurface(element: HTMLElement): PreviewSurface {
    const realm = element.ownerDocument.defaultView as Window;
    const surface: PreviewSurface = {
        element,
        realm,
        contains: (node) => element.contains(node as Node),
        isAlive: () => element.isConnected && !realm.closed,
        claimFocus() {
            const hadTabIndex = element.hasAttribute('tabindex');
            if (!hadTabIndex) element.setAttribute('tabindex', '-1');
            element.focus({ preventScroll: true });
            return () => {
                if (!hadTabIndex) element.removeAttribute('tabindex');
            };
        },
        hasFocus: () => element.ownerDocument.activeElement !== null && element.contains(element.ownerDocument.activeElement),
        scroll(action) {
            const scroller = scrollerFor(surface);
            if (scroller) applyScroll(scroller, action);
        },
        pan(direction) {
            const scroller = scrollerFor(surface);
            if (scroller) panSurface(scroller.el, direction);
        },
    };
    return surface;
}

function iframeSurface(frame: HTMLIFrameElement): PreviewSurface | null {
    const doc = frame.contentDocument;
    const realm = frame.contentWindow;
    if (!doc || !realm) return null;
    const ownerDoc = frame.ownerDocument;
    const surface: PreviewSurface = {
        element: frame,
        realm,
        contains: (node) => node === frame || isSameDocumentNode(node, doc),
        isAlive: () => frame.isConnected && !realm.closed && frame.contentDocument === doc,
        claimFocus() {
            frame.focus({ preventScroll: true });
            realm.focus();
            return () => undefined;
        },
        hasFocus: () => ownerDoc.activeElement === frame && doc.hasFocus(),
        scroll(action) {
            const scroller = scrollerFor(surface);
            if (scroller) applyScroll(scroller, action);
        },
        pan(direction) {
            const scroller = scrollerFor(surface);
            if (scroller) panSurface(scroller.el, direction);
        },
    };
    return surface;
}

function surfaceFor(element: Element): PreviewSurface | null {
    if (isIframe(element)) return iframeSurface(element);
    return elementSurface(element as HTMLElement);
}

function isScrollable(win: Window, el: Element): boolean {
    if (el.scrollHeight <= el.clientHeight) return false;
    const overflow = win.getComputedStyle(el).overflowY;
    return overflow === 'auto' || overflow === 'scroll';
}

function discoverGenericSurface(popover: HTMLElement): PreviewSurface | null {
    for (const frame of popover.querySelectorAll('iframe')) {
        const surface = iframeSurface(frame);
        if (surface) return surface;
    }
    const realm = popover.ownerDocument.defaultView as Window;
    const candidates = [popover, ...popover.querySelectorAll<HTMLElement>('*')];
    for (const el of candidates) {
        if (isScrollable(realm, el)) return elementSurface(el);
    }
    return null;
}

function genericSurface(popover: HTMLElement): PreviewSurface {
    const found = discoverGenericSurface(popover);
    if (found) return found;
    // Short previews cannot scroll, but pinning must still engage: focus the
    // popover itself so scroll keys are consumed and Escape dismisses.
    const fallback = elementSurface(popover);
    return {
        ...fallback,
        scroll(action) {
            (discoverGenericSurface(popover) ?? fallback).scroll(action);
        },
    };
}

/**
 * Finds the scroll surface for a popover without relying on consumer CSS
 * classes. A consumer locator is tried first. Its result must sit inside the
 * popover (ownership), and when it returns nothing, generic discovery runs.
 * Same-origin iframes are preferred over scrollable elements; when nothing can
 * scroll, the popover itself becomes the surface so pinning still works.
 * Returns null only when there is no popover or the locator throws.
 */
export function findScrollSurface(
    popover: HTMLElement | null | undefined,
    locator?: ScrollSurfaceLocator,
): PreviewSurface | null {
    if (!popover) return null;
    if (locator) {
        let custom: HTMLElement | null | undefined;
        try {
            custom = locator(popover);
        } catch (error) {
            console.error('commons/keyboard-peek: scroll surface locator threw', error);
            return null;
        }
        if (custom) {
            if (!popover.contains(custom)) return null;
            return surfaceFor(custom);
        }
    }
    return genericSurface(popover);
}
