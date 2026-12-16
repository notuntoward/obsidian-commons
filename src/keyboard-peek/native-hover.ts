// Native hover previews for keyboard peeks. Obsidian renders the preview for a
// link or embed through its own `hover-link` pipeline (notes, images, HTML
// annotations, PDFs); commons triggers it, waits for the popover to appear on
// the source view, and wraps it in a standard preview session. Consumers own
// target detection, the link text to preview, and any open action.

import { Platform, type App, type HoverPopover, type MarkdownView } from 'obsidian';
import type { EditorView } from '@codemirror/view';
import { editorViewOf } from '../editor';
import { setTimeoutIn, type CancelTimer } from '../windows/windows';
import { createHoverPopoverSession, type HoverPopoverHandle, type PreviewSession, type PreviewSessionOptions } from './session';
import type { ScrollSurfaceLocator } from './surface';
import type { KeyboardPeekContext } from './types';

const POLL_MS = 100;
const KEEP_OPEN_ATTEMPTS = 20;

/** The popover Obsidian creates for a hover; `setIsFocused` keeps it open while pinned. */
export type KeepAlivePopover = HoverPopover & { setIsFocused?: (focused: boolean) => void };

/** The source-mode Markdown view whose editor holds focus in the peek's window, or null. */
export function activeSourceView(context: KeyboardPeekContext, markdownView: typeof MarkdownView): MarkdownView | null {
    const view = context.app.workspace.getActiveViewOfType(markdownView);
    if (!view || view.getMode() !== 'source') return null;
    const doc = view.containerEl.ownerDocument;
    if (doc.defaultView !== context.window) return null;
    const active = doc.activeElement;
    if (!active || typeof active.closest !== 'function' || !active.closest('.cm-editor')) return null;
    return view;
}

/** The CodeMirror view behind a Markdown view's editor, or null when none is mounted. */
export function sourceEditorView(view: MarkdownView): EditorView | null {
    return editorViewOf(view.contentEl.querySelector<HTMLElement>('.cm-editor'));
}

/**
 * Element at the caret, used as the native hover's anchor. Prefers a link or
 * link-like wrapper so Obsidian positions the preview beside the link text.
 */
export function cursorAnchorElement(view: MarkdownView): HTMLElement | null {
    const active = view.contentEl.ownerDocument.activeElement;
    const focusedRoot = active?.closest('.cm-editor');
    const focusedEditor = focusedRoot && view.contentEl.contains(focusedRoot) ? editorViewOf(focusedRoot) : null;
    const editor = focusedEditor ?? sourceEditorView(view);
    if (!editor) return null;
    const offset = focusedEditor ? focusedEditor.state.selection.main.head : view.editor.posToOffset(view.editor.getCursor());
    try {
        const { node } = editor.domAtPos(offset);
        const el: Element | null = node.nodeType === 1 ? (node as Element) : node.parentElement;
        if (!el) return null;
        const anchor = el.closest('a, [data-href], .cm-link, .cm-hmd-internal-link');
        return (anchor as HTMLElement | null) ?? (el as HTMLElement);
    } catch {
        return null;
    }
}

export interface NativeHoverPreviewOptions {
    app: App;
    /** The source view that owns the link under the caret. */
    view: MarkdownView;
    /** Window of the triggering keyboard event; the popover is polled and kept in this window. */
    win: Window;
    /** Link text Obsidian should preview (path plus optional subpath, or an image/embed name). */
    linktext: string;
    /** Anchor element for Obsidian's hover placement. */
    targetEl: HTMLElement;
    /** Optional consumer locator for the preview's scroll surface. */
    surface?: ScrollSurfaceLocator;
    /** Optional consumer zoom/pan controls, resolved against the popover when pinned. */
    controls?: PreviewSessionOptions['controls'];
    /** Called after the preview is dismissed and its listeners are released. */
    onClose?: PreviewSessionOptions['onClose'];
    /** Optional open action for Enter / Mod+Enter. */
    openTarget?: PreviewSessionOptions['openTarget'];
    /** Optional host for the pin hint, for example a header row the consumer inserts in `onPopover`. */
    hintHost?: PreviewSessionOptions['hintHost'];
    /** Called once when the popover first appears, for consumer chrome (for example a header). */
    onPopover?: (popover: KeepAlivePopover) => void;
}

/**
 * Open Obsidian's native hover preview for `linktext` and wrap it in a
 * keyboard-peek session. Returns null when the popover cannot be triggered.
 */
export function openNativeHoverPreview(options: NativeHoverPreviewOptions): PreviewSession {
    const { app, view, win, linktext, targetEl, surface, controls, openTarget, hintHost, onPopover, onClose } = options;
    const mac = Platform.isMacOS;
    const event = new (win as Window & typeof globalThis).MouseEvent('mouseover', { bubbles: true, ctrlKey: !mac, metaKey: mac });
    let popover: KeepAlivePopover | null = null;
    let cancelPoll: CancelTimer = () => {};
    const pollForPopover = (attempt: number): void => {
        const current: KeepAlivePopover | null = view.hoverPopover ?? null;
        if (current) {
            popover = current;
            onPopover?.(current);
            try {
                current.setIsFocused?.(true);
            } catch {
                // The popover may vanish on its own; the session hides it defensively.
            }
            return;
        }
        if (attempt < KEEP_OPEN_ATTEMPTS) cancelPoll = setTimeoutIn(win, () => pollForPopover(attempt + 1), POLL_MS);
    };
    cancelPoll = setTimeoutIn(win, () => pollForPopover(0), 0);
    app.workspace.trigger('hover-link', {
        event,
        source: 'preview',
        hoverParent: view,
        targetEl,
        linktext,
        sourcePath: view.file?.path ?? '',
    });
    const handle: HoverPopoverHandle = {
        getElement: () => (popover && popover.hoverEl.isConnected ? popover.hoverEl : null),
        hide: () => {
            cancelPoll();
            const current: KeepAlivePopover | null = popover ?? view.hoverPopover ?? null;
            popover = null;
            if (!current) return;
            try {
                current.setIsFocused?.(false);
            } catch {
                // The popover may already be gone.
            }
            try {
                (current as unknown as { hide?: () => void }).hide?.();
            } catch {
                // The popover may already be gone.
            }
        },
    };
    return createHoverPopoverSession({ app, owner: win, popover: handle, surface, controls, openTarget, hintHost, onClose });
}
