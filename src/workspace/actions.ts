import type { App, Editor, OpenViewState, PaneType, TAbstractFile, TFile, WorkspaceLeaf } from 'obsidian';
import {
    getActiveWindow,
    getFileExplorerPlugin,
    getGroupChildren,
    getLeafFileKey,
    getMainWindow,
    getPopoutContainers,
    getWindowForLeaf,
    isLeafAttached,
    isLeafDetached,
    isSidebarLeaf,
    loadLeafIfDeferred,
    windowHasOpenModal,
} from '../internals';
import { getEditorLeafLocations } from './model';
import { requestFrameIn, setTimeoutIn } from '../windows';

export interface FocusOptions {
    /**
     * Called after Obsidian activates the leaf when its window is not the active
     * one. Use it to plug in OS-level raising (`commons/os`, when available);
     * `win.focus()` alone is often ignored by the OS.
     */
    raiseWindow?: (win: Window, context?: App | WorkspaceLeaf) => void;
}

export interface RevealFocusOptions extends FocusOptions {
    /** Focus a view-specific control after native leaf activation has settled. */
    onFocus?: (leaf: WorkspaceLeaf) => void;
}

const focusRequests = new WeakMap<App, object>();

interface WorkspaceActivation {
    readonly activeLeaf: WorkspaceLeaf | null;
    setActiveLeaf(leaf: WorkspaceLeaf, params?: { focus?: boolean }): void;
}

function getActiveWorkspaceLeaf(workspace: WorkspaceActivation): WorkspaceLeaf | null {
    return workspace.activeLeaf;
}

/** Load, reveal and activate a leaf, then focus its control in its owning window. */
export async function revealAndFocusLeaf(
    app: App,
    leaf: WorkspaceLeaf,
    options: RevealFocusOptions = {},
): Promise<boolean> {
    if (isLeafDetached(leaf)) return false;
    const request = {};
    focusRequests.set(app, request);
    await loadLeafIfDeferred(leaf);
    if (focusRequests.get(app) !== request || isLeafDetached(leaf)) return false;
    await app.workspace.revealLeaf(leaf);
    if (focusRequests.get(app) !== request || isLeafDetached(leaf)) return false;
    focusLeafAndWindow(app, leaf, options);
    // Sidebar activation may retain the editor activeLeaf; only a later change cancels.
    const activatedLeaf = getActiveWorkspaceLeaf(app.workspace);
    if (!options.onFocus) return true;
    const win = getWindowForLeaf(leaf);
    if (!win || win.closed) {
        console.warn('commons/revealAndFocusLeaf: target window is unavailable');
        return false;
    }
    return new Promise<boolean>((resolve, reject) => {
        requestFrameIn(win, () => {
            if (win.closed || isLeafDetached(leaf)
                || focusRequests.get(app) !== request || getActiveWorkspaceLeaf(app.workspace) !== activatedLeaf) {
                resolve(false);
                return;
            }
            try {
                options.onFocus?.(leaf);
                resolve(true);
            } catch (error) {
                reject(error instanceof Error ? error : new Error('Focus callback failed'));
            }
        });
    });
}

/** Activates a leaf and brings its (possibly pop-out) window to the front. Never throws. */
export function focusLeafAndWindow(app: App, leaf: WorkspaceLeaf, options: FocusOptions = {}): void {
    if (isLeafDetached(leaf)) return;
    const target = getWindowForLeaf(leaf);
    try {
        const workspace: WorkspaceActivation = app.workspace;
        if (typeof workspace.setActiveLeaf === 'function') {
            workspace.setActiveLeaf(leaf, { focus: true });
        }
    } catch {
        // leaf could not be activated
    }
    if (!target || target.closed) return;
    if (target !== getActiveWindow()) {
        try {
            target.focus();
        } catch {
            // window closed or destroyed between the checks and the call
        }
    }
    try {
        options.raiseWindow?.(target, leaf);
    } catch {
        // OS raising is best effort
    }
}

/**
 * Finds an existing editor leaf displaying the specified file across all
 * native windows (main and pop-out). Checks both rendered views and deferred
 * leaves whose file is stored in view state.
 *
 * @param app - The Obsidian App instance.
 * @param fileOrPath - A `TFile` or vault-relative path string.
 * @param preferredWindow - Prefer a matching tab in this window; otherwise use any matching tab.
 * @returns The matching `WorkspaceLeaf`, or null when not found.
 */
