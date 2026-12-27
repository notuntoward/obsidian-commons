/**
 * App-anchored keyboard-peek engine.
 *
 * Independently bundled copies of commons share one registry per app through a
 * Symbol anchored on the app object (Symbol.for('notuntoward.commons.keyboardPeek.v1')),
 * so plugins never stack competing listener sets. Each provider registers a
 * detector/renderer pair; pressing and holding Mod (Ctrl on Win/Linux, Meta on
 * macOS) arbitrates between the providers, and revalidates the winning target
 * when the hold delay expires before opening a peek session.
 *
 * The controller owns: the Mod hold/delay state machine, per-window listener
 * lifecycle (every current and future window, via commons/windows), target
 * revalidation at trigger time, priority arbitration (registration order
 * breaks ties), and cancellation/teardown. Providers own link detection and
 * preview rendering; hover-popover DOM lives in a later stage.
 */
import { Platform } from 'obsidian';
import type { App, EventRef, Plugin } from 'obsidian';
import { setTimeoutIn, forEachWindow, type CancelTimer } from '../windows/windows';
import type {
    KeyboardPeekContext,
    KeyboardPeekProvider,
    KeyboardPeekProviderOptions,
    KeyboardPeekRegistration,
    KeyboardPeekSession,
    KeyboardPeekTarget,
} from './types';

export type * from './types';
export * from './keys';
export * from './surface';
export * from './session';
export * from './header';
export * from './native-hover';
export * from './link-providers';


export const DEFAULT_KEYBOARD_PEEK_DELAY_MS = 400;

const REGISTRY_KEY = Symbol.for('notuntoward.commons.keyboardPeek.v1');

interface ProviderEntry {
    id: number;
    provider: KeyboardPeekProvider;
    delayMs: number;
}

interface PendingCandidate {
    providerId: number;
    target: KeyboardPeekTarget;
    window: Window;
    cancel: CancelTimer;
    /** Workspace layout subscription: a leaf opened during the hold cancels the peek. */
    releaseLayout: () => void;
}

interface ActiveSession {
    providerId: number;
    session: KeyboardPeekSession;
    pinned: boolean;
    window: Window;
}

interface WindowHost {
    unload(): void;
}

interface SharedRegistry {
    providers: Map<number, ProviderEntry>;
    nextId: number;
    host: WindowHost | null;
    pending: PendingCandidate | null;
    active: ActiveSession | null;
    /** Non-workspace windows (for example a snapshot iframe) that also drive peeks. */
    extraWindows: Set<Window>;
    extraAttachments: Map<Window, () => void>;
}

function isSharedRegistry(value: unknown): value is SharedRegistry {
    if (typeof value !== 'object' || value === null) return false;
    const candidate = value as SharedRegistry;
    return candidate.providers instanceof Map
        && typeof candidate.nextId === 'number'
        && 'pending' in candidate
        && 'active' in candidate
        && (candidate.host === null || typeof candidate.host === 'object');
}

function sharedRegistryFor(app: App): SharedRegistry {
    const holder = app as unknown as Record<symbol, unknown>;
    const existing = holder[REGISTRY_KEY];
    if (isSharedRegistry(existing)) {
        if (!(existing.extraWindows instanceof Set)) existing.extraWindows = new Set();
        if (!(existing.extraAttachments instanceof Map)) existing.extraAttachments = new Map();
        return existing;
    }
    const registry: SharedRegistry = {
        providers: new Map(),
        nextId: 1,
        host: null,
        pending: null,
        active: null,
        extraWindows: new Set(),
        extraAttachments: new Map(),
    };
    try {
        Reflect.set(holder, REGISTRY_KEY, registry);
    } catch (error) {
        console.error('commons/keyboard-peek: could not anchor the peek registry on the app', error);
    }
    return registry;
}

function isModKey(key: string): boolean {
    return Platform.isMacOS ? key === 'Meta' : key === 'Control';
}

function isModHeld(event: KeyboardEvent): boolean {
    return Platform.isMacOS ? event.metaKey : event.ctrlKey;
}

function isModEnter(event: KeyboardEvent): boolean {
    return event.key === 'Enter' && isModHeld(event);
}

