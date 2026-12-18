import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackModifierHold } from '../src/keyboard';
import { createLinkedMark, linkedMarkCss, LINKED_MARK_CLASS } from '../src/links';

const key = (type: 'keydown' | 'keyup', init: KeyboardEventInit): KeyboardEvent =>
    new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });

describe('modifier hold reveal', () => {
    let changes: boolean[];
    let dispose: () => void;
    beforeEach(() => {
        vi.useFakeTimers();
        changes = [];
        dispose = trackModifierHold(window, { onChange: (held) => changes.push(held) });
    });
    afterEach(() => {
        dispose();
        vi.useRealTimers();
    });

    it('reports a bare Ctrl hold after the delay and its release, without preventing default', () => {
        const down = key('keydown', { key: 'Control', ctrlKey: true });
        window.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(false);
        vi.advanceTimersByTime(249);
        expect(changes).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(changes).toEqual([true]);
        window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true, repeat: true }));
        window.dispatchEvent(key('keyup', { key: 'Control' }));
        expect(changes).toEqual([true, false]);
    });

    it('never flashes for a quick chord such as Ctrl+C', () => {
        window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true }));
        window.dispatchEvent(key('keydown', { key: 'c', ctrlKey: true }));
        vi.advanceTimersByTime(1000);
        expect(changes).toEqual([]);
    });

    it('ends the hold when another key is pressed and stays off until Ctrl is pressed again', () => {
        window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true }));
        vi.advanceTimersByTime(300);
        window.dispatchEvent(key('keydown', { key: 'ArrowLeft', ctrlKey: true }));
        vi.advanceTimersByTime(1000);
        expect(changes).toEqual([true, false]);
        window.dispatchEvent(key('keyup', { key: 'Control' }));
        window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true }));
        vi.advanceTimersByTime(300);
        expect(changes).toEqual([true, false, true]);
    });

    it('ignores a modifier pressed as part of another chord', () => {
        window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true, shiftKey: true }));
        vi.advanceTimersByTime(1000);
        expect(changes).toEqual([]);
    });

    it('ends on wheel, blur and hidden visibility so it cannot get stuck', () => {
        for (const interrupt of [
            () => window.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true })),
            () => window.dispatchEvent(new FocusEvent('blur')),
            () => {
                Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
                document.dispatchEvent(new Event('visibilitychange'));
                Reflect.deleteProperty(document, 'visibilityState');
            },
        ]) {
            window.dispatchEvent(key('keyup', { key: 'Control' }));
            window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true }));
            vi.advanceTimersByTime(300);
            interrupt();
        }
        expect(changes).toEqual([true, false, true, false, true, false]);
    });

    it('supports Alt as an alternative hold key', () => {
        dispose();
        dispose = trackModifierHold(window, { key: 'Alt', onChange: (held) => changes.push(held) });
        window.dispatchEvent(key('keydown', { key: 'Control', ctrlKey: true }));
        vi.advanceTimersByTime(300);
        window.dispatchEvent(key('keydown', { key: 'Alt', altKey: true, ctrlKey: true }));
        vi.advanceTimersByTime(300);
        expect(changes).toEqual([]);
        window.dispatchEvent(key('keyup', { key: 'Control' }));
        window.dispatchEvent(key('keyup', { key: 'Alt' }));
        window.dispatchEvent(key('keydown', { key: 'Alt', altKey: true }));
        vi.advanceTimersByTime(300);
        expect(changes).toEqual([true]);
    });
});

describe('linked highlight marks', () => {
    it('places the bracket corner on the fragment corner and shows it only under a visibility ancestor', () => {
        const mark = createLinkedMark(document, { right: 120, top: 40 }, 'rgb(255, 0, 0)');
        expect(mark.classList.contains(LINKED_MARK_CLASS)).toBe(true);
        expect(mark.style.left).toBe('120px');
        expect(mark.style.top).toBe('40px');
        expect(mark.style.getPropertyValue('--commons-linked-mark-color')).toBe('rgb(255, 0, 0)');
        const css = linkedMarkCss(':host([data-shown]), :host([data-revealed])');
        expect(css).toContain(':host([data-shown]) .commons-linked-mark,\n:host([data-revealed]) .commons-linked-mark {\n    display: block;');
        expect(css).toMatch(/\.commons-linked-mark \{[^}]*display: none;[^}]*pointer-events: none;/);
    });
});
