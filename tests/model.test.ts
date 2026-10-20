import { describe, it, expect, beforeEach } from 'vitest';
import type { App, WorkspaceLeaf } from 'obsidian';
import { createFakeWorkspace, type FakeWorkspace } from '../src/testing';
import {
    LeafRecency,
    buildNavigationModel,
    getEditorLeafLocations,
    getGroupForLeaf,
    getGroupsInWindow,
    getOpenWindows,
    getTabsInWindow,
} from '../src/workspace';

const asApp = (fw: FakeWorkspace) => fw.app as unknown as App;
const asLeaf = (leaf: unknown) => leaf as WorkspaceLeaf;

describe('navigation model', () => {
    let fw: FakeWorkspace;
    beforeEach(() => {
        fw = createFakeWorkspace();
    });

    it('excludes sidebar leaves', () => {
        const g = fw.addGroup(fw.main);
        fw.addLeaf(g, 'a.md');
        fw.addSidebarLeaf('left');
        fw.addSidebarLeaf('right');
        const model = buildNavigationModel(asApp(fw), null);
        expect(model.tabs).toHaveLength(1);
        expect(model.locations).toHaveLength(1);
    });

    it('excludes detached leaves and leaves in closed windows', () => {
        const pop = fw.addPopout();
        const g1 = fw.addGroup(fw.main);
        const g2 = fw.addGroup(pop);
        const kept = fw.addLeaf(g1, 'a.md');
        const detached = fw.addLeaf(g1, 'b.md');
        fw.addLeaf(g2, 'c.md');
        detached.detached = true;
        fw.closeWindow(pop);
        const model = buildNavigationModel(asApp(fw), null);
        expect(model.tabs.map((t) => t.leaf)).toEqual([kept]);
        expect(model.windows).toHaveLength(1);
    });

    it('identifies a group by (window, parent), not by parent alone', () => {
        const pop = fw.addPopout();
        const shared = fw.addGroup(fw.main);
        fw.addLeaf(shared, 'a.md');
        const inPopout = fw.addLeaf(shared, 'b.md');
        inPopout.setContainer(pop.container);
        const model = buildNavigationModel(asApp(fw), null);
        expect(model.groups).toHaveLength(2);
        expect(new Set(model.groups.map((g) => g.window)).size).toBe(2);
    });

    it('marks only the active leaf group current', () => {
        const g1 = fw.addGroup(fw.main);
        const g2 = fw.addGroup(fw.main);
        const a = fw.addLeaf(g1, 'a.md');
        fw.addLeaf(g2, 'b.md');
        const model = buildNavigationModel(asApp(fw), asLeaf(a));
        const current = model.groups.filter((g) => g.isCurrent);
        expect(current).toHaveLength(1);
        expect(current[0].group).toBe(g1);
        expect(getGroupForLeaf(model, asLeaf(a))?.group).toBe(g1);
    });

    it('same parent in a different window is never current', () => {
        const pop = fw.addPopout();
        const g1 = fw.addGroup(fw.main);
        const a = fw.addLeaf(g1, 'a.md');
        const b = fw.addLeaf(g1, 'b.md');
        b.setContainer(pop.container);
        const model = buildNavigationModel(asApp(fw), asLeaf(a));
        expect(model.groups.filter((g) => g.isCurrent)).toHaveLength(1);
        expect(model.windows.find((w) => w.window === pop.win)?.isCurrent).toBe(false);
    });

    it('numbers pop-outs and flags the main window once', () => {
        const p1 = fw.addPopout();
        const p2 = fw.addPopout();
        fw.addLeaf(fw.addGroup(fw.main), 'm.md');
        fw.addLeaf(fw.addGroup(p1), 'p1.md');
        fw.addLeaf(fw.addGroup(p2), 'p2.md');
        const model = buildNavigationModel(asApp(fw), null);
        expect(model.windows.filter((w) => w.isMain)).toHaveLength(1);
        expect(
            model.windows
                .map((w) => w.popoutOrdinal)
                .filter((n) => n !== null)
                .sort(),
        ).toEqual([1, 2]);
        expect(model.windows.find((w) => w.isMain)?.popoutOrdinal).toBeNull();
    });

    it('orders by recency and falls back to leaf id', () => {
        const g1 = fw.addGroup(fw.main);
        const g2 = fw.addGroup(fw.main);
        const a = fw.addLeaf(g1, 'a.md', 'leaf_a');
        const b = fw.addLeaf(g2, 'b.md', 'leaf_b');
        const recency = new LeafRecency();
        expect(buildNavigationModel(asApp(fw), null).groups[0].representative).toBe(a);
        recency.touch(asLeaf(b), 100);
        recency.touch(asLeaf(a), 50);
        const model = buildNavigationModel(asApp(fw), null, { recency });
        expect(model.groups[0].representative).toBe(b);
        expect(model.tabs.map((t) => t.leaf)).toEqual([b, a]);
    });

    it('representative is the most recent leaf in the group', () => {
        const g = fw.addGroup(fw.main);
        const a = fw.addLeaf(g, 'a.md', 'leaf_a');
        const b = fw.addLeaf(g, 'b.md', 'leaf_b');
        const recency = new LeafRecency();
        recency.touch(asLeaf(a), 10);
        recency.touch(asLeaf(b), 5);
        const model = buildNavigationModel(asApp(fw), null, { recency });
        expect(model.groups[0].representative).toBe(a);
    });

    it('computes direction only inside the active window', () => {
        const pop = fw.addPopout();
        const left = fw.addGroup(fw.main, { left: 0, top: 0, width: 100, height: 100 });
        const right = fw.addGroup(fw.main, { left: 200, top: 0, width: 100, height: 100 });
        const far = fw.addGroup(pop, { left: 500, top: 0, width: 100, height: 100 });
        const a = fw.addLeaf(left, 'a.md');
        fw.addLeaf(right, 'b.md');
        fw.addLeaf(far, 'c.md');
        const model = buildNavigationModel(asApp(fw), asLeaf(a));
        expect(model.groups.find((g) => (g.group as unknown) === right)?.direction).toBe('right');
        expect(model.groups.find((g) => (g.group as unknown) === far)?.direction).toBeNull();
        expect(model.groups.find((g) => (g.group as unknown) === left)?.direction).toBeNull();
    });

    it('scope helpers filter by window', () => {
        const pop = fw.addPopout();
        fw.addLeaf(fw.addGroup(fw.main), 'a.md');
        fw.addLeaf(fw.addGroup(pop), 'b.md');
        fw.addLeaf(fw.addGroup(pop), 'c.md');
        const model = buildNavigationModel(asApp(fw), null);
        expect(getGroupsInWindow(model, pop.win)).toHaveLength(2);
        expect(getTabsInWindow(model, pop.win)).toHaveLength(2);
        expect(getTabsInWindow(model, fw.main.win)).toHaveLength(1);
    });

    it('getOpenWindows includes the main window even with no leaves', () => {
        expect(getOpenWindows(asApp(fw)).has(fw.main.win)).toBe(true);
        expect(getEditorLeafLocations(asApp(fw))).toEqual([]);
    });

    it('never produces a window bucket for a leaf with no resolvable window', () => {
        const g = fw.addGroup(fw.main);
        const orphan = fw.addLeaf(g, 'a.md');
        orphan.getContainer = () => null;
        (orphan as unknown as { containerEl: unknown }).containerEl = undefined;
        (orphan as unknown as { view: unknown }).view = {};
        const model = buildNavigationModel(asApp(fw), null);
        expect(model.groups).toHaveLength(0);
    });
});
