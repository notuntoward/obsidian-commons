import type { App, WorkspaceLeaf } from 'obsidian';
import { ownerWindow, setTimeoutIn } from '../windows';
import { patchLeafSetEphemeralState, patchPdfViewApplySubpath } from '../internals';
import { focusLeafAndWindow } from '../workspace';
import { isPdfView } from './native';
import { parsePdfSubpath } from './pdf-plus-format';
import { findPdfPreviewTarget, flashPdfTarget, resolvePdfViewerForView, scrollToPdfRect, type PdfViewerHandle } from './index';

export function installPdfSubpathNavigation(app: App): () => void {
    const pending = new Map<WorkspaceLeaf, () => void>();
    const viewerHooks = new Map<WorkspaceLeaf, () => void>();
    let disposed = false;
    const handle = (leaf: WorkspaceLeaf, subpath: string): void => {
        pending.get(leaf)?.();
        if (disposed) return;
        const view = leaf.view;
        if (!isPdfView(view)) return;
        const parsed = parsePdfSubpath(subpath);
        if (!parsed.rect && !parsed.search && !parsed.selection && !parsed.annotation) return;
        const target = view as unknown as { contentEl?: HTMLElement; file?: unknown };
        const win = ownerWindow(view.containerEl ?? target.contentEl);
        if (!win) return;
        const owner = win;
        let file = target.file;
        let cancelTimer: (() => void) | null = null;
        let attempts = 0;
        let cancelled = false;
        let cancelFlash: (() => void) | null = null;
        let previous = '';
        const cancel = (): void => {
            if (cancelled) return;
            cancelled = true;
            cancelTimer?.();
            cancelTimer = null;
            cancelFlash?.();
            cancelFlash = null;
            if (pending.get(leaf) === cancel) pending.delete(leaf);
        };
        function schedule(delay: number): void {
            try {
                cancelTimer = setTimeoutIn(owner, tick, delay);
            } catch {
                cancel();
            }
        }
        function tick(): void {
            cancelTimer = null;
            if (cancelled) return;
            const currentFile = target.file;
            if (disposed || leaf.view !== view || !isPdfView(view) ||
                (file != null && currentFile !== file)) {
                cancel();
                return;
            }
            file ??= currentFile;
            try {
                const resolved = resolvePdfViewerForView(view);
                installViewerHook(leaf);
                if (resolved && parsed.search && resolved.eventBus?.dispatch) {
                    resolved.eventBus.dispatch('find', {
                        source: resolved.pdfViewer,
                        type: '',
                        query: parsed.search,
                        phraseSearch: true,
                        caseSensitive: false,
                        entireWord: false,
                        highlightAll: true,
                        findPrevious: false,
                        matchDiacritics: false,
                        ...parsed.searchOptions,
                    });
                    cancel();
                    return;
                }
                if (resolved && (parsed.selection || parsed.rect || parsed.annotation)) {
                    if (parsed.rect) scrollToPdfRect(resolved, subpath, { fit: true });
                    const handle: PdfViewerHandle = {
                        pdfViewer: resolved.pdfViewer as PdfViewerHandle['pdfViewer'],
                        scrollContainer: resolved.containerEl.querySelector<HTMLElement>('.pdf-viewer-container') ?? resolved.containerEl,
                    };
                    const target = findPdfPreviewTarget(handle, subpath);
                    if (target && (target.kind === 'selection' || target.kind === 'rect' || target.kind === 'annotation')) {
                        const sample = JSON.stringify(target.fragments.map((rect) => [rect.left, rect.top, rect.width, rect.height]));
                        if (sample === previous) cancelFlash = flashPdfTarget(handle, subpath, cancel);
                        previous = sample;
                    }
                    if (cancelFlash) return;
                }
            } catch (error) {
                console.error('commons/pdf: navigating to the linked PDF target failed', error);
                cancel();
                return;
            }
            if (++attempts >= 120) {
                console.error('commons/pdf: linked PDF target did not become ready');
                cancel();
                return;
            }
            schedule(50);
        }
        pending.set(leaf, cancel);
        schedule(0);
    };
    let disposeHook: (() => void) | null = null;
    function installViewerHook(leaf: WorkspaceLeaf): void {
        viewerHooks.get(leaf)?.();
        viewerHooks.delete(leaf);
        if (!isPdfView(leaf.view)) return;
        const dispose = patchPdfViewApplySubpath(leaf.view, (subpath) => {
            const parsed = parsePdfSubpath(subpath);
            if (!parsed.selection && !parsed.rect && !parsed.search && !parsed.annotation) return;
            focusLeafAndWindow(app, leaf);
            handle(leaf, subpath);
        });
        if (dispose) viewerHooks.set(leaf, dispose);
    }
    const tryInstall = (): void => {
        if (disposed) return;
        disposeHook ??= patchLeafSetEphemeralState(app, handle);
        const leaves = app.workspace.getLeavesOfType('pdf');
        for (const [leaf, dispose] of viewerHooks) {
            if (!leaves.includes(leaf)) {
                dispose();
                viewerHooks.delete(leaf);
            }
        }
        for (const leaf of leaves) installViewerHook(leaf);
    };
    tryInstall();
    const layoutRef = app.workspace.on('layout-change', tryInstall);
    const activeRef = app.workspace.on('active-leaf-change', tryInstall);
    app.workspace.onLayoutReady(tryInstall);
    return () => {
        if (disposed) return;
        disposed = true;
        disposeHook?.();
        for (const dispose of viewerHooks.values()) dispose();
        viewerHooks.clear();
        app.workspace.offref(layoutRef);
        app.workspace.offref(activeRef);
        for (const cancel of pending.values()) cancel();
    };
}
