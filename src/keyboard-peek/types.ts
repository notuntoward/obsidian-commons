import type { App } from 'obsidian';

/** Public contract for keyboard-peek providers, targets, and sessions. */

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
    /** True when the session can open its target itself (Enter / Mod+Enter while pinned). */
    readonly canOpen?: boolean;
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
