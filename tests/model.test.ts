import { describe, it, expect, beforeEach } from 'vitest';
import type { App, WorkspaceLeaf } from 'obsidian';
import { createFakeWorkspace, type FakeWorkspace } from '../src/testing';
import {
    LeafRecency,
    buildNavigationModel,
    buildTabEntries,
    buildTabGroups,
    buildWindowEntries,
    getEditorLeafLocations,
    getGroupForLeaf,
    getGroupsInWindow,
    getOpenWindows,
    getTabsInWindow,
    getWindowForLeaf,
    resetSessionWindowIndices,
} from '../src/workspace';

const asApp = (fw: FakeWorkspace) => fw.app as unknown as App;
const asLeaf = (leaf: unknown) => leaf as WorkspaceLeaf;

describe('navigation model', () => {
    let fw: FakeWorkspace;
    beforeEach(() => {
        resetSessionWindowIndices();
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

    it('excludes leaves no longer in their tab group while a window move is settling', () => {
        const group = fw.addGroup(fw.main);
        fw.addLeaf(group, 'moving.md');
        group.children = [];
        const model = buildNavigationModel(asApp(fw), null);
        expect(model.tabs).toEqual([]);
        expect(model.locations).toEqual([]);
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

    it('compacts canonical window identities after closure without changing existing snapshots', () => {
        const first = fw.addPopout();
        const second = fw.addPopout();
        const main = fw.addLeaf(fw.addGroup(fw.main), 'main.md');
        const a = fw.addLeaf(fw.addGroup(first), 'first.md');
        const b = fw.addLeaf(fw.addGroup(second), 'second.md');
        const recency = new LeafRecency();
        const model = buildNavigationModel(asApp(fw), asLeaf(main), { recency });
        expect(model.windows.find((w) => w.isMain)?.identity).toBe('M');
        expect(model.windows.find((w) => w.window === first.win)?.identity).toBe('2');
        expect(model.windows.find((w) => w.window === second.win)?.identity).toBe('3');

        recency.touch(asLeaf(b), 100);
        recency.touch(asLeaf(a), 50);
        const reordered = buildNavigationModel(asApp(fw), asLeaf(main), { recency });
        expect(reordered.windows.find((w) => w.window === first.win)?.identity).toBe('2');
        expect(reordered.windows.find((w) => w.window === second.win)?.identity).toBe('3');

        fw.closeWindow(first);
        const afterClose = buildNavigationModel(asApp(fw), asLeaf(main), { recency });
        expect(afterClose.windows.find((w) => w.window === second.win)?.identity).toBe('2');
        expect(model.windows.find((w) => w.window === second.win)?.identity).toBe('3');

        const third = fw.addPopout();
        fw.addLeaf(fw.addGroup(third), 'third.md');
        const afterOpen = buildNavigationModel(asApp(fw), asLeaf(main), { recency });
        expect(afterOpen.windows.find((w) => w.window === second.win)?.identity).toBe('2');
        expect(afterOpen.windows.find((w) => w.window === third.win)?.identity).toBe('3');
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

    it('reports left, right, above and below among the groups of the active window', () => {
        const centre = fw.addGroup(fw.main, { left: 100, top: 100, width: 100, height: 100 });
        const west = fw.addGroup(fw.main, { left: 0, top: 100, width: 100, height: 100 });
        const east = fw.addGroup(fw.main, { left: 200, top: 100, width: 100, height: 100 });
        const north = fw.addGroup(fw.main, { left: 100, top: 0, width: 100, height: 100 });
        const south = fw.addGroup(fw.main, { left: 100, top: 200, width: 100, height: 100 });
        const active = fw.addLeaf(centre, 'c.md');
        for (const group of [west, east, north, south]) fw.addLeaf(group, 'x.md');
        const model = buildNavigationModel(asApp(fw), asLeaf(active));
        const directionOf = (group: unknown) =>
            model.groups.find((g) => (g.group as unknown) === group)?.direction;
        expect(directionOf(west)).toBe('left');
        expect(directionOf(east)).toBe('right');
        expect(directionOf(north)).toBe('above');
        expect(directionOf(south)).toBe('below');
        expect(directionOf(centre)).toBeNull();
    });

    it('leaves direction null when a group has no known rectangle', () => {
        const centre = fw.addGroup(fw.main, { left: 0, top: 0, width: 100, height: 100 });
        const unknown = fw.addGroup(fw.main);
        (unknown.containerEl as unknown as { getBoundingClientRect: () => DOMRect }).getBoundingClientRect =
            () => ({ left: 0, top: 0, width: 0, height: 0 }) as DOMRect;
        const active = fw.addLeaf(centre, 'c.md');
        fw.addLeaf(unknown, 'u.md');
        const model = buildNavigationModel(asApp(fw), asLeaf(active));
        expect(model.groups.find((g) => (g.group as unknown) === unknown)?.direction).toBeNull();
    });

    describe('canonical arrangement: two main groups, one pop-out group, one sidebar leaf', () => {
        function arrange() {
            const pop = fw.addPopout();
            const groupA = fw.addGroup(fw.main);
            const groupB = fw.addGroup(fw.main);
            const groupC = fw.addGroup(pop);
            const a1 = fw.addLeaf(groupA, 'a1.md', 'main-a1');
            const a2 = fw.addLeaf(groupA, 'a2.md', 'main-a2');
            const b1 = fw.addLeaf(groupB, 'b1.md', 'main-b1');
            const c1 = fw.addLeaf(groupC, 'c1.md', 'popup-c1');
            const c2 = fw.addLeaf(groupC, 'c2.md', 'popup-c2');
            const sidebar = fw.addSidebarLeaf('left');
            return { pop, groupA, groupB, groupC, a1, a2, b1, c1, c2, sidebar };
        }
        const idOf = (leaf: unknown) => (leaf as { id: string }).id;

        it('has five editor leaves in three groups across two windows, with no sidebar leaf anywhere', () => {
            const ar = arrange();
            const model = buildNavigationModel(asApp(fw), asLeaf(ar.a1));
            expect(model.locations.map((l) => idOf(l.leaf)).sort()).toEqual([
                'main-a1',
                'main-a2',
                'main-b1',
                'popup-c1',
                'popup-c2',
            ]);
            expect(model.tabs).toHaveLength(5);
            expect(model.groups).toHaveLength(3);
            expect(model.windows).toHaveLength(2);
            expect(model.tabs.some((t) => t.leaf === asLeaf(ar.sidebar))).toBe(false);
            expect(model.groups.some((g) => g.leaves.includes(asLeaf(ar.sidebar)))).toBe(false);
        });

        it('puts every editor leaf in exactly one group, and each group in one window', () => {
            const ar = arrange();
            const model = buildNavigationModel(asApp(fw), asLeaf(ar.a1));
            const counts = new Map<string, number>();
            for (const group of model.groups) {
                expect(new Set(group.leaves.map((l) => getWindowForLeaf(l))).size).toBe(1);
                expect(getWindowForLeaf(group.leaves[0])).toBe(group.window);
                for (const l of group.leaves) counts.set(idOf(l), (counts.get(idOf(l)) ?? 0) + 1);
            }
            expect([...counts.values()].every((n) => n === 1)).toBe(true);
            expect(counts.size).toBe(5);
        });

        it('keeps main leaves with main groups and pop-out leaves with the pop-out group', () => {
            const ar = arrange();
            const model = buildNavigationModel(asApp(fw), asLeaf(ar.a1));
            const leavesOf = (group: unknown) =>
                model.groups
                    .find((g) => (g.group as unknown) === group)!
                    .leaves.map(idOf)
                    .sort();
            expect(leavesOf(ar.groupA)).toEqual(['main-a1', 'main-a2']);
            expect(leavesOf(ar.groupB)).toEqual(['main-b1']);
            expect(leavesOf(ar.groupC)).toEqual(['popup-c1', 'popup-c2']);
        });

        it('gives every tab the window of its group and the window of its leaf', () => {
            const ar = arrange();
            const model = buildNavigationModel(asApp(fw), asLeaf(ar.a1));
            for (const tab of model.tabs) {
                expect(tab.group.window).toBe(getWindowForLeaf(tab.leaf));
                expect(model.groups).toContain(tab.group);
            }
        });

        it('scopes tabs and groups to each window and finds the group of a leaf in its own window', () => {
            const ar = arrange();
            const model = buildNavigationModel(asApp(fw), asLeaf(ar.a1));
            const tabIds = (win: Window) =>
                getTabsInWindow(model, win)
                    .map((t) => idOf(t.leaf))
                    .sort();
            expect(tabIds(fw.main.win)).toEqual(['main-a1', 'main-a2', 'main-b1']);
            expect(tabIds(ar.pop.win)).toEqual(['popup-c1', 'popup-c2']);
            expect(getGroupsInWindow(model, fw.main.win)).toHaveLength(2);
            expect(getGroupsInWindow(model, ar.pop.win)).toHaveLength(1);
            expect(getGroupForLeaf(model, asLeaf(ar.a1))?.group).toBe(ar.groupA);
            expect(getGroupForLeaf(model, asLeaf(ar.c1))?.group).toBe(ar.groupC);
        });
        it('builds one window entry per native window with that window groups', () => {
            const ar = arrange();
            const model = buildNavigationModel(asApp(fw), asLeaf(ar.a1));
            const main = model.windows.find((w) => w.window === fw.main.win)!;
            const popout = model.windows.find((w) => w.window === ar.pop.win)!;
            expect(main.groups).toHaveLength(2);
            expect(popout.groups).toHaveLength(1);
            expect(main.isMain).toBe(true);
            expect(main.isCurrent).toBe(true);
            expect(popout.isMain).toBe(false);
            expect(popout.isCurrent).toBe(false);
            for (const w of model.windows) for (const g of w.groups) expect(model.groups).toContain(g);
        });
    });

    describe('plugins that decorate groups', () => {
        it('keeps the decorated group objects (identity and type) through the entry and window builders', () => {
            const pop = fw.addPopout();
            fw.addLeaf(fw.addGroup(fw.main), 'a.md', 'leaf_a');
            fw.addLeaf(fw.addGroup(pop), 'b.md', 'leaf_b');
            const locations = getEditorLeafLocations(asApp(fw));
            const decorated = buildTabGroups(locations, null).map((group) => ({
                ...group,
                label: `${group.leaves.length} tab`,
            }));

            const tabs = buildTabEntries(decorated);
            const windows = buildWindowEntries(asApp(fw), decorated, null);
            const tabLabel: string = tabs[0].group.label;
            const windowLabel: string = windows[0].groups[0].label;
            expect(tabLabel).toBe('1 tab');
            expect(windowLabel).toBe('1 tab');
            expect(decorated).toContain(tabs[0].group);
            expect(decorated).toContain(windows[0].groups[0]);

            const scoped = { groups: decorated, tabs };
            const mainGroups = getGroupsInWindow(scoped, fw.main.win);
            const mainTabs = getTabsInWindow(scoped, fw.main.win);
            const groupLabel: string = mainGroups[0].label;
            const tabGroupLabel: string = mainTabs[0].group.label;
            expect(groupLabel).toBe('1 tab');
            expect(tabGroupLabel).toBe('1 tab');
            const leaf = decorated[0].leaves[0];
            const found = getGroupForLeaf(scoped, leaf);
            const foundLabel: string | undefined = found?.label;
            expect(foundLabel).toBe('1 tab');
        });
    });
});
