import { describe, expect, it } from 'vitest';
import { searchExitAction, searchRepeatAction, shouldShowAllMatches } from '../src/search';

describe('shared search behavior', () => {
    it.each([
        [false, '', 'previous', 'start'],
        [false, 'selected text', 'previous', 'start'],
        [true, '', 'previous', 'recall'],
        [true, '', '', 'advance'],
        [true, 'new text', 'previous', 'advance'],
        [true, ' ', 'previous', 'advance'],
    ] as const)('repeat active=%s query=%s history=%s gives %s', (active, query, previous, action) => {
        expect(searchRepeatAction(active, query, previous)).toBe(action);
    });

    it.each([
        ['emacs', 'Enter', false, 'accept'],
        ['emacs', 'Enter', true, 'accept'],
        ['emacs', 'Escape', false, 'cancel'],
        ['obsidian', 'Enter', false, 'next'],
        ['obsidian', 'Enter', true, 'previous'],
        ['obsidian', 'Escape', false, 'accept'],
    ] as const)('%s %s shift=%s gives %s', (mode, key, shift, action) => {
        expect(searchExitAction(key, shift, mode)).toBe(action);
    });

    it('leaves unrelated keys to the host', () => {
        expect(searchExitAction('Tab', false, 'emacs')).toBeNull();
    });

    it('preserves Incremental Search default behavior when a mode is omitted', () => {
        expect(searchExitAction('Enter', false)).toBe('accept');
        expect(searchExitAction('Escape', false)).toBe('cancel');
    });
    it.each([
        ['always', false, true],
        ['always', true, true],
        ['on-demand', false, false],
        ['on-demand', true, true],
        ['off', false, false],
        ['off', true, false],
    ] as const)('highlights %s demand=%s: %s', (mode, demand, visible) => {
        expect(shouldShowAllMatches(mode, demand)).toBe(visible);
    });
});
