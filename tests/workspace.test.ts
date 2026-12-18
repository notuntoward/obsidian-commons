import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { App, Plugin, TFile, WorkspaceLeaf } from 'obsidian';
import { MockPlugin } from '../src/testing';
import { createFakeWorkspace, type FakeWorkspace } from '../src/testing';
import {
    closePopoutWindowIfEmpty,
    findLeafForFile,
    focusLeafAndWindow,
    revealAndFocusLeaf,
    getActiveLeafInFocusedWindow,
    getEditorLeafLocations,
    getLeafFileKey,
    getMainWindow,
    getRegisteredViewType,
    getWindowContainerEl,
    getWindowForLeaf,
    isLeafAttached,
    isInCollapsedSidebar,
    isMainLeaf,
    isSidebarCollapsed,
    isSidebarLeaf,
    neighborInTabStrip,
    openFileInLeaf,
    openPreviewFile,
    revealInFileExplorer,
    setSidebarCollapsed,
} from '../src/workspace';
import { forEachWindow, setTimeoutIn, ownerWindow } from '../src/windows';

const asApp = (fw: FakeWorkspace) => fw.app as unknown as App;
const asLeaf = (leaf: unknown) => leaf as WorkspaceLeaf;

describe('file type registry', () => {
    it('uses the live registry with normalized extensions and preserves its receiver', () => {
        const fw = createFakeWorkspace();
        const registry = {
            type: 'markdown',
            getTypeByExtension: vi.fn(function (this: { type: string }, extension: string) {
                return extension === 'md' ? this.type : undefined;
            }),
        };
        Object.assign(fw.app, { viewRegistry: registry });
        expect(getRegisteredViewType(asApp(fw), 'MD')).toBe('markdown');
        expect(getRegisteredViewType(asApp(fw), 'css')).toBeUndefined();
        registry.type = 'replacement';
        expect(getRegisteredViewType(asApp(fw), 'md')).toBe('replacement');
        expect(registry.getTypeByExtension).toHaveBeenCalledWith('md');
    });

    it.each([
        undefined,
        {},
        { getTypeByExtension: () => { throw new Error('registry changed'); } },
        { getTypeByExtension: () => 42 },
        { getTypeByExtension: () => '' },
    ])('reports an unavailable or incompatible registry instead of an unregistered type: %s', (registry) => {
        const fw = createFakeWorkspace();
        Object.assign(fw.app, { viewRegistry: registry });
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            expect(getRegisteredViewType(asApp(fw), 'css')).toBeNull();
            expect(log).toHaveBeenCalled();
        } finally {
            log.mockRestore();
        }
    });

    it('survives a throwing registry getter', () => {
        const fw = createFakeWorkspace();
        Object.defineProperty(fw.app, 'viewRegistry', { get: () => { throw new Error('unavailable'); } });
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            expect(getRegisteredViewType(asApp(fw), 'css')).toBeNull();
            expect(log).toHaveBeenCalled();
        } finally {
            log.mockRestore();
        }
    });
});

