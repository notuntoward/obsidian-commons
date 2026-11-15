import { afterEach, describe, expect, it, vi } from 'vitest';
import { flashEditorLine, LINE_FLASH_CLASS, lineFlashBackground, type LineFlashEditor } from '../src/flash';

function rect(left: number, top: number, width: number, height: number): DOMRect {
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

function fakeEditor(doc: Document): LineFlashEditor {
    const dom = doc.createElement('div');
    const scrollDOM = dom.appendChild(doc.createElement('div'));
    const contentDOM = scrollDOM.appendChild(doc.createElement('div'));
    doc.body.appendChild(dom);
    scrollDOM.getBoundingClientRect = () => rect(0, 100, 600, 400);
    contentDOM.getBoundingClientRect = () => rect(20, 100, 500, 2000);
    scrollDOM.scrollTop = 50;
    return { dom, contentDOM, scrollDOM, defaultLineHeight: 20 };
}

const options = { mode: 'left' as const, color: 'var(--interactive-accent)', opacity: 0.8, sizeChars: 15, durationMs: 500 };

describe('flashEditorLine', () => {
    afterEach(() => {
        vi.useRealTimers();
        document.body.replaceChildren();
        document.head.querySelectorAll('style[data-commons-flash]').forEach((el) => el.remove());
    });

    it('positions the overlay in the scroller, installs its animation once, and removes it after the duration', () => {
        vi.useFakeTimers();
        const editor = fakeEditor(document);
        const el = flashEditorLine(editor, { top: 200, bottom: 220, left: 120 }, options);
        expect(el?.parentElement).toBe(editor.scrollDOM);
        expect(el?.className).toBe(LINE_FLASH_CLASS);
        expect(el?.style.top).toBe('150px');
        expect(el?.style.left).toBe('20px');
        expect(el?.style.width).toBe('500px');
        expect(el?.style.height).toBe('20px');
        flashEditorLine(editor, { top: 200, bottom: 220, left: 120 }, options);
        expect(editor.scrollDOM!.querySelectorAll(`.${LINE_FLASH_CLASS}`)).toHaveLength(1);
        expect(document.head.querySelectorAll('style[data-commons-flash]')).toHaveLength(1);
        vi.advanceTimersByTime(500);
        expect(editor.scrollDOM!.querySelector(`.${LINE_FLASH_CLASS}`)).toBeNull();
    });

    it('renders into the editor\'s own pop-out document', () => {
        const popout = document.implementation.createHTMLDocument('popout');
        const editor = fakeEditor(popout);
        Object.defineProperty(popout, 'defaultView', { value: window });
        const el = flashEditorLine(editor, { top: 200, bottom: 220, left: 120 }, options);
        expect(el?.ownerDocument).toBe(popout);
        expect(popout.head.querySelector('style[data-commons-flash]')).not.toBeNull();
        expect(document.head.querySelector('style[data-commons-flash]')).toBeNull();
    });

    it('does nothing when the line is outside the visible scroller', () => {
        const editor = fakeEditor(document);
        expect(flashEditorLine(editor, { top: 900, bottom: 920, left: 120 }, options)).toBeNull();
        expect(editor.scrollDOM!.querySelector(`.${LINE_FLASH_CLASS}`)).toBeNull();
    });
});

describe('lineFlashBackground', () => {
    it('fades from the bright edge and accepts any CSS color', () => {
        expect(lineFlashBackground('left', 'var(--c)', 0.8, 40)).toBe(
            'linear-gradient(to right, color-mix(in srgb, var(--c) 80%, transparent) 0%, color-mix(in srgb, var(--c) 40%, transparent) 20%, transparent 40%, transparent 100%)');
        expect(lineFlashBackground('right', '#fff', 1, 10)).toContain('linear-gradient(to left, color-mix(in srgb, #fff 100%, transparent) 0%');
    });

    it('peaks at the cursor for the centered mode and clamps its edges', () => {
        const background = lineFlashBackground('centered', 'red', 0.8, 5, 10);
        expect(background).toContain('transparent 0%, transparent 0%');
        expect(background).toContain('color-mix(in srgb, red 80%, transparent) 5%');
        expect(background).toContain('color-mix(in srgb, red 60%, transparent) 2.5%');
        expect(background).toContain('transparent 15%');
    });
});
