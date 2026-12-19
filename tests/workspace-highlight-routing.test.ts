import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App, TFile } from 'obsidian';
import { createFakeWorkspace } from '../src/testing';
import { registerHighlightLinkRouting, registerOpenLinkReuse } from '../src/workspace';

vi.mock('obsidian', async (importOriginal) => ({
    ...await importOriginal<typeof import('obsidian')>(),
    parseLinktext: (linktext: string) => {
        const index = linktext.indexOf('#');
        return index < 0 ? { path: linktext, subpath: '' } :
            { path: linktext.slice(0, index), subpath: linktext.slice(index) };
    },
}));

afterEach(() => vi.unstubAllGlobals());

function setup(popout = false) {
    const fw = createFakeWorkspace();
    const win = popout ? fw.addPopout() : fw.main;
    vi.stubGlobal('activeWindow', win.win);
    const note = fw.addLeaf(fw.addGroup(win), 'source.md');
    fw.setActive(note);
    const files = ['first.pdf', 'second.html', 'third.pdf'].map((path) =>
        ({ path, extension: path.split('.').pop() }) as TFile);
    Reflect.set(fw.app.metadataCache, 'getFirstLinkpathDest', (path: string) => files.find((file) => file.path === path));
    const split = vi.spyOn(fw.workspace, 'createLeafBySplit').mockImplementation(() =>
        fw.addLeaf(fw.addGroup(win)));
    const sibling = vi.spyOn(fw.workspace, 'createLeafInParent').mockImplementation((parent) => fw.addLeaf(parent));
    const original = vi.fn(async () => undefined);
    Reflect.set(fw.workspace, 'openLinkText', original);
    const app = fw.app as unknown as App;
    let enabled = true;
    let deferPdf = false;
    const dispose = registerHighlightLinkRouting(app, {
        enabled: () => enabled,
        matches: (file, subpath) => (file.extension === 'pdf' && subpath.includes('selection=')) ||
            (file.extension === 'html' && subpath.startsWith('#hl=')),
        defer: (file) => deferPdf && file.extension === 'pdf',
    });
    const open = async (target: string, newLeaf?: boolean | 'tab') => {
        fw.setActive(note);
        await app.workspace.openLinkText(target, 'source.md', newLeaf);
        return fw.workspace.activeLeaf;
    };
    return { fw, win, note, app, original, split, sibling, dispose, open,
        setEnabled: (value: boolean) => { enabled = value; },
        setDeferPdf: (value: boolean) => { deferPdf = value; } };
}

