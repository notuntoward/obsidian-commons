import { describe, expect, it, vi } from 'vitest';
import { applyModalAppearance } from '../src/modal';

function frame(doc: Document) {
    const modalEl = doc.createElement('div');
    const titleEl = doc.createElement('div');
    titleEl.textContent = 'Go to time';
    const content = doc.createElement('div');
    content.innerHTML = '<button class="mod-warning">Overwrite</button><input>';
    modalEl.append(titleEl, content);
    doc.body.append(modalEl);
    return { modalEl, titleEl, content };
}

describe('shared modal appearance', () => {
    it('opts in without replacing content, handlers, focus or functional classes', () => {
        const modal = frame(document);
        const button = modal.content.querySelector('button')!;
        const clicked = vi.fn();
        button.addEventListener('click', clicked);
        const input = modal.content.querySelector('input')!;
        input.focus();
        modal.modalEl.classList.add('consumer-scroll-frame');
        const titleContent = modal.titleEl.firstChild;
        applyModalAppearance(modal, { size: 'compact' });
        applyModalAppearance(modal, { size: 'compact' });
        expect(document.activeElement).toBe(input);
        expect(modal.content.querySelector('button')).toBe(button);
        button.click();
        expect(clicked).toHaveBeenCalledOnce();
        expect(button.className).toBe('mod-warning');
        expect(modal.modalEl.classList.contains('consumer-scroll-frame')).toBe(true);
        expect(modal.modalEl.classList.contains('commons-modal-button-focus')).toBe(false);
        expect(modal.titleEl.textContent).toBe('Go to time');
        expect(modal.titleEl.firstChild).toBe(titleContent);
        expect(modal.titleEl.childNodes).toHaveLength(1);
    });

    it('installs styles once in each owning document, including a simulated pop-out', () => {
        const doc = document.implementation.createHTMLDocument();
        Object.defineProperty(doc, 'activeElement', { configurable: true, value: doc.body });
        vi.stubGlobal('activeDocument', document);
        vi.stubGlobal('activeWindow', window);
        try {
            const modal = frame(doc);
            applyModalAppearance(modal, { buttonFocus: true });
            applyModalAppearance(frame(doc));
            expect(doc.head.querySelectorAll('style[data-commons-modal]')).toHaveLength(1);
            expect(modal.modalEl.classList.contains('commons-modal')).toBe(true);
            expect(modal.modalEl.classList.contains('commons-modal-button-focus')).toBe(true);
            expect(modal.modalEl.classList.contains('commons-modal-compact')).toBe(false);
            expect(modal.titleEl.querySelector('[data-commons-modal-icon]')).toBeNull();
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