export function findLeafForFile(app: App, fileOrPath: TFile | string | null | undefined, preferredWindow?: Window | null): WorkspaceLeaf | null {
    if (!fileOrPath) return null;
    const targetPath = typeof fileOrPath === 'string' ? fileOrPath : fileOrPath.path;
    if (!targetPath) return null;
    let fallback: WorkspaceLeaf | null = null;
    for (const loc of getEditorLeafLocations(app)) {
        if (getLeafFileKey(loc.leaf) !== targetPath) continue;
        if (!preferredWindow || loc.window === preferredWindow) return loc.leaf;
        fallback ??= loc.leaf;
    }
    return fallback;
}

export interface OpenFileOptions extends FocusOptions {
    /**
     * Whether to reuse an existing editor leaf if one is already displaying
     * this file. Default: true.
     */
    reuseExisting?: boolean;

    /**
     * Preferred leaf to use if specified and attached. Takes precedence over
     * searching existing leaves.
     */
    preferredLeaf?: WorkspaceLeaf | null;

    /** Prefer a matching existing tab in this window before searching other windows. */
    preferredWindow?: Window | null;

    /**
     * Where to allocate a new leaf when no reusable leaf is found.
     * Passed to `app.workspace.getLeaf(newLeaf)`. Default: 'tab'.
     */
    newLeaf?: PaneType | boolean;

    /**
     * Initial view state / ephemeral state (e.g. cursor or scroll position).
     */
    eState?: Record<string, unknown>;

    /**
     * Optional callback invoked once the leaf is opened, loaded, and active.
     * If the view's editor is not yet attached, waits briefly on the leaf's window.
     */
    onReady?: (leaf: WorkspaceLeaf, editor?: Editor | null) => void | Promise<void>;
}

/** Open a preview target, reusing an existing destination unless a new tab was requested. */
export function openPreviewFile(
    app: App,
    file: TFile,
    options: { preferredWindow?: Window | null; sourceLeaf?: WorkspaceLeaf | null; newLeaf: boolean; subpath?: string },
): Promise<WorkspaceLeaf> {
    const existing = options.newLeaf ? null : findLeafForFile(app, file, options.preferredWindow);
    const preferredLeaf = existing ?? (!options.newLeaf ? options.sourceLeaf : null);
    return openFileInLeaf(app, file, {
        preferredWindow: options.preferredWindow,
        reuseExisting: false,
        ...(preferredLeaf ? { preferredLeaf } : {}),
        ...(options.subpath ? { eState: { subpath: options.subpath } } : {}),
    });
}

/**
 * Opens a file in a workspace leaf, revealing it, activating it, and raising
 * its native window to the foreground.
 *
 * - Reuses an existing leaf displaying the file unless `reuseExisting: false`.
 * - Prefers a matching tab in `preferredWindow`, falling back to other windows.
 * - Respects `preferredLeaf` if attached.
 * - Allocates a new tab via `app.workspace.getLeaf('tab')` if needed.
 * - Loads deferred views and reveals the leaf.
 * - Activates and raises the window (using `options.raiseWindow`).
 * - Supports `eState` and an `onReady` hook for custom cursor/text operations.
 *
 * @returns The opened `WorkspaceLeaf`.
 */
export async function openFileInLeaf(
    app: App,
    file: TFile,
    options: OpenFileOptions = {},
): Promise<WorkspaceLeaf> {
    if (!file) {
        throw new Error('Cannot open leaf: no file was provided');
    }

    const {
        reuseExisting = true,
        preferredLeaf = null,
        preferredWindow = null,
        newLeaf = 'tab',
        eState,
        onReady,
        raiseWindow,
    } = options;

    // Initial OS-level window raise to begin unminimizing Obsidian immediately
    if (raiseWindow) {
        const recentLeaf = getActiveWorkspaceLeaf(app.workspace);
        const initialWin =
            (preferredLeaf ? getWindowForLeaf(preferredLeaf) : undefined) ??
            preferredWindow ??
            (recentLeaf ? getWindowForLeaf(recentLeaf) : undefined) ??
            getActiveWindow();
        if (initialWin) {
            try {
                raiseWindow(initialWin, preferredLeaf ?? recentLeaf ?? undefined);
            } catch {
                // best effort
            }
        }
    }

    // Resolve target leaf
    let targetLeaf: WorkspaceLeaf | null =
        preferredLeaf && isLeafAttached(preferredLeaf) ? preferredLeaf : null;

    if (!targetLeaf && reuseExisting) {
        targetLeaf = findLeafForFile(app, file, preferredWindow);
    }

    if (!targetLeaf) {
        targetLeaf = app.workspace.getLeaf(newLeaf);
    }

    // Open file in target leaf
    const openState: OpenViewState = { active: true };
    if (eState) {
        openState.eState = eState;
    }
    await targetLeaf.openFile(file, openState);

    // Await deferred view loading and reveal leaf
    await loadLeafIfDeferred(targetLeaf);
    if (typeof app.workspace.revealLeaf === 'function') {
        try {
            await app.workspace.revealLeaf(targetLeaf);
        } catch {
            // best effort
        }
    }

    // Activate leaf and raise owning window
    focusLeafAndWindow(app, targetLeaf, { raiseWindow });

    // Apply ephemeral state if supported
    if (eState && typeof targetLeaf.setEphemeralState === 'function') {
        try {
            targetLeaf.setEphemeralState(eState);
        } catch {
            // best effort
        }
    }

    // If onReady hook requested, wait for editor if needed and invoke
    if (onReady) {
        let editor = (targetLeaf.view as { editor?: Editor } | undefined)?.editor ?? null;
        if (!editor) {
            const win = getWindowForLeaf(targetLeaf);
            if (win) {
                await new Promise<void>((resolve) => setTimeoutIn(win, resolve, 50));
                editor = (targetLeaf.view as { editor?: Editor } | undefined)?.editor ?? null;
            }
        }
        await onReady(targetLeaf, editor);

        // Re-focus and raise in case onReady callback or DOM edits shifted focus
        focusLeafAndWindow(app, targetLeaf, { raiseWindow });
    }

    return targetLeaf;
}

