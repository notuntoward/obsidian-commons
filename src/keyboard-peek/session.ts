import type { App } from 'obsidian';
import {
    isModEnterBinding,
    registerHotkeyPolicy,
    type HotkeyBinding,
    type HotkeyPolicyRegistration,
} from '../keyboard';
import { bindingUsesScrollChord, scrollActionFor } from './keys';
import { findScrollSurface, type PreviewSurface, type ScrollSurfaceLocator } from './surface';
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

export interface PreviewSessionOptions {
    app: App;
    /** Window of the triggering keyboard event. */
    owner: Window;
    popover: HoverPopoverHandle;
    /** Optional consumer locator for custom preview DOM; generic discovery runs when it returns nothing. */
    surface?: ScrollSurfaceLocator;
    /** Element that regains focus on dismissal. Defaults to the owner's active element when the session is created. */
    origin?: Element | null;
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
    /** Pin the preview. Returns false when no usable scroll surface exists. */
    pin(): boolean;
    /** Dismiss the preview. Restores focus to the origin only when the pinned surface held it. Idempotent. */
    close(): void;
}

const PIN_COMMAND = 'editor:open-link-in-new-leaf';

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
    const { app, owner, popover, surface: locator } = options;
    const origin: Element | null = options.origin !== undefined ? options.origin : owner.document.activeElement;
    let closed = false;
    let pinned = false;
    let surface: PreviewSurface | null = null;
    let releases: Array<() => void> = [];
    let undoFocus: (() => void) | null = null;

    const policy: HotkeyPolicyRegistration = registerHotkeyPolicy(app, {
        suppress: (binding: HotkeyBinding) => suppresses(binding),
    });

    function suppresses(binding: HotkeyBinding): boolean {
        if (closed) return false;
        if (binding.id === PIN_COMMAND && isModEnterBinding(binding)) return true;
        return pinned && bindingUsesScrollChord(binding);
    }

    function bind(target: PreviewSurface): void {
        const realm = target.realm;
        const onKey = (event: Event): void => handleKey(target, event as KeyboardEvent);
        const onFocusOut = (event: Event): void => {
            if (!pinned) return;
            const next = (event as FocusEvent).relatedTarget;
            if (next && target.contains(next)) return;
            shutdown(false);
        };
        const onBlur = (): void => {
            if (pinned) shutdown(false);
        };
        realm.addEventListener('keydown', onKey, true);
        realm.addEventListener('focusout', onFocusOut, true);
        realm.addEventListener('blur', onBlur);
        releases.push(() => {
            realm.removeEventListener('keydown', onKey, true);
            realm.removeEventListener('focusout', onFocusOut, true);
            realm.removeEventListener('blur', onBlur);
        });
    }

    function handleKey(target: PreviewSurface, event: KeyboardEvent): void {
        if (!pinned || closed) return;
        const action = scrollActionFor(event);
        if (!action) return;
        if (!target.isAlive()) {
            shutdown(true);
            return;
        }
        if (!target.contains(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (action === 'dismiss') shutdown(true);
        else target.scroll(action);
    }

    function shutdown(restoreFocus: boolean): void {
        if (closed) return;
        const wasPinned = pinned;
        const active = owner.document.activeElement;
        const focusWasOurs = !active || active === owner.document.body || (surface?.contains(active) ?? false);
        const restoreTarget = restoreFocus && wasPinned && focusWasOurs && !owner.closed && isFocusable(origin) ? origin : null;

        closed = true;
        pinned = false;
        surface = null;
        for (const release of releases.splice(0)) safely('listener release failed', release);
        const undo = undoFocus;
        undoFocus = null;
        if (undo) safely('focus undo failed', undo);
        policy.unregister();
        if (restoreTarget) safely('focus restore failed', () => restoreTarget.focus({ preventScroll: true }));
        safely('popover hide failed', () => popover.hide());
    }

    function pin(): boolean {
        if (closed) return false;
        if (pinned) return true;
        const found = findScrollSurface(popover.getElement(), locator);
        if (!found || !found.isAlive()) return false;
        surface = found;
        bind(found);
        try {
            undoFocus = found.claimFocus();
        } catch (error) {
            console.error('commons/keyboard-peek: claiming focus failed', error);
            for (const release of releases.splice(0)) safely('listener release failed', release);
            surface = null;
            return false;
        }
        pinned = true;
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
        pin,
        close: () => shutdown(true),
    };
}
