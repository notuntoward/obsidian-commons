import type { App, WorkspaceLeaf, WorkspaceParent, WorkspaceWindowInitData } from 'obsidian';
import { windowScreenRect, type Rect } from '../geometry';
import { buildNavigationModel } from './model';
import { closePopoutWindowIfEmpty } from './actions';
import {
    getMainWindow, getWindowForLeaf, isSidebarLeaf, readPaneSplit, readSidebarWidth,
    restorePaneWeights, restoreSidebarWidth,
} from '../internals';

export type PaneTree = { key: string } | {
    direction: 'horizontal' | 'vertical';
    branches: Array<{ weight: number; tree: PaneTree }>;
};

export interface PaneArrangement {
    windows: Array<{ main: boolean; bounds?: Rect; tree: PaneTree }>;
    sidebars: Array<{ key: string; side: 'left' | 'right'; width?: number }>;
}

export function paneArrangementKeys(snapshot: PaneArrangement): string[] {
    const keys = (tree: PaneTree): string[] => 'key' in tree ? [tree.key] : tree.branches.flatMap(child => keys(child.tree));
    return [...snapshot.windows.flatMap(entry => keys(entry.tree)), ...snapshot.sidebars.map(entry => entry.key)];
}

export function isPaneArrangement(value: unknown): value is PaneArrangement {
    if (!value || typeof value !== 'object') return false;
    const snapshot = value as Partial<PaneArrangement>;
    const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
    let count = 0;
    const tree = (node: unknown, depth = 0): boolean => {
        if (!node || typeof node !== 'object' || depth > 16 || ++count > 64) return false;
        const item = node as Partial<{ key: string; direction: string; branches: Array<{ weight: number; tree: unknown }> }>;
        if ('key' in item) return typeof item.key === 'string' && item.key.length > 0;
        return (item.direction === 'horizontal' || item.direction === 'vertical') &&
            Array.isArray(item.branches) && item.branches.length >= 2 &&
            item.branches.every(child => child && positive(child.weight) && tree(child.tree, depth + 1));
    };
    if (!Array.isArray(snapshot.windows) || !Array.isArray(snapshot.sidebars) ||
        !snapshot.windows.every(entry => entry && typeof entry.main === 'boolean' && tree(entry.tree) &&
            (!entry.bounds || [entry.bounds.x, entry.bounds.y].every(Number.isFinite) &&
                positive(entry.bounds.w) && positive(entry.bounds.h))) ||
        !snapshot.sidebars.every(entry => entry && typeof entry.key === 'string' &&
            (entry.side === 'left' || entry.side === 'right') && (entry.width === undefined || positive(entry.width)))) return false;
    const keys = paneArrangementKeys(snapshot as PaneArrangement);
    return keys.length > 0 && keys.length === new Set(keys).size;
}

/** Snapshot only the supplied panes; unrelated tabs and split branches are not serialized. */
export function capturePaneArrangement(app: App, panes: Record<string, WorkspaceLeaf | null>): PaneArrangement | null {
    const snapshot: PaneArrangement = { windows: [], sidebars: [] };
    const groups = new Map<WorkspaceParent, string>();
    const byWindow = new Map<Window, Array<{ key: string; leaf: WorkspaceLeaf }>>();
    for (const [key, leaf] of Object.entries(panes)) {
        if (!leaf) continue;
        const side = isSidebarLeaf(app, leaf, 'right') ? 'right' : isSidebarLeaf(app, leaf, 'left') ? 'left' : null;
        if (side) {
            const width = readSidebarWidth(app, side);
            snapshot.sidebars.push({ key, side, ...(width ? { width } : {}) });
            continue;
        }
        const win = getWindowForLeaf(leaf);
        if (!win || !leaf.parent || groups.has(leaf.parent)) return null;
        groups.set(leaf.parent, key);
        const entries = byWindow.get(win) ?? [];
        entries.push({ key, leaf });
        byWindow.set(win, entries);
    }
    const capture = (item: WorkspaceParent, depth = 0): PaneTree | null => {
        if (depth > 16) throw new Error('Pane split tree is too deep or cyclic.');
        const key = groups.get(item);
        if (key) return { key };
        const split = readPaneSplit(item);
        if (!split) return null;
        const branches = split.branches.flatMap(child => {
            const tree = capture(child.item, depth + 1);
            return tree ? [{ weight: child.weight, tree }] : [];
        });
        return branches.length === 1 ? branches[0].tree : branches.length > 1 ? { direction: split.direction, branches } : null;
    };
    for (const [win, entries] of byWindow) {
        const paths = entries.map(({ leaf }) => {
            const path: WorkspaceParent[] = [];
            let item: WorkspaceParent | null = leaf.parent;
            while (item && !path.includes(item)) { path.push(item); item = item.parent; }
            return path;
        });
        const common = paths[0].find(item => paths.every(path => path.includes(item)));
        const tree = common ? capture(common) : null;
        if (!tree) return null;
        const bounds = win !== getMainWindow(app) ? windowScreenRect(win) : null;
        snapshot.windows.push({ main: win === getMainWindow(app), ...(bounds ? { bounds } : {}), tree });
    }
    return isPaneArrangement(snapshot) ? snapshot : null;
}

