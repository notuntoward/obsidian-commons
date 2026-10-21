/**
 * commons/os – OS-level window raising.
 *
 * Desktop-only. Do NOT import this from browser-only modules. The bundle test
 * in tests/bundle.test.ts keeps it isolated: the 'os' entry is NOT in the
 * browser-clean entry list; it IS in the desktop-ok list.
 *
 * Windows foreground-lock note: `window.focus()` in the renderer process is
 * often silently ignored by Windows when the calling app is not the foreground
 * owner. `BrowserWindow.focus()` called through `@electron/remote` goes to
 * the Electron main process, which holds the foreground token and can bypass
 * the lock. Unit tests cannot exercise this path (there is no live Electron
 * main process); a manual check is required after deployment.
 */

// ---------------------------------------------------------------------------
// Internal types for the undocumented Electron surface we probe at runtime
// ---------------------------------------------------------------------------

interface ElectronLike {
    remote?: RemoteLike;
}

interface RemoteLike {
    BrowserWindow?: {
        getAllWindows(): BrowserWindowLike[];
    };
    getCurrentWindow?(): BrowserWindowLike;
}

interface BrowserWindowLike {
    isDestroyed?(): boolean;
    getTitle?(): string;
    getBounds?(): { x: number; y: number; width: number; height: number };
    isMinimized?(): boolean;
    restore?(): void;
    show?(): void;
    focus?(): void;
    getNativeWindowHandle?(): { length: number; readBigUInt64LE?: (offset: number) => bigint; readUInt32LE?: (offset: number) => number } | undefined;
}

