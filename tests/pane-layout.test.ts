import { describe, expect, it, vi } from 'vitest';
import type { App, WorkspaceLeaf } from 'obsidian';
import { FakeWorkspace } from '../src/testing';
import { capturePaneArrangement, restorePaneArrangement } from '../src/workspace/pane-layout';
import { normalizeRootSplitDirection, restorePaneWeights } from '../src/internals';
import { MockWorkspaceSplit } from '../src/testing/obsidian-mock';

function fixture() {
    const fake = new FakeWorkspace();
    const noteGroup = fake.addGroup(fake.main, { left: 0, top: 0, width: 600, height: 800 });
    const videoGroup = fake.addGroup(fake.main, { left: 600, top: 0, width: 400, height: 500 });
    const transcriptGroup = fake.addGroup(fake.main, { left: 600, top: 500, width: 400, height: 300 });
    const note = fake.addLeaf(noteGroup, 'note.md');
    const video = fake.addLeaf(videoGroup);
    const transcript = fake.addLeaf(transcriptGroup);
    const lower = {
        direction: 'horizontal', children: [videoGroup, transcriptGroup],
        containerEl: videoGroup.containerEl,
    };
    const root = { direction: 'vertical', children: [noteGroup, lower], containerEl: noteGroup.containerEl };
    Object.assign(noteGroup, { parent: root });
    Object.assign(videoGroup, { parent: lower });
    Object.assign(transcriptGroup, { parent: lower });
    Object.assign(lower, { parent: root });
    return { fake, note, video, transcript };
}