describe('window resolution', () => {
    let fw: FakeWorkspace;
    beforeEach(() => {
        fw = createFakeWorkspace();
    });

    it('resolves the window of main and pop-out leaves', () => {
        const pop = fw.addPopout();
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const b = fw.addLeaf(fw.addGroup(pop), 'b.md');
        expect(getWindowForLeaf(asLeaf(a))).toBe(fw.main.win);
        expect(getWindowForLeaf(asLeaf(b))).toBe(pop.win);
    });

    it('returns undefined for detached leaves and closed windows', () => {
        const pop = fw.addPopout();
        const b = fw.addLeaf(fw.addGroup(pop), 'b.md');
        fw.closeWindow(pop);
        expect(getWindowForLeaf(asLeaf(b))).toBeUndefined();
        expect(getWindowForLeaf(null)).toBeUndefined();
        const c = fw.addLeaf(fw.addGroup(fw.main), 'c.md');
        c.detached = true;
        expect(getWindowForLeaf(asLeaf(c))).toBeUndefined();
    });

    it('falls back to leaf elements when the container is unavailable', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        a.getContainer = () => null;
        a.containerEl = document.createElement('div');
        expect(getWindowForLeaf(asLeaf(a))).toBe(window);
    });

    it('survives a throwing container', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        a.getContainer = () => {
            throw new Error('closing');
        };
        expect(getWindowForLeaf(asLeaf(a))).toBeUndefined();
    });

    it('getWindowContainerEl returns the element of the container hosting a leaf, never throwing', () => {
        const pop = fw.addPopout();
        const frame = document.createElement('div');
        (pop.container as unknown as { containerEl: HTMLElement }).containerEl = frame;
        const a = fw.addLeaf(fw.addGroup(pop), 'a.md');
        expect(getWindowContainerEl(asLeaf(a))).toBe(frame);

        const b = fw.addLeaf(fw.addGroup(fw.main), 'b.md');
        expect(getWindowContainerEl(asLeaf(b))).toBeUndefined();
        b.getContainer = () => null;
        expect(getWindowContainerEl(asLeaf(b))).toBeUndefined();
        b.getContainer = () => {
            throw new Error('closing');
        };
        expect(getWindowContainerEl(asLeaf(b))).toBeUndefined();
        expect(getWindowContainerEl(null)).toBeUndefined();
    });
    it('getMainWindow falls back to the own-context window, never a fake object', () => {
        const app = { workspace: {} } as unknown as App;
        expect(getMainWindow(app)).toBe(window);
        expect(getMainWindow(asApp(fw))).toBe(fw.main.win);
    });

    it('classifies sidebar, main and pop-out leaves', () => {
        const pop = fw.addPopout();
        const side = fw.addSidebarLeaf('left');
        const main = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const popLeaf = fw.addLeaf(fw.addGroup(pop), 'b.md');
        expect(isSidebarLeaf(asApp(fw), asLeaf(side))).toBe(true);
        expect(isSidebarLeaf(asApp(fw), asLeaf(side), 'left')).toBe(true);
        expect(isSidebarLeaf(asApp(fw), asLeaf(side), 'right')).toBe(false);
        const right = fw.addSidebarLeaf('right');
        expect(isSidebarLeaf(asApp(fw), asLeaf(right), 'right')).toBe(true);
        expect(isSidebarLeaf(asApp(fw), asLeaf(main), 'right')).toBe(false);
        expect(isSidebarLeaf(asApp(fw), asLeaf(main))).toBe(false);
        expect(isMainLeaf(asApp(fw), asLeaf(main))).toBe(true);
        expect(isMainLeaf(asApp(fw), asLeaf(popLeaf))).toBe(false);
    });

    it('a leaf with no root is not a sidebar leaf (undefined === undefined trap)', () => {
        const app = { workspace: {} } as unknown as App;
        const leaf = { getRoot: () => undefined } as unknown as WorkspaceLeaf;
        expect(isSidebarLeaf(app, leaf)).toBe(false);
        expect(isInCollapsedSidebar(app, leaf)).toBe(false);
    });

    it('isInCollapsedSidebar is true only for leaves of a collapsed sidebar', () => {
        const left = fw.addSidebarLeaf('left');
        const right = fw.addSidebarLeaf('right');
        const main = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        fw.workspace.rightSplit.collapsed = true;
        expect(isInCollapsedSidebar(asApp(fw), asLeaf(right))).toBe(true);
        expect(isInCollapsedSidebar(asApp(fw), asLeaf(left))).toBe(false);
        expect(isInCollapsedSidebar(asApp(fw), asLeaf(main))).toBe(false);
        fw.workspace.rightSplit.collapsed = false;
        expect(isInCollapsedSidebar(asApp(fw), asLeaf(right))).toBe(false);
        const throwing = { getRoot: () => { throw new Error('closing'); } } as unknown as WorkspaceLeaf;
        expect(isInCollapsedSidebar(asApp(fw), throwing)).toBe(false);
    });

    it('reads and sets sidebar collapse state', () => {
        const dock = fw.workspace.rightSplit as { collapsed: boolean; collapse?: () => void; expand?: () => void };
        dock.collapse = () => { dock.collapsed = true; };
        dock.expand = () => { dock.collapsed = false; };
        expect(isSidebarCollapsed(asApp(fw), 'right')).toBe(false);
        expect(setSidebarCollapsed(asApp(fw), 'right', true)).toBe(true);
        expect(isSidebarCollapsed(asApp(fw), 'right')).toBe(true);
        expect(setSidebarCollapsed(asApp(fw), 'right', false)).toBe(true);
        expect(dock.collapsed).toBe(false);
        const bare = { workspace: {} } as unknown as App;
        expect(isSidebarCollapsed(bare, 'left')).toBeUndefined();
        expect(setSidebarCollapsed(bare, 'left', true)).toBe(false);
    });

    it('isLeafAttached checks parent membership', () => {
        const g = fw.addGroup(fw.main);
        const a = fw.addLeaf(g, 'a.md');
        expect(isLeafAttached(asLeaf(a))).toBe(true);
        g.children = [];
        expect(isLeafAttached(asLeaf(a))).toBe(false);
    });

    it('finds the file of a deferred leaf through view state', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'notes/a.md');
        (a as unknown as { view: unknown }).view = {};
        expect(getLeafFileKey(asLeaf(a))).toBe('notes/a.md');
    });
});

