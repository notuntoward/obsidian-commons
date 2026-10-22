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

import type { App, WorkspaceLeaf } from 'obsidian';
import { getAppForLeaf, getMainWindow } from '../internals';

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

type ExecFn = (cmd: string, cb?: (err: Error | null, stdout?: string, stderr?: string) => void) => void;

function getExec(win: ElectronWindow): ExecFn | null {
    if (typeof win.require === 'function') {
        try {
            const cp = win.require('child_process') as { exec?: ExecFn } | null;
            if (cp?.exec) return cp.exec;
        } catch {
            // ignore
        }
    }
    const g = globalThis as unknown as { require?: (mod: string) => unknown };
    if (typeof g.require === 'function') {
        try {
            const cp = g.require('child_process') as { exec?: ExecFn } | null;
            if (cp?.exec) return cp.exec;
        } catch {
            // ignore
        }
    }
    return null;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Bring `win` to the foreground, restoring it from minimized if necessary.
 *
 * Uses Electron's `BrowserWindow` API (via `@electron/remote`) to restore
 * and focus the window, and supplements with OS-level focus/unminimize
 * (Win32 Alt-key bypass / desktop attachment / ShowWindow, macOS osascript,
 * Linux wmctrl/xdotool) to reliably bypass the Windows Foreground Lock when
 * requests arrive while Obsidian is in the background (e.g. from Zotero).
 *
 * @param win - The native `Window` to raise (typically from `getWindowForLeaf`).
 * @param context - Optional Obsidian `App` or `WorkspaceLeaf` instance used for protocol fallback URI.
 */
export function raiseWindow(win: Window | null | undefined, context?: App | WorkspaceLeaf): void {
    if (!win || (win as Window).closed) return;

    const ew = win as ElectronWindow;
    let nativeHwnd = '';
    const app = context
        ? 'vault' in context
            ? (context as App)
            : getAppForLeaf(context)
        : undefined;
    const mainWin = app ? getMainWindow(app) : undefined;
    const isTargetPopout = Boolean(mainWin && win !== mainWin);

    // --- Electron path ---
    try {
        let bw = getBrowserWindowViaOwnContext(ew);

        if (!bw) {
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

            try {
                const buf = bw.getNativeWindowHandle?.();
                if (buf && buf.length >= 8 && typeof buf.readBigUInt64LE === 'function') {
                    nativeHwnd = buf.readBigUInt64LE(0).toString();
                } else if (buf && buf.length >= 4 && typeof buf.readUInt32LE === 'function') {
                    nativeHwnd = buf.readUInt32LE(0).toString();
                }
            } catch {
                // ignore
            }
        } else if (typeof win.focus === 'function') {
            win.focus();
        }
    } catch {
        // fall through to DOM focus / OS level
        try {
            if (typeof win.focus === 'function') win.focus();
        } catch {
            // window is gone
        }
    }

    // --- OS-level Foreground Lock bypass ---
    try {
        if (typeof process !== 'undefined' && process.platform) {
            const platform = process.platform;
            const exec = getExec(ew);
            if (exec) {
                const resolvedApp =
                    app ??
                    (win as { app?: App } | undefined)?.app;
                const vaultName = resolvedApp?.vault?.getName?.();
                const uri = vaultName
                    ? `obsidian://open?vault=${encodeURIComponent(vaultName)}`
                    : 'obsidian://';

                if (platform === 'win32') {
                    const pyScript = [
                        'import ctypes, sys',
                        'u = ctypes.windll.user32',
                        'k = ctypes.windll.kernel32',
                        'u.IsWindow.argtypes = [ctypes.c_void_p]',
                        'u.IsIconic.argtypes = [ctypes.c_void_p]',
                        'u.ShowWindow.argtypes = [ctypes.c_void_p, ctypes.c_int]',
                        'u.SetWindowPos.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_uint]',
                        'u.SetForegroundWindow.argtypes = [ctypes.c_void_p]',
                        'u.BringWindowToTop.argtypes = [ctypes.c_void_p]',
                        'u.SwitchToThisWindow.argtypes = [ctypes.c_void_p, ctypes.c_bool]',
                        'u.GetForegroundWindow.restype = ctypes.c_void_p',
                        'd = u.OpenDesktopW("Default", 0, False, 0x01FF)',
                        'if d: u.SetThreadDesktop(d)',
                        'obs_hwnd = None',
                        'if len(sys.argv) > 1 and sys.argv[1].isdigit() and int(sys.argv[1]) != 0:',
                        ' h = int(sys.argv[1])',
                        ' if u.IsWindow(h): obs_hwnd = h',
                        'is_popout = len(sys.argv) > 2 and sys.argv[2] == "1"',
                        'if not obs_hwnd and not is_popout:',
                        ' def cb(h, l):',
                        '  global obs_hwnd',
                        '  if not u.IsWindowVisible(h) and not u.IsIconic(h): return True',
                        '  pid = ctypes.c_ulong()',
                        '  u.GetWindowThreadProcessId(h, ctypes.byref(pid))',
                        '  hp = k.OpenProcess(0x1000, False, pid.value)',
                        '  if hp:',
                        '   n = ctypes.create_unicode_buffer(512)',
                        '   k.QueryFullProcessImageNameW(hp, 0, n, ctypes.byref(ctypes.c_ulong(512)))',
                        '   k.CloseHandle(hp)',
                        '   if n.value.lower().endswith("obsidian.exe"):',
                        '    c = ctypes.create_unicode_buffer(256)',
                        '    u.GetClassNameW(h, c, 256)',
                        '    if c.value == "Chrome_WidgetWin_1":',
                        '     obs_hwnd = h',
                        '     return False',
                        '  return True',
                        ' u.EnumWindows(ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)(cb), 0)',
                        'if not obs_hwnd: sys.exit(1)',
                        'if u.IsIconic(obs_hwnd):',
                        ' u.ShowWindow(obs_hwnd, 9)',
                        'else:',
                        ' u.ShowWindow(obs_hwnd, 5)',
                        'u.SetWindowPos(obs_hwnd, -1, 0, 0, 0, 0, 3)',
                        'u.SetWindowPos(obs_hwnd, -2, 0, 0, 0, 0, 3)',
                        'u.keybd_event(0x12, 0, 0, 0)',
                        'u.keybd_event(0x12, 0, 2, 0)',
                        'ret = u.SetForegroundWindow(obs_hwnd)',
                        'u.BringWindowToTop(obs_hwnd)',
                        'if not ret: u.SwitchToThisWindow(obs_hwnd, True)',
                        'sys.exit(0 if u.GetForegroundWindow() == obs_hwnd else 1)',
                    ].join('\n');

                    const b64 =
                        typeof Buffer !== 'undefined'
                            ? Buffer.from(pyScript).toString('base64')
                            : typeof btoa === 'function'
                            ? btoa(pyScript)
                            : '';
                    const hwndArg =
                        /^\d+$/.test(nativeHwnd) && nativeHwnd !== '0' ? nativeHwnd : '0';
                    const popoutArg = isTargetPopout ? '1' : '0';

                    exec(
                        `python -c "import base64; exec(base64.b64decode('${b64}').decode('utf-8'))" ${hwndArg} ${popoutArg}`,
                        (err) => {
                            if (err && !isTargetPopout) {
                                exec(`start "" "${uri}"`);
                            }
                        },
                    );
                } else if (platform === 'darwin') {
                    exec('osascript -e \'tell application "Obsidian" to activate\'', (err) => {
                        if (err && !isTargetPopout) {
                            exec(`open "${uri}"`);
                        }
                    });
                } else if (platform === 'linux') {
                    exec(
                        'wmctrl -x -a "obsidian" || xdotool search --class "obsidian" windowactivate',
                        (err) => {
                            if (err && !isTargetPopout) {
                                exec(`xdg-open "${uri}"`);
                            }
                        },
                    );
                }
            }
        }
    } catch {
        // OS raising is best-effort
    }
}
