import { describe, expect, it } from 'vitest';
import { getCommandHotkeyLabel, renderKeyHints } from '../src/modal';
import type { App } from 'obsidian';

describe('getCommandHotkeyLabel', () => {
    it('uses the native formatter and reads the current binding each time', () => {
        let label = 'Alt + S';
        const app = {
            hotkeyManager: {
                printHotkeyForCommand(id: string) {
                    expect(this).toBe(app.hotkeyManager);
                    expect(id).toBe('search:forward');
                    return label;
                },
            },
        };
        expect(getCommandHotkeyLabel(app as unknown as App, 'search:forward')).toBe('Alt + S');
        label = 'Ctrl + Shift + N';
        expect(getCommandHotkeyLabel(app as unknown as App, 'search:forward')).toBe(label);
        label = '';
        expect(getCommandHotkeyLabel(app as unknown as App, 'search:forward')).toBe('');
    });

    it('returns an empty label when the internal formatter is unavailable or throws', () => {
        expect(getCommandHotkeyLabel({} as App, 'missing')).toBe('');
        const app = { hotkeyManager: { printHotkeyForCommand() { throw new Error('unavailable'); } } };
        expect(getCommandHotkeyLabel(app as unknown as App, 'missing')).toBe('');
    });
});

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
