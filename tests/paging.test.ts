import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachModalPaging } from '../src/modal/paging';

function key(target: HTMLElement, name = 'PageDown', init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: name, bubbles: true, cancelable: true, ...init,
    });
    target.dispatchEvent(event);
    return event;
}

function fixture(doc = document) {
    const root = doc.body.appendChild(doc.createElement('div'));
    const body = root.appendChild(doc.createElement('div'));
    const input = body.appendChild(doc.createElement('input'));
    const button = root.appendChild(doc.createElement('button'));
    Object.defineProperties(body, {
        clientHeight: { value: 400, configurable: true },
        scrollHeight: { value: 1400, configurable: true },
    });
    return { root, body, input, button };
}

const cleanups: (() => void)[] = [];
afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => cleanup());
    document.body.replaceChildren();
});

describe('attachModalPaging', () => {
    it('pages 90% of the body viewport from inputs and footer buttons without moving focus or values', () => {
        const { root, body, input, button } = fixture();
        cleanups.push(attachModalPaging(root, body));
        input.value = 'draft';
        input.focus();
        expect(key(input).defaultPrevented).toBe(true);
        expect(body.scrollTop).toBe(360);
        expect(document.activeElement).toBe(input);
        expect(input.value).toBe('draft');
        expect(key(button, 'PageUp').defaultPrevented).toBe(true);
        expect(body.scrollTop).toBe(0);
    });

    it('clamps at both ends without wrapping or letting the outer page scroll', () => {
        const { root, body, input } = fixture();
        cleanups.push(attachModalPaging(root, body));
        body.scrollTop = 950;
        key(input);
        expect(body.scrollTop).toBe(1000);
        expect(key(input).defaultPrevented).toBe(true);
        expect(body.scrollTop).toBe(1000);
        body.scrollTop = 50;
        key(input, 'PageUp');
        expect(body.scrollTop).toBe(0);
        expect(key(input, 'PageUp').defaultPrevented).toBe(true);
    });

    it('leaves modifiers, composing events, other keys and already-handled keys alone', () => {
        const { root, body, input } = fixture();
        cleanups.push(attachModalPaging(root, body));
        for (const init of [
            { ctrlKey: true }, { metaKey: true }, { altKey: true },
            { shiftKey: true }, { isComposing: true },
        ]) expect(key(input, 'PageDown', init).defaultPrevented).toBe(false);
        expect(key(input, 'ArrowDown').defaultPrevented).toBe(false);
        input.addEventListener('keydown', (event) => event.preventDefault());
        key(input);
        expect(body.scrollTop).toBe(0);
    });

    it('does not consume paging when the main body is not scrollable', () => {
        const { root, body, input } = fixture();
        Object.defineProperty(body, 'scrollHeight', { value: 400 });
        cleanups.push(attachModalPaging(root, body));
        expect(key(input).defaultPrevented).toBe(false);
    });

    it('leaves open suggestions alone but ignores empty suggestion containers', () => {
        const { root, body, input } = fixture();
        cleanups.push(attachModalPaging(root, body));
        const popup = document.body.appendChild(document.createElement('div'));
        popup.className = 'suggestion-container';
        popup.innerHTML = '<div class="suggestion-item">draft</div>';
        expect(key(input).defaultPrevented).toBe(false);
        expect(body.scrollTop).toBe(0);
        popup.replaceChildren();
        expect(key(input).defaultPrevented).toBe(true);
    });

    it('preserves native editor and composite-control behavior', () => {
        const { root, body } = fixture();
        cleanups.push(attachModalPaging(root, body));
        for (const tag of ['textarea', 'select']) {
            expect(key(body.appendChild(document.createElement(tag))).defaultPrevented).toBe(false);
        }
        for (const type of ['number', 'date', 'datetime-local', 'time', 'month', 'week', 'range']) {
            const input = body.appendChild(document.createElement('input'));
            input.type = type;
            expect(key(input).defaultPrevented).toBe(false);
        }
        for (const attribute of ['contenteditable="true"', 'contenteditable=""',
            'role="listbox"', 'role="tree"', 'role="grid"', 'role="slider"', 'role="spinbutton"']) {
            const editor = body.appendChild(document.createElement('div'));
            editor.innerHTML = `<div ${attribute}><span tabindex="0">editor</span></div>`;
            expect(key(editor.querySelector('span')!).defaultPrevented).toBe(false);
        }
        expect(body.scrollTop).toBe(0);
    });

    it('leaves a nested scroll area alone, even at its boundary', () => {
        const { root, body } = fixture();
        cleanups.push(attachModalPaging(root, body));
        const nested = body.appendChild(document.createElement('div'));
        nested.style.overflowY = 'auto';
        Object.defineProperties(nested, {
            clientHeight: { value: 100 }, scrollHeight: { value: 300 },
        });
        const input = nested.appendChild(document.createElement('input'));
        expect(key(input).defaultPrevented).toBe(false);
        nested.scrollTop = 200;
        expect(key(input).defaultPrevented).toBe(false);
        expect(body.scrollTop).toBe(0);
    });

    it('uses the owner document for suggestions and works in a second document', () => {
        const doc = document.implementation.createHTMLDocument();
        const { root, body, input } = fixture(doc);
        Object.defineProperty(doc, 'activeElement', { get: () => input });
        const popup = document.body.appendChild(document.createElement('div'));
        popup.innerHTML = '<div class="suggestion-container"><div class="suggestion-item">main</div></div>';
        cleanups.push(attachModalPaging(root, body));
        key(input);
        expect(body.scrollTop).toBe(360);
        expect(doc.activeElement).toBe(input);
        const ownPopup = doc.body.appendChild(doc.createElement('div'));
        ownPopup.innerHTML = popup.innerHTML;
        expect(key(input).defaultPrevented).toBe(false);
    });

    it('uses the owning window for nested-scroll checks across realms', () => {
        const frame = document.body.appendChild(document.createElement('iframe'));
        const doc = frame.contentDocument!;
        const { root, body, input } = fixture(doc);
        const getStyle = vi.spyOn(doc.defaultView!, 'getComputedStyle');
        cleanups.push(attachModalPaging(root, body));
        expect(key(input).defaultPrevented).toBe(true);
        expect(body.scrollTop).toBe(360);
        expect(getStyle).toHaveBeenCalledWith(input);
        getStyle.mockRestore();
    });

    it('removes its listener on cleanup', () => {
        const { root, body, input } = fixture();
        const detach = attachModalPaging(root, body);
        detach();
        detach();
        expect(key(input).defaultPrevented).toBe(false);
        expect(body.scrollTop).toBe(0);
    });
});
