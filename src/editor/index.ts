/**
 * CodeMirror view lookup shared by every consumer.
 *
 * Obsidian ships one `@codemirror/view` instance to loaded plugins, so this
 * module and the consumers' own imports resolve to the same EditorView class
 * at runtime. Keeping the lookup here means consumers never call
 * `EditorView.findFromDOM` themselves and cannot drift in how they find an
 * editor from a DOM element.
 */
import { EditorView } from '@codemirror/view';

/**
 * The CodeMirror view that owns `element`, or null when the element is absent
 * or belongs to no editor. Accepts the editor root (`.cm-editor`), the content
 * element (`.cm-content`), or any node inside them. Like `findFromDOM`, it also
 * resolves a view whose editor has been removed from the document; callers that
 * require a live editor check `view.dom.isConnected` themselves.
 */
export function editorViewOf(element: Element | null | undefined): EditorView | null {
    if (!element) return null;
    try {
        // findFromDOM walks up to the editor regardless of the node's element type.
        return EditorView.findFromDOM(element as HTMLElement) ?? null;
    } catch {
        return null;
    }
}
