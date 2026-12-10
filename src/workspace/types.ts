import type { WorkspaceLeaf, WorkspaceParent } from 'obsidian';
import type { Direction } from '../geometry';

/**
 * Canonical description of how tabs, tab groups, and windows are arranged.
 *
 * Identity rules (do not weaken):
 * - A tab group is identified by (window, WorkspaceParent), never by the parent alone.
 * - Sidebar leaves and detached leaves are never part of the model.
 * - Every leaf in the model has a live native window.
 */
export interface LeafLocation {
    leaf: WorkspaceLeaf;
    window: Window;
    group: WorkspaceParent | null;
}

export interface TabGroup {
    group: WorkspaceParent;
    window: Window;
    leaves: WorkspaceLeaf[];
    /** Most recently active leaf of the group. */
    representative: WorkspaceLeaf;
    lastActive: number;
    /** True when this is the group of the active leaf (same window AND same parent). */
    isCurrent: boolean;
    /**
     * Where this group lies relative to the current group, when both are in the
     * same native window and their rectangles are known. Never set across windows.
     */
    direction: Direction | null;
}

export interface TabEntry<G extends TabGroup = TabGroup> {
    leaf: WorkspaceLeaf;
    group: G;
    lastActive: number;
}

export interface WindowEntry<G extends TabGroup = TabGroup> {
    window: Window;
    /** Groups of this window, most recent first. */
    groups: G[];
    representative: WorkspaceLeaf;
    lastActive: number;
    isCurrent: boolean;
    isMain: boolean;
    /** Window number captured in this snapshot: 1 for main, otherwise 2 or higher. */
    windowIndex: number;
    /** Display identity captured in this snapshot: M for main, otherwise its number. */
    identity: string;
    /** 1-based position among pop-outs in model order, not a stable identity; null for main. */
    popoutOrdinal: number | null;
}

export interface NavigationModel<G extends TabGroup = TabGroup> {
    locations: LeafLocation[];
    windows: Array<WindowEntry<G>>;
    groups: G[];
    tabs: Array<TabEntry<G>>;
}

/** Source of "how recently was this leaf active" for the model. */
export interface Recency {
    get(leaf: WorkspaceLeaf): number;
    /** Ascending: the more recent leaf compares greater. */
    compare(a: WorkspaceLeaf, b: WorkspaceLeaf): number;
}
