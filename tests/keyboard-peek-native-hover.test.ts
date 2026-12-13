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
            source: 'preview',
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