function orderedEntries(registry: SharedRegistry): ProviderEntry[] {
    return [...registry.providers.values()].sort(
        (a, b) => (a.provider.priority ?? 0) - (b.provider.priority ?? 0) || a.id - b.id,
    );
}

function isValidTarget(target: unknown): target is KeyboardPeekTarget {
    return typeof target === 'object' && target !== null
        && typeof (target as KeyboardPeekTarget).key === 'string'
        && (target as KeyboardPeekTarget).key.length > 0;
}

function findCandidate(registry: SharedRegistry, context: KeyboardPeekContext): { entry: ProviderEntry; target: KeyboardPeekTarget } | null {
    for (const entry of orderedEntries(registry)) {
        let target: KeyboardPeekTarget | null = null;
        try {
            const found = entry.provider.findTarget(context);
            if (found != null && !isValidTarget(found)) {
                console.error('commons/keyboard-peek: provider returned a target without a string key', found);
                continue;
            }
            target = found ?? null;
        } catch (error) {
            console.error('commons/keyboard-peek: provider findTarget threw', error);
            continue;
        }
        if (target) return { entry, target };
    }
    return null;
}

function stopPending(registry: SharedRegistry, pending: PendingCandidate): void {
    if (registry.pending === pending) registry.pending = null;
    pending.cancel();
    try {
        pending.releaseLayout();
    } catch (error) {
        console.error('commons/keyboard-peek: releasing layout subscription failed', error);
    }
}

export function cancelPendingKeyboardPeek(app: App, win: Window): void {
    const registry = sharedRegistryFor(app);
    if (registry.pending?.window === win) cancelPending(registry);
}

function cancelPending(registry: SharedRegistry): void {
    const pending = registry.pending;
    if (!pending) return;
    stopPending(registry, pending);
}

function closeActive(registry: SharedRegistry): void {
    const active = registry.active;
    if (!active) return;
    registry.active = null;
    if (active.session.closed) return;
    try {
        active.session.close();
    } catch (error) {
        console.error('commons/keyboard-peek: session close threw', error);
    }
}

function triggerPeek(registry: SharedRegistry, app: App, win: Window, pending: PendingCandidate): void {
    if (registry.pending !== pending) return;
    registry.pending = null;
    try {
        pending.releaseLayout();
    } catch (error) {
        console.error('commons/keyboard-peek: releasing layout subscription failed', error);
    }
    const context: KeyboardPeekContext = { app, window: win };
    const candidate = findCandidate(registry, context);
    if (!candidate || candidate.entry.id !== pending.providerId) return;
    const provider = candidate.entry.provider;
    let ok = candidate.target.key === pending.target.key;
    if (ok && provider.revalidate) {
        try {
            ok = provider.revalidate(pending.target, context) === true;
        } catch (error) {
            console.error('commons/keyboard-peek: provider revalidate threw', error);
            ok = false;
        }
    }
    if (!ok) return;
    let session: KeyboardPeekSession | null | void = null;
    try {
        session = provider.open(candidate.target, context);
    } catch (error) {
        console.error('commons/keyboard-peek: provider open threw', error);
        return;
    }
    if (!session) return;
    registry.active = { providerId: candidate.entry.id, session, pinned: false, window: win };
}

function reapActive(registry: SharedRegistry): void {
    if (registry.active?.session.closed) registry.active = null;
}