/** Create only missing session panes around an existing anchor, using native splits/pop-outs. */
export async function restorePaneArrangement(
    app: App, snapshot: PaneArrangement, anchorKey: string, anchor: WorkspaceLeaf,
    initialize: (key: string, leaf: WorkspaceLeaf) => Promise<void> = async () => {},
): Promise<Record<string, WorkspaceLeaf>> {
    if (!isPaneArrangement(snapshot) || !paneArrangementKeys(snapshot).includes(anchorKey)) throw new Error('Invalid pane arrangement.');
    const result: Record<string, WorkspaceLeaf> = { [anchorKey]: anchor };
    const created: WorkspaceLeaf[] = [];
    const contains = (tree: PaneTree, key: string): boolean =>
        'key' in tree ? tree.key === key : tree.branches.some(child => contains(child.tree, key));
    const first = (tree: PaneTree): string => 'key' in tree ? tree.key : first(tree.branches[0].tree);
    const populate = async (tree: PaneTree, seedKey: string, seed: WorkspaceLeaf): Promise<void> => {
        if ('key' in tree) {
            result[tree.key] = seed;
            if (tree.key !== anchorKey) await initialize(tree.key, seed);
            return;
        }
        const pivot = tree.branches.findIndex(child => contains(child.tree, seedKey));
        const branches: WorkspaceLeaf[] = [];
        branches[pivot] = seed;
        // Inserting after the same seed reverses order, so create that side backwards.
        const order = [...tree.branches.keys()].filter(index => index < pivot)
            .concat([...tree.branches.keys()].filter(index => index > pivot).reverse());
        for (const index of order) {
            const leaf = app.workspace.createLeafBySplit(seed, tree.direction, index < pivot);
            created.push(leaf);
            branches[index] = leaf;
        }
        // Apply before recursing: splitting a branch changes its leaf's ancestors.
        restorePaneWeights(branches, tree.branches.map(child => child.weight));
        for (let index = 0; index < tree.branches.length; index++) {
            await populate(tree.branches[index].tree, index === pivot ? seedKey : first(tree.branches[index].tree), branches[index]);
        }
    };
    try {
        for (const entry of snapshot.windows) {
            const hasAnchor = contains(entry.tree, anchorKey);
            const bounds: WorkspaceWindowInitData | undefined = entry.bounds ? {
                x: entry.bounds.x, y: entry.bounds.y, size: { width: entry.bounds.w, height: entry.bounds.h },
            } : undefined;
            const mainAnchor = entry.main && !hasAnchor
                ? buildNavigationModel(app, anchor).groups.find(group => group.window === getMainWindow(app))?.representative : null;
            if (entry.main && !hasAnchor && !mainAnchor) throw new Error('Main-window anchor is unavailable.');
            const leaf = hasAnchor ? anchor : mainAnchor
                ? app.workspace.createLeafBySplit(mainAnchor, 'vertical')
                : app.workspace.openPopoutLeaf(bounds);
            if (!hasAnchor) created.push(leaf);
            await populate(entry.tree, hasAnchor ? anchorKey : first(entry.tree), leaf);
        }
        for (const entry of snapshot.sidebars) {
            const leaf = entry.side === 'right' ? app.workspace.getRightLeaf(true) : app.workspace.getLeftLeaf(true);
            if (!leaf) throw new Error('Saved sidebar is unavailable.');
            created.push(leaf);
            await initialize(entry.key, leaf);
            result[entry.key] = leaf;
            if (entry.width !== undefined) restoreSidebarWidth(app, entry.side, entry.width);
        }
        for (const leaf of Object.values(result)) await app.workspace.revealLeaf(leaf);
        return result;
    } catch (error) {
        const windows = new Set(created.map(leaf => getWindowForLeaf(leaf)));
        for (const leaf of created.reverse()) leaf.detach();
        for (const win of windows) if (win) closePopoutWindowIfEmpty(app, win);
        throw error;
    }
}
