// Native hover previews for keyboard peeks. Obsidian renders the preview for a
// link or embed through its own `hover-link` pipeline (notes, images, HTML
// annotations, PDFs); commons triggers it, waits for the popover to appear on
// the source view, and wraps it in a standard preview session. Consumers own
// target detection, the link text to preview, and any open action.

import { Platform, type App, type HoverParent, type HoverPopover, type MarkdownView } from 'obsidian';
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
    /** The source view that owns the link under the caret. Shorthand for hoverParent and sourcePath. */
    view?: MarkdownView;
    /** Any hover parent (a Markdown view, or a wrapper around an HTML/PDF leaf). */
    hoverParent?: HoverParent;
    /** Reads the current popover from the parent; defaults to `view.hoverPopover`. */
    getPopover?: () => KeepAlivePopover | null;
    /** Source path passed to the hover-link event; defaults to the view's file. */
    sourcePath?: string;
    /** Window of the triggering keyboard event; the popover is polled and kept in this window. */
    win: Window;
    /** Window the popover belongs to; defaults to `win`. */
    owner?: Window;
    /** Link text Obsidian should preview (path plus optional subpath, or an image/embed name). */
    linktext: string;
    /** Anchor element for Obsidian's hover placement. */
    targetEl: HTMLElement;
    /** Existing trusted pointer event for a hover trigger; a synthetic mouseover is created when omitted. */
    event?: MouseEvent;
    /** Source label for the hover-link event. Defaults by trigger (`keyboard-peek` or `preview`). */
    source?: string;
    /** Trigger that opened this preview. Hover sessions pin with Mod+Enter and dismiss with Escape/Ctrl+G. */
    trigger?: 'peek' | 'hover';
    /** Element that regains focus after a pinned dismissal; defaults to the owner's active element. */
    origin?: Element | null;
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

function decorateFrameEvent(event: MouseEvent, targetEl: HTMLElement): void {
    try {
        const record = event as unknown as Record<string, unknown>;
        if (!record.doc) record.doc = targetEl.ownerDocument;
        const element = targetEl as unknown as Record<string, unknown>;
        if (!element.doc) element.doc = targetEl.ownerDocument;
        if (!element.win && targetEl.ownerDocument.defaultView) element.win = targetEl.ownerDocument.defaultView;
    } catch {
        // A sealed host event does not need the iframe helpers.
    }
}

/**
 * Open Obsidian's native hover preview for `linktext` and wrap it in a
 * keyboard-peek session.
 */
export function openNativeHoverPreview(options: NativeHoverPreviewOptions): PreviewSession {
    const { app, view, win, linktext, targetEl, surface, controls, openTarget, hintHost, onPopover, onClose, trigger = 'peek' } = options;
    const parent = options.hoverParent ?? view;
    if (!parent) throw new TypeError('openNativeHoverPreview: a view or hoverParent is required');
    const getPopover = options.getPopover ?? (() => (view?.hoverPopover ?? (options.hoverParent as { hoverPopover?: KeepAlivePopover | null } | undefined)?.hoverPopover ?? null));
    const sourcePath = options.sourcePath ?? view?.file?.path ?? '';
    const owner = options.owner ?? win;
    const mac = Platform.isMacOS;
    const eventWin = targetEl.ownerDocument.defaultView ?? win;
    const event = options.event ?? new (eventWin as Window & typeof globalThis).MouseEvent('mouseover', { bubbles: true, ctrlKey: !mac, metaKey: mac });
    decorateFrameEvent(event, targetEl);
    let popover: KeepAlivePopover | null = null;
    let cancelPoll: CancelTimer = () => {};
    const pollForPopover = (attempt: number): void => {
        const current: KeepAlivePopover | null = getPopover();
        if (current) {
            popover = current;
            onPopover?.(current);
            if (trigger === 'peek') {
                try {
                    current.setIsFocused?.(true);
                } catch {
                    // The popover may vanish on its own; the session hides it defensively.
                }
            }
            return;
        }
        if (attempt < KEEP_OPEN_ATTEMPTS) cancelPoll = setTimeoutIn(win, () => pollForPopover(attempt + 1), POLL_MS);
    };
    cancelPoll = setTimeoutIn(win, () => pollForPopover(0), 0);
    app.workspace.trigger('hover-link', {
        event,
        source: options.source ?? (trigger === 'peek' ? 'keyboard-peek' : 'preview'),
        hoverParent: parent,
        targetEl,
        linktext,
        sourcePath,
    });
    const handle: HoverPopoverHandle = {
        // The popover can be visible before the next poll finds it; Mod+Enter must still pin it.
        getElement: () => {
            const current: KeepAlivePopover | null = popover ?? getPopover();
            return current?.hoverEl.isConnected ? current.hoverEl : null;
        },
        hide: () => {
            cancelPoll();
            const current: KeepAlivePopover | null = popover ?? getPopover();
            popover = null;
            if (!current) return;
            try {
                current.setIsFocused?.(false);
            } catch {
                // The popover may already be gone.
            }
            hideNativeHoverPopover(current);
        },
    };
    return createHoverPopoverSession({
        app,
        owner,
        popover: handle,
        origin: options.origin,
        surface,
        controls,
        openTarget,
        hintHost,
        onClose,
        trigger,
        triggerDocument: targetEl.ownerDocument,
        keepAlive: trigger === 'hover'
            ? () => {
                try {
                    const current: KeepAlivePopover | null = popover ?? getPopover();
                    current?.setIsFocused?.(true);
                } catch {
                    // Pinning still works when the host popover has no focus hook.
                }
            }
            : undefined,
    });
}
import { hideNativeHoverPopover } from '../internals';
export { hideNativeHoverPopover } from '../internals';
