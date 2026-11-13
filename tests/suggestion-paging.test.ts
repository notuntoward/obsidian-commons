import { describe, expect, it, vi } from 'vitest';
import { Scope } from '../src/testing/obsidian-mock';
import { attachSuggestionPaging } from '../src/modal';
import { inheritScopeFocusTrap } from '../src/internals';
import type { Scope as ObsidianScope } from 'obsidian';

function fixture(doc: Document = document) {
    const inputEl = doc.createElement('input');
    const resultContainerEl = doc.createElement('div');
    const containerEl = doc.createElement('div');
    containerEl.append(inputEl, resultContainerEl);
    const heights = Array.from({ length: 50 }, (_, i) => i % 3 === 0 ? 45 : 25);
    const tops = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
    const rows = heights.map((height, i) => {
        const row = doc.createElement('div');
        row.className = 'suggestion-item';
        row.getBoundingClientRect = () => ({ top: tops[i] - resultContainerEl.scrollTop, bottom: tops[i] + height - resultContainerEl.scrollTop, height }) as DOMRect;
        resultContainerEl.appendChild(row);
        return row;
    });
    Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => inputEl });
    Object.defineProperty(resultContainerEl, 'clientHeight', { value: 120 });
    const chooser = {
        selectedItem: 0,
        setSelectedItem(index: number) {
            this.selectedItem = index;
            rows.forEach((row, i) => row.classList.toggle('is-selected', i === index));
            resultContainerEl.scrollTop = Math.max(0, tops[index] + heights[index] - 120);
        },
    };
    chooser.setSelectedItem(0);
    const scope = new Scope();
    scope.setTabFocusContainerEl(containerEl);
    const nativePage = vi.fn(() => { chooser.setSelectedItem(20); return false; });
    scope.register([], 'PageDown', nativePage);
    scope.register([], 'PageUp', nativePage);
    scope.register([], 'Home', () => { chooser.setSelectedItem(0); return false; });
    scope.register([], 'End', () => { chooser.setSelectedItem(rows.length - 1); return false; });
    scope.register(['Ctrl'], 'N', () => { chooser.setSelectedItem(Math.min(rows.length - 1, chooser.selectedItem + 1)); return false; });
    scope.register(['Ctrl'], 'P', () => { chooser.setSelectedItem(Math.max(0, chooser.selectedItem - 1)); return false; });
    const modal = { scope, inputEl, resultContainerEl, containerEl, chooser };
    const press = (key: string, options: KeyboardEventInit = {}) => (modal.scope as Scope).handleKey(new KeyboardEvent('keydown', { key, ...options }));
    return { modal, chooser, rows, tops, nativePage, press, inputEl, resultContainerEl, parent: scope };
}

