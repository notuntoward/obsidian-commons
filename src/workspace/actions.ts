import type { App, WorkspaceLeaf } from 'obsidian';
import {
    getActiveWindow,
    getGroupChildren,
    getMainWindow,
    getPopoutContainers,
    getWindowForLeaf,
    isLeafDetached,
    isSidebarLeaf,
    windowHasOpenModal,
} from '../internals';
import { getEditorLeafLocations } from './model';

export interface FocusOptions {
    /**
     * Called after Obsidian activates the leaf when its window is not the active
     * one. Use it to plug in OS-level raising (`commons/os`, when available);
     * `win.focus()` alone is often ignored by the OS.
     */
    raiseWindow?: (win: Window, leaf: WorkspaceLeaf) => void;
}

/** Activates a leaf and brings its (possibly pop-out) window to the front. Never throws. */
export function focusLeafAndWindow(app: App, leaf: WorkspaceLeaf, options: FocusOptions = {}): void {
    if (isLeafDetached(leaf)) return;
    const target = getWindowForLeaf(leaf);
    app.workspace.setActiveLeaf(leaf, { focus: true });
    if (!target || target.closed || target === getActiveWindow()) return;
    try {
        target.focus();
    } catch {
        // window closed or destroyed between the checks and the call
    }
    try {
        options.raiseWindow?.(target, leaf);
    } catch {
        // OS raising is best effort
    }
}

/**
 * The leaf to treat as "current": the globally active leaf when it is an editor
 * leaf in the focused window; otherwise an editor leaf in the focused window;
 * otherwise the globally active editor leaf; otherwise null.
 */
export function getActiveLeafInFocusedWindow(app: App): WorkspaceLeaf | null {
    const globalActive = app.workspace.activeLeaf;
    const usable = (leaf: WorkspaceLeaf | null): leaf is WorkspaceLeaf =>
        !!leaf && !isLeafDetached(leaf) && !isSidebarLeaf(app, leaf);
    const focused = getActiveWindow();

    if (!focused) return usable(globalActive) ? globalActive : null;
    if (usable(globalActive) && getWindowForLeaf(globalActive) === focused) return globalActive;
    const inFocused = getEditorLeafLocations(app).find((loc) => loc.window === focused);
    if (inFocused) return inFocused.leaf;
    return usable(globalActive) ? globalActive : null;
}

/**
 * Closes a pop-out window once it holds no editor leaf. Hard rules (see AGENTS.md):
 * never touches the main window; skips a window that is already closed or that
 * still shows a modal (Settings opened in a pop-out would be torn down mid-render);
 * only closes windows, never detaches containers. Returns true when a close was issued.
 */
export function closePopoutWindowIfEmpty(app: App, win: Window | undefined): boolean {
    if (!win || win.closed || win === getMainWindow(app)) return false;
    if (getEditorLeafLocations(app).some((loc) => loc.window === win && loc.group)) return false;
    if (windowHasOpenModal(win)) return false;

    try {
        const popout = getPopoutContainers(app).find((p) => p.window === win);
        if (popout) {
            popout.close();
            return true;
        }
    } catch {
        // fall through to window.close()
    }
    try {
        if (!win.closed) {
            win.close();
            return true;
        }
    } catch {
        // already gone
    }
    return false;
}

/**
 * The item whose leaf sits immediately left (-1) or right (+1) of `item`'s leaf
 * in the same tab strip, wrapping at the ends, or null at an edge or when the
 * neighbor is not among `items`.
 */
export function neighborInTabStrip<T>(
    items: T[],
    getLeaf: (item: T) => WorkspaceLeaf,
    item: T,
    direction: -1 | 1,
): T | null {
    const leaf = getLeaf(item);
    const siblings = getGroupChildren(leaf.parent);
    if (!siblings) return null;
    const at = siblings.indexOf(leaf);
    if (at < 0) return null;
    const n = siblings.length;
    for (let step = 1; step < n; step++) {
        const candidate = siblings[(at + direction * step + n * step) % n];
        const match = items.find((c) => getLeaf(c) === candidate);
        if (match !== undefined) return match;
    }
    return null;
}
