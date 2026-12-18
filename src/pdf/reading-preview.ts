import { MarkdownView, Platform, TFile, parseLinktext, type App, type Events, type HoverParent, type WorkspaceLeaf } from 'obsidian';
import {
    cancelPendingKeyboardPeek,
    createHoverPopoverSession,
    type KeepAlivePopover,
    type PreviewSession,
} from '../keyboard-peek';
import { setTimeoutIn } from '../windows';
import { createPdfPreviewEnhancer, openPdfLink, type PdfPreviewEnhancer } from './preview-enhancer';

interface HoverLinkEvent {
    event?: MouseEvent;
    linktext?: string;
    sourcePath?: string;
    targetEl?: HTMLElement;
    hoverParent?: HoverParent;
}

export interface ReadingPdfPreviewOptions {
    readableZoom: () => boolean;
    unifiedPreview: () => boolean;
    onOpenError: (error: unknown) => void;
}

const attachments = new WeakMap<HTMLElement, { key: string; enhancer: PdfPreviewEnhancer; cleanup: () => void }>();

export function installReadingPdfPreview(app: App, options: ReadingPdfPreviewOptions): () => void {
    const pending = new Set<() => void>();
    const active = new Set<() => void>();
    let disposed = false;
    const events: Events = app.workspace;
    const eventRef = events.on('hover-link', (data: unknown) => {
        if (disposed || !options.readableZoom() || !data || typeof data !== 'object') return;
        const event = data as HoverLinkEvent;
        if (!event.linktext || !event.targetEl?.ownerDocument || !event.hoverParent) return;
        const parsed = parseLinktext(event.linktext);
        if (event.targetEl.closest('.cm-editor') && !event.event?.isTrusted) return;
        const file = app.metadataCache.getFirstLinkpathDest(parsed.path, event.sourcePath ?? '');
        if (!(file instanceof TFile) || file.extension.toLowerCase() !== 'pdf') return;
        const win = event.targetEl.ownerDocument.defaultView;
        if (!win) return;
        if (event.event?.isTrusted) cancelPendingKeyboardPeek(app, win);
        const view = app.workspace.getActiveViewOfType(MarkdownView);
        const preferredLeaf = view?.containerEl.contains(event.targetEl) ? view.leaf : undefined;
        let attempt = 0;
        const poll = (): void => {
            if (disposed) return;
            const popover = (event.hoverParent as unknown as { hoverPopover?: KeepAlivePopover | null }).hoverPopover;
            if (!popover?.hoverEl?.isConnected) {
                if (attempt++ < 25) {
                    const cancel = setTimeoutIn(win, () => {
                        pending.delete(cancel);
                        poll();
                    }, 100);
                    pending.add(cancel);
                }
                return;
            }
            attach(app, popover, file, parsed.subpath, event.targetEl!, preferredLeaf, options, active);
        };
        poll();
    });
    return () => {
        if (disposed) return;
        disposed = true;
        events.offref(eventRef);
        for (const cancel of pending) cancel();
        pending.clear();
        for (const cleanup of active) cleanup();
        active.clear();
    };
}

function attach(
    app: App,
    popover: KeepAlivePopover,
    file: TFile,
    subpath: string,
    targetEl: HTMLElement,
    preferredLeaf: WorkspaceLeaf | undefined,
    options: ReadingPdfPreviewOptions,
    active: Set<() => void>,
): void {
    const root = popover.hoverEl;
    const key = `${file.path}#${subpath}`;
    const existing = attachments.get(root);
    if (existing?.key === key) {
        existing.enhancer.enhance(root);
        return;
    }
    existing?.cleanup();
    const win = root.ownerDocument.defaultView;
    if (!win) return;
    const owner: Window = win;
    const enhancer = createPdfPreviewEnhancer({
        path: file.path,
        subpath,
        sourceEl: targetEl,
        win: owner,
        autoReadable: options.readableZoom,
        unifiedChrome: options.unifiedPreview(),
        open: () => openPdfLink(app, file, subpath, owner, { newLeaf: false, preferredLeaf }),
        onOpenError: options.onOpenError,
    });
    root.setAttribute('data-commons-pdf-preview', key);
    enhancer.enhance(root);

    let session: PreviewSession | null = null;
    let cleaned = false;
    const handle = {
        getElement: () => (popover.hoverEl.isConnected ? popover.hoverEl : null),
        hide: () => {
            try {
                popover.setIsFocused?.(false);
                (popover as unknown as { hide?: () => void }).hide?.();
            } catch {
                // Obsidian may have already hidden it.
            }
        },
    };
    const observer = new (owner as Window & typeof globalThis).MutationObserver(() => {
        if (!popover.hoverEl.isConnected) cleanup();
    });
    observer.observe(owner.document.body, { childList: true, subtree: true });

    function cleanup(): void {
        if (cleaned) return;
        cleaned = true;
        observer.disconnect();
        owner.document.removeEventListener('keydown', onKey, true);
        session?.close();
        enhancer.destroy();
        if (attachments.get(root)?.enhancer === enhancer) {
            attachments.delete(root);
            root.removeAttribute('data-commons-pdf-preview');
        }
        active.delete(cleanup);
    }

    function onKey(event: KeyboardEvent): void {
        if (!popover.hoverEl.isConnected) {
            cleanup();
            return;
        }
        if (event.key !== 'Enter' || event.altKey || event.shiftKey) return;
        const mod = Platform.isMacOS ? event.metaKey : event.ctrlKey;
        const other = Platform.isMacOS ? event.ctrlKey : event.metaKey;
        if (!mod || other || session) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        session = createHoverPopoverSession({
            app,
            owner,
            popover: handle,
            origin: targetEl,
            surface: (popoverEl) => popoverEl.querySelector<HTMLElement>('.pdf-viewer-container') ?? undefined,
            controls: (popoverEl) => enhancer.controls(popoverEl),
            openTarget: (newLeaf) => openPdfLink(app, file, subpath, owner, { newLeaf, preferredLeaf }).then(() => undefined),
            onClose: cleanup,
        });
        owner.document.removeEventListener('keydown', onKey, true);
        try {
            popover.setIsFocused?.(true);
        } catch {
            // Pinning still works when the host popover has no focus hook.
        }
        if (!session.pin()) session.close();
    }

    attachments.set(root, { key, enhancer, cleanup });
    active.add(cleanup);
    owner.document.addEventListener('keydown', onKey, true);
}
