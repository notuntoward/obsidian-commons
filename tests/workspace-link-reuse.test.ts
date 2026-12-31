import { describe, expect, it, vi } from 'vitest';
import type { App, TFile } from 'obsidian';
import { createFakeWorkspace } from '../src/testing';
import { registerOpenLinkReuse } from '../src/workspace';

vi.mock('obsidian', async (importOriginal) => ({
    ...await importOriginal<typeof import('obsidian')>(),
    parseLinktext: (linktext: string) => {
        const index = linktext.indexOf('#');
        return index < 0
            ? { path: linktext, subpath: '' }
            : { path: linktext.slice(0, index), subpath: linktext.slice(index) };
    },
}));

describe('ordinary link reuse', () => {
    it('reuses matching files, delegates explicit new tabs and restores the original after all owners unload', async () => {
        const fw = createFakeWorkspace();
        const group = fw.addGroup(fw.main);
        const pdf = fw.addLeaf(group, 'file.pdf');
        const note = fw.addLeaf(group, 'source.md');
        fw.setActive(note);
        const file = { path: 'file.pdf', extension: 'pdf' } as TFile;
        const unopened = { path: 'unopened.pdf', extension: 'pdf' } as TFile;
        const original = vi.fn(async () => undefined);
        Reflect.set(fw.workspace, 'openLinkText', original);
        Reflect.set(fw.app.metadataCache, 'getFirstLinkpathDest', (path: string) =>
            path === file.path ? file : path === unopened.path ? unopened : null);
        const app = fw.app as unknown as App;
        const first = registerOpenLinkReuse(app, (candidate) => candidate.extension === 'pdf');
        const second = registerOpenLinkReuse(app, (candidate) => candidate.extension === 'html');
        const wrapper = app.workspace.openLinkText;

        await app.workspace.openLinkText('file.pdf#page=2', 'source.md', false);
        expect(fw.workspace.activeLeaf).toBe(pdf);
        expect(pdf.getEphemeralState()).toEqual({ subpath: '#page=2' });
        expect(note.filePath).toBe('source.md');
        expect(original).not.toHaveBeenCalled();

        await app.workspace.openLinkText('file.pdf#page=2', 'source.md', true);
        await app.workspace.openLinkText('missing.pdf', 'source.md', false);
        await app.workspace.openLinkText('unopened.pdf', 'source.md', false);
        await app.workspace.openLinkText('file.pdf', 'source.md', false, { active: false });
        await app.workspace.openLinkText('file.pdf', 'source.md', false, { active: true });
        expect(fw.workspace.activeLeaf).toBe(pdf);
        expect(original).toHaveBeenCalledTimes(3);
        first();
        expect(app.workspace.openLinkText).toBe(wrapper);
        second();
        expect(app.workspace.openLinkText).toBe(original);
        second();
    });

    it('does not replace a later wrapper when its final owner unloads', () => {
        const fw = createFakeWorkspace();
        const original = vi.fn(async () => undefined);
        Reflect.set(fw.workspace, 'openLinkText', original);
        const app = fw.app as unknown as App;
        const dispose = registerOpenLinkReuse(app, () => true);
        const later = vi.fn(async () => undefined);
        app.workspace.openLinkText = later;
        dispose();
        expect(app.workspace.openLinkText).toBe(later);
    });
});
