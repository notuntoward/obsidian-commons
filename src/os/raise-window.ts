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
import { setTimeoutIn } from '../windows';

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
    setAlwaysOnTop?(flag: boolean, level?: string): void;
    moveTop?(): void;
    getNativeWindowHandle?(): { length: number; readBigUInt64LE?: (offset: number) => bigint; readUInt32LE?: (offset: number) => number } | undefined;
    webContents?: {
        mainFrame?: { framesInSubtree: CaptureFrame[] };
        capturePage?(rect: { x: number; y: number; width: number; height: number }): Promise<NativeImageLike>;
        getZoomFactor?(): number;
    };
}

export interface CaptureFrame {
    name: string;
    url: string;
    executeJavaScript(code: string): Promise<unknown>;
}

export interface NativeImageLike {
    isEmpty?(): boolean;
    toPNG(): Uint8Array;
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
    const electronFromWin = win.electron;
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

/**
 * The Electron BrowserWindow that owns `win` (main window or pop-out): its own
 * remote first, then a title-marker/bounds scan, then the caller's current window.
 */
export function resolveBrowserWindow(win: Window): BrowserWindowLike | null {
    const ew = win as ElectronWindow;
    const own = getBrowserWindowViaOwnContext(ew);
    if (own) return own;
    const remote = getRemote(ew);
    if (!remote) return null;
    const found = findBrowserWindow(win, remote);
    if (found) return found;
    if (remote.getCurrentWindow) {
        try {
            return remote.getCurrentWindow();
        } catch {
            // ignore
        }
    }
    return null;
}

type ExecCallback = (err: Error | null, stdout?: string, stderr?: string) => void;

type ExecFileFn = {
    (file: string, args: string[], cb?: ExecCallback): void;
    (file: string, args: string[], options: { windowsHide?: boolean }, cb?: ExecCallback): void;
};

type ExecFn = (cmd: string, cb?: ExecCallback) => void;

interface ChildProcessLike {
    execFile?: ExecFileFn;
    exec?: ExecFn;
}

function getChildProcess(win: ElectronWindow): ChildProcessLike | null {
    if (typeof win.require === 'function') {
        try {
            const cp = win.require('child_process') as ChildProcessLike | null;
            if (cp && (cp.execFile || cp.exec)) return cp;
        } catch {
            // ignore
        }
    }
    const g = typeof activeWindow === 'undefined'
        ? undefined
        : activeWindow as ElectronWindow;
    if (typeof g?.require === 'function') {
        try {
            const cp = g.require('child_process') as ChildProcessLike | null;
            if (cp && (cp.execFile || cp.exec)) return cp;
        } catch {
            // ignore
        }
    }
    return null;
}

function toUtf16LeBase64(str: string): string {
    if (typeof Buffer !== 'undefined') {
        return Buffer.from(str, 'utf16le').toString('base64');
    }
    const bytes: number[] = [];
    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        bytes.push(code & 0xff, (code >> 8) & 0xff);
    }
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return typeof btoa === 'function' ? btoa(binary) : '';
}