describe('actions', () => {
    let fw: FakeWorkspace;
    beforeEach(() => {
        fw = createFakeWorkspace();
    });

    it('focusLeafAndWindow activates the leaf and focuses a different window, then raises', () => {
        const pop = fw.addPopout();
        const b = fw.addLeaf(fw.addGroup(pop), 'b.md');
        const focus = vi.fn();
        (pop.win as unknown as { focus: () => void }).focus = focus;
        const raise = vi.fn();
        focusLeafAndWindow(asApp(fw), asLeaf(b), { raiseWindow: raise });
        expect(fw.workspace.activeLeaf).toBe(b);
        expect(focus).toHaveBeenCalledOnce();
        expect(raise).toHaveBeenCalledWith(pop.win, b);
    });

    it('focusLeafAndWindow does not call target.focus on active window, but raises, and survives failures', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const mainFocus = vi.fn();
        (fw.main.win as unknown as { focus: () => void }).focus = mainFocus;
        const raise = vi.fn();
        focusLeafAndWindow(asApp(fw), asLeaf(a), { raiseWindow: raise });
        expect(mainFocus).not.toHaveBeenCalled();
        expect(raise).toHaveBeenCalledWith(fw.main.win, a);
        const pop = fw.addPopout();
        const b = fw.addLeaf(fw.addGroup(pop), 'b.md');
        (pop.win as unknown as { focus: () => void }).focus = () => {
            throw new Error('destroyed');
        };
        expect(() =>
            focusLeafAndWindow(asApp(fw), asLeaf(b), {
                raiseWindow: () => {
                    throw new Error('os');
                },
            }),
        ).not.toThrow();
    });

    it('focusLeafAndWindow ignores a detached leaf', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        a.detached = true;
        focusLeafAndWindow(asApp(fw), asLeaf(a));
        expect(fw.workspace.activeLeaf).toBeNull();
    });

    it('getActiveLeafInFocusedWindow prefers the active leaf in the focused window', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        fw.setActive(a);
        expect(getActiveLeafInFocusedWindow(asApp(fw))).toBe(a);
    });

    it('can resolve a PDF event window while the main window global is still active', () => {
        const main = fw.addLeaf(fw.addGroup(fw.main), 'main.md');
        const pop = fw.addPopout();
        const pdf = fw.addLeaf(fw.addGroup(pop), 'sample.pdf');
        fw.setActive(main);
        expect(getActiveLeafInFocusedWindow(asApp(fw), { window: pop.win })).toBe(pdf);
        expect(getActiveLeafInFocusedWindow(asApp(fw))).toBe(main);
    });

    it('getActiveLeafInFocusedWindow ignores sidebar focus and picks a leaf in the focused window', () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        fw.setActive(fw.addSidebarLeaf('left'));
        expect(getActiveLeafInFocusedWindow(asApp(fw))).toBe(a);
    });

    it('can opt into the active sidebar without changing the editor-navigation default', () => {
        const editor = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const sidebar = fw.addSidebarLeaf('right');
        fw.setActive(sidebar);
        expect(getActiveLeafInFocusedWindow(asApp(fw), { includeSidebars: true })).toBe(sidebar);
        expect(getActiveLeafInFocusedWindow(asApp(fw))).toBe(editor);
    });

    it('finds sidebar DOM focus when Obsidian still reports an editor as globally active', () => {
        const editor = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const sidebar = fw.addSidebarLeaf('right');
        const content = document.createElement('div');
        const input = content.appendChild(document.createElement('input'));
        document.body.appendChild(content);
        sidebar.view.containerEl = content;
        fw.setActive(editor);
        input.focus();
        expect(getActiveLeafInFocusedWindow(asApp(fw), { includeSidebars: true })).toBe(sidebar);
        expect(getActiveLeafInFocusedWindow(asApp(fw))).toBe(editor);
        content.remove();
    });

    it('reveals and activates a sidebar before focusing its own control on the next frame', async () => {
        const sidebar = fw.addSidebarLeaf('right');
        const order: string[] = [];
        vi.spyOn(fw.workspace, 'revealLeaf').mockImplementation(async () => { order.push('reveal'); });
        vi.spyOn(fw.main.win, 'requestAnimationFrame').mockImplementation((callback) => {
            order.push('frame');
            callback(0);
            return 1;
        });
        const focused = await revealAndFocusLeaf(asApp(fw), asLeaf(sidebar), {
            onFocus: (leaf) => {
                expect(fw.workspace.activeLeaf).toBe(leaf);
                order.push('control');
            },
        });
        expect(focused).toBe(true);
        expect(order).toEqual(['reveal', 'frame', 'control']);
        vi.restoreAllMocks();
    });

    it('does not steal focus if the user switches leaves before the scheduled control focus', async () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const b = fw.addLeaf(fw.addGroup(fw.main), 'b.md');
        const control = vi.fn();
        vi.spyOn(fw.main.win, 'requestAnimationFrame').mockImplementation((callback) => {
            fw.setActive(b);
            callback(0);
            return 1;
        });
        expect(await revealAndFocusLeaf(asApp(fw), asLeaf(a), { onFocus: control })).toBe(false);
        expect(control).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    it('focuses sidebar controls even when native activation retains the editor activeLeaf', async () => {
        const editor = fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        const sidebar = fw.addSidebarLeaf('right');
        fw.setActive(editor);
        vi.spyOn(fw.workspace, 'setActiveLeaf').mockImplementation(() => {});
        vi.spyOn(fw.main.win, 'requestAnimationFrame').mockImplementation((callback) => { callback(0); return 1; });
        const control = vi.fn();
        expect(await revealAndFocusLeaf(asApp(fw), asLeaf(sidebar), { onFocus: control })).toBe(true);
        expect(control).toHaveBeenCalledWith(sidebar);
        vi.restoreAllMocks();
    });

    it('uses the pop-out frame and skips a control if that window closes before the frame', async () => {
        const pop = fw.addPopout();
        const leaf = fw.addLeaf(fw.addGroup(pop), 'a.md');
        const control = vi.fn();
        Object.assign(pop.win, { requestAnimationFrame: (callback: FrameRequestCallback) => {
            fw.closeWindow(pop);
            callback(0);
            return 1;
        } });
        const mainFrame = vi.spyOn(fw.main.win, 'requestAnimationFrame');
        expect(await revealAndFocusLeaf(asApp(fw), asLeaf(leaf), { onFocus: control })).toBe(false);
        expect(mainFrame).not.toHaveBeenCalled();
        expect(control).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    it('does not focus an older request after a later sidebar activation', async () => {
        const a = fw.addSidebarLeaf('left');
        const b = fw.addSidebarLeaf('right');
        const callbacks: FrameRequestCallback[] = [];
        vi.spyOn(fw.main.win, 'requestAnimationFrame').mockImplementation((callback) => {
            callbacks.push(callback);
            return callbacks.length;
        });
        const first = vi.fn();
        const second = vi.fn();
        const oldRequest = revealAndFocusLeaf(asApp(fw), asLeaf(a), { onFocus: first });
        await vi.waitFor(() => expect(callbacks).toHaveLength(1));
        const newRequest = revealAndFocusLeaf(asApp(fw), asLeaf(b), { onFocus: second });
        await vi.waitFor(() => expect(callbacks).toHaveLength(2));
        callbacks[0](0);
        callbacks[1](0);
        expect(await oldRequest).toBe(false);
        expect(await newRequest).toBe(true);
        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledWith(b);
        vi.restoreAllMocks();
    });

    it('closePopoutWindowIfEmpty closes an empty pop-out', () => {
        const pop = fw.addPopout();
        expect(closePopoutWindowIfEmpty(asApp(fw), pop.win)).toBe(true);
        expect(pop.win.closed).toBe(true);
    });

    it('closePopoutWindowIfEmpty never closes the main window, a window with leaves, or a closed window', () => {
        const pop = fw.addPopout();
        fw.addLeaf(fw.addGroup(pop), 'b.md');
        expect(closePopoutWindowIfEmpty(asApp(fw), fw.main.win)).toBe(false);
        expect(closePopoutWindowIfEmpty(asApp(fw), pop.win)).toBe(false);
        expect(pop.win.closed).toBe(false);
        const gone = fw.addPopout();
        fw.closeWindow(gone);
        expect(closePopoutWindowIfEmpty(asApp(fw), gone.win)).toBe(false);
        expect(closePopoutWindowIfEmpty(asApp(fw), undefined)).toBe(false);
    });

    it('closePopoutWindowIfEmpty skips a window that still shows a modal', () => {
        const pop = fw.addPopout();
        const modal = document.createElement('div');
        modal.className = 'modal-container';
        document.body.appendChild(modal);
        try {
            expect(closePopoutWindowIfEmpty(asApp(fw), pop.win)).toBe(false);
            expect(pop.win.closed).toBe(false);
        } finally {
            modal.remove();
        }
    });

    it('neighborInTabStrip walks the strip and wraps', () => {
        const g = fw.addGroup(fw.main);
        const [a, b, c] = ['a', 'b', 'c'].map((n) => fw.addLeaf(g, `${n}.md`));
        const items = [a, b, c];
        const get = (l: unknown) => l as WorkspaceLeaf;
        expect(neighborInTabStrip(items, get, b, 1)).toBe(c);
        expect(neighborInTabStrip(items, get, b, -1)).toBe(a);
        expect(neighborInTabStrip(items, get, c, 1)).toBe(a);
        expect(neighborInTabStrip([a, c], get, a, 1)).toBe(c);
    });

    describe('revealInFileExplorer', () => {
        it('reveals via internalPlugins when leaf.view.revealInFolder is missing', () => {
            const leaf = fw.addLeaf(fw.addGroup(fw.main), 'test.md');
            (leaf as any).view = { getViewType: () => 'file-explorer' }; // no revealInFolder on view
            const internalReveal = vi.fn();
            (fw.app as any).internalPlugins = {
                getPluginById: (id: string) => (id === 'file-explorer' ? { instance: { revealInFolder: internalReveal } } : null),
            };
            (fw.workspace as any).getLeavesOfType = vi.fn((type: string) => (type === 'file-explorer' ? [leaf] : []));

            const targetFile = { path: 'folder/note.md', name: 'note.md' } as any;
            const res = revealInFileExplorer(asApp(fw), targetFile);

            expect(res).toBe(true);
            expect(internalReveal).toHaveBeenCalledWith(targetFile);
        });

        it('falls back to leaf.view.revealInFolder when internalPlugins is unavailable', () => {
            const leaf = fw.addLeaf(fw.addGroup(fw.main), 'test.md');
            const viewReveal = vi.fn();
            (leaf as any).view = { getViewType: () => 'file-explorer', revealInFolder: viewReveal };
            delete (fw.app as any).internalPlugins;
            (fw.workspace as any).getLeavesOfType = vi.fn((type: string) => (type === 'file-explorer' ? [leaf] : []));

            const targetFile = { path: 'folder/note.md', name: 'note.md' } as any;
            const res = revealInFileExplorer(asApp(fw), targetFile);

            expect(res).toBe(true);
            expect(viewReveal).toHaveBeenCalledWith(targetFile);
        });

        it('focuses the file-explorer leaf and window upon revealing', () => {
            const pop = fw.addPopout();
            const leaf = fw.addLeaf(fw.addGroup(pop), 'test.md');
            const internalReveal = vi.fn();
            (fw.app as any).internalPlugins = {
                getPluginById: (id: string) => (id === 'file-explorer' ? { instance: { revealInFolder: internalReveal } } : null),
            };
            (fw.workspace as any).getLeavesOfType = vi.fn((type: string) => (type === 'file-explorer' ? [leaf] : []));

            const targetFile = { path: 'note.md' } as any;
            const raiseWindow = vi.fn();
            revealInFileExplorer(asApp(fw), targetFile, { raiseWindow });

            expect(internalReveal).toHaveBeenCalledWith(targetFile);
            expect(fw.workspace.activeLeaf).toBe(leaf);
            expect(raiseWindow).toHaveBeenCalledWith(pop.win, leaf);
        });

        it('returns false when no reveal mechanism is found or target is invalid', () => {
            delete (fw.app as any).internalPlugins;
            (fw.workspace as any).getLeavesOfType = vi.fn(() => []);
            expect(revealInFileExplorer(asApp(fw), { path: 'note.md' } as any)).toBe(false);
            expect(revealInFileExplorer(asApp(fw), null as any)).toBe(false);
        });
    });
});

describe('windows', () => {
    it('ownerWindow reads the window from the element', () => {
        expect(ownerWindow(document.createElement('div'))).toBe(window);
        expect(ownerWindow(null)).toBeNull();
        expect(ownerWindow(undefined)).toBeNull();
    });

    it('setTimeoutIn cancels on the same window', () => {
        vi.useFakeTimers();
        try {
            const fn = vi.fn();
            const cancel = setTimeoutIn(window, fn, 10);
            cancel();
            vi.advanceTimersByTime(20);
            expect(fn).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });

    it('forEachWindow runs once per window, covers late pop-outs, cleans up on close and unload', () => {
        const fw = createFakeWorkspace();
        const pre = fw.addPopout();
        fw.addLeaf(fw.addGroup(pre), 'p.md');
        const plugin = new MockPlugin(fw.app);
        const cleanups = new Map<Window, ReturnType<typeof vi.fn>>();
        const seen: Window[] = [];
        forEachWindow(plugin as unknown as Plugin, (win) => {
            seen.push(win);
            const c = vi.fn();
            cleanups.set(win, c);
            return c;
        });
        expect(seen).toEqual([fw.main.win, pre.win]);

        const late = fw.addPopout();
        fw.workspace.emit('window-open', {}, late.win);
        fw.workspace.emit('window-open', {}, late.win);
        expect(seen.filter((w) => w === late.win)).toHaveLength(1);

        fw.workspace.emit('window-close', {}, late.win);
        expect(cleanups.get(late.win)).toHaveBeenCalledOnce();
    });

    it('forEachWindow cleans up every window exactly once when the plugin unloads', () => {
        const fw = createFakeWorkspace();
        const pre = fw.addPopout();
        fw.addLeaf(fw.addGroup(pre), 'p.md');
        const plugin = new MockPlugin(fw.app);
        const cleanups = new Map<Window, ReturnType<typeof vi.fn>>();
        forEachWindow(plugin as unknown as Plugin, (win) => {
            const c = vi.fn();
            cleanups.set(win, c);
            return c;
        });
        const closed = fw.addPopout();
        fw.workspace.emit('window-open', {}, closed.win);
        fw.workspace.emit('window-close', {}, closed.win);

        plugin.unload();

        expect([...cleanups.keys()]).toEqual([fw.main.win, pre.win, closed.win]);
        for (const c of cleanups.values()) expect(c).toHaveBeenCalledOnce();
    });
});

describe('tab opening', () => {
    let fw: FakeWorkspace;
    beforeEach(() => {
        fw = createFakeWorkspace();
    });

    it('findLeafForFile locates matching leaves across main and popout windows', () => {
        const pop = fw.addPopout();
        const a = fw.addLeaf(fw.addGroup(fw.main), 'notes/a.md');
        const b = fw.addLeaf(fw.addGroup(pop), 'notes/b.md');
        const mockFileA = { path: 'notes/a.md' } as TFile;

        expect(findLeafForFile(asApp(fw), mockFileA)).toBe(a);
        expect(findLeafForFile(asApp(fw), 'notes/b.md')).toBe(b);
        expect(findLeafForFile(asApp(fw), 'notes/missing.md')).toBeNull();
        expect(findLeafForFile(asApp(fw), null)).toBeNull();
    });

    it('openFileInLeaf reuses existing leaf and focuses it', async () => {
        const a = fw.addLeaf(fw.addGroup(fw.main), 'notes/a.md');
        const mockFile = { path: 'notes/a.md' } as TFile;
        const raise = vi.fn();

        const result = await openFileInLeaf(asApp(fw), mockFile, { raiseWindow: raise });
        expect(result).toBe(a);
        expect(fw.workspace.activeLeaf).toBe(a);
        expect(raise).toHaveBeenCalledWith(fw.main.win, a);
    });

    it('openFileInLeaf prefers the requested window when a file has duplicate tabs', async () => {
        const pop = fw.addPopout();
        const main = fw.addLeaf(fw.addGroup(fw.main), 'notes/a.md');
        const popup = fw.addLeaf(fw.addGroup(pop), 'notes/a.md');
        const file = { path: 'notes/a.md' } as TFile;

        expect(await openFileInLeaf(asApp(fw), file, { preferredWindow: pop.win })).toBe(popup);
        expect(fw.workspace.activeLeaf).toBe(popup);
        expect(await openFileInLeaf(asApp(fw), file, { preferredWindow: fw.main.win })).toBe(main);
        expect(fw.workspace.activeLeaf).toBe(main);
    });

    it('openFileInLeaf still reuses a file in another window when no local tab exists', async () => {
        const pop = fw.addPopout();
        const main = fw.addLeaf(fw.addGroup(fw.main), 'notes/a.md');
        fw.addLeaf(fw.addGroup(pop), 'notes/other.md');

        expect(await openFileInLeaf(asApp(fw), { path: 'notes/a.md' } as TFile, { preferredWindow: pop.win })).toBe(main);
    });

    it('openFileInLeaf respects preferredLeaf if attached', async () => {
        const pop = fw.addPopout();
        fw.addLeaf(fw.addGroup(fw.main), 'notes/a.md');
        const p = fw.addLeaf(fw.addGroup(pop), 'notes/other.md');
        const mockFile = { path: 'notes/a.md' } as TFile;

        const result = await openFileInLeaf(asApp(fw), mockFile, { preferredLeaf: asLeaf(p) });
        expect(result).toBe(p);
        expect(p.filePath).toBe('notes/a.md');
        expect(fw.workspace.activeLeaf).toBe(p);
    });

    it('can prefer an already-open destination over the source leaf', async () => {
        const group = fw.addGroup(fw.main);
        const target = fw.addLeaf(group, 'snapshot.html');
        const source = fw.addLeaf(group, 'source.md');
        await openPreviewFile(asApp(fw), { path: 'snapshot.html' } as TFile, {
            sourceLeaf: asLeaf(source),
            newLeaf: false,
        });
        expect(fw.workspace.activeLeaf).toBe(target);
        expect(source.filePath).toBe('source.md');
    });

    it('opens a new preview tab when explicitly requested, even if the destination is open', async () => {
        const group = fw.addGroup(fw.main);
        const existing = fw.addLeaf(group, 'snapshot.html');
        const source = fw.addLeaf(group, 'source.md');
        const opened = await openPreviewFile(asApp(fw), { path: 'snapshot.html' } as TFile, {
            sourceLeaf: asLeaf(source),
            newLeaf: true,
        });
        expect(opened).not.toBe(existing);
        expect(opened).not.toBe(source);
        expect(source.filePath).toBe('source.md');
    });

    it('uses the source leaf for a normal preview visit when the destination is not open', async () => {
        const source = fw.addLeaf(fw.addGroup(fw.main), 'source.md');
        const opened = await openPreviewFile(asApp(fw), { path: 'snapshot.html' } as TFile, {
            sourceLeaf: asLeaf(source),
            newLeaf: false,
        });
        expect(opened).toBe(source);
        expect(source.filePath).toBe('snapshot.html');
    });

    it('openFileInLeaf opens in new leaf when not already open', async () => {
        const g = fw.addGroup(fw.main);
        const existing = fw.addLeaf(g, 'notes/old.md');
        fw.setActive(existing);

        const mockFile = { path: 'notes/new.md' } as TFile;
        const result = await openFileInLeaf(asApp(fw), mockFile, {
            eState: { line: 42 },
        });

        expect(result).not.toBe(existing);
        expect(result.getDisplayText()).toBe('notes/new.md');
        expect(fw.workspace.activeLeaf).toBe(result);
        expect(result.getEphemeralState()).toEqual({ line: 42 });
    });

    it('openFileInLeaf executes onReady callback with leaf and editor', async () => {
        const mockFile = { path: 'notes/c.md' } as TFile;
        let readyLeaf: WorkspaceLeaf | null = null;

        await openFileInLeaf(asApp(fw), mockFile, {
            onReady: (leaf) => {
                readyLeaf = leaf;
            },
        });

        expect(readyLeaf).not.toBeNull();
    });

    it('openFileInLeaf throws when no file is provided', async () => {
        await expect(openFileInLeaf(asApp(fw), null as unknown as TFile)).rejects.toThrow(
            'Cannot open leaf: no file was provided',
        );
    });

    it('getEditorLeafLocations returns empty array if iterateAllLeaves is missing', () => {
        const dummyApp = { workspace: {} } as unknown as App;
        expect(getEditorLeafLocations(dummyApp)).toEqual([]);
    });
});
