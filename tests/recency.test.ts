import { describe, it, expect } from 'vitest';
import type { App, WorkspaceLeaf } from 'obsidian';
import { createFakeWorkspace } from '../src/testing';
import { LeafRecency } from '../src/workspace';

const leaf = (id: string) => ({ id }) as unknown as WorkspaceLeaf;

describe('LeafRecency', () => {
    it('orders by time, then by id', () => {
        const r = new LeafRecency();
        const a = leaf('a');
        const b = leaf('b');
        expect(r.compare(a, b)).toBeLessThan(0);
        r.touch(b, 5);
        r.touch(a, 9);
        expect(r.compare(a, b)).toBeGreaterThan(0);
        expect(r.pickMostRecent([a, b])).toBe(a);
    });

    it('compares a leaf with itself as equal and breaks time ties by id in both directions', () => {
        const r = new LeafRecency();
        const a = leaf('a');
        const b = leaf('b');
        r.touch(a, 100);
        r.touch(b, 100);
        expect(r.compare(a, a)).toBe(0);
        expect(r.compare(a, b)).toBeLessThan(0);
        expect(r.compare(b, a)).toBeGreaterThan(0);
        expect(r.get(a)).toBe(100);
        expect(r.get(leaf('never'))).toBe(0);
    });

    it('ignores leaves without ids and null', () => {
        const r = new LeafRecency();
        r.touch(null);
        r.touch(leaf(''));
        expect(r.size).toBe(0);
    });

    it('prunes entries of dead leaves only when over threshold', () => {
        const fw = createFakeWorkspace();
        const live = fw.addLeaf(fw.addGroup(fw.main), 'a.md', 'live');
        const r = new LeafRecency();
        r.touch(live as unknown as WorkspaceLeaf, 1);
        for (let i = 0; i < 5; i++) r.touch(leaf('dead' + i), i);
        r.prune(fw.app as unknown as App, 100);
        expect(r.size).toBe(6);
        r.prune(fw.app as unknown as App, 2);
        expect(r.size).toBe(1);
    });
});
