import { describe, expect, it, vi } from 'vitest';
import type { MarkdownView } from 'obsidian';
import { foldHeadingInView } from '../src/workspace';

function viewWith(mode: object): MarkdownView {
    return { currentMode: mode } as MarkdownView;
}

describe('native heading folding', () => {
    it.each(['editor', 'preview'])('adds one %s fold without dropping existing folds', () => {
        const existing = { folds: [{ from: 0, to: 1 }], lines: 8 };
        const mode = {
            get: () => Array(8).fill('text').join('\n'),
            getFoldInfo: () => existing,
            applyFoldInfo: vi.fn(),
        };
        expect(foldHeadingInView(viewWith(mode), 3, 6)).toBe('folded');
        expect(mode.applyFoldInfo).toHaveBeenCalledWith({
            folds: [{ from: 0, to: 1 }, { from: 3, to: 6 }], lines: 8,
        });
        expect(existing.folds).toEqual([{ from: 0, to: 1 }]);
    });

    it('does not toggle an already folded heading open', () => {
        const mode = {
            get: () => 'heading\nbody\n',
            getFoldInfo: () => ({ folds: [{ from: 0, to: 2 }], lines: 3 }),
            applyFoldInfo: vi.fn(),
        };
        expect(foldHeadingInView(viewWith(mode), 0, 2)).toBe('folded');
        expect(mode.applyFoldInfo).not.toHaveBeenCalled();
    });

    it('waits for matching native content and line counts', () => {
        const mode = {
            get: () => '',
            getFoldInfo: () => ({ folds: [], lines: 10 }),
            applyFoldInfo: vi.fn(),
        };
        expect(foldHeadingInView(viewWith(mode), 2, 5)).toBe('not-ready');
        expect(mode.applyFoldInfo).not.toHaveBeenCalled();
    });

    it('does not hide content when native heading arrows are disabled', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const view = {
            app: { vault: { getConfig: () => false } },
            currentMode: {
                get: () => 'heading\nbody',
                getFoldInfo: () => ({ folds: [], lines: 2 }),
                applyFoldInfo: vi.fn(),
            },
        };
        expect(foldHeadingInView(view as unknown as MarkdownView, 0, 1)).toBe('unsupported');
        expect(view.currentMode.applyFoldInfo).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledOnce();
        log.mockRestore();
    });

    it('reports unsupported and throwing native implementations without throwing', () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(foldHeadingInView(viewWith({ get: () => 'h\nbody' }), 0, 1)).toBe('unsupported');
        expect(foldHeadingInView(viewWith({
            get: () => 'h\nbody',
            getFoldInfo: () => { throw new Error('native failure'); },
            applyFoldInfo: vi.fn(),
        }), 0, 1)).toBe('unsupported');
        expect(log).toHaveBeenCalledTimes(2);
        log.mockRestore();
    });
});
