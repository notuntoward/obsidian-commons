import { Platform, setIcon, type App, type EventRef } from 'obsidian';
import {
    registerHotkeyPolicy,
    type HotkeyBinding,
    type HotkeyPolicyRegistration,
} from '../keyboard';
import {
    bindingUsesPeekChord,
    isPeekPinBinding,
    panActionFor,
    scrollActionFor,
    zoomActionFor,
    type PanAction,
    type ZoomAction,
} from './keys';
import { installPeekPinStyles } from './pin-styles';
import { findScrollSurface, type PreviewSurface, type ScrollSurfaceLocator } from './surface';
import { setTimeoutIn } from '../windows/windows';
import type { KeyboardPeekSession } from './types';

/**
 * Generic handle to an already-created hover popover. The consumer supplies it
 * from the provider's `open()`; commons never reads Obsidian's popover internals.
 */
export interface HoverPopoverHandle {
    /** Current popover root, or null when it is not on screen. Read lazily at pin time. */
    getElement(): HTMLElement | null;
    /** Hide the popover. Must tolerate a popover that is already hidden. */
    hide(): void;
}

/** Result of a zoom step; the percentage is shown briefly inside the popover. */
export interface PreviewZoomResult {
    percent: number;
}

/** Consumer-supplied zoom/pan control, resolved lazily when the preview is pinned. */
export interface PreviewControls {
    zoom?(action: ZoomAction): PreviewZoomResult | null;
    pan?(direction: PanAction): boolean | void;
}

export interface PreviewSessionOptions {
    app: App;
    /** Window of the triggering keyboard event. */
    owner: Window;
    popover: HoverPopoverHandle;
    /** Optional consumer locator for custom preview DOM; generic discovery runs when it returns nothing. */
    surface?: ScrollSurfaceLocator;
    /** Optional consumer zoom/pan controls, resolved against the popover when pinned. */
    controls?: (popover: HTMLElement) => PreviewControls | null;
    /** Called once after the preview is dismissed and its listeners are released. */
    onClose?: () => void;
    /** Element that regains focus on dismissal. Defaults to the owner's active element when the session is created. */
    origin?: Element | null;
    /**
     * Optional consumer hook to host the pin hint inside the popover chrome (for
     * example, a header bar). Return null to fall back to absolute positioning on
     * the popover root.
     */
    hintHost?: (popover: HTMLElement) => PeekHintHost | null;
    /**
     * Optional consumer hook that opens the preview target. `newLeaf` is true for
     * the new-tab variant. Without it, Enter and Mod+Enter are left to the host.
     */
    openTarget?: (newLeaf: boolean) => void | Promise<void>;
    /**
     * How the preview was opened. Peek sessions let the keyboard-peek engine own
     * Mod release and pinning; hover sessions accept Mod+Enter to pin and
     * Escape/Ctrl+G to dismiss while unpinned, matching the peek interface.
     */
    trigger?: 'peek' | 'hover';
    /** Called when a hover session pins, so the opener can keep its native popover alive. */
    keepAlive?: () => void;
    /** Additional document whose keyboard events drive an unpinned hover preview (for example a snapshot iframe). */
    triggerDocument?: Document;
}

export interface PeekHintHost {
    /** Element the hint is inserted into (e.g. a consumer header bar). */
    parent: Element;
    /** When set, the hint is inserted before this child of `parent`; otherwise appended. */
    before?: Element | null;
}

/**
 * A keyboard peek over a hover popover. Unpinned sessions are passive: they
 * only hide on close. Pinning moves focus to the scroll surface; the session
 * then owns scroll keys, Escape, and Ctrl+G, and closes when focus leaves it.
 */
export interface PreviewSession extends KeyboardPeekSession {
    readonly closed: boolean;
    readonly pinned: boolean;
    /** False when the hotkey policy was not registered, so conflicting bindings were not suppressed. */
    readonly hotkeysSuppressed: boolean;
    /** True when the session can open its target for Enter / Mod+Enter. */
    readonly canOpen: boolean;
    /** Close the preview, then open the target. `newLeaf` opens a new tab. */
    open(newLeaf: boolean): void;
    /** Pin the preview. Returns false when no usable scroll surface exists. */
    pin(): boolean;
    /** Dismiss the preview. Restores focus to the origin only when the pinned surface held it. Idempotent. */
    close(): void;
}

function safely(label: string, run: () => void): void {
    try {
        run();
    } catch (error) {
        console.error(`commons/keyboard-peek: ${label}`, error);
    }
}

function isFocusable(node: Element | null): node is HTMLElement {
    return !!node && typeof (node as HTMLElement).focus === 'function' && node.isConnected;
}

