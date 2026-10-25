import { describe, expect, it } from 'vitest';
import { renderKeyHints } from '../src/modal';

describe('renderKeyHints', () => {
    it('renders each pair as a bold key plus action, one line per group', () => {
        const el = document.createElement('div');
        renderKeyHints(
            el,
            [
                [
                    { key: 'Tab', action: 'next' },
                    { key: 'Esc', action: 'close' },
                ],
                [{ key: '↵', action: 'Open', disabled: true }],
            ],
            'x',
        );
        const lines = el.querySelectorAll('.x-hint-line');
        expect(lines).toHaveLength(2);
        expect(lines[0].querySelectorAll('.x-hint')).toHaveLength(2);
        expect(lines[0].querySelector('.x-hint-key')?.textContent).toBe('Tab');
        expect(lines[0].querySelector('.x-hint-action')?.textContent).toBe('next');
        expect(lines[1].querySelector('.x-hint')?.classList.contains('is-disabled')).toBe(true);
        expect(lines[0].textContent).toBe('Tab next Esc close');
    });

    it('replaces previous content and skips empty groups', () => {
        const el = document.createElement('div');
        renderKeyHints(el, [[{ key: 'A', action: 'one' }]]);
        renderKeyHints(el, [[], [{ key: 'B', action: 'two' }]]);
        expect(el.querySelectorAll('.commons-hint-line')).toHaveLength(1);
        expect(el.textContent).toBe('B two');
    });
});
