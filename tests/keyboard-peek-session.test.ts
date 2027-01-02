import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Platform, type App } from 'obsidian';
import { createFakeWorkspace, type FakeWorkspace } from '../src/testing';
import {
    DEFAULT_KEYBOARD_PEEK_DELAY_MS,
    createHoverPopoverSession,
    findScrollSurface,
    registerKeyboardPeekProvider,
    panActionFor,
    scrollActionFor,
    zoomActionFor,
    type HoverPopoverHandle,
    type KeyboardPeekProvider,
    type PreviewSession,
} from '../src/keyboard-peek';

type BakedBinding = { id: string; hotkey: unknown };
type Mods = { ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean };

function makeManager(initial: BakedBinding[]) {
    const source = [...initial];
    const manager = {
        baked: true,
        bakedIds: [] as string[],
        bakedHotkeys: [] as unknown[],
        bake() {
            this.bakedIds = source.map((b) => b.id);
            this.bakedHotkeys = source.map((b) => b.hotkey);
            this.baked = true;
        },
    };
    manager.bake();
    return manager;
}

function press(target: EventTarget, key: string, mods: Mods = {}, code = ''): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        code,
        ctrlKey: !!mods.ctrl,
        altKey: !!mods.alt,
        shiftKey: !!mods.shift,
        metaKey: !!mods.meta,
        bubbles: true,
        cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
}

function scrollable(doc: Document, scrollHeight: number, clientHeight: number): HTMLElement {
    const el = doc.createElement('div');
    el.style.overflowY = 'auto';
    let top = 0;
    Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true });
    Object.defineProperty(el, 'clientHeight', { value: clientHeight, configurable: true });
    Object.defineProperty(el, 'scrollTop', {
        configurable: true,
        get: () => top,
        set: (v: number) => {
            top = v;
        },
    });
    return el;
}

function makePopover(content: HTMLElement) {
    const root = document.createElement('div');
    root.appendChild(content);
    document.body.appendChild(root);
    const hide = vi.fn(() => root.remove());
    const handle: HoverPopoverHandle = {
        getElement: () => (root.isConnected ? root : null),
        hide,
    };
    return { root, hide, handle };
}

const asApp = (fw: FakeWorkspace) => fw.app as unknown as App;

