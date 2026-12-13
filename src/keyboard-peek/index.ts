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
import { setTimeoutIn, type CancelTimer } from '../windows/windows';
import { forEachWindow } from '../windows/windows';

/** Stable identity plus provider-defined payload for a link under the caret. */
export interface KeyboardPeekTarget<T = unknown> {
    /** Stable identity: two detections of the same underlying link must produce an equal key. */
    readonly key: string;
    /** Provider-defined description of the target (e.g. resolved file, subpath). */
    readonly data: T;
}

/** What a provider sees when asked to find or open a peek target. */
export interface KeyboardPeekContext {
    readonly app: App;
    /** The window the triggering keyboard event happened in (main window or pop-out). */
    readonly window: Window;
}

/**
 * An open peek. Implementations must make `close()` idempotent. `pin()` pins
 * the peek so releasing Mod no longer closes it; returning false (or omitting
 * `pin`) means the peek cannot be pinned.
 */
export interface KeyboardPeekSession {
    /** Close the peek and release its resources. Must be idempotent. */
    close(): void;
    /** Pin the peek. Returns true on success; false when pinning is not possible. */
    pin?(): boolean;
    /** True when the session is already closed. Optional; close() must not throw either way. */
    readonly closed?: boolean;
}

/**
 * A peek provider. `findTarget` must be side-effect free. Providers are keyed
 * by `key`, not object identity, so `findTarget` may return fresh objects.
 */
export interface KeyboardPeekProvider<T = unknown> {
    /** Lower opens first; equal priorities keep registration order. Defaults to 0. */
    readonly priority?: number;
    /** Side-effect-free detection. Return null when the caret is not on a claimable link. */
    findTarget(context: KeyboardPeekContext): KeyboardPeekTarget<T> | null;
    /**
     * Optional revalidation at trigger time. Defaults to re-running `findTarget`
     * and comparing `key`. Return false to abort the pending peek.
     */
    revalidate?(target: KeyboardPeekTarget<T>, context: KeyboardPeekContext): boolean;
    /** Open the peek for a revalidated target. Return null to decline cleanly. */
    open(target: KeyboardPeekTarget<T>, context: KeyboardPeekContext): KeyboardPeekSession | null | void;
}

export interface KeyboardPeekProviderOptions {
    /** Hold delay before the peek opens. Defaults to {@link DEFAULT_KEYBOARD_PEEK_DELAY_MS}. */
    delayMs?: number;
}

export interface KeyboardPeekRegistration {
    /** Remove this provider. Cancels its pending work and closes its active session; other providers are undisturbed. Idempotent. */
    unregister(): void;
}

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
    if (isSharedRegistry(existing)) return existing;
    const registry: SharedRegistry = {
        providers: new Map(),
        nextId: 1,
        host: null,
        pending: null,
        active: null,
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

function cancelPending(registry: SharedRegistry): void {
    const pending = registry.pending;
    if (!pending) return;
    registry.pending = null;
    pending.cancel();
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

function onKeyDown(registry: SharedRegistry, app: App, win: Window, event: KeyboardEvent): void {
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
        };
        pending.cancel = setTimeoutIn(win, () => triggerPeek(registry, app, win, pending), candidate.entry.delayMs);
        registry.pending = pending;
        return;
    }
    if (isModEnter(event) && registry.active) {
        pinActive(registry);
        return;
    }
    cancelPending(registry);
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
    if (!isModKey(event.key)) return;
    if (registry.pending) {
        cancelPending(registry);
        return;
    }
    const active = registry.active;
    if (active && !active.pinned) closeActive(registry);
}

function attachWindow(registry: SharedRegistry, app: App, win: Window): () => void {
    const doc = win.document;
    const keydown = (event: Event) => onKeyDown(registry, app, win, event as KeyboardEvent);
    const keyup = (event: Event) => onKeyUp(registry, event as KeyboardEvent);
    const press = () => cancelPending(registry);
    const blur = () => cancelPending(registry);
    doc.addEventListener('keydown', keydown);
    doc.addEventListener('keyup', keyup);
    doc.addEventListener('mousedown', press);
    win.addEventListener('blur', blur);
    return () => {
        doc.removeEventListener('keydown', keydown);
        doc.removeEventListener('keyup', keyup);
        doc.removeEventListener('mousedown', press);
        win.removeEventListener('blur', blur);
        if (registry.pending?.window === win) cancelPending(registry);
        if (registry.active?.window === win) closeActive(registry);
    };
}

function teardownListeners(registry: SharedRegistry): void {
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
    if (registry.host) return;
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
