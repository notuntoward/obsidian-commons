// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { editorViewOf } from '../src/editor';

function mount(): { root: HTMLElement; content: HTMLElement; inner: HTMLElement; view: EditorView } {
    const root = document.createElement('div');
    const host = document.createElement('div');
    root.appendChild(host);
    document.body.appendChild(root);
    const view = new EditorView({ state: EditorState.create({ doc: 'hello world' }), parent: host });
    const content = view.contentDOM;
    const inner = content.firstElementChild as HTMLElement;
    return { root, content, inner, view };
}

describe('editorViewOf', () => {
    it('resolves the view from the editor root, the content element and a node inside it', () => {
        const { root, content, inner, view } = mount();
        expect(editorViewOf(root)).toBe(view);
        expect(editorViewOf(content)).toBe(view);
        expect(editorViewOf(inner)).toBe(view);
        view.destroy();
    });

    it('returns null for an unrelated element and for null', () => {
        expect(editorViewOf(document.createElement('div'))).toBeNull();
        expect(editorViewOf(null)).toBeNull();
        expect(editorViewOf(undefined)).toBeNull();
    });

    it('still resolves a view whose editor was removed, like findFromDOM', () => {
        const { root, view } = mount();
        root.remove();
        expect(editorViewOf(root)).toBe(view);
        expect(view.dom.isConnected).toBe(false);
        view.destroy();
    });
});
