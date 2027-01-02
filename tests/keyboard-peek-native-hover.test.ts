// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarkdownView, type App } from 'obsidian';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
    activeSourceView,
    cursorAnchorElement,
    openNativeHoverPreview,
    sourceEditorView,
    type KeepAlivePopover,
} from '../src/keyboard-peek';

function makeView(mode: string, container: HTMLElement) {
    const view = Object.assign({}, {
        getMode: () => mode,
        containerEl: container,
        file: { path: 'Note.md' },
        hoverPopover: null as KeepAlivePopover | null,
    });
    return view as unknown as MarkdownView & { hoverPopover: KeepAlivePopover | null };
}

function editorDom(): { container: HTMLElement; editor: HTMLElement } {
    const container = document.createElement('div');
    const editor = document.createElement('div');
    editor.className = 'cm-editor';
    container.appendChild(editor);
    document.body.appendChild(container);
    return { container, editor };
}

function makeApp(view: unknown) {
    const trigger = vi.fn();
    const app = { workspace: { getActiveViewOfType: () => view, trigger } } as unknown as App;
    return { app, trigger };
}

describe('activeSourceView', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('returns the source view when focus is inside its editor in the peek window', () => {
        const { container, editor } = editorDom();
        const view = makeView('source', container);
        const { app } = makeApp(view);
        editor.tabIndex = 0;
        editor.focus();
        const found = activeSourceView({ app, window }, MarkdownView);
        expect(found).toBe(view);
    });

    it('returns null in preview mode', () => {
        const { container, editor } = editorDom();
        const view = makeView('preview', container);
        const { app } = makeApp(view);
        editor.tabIndex = 0;
        editor.focus();
        expect(activeSourceView({ app, window }, MarkdownView)).toBeNull();
    });

    it('returns null when focus is outside the editor', () => {
        const { container } = editorDom();
        const view = makeView('source', container);
        const { app } = makeApp(view);
        expect(activeSourceView({ app, window }, MarkdownView)).toBeNull();
    });
});

describe('cursorAnchorElement', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    function mountEditor(text: string, cursor: number): MarkdownView {
        const contentEl = document.createElement('div');
        document.body.appendChild(contentEl);
        const parent = document.createElement('div');
        contentEl.appendChild(parent);
        const cm = new EditorView({ state: EditorState.create({ doc: text, selection: { anchor: cursor } }), parent });
        return {
            contentEl,
            editor: {
                posToOffset: (pos: { ch: number }) => pos.ch,
                getCursor: () => ({ line: 0, ch: cursor }),
            },
        } as unknown as MarkdownView;
    }

    it('returns the editor view behind the Markdown view', () => {
        const view = mountEditor('plain', 0);
        expect(sourceEditorView(view)).toBeInstanceOf(EditorView);
    });

    it('returns null when no editor is mounted', () => {
        const view = { contentEl: document.createElement('div') } as unknown as MarkdownView;
        expect(sourceEditorView(view)).toBeNull();
        expect(cursorAnchorElement(view)).toBeNull();
    });

    it('anchors on the link element around the caret', () => {
        const view = mountEditor('see [a](https://x.test) here', 7);
        const anchor = cursorAnchorElement(view);
        expect(anchor).not.toBeNull();
        expect(view.contentEl.contains(anchor)).toBe(true);
        expect(anchor?.closest('.cm-line')).not.toBeNull();
    });

    it('uses the focused nested editor and its local cursor for a table cell', () => {
        const view = mountEditor('outer text', 8);
        const outer = sourceEditorView(view)!;
        const parent = document.createElement('div');
        outer.contentDOM.appendChild(parent);
        const nested = new EditorView({ state: EditorState.create({ doc: '[link](file.pdf)', selection: { anchor: 3 } }), parent });
        const outerMapping = vi.spyOn(outer, 'domAtPos').mockImplementation(() => { throw new Error('No tile at position'); });
        const innerMapping = vi.spyOn(nested, 'domAtPos');
        try {
            nested.focus();
            expect(document.activeElement).toBe(nested.contentDOM);
            expect(sourceEditorView(view)).toBe(outer);
            expect(nested.contentDOM.contains(cursorAnchorElement(view))).toBe(true);
            expect(innerMapping).toHaveBeenCalledWith(3);
        } finally {
            innerMapping.mockRestore();
            outerMapping.mockRestore();
            nested.destroy();
            outer.destroy();
        }
    });

    it('uses the focused nested editor in a second document', () => {
        const doc = document.implementation.createHTMLDocument('popout');
        const contentEl = doc.createElement('div');
        const outerContent = doc.createElement('div');
        outerContent.className = 'cm-editor';
        const nestedRoot = doc.createElement('div');
        nestedRoot.className = 'cm-editor';
        const nestedContent = doc.createElement('div');
        nestedContent.className = 'cm-content';
        const link = doc.createElement('span');
        link.textContent = 'link';
        nestedContent.appendChild(link);
        nestedRoot.appendChild(nestedContent);
        outerContent.appendChild(nestedRoot);
        contentEl.appendChild(outerContent);
        Object.defineProperty(doc, 'activeElement', { configurable: true, value: nestedContent });
        const outer = { domAtPos: vi.fn(() => { throw new Error('No tile at position'); }) } as unknown as EditorView;
        const nested = { state: { selection: { main: { head: 2 } } }, domAtPos: vi.fn(() => ({ node: link.firstChild })) } as unknown as EditorView;
        const lookup = vi.spyOn(EditorView, 'findFromDOM').mockImplementation((element) => element === nestedRoot ? nested : outer);
        const view = { contentEl, editor: { posToOffset: () => 58, getCursor: () => ({ line: 4, ch: 5 }) } } as unknown as MarkdownView;
        try {
            expect(cursorAnchorElement(view)).toBe(link);
            expect(nested.domAtPos).toHaveBeenCalledWith(2);
        } finally {
            lookup.mockRestore();
        }
    });
});

