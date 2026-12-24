import type { OutlinePanel } from './panel';
import type { OutlineNode } from './types';

export interface OutlineActiveTracker<T> {
    readonly active: OutlineNode<T> | null;
    reset(): void;
    sync(node: OutlineNode<T> | null, options?: { reveal?: boolean; force?: boolean }): boolean;
}

export function createOutlineActiveTracker<T>(panel: OutlinePanel<T>): OutlineActiveTracker<T> {
    let active: OutlineNode<T> | null = null;
    return {
        get active() { return active; },
        reset(): void {
            active = null;
        },
        sync(node: OutlineNode<T> | null, options: { reveal?: boolean; force?: boolean } = {}): boolean {
            const changed = active !== node;
            active = node;
            panel.setActive(node);
            if (node && options.reveal !== false && (changed || options.force)) panel.revealActive();
            return changed;
        },
    };
}