describe('scroll key mapping', () => {
    it.each([
        ['ArrowUp', 'line-up'],
        ['ArrowDown', 'line-down'],
        ['PageUp', 'page-up'],
        ['PageDown', 'page-down'],
        ['Home', 'top'],
        ['End', 'bottom'],
    ])('maps native key %s to %s', (key, action) => {
        expect(scrollActionFor({ key, code: '', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false })).toBe(action);
    });

    it.each([
        ['n', 'KeyN', { ctrl: true }, 'line-down'],
        ['p', 'KeyP', { ctrl: true }, 'line-up'],
        ['v', 'KeyV', { ctrl: true }, 'page-down'],
        ['v', 'KeyV', { alt: true }, 'page-up'],
        ['√', 'KeyV', { alt: true }, 'page-up'],
        ['<', 'Comma', { alt: true, shift: true }, 'top'],
        [',', 'Comma', { alt: true, shift: true }, 'top'],
        ['>', 'Period', { alt: true, shift: true }, 'bottom'],
    ] as Array<[string, string, Mods, string]>)('maps Emacs-style chord %s/%s to %s', (key, code, mods, action) => {
        expect(scrollActionFor({
            key, code, ctrlKey: !!mods.ctrl, altKey: !!mods.alt, shiftKey: !!mods.shift, metaKey: false,
        })).toBe(action);
    });

    it('maps Escape and Ctrl+G to dismiss', () => {
        expect(scrollActionFor({ key: 'Escape', code: 'Escape', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false })).toBe('dismiss');
        expect(scrollActionFor({ key: 'g', code: 'KeyG', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false })).toBe('dismiss');
    });

    it.each([
        ['=', '', {}, 'in'],
        ['+', 'Equal', { shift: true }, 'in'],
        ['Add', 'NumpadAdd', {}, 'in'],
        ['-', '', {}, 'out'],
        ['-', 'NumpadSubtract', {}, 'out'],
        ['0', 'Digit0', {}, 'reset'],
        ['=', '', { ctrl: true }, 'in'],
        ['0', '', { ctrl: true }, 'reset'],
    ] as Array<[string, string, Mods, string]>)('maps zoom key %s/%s to %s', (key, code, mods, action) => {
        expect(zoomActionFor({ key, code, ctrlKey: !!mods.ctrl, altKey: !!mods.alt, shiftKey: !!mods.shift, metaKey: !!mods.meta })).toBe(action);
    });

    it('maps Cmd variants on macOS', () => {
        const spy = vi.spyOn(Platform, 'isMacOS', 'get').mockReturnValue(true);
        expect(zoomActionFor({ key: '-', code: '', ctrlKey: false, altKey: false, shiftKey: false, metaKey: true })).toBe('out');
        expect(zoomActionFor({ key: '=', code: '', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false })).toBeNull();
        spy.mockRestore();
    });

    it.each([
        ['ArrowLeft', 'left'],
        ['ArrowRight', 'right'],
        ['b', 'left'],
        ['f', 'right'],
    ] as Array<[string, string]>)('maps pan key %s to %s', (key, action) => {
        const ctrl = key === 'b' || key === 'f';
        expect(panActionFor({ key, code: ctrl ? `Key${key.toUpperCase()}` : key, ctrlKey: ctrl, altKey: false, shiftKey: false, metaKey: false })).toBe(action);
    });

    it.each([
        { key: '=', code: '', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false },
        { key: '0', code: '', ctrlKey: false, altKey: false, shiftKey: true, metaKey: false },
        { key: 'b', code: 'KeyB', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
    ])('does not claim unrelated zoom or pan chords: %j', (event) => {
        expect(zoomActionFor(event)).toBeNull();
        expect(panActionFor(event)).toBeNull();
    });

    it.each([
        { key: 'n', code: 'KeyN', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false },
        { key: 'N', code: 'KeyN', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false },
        { key: 'n', code: 'KeyN', ctrlKey: true, altKey: false, shiftKey: false, metaKey: true },
        { key: 'n', code: 'KeyN', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false },
        { key: 'PageDown', code: '', ctrlKey: false, altKey: false, shiftKey: true, metaKey: false },
        { key: 'ArrowDown', code: '', ctrlKey: false, altKey: true, shiftKey: false, metaKey: false },
        { key: 'Enter', code: 'Enter', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false },
    ])('does not claim unrelated or extra-modifier chords: %j', (event) => {
        expect(scrollActionFor(event)).toBeNull();
    });
});

describe('scroll surface discovery', () => {
    let popover: ReturnType<typeof makePopover>;

    afterEach(() => {
        popover?.root.remove();
    });

    it('prefers a same-origin iframe inside the popover', () => {
        const wrap = document.createElement('div');
        const iframe = document.createElement('iframe');
        wrap.appendChild(iframe);
        popover = makePopover(wrap);
        const surface = findScrollSurface(popover.root);
        expect(surface?.element).toBe(iframe);
        expect(surface?.realm).toBe(iframe.contentWindow);
    });

    it('finds a scrollable element by computed overflow, not by class name', () => {
        const el = scrollable(document, 2000, 300);
        el.className = 'unrelated-name';
        popover = makePopover(el);
        const surface = findScrollSurface(popover.root);
        expect(surface?.element).toBe(el);
    });

    it('falls back to the popover root when nothing can scroll', () => {
        const el = scrollable(document, 300, 300);
        popover = makePopover(el);
        expect(findScrollSurface(popover.root)?.element).toBe(popover.root);
    });

    it('uses a consumer locator only when its result is inside the popover', () => {
        const inside = scrollable(document, 2000, 300);
        popover = makePopover(inside);
        expect(findScrollSurface(popover.root, () => inside)?.element).toBe(inside);
    });

    it('rejects a consumer locator result outside the popover without falling back', () => {
        const outside = scrollable(document, 2000, 300);
        const inside = scrollable(document, 2000, 300);
        popover = makePopover(inside);
        expect(findScrollSurface(popover.root, () => outside)).toBeNull();
    });

    it('falls back to generic discovery when the locator returns nothing, and survives a throwing locator', () => {
        const inside = scrollable(document, 2000, 300);
        popover = makePopover(inside);
        expect(findScrollSurface(popover.root, () => null)?.element).toBe(inside);
        expect(findScrollSurface(popover.root, () => { throw new Error('boom'); })).toBeNull();
    });

    it('returns null for a missing popover', () => {
        expect(findScrollSurface(null)).toBeNull();
    });
});

describe('hover-popover preview session', () => {
    let fw: FakeWorkspace;
    let app: App;
    let popover: ReturnType<typeof makePopover>;
    let origin: HTMLTextAreaElement;
    let session: PreviewSession | undefined;

    function scrollableBody(): HTMLElement {
        return scrollable(document, 4000, 400);
    }

    function open(handle: HoverPopoverHandle = popover.handle, extra: Partial<Parameters<typeof createHoverPopoverSession>[0]> = {}): PreviewSession {
        session = createHoverPopoverSession({ app, owner: window, popover: handle, ...extra });
        return session;
    }

    beforeEach(() => {
        fw = createFakeWorkspace();
        app = asApp(fw);
        origin = document.createElement('textarea');
        origin.value = 'hello world';
        document.body.appendChild(origin);
        origin.focus();
        origin.setSelectionRange(3, 7);
        popover = makePopover(scrollableBody());
    });

    afterEach(() => {
        session?.close();
        session = undefined;
        popover.root.remove();
        origin.remove();
        vi.restoreAllMocks();
    });

    it('pin adds the pinned class and a labelled hint, removal on dismiss', () => {
        const s = open();
        expect(popover.root.classList.contains('commons-peek-pinned')).toBe(false);
        expect(popover.root.querySelector('.commons-peek-hint')).toBeNull();
        s.pin();
        expect(popover.root.classList.contains('commons-peek-pinned')).toBe(true);
        const hint = popover.root.querySelector('.commons-peek-hint');
        expect(hint).not.toBeNull();
        expect(hint?.getAttribute('aria-hidden')).toBeNull();
        expect(hint?.getAttribute('title')).toContain('scroll');
        expect(hint?.getAttribute('aria-label')).toBe(hint?.getAttribute('title'));
        expect(hint?.textContent).toBe('Esc');
        const icons = hint?.querySelectorAll('.commons-peek-hint-icon') ?? [];
        expect(icons.length).toBe(2);
        expect(icons[0]?.getAttribute('data-icon')).toBe('arrow-up-down');
        expect(icons[1]?.getAttribute('data-icon')).toBe('corner-down-left');
        expect(document.querySelector('style[data-commons-peek-pin]')).not.toBeNull();
        s.close();
        expect(popover.root.classList.contains('commons-peek-pinned')).toBe(false);
        expect(popover.root.querySelector('.commons-peek-hint')).toBeNull();
    });

    it('mounts the hint inside a consumer host before the given child', () => {
        const header = document.createElement('div');
        const button = document.createElement('button');
        header.appendChild(button);
        popover.root.appendChild(header);
        const s = open(popover.handle, {
            hintHost: (pop) => ({ parent: header, before: header.contains(button) ? button : null }),
        });
        s.pin();
        const hint = header.querySelector('.commons-peek-hint');
        expect(hint?.nextSibling).toBe(button);
        expect(hint?.parentElement).toBe(header);
        expect(hint?.classList.contains('commons-peek-hint-inline')).toBe(true);
        expect(popover.root.classList.contains('commons-peek-pinned')).toBe(true);
    });

    it('falls back to root placement when the hint host is invalid', () => {
        const orphan = document.createElement('div');
        const other = document.createElement('div');
        const s = open(popover.handle, {
            hintHost: () => ({ parent: orphan, before: other }),
        });
        s.pin();
        const hint = popover.root.querySelector('.commons-peek-hint');
        expect(hint?.parentElement).toBe(popover.root);
        expect(hint?.classList.contains('commons-peek-hint-inline')).toBe(false);
    });

    it('mounts the hint inline in a shared preview path header when no host is given', () => {
        const header = document.createElement('div');
        header.className = 'commons-preview-path';
        const openButton = document.createElement('button');
        openButton.className = 'commons-preview-open';
        header.appendChild(openButton);
        popover.root.appendChild(header);
        const s = open();
        s.pin();
        const hint = header.querySelector('.commons-peek-hint');
        expect(hint?.classList.contains('commons-peek-hint-inline')).toBe(true);
        expect(hint?.nextSibling).toBe(openButton);
    });

    it('hover-triggered sessions dismiss with Escape while unpinned and pin with Mod+Enter', () => {
        const keepAlive = vi.fn();
        const s = open(popover.handle, { trigger: 'hover', keepAlive });
        const escaped = press(document.body, 'Escape', {}, 'Escape');
        expect(escaped.defaultPrevented).toBe(true);
        expect(s.closed).toBe(true);
        expect(s.pinned).toBe(false);
        expect(popover.hide).toHaveBeenCalledTimes(1);
    });

    it('hover-triggered Mod+Enter pins, keeps the popover alive, and Escape restores the origin', () => {
        const keepAlive = vi.fn();
        const s = open(popover.handle, { trigger: 'hover', keepAlive });
        const modEnter = press(document.body, 'Enter', { ctrl: true }, 'Enter');
        expect(modEnter.defaultPrevented).toBe(true);
        expect(s.pinned).toBe(true);
        expect(keepAlive).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(popover.root.querySelector('div'));
        const hint = popover.root.querySelector('.commons-peek-hint');
        expect(hint).not.toBeNull();
        press(document.activeElement!, 'Escape', {}, 'Escape');
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(origin);
        expect(origin.selectionStart).toBe(3);
    });

    it('hover-triggered sessions listen to an additional trigger document such as a snapshot iframe', () => {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        try {
            const frameDoc = frame.contentDocument!;
            const s = open(popover.handle, { trigger: 'hover', triggerDocument: frameDoc });
            const escaped = press(frameDoc.body!, 'Escape', {}, 'Escape');
            expect(escaped.defaultPrevented).toBe(true);
            expect(s.closed).toBe(true);
            expect(popover.hide).toHaveBeenCalledTimes(1);
        } finally {
            frame.remove();
        }
    });

    it('pinning focuses the scroll surface and keeps the popover open', () => {
        const s = open();
        expect(s.pin()).toBe(true);
        expect(s.pinned).toBe(true);
        expect(document.activeElement).toBe(popover.root.querySelector('div'));
        expect(popover.hide).not.toHaveBeenCalled();
    });

    it('pins a preview when the pending scroller cannot receive focus', () => {
        const scroller = popover.root.querySelector('div')!;
        const focus = vi.spyOn(scroller, 'focus').mockImplementation(() => undefined);
        scroller.scrollTop = 590;
        const s = open(popover.handle, { surface: () => scroller });
        expect(s.pin()).toBe(true);
        expect(document.activeElement, 'pending scroller needs a focusable fallback').toBe(popover.root);
        focus.mockRestore();
        expect(press(popover.root, 'PageUp', {}, 'PageUp').defaultPrevented).toBe(true);
        expect(scroller.scrollTop).toBe(230);
        press(popover.root, 'Escape', {}, 'Escape');
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(origin);
        expect(popover.root.hasAttribute('tabindex')).toBe(false);
    });

    it('pins a short preview by focusing the popover root when nothing scrolls', () => {
        popover.root.innerHTML = '';
        const s = open();
        expect(s.pin()).toBe(true);
        expect(s.pinned).toBe(true);
        expect(document.activeElement).toBe(popover.root);
        press(popover.root, 'Escape', {}, 'Escape');
        expect(s.closed).toBe(true);
        expect(popover.hide).toHaveBeenCalledTimes(1);
    });

    it('late scroller receives PageUp without moving focus', () => {
        popover.root.replaceChildren();
        const s = open();
        expect(s.pin()).toBe(true);
        expect(document.activeElement).toBe(popover.root);
        const late = scrollable(document, 2400, 400);
        late.scrollTop = 590;
        popover.root.appendChild(late);

        const page = press(popover.root, 'PageUp', {}, 'PageUp');
        expect(late.scrollTop).toBe(230);
        expect(page.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(popover.root);
        expect(s.pinned).toBe(true);
        late.scrollTop = 1000;
        press(popover.root, 'PageUp', {}, 'PageUp');
        expect(late.scrollTop).toBe(640);

        const button = document.createElement('button');
        popover.root.appendChild(button);
        button.focus();
        expect(press(button, 'Tab', {}, 'Tab').defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(button);
        expect(s.closed).toBe(false);
        press(button, 'Escape', {}, 'Escape');
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(origin);
        expect(origin.selectionStart).toBe(3);
        expect(origin.selectionEnd).toBe(7);
        expect(popover.root.hasAttribute('tabindex')).toBe(false);
    });

    it('late-growing scroller receives PageUp', () => {
        const late = scrollable(document, 400, 400);
        popover.root.replaceChildren(late);
        const s = open();
        expect(s.pin()).toBe(true);
        expect(document.activeElement).toBe(popover.root);
        Object.defineProperty(late, 'scrollHeight', { value: 2400, configurable: true });
        late.scrollTop = 590;

        press(popover.root, 'PageUp', {}, 'PageUp');
        expect(late.scrollTop).toBe(230);
        expect(document.activeElement).toBe(popover.root);
        expect(s.pinned).toBe(true);
    });

    it('replacement late scroller receives PageUp and focus can leave', () => {
        popover.root.replaceChildren();
        const s = open();
        expect(s.pin()).toBe(true);
        const first = scrollable(document, 2400, 400);
        first.scrollTop = 590;
        popover.root.appendChild(first);
        press(popover.root, 'PageUp', {}, 'PageUp');
        first.remove();
        const replacement = scrollable(document, 2400, 400);
        replacement.scrollTop = 900;
        popover.root.appendChild(replacement);

        press(popover.root, 'PageUp', {}, 'PageUp');
        expect(replacement.scrollTop).toBe(540);
        expect(first.scrollTop).toBe(230);
        expect(document.activeElement).toBe(popover.root);
        const other = document.createElement('input');
        document.body.appendChild(other);
        other.focus();
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(other);
        other.remove();
    });

    it('late iframe receives PageUp while root retains focus', () => {
        popover.root.replaceChildren();
        const s = open();
        expect(s.pin()).toBe(true);
        const iframe = document.createElement('iframe');
        popover.root.appendChild(iframe);
        const idoc = iframe.contentDocument!;
        const iwin = iframe.contentWindow!;
        const root = idoc.documentElement;
        let top = 590;
        Object.defineProperty(iwin, 'innerHeight', { value: 400, configurable: true });
        Object.defineProperty(root, 'scrollHeight', { value: 2400, configurable: true });
        Object.defineProperty(root, 'scrollTop', {
            configurable: true,
            get: () => top,
            set: (value: number) => { top = value; },
        });

        press(popover.root, 'PageUp', {}, 'PageUp');
        expect(top).toBe(230);
        expect(document.activeElement).toBe(popover.root);
        expect(s.pinned).toBe(true);
    });

    it('late scroller in another window receives PageUp', () => {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        const doc = frame.contentDocument!;
        const win = frame.contentWindow!;
        const otherOrigin = doc.createElement('textarea');
        const root = doc.createElement('div');
        doc.body.append(otherOrigin, root);
        otherOrigin.focus();
        const handle: HoverPopoverHandle = {
            getElement: () => (root.isConnected ? root : null),
            hide: () => root.remove(),
        };
        try {
            const s = open(handle, { owner: win, origin: otherOrigin });
            expect(s.pin()).toBe(true);
            const late = scrollable(doc, 2400, 400);
            late.scrollTop = 590;
            root.appendChild(late);
            press(root, 'PageUp', {}, 'PageUp');
            expect(late.scrollTop).toBe(230);
            expect(doc.activeElement).toBe(root);
            press(root, 'Escape', {}, 'Escape');
            expect(s.closed).toBe(true);
            expect(doc.activeElement).toBe(otherOrigin);
        } finally {
            session?.close();
            frame.remove();
        }
    });

    it('closes and hides when the origin view stops being the active tab', () => {
        const leaf = document.createElement('div');
        leaf.className = 'workspace-leaf mod-active';
        document.body.appendChild(leaf);
        leaf.appendChild(origin);
        const s = open();
        s.pin();
        leaf.classList.remove('mod-active');
        (app.workspace as unknown as { trigger(name: string): void }).trigger('active-leaf-change');
        expect(s.closed).toBe(true);
        expect(popover.hide).toHaveBeenCalledTimes(1);
        leaf.remove();
    });

    it('returns false when the popover is no longer on screen', () => {
        popover.root.remove();
        expect(open().pin()).toBe(false);
    });

    it('plain Enter opens the target in the current tab, then closes without restoring focus', () => {
        const openTarget = vi.fn();
        const s = open(popover.handle, { openTarget });
        const surface = popover.root.querySelector('div') as HTMLElement;
        s.pin();
        const event = press(surface, 'Enter', {}, 'Enter');
        expect(openTarget).toHaveBeenCalledTimes(1);
        expect(openTarget).toHaveBeenCalledWith(false);
        expect(event.defaultPrevented).toBe(true);
        expect(s.closed).toBe(true);
        expect(popover.hide).toHaveBeenCalledTimes(1);
        expect(document.activeElement).not.toBe(origin);
    });

    it('Mod+Enter opens the target in a new tab', () => {
        const openTarget = vi.fn();
        const s = open(popover.handle, { openTarget });
        const surface = popover.root.querySelector('div') as HTMLElement;
        s.pin();
        press(surface, 'Enter', { ctrl: true }, 'Enter');
        expect(openTarget).toHaveBeenCalledWith(true);
        expect(s.closed).toBe(true);
    });

    it('ignores repeated and modified Enter chords', () => {
        const openTarget = vi.fn();
        const s = open(popover.handle, { openTarget });
        const surface = popover.root.querySelector('div') as HTMLElement;
        s.pin();
        const repeat = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, repeat: true, bubbles: true, cancelable: true });
        surface.dispatchEvent(repeat);
        expect(repeat.defaultPrevented).toBe(true);
        expect(openTarget).not.toHaveBeenCalled();
        const shifted = press(surface, 'Enter', { shift: true }, 'Enter');
        expect(shifted.defaultPrevented).toBe(false);
        expect(openTarget).not.toHaveBeenCalled();
        expect(s.closed).toBe(false);
    });

    it('leaves Enter untouched when the session cannot open a target', () => {
        const s = open();
        const surface = popover.root.querySelector('div') as HTMLElement;
        s.pin();
        const event = press(surface, 'Enter', {}, 'Enter');
        expect(event.defaultPrevented).toBe(false);
        expect(s.closed).toBe(false);
    });

    it('keeps the preview when focus moves into the popover chrome', () => {
        const s = open();
        s.pin();
        const button = document.createElement('button');
        popover.root.appendChild(button);
        button.focus();
        document.body.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: button }));
        expect(document.activeElement).toBe(button);
        expect(s.closed).toBe(false);
    });

    it('Escape dismisses, restores focus to the origin, keeps the caret, and removes temporary focusability', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const s = open();
        s.pin();
        press(surface, 'Escape', {}, 'Escape');
        expect(s.closed).toBe(true);
        expect(popover.hide).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(origin);
        expect(origin.selectionStart).toBe(3);
        expect(origin.selectionEnd).toBe(7);
        expect(surface.hasAttribute('tabindex')).toBe(false);
    });

    it('Ctrl+G dismisses the pinned preview', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const s = open();
        s.pin();
        press(surface, 'g', { ctrl: true }, 'KeyG');
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(origin);
    });

    it('close is idempotent and hides once', () => {
        const s = open();
        s.pin();
        s.close();
        s.close();
        expect(popover.hide).toHaveBeenCalledTimes(1);
    });

    it('closing an unpinned session hides the popover without moving focus', () => {
        const s = open();
        s.close();
        expect(popover.hide).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(origin);
    });

    it('focus leaving the surface closes the pinned session without stealing focus back', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const other = document.createElement('input');
        document.body.appendChild(other);
        const s = open();
        s.pin();
        other.focus();
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(other);
        expect(surface.hasAttribute('tabindex')).toBe(false);
        other.remove();
    });

    it('window blur closes the pinned session', () => {
        const s = open();
        s.pin();
        window.dispatchEvent(new Event('blur'));
        expect(s.closed).toBe(true);
        expect(popover.hide).toHaveBeenCalledTimes(1);
    });

    it('PageDown, End, and Ctrl+N scroll the surface by the expected amounts and do not reach other listeners', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const bubble = vi.fn();
        document.addEventListener('keydown', bubble);
        const s = open();
        s.pin();

        press(surface, 'PageDown', {}, 'PageDown');
        expect(surface.scrollTop).toBe(Math.floor(400 * 0.9));

        press(surface, 'End', {}, 'End');
        expect(surface.scrollTop).toBe(4000 - 400);

        press(surface, 'p', { ctrl: true }, 'KeyP');
        expect(surface.scrollTop).toBe(4000 - 400 - 40);

        expect(bubble).not.toHaveBeenCalled();
        document.removeEventListener('keydown', bubble);
    });

    it('ignores keys that originate outside the surface and leaves them to Obsidian', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const s = open();
        s.pin();
        surface.scrollTop = 0;
        const event = press(origin, 'PageDown', {}, 'PageDown');
        expect(event.defaultPrevented).toBe(false);
        expect(surface.scrollTop).toBe(0);
        expect(s.pinned).toBe(true);
    });

    it('closes instead of scrolling when the surface has been removed', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const s = open();
        s.pin();
        popover.root.remove();
        press(document.body, 'PageDown', {}, 'PageDown');
        expect(s.closed).toBe(true);
        expect(document.activeElement).toBe(origin);
        expect(popover.hide).toHaveBeenCalledTimes(1);
    });

    it('scrolls a same-origin iframe through its own window and ignores owner-window keys', () => {
        popover.root.remove();
        const wrap = document.createElement('div');
        const iframe = document.createElement('iframe');
        wrap.appendChild(iframe);
        popover = makePopover(wrap);
        const idoc = iframe.contentDocument!;
        idoc.body.innerHTML = '<p>content</p>';
        const root = idoc.documentElement;
        let top = 0;
        Object.defineProperty(root, 'scrollHeight', { value: 5000, configurable: true });
        Object.defineProperty(root, 'scrollTop', {
            configurable: true,
            get: () => top,
            set: (v: number) => {
                top = v;
            },
        });
        const s = open();
        expect(s.pin()).toBe(true);
        press(idoc.body, 'PageDown', {}, 'PageDown');
        expect(top).toBeGreaterThan(0);
        const before = top;
        press(origin, 'PageDown', {}, 'PageDown');
        expect(top).toBe(before);
        expect(s.pinned).toBe(true);
    });

    it('zooms from bare and Mod chords only while pinned, and shows a transient percentage', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const zoom = vi.fn(() => ({ percent: 145 }));
        const s = open(popover.handle, { controls: () => ({ zoom }) });
        expect(press(surface, '=', {}, 'Equal').defaultPrevented).toBe(false);
        s.pin();
        const plus = press(surface, '+', { shift: true }, 'Equal');
        expect(plus.defaultPrevented).toBe(true);
        expect(zoom).toHaveBeenLastCalledWith('in');
        press(surface, '0', {}, 'Digit0');
        expect(zoom).toHaveBeenLastCalledWith('reset');
        press(surface, '=', { ctrl: true }, 'Equal');
        expect(zoom).toHaveBeenLastCalledWith('in');
        expect(popover.root.querySelector('.commons-peek-zoom')?.textContent).toBe('145%');
        expect(popover.root.querySelector('.commons-peek-hint')?.getAttribute('title')).toContain('zoom');
    });

    it('zooms with Ctrl+wheel over the pinned surface and leaves unpinned wheel alone', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const zoom = vi.fn(() => ({ percent: 120 }));
        const s = open(popover.handle, { controls: () => ({ zoom }) });
        const before = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true });
        surface.dispatchEvent(before);
        expect(before.defaultPrevented).toBe(false);
        expect(zoom).not.toHaveBeenCalled();
        s.pin();
        const after = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true });
        surface.dispatchEvent(after);
        expect(after.defaultPrevented).toBe(true);
        expect(zoom).toHaveBeenCalledWith('in');
    });

    it('consumes Ctrl+A without dismissing the pinned preview', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const s = open();
        expect(s.pin()).toBe(true);
        expect(press(surface, 'a', { ctrl: true }, 'KeyA').defaultPrevented).toBe(true);
        expect(s.closed).toBe(false);
    });

    it('pans horizontally with arrows and Ctrl+B/F while pinned', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        let left = 100;
        Object.defineProperty(surface, 'scrollWidth', { value: 2000, configurable: true });
        Object.defineProperty(surface, 'clientWidth', { value: 400, configurable: true });
        Object.defineProperty(surface, 'scrollLeft', {
            configurable: true,
            get: () => left,
            set: (value: number) => {
                left = value;
            },
        });
        const s = open();
        s.pin();
        press(surface, 'ArrowRight', {}, 'ArrowRight');
        expect(left).toBe(140);
        press(surface, 'b', { ctrl: true }, 'KeyB');
        expect(left).toBe(100);
        press(surface, 'f', { ctrl: true }, 'KeyF');
        expect(left).toBe(140);
    });

    it('pointer hover events never pin, dismiss, or hide an unpinned preview', () => {
        const surface = popover.root.querySelector('div') as HTMLElement;
        const s = open();
        for (const type of ['mouseenter', 'mouseover', 'mousedown', 'mouseup', 'mouseleave']) {
            surface.dispatchEvent(new MouseEvent(type, { bubbles: true }));
        }
        surface.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        expect(s.pinned).toBe(false);
        expect(s.closed).toBe(false);
        expect(popover.hide).not.toHaveBeenCalled();
    });

    it('uses a consumer restore target through the locator-independent origin argument', () => {
        const other = document.createElement('input');
        document.body.appendChild(other);
        const s = open(popover.handle, { origin: other });
        s.pin();
        press(popover.root.querySelector('div') as HTMLElement, 'Escape', {}, 'Escape');
        expect(document.activeElement).toBe(other);
        other.remove();
    });

    it('reports hotkey suppression as unavailable without a recognised manager but still dismisses', () => {
        const s = open();
        expect(s.hotkeysSuppressed).toBe(false);
        s.pin();
        press(popover.root.querySelector('div') as HTMLElement, 'Escape', {}, 'Escape');
        expect(s.closed).toBe(true);
    });
});