describe('suggestion paging', () => {
    it.each(['main', 'popout'])('preserves native focus containment in the %s scope', (where) => {
        const doc = where === 'main' ? document : document.implementation.createHTMLDocument('popout');
        const f = fixture(doc);
        const outside = doc.createElement('button');
        const originalScope = f.modal.scope;
        const nativeContainer = originalScope.tabFocusContainerEl;
        attachSuggestionPaging(f.modal as never);
        const childScope = f.modal.scope;
        expect(childScope.parent).toBe(originalScope);
        expect(childScope.tabFocusContainerEl).toBe(nativeContainer);
        expect(childScope.tabFocusContainerEl?.contains(f.inputEl)).toBe(true);
        expect(childScope.tabFocusContainerEl?.contains(outside)).toBe(false);
        expect(originalScope.tabFocusContainerEl).toBe(nativeContainer);
    });

    it('tolerates unsupported and throwing native focus APIs', () => {
        const scope = (value: unknown) => value as ObsidianScope;
        const container = document.createElement('div');
        const setter = vi.fn();
        const missing = scope({});
        const malformed = scope({ tabFocusContainerEl: {} });
        const parent = scope({ tabFocusContainerEl: container });
        const child = scope({ setTabFocusContainerEl: setter });
        expect(() => inheritScopeFocusTrap(missing, child)).not.toThrow();
        expect(() => inheritScopeFocusTrap(malformed, child)).not.toThrow();
        expect(() => inheritScopeFocusTrap(parent, missing)).not.toThrow();
        expect(setter).not.toHaveBeenCalled();
        const throwingParent = scope({ get tabFocusContainerEl() { throw new Error('unavailable'); } });
        const throwingChild = scope({ setTabFocusContainerEl() { throw new Error('unavailable'); } });
        expect(() => inheritScopeFocusTrap(throwingParent, child)).not.toThrow();
        expect(() => inheritScopeFocusTrap(parent, throwingChild)).not.toThrow();
        expect(setter).not.toHaveBeenCalled();
    });

    it('moves one geometric page, with native paging never called', () => {
        const f = fixture();
        attachSuggestionPaging(f.modal as never);
        f.press('PageDown');
        expect(f.chooser.selectedItem).toBe(3);
        expect(f.tops[f.chooser.selectedItem]).toBe(95);
        f.press('PageDown');
        expect(f.chooser.selectedItem).toBe(6);
        f.press('PageUp');
        expect(f.chooser.selectedItem).toBe(2);
        expect(f.nativePage).not.toHaveBeenCalled();
    });

    it('inherits native edges and Emacs keys and clamps monotonically', () => {
        const f = fixture();
        attachSuggestionPaging(f.modal as never);
        f.press('End');
        expect(f.chooser.selectedItem).toBe(49);
        f.press('PageDown');
        expect(f.chooser.selectedItem).toBe(49);
        f.press('Home');
        f.press('PageUp');
        expect(f.chooser.selectedItem).toBe(0);
        f.press('n', { ctrlKey: true });
        expect(f.chooser.selectedItem).toBe(1);
        f.press('p', { ctrlKey: true });
        expect(f.chooser.selectedItem).toBe(0);
    });

    it('inherits arrows and Enter and uses the current DOM selection', () => {
        const f = fixture();
        const enter = vi.fn(() => false);
        f.parent.register([], 'ArrowDown', () => { f.chooser.setSelectedItem(10); return false; });
        f.parent.register([], 'Enter', enter);
        attachSuggestionPaging(f.modal as never);
        f.press('ArrowDown');
        f.press('PageDown');
        expect(f.chooser.selectedItem).toBe(14);
        f.press('Enter');
        expect(enter).toHaveBeenCalledOnce();
    });

    it('leaves nested scopes and other focused controls alone', () => {
        const f = fixture();
        attachSuggestionPaging(f.modal as never);
        const nested = new Scope(f.modal.scope);
        const nestedPage = vi.fn(() => false);
        nested.register([], 'PageDown', nestedPage);
        nested.handleKey(new KeyboardEvent('keydown', { key: 'PageDown' }));
        expect(nestedPage).toHaveBeenCalledOnce();
        expect(f.chooser.selectedItem).toBe(0);
        Object.defineProperty(f.inputEl.ownerDocument, 'activeElement', { configurable: true, value: f.inputEl.ownerDocument.createElement('input') });
        f.press('PageDown');
        expect(f.chooser.selectedItem).toBe(0);
    });

    it('uses the owner document and ignores composition and modified keys', () => {
        const doc = document.implementation.createHTMLDocument('popout');
        const f = fixture(doc);
        attachSuggestionPaging(f.modal as never);
        expect(f.press('PageDown', { isComposing: true })).toBe(true);
        expect(f.press('PageDown', { shiftKey: true })).toBe(true);
        expect(f.press('PageDown', { ctrlKey: true })).toBe(true);
        expect(f.press('PageDown', { metaKey: true })).toBe(true);
        expect(f.press('PageDown', { altKey: true })).toBe(true);
        expect(f.chooser.selectedItem).toBe(0);
        f.press('PageDown');
        expect(f.chooser.selectedItem).toBe(3);
    });
});