describe('targeted pane geometry', () => {
    it('captures nested orientation and exact relative sizes, excluding unrelated tabs', () => {
        const h = fixture();
        const snapshot = capturePaneArrangement(h.fake.app as unknown as App, {
            note: h.note as unknown as WorkspaceLeaf,
            video: h.video as unknown as WorkspaceLeaf,
            transcript: h.transcript as unknown as WorkspaceLeaf,
        });
        expect(snapshot?.windows[0].tree).toEqual({
            direction: 'vertical',
            branches: [
                { weight: 600, tree: { key: 'note' } },
                { weight: 400, tree: {
                    direction: 'horizontal',
                    branches: [
                        { weight: 500, tree: { key: 'video' } },
                        { weight: 300, tree: { key: 'transcript' } },
                    ],
                } },
            ],
        });
        expect(JSON.stringify(snapshot)).not.toContain('note.md');
    });

    it('recreates nested splits and restores native dimensions without whole-workspace APIs', async () => {
        const fake = new FakeWorkspace();
        const group = fake.addGroup(fake.main);
        const note = fake.addLeaf(group, 'note.md') as unknown as WorkspaceLeaf;
        const splits: string[] = [];
        const setters: Array<ReturnType<typeof vi.fn>> = [];
        const createLeafBySplit = vi.fn((anchor: WorkspaceLeaf, direction: string) => {
            splits.push(direction);
            const newGroup = fake.addGroup(fake.main);
            const setter = vi.fn();
            const anchorGroup = anchor.parent;
            Object.assign(anchorGroup, { setDimension: setter });
            setters.push(setter);
            Object.assign(newGroup, { setDimension: vi.fn() });
            const parent = { direction, children: [anchorGroup, newGroup] };
            Object.assign(anchorGroup, { parent });
            Object.assign(newGroup, { parent });
            return fake.addLeaf(newGroup) as unknown as WorkspaceLeaf;
        });
        Object.assign(fake.workspace, { createLeafBySplit });
        const leaves = await restorePaneArrangement(fake.app as unknown as App, {
            windows: [{ main: true, tree: {
                direction: 'vertical', branches: [
                    { weight: 60, tree: { key: 'note' } },
                    { weight: 40, tree: { direction: 'horizontal', branches: [
                        { weight: 5, tree: { key: 'video' } },
                        { weight: 3, tree: { key: 'transcript' } },
                    ] } },
                ],
            } }],
            sidebars: [],
        }, 'note', note);
        expect(Object.keys(leaves).sort()).toEqual(['note', 'transcript', 'video']);
        expect(splits).toEqual(['vertical', 'horizontal']);
        expect(setters[0]).toHaveBeenCalledWith(60);
        expect(setters[1]).toHaveBeenCalledWith(62.5);
    });

    it('captures separate pop-out bounds and reopens at those bounds', async () => {
        const fake = new FakeWorkspace();
        const group = fake.addGroup(fake.main);
        const note = fake.addLeaf(group, 'note.md') as unknown as WorkspaceLeaf;
        const popout = fake.addPopout();
        Object.assign(popout.win, { screenX: -1200, screenY: 80, outerWidth: 1000, outerHeight: 700 });
        const video = fake.addLeaf(fake.addGroup(popout)) as unknown as WorkspaceLeaf;
        const snapshot = capturePaneArrangement(fake.app as unknown as App, { note, video })!;
        const open = vi.fn(() => video);
        Object.assign(fake.workspace, { openPopoutLeaf: open });
        await restorePaneArrangement(fake.app as unknown as App, snapshot, 'note', note);
        expect(open).toHaveBeenCalledWith({ x: -1200, y: 80, size: { width: 1000, height: 700 } });
    });

    it('rejects malformed geometry before creating panes', async () => {
        const fake = new FakeWorkspace();
        const note = fake.addLeaf(fake.addGroup(fake.main)) as unknown as WorkspaceLeaf;
        const split = vi.fn();
        Object.assign(fake.workspace, { createLeafBySplit: split });
        await expect(restorePaneArrangement(fake.app as unknown as App, {
            windows: [{ main: true, tree: { direction: 'vertical', branches: [
                { weight: -1, tree: { key: 'note' } }, { weight: 1, tree: { key: 'video' } },
            ] } }], sidebars: [],
        }, 'note', note)).rejects.toThrow('Invalid pane arrangement');
        expect(split).not.toHaveBeenCalled();
    });

    it('preserves unrelated sibling space while restoring the selected pane proportions', () => {
        const fake = new FakeWorkspace();
        const groups = [200, 400, 400].map((width, index) => fake.addGroup(fake.main, {
            left: index * 400, top: 0, width, height: 800,
        }));
        const setters = groups.map(group => {
            const set = vi.fn();
            Object.assign(group, { setDimension: set });
            return set;
        });
        const parent = { direction: 'vertical', children: groups };
        groups.forEach(group => Object.assign(group, { parent }));
        const leaves = groups.map(group => fake.addLeaf(group) as unknown as WorkspaceLeaf);
        restorePaneWeights(leaves.slice(1), [3, 1]);
        expect(setters[0]).toHaveBeenCalledWith(20);
        expect(setters[1]).toHaveBeenCalledWith(60);
        expect(setters[2]).toHaveBeenCalledWith(20);
    });

    it('restores sidebar width and removes only newly created panes on initialization failure', async () => {
        const fake = new FakeWorkspace();
        const note = fake.addLeaf(fake.addGroup(fake.main), 'note.md') as unknown as WorkspaceLeaf;
        const transcript = fake.addSidebarLeaf('right') as unknown as WorkspaceLeaf;
        const detach = vi.spyOn(transcript, 'detach');
        const setSize = vi.fn();
        Object.assign(fake.workspace.rightSplit, { setSize });
        Object.assign(fake.workspace, { getRightLeaf: () => transcript });
        const snapshot = { windows: [{ main: true, tree: { key: 'note' } }],
            sidebars: [{ key: 'transcript', side: 'right' as const, width: 380 }] };
        await restorePaneArrangement(fake.app as unknown as App, snapshot, 'note', note);
        expect(setSize).toHaveBeenCalledWith(380);
        await expect(restorePaneArrangement(fake.app as unknown as App, snapshot, 'note', note,
            async () => { throw new Error('View failed'); })).rejects.toThrow('View failed');
        expect(detach).toHaveBeenCalledOnce();
        expect(note.getViewState().state?.file).toBe('note.md');
    });
});

describe('normalizeRootSplitDirection', () => {
    // Workspace.setLayout forces the restored root split back to vertical.
    it('moves a horizontal root\'s children into a horizontal split under a vertical root', () => {
        const root = new MockWorkspaceSplit({}, 'horizontal');
        const top = new MockWorkspaceSplit({}, 'vertical');
        const bottom = { parent: null as unknown };
        root.insertChild(0, top);
        root.insertChild(1, bottom);
        const app = { workspace: { rootSplit: root } } as unknown as App;

        expect(normalizeRootSplitDirection(app)).toBe(true);

        expect(root.direction).toBe('vertical');
        expect(root.containerEl.classList.contains('mod-vertical')).toBe(true);
        expect(root.children).toHaveLength(1);
        const wrapper = root.children[0] as MockWorkspaceSplit;
        expect(wrapper).toBeInstanceOf(MockWorkspaceSplit);
        expect(wrapper.direction).toBe('horizontal');
        expect(wrapper.parent).toBe(root);
        expect(wrapper.children).toEqual([top, bottom]);
        expect(top.parent).toBe(wrapper);
        expect(bottom.parent).toBe(wrapper);
    });

    it('leaves a vertical root untouched', () => {
        const root = new MockWorkspaceSplit({}, 'vertical');
        const child = { parent: null as unknown };
        root.insertChild(0, child);
        expect(normalizeRootSplitDirection({ workspace: { rootSplit: root } } as unknown as App)).toBe(false);
        expect(root.children).toEqual([child]);
    });
});