function buildWindowsPowerShellScript(nativeHwnd: string, isPopout: boolean): string {
    const hwndDigits = /^\d+$/.test(nativeHwnd) && nativeHwnd !== '0' ? nativeHwnd : '0';
    const popoutBool = isPopout ? '$true' : '$false';

    return [
        "$ProgressPreference = 'SilentlyContinue'",
        "Add-Type @'",
        'using System;',
        'using System.Runtime.InteropServices;',
        'using System.Text;',
        'using System.Threading;',
        '',
        'public class WinRaise {',
        '    [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr OpenDesktop(string lpszDesktop, uint dwFlags, bool fInherit, uint dwDesiredAccess);',
        '    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetThreadDesktop(IntPtr hDesktop);',
        '    [DllImport("user32.dll", SetLastError = true)] public static extern bool EnumDesktopWindows(IntPtr hDesktop, EnumWindowsProc lpfn, IntPtr lParam);',
        '    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);',
        '    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);',
        '    [DllImport("user32.dll")] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpString, int nMaxCount);',
        '    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);',
        '    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool IsWindow(IntPtr hWnd);',
        '    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool IsIconic(IntPtr hWnd);',
        '    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);',
        '    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);',
        '    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool SetForegroundWindow(IntPtr hWnd);',
        '    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool BringWindowToTop(IntPtr hWnd);',
        '    [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);',
        '    [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr hWnd, [MarshalAs(UnmanagedType.Bool)] bool fAltTab);',
        '    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
        '    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);',
        '    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();',
        '',
        '    public static IntPtr FindObsidianHwnd(IntPtr desk) {',
        '        var pids = new HashSet<uint>();',
        '        try {',
        '            foreach (var p in System.Diagnostics.Process.GetProcessesByName("Obsidian")) {',
        '                pids.Add((uint)p.Id);',
        '            }',
        '        } catch {}',
        '        IntPtr found = IntPtr.Zero;',
        '        EnumDesktopWindows(desk, (hWnd, lParam) => {',
        '            uint pid;',
        '            GetWindowThreadProcessId(hWnd, out pid);',
        '            if (pids.Contains(pid)) {',
        '                var sb = new StringBuilder(256);',
        '                GetClassName(hWnd, sb, 256);',
        '                if (sb.ToString() == "Chrome_WidgetWin_1") {',
        '                    found = hWnd;',
        '                    return false;',
        '                }',
        '            }',
        '            return true;',
        '        }, IntPtr.Zero);',
        '        return found;',
        '    }',
        '',
        '    public static bool Raise(long hwndVal, bool isPopout) {',
        '        bool success = false;',
        '        Thread t = new Thread(() => {',
        '            IntPtr desk = OpenDesktop("Default", 0, false, 0x01FF);',
        '            if (desk != IntPtr.Zero) {',
        '                SetThreadDesktop(desk);',
        '            }',
        '            IntPtr h = IntPtr.Zero;',
        '            if (hwndVal > 0) {',
        '                h = new IntPtr(hwndVal);',
        '                if (!IsWindow(h)) h = IntPtr.Zero;',
        '            }',
        '            if (h == IntPtr.Zero && !isPopout) {',
        '                h = FindObsidianHwnd(desk);',
        '            }',
        '            if (h == IntPtr.Zero) return;',
        '            if (IsIconic(h)) {',
        '                ShowWindow(h, 9);',
        '            } else {',
        '                ShowWindow(h, 5);',
        '            }',
        '',
        '            uint dummy;',
        '            uint fgThread = GetWindowThreadProcessId(GetForegroundWindow(), out dummy);',
        '            uint curThread = GetCurrentThreadId();',
        '            if (fgThread != 0 && fgThread != curThread) {',
        '                AttachThreadInput(curThread, fgThread, true);',
        '            }',
        '',
        '            SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 3);',
        '            keybd_event(0x12, 0, 0, UIntPtr.Zero);',
        '            keybd_event(0x12, 0, 2, UIntPtr.Zero);',
        '            bool ret = SetForegroundWindow(h);',
        '            BringWindowToTop(h);',
        '            SwitchToThisWindow(h, true);',
        '',
        '            Thread.Sleep(80);',
        '            SetWindowPos(h, new IntPtr(-2), 0, 0, 0, 0, 3);',
        '            SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 3);',
        '',
        '            if (fgThread != 0 && fgThread != curThread) {',
        '                AttachThreadInput(curThread, fgThread, false);',
        '            }',
        '',
        '            for (int i = 0; i < 15; i++) {',
        '                if (GetForegroundWindow() == h) {',
        '                    success = true;',
        '                    break;',
        '                }',
        '                Thread.Sleep(20);',
        '            }',
        '            if (ret) success = true;',
        '        });',
        '        t.Start();',
        '        t.Join();',
        '        return success;',
        '    }',
        '}',
        "'@",
        '',
        `$h = ${hwndDigits}L`,
        `$pop = ${popoutBool}`,
        'if ([WinRaise]::Raise($h, $pop)) { exit 0 } else { exit 1 }',
    ].join('\n');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const recentRaises = new WeakMap<Window, number>();

/**
 * Bring `win` to the foreground, restoring it from minimized if necessary.
 *
 * Uses Electron's `BrowserWindow` API (via `@electron/remote`) to restore
 * and focus the window, and supplements with OS-level focus/unminimize
 * (Windows PowerShell Win32 Alt-key bypass / desktop attachment / ShowWindow,
 * macOS osascript, Linux wmctrl/xdotool) to reliably bypass the Windows
 * Foreground Lock when requests arrive while Obsidian is in the background
 * (e.g. from Zotero).
 *
 * @param win - The native `Window` to raise (typically from `getWindowForLeaf`).
 * @param context - Optional Obsidian `App` or `WorkspaceLeaf` instance used for protocol fallback URI.
 */
export function raiseWindow(win: Window | null | undefined, context?: App | WorkspaceLeaf): void {
    if (!win || (win).closed) return;

    const ew = win as ElectronWindow;
    let nativeHwnd = '';
    const app = context
        ? 'vault' in context
            ? (context)
            : getAppForLeaf(context)
        : undefined;
    const mainWin = app ? getMainWindow(app) : undefined;
    const isTargetPopout = Boolean(mainWin && win !== mainWin);

    // --- Electron path ---
    try {
        const bw = resolveBrowserWindow(win);

        if (bw && !bw.isDestroyed?.()) {
            if (typeof bw.isMinimized === 'function' && bw.isMinimized()) {
                bw.restore?.();
            }
            try {
                bw.setAlwaysOnTop?.(true);
                if (typeof win.setTimeout === 'function') {
                    setTimeoutIn(win, () => {
                        try {
                            if (!bw.isDestroyed?.()) {
                                bw.setAlwaysOnTop?.(false);
                            }
                        } catch {
                            // ignore
                        }
                    }, 300);
                } else {
                    bw.setAlwaysOnTop?.(false);
                }
            } catch {
                // ignore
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
            const lastRaise = recentRaises.get(win) ?? 0;
            const now = Date.now();
            if (now - lastRaise < 500) {
                return;
            }
            recentRaises.set(win, now);

            const platform = process.platform;
            const cp = getChildProcess(ew);
            if (cp) {
                const resolvedApp =
                    app ??
                    (win as { app?: App } | undefined)?.app;
                const vaultName = resolvedApp?.vault?.getName?.();
                const uri = vaultName
                    ? `obsidian://open?vault=${encodeURIComponent(vaultName)}`
                    : 'obsidian://';

                const { exec, execFile } = cp;

                if (platform === 'win32') {
                    const psScript = buildWindowsPowerShellScript(nativeHwnd, isTargetPopout);
                    const b64 = toUtf16LeBase64(psScript);

                    const onWinError = () => {
                        if (!isTargetPopout) {
                            if (execFile) {
                                execFile('cmd.exe', ['/c', 'start', '""', uri], { windowsHide: true }, () => {});
                            } else if (exec) {
                                exec(`start "" "${uri}"`);
                            }
                        }
                    };

                    if (execFile) {
                        execFile(
                            'powershell.exe',
                            ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', b64],
                            { windowsHide: true },
                            (err) => {
                                if (err) onWinError();
                            },
                        );
                    } else if (exec) {
                        exec(
                            `powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand ${b64}`,
                            (err) => {
                                if (err) onWinError();
                            },
                        );
                    }
                } else if (platform === 'darwin') {
                    if (execFile) {
                        execFile('osascript', ['-e', 'tell application "Obsidian" to activate'], (err) => {
                            if (err && !isTargetPopout) {
                                if (execFile) execFile('open', [uri], () => {});
                                else if (exec) exec(`open "${uri}"`);
                            }
                        });
                    } else if (exec) {
                        exec('osascript -e \'tell application "Obsidian" to activate\'', (err) => {
                            if (err && !isTargetPopout) {
                                exec(`open "${uri}"`);
                            }
                        });
                    }
                } else if (platform === 'linux') {
                    const linuxCmd =
                        'wmctrl -x -a "obsidian" || xdotool search --class "obsidian" windowactivate';
                    if (exec) {
                        exec(linuxCmd, (err) => {
                            if (err && !isTargetPopout) {
                                if (execFile) execFile('xdg-open', [uri], () => {});
                                else if (exec) exec(`xdg-open "${uri}"`);
                            }
                        });
                    }
                }
            }
        }
    } catch {
        // OS raising is best-effort
    }
}
