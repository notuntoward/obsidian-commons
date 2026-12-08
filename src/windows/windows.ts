import type { App, Plugin } from 'obsidian';
import { getEditorLeafLocations } from '../workspace/model';
import { getMainWindow } from '../internals';

/** The window that owns an element (main window or a pop-out). */
export function ownerWindow(el: Node | null | undefined): Window | null {
    return el?.ownerDocument?.defaultView ?? null;
}

/** The window an event happened in, derived from the event, not from focus. */
export function eventWindow(evt: Event | null | undefined): Window | null {
    if (!evt) return null;
    const view = (evt as UIEvent).view;
    if (view) return view;
    const target = evt.target as Node | null;
    return target?.ownerDocument?.defaultView ?? null;
}

export type CancelTimer = () => void;

/**
 * setTimeout on a specific window. A timer id belongs to the window that made
 * it, so cancellation must go to the same window; this returns a canceller that
 * does. Timers in a hidden window are throttled; prefer the window the user is in.
 */
export function setTimeoutIn(win: Window, fn: () => void, ms: number): CancelTimer {
    const id = win.setTimeout(fn, ms);
    return () => win.clearTimeout(id);
}

/** requestAnimationFrame on a specific window, with a canceller for that window. */
export function requestFrameIn(win: Window, fn: FrameRequestCallback): CancelTimer {
    const id = win.requestAnimationFrame(fn);
    return () => win.cancelAnimationFrame(id);
}

function clipboardFor(win: Window, method: 'writeText' | 'write' | 'readText'): Clipboard | null {
    return typeof win?.navigator?.clipboard?.[method] === 'function'
        ? win.navigator.clipboard
        : typeof activeWindow !== 'undefined' &&
            typeof activeWindow.navigator?.clipboard?.[method] === 'function'
          ? activeWindow.navigator.clipboard
          : null;
}

/** Writes text using the owner window's clipboard; permission errors propagate. */
export async function writeClipboardIn(win: Window, text: string): Promise<boolean> {
    const clipboard = clipboardFor(win, 'writeText');
    if (!clipboard) return false;
    await clipboard.writeText(text);
    return true;
}

/** Writes images or other ClipboardItems without changing the text-writer contract. */
export async function writeClipboardItemsIn(win: Window, items: ClipboardItem[]): Promise<boolean> {
    const clipboard = clipboardFor(win, 'write');
    if (!clipboard) return false;
    await clipboard.write(items);
    return true;
}

/** Reads text from the clipboard of a specific window; null when denied or unavailable. */
export async function readClipboardIn(win: Window): Promise<string | null> {
    try {
        const clipboard = clipboardFor(win, 'readText');
        if (!clipboard) return null;
        return await clipboard.readText();
    } catch {
        return null;
    }
}

export type WindowSetup = (win: Window) => void | (() => void);

function existingWindows(app: App): Window[] {
    const windows = new Set<Window>();
    const main = getMainWindow(app);
    if (main) windows.add(main);
    for (const loc of getEditorLeafLocations(app)) windows.add(loc.window);
    return [...windows];
}

/**
 * Runs `setup` exactly once for every window: the main window right away, every
 * pop-out already open once the layout is ready, and every pop-out opened later
 * (`window-open`). `setup` may return a cleanup, run when that window closes
 * (`window-close`) or the plugin unloads.
 *
 * Use this for ANY per-window listener, observer, stylesheet, or class: hooking
 * only the main document is the usual reason a feature works in the main window
 * and silently fails in pop-outs.
 */
export function forEachWindow(plugin: Plugin, setup: WindowSetup): void {
    const app = plugin.app;
    const cleanups = new Map<Window, (() => void) | undefined>();

    const add = (win: Window | null | undefined): void => {
        if (!win || win.closed || cleanups.has(win)) return;
        try {
            cleanups.set(win, setup(win) ?? undefined);
        } catch (error) {
            cleanups.set(win, undefined);
            console.error('commons/forEachWindow: setup failed', error);
        }
    };
    const remove = (win: Window | null | undefined): void => {
        if (!win || !cleanups.has(win)) return;
        const cleanup = cleanups.get(win);
        cleanups.delete(win);
        try {
            cleanup?.();
        } catch (error) {
            console.error('commons/forEachWindow: cleanup failed', error);
        }
    };

    add(getMainWindow(app));
    app.workspace.onLayoutReady(() => existingWindows(app).forEach(add));
    plugin.registerEvent(app.workspace.on('window-open', (_ww, win) => add(win)));
    plugin.registerEvent(app.workspace.on('window-close', (_ww, win) => remove(win)));
    plugin.register(() => [...cleanups.keys()].forEach(remove));
}

/** Convenience: `forEachWindow` for a DOM listener, registered with options on each window's document. */
export function onEachDocument<K extends keyof DocumentEventMap>(
    plugin: Plugin,
    type: K,
    listener: (this: Document, ev: DocumentEventMap[K]) => unknown,
    options?: boolean | AddEventListenerOptions,
): void {
    forEachWindow(plugin, (win) => {
        const doc = win.document;
        doc.addEventListener(type, listener, options);
        return () => doc.removeEventListener(type, listener, options);
    });
}
