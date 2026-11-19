import type { App, Plugin } from 'obsidian';
import { interceptNativeFollowLink } from '../internals';
import { forEachWindow } from '../windows';

const LINK_ACTIVATION_EVENT = 'commons:link-activation';
export type LinkActivationHandler = (target: Element, checking: boolean) => boolean;

/** Offer keyboard link following to a consumer; true means it claimed the activation. */
export function dispatchLinkActivation(target: Element | null, checking = false): boolean {
    if (!target) return false;
    const CustomEventConstructor = target.ownerDocument.defaultView?.CustomEvent ?? CustomEvent;
    const event = new CustomEventConstructor(LINK_ACTIVATION_EVENT, {
        bubbles: true,
        cancelable: true,
        detail: { checking },
    });
    return !target.dispatchEvent(event);
}

/** Checks must not open anything. The DOM protocol works across separately bundled copies. */
export function onLinkActivation(element: Document | HTMLElement, handler: LinkActivationHandler): () => void {
    const listener = (event: Event): void => {
        const target = event.target as Element | null;
        const detail: unknown = (event as CustomEvent).detail;
        if (!target || typeof target.closest !== 'function'
            || !detail || typeof detail !== 'object' || !('checking' in detail)
            || typeof detail.checking !== 'boolean') return;
        if (handler(target, detail.checking)) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    };
    element.addEventListener(LINK_ACTIVATION_EVENT, listener);
    return () => element.removeEventListener(LINK_ACTIVATION_EVENT, listener);
}

/** Receiver lifecycle includes existing/future pop-outs and plugin unload. */
export function registerLinkActivation(plugin: Plugin, handler: LinkActivationHandler): void {
    forEachWindow(plugin, (win) => onLinkActivation(win.document, handler));
}

/** Intercept the native command, not a hardcoded key: existing hotkeys/rebinding remain native. */
export function registerNativeLinkActivation(
    app: App,
    focusedElement: () => Element | null = () => activeDocument.activeElement,
): (() => void) | null {
    return interceptNativeFollowLink(app, (checking, nativeAvailable) => {
        const target = focusedElement();
        // Editor tokens are checked by Obsidian, keeping URLs in code/plain text out.
        // Reading-view anchor activation uses the native command's open-link fallback.
        if (nativeAvailable !== true && !target?.closest('a[href]')) return false;
        return dispatchLinkActivation(target, checking);
    });
}