describe('hotkey suppression while a preview is open', () => {
    let fw: FakeWorkspace;
    let app: App;
    let popover: ReturnType<typeof makePopover>;
    let manager: ReturnType<typeof makeManager>;
    let session: PreviewSession | undefined;

    const bindings = (): BakedBinding[] => [
        { id: 'editor:open-link-in-new-leaf', hotkey: { modifiers: ['Mod'], key: 'Enter' } },
        { id: 'user:ctrl-n', hotkey: { modifiers: ['Ctrl'], key: 'N' } },
        { id: 'user:ctrl-equals', hotkey: { modifiers: ['Ctrl'], key: '=' } },
        { id: 'user:left', hotkey: { modifiers: [], key: 'ArrowLeft' } },
        { id: 'other:mod-enter', hotkey: { modifiers: ['Mod'], key: 'Enter' } },
    ];

    beforeEach(() => {
        fw = createFakeWorkspace();
        manager = makeManager(bindings());
        app = Object.assign(asApp(fw), { hotkeyManager: manager }) as unknown as App;
        popover = makePopover(scrollable(document, 4000, 400));
    });

    afterEach(() => {
        session?.close();
        session = undefined;
        popover.root.remove();
    });

    it('suppresses only the conflicting pin command while open, and scroll bindings once pinned', () => {
        session = createHoverPopoverSession({ app, owner: window, popover: popover.handle });
        expect(session.hotkeysSuppressed).toBe(true);
        expect(manager.bakedIds).toEqual(['user:ctrl-n', 'user:ctrl-equals', 'user:left', 'other:mod-enter']);

        session.pin();
        expect(manager.bakedIds).toEqual(['other:mod-enter']);
    });

    it('restores the original bindings after dismissal', () => {
        session = createHoverPopoverSession({ app, owner: window, popover: popover.handle });
        session.pin();
        session.close();
        session = undefined;
        expect(manager.bakedIds).toEqual(['editor:open-link-in-new-leaf', 'user:ctrl-n', 'user:ctrl-equals', 'user:left', 'other:mod-enter']);
    });
});

