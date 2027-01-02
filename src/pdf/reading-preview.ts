import { MarkdownView, TFile, parseLinktext, type App, type Events, type HoverParent, type WorkspaceLeaf } from 'obsidian';
import {
    createHoverPopoverSession,
    type KeepAlivePopover,
    type PreviewSession,
} from '../keyboard-peek';
import { setTimeoutIn } from '../windows';
import { createPdfPreviewEnhancer, openPdfLink, type PdfPreviewEnhancer } from './preview-enhancer';

interface HoverLinkEvent {
    event?: MouseEvent;
    source?: string;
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

const attachments = new WeakMap<HTMLElement, { key: string; enhancer: PdfPreviewEnhancer; cleanup: (replace?: boolean) => void }>();

export function installReadingPdfPreview(app: App, options: ReadingPdfPreviewOptions): () => void {
    const pending = new Set<() => void>();
    const active = new Set<(replace?: boolean) => void>();
    let disposed = false;
    const events: Events = app.workspace;
    const eventRef = events.on('hover-link', (data: unknown) => {
        if (disposed || !options.readableZoom() || !data || typeof data !== 'object') return;
        const event = data as HoverLinkEvent;
        if (!event.linktext || !event.targetEl?.ownerDocument || !event.hoverParent) return;
        const parsed = parseLinktext(event.linktext);
        if (event.source === 'keyboard-peek') return;
        if (event.targetEl.closest('.cm-editor') && !event.event?.isTrusted) return;
        const file = app.metadataCache.getFirstLinkpathDest(parsed.path, event.sourcePath ?? '');
        if (!(file instanceof TFile) || file.extension.toLowerCase() !== 'pdf') return;
        const win = event.targetEl.ownerDocument.defaultView;
        if (!win) return;
        const view = app.workspace.getActiveViewOfType(MarkdownView);
        const preferredLeaf = view?.containerEl.contains(event.targetEl) ? view.leaf : undefined;
        let attempt = 0;
        const poll = (): void => {
            if (disposed) return;
            const popover = event.hoverParent?.hoverPopover;
            // A popover another preview still owns (for example a closing caret peek) is not this hover's; keep waiting.
            if (!popover?.hoverEl?.isConnected || !attach(app, popover, file, parsed.subpath, event.targetEl!, preferredLeaf, options, active)) {
                if (attempt++ < 25) {
                    const cancel = setTimeoutIn(win, () => {
                        pending.delete(cancel);
                        poll();
                    }, 100);
                    pending.add(cancel);
                }
            }
        };
        poll();
    });
    return () => {
        if (disposed) return;
        disposed = true;
        events.offref(eventRef);
        for (const cancel of pending) cancel();
        pending.clear();
        for (const cleanup of active) cleanup(true);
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
    active: Set<(replace?: boolean) => void>,
): boolean {
    const root = popover.hoverEl;
    const key = `${file.path}#${subpath}`;
    const existing = attachments.get(root);
    if (existing?.key === key) {
        existing.enhancer.enhance(root);
        return true;
    }
    existing?.cleanup(true);
    const win = root.ownerDocument.defaultView;
    if (!win) return false;
    const owner: Window = win;
    let session: PreviewSession | null = null;
    let cleaned = false;
    let suppressHide = false;
    const cleanup = (replace = false): void => {
        if (cleaned) return;
        cleaned = true;
        if (replace) suppressHide = true;
        disposeDom();
        session?.close();
    };
    const wrapper = (): void => cleanup(false);
    const enhancer = createPdfPreviewEnhancer({
        path: file.path,
        subpath,
        sourceEl: targetEl,
        win: owner,
        autoReadable: options.readableZoom,
        unifiedChrome: options.unifiedPreview(),
        open: () => openPdfLink(app, file, subpath, owner, { newLeaf: false, preferredLeaf }),
        onOpenError: options.onOpenError,
        onReplaced: wrapper,
        onMissingAnnotation: wrapper,
    });
    if (!enhancer.enhance(root)) {
        enhancer.destroy();
        return false;
    }
    root.setAttribute('data-commons-pdf-preview', key);

    const handle = {
        getElement: () => (popover.hoverEl.isConnected ? popover.hoverEl : null),
        hide: () => {
            if (suppressHide) return;
            try {
                popover.setIsFocused?.(false);
                (popover as unknown as { hide?: () => void }).hide?.();
            } catch {
                // Obsidian may have already hidden it.
            }
        },
    };
    const observer = new (owner as Window & typeof globalThis).MutationObserver(() => {
        if (!popover.hoverEl.isConnected) cleanup(false);
    });
    observer.observe(owner.document.body, { childList: true, subtree: true });

    function disposeDom(): void {
        observer.disconnect();
        enhancer.destroy();
        if (attachments.get(root)?.enhancer === enhancer) {
            attachments.delete(root);
            root.removeAttribute('data-commons-pdf-preview');
        }
        active.delete(wrapper);
    }

    session = createHoverPopoverSession({
        app,
        owner,
        popover: handle,
        origin: targetEl,
        trigger: 'hover',
        surface: (popoverEl) => popoverEl.querySelector<HTMLElement>('.pdf-viewer-container') ?? undefined,
        controls: (popoverEl) => enhancer.controls(popoverEl),
        openTarget: (newLeaf) => openPdfLink(app, file, subpath, owner, { newLeaf, preferredLeaf }).then(() => undefined),
        keepAlive: () => {
            try {
                popover.setIsFocused?.(true);
            } catch {
                // Pinning still works when the host popover has no focus hook.
            }
        },
        onClose: () => {
            if (cleaned) return;
            cleaned = true;
            disposeDom();
        },
    });

    attachments.set(root, { key, enhancer, cleanup });
    active.add(wrapper);
    return true;
}