function onKeyDown(registry: SharedRegistry, app: App, win: Window, timerWin: Window, event: KeyboardEvent): void {
    reapActive(registry);
    if (isModKey(event.key)) {
        if (event.repeat) {
            cancelPending(registry);
            return;
        }
        if (registry.active || registry.pending) return;
        const context: KeyboardPeekContext = { app, window: win };
        const candidate = findCandidate(registry, context);
        if (!candidate) return;
        const providerId = candidate.entry.id;
        const target = candidate.target;
        const pending: PendingCandidate = {
            providerId,
            target,
            window: win,
            cancel: () => undefined,
            releaseLayout: () => undefined,
        };
        pending.cancel = setTimeoutIn(timerWin, () => triggerPeek(registry, app, win, pending), candidate.entry.delayMs);
        try {
            const ref = app.workspace.on('layout-change', () => {
                if (registry.pending === pending) cancelPending(registry);
            });
            pending.releaseLayout = () => app.workspace.offref(ref);
        } catch (error) {
            console.error('commons/keyboard-peek: subscribing to layout-change failed', error);
        }
        registry.pending = pending;
        return;
    }
    if (isModEnter(event) && (registry.active || registry.pending)) {
        if (registry.active) {
            // A pinned session that can open its target owns Mod+Enter (new tab);
            // otherwise the chord has nothing to do and is swallowed.
            if (registry.active.pinned && registry.active.session.canOpen === true) return;
            pinActive(registry);
        } else if (registry.pending) {
            // Fast Mod+Enter before the hold delay: open the peek now instead of
            // letting the editor or a hotkey act, so the gesture has one outcome.
            openPendingNow(registry, app, win, registry.pending);
        }
        // The peek owns the pin chord: swallow it so the editor never falls
        // through to its own Ctrl+Enter behavior.
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }
    if (event.key === 'Escape' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && registry.active?.pinned) {
        // The surface handler covers focus inside the preview; this covers the
        // popover chrome (header buttons) where surface listeners ignore keys.
        closeActive(registry);
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }
    cancelPending(registry);
}

function openPendingNow(registry: SharedRegistry, app: App, win: Window, pending: PendingCandidate): void {
    if (registry.pending !== pending) return;
    pending.cancel();
    triggerPeek(registry, app, win, pending);
}

function pinActive(registry: SharedRegistry): void {
    const active = registry.active;
    if (!active || active.pinned) return;
    const session = active.session;
    if (typeof session.pin !== 'function') return;
    try {
        if (session.pin() !== false) active.pinned = true;
    } catch (error) {
        console.error('commons/keyboard-peek: session pin threw', error);
    }
}

function onKeyUp(registry: SharedRegistry, event: KeyboardEvent): void {
    reapActive(registry);
    if (!isModKey(event.key)) return;
    if (registry.pending) {
        cancelPending(registry);
        return;
    }
    const active = registry.active;
    if (active && !active.pinned) closeActive(registry);
}

function timerWindowFor(win: Window): Window {
    try {
        const top = win.top;
        if (top && top !== win && !top.closed && typeof top.setTimeout === 'function') return top;
    } catch {
        // Cross-origin or synthetic windows keep their own timers.
    }
    return win;
}

function attachWindow(registry: SharedRegistry, app: App, win: Window): () => void {
    const timerWin = timerWindowFor(win);
    const keydown = (event: Event) => onKeyDown(registry, app, win, timerWin, event as KeyboardEvent);
    const keyup = (event: Event) => onKeyUp(registry, event as KeyboardEvent);
    const press = () => cancelPending(registry);
    const blur = () => cancelPending(registry);
    // Capture phase on the document: the pin chord must run before editor and
    // hotkey handlers, mirroring the consumer-owned listeners this replaced.
    const doc = win.document;
    doc.addEventListener('keydown', keydown, true);
    doc.addEventListener('keyup', keyup, true);
    doc.addEventListener('mousedown', press, true);
    win.addEventListener('blur', blur);
    return () => {
        doc.removeEventListener('keydown', keydown, true);
        doc.removeEventListener('keyup', keyup, true);
        doc.removeEventListener('mousedown', press, true);
        win.removeEventListener('blur', blur);
        if (registry.pending?.window === win) cancelPending(registry);
        if (registry.active?.window === win) closeActive(registry);
    };
}

function syncExtraWindows(app: App, registry: SharedRegistry): void {
    for (const win of [...registry.extraWindows]) {
        if (win.closed) {
            registry.extraWindows.delete(win);
            continue;
        }
        if (!registry.extraAttachments.has(win)) {
            registry.extraAttachments.set(win, attachWindow(registry, app, win));
        }
    }
    for (const [win, release] of registry.extraAttachments) {
        if (registry.extraWindows.has(win)) continue;
        try {
            release();
        } catch (error) {
            console.error('commons/keyboard-peek: extra window cleanup failed', error);
        }
        registry.extraAttachments.delete(win);
    }
}

