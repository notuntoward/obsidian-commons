// @vitest-environment node
/**
 * Tests for commons/os raiseWindow.
 *
 * This test file runs in Node (not jsdom) because it stubs Electron APIs.
 * Windows foreground-lock behaviour cannot be proven by unit tests: if
 * BrowserWindow.focus() is called through Electron remote the OS grants
 * foreground permission, but that path requires a live Electron process.
 * A manual check is needed for that path (noted in each relevant test).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { App } from 'obsidian';
import { raiseWindow } from '../src/os';

// ---------------------------------------------------------------------------
// Minimal Window stub
// ---------------------------------------------------------------------------

type WinStub = {
    closed: boolean;
    screenX: number;
    screenY: number;
    outerWidth: number;
    outerHeight: number;
    focus: ReturnType<typeof vi.fn>;
    electron: unknown;
    require: unknown;
    __electronRemote: unknown;
    document: { title: string };
};

function makeWin(overrides: Partial<WinStub> = {}): Window {
    return {
        closed: false,
        screenX: 100,
        screenY: 100,
        outerWidth: 1200,
        outerHeight: 800,
        focus: vi.fn(),
        electron: undefined,
        require: undefined,
        __electronRemote: undefined,
        document: {
            title: 'Obsidian',
        },
        ...overrides,
    } as unknown as Window;
}

const stubWin = makeWin();

// ---------------------------------------------------------------------------
// Minimal BrowserWindow stub
// ---------------------------------------------------------------------------

function makeBrowserWin(overrides: Record<string, unknown> = {}) {
    return {
        isDestroyed: vi.fn(() => false),
        getTitle: vi.fn(() => ''),
        getBounds: vi.fn(() => ({ x: 100, y: 100, width: 1200, height: 800 })),
        isMinimized: vi.fn(() => false),
        restore: vi.fn(),
        show: vi.fn(),
        focus: vi.fn(),
        getNativeWindowHandle: vi.fn(() => undefined),
        ...overrides,
    };
}

// ---------------------------------------------------------------------------
// Helpers to build a fake Electron remote
// ---------------------------------------------------------------------------

function makeRemote(bw: ReturnType<typeof makeBrowserWin>) {
    return {
        BrowserWindow: {
            getAllWindows: vi.fn(() => [bw]),
        },
        getCurrentWindow: vi.fn(() => bw),
    };
}

describe('raiseWindow', () => {
    let origProcess: typeof process;

    beforeEach(() => {
        origProcess = global.process;
    });

    afterEach(() => {
        Object.defineProperty(global, 'process', { value: origProcess, writable: true });
        vi.restoreAllMocks();
    });

    // -----------------------------------------------------------------------
    // Basic call shapes
    // -----------------------------------------------------------------------

    it('does nothing when win is undefined', () => {
        // Should not throw
        expect(() => raiseWindow(undefined as unknown as Window)).not.toThrow();
    });

    it('does nothing when win is null', () => {
        expect(() => raiseWindow(null as unknown as Window)).not.toThrow();
    });

    it('does nothing when win.closed is true', () => {
        const win = makeWin({ closed: true });
        expect(() => raiseWindow(win)).not.toThrow();
    });

    // -----------------------------------------------------------------------
    // Own-context path: win.__electronRemote.getCurrentWindow()
    // This is the primary strategy; it works even for minimized windows where
    // the title-marker and bounds approaches both fail.
    // -----------------------------------------------------------------------

    it('uses own-context getCurrentWindow() when win.__electronRemote is set (primary path)', () => {
        const bw = makeBrowserWin({ isMinimized: vi.fn(() => false) });
        const remote = {
            getCurrentWindow: vi.fn(() => bw),
            // No BrowserWindow.getAllWindows — proves we took the own-context path
        };
        const win = makeWin({ __electronRemote: remote });

        raiseWindow(win);

        expect(remote.getCurrentWindow).toHaveBeenCalled();
        expect(bw.show).toHaveBeenCalled();
        expect(bw.focus).toHaveBeenCalled();
    });

    it('restores a minimized window via own-context path', () => {
        const bw = makeBrowserWin({ isMinimized: vi.fn(() => true) });
        const remote = { getCurrentWindow: vi.fn(() => bw) };
        const win = makeWin({ __electronRemote: remote });

        raiseWindow(win);

        expect(bw.restore).toHaveBeenCalled();
        expect(bw.show).toHaveBeenCalled();
        expect(bw.focus).toHaveBeenCalled();
    });

    it('uses own-context via win.require("@electron/remote") when __electronRemote absent', () => {
        const bw = makeBrowserWin({ isMinimized: vi.fn(() => true) });
        const remote = { getCurrentWindow: vi.fn(() => bw) };
        const win = makeWin({
            require: vi.fn((mod: string) => {
                if (mod === '@electron/remote') return remote;
                throw new Error('not found');
            }),
        });

        raiseWindow(win);

        expect(bw.restore).toHaveBeenCalled();
        expect(bw.focus).toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // Scan-path: BrowserWindow found by title marker (fallback when no own-context)
    // -----------------------------------------------------------------------

    it('falls back to title-marker scan when own-context is unavailable', () => {
        const bw = makeBrowserWin({ isMinimized: vi.fn(() => true) });
        // remote has getAllWindows but no getCurrentWindow at own-context level
        const remote = {
            BrowserWindow: { getAllWindows: vi.fn(() => [bw]) },
            getCurrentWindow: vi.fn(() => bw),
        };
        // No __electronRemote and no win.require: forces the scan path via getRemote
        const win = makeWin({ electron: { remote } });
        // Make getTitle() echo the document title so marker probe works
        (bw.getTitle as ReturnType<typeof vi.fn>).mockImplementation(
            () => (win.document as any).title,
        );

        raiseWindow(win);

        expect(bw.restore).toHaveBeenCalled();
        expect(bw.show).toHaveBeenCalled();
        expect(bw.focus).toHaveBeenCalled();
    });

    it('restores the window title even if the BrowserWindow search throws', () => {
        // Force own-context path to return null (no getCurrentWindow), so we
        // fall through to the scan path which throws on getAllWindows.
        const remote = {
            BrowserWindow: {
                getAllWindows: vi.fn(() => {
                    throw new Error('boom');
                }),
            },
            // No getCurrentWindow → own-context returns null; scan path is tried
        };
        const win = makeWin({ electron: { remote } });
        const originalTitle = (win.document as any).title as string;

        raiseWindow(win);

        // Title must be restored (the finally guard)
        expect((win.document as any).title).toBe(originalTitle);
    });

    it('restores the window title when the BrowserWindow loop throws mid-scan', () => {
        let callCount = 0;
        const remote = {
            BrowserWindow: {
                getAllWindows: vi.fn(() => {
                    return [
                        {
                            isDestroyed: () => false,
                            getTitle: () => {
                                callCount++;
                                if (callCount === 1) throw new Error('scan error');
                                return '';
                            },
                        },
                    ];
                }),
            },
            // No getCurrentWindow so own-context returns null and scan path runs
        };
        const win = makeWin({ electron: { remote } });
        const originalTitle = (win.document as any).title as string;

        raiseWindow(win);

        expect((win.document as any).title).toBe(originalTitle);
    });

    it('falls back to bounds matching when title-marker match fails', () => {
        const bw = makeBrowserWin({
            // getTitle never returns the marker, but bounds match
            getTitle: vi.fn(() => '__no_match__'),
            getBounds: vi.fn(() => ({ x: 100, y: 100, width: 1200, height: 800 })),
        });
        // Use electron.remote (not __electronRemote) so own-context path misses
        const remote = { BrowserWindow: { getAllWindows: vi.fn(() => [bw]) } };
        const win = makeWin({ electron: { remote } });

        raiseWindow(win);

        expect(bw.focus).toHaveBeenCalled();
    });

    it('falls back to getCurrentWindow when getAllWindows returns multiple non-matching windows', () => {
        // Two windows, neither title-marker nor bounds matches → findBrowserWindow returns null
        const bw1 = makeBrowserWin({
            getTitle: vi.fn(() => '__no_match__'),
            getBounds: vi.fn(() => ({ x: 9999, y: 9999, width: 100, height: 100 })),
        });
        const bw2 = makeBrowserWin({
            getTitle: vi.fn(() => '__no_match_2__'),
            getBounds: vi.fn(() => ({ x: 8888, y: 8888, width: 100, height: 100 })),
        });
        const current = makeBrowserWin();
        const remote = {
            BrowserWindow: { getAllWindows: vi.fn(() => [bw1, bw2]) },
            getCurrentWindow: vi.fn(() => current),
        };
        // Use electron.remote so own-context path doesn't fire first
        const win = makeWin({ electron: { remote } });

        raiseWindow(win);

        expect(current.focus).toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // No Electron available: falls back to win.focus()
    // -----------------------------------------------------------------------

    it('calls win.focus() when no Electron is available', () => {
        // No electron, no require, no __electronRemote
        const win = makeWin();
        raiseWindow(win);
        expect(win.focus).toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // Non-minimised window: show() but not restore()
    // -----------------------------------------------------------------------

    it('does not call restore() when BrowserWindow is not minimised', () => {
        const bw = makeBrowserWin({ isMinimized: vi.fn(() => false) });
        const remote = { getCurrentWindow: vi.fn(() => bw) };
        const win = makeWin({ __electronRemote: remote });

        raiseWindow(win);

        expect(bw.restore).not.toHaveBeenCalled();
        expect(bw.show).toHaveBeenCalled();
        expect(bw.focus).toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // Electron obtained via win.require / window.require
    // -----------------------------------------------------------------------

    it('obtains the remote from win.require("@electron/remote") for own-context path', () => {
        const bw = makeBrowserWin();
        const remote = { getCurrentWindow: vi.fn(() => bw) };
        const win = makeWin({
            require: vi.fn((mod: string) => {
                if (mod === '@electron/remote') return remote;
                throw new Error('not found');
            }),
        });

        raiseWindow(win);

        expect(bw.focus).toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // OS-level Foreground Lock bypass via child_process
    // -----------------------------------------------------------------------

    it('on win32 executes powershell with encoded command and native HWND and falls back to start URI', () => {
        const mockExecFile = vi.fn((_file: string, _args: string[], _opts?: any, cb?: any) => {
            if (typeof _opts === 'function') _opts(new Error('powershell failed'));
            else if (cb) cb(new Error('powershell failed'));
        });
        const bw = makeBrowserWin({
            getNativeWindowHandle: vi.fn(() => {
                const b = Buffer.alloc(8);
                b.writeBigUInt64LE(BigInt(0x12345), 0);
                return b;
            }),
        });
        const remote = { getCurrentWindow: vi.fn(() => bw) };
        const win = makeWin({
            require: vi.fn((mod: string) => {
                if (mod === '@electron/remote') return remote;
                if (mod === 'child_process') return { execFile: mockExecFile };
                throw new Error('not found');
            }),
        });

        const origPlatform = process.platform;
        Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
        try {
            const mockApp = { vault: { getName: () => 'TestVault' } };
            raiseWindow(win, mockApp as unknown as App);

            expect(mockExecFile).toHaveBeenCalledTimes(2);
            expect(mockExecFile.mock.calls[0][0]).toBe('powershell.exe');
            const args = mockExecFile.mock.calls[0][1];
            expect(args).toContain('-NoProfile');
            expect(args).toContain('-NonInteractive');
            expect(args).toContain('-WindowStyle');
            expect(args).toContain('Hidden');
            expect(args).toContain('-EncodedCommand');
            const encIdx = args.indexOf('-EncodedCommand');
            const b64 = args[encIdx + 1];
            const decoded = Buffer.from(b64, 'base64').toString('utf16le');
            expect(decoded).toContain('74565L'); // 0x12345 in decimal
            expect(decoded).toContain('keybd_event(0x12');
            expect(decoded).toContain('SetForegroundWindow');
            expect(decoded).toContain('SetWindowPos');
            expect(decoded).not.toContain('python');

            // Fallback command:
            expect(mockExecFile.mock.calls[1][0]).toBe('cmd.exe');
            expect(mockExecFile.mock.calls[1][1]).toEqual(['/c', 'start', '""', 'obsidian://open?vault=TestVault']);
        } finally {
            Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
        }
    });

    it('on win32 falls back to exec when execFile is not available', () => {
        const mockExec = vi.fn((_cmd: string, cb?: any) => {
            if (cb) cb(new Error('powershell failed'));
        });
        const bw = makeBrowserWin({
            getNativeWindowHandle: vi.fn(() => {
                const b = Buffer.alloc(4);
                b.writeUInt32LE(0x9999, 0);
                return b;
            }),
        });
        const remote = { getCurrentWindow: vi.fn(() => bw) };
        const win = makeWin({
            require: vi.fn((mod: string) => {
                if (mod === '@electron/remote') return remote;
                if (mod === 'child_process') return { exec: mockExec };
                throw new Error('not found');
            }),
        });

        const origPlatform = process.platform;
        Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
        try {
            const mockApp = { vault: { getName: () => 'FallbackVault' } };
            raiseWindow(win, mockApp as unknown as App);

            expect(mockExec).toHaveBeenCalledTimes(2);
            expect(mockExec.mock.calls[0][0]).toContain('powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand');
            expect(mockExec.mock.calls[0][0]).not.toContain('python');
            expect(mockExec.mock.calls[1][0]).toContain('start "" "obsidian://open?vault=FallbackVault"');
        } finally {
            Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
        }
    });

    it('on darwin calls osascript and falls back to open URI', () => {
        const mockExec = vi.fn((_cmd: string, cb?: any) => {
            if (cb) cb(new Error('osascript failed'));
        });
        const win = makeWin({
            require: vi.fn((mod: string) => {
                if (mod === 'child_process') return { exec: mockExec };
                throw new Error('not found');
            }),
        });

        const origPlatform = process.platform;
        Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true });
        try {
            const mockApp = { vault: { getName: () => 'MacVault' } };
            raiseWindow(win, mockApp as unknown as App);

            expect(mockExec).toHaveBeenCalledTimes(2);
            expect(mockExec.mock.calls[0][0]).toContain('tell application "Obsidian" to activate');
            expect(mockExec.mock.calls[1][0]).toBe('open "obsidian://open?vault=MacVault"');
        } finally {
            Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
        }
    });

    it('on linux calls wmctrl and falls back to xdg-open URI', () => {
        const mockExec = vi.fn((_cmd: string, cb?: any) => {
            if (cb) cb(new Error('wmctrl failed'));
        });
        const win = makeWin({
            require: vi.fn((mod: string) => {
                if (mod === 'child_process') return { exec: mockExec };
                throw new Error('not found');
            }),
        });

        const origPlatform = process.platform;
        Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
        try {
            const mockApp = { vault: { getName: () => 'LinuxVault' } };
            raiseWindow(win, mockApp as unknown as App);

            expect(mockExec).toHaveBeenCalledTimes(2);
            expect(mockExec.mock.calls[0][0]).toContain('wmctrl -x -a "obsidian"');
            expect(mockExec.mock.calls[1][0]).toBe('xdg-open "obsidian://open?vault=LinuxVault"');
        } finally {
            Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
        }
    });
});

// ---------------------------------------------------------------------------
// Bundle: no node/electron code leaks into the module export
// (the full bundle test is in bundle.test.ts; this is a quick smoke check)
// ---------------------------------------------------------------------------

describe('os module smoke', () => {
    it('exports raiseWindow as a function', () => {
        expect(typeof raiseWindow).toBe('function');
    });
});
