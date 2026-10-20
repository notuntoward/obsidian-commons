import type { App, WorkspaceLeaf, WorkspaceParent } from 'obsidian';
import {
    getGroupRect,
    getLeafId,
    getMainWindow,
    getWindowForLeaf,
    isLeafDetached,
    isMainLeaf,
    isSidebarLeaf,
} from '../internals';
import { relativeDirection } from '../geometry';
import { NO_RECENCY } from './recency';
import type { LeafLocation, NavigationModel, Recency, TabEntry, TabGroup, WindowEntry } from './types';

/**
 * Every editor leaf with its real native window and parent group. Sidebar
 * leaves, detached leaves, and leaves whose window is closed are excluded here,
 * once. Pop-out leaves are included (this uses `iterateAllLeaves`).
 */
export function getEditorLeafLocations(app: App): LeafLocation[] {
    const locations: LeafLocation[] = [];
    app.workspace.iterateAllLeaves((leaf) => {
        if (isLeafDetached(leaf) || isSidebarLeaf(app, leaf)) return;
        const win = getWindowForLeaf(leaf);
        if (!win) return;
        locations.push({ leaf, window: win, group: leaf.parent ?? null });
    });
    return locations;
}

/** Every open native window: the main window plus each window holding an editor leaf. */
export function getOpenWindows(app: App): Set<Window> {
    const windows = new Set<Window>();
    const main = getMainWindow(app);
    if (main) windows.add(main);
    for (const loc of getEditorLeafLocations(app)) windows.add(loc.window);
    return windows;
}

function compareById(a: WorkspaceLeaf, b: WorkspaceLeaf): number {
    return getLeafId(a).localeCompare(getLeafId(b));
}

/**
 * Builds tab groups from leaf locations. Grouping is by (window, parent). A
 * group is current only when both match the active leaf; directions are only
 * computed among groups sharing the active leaf's window.
 */
export function buildTabGroups(
    locations: LeafLocation[],
    activeLeaf: WorkspaceLeaf | null,
    recency: Recency = NO_RECENCY,
): TabGroup[] {
    const byWindow = new Map<Window, Map<WorkspaceParent, WorkspaceLeaf[]>>();
    for (const { window: win, group, leaf } of locations) {
        if (!group) continue;
        let inWindow = byWindow.get(win);
        if (!inWindow) byWindow.set(win, (inWindow = new Map()));
        const leaves = inWindow.get(group);
        if (leaves) leaves.push(leaf);
        else inWindow.set(group, [leaf]);
    }

    const activeWin = getWindowForLeaf(activeLeaf);
    const activeGroup = activeLeaf?.parent ?? null;
    const activeRect = activeGroup ? getGroupRect(activeGroup) : null;

    const groups: TabGroup[] = [];
    for (const [win, inWindow] of byWindow) {
        for (const [group, leaves] of inWindow) {
            const representative = [...leaves].sort((a, b) => recency.compare(a, b))[leaves.length - 1];
            const isCurrent = win === activeWin && group === activeGroup;
            const direction =
                !isCurrent && win === activeWin && activeRect
                    ? relativeDirection(getGroupRect(group), activeRect)
                    : null;
            groups.push({
                group,
                window: win,
                leaves,
                representative,
                lastActive: recency.get(representative),
                isCurrent,
                direction,
            });
        }
    }

    return groups.sort(
        (a, b) => b.lastActive - a.lastActive || compareById(a.representative, b.representative),
    );
}

export function buildTabEntries(groups: TabGroup[], recency: Recency = NO_RECENCY): TabEntry[] {
    return groups
        .flatMap((group) => group.leaves.map((leaf) => ({ leaf, group, lastActive: recency.get(leaf) })))
        .sort((a, b) => b.lastActive - a.lastActive || compareById(a.leaf, b.leaf));
}

/**
 * Builds window entries from groups. The main window is decided once: a window
 * is main when it holds a main-area leaf or is the main window itself. Pop-outs
 * are numbered in the order their most recent group appears.
 */
export function buildWindowEntries(
    app: App,
    groups: TabGroup[],
    activeLeaf: WorkspaceLeaf | null,
    recency: Recency = NO_RECENCY,
): WindowEntry[] {
    const byWindow = new Map<Window, TabGroup[]>();
    for (const group of groups) {
        const list = byWindow.get(group.window);
        if (list) list.push(group);
        else byWindow.set(group.window, [group]);
    }

    const currentWin = getWindowForLeaf(activeLeaf);
    const mainWin = getMainWindow(app);
    const entries: WindowEntry[] = [];
    let popouts = 0;

    for (const [win, windowGroups] of byWindow) {
        const sorted = [...windowGroups].sort(
            (a, b) => b.lastActive - a.lastActive || compareById(a.representative, b.representative),
        );
        const isMain = win === mainWin || sorted.some((g) => g.leaves.some((l) => isMainLeaf(app, l)));
        const representative = sorted[0].representative;
        entries.push({
            window: win,
            groups: sorted,
            representative,
            lastActive: recency.get(representative),
            isCurrent: win === currentWin,
            isMain,
            popoutOrdinal: isMain ? null : (popouts += 1),
        });
    }

    return entries.sort(
        (a, b) => b.lastActive - a.lastActive || compareById(a.representative, b.representative),
    );
}

export interface ModelOptions {
    /** Defaults to "nothing is recent" (order falls back to leaf id). */
    recency?: Recency;
}

/**
 * The single source of truth for window / tab group / tab questions. Take a
 * snapshot, then ask the model (and the helpers below); do not write another
 * `iterateAllLeaves` scan or key a Map on `leaf.parent`.
 */
export function buildNavigationModel(
    app: App,
    activeLeaf: WorkspaceLeaf | null,
    options: ModelOptions = {},
): NavigationModel {
    const recency = options.recency ?? NO_RECENCY;
    const locations = getEditorLeafLocations(app);
    const groups = buildTabGroups(locations, activeLeaf, recency);
    const tabs = buildTabEntries(groups, recency);
    const windows = buildWindowEntries(app, groups, activeLeaf, recency);
    return { locations, windows, groups, tabs };
}

export function getGroupsInWindow(model: NavigationModel, win: Window | undefined): TabGroup[] {
    return model.groups.filter((g) => g.window === win);
}

export function getTabsInWindow(model: NavigationModel, win: Window | undefined): TabEntry[] {
    return model.tabs.filter((t) => t.group.window === win);
}

/** The model's group for a leaf (matched on window AND parent), or null. */
export function getGroupForLeaf(model: NavigationModel, leaf: WorkspaceLeaf | null): TabGroup | null {
    if (!leaf) return null;
    const win = getWindowForLeaf(leaf);
    return model.groups.find((g) => g.window === win && g.group === leaf.parent) ?? null;
}