function teardownListeners(registry: SharedRegistry): void {
    for (const [win, release] of registry.extraAttachments) {
        try {
            release();
        } catch (error) {
            console.error('commons/keyboard-peek: extra window cleanup failed', error);
        }
        registry.extraAttachments.delete(win);
    }
    const host = registry.host;
    registry.host = null;
    if (!host) return;
    try {
        host.unload();
    } catch (error) {
        console.error('commons/keyboard-peek: listener teardown failed', error);
    }
}

function ensureListening(app: App, registry: SharedRegistry): void {
    if (registry.host) {
        syncExtraWindows(app, registry);
        return;
    }
    const refs: EventRef[] = [];
    const callbacks: Array<() => void> = [];
    let disposed = false;
    const host = {
        app,
        registerEvent(ref: EventRef) {
            refs.push(ref);
        },
        register(callback: () => void) {
            callbacks.push(callback);
        },
    } as unknown as Plugin;
    forEachWindow(host, (win) => {
        if (disposed) return;
        return attachWindow(registry, app, win);
    });
    syncExtraWindows(app, registry);
    registry.host = {
        unload() {
            disposed = true;
            for (const callback of callbacks.splice(0)) {
                try {
                    callback();
                } catch (error) {
                    console.error('commons/keyboard-peek: window cleanup failed', error);
                }
            }
            for (const ref of refs.splice(0)) {
                try {
                    app.workspace.offref(ref);
                } catch (error) {
                    console.error('commons/keyboard-peek: unregistering window events failed', error);
                }
            }
        },
    };
}

/**
 * Add a non-workspace window (for example a snapshot iframe) to the peek
 * listeners. The window is detached on unregister or when the last provider
 * goes away; re-registering providers reattaches it while it remains active.
 */
export function registerKeyboardPeekWindow(app: App, win: Window): KeyboardPeekRegistration {
    const registry = sharedRegistryFor(app);
    if (!win.closed) registry.extraWindows.add(win);
    ensureListening(app, registry);
    let active = true;
    return {
        unregister() {
            if (!active) return;
            active = false;
            registry.extraWindows.delete(win);
            const release = registry.extraAttachments.get(win);
            if (release) {
                registry.extraAttachments.delete(win);
                try {
                    release();
                } catch (error) {
                    console.error('commons/keyboard-peek: extra window cleanup failed', error);
                }
            }
        },
    };
}

/**
 * Register a keyboard-peek provider. Providers are arbitrated by ascending
 * `priority` (default 0); equal priorities keep registration order. The
 * returned disposer removes only this provider; the shared listeners are torn
 * down when the last provider unregisters.
 */
export function registerKeyboardPeekProvider<T>(
    app: App,
    provider: KeyboardPeekProvider<T>,
    options?: KeyboardPeekProviderOptions,
): KeyboardPeekRegistration {
    if (!provider || typeof provider.findTarget !== 'function') {
        throw new TypeError('registerKeyboardPeekProvider: provider must implement findTarget()');
    }
    const registry = sharedRegistryFor(app);
    const id = registry.nextId++;
    const delayMs = options?.delayMs;
    registry.providers.set(id, {
        id,
        provider,
        delayMs: typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs >= 0 ? delayMs : DEFAULT_KEYBOARD_PEEK_DELAY_MS,
    });
    ensureListening(app, registry);
    let active = true;
    return {
        unregister() {
            if (!active) return;
            active = false;
            registry.providers.delete(id);
            if (registry.pending?.providerId === id) cancelPending(registry);
            if (registry.active?.providerId === id) closeActive(registry);
            if (registry.providers.size === 0) {
                cancelPending(registry);
                closeActive(registry);
                teardownListeners(registry);
                const holder = app as unknown as Record<symbol, unknown>;
                if (holder[REGISTRY_KEY] === registry) {
                    try {
                        Reflect.deleteProperty(holder, REGISTRY_KEY);
                    } catch {
                        // Leave the empty registry in place rather than fail cleanup.
                    }
                }
            }
        },
    };
}
export * from '../preview-focus/readable';
