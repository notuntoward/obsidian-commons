import type { App, WorkspaceLeaf } from 'obsidian';
import { getLeafId } from '../internals';
import type { Recency } from './types';

/**
 * Tracks when each leaf was last active. Keyed by Obsidian's leaf id, so it
 * survives leaf object churn and never holds a leaf alive.
 *
 * Wire it once: call `touch(leaf)` from the `active-leaf-change` handler.
 */
export class LeafRecency implements Recency {
    private readonly lastActive = new Map<string, number>();

    touch(leaf: WorkspaceLeaf | null | undefined, now: number = Date.now()): void {
        if (!leaf) return;
        const id = getLeafId(leaf);
        if (id) this.lastActive.set(id, now);
    }

    get(leaf: WorkspaceLeaf): number {
        return this.lastActive.get(getLeafId(leaf)) ?? 0;
    }

    /**
     * More recent compares greater. Leaves with no recorded time fall back to a
     * stable id comparison so order is deterministic before the first activation.
     */
    compare(a: WorkspaceLeaf, b: WorkspaceLeaf): number {
        const diff = this.get(a) - this.get(b);
        if (diff !== 0) return diff;
        return getLeafId(a).localeCompare(getLeafId(b));
    }

    pickMostRecent(leaves: WorkspaceLeaf[]): WorkspaceLeaf {
        return [...leaves].sort((a, b) => this.compare(a, b))[leaves.length - 1];
    }

    /** Drops entries of leaves that no longer exist. Cheap no-op while the map is small. */
    prune(app: App, threshold = 200): void {
        if (this.lastActive.size <= threshold) return;
        const live = new Set<string>();
        app.workspace.iterateAllLeaves((leaf) => {
            live.add(getLeafId(leaf));
        });
        for (const id of [...this.lastActive.keys()]) {
            if (!live.has(id)) this.lastActive.delete(id);
        }
    }

    get size(): number {
        return this.lastActive.size;
    }
}

/** A Recency that treats every leaf as equally (never) active; order falls back to leaf id. */
export const NO_RECENCY: Recency = new LeafRecency();