/**
 * Creates a preview session for a hover popover. Hotkey suppression is active
 * for the session's whole lifetime: Mod+Enter's open-in-new-tab binding is
 * hidden while the peek is open, and scroll/dismiss bindings are hidden only
 * while pinned. Each suppression is exact; other bindings are untouched.
 */
export function createHoverPopoverSession(options: PreviewSessionOptions): PreviewSession {
    const { app, owner, popover, surface: locator, hintHost, openTarget, trigger = 'peek', keepAlive, triggerDocument } = options;
    const origin: Element | null = options.origin !== undefined ? options.origin : owner.document?.activeElement ?? null;
    let closed = false;
    let pinned = false;
    let surface: PreviewSurface | null = null;
    let releases: Array<() => void> = [];
    let undoFocus: (() => void) | null = null;
    let pinnedRoot: HTMLElement | null = null;
    let pinHint: HTMLElement | null = null;
    let controls: PreviewControls | null = null;
    let pillTimer: (() => void) | null = null;

    const policy: HotkeyPolicyRegistration = registerHotkeyPolicy(app, {
        suppress: (binding: HotkeyBinding) => suppresses(binding),
    });

    // The popover is kept focused while peeking/pinned, which opts it out of
    // Obsidian's own hide-on-view-switch. Close it ourselves when the origin
    // view stops being the active tab, so it never floats over other notes.
    let leafRef: EventRef | null = null;
    try {
        leafRef = app.workspace.on('active-leaf-change', () => {
            if (closed) return;
            const leaf = origin?.closest('.workspace-leaf');
            if (!leaf || !leaf.classList.contains('mod-active')) shutdown(false);
        });
    } catch (error) {
        console.error('commons/keyboard-peek: subscribing to active-leaf-change failed', error);
    }

    function suppresses(binding: HotkeyBinding): boolean {
        if (closed) return false;
        if (isPeekPinBinding(binding)) return true;
        return pinned && bindingUsesPeekChord(binding);
    }

    function bind(target: PreviewSurface): void {
        const realm = target.realm;
        const onKey = (event: Event): void => handleKey(target, event as KeyboardEvent);
        const onWheel = (event: Event): void => handleWheel(target, event as WheelEvent);
        const onFocusOut = (event: Event): void => {
            if (!pinned) return;
            const next = (event as FocusEvent).relatedTarget as Node | null;
            // Moving into the popover chrome (header buttons) keeps the preview.
            if (next && (target.contains(next) || (pinnedRoot?.contains(next) ?? false))) return;
            shutdown(false);
        };
        const onBlur = (): void => {
            if (!pinned) return;
            if (target.realm === owner) {
                // The owner window lost focus altogether.
                shutdown(false);
                return;
            }
            // An iframe lost focus. Give focus a tick to land, and keep the
            // preview when it moved into the popover chrome.
            const root = pinnedRoot;
            const win = root?.ownerDocument.defaultView ?? owner;
            setTimeoutIn(win, () => {
                if (closed || !pinned) return;
                const active = root?.ownerDocument.activeElement ?? null;
                const docFocused = typeof root?.ownerDocument.hasFocus === 'function' ? root.ownerDocument.hasFocus() : true;
                if (docFocused && root && active && root.contains(active)) return;
                shutdown(false);
            }, 0);
        };
        realm.addEventListener('keydown', onKey, true);
        realm.addEventListener('focusout', onFocusOut, true);
        realm.addEventListener('blur', onBlur);
        realm.addEventListener('wheel', onWheel, { capture: true, passive: false });
        releases.push(() => {
            realm.removeEventListener('keydown', onKey, true);
            realm.removeEventListener('focusout', onFocusOut, true);
            realm.removeEventListener('blur', onBlur);
            realm.removeEventListener('wheel', onWheel, { capture: true });
        });
    }

    function showPinHint(popoverEl: HTMLElement): void {
        installPeekPinStyles(popoverEl.ownerDocument);
        popoverEl.classList.add('commons-peek-pinned');
        const doc = popoverEl.ownerDocument;
        const hint = doc.createElement('span');
        hint.className = 'commons-peek-hint';
        hint.setAttribute('title', hintTitle());
        hint.setAttribute('aria-label', hintTitle());
        hint.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
        });
        const icon = doc.createElement('span');
        icon.className = 'commons-peek-hint-icon';
        setIcon(icon, 'arrow-up-down');
        const enterIcon = doc.createElement('span');
        enterIcon.className = 'commons-peek-hint-icon';
        setIcon(enterIcon, 'corner-down-left');
        hint.append(icon, enterIcon, doc.createTextNode('Esc'));
        let host: PeekHintHost | null = null;
        if (hintHost) {
            try {
                host = hintHost(popoverEl);
            } catch (error) {
                console.error('commons/keyboard-peek: hint host locator threw', error);
                host = null;
            }
        }
        if (!host || !popoverEl.contains(host.parent) || (host.before != null && host.before.parentElement !== host.parent)) {
            const header = popoverEl.querySelector<HTMLElement>('.commons-preview-path');
            host = header ? { parent: header, before: header.querySelector('button.commons-preview-open') } : null;
        }
        if (host && popoverEl.contains(host.parent) && (host.before == null || host.before.parentElement === host.parent)) {
            hint.classList.add('commons-peek-hint-inline');
            host.parent.insertBefore(hint, host.before ?? null);
        } else {
            popoverEl.appendChild(hint);
        }
        pinnedRoot = popoverEl;
        pinHint = hint;
    }

    function hintTitle(): string {
        const parts = ['↑↓ PgUp/PgDn Home/End scroll'];
        if (controls?.zoom) parts.push('+ / - / 0 or Ctrl/Cmd variants zoom');
        if (controls?.pan || surface?.pan) parts.push('←→ or Ctrl+B/F pan');
        parts.push('Enter open', 'Esc close');
        return parts.join(' · ');
    }

    function clearPinHint(): void {
        pinHint?.remove();
        pinHint = null;
        pillTimer?.();
        pillTimer = null;
        pinnedRoot?.querySelector('.commons-peek-zoom')?.remove();
        pinnedRoot?.classList.remove('commons-peek-pinned');
        pinnedRoot = null;
    }

    function showZoomPill(percent: number): void {
        const root = pinnedRoot;
        if (!root) return;
        const doc = root.ownerDocument;
        installPeekPinStyles(doc);
        let pill = root.querySelector<HTMLElement>('.commons-peek-zoom');
        if (!pill) {
            pill = doc.createElement('span');
            pill.className = 'commons-peek-zoom';
            pill.setAttribute('aria-live', 'polite');
            root.appendChild(pill);
        }
        pill.textContent = `${Math.round(percent)}%`;
        pillTimer?.();
        const win = doc.defaultView;
        const element = pill;
        pillTimer = setTimeoutIn(win ?? owner, () => {
            element.remove();
            pillTimer = null;
        }, 900);
    }

    /** null when not an open chord; false for plain Enter; true for Mod+Enter. */
    function openChord(event: KeyboardEvent): boolean | null {
        if (event.key !== 'Enter') return null;
        const mod = Platform.isMacOS ? event.metaKey : event.ctrlKey;
        const other = Platform.isMacOS ? event.ctrlKey : event.metaKey;
        if (event.altKey || event.shiftKey || other) return null;
        return mod;
    }

    function activate(newLeaf: boolean): void {
        if (closed || !openTarget) return;
        const open = openTarget;
        shutdown(false);
        try {
            const result = open(newLeaf);
            if (result) {
                result.catch((error: unknown) => {
                    console.error('commons/keyboard-peek: opening the preview target failed', error);
                });
            }
        } catch (error) {
            console.error('commons/keyboard-peek: opening the preview target failed', error);
        }
    }

    function handleKey(target: PreviewSurface, event: KeyboardEvent): void {
        if (!pinned || closed) return;
        const inSurface = target.contains(event.target) || event.target === pinnedRoot;
        const openAs = openChord(event);
        if (openAs !== null) {
            if (!openTarget) {
                const action = scrollActionFor(event);
                if (!action) return;
            } else {
                if (!target.isAlive()) {
                    shutdown(true);
                    return;
                }
                if (!inSurface) return;
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();
                if (!event.repeat) activate(openAs);
                return;
            }
        }
        const zoom = zoomActionFor(event);
        if (zoom && controls?.zoom) {
            if (!target.isAlive()) {
                shutdown(true);
                return;
            }
            if (!inSurface) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            const result = controls.zoom(zoom);
            if (result) showZoomPill(result.percent);
            return;
        }
        const pan = panActionFor(event);
        if (pan && (controls?.pan || target.pan)) {
            if (!target.isAlive()) {
                shutdown(true);
                return;
            }
            if (!inSurface) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            if (controls?.pan) controls.pan(pan);
            else target.pan?.(pan);
            return;
        }
        const action = scrollActionFor(event);
        if (!action) {
            if ((event.ctrlKey || event.metaKey) && event.key.length === 1 && inSurface) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
            return;
        }
        if (!target.isAlive()) {
            shutdown(true);
            return;
        }
        if (!inSurface) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (action === 'dismiss') shutdown(true);
        else target.scroll(action);
    }

    function handleWheel(target: PreviewSurface, event: WheelEvent): void {
        if (!pinned || closed) return;
        if (!controls?.zoom) return;
        if (!event.ctrlKey && !event.metaKey) return;
        if (!event.deltaY && !event.deltaX) return;
        if (!target.isAlive()) {
            shutdown(true);
            return;
        }
        if (!target.contains(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        const result = controls.zoom(event.deltaY < 0 || (event.deltaY === 0 && event.deltaX < 0) ? 'in' : 'out');
        if (result) showZoomPill(result.percent);
    }

    function handleHoverKey(event: KeyboardEvent): void {
        if (closed) return;
        const dismiss = event.key === 'Escape' || scrollActionFor(event) === 'dismiss';
        if (pinned) {
            if (!dismiss) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            shutdown(true);
            return;
        }
        if (openChord(event) === true) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            if (!event.repeat) pin();
            return;
        }
        if (dismiss) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            shutdown(false);
        }
    }

    if (trigger === 'hover') {
        const bindHoverKeys = (doc: Document): void => {
            const listener = (event: Event): void => handleHoverKey(event as KeyboardEvent);
            doc.addEventListener('keydown', listener, true);
            releases.push(() => doc.removeEventListener('keydown', listener, true));
        };
        const ownerDoc = owner.document;
        if (ownerDoc) bindHoverKeys(ownerDoc);
        if (triggerDocument && triggerDocument !== ownerDoc) bindHoverKeys(triggerDocument);
        if (origin?.ownerDocument && origin.ownerDocument !== ownerDoc && origin.ownerDocument !== triggerDocument) {
            bindHoverKeys(origin.ownerDocument);
        }
    }

    function shutdown(restoreFocus: boolean): void {
        if (closed) return;
        const wasPinned = pinned;
        const ownerDoc = owner.document;
        const active = ownerDoc?.activeElement ?? null;
        const focusWasOurs = !ownerDoc || !active || active === ownerDoc.body || active === pinnedRoot || (surface?.contains(active) ?? false);
        const restoreTarget = restoreFocus && wasPinned && focusWasOurs && !owner.closed && isFocusable(origin) ? origin : null;

        closed = true;
        pinned = false;
        surface = null;
        clearPinHint();
        if (leafRef) {
            try {
                app.workspace.offref(leafRef);
            } catch (error) {
                console.error('commons/keyboard-peek: unsubscribing from active-leaf-change failed', error);
            }
            leafRef = null;
        }
        for (const release of releases.splice(0)) safely('listener release failed', release);
        const undo = undoFocus;
        undoFocus = null;
        if (undo) safely('focus undo failed', undo);
        policy.unregister();
        if (restoreTarget) safely('focus restore failed', () => restoreTarget.focus({ preventScroll: true }));
        safely('popover hide failed', () => popover.hide());
        if (options.onClose) safely('preview close callback failed', options.onClose);
    }

    function pin(): boolean {
        if (closed) return false;
        if (pinned) return true;
        const popoverEl = popover.getElement();
        const found = findScrollSurface(popoverEl, locator);
        if (!found || !found.isAlive()) return false;
        surface = found;
        controls = null;
        if (options.controls && popoverEl) {
            try {
                controls = options.controls(popoverEl);
            } catch (error) {
                console.error('commons/keyboard-peek: preview controls locator threw', error);
                controls = null;
            }
        }
        if (keepAlive) {
            try {
                keepAlive();
            } catch (error) {
                console.error('commons/keyboard-peek: keeping the preview alive failed', error);
            }
        }
        bind(found);
        try {
            undoFocus = found.claimFocus();
            if (popoverEl && found.realm === owner && !found.hasFocus() && found.element !== popoverEl) {
                // A pending render can hide the scroller. Keep it for scrolling, but focus the visible root.
                const fallback = findScrollSurface(popoverEl, (root) => root);
                const restoreSurface = undoFocus;
                const restoreRoot = fallback?.claimFocus();
                undoFocus = () => { restoreRoot?.(); restoreSurface(); };
            }
        } catch (error) {
            console.error('commons/keyboard-peek: claiming focus failed', error);
            for (const release of releases.splice(0)) safely('listener release failed', release);
            if (undoFocus) safely('focus undo failed', undoFocus);
            undoFocus = null;
            surface = null;
            return false;
        }
        pinned = true;
        if (popoverEl) showPinHint(popoverEl);
        policy.refresh();
        return true;
    }

    return {
        get closed() {
            return closed;
        },
        get pinned() {
            return pinned;
        },
        get hotkeysSuppressed() {
            return policy.available;
        },
        get canOpen() {
            return openTarget !== undefined;
        },
        pin,
        open: activate,
        close: () => shutdown(true),
    };
}