describe('openNativeHoverPreview', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
        document.body.innerHTML = '';
    });

    it('triggers hover-link, reports the popover once it appears, and hides it on close', () => {
        const { container } = editorDom();
        const view = makeView('source', container);
        const { app, trigger } = makeApp(view);
        const targetEl = document.createElement('a');
        document.body.appendChild(targetEl);
        const hoverEl = document.createElement('div');
        document.body.appendChild(hoverEl);
        const setIsFocused = vi.fn();
        const hide = vi.fn();
        const popover = { hoverEl, setIsFocused, hide } as unknown as KeepAlivePopover;
        const onPopover = vi.fn();

        const session = openNativeHoverPreview({ app, view, win: window, linktext: 'Shot @2m05s.png', targetEl, onPopover });

        expect(trigger).toHaveBeenCalledWith('hover-link', expect.objectContaining({
            linktext: 'Shot @2m05s.png',
            targetEl,
            source: 'keyboard-peek',
            sourcePath: 'Note.md',
        }));
        view.hoverPopover = popover;
        vi.advanceTimersByTime(0);
        expect(onPopover).toHaveBeenCalledTimes(1);
        expect(onPopover).toHaveBeenCalledWith(popover);
        expect(setIsFocused).toHaveBeenCalledWith(true);

        session.close();
        expect(setIsFocused).toHaveBeenLastCalledWith(false);
        expect(hide).toHaveBeenCalled();
    });

    it('pins a popover that appeared between polls', () => {
        const { container } = editorDom();
        const view = makeView('source', container);
        const { app } = makeApp(view);
        const targetEl = document.createElement('a');
        document.body.appendChild(targetEl);
        const session = openNativeHoverPreview({ app, view, win: window, linktext: 'x', targetEl });
        vi.advanceTimersByTime(0);
        const hoverEl = document.createElement('div');
        document.body.appendChild(hoverEl);
        view.hoverPopover = { hoverEl, setIsFocused: vi.fn(), hide: vi.fn() } as unknown as KeepAlivePopover;

        expect(session.pin()).toBe(true);
        expect(hoverEl.classList.contains('commons-peek-pinned')).toBe(true);
        session.close();
    });

    it('gives up polling after the attempt budget when no popover appears', () => {
        const { container } = editorDom();
        const view = makeView('source', container);
        const { app } = makeApp(view);
        const onPopover = vi.fn();
        openNativeHoverPreview({ app, view, win: window, linktext: 'x', targetEl: document.createElement('a'), onPopover });
        vi.advanceTimersByTime(10_000);
        expect(onPopover).not.toHaveBeenCalled();
    });
});