describe('controller and session lifecycle', () => {
    let fw: FakeWorkspace;
    let app: App;
    let popover: ReturnType<typeof makePopover>;
    let origin: HTMLTextAreaElement;
    let disposers: Array<{ unregister(): void }>;

    function provider(): KeyboardPeekProvider<{ path: string }> {
        return {
            findTarget: () => ({ key: 'link', data: { path: 'a.md' } }),
            open: (_target, context) => createHoverPopoverSession({ app, owner: context.window, popover: popover.handle }),
        };
    }

    beforeEach(() => {
        vi.useFakeTimers();
        fw = createFakeWorkspace();
        app = asApp(fw);
        disposers = [];
        origin = document.createElement('textarea');
        document.body.appendChild(origin);
        origin.focus();
        popover = makePopover(scrollable(document, 4000, 400));
    });

    afterEach(() => {
        while (disposers.length) disposers.pop()?.unregister();
        popover.root.remove();
        origin.remove();
        vi.useRealTimers();
    });

    function holdMod(): void {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, bubbles: true }));
        vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
    }

    function releaseMod(): void {
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control', bubbles: true }));
    }

    it('Mod hold opens, Mod+Enter pins, release keeps it, Escape dismisses, and a new hold opens again', () => {
        disposers.push(registerKeyboardPeekProvider(app, provider()));
        holdMod();
        expect(popover.hide).not.toHaveBeenCalled();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
        releaseMod();
        expect(popover.hide).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(popover.root.querySelector('div'));

        press(document.activeElement!, 'Escape', {}, 'Escape');
        expect(popover.hide).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(origin);

        const reopenPopover = popover;
        holdMod();
        expect(reopenPopover.hide).toHaveBeenCalledTimes(1);
        releaseMod();
        expect(reopenPopover.hide).toHaveBeenCalledTimes(2);
    });

    it('releasing Mod before pinning closes and hides the unpinned preview', () => {
        disposers.push(registerKeyboardPeekProvider(app, provider()));
        holdMod();
        releaseMod();
        expect(popover.hide).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(origin);
    });
});