interface ElectronWindow extends Window {
    electron?: ElectronLike;
    require?: (mod: string) => unknown;
    __electronRemote?: RemoteLike;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Safely obtain the Electron remote module from any available surface. */
function getRemote(win: ElectronWindow): RemoteLike | null {
    // Prefer the direct __electronRemote shortcut (set by some Obsidian builds)
    const direct = win.__electronRemote;
    if (direct) return direct;

    // Try win.electron.remote
    const electronFromWin = win.electron as ElectronLike | undefined;
    if (electronFromWin?.remote) return electronFromWin.remote;

    // Try win.require
    if (typeof win.require === 'function') {
        try {
            const remote = (win.require('@electron/remote') as RemoteLike | null) ?? null;
            if (remote) return remote;
        } catch {
            // not available via this path
        }
        try {
            const electron = win.require('electron') as ElectronLike | null;
            if (electron?.remote) return electron.remote;
        } catch {
            // not available
        }
    }

    return null;
}

/**
 * Obtain the BrowserWindow for `win` using `win`'s own require / __electronRemote.
 *
 * This is the key for raising minimized windows: `win.require` is the CommonJS
 * loader belonging to *that* renderer process. Calling
 * `win.require('@electron/remote').getCurrentWindow()` returns the BrowserWindow
 * that owns `win` — regardless of which renderer is calling. This works even
 * when `win` is minimized (its renderer is throttled but require is still
 * synchronously callable from the outside).
 *
 * The title-marker approach fails for minimized windows because the Chromium
 * renderer is throttled; the `document.title` write may not propagate to the
 * Electron main process before `getTitle()` is polled. Bounds also fail because
 * Windows moves minimized windows to (-32000, -32000).
 */
function getBrowserWindowViaOwnContext(win: ElectronWindow): BrowserWindowLike | null {
    // win.__electronRemote is set per-window by Obsidian; getCurrentWindow() on
    // it returns THIS window's BrowserWindow, not the active caller's.
    if (win.__electronRemote?.getCurrentWindow) {
        try {
            return win.__electronRemote.getCurrentWindow() ?? null;
        } catch {
            // ignore
        }
    }
    if (typeof win.require === 'function') {
        try {
            const r = win.require('@electron/remote') as RemoteLike | null;
            if (r?.getCurrentWindow) return r.getCurrentWindow() ?? null;
        } catch {
            // ignore
        }
        try {
            const e = win.require('electron') as ElectronLike | null;
            if (e?.remote?.getCurrentWindow) return e.remote.getCurrentWindow() ?? null;
        } catch {
            // ignore
        }
    }
    return null;
}

/**
 * Find the `BrowserWindow` that corresponds to `win` by temporarily setting a
 * unique title marker on `win.document` and scanning `getAllWindows()`. Falls
 * back to a screen-bounds comparison, then to `getAllWindows()[0]` when there
 * is only one window. Always restores the original title in `finally`.
 *
 * @returns the matching BrowserWindow, or null when not found or Electron is unavailable.
 */
function findBrowserWindow(win: Window, remote: RemoteLike): BrowserWindowLike | null {
    if (!remote.BrowserWindow?.getAllWindows) return null;

    let all: BrowserWindowLike[];
    try {
        all = remote.BrowserWindow.getAllWindows();
    } catch {
        return null;
    }

    // --- Title-marker probe ---
    let targetBw: BrowserWindowLike | null = null;
    const doc = win.document;
    if (doc) {
        const origTitle = doc.title;
        const marker = `__commons_foc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        try {
            doc.title = marker;
            for (const bw of all) {
                try {
                    if (!bw || bw.isDestroyed?.()) continue;
                    if (bw.getTitle?.() === marker) {
                        targetBw = bw;
                        break;
                    }
                } catch {
                    // this BrowserWindow is gone; keep scanning
                }
            }
        } finally {
            // Always restore the title, even if scan threw
            try {
                doc.title = origTitle;
            } catch {
                // document may be closing; best effort
            }
        }
    }

    if (targetBw) return targetBw;

    // --- Bounds fallback ---
    const sx = win.screenX;
    const sy = win.screenY;
    const sw = win.outerWidth;
    const sh = win.outerHeight;
    if (typeof sx === 'number' && typeof sy === 'number' && sx > -10000 && sy > -10000) {
        for (const bw of all) {
            try {
                if (!bw || bw.isDestroyed?.()) continue;
                const b = bw.getBounds?.();
                if (
                    b &&
                    Math.abs(b.x - sx) <= 30 &&
                    Math.abs(b.y - sy) <= 30 &&
                    Math.abs(b.width - sw) <= 30 &&
                    Math.abs(b.height - sh) <= 30
                ) {
                    return bw;
                }
            } catch {
                // skip destroyed windows
            }
        }
    }

    // --- Single-window shortcut ---
    if (all.length === 1 && all[0] && !all[0].isDestroyed?.()) return all[0];

    return null;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Bring `win` to the foreground, restoring it from minimized if necessary.
 *
 * Uses Electron's `BrowserWindow` API (via `@electron/remote`) when available:
 * this is the only renderer-accessible path that bypasses the Windows
 * foreground-lock. Falls back to `win.focus()` when Electron is unavailable
 * (mobile or unusual desktop build).
 *
 * **Design decisions vs the original `focusObsidianWindow`:**
 * - Window title is restored in a `finally` block (was not in the original).
 * - No Python/`ctypes` dependency: `BrowserWindow.focus()` from the main
 *   process is equivalent and cross-platform.
 * - The target BrowserWindow is the one hosting `win` (which may be a pop-out),
 *   not the whole-app main window, so a pop-out is raised correctly on every OS.
 * - No `osascript` / `wmctrl` / `xdotool` shell-out: Electron covers all three
 *   platforms. Shell fallback is omitted intentionally to avoid a subprocess
 *   dependency; callers can add one if they need it.
 *
 * **Cannot be unit-tested end-to-end**: the Windows foreground-lock bypass
 * relies on the Electron main process receiving the focus request, which
 * requires a live Electron environment. Run a manual smoke test after
 * deploying to confirm the window surfaces when Obsidian is behind another app.
 *
 * @param win - The native `Window` to raise (typically from `getWindowForLeaf`).
 */
export function raiseWindow(win: Window | null | undefined): void {
    if (!win || (win as Window).closed) return;

    const ew = win as ElectronWindow;

    // --- Electron path: BrowserWindow.focus() bypasses the foreground lock ---
    try {
        // Strategy 1: use win's own require/remote context. This is the only
        // reliable approach for minimized windows: the title-marker technique
        // fails (Chromium throttles the renderer, so document.title writes may
        // not propagate before getTitle() is polled), and bounds fail (Windows
        // moves minimized windows to -32000,-32000 in screen coords).
        let bw = getBrowserWindowViaOwnContext(ew);

        if (!bw) {
            // Strategy 2: scan getAllWindows() via caller's remote context.
            // Reliable for non-minimized windows when win has no own require.
            const remote = getRemote(ew);
            if (remote) {
                bw = findBrowserWindow(win, remote);
                if (!bw && remote.getCurrentWindow) {
                    try {
                        bw = remote.getCurrentWindow();
                    } catch {
                        // ignore
                    }
                }
            }
        }

        if (bw && !bw.isDestroyed?.()) {
            if (typeof bw.isMinimized === 'function' && bw.isMinimized()) {
                bw.restore?.();
            }
            bw.show?.();
            bw.focus?.();
            return;
        }
    } catch {
        // Electron path failed; fall through to DOM focus
    }

    // --- DOM fallback ---
    try {
        if (typeof win.focus === 'function') win.focus();
    } catch {
        // window is gone
    }
}