describe('highlight link routing', () => {
    it.each([false, true])('splits left and reuses the target file in its own group (popout=%s)', async (popout) => {
        const s = setup(popout);
        const first = await s.open('first.pdf#page=1&selection=1,0,2,3');
        expect(s.split).toHaveBeenCalledWith(s.note, 'vertical', true);
        expect(first).not.toBe(s.note);
        expect(s.note.filePath).toBe('source.md');
        expect(first?.getEphemeralState()).toEqual({ subpath: '#page=1&selection=1,0,2,3' });
        const second = await s.open('second.html#hl=31');
        expect(second?.parent).toBe(first?.parent);
        expect(second).not.toBe(first);
        expect(s.sibling).toHaveBeenCalledTimes(1);
        expect(await s.open('first.pdf#page=2&selection=2,0,3,1')).toBe(first);
        expect(s.split).toHaveBeenCalledTimes(1);
        expect(s.original).not.toHaveBeenCalled();
        s.dispose();
    });

    it('delegates modifiers, non-highlights, disabled routing, and PDF++ without consuming the PDF matcher', async () => {
        const s = setup();
        const stopPdfReuse = registerOpenLinkReuse(s.app, (file) => file.extension === 'pdf');
        await s.open('first.pdf#page=1&selection=1,0,2,3', 'tab');
        await s.open('second.html#other');
        s.setEnabled(false);
        await s.open('second.html#hl=31');
        s.setDeferPdf(true);
        s.fw.addLeaf(s.fw.addGroup(s.win), 'first.pdf');
        await s.open('first.pdf#page=1&selection=1,0,2,3');
        expect(s.original).toHaveBeenCalledTimes(4);
        expect(s.split).not.toHaveBeenCalled();
        stopPdfReuse();
        s.dispose();
    });

    it('routes PDF highlights with PDF++ enabled but delegates when the setting is disabled', async () => {
        const s = setup();
        s.setDeferPdf(true);
        const leaf = await s.open('first.pdf#page=1&selection=1,0,2,3');
        expect(s.split).toHaveBeenCalledWith(s.note, 'vertical', true);
        expect(leaf?.filePath).toBe('first.pdf');
        expect(s.original).not.toHaveBeenCalled();
        s.setEnabled(false);
        await s.open('first.pdf#page=2&selection=2,0,3,1');
        expect(s.original).toHaveBeenCalledOnce();
        s.dispose();
    });

    it('keeps the group when its original tab is closed', async () => {
        const s = setup();
        const first = await s.open('first.pdf#page=1&selection=1,0,2,3');
        const second = await s.open('second.html#hl=31');
        first?.detach();
        const third = await s.open('third.pdf#page=1&selection=1,0,2,3');
        expect(third?.parent).toBe(second?.parent);
        expect(s.split).toHaveBeenCalledTimes(1);
        s.dispose();
    });

    it('reuses an in-flight tab for rapid links to the same file', async () => {
        const s = setup();
        let release!: () => void;
        const wait = new Promise<void>((resolve) => { release = resolve; });
        const originalSplit = s.split.getMockImplementation()!;
        s.split.mockImplementation((...args) => {
            const leaf = originalSplit(...args);
            const open = leaf.openFile.bind(leaf);
            vi.spyOn(leaf, 'openFile').mockImplementation(async (...openArgs) => {
                await wait;
                await open(...openArgs);
            });
            return leaf;
        });
        const first = s.open('first.pdf#page=1&selection=1,0,2,3');
        const second = s.open('first.pdf#page=2&selection=1,0,2,3');
        release();
        const [firstLeaf, secondLeaf] = await Promise.all([first, second]);
        expect(firstLeaf).toBe(secondLeaf);
        expect(s.split).toHaveBeenCalledTimes(1);
        expect(s.sibling).not.toHaveBeenCalled();
        s.dispose();
    });

    it.each([false, true])('delegates to the current prototype when PDF++ loads later=%s', async (later) => {
        const fw = createFakeWorkspace();
        vi.stubGlobal('activeWindow', fw.main.win);
        const note = fw.addLeaf(fw.addGroup(fw.main), 'source.md');
        fw.setActive(note);
        fw.addLeaf(fw.addGroup(fw.main), 'first.pdf');
        const split = vi.spyOn(fw.workspace, 'createLeafBySplit').mockImplementation(() =>
            fw.addLeaf(fw.addGroup(fw.main)));
        const file = { path: 'first.pdf', extension: 'pdf' } as TFile;
        Reflect.set(fw.app.metadataCache, 'getFirstLinkpathDest', () => file);
        const baseline = vi.fn(async () => undefined);
        const pdfPlus = vi.fn(async () => undefined);
        const prototype = Object.create(Object.getPrototypeOf(fw.workspace)) as { openLinkText: typeof baseline };
        prototype.openLinkText = later ? baseline : pdfPlus;
        Object.setPrototypeOf(fw.workspace, prototype);
        const app = fw.app as unknown as App;
        const stopPdfReuse = registerOpenLinkReuse(app, () => true);
        let enabled = false;
        const dispose = registerHighlightLinkRouting(app, {
            enabled: () => enabled,
            matches: (_file, subpath) => subpath.includes('selection='),
            defer: () => true,
        });
        if (later) prototype.openLinkText = pdfPlus;
        await app.workspace.openLinkText('first.pdf#page=1&selection=1,0,2,3', 'source.md');
        expect(pdfPlus).toHaveBeenCalledTimes(1);
        expect(baseline).not.toHaveBeenCalled();
        enabled = true;
        await app.workspace.openLinkText('first.pdf#page=1&selection=1,0,2,3', 'source.md');
        expect(split).toHaveBeenCalledWith(note, 'vertical', true);
        expect(pdfPlus).toHaveBeenCalledTimes(1);
        fw.setActive(note);
        await app.workspace.openLinkText('first.pdf#page=2', 'source.md');
        expect(pdfPlus).toHaveBeenCalledTimes(2);
        stopPdfReuse();
        dispose();
        expect(app.workspace.openLinkText).toBe(pdfPlus);
    });

    it('upgrades a shared service installed by an older consumer without losing its owners', async () => {
        const fw = createFakeWorkspace();
        const note = fw.addLeaf(fw.addGroup(fw.main), 'source.md');
        fw.setActive(note);
        const file = { path: 'first.pdf', extension: 'pdf' } as TFile;
        Reflect.set(fw.app.metadataCache, 'getFirstLinkpathDest', () => file);
        const pdfPlus = vi.fn(async () => undefined);
        const prototype = Object.create(Object.getPrototypeOf(fw.workspace)) as { openLinkText: typeof pdfPlus };
        prototype.openLinkText = pdfPlus;
        Object.setPrototypeOf(fw.workspace, prototype);
        const legacyWrapper = vi.fn(async () => undefined);
        Reflect.set(fw.workspace, 'openLinkText', legacyWrapper);
        const key = Symbol('old-consumer');
        const matchers = new Map([[key, () => true]]);
        const legacyDispose = vi.fn();
        const service = { matchers, dispose: legacyDispose };
        const serviceKey = Symbol.for('notuntoward.commons.openLinkReuse.v1');
        Reflect.set(fw.app, serviceKey, service);
        const app = fw.app as unknown as App;
        const dispose = registerHighlightLinkRouting(app, {
            enabled: () => false,
            matches: () => true,
            defer: () => true,
        });
        matchers.delete(key);
        expect(matchers.size).toBe(1);
        await app.workspace.openLinkText('first.pdf#page=1&selection=1,0,2,3', 'source.md');
        expect(pdfPlus).toHaveBeenCalledOnce();
        expect(legacyWrapper).not.toHaveBeenCalled();
        await app.workspace.openLinkText('first.pdf#page=1', 'source.md', false, { active: false });
        expect(pdfPlus).toHaveBeenCalledTimes(2);
        dispose();
        expect(legacyDispose).toHaveBeenCalledOnce();
        expect(Reflect.get(fw.app, serviceKey)).toBeUndefined();
    });
});