/**
 * The leaf to treat as "current": the globally active leaf when it is an editor
 * leaf in the focused window; otherwise an editor leaf in the focused window;
 * otherwise the globally active editor leaf; otherwise null.
 * With includeSidebars, prefer the leaf containing DOM focus (Obsidian may
 * retain an editor activeLeaf while a sidebar control owns keyboard focus).
 */
export function getActiveLeafInFocusedWindow(
    app: App,
    options: { includeSidebars?: boolean; window?: Window | null } = {},
): WorkspaceLeaf | null {
    const globalActive = getActiveWorkspaceLeaf(app.workspace);
    const usable = (leaf: WorkspaceLeaf | null): leaf is WorkspaceLeaf =>
        !!leaf && !isLeafDetached(leaf) && (options.includeSidebars === true || !isSidebarLeaf(app, leaf));
    const focused = options.window ?? getActiveWindow();

    if (options.includeSidebars) {
        let domFocused: WorkspaceLeaf | null = null;
        app.workspace.iterateAllLeaves((leaf) => {
            if (domFocused || isLeafDetached(leaf)) return;
            const win = getWindowForLeaf(leaf);
            if (focused && win !== focused) return;
            const el = leaf.view?.containerEl;
            const active = el?.ownerDocument?.activeElement;
            if (active && active !== el.ownerDocument.body && typeof el.contains === 'function' && el.contains(active)) {
                domFocused = leaf;
            }
        });
        if (domFocused) return domFocused;
    }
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

/**
 * Reveals a file or folder in Obsidian's native File Explorer sidebar,
 * focusing its leaf and window. Supports both native core plugin reveal
 * and leaf-view fallback across multi-window configurations.
 * Returns true if a reveal method was found and called, false otherwise.
 */
export function revealInFileExplorer(
    app: App,
    target: TAbstractFile,
    options: FocusOptions & { preferredLeaf?: WorkspaceLeaf | null } = {},
): boolean {
    if (!target) return false;

    const modalWin = options.preferredLeaf ? getWindowForLeaf(options.preferredLeaf) : undefined;
    const fileExplorerLeaves = app.workspace?.getLeavesOfType?.('file-explorer') ?? [];
    const fileExplorerLeaf =
        options.preferredLeaf ??
        (modalWin
            ? fileExplorerLeaves.find((leaf) => !isLeafDetached(leaf) && getWindowForLeaf(leaf) === modalWin)
            : undefined) ??
        fileExplorerLeaves.find((leaf) => !isLeafDetached(leaf)) ??
        fileExplorerLeaves[0];

    const plugin = getFileExplorerPlugin(app)?.instance;
    const pluginReveal =
        typeof plugin?.revealInFolder === 'function' ? plugin.revealInFolder.bind(plugin) : undefined;
    const viewReveal =
        typeof (fileExplorerLeaf?.view as { revealInFolder?: (f: unknown) => void } | undefined)?.revealInFolder ===
        'function'
            ? (fileExplorerLeaf.view as unknown as { revealInFolder: (f: unknown) => void }).revealInFolder.bind(
                  fileExplorerLeaf.view,
              )
            : undefined;

    const revealFn = pluginReveal ?? viewReveal;
    if (!revealFn) return false;

    if (fileExplorerLeaf) {
        focusLeafAndWindow(app, fileExplorerLeaf, options);
        try {
            (app.workspace as unknown as { revealLeaf?: (leaf: unknown) => void }).revealLeaf?.(fileExplorerLeaf);
        } catch {
            // best-effort leaf reveal
        }
    }

    try {
        void revealFn(target);
        return true;
    } catch {
        return false;
    }
}
