import type { App } from 'obsidian';
import { getTabHeaderEl, getLeafFileKey } from '../internals';
import { getEditorLeafLocations } from './model';

/** A workspace element to mark and the CSS class that marks it. */
export interface HighlightTarget {
    el: HTMLElement | null | undefined;
    cls: string;
}

/**
 * Marks workspace elements (tab headers, tab groups) with CSS classes while a
 * modal is open and removes exactly what it added. `set` diffs against the
 * previous call, so repeated calls are cheap and never leave stale marks.
 * Commons ships no CSS: the host plugin styles the class it passes in.
 */
export class TargetHighlighter {
    private marked = new Map<HTMLElement, Set<string>>();

    set(targets: HighlightTarget[]): void {
        const wanted = new Map<HTMLElement, Set<string>>();
        for (const { el, cls } of targets) {
            if (!el || !el.isConnected) continue;
            const classes = wanted.get(el) ?? new Set<string>();
            classes.add(cls);
            wanted.set(el, classes);
        }
        for (const [el, classes] of this.marked) {
            const keep = wanted.get(el);
            for (const cls of classes) {
                if (!keep?.has(cls)) el.classList.remove(cls);
            }
        }
        for (const [el, classes] of wanted) {
            for (const cls of classes) el.classList.add(cls);
        }
        this.marked = wanted;
    }

    clear(): void {
        this.set([]);
    }
}

/**
 * Tab header elements for the tabs showing any of `paths` (vault-relative),
 * including tabs whose view has not loaded yet. Notes without an open tab are
 * skipped.
 */
export function getTabHeadersForFiles(app: App, paths: Iterable<string>): HTMLElement[] {
    const wanted = new Set(paths);
    const headers: HTMLElement[] = [];
    if (wanted.size === 0) return headers;
    for (const { leaf } of getEditorLeafLocations(app)) {
        const key = getLeafFileKey(leaf);
        const header = key && wanted.has(key) ? getTabHeaderEl(leaf) : null;
        if (header) headers.push(header);
    }
    return headers;
}
