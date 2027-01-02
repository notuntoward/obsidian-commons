import type { App, WorkspaceLeaf } from 'obsidian';
import { ownerWindow, setTimeoutIn } from '../windows';
import { patchLeafSetEphemeralState, patchPdfViewApplySubpath, patchPdfViewFactory, preparePdfNavigationPage, selectPdfTextInPlace } from '../internals';
import { focusLeafAndWindow, registerOpenLinkReuse } from '../workspace';
import { isPdfView } from './native';
import { parsePdfSubpath } from './pdf-plus-format';
import {
    findPdfPreviewTarget,
    flashPdfLandingMarker,
    flashPdfTarget,
    pdfLandingFraction,
    resolvePdfViewerForView,
    scrollToPdfRect,
    scrollToPdfViewPosition,
    type PdfViewerHandle,
} from './index';

const PDF_PAGE_RENDER_FINISHED = 3;
const PDF_PAGE_STABLE_CHECKS = 3;

export const PDF_NOTE_OPEN_EVENT = 'commons-pdf-note-open';

export function installPdfSubpathNavigation(app: App): () => void {
    const pending = new Map<WorkspaceLeaf, () => void>();
    const viewerHooks = new Map<WorkspaceLeaf, { view: unknown; dispose: () => void }>();
    const preparedDestinations = new WeakMap<WorkspaceLeaf, { view: unknown; subpath: string }>();
    let disposed = false;
    const stopLinkReuse = registerOpenLinkReuse(app, (file) => file.extension.toLowerCase() === 'pdf');
    const handle = (leaf: WorkspaceLeaf, subpath: string, select?: () => void): void => {
        pending.get(leaf)?.();
        if (disposed) return;
        const view = leaf.view;
        if (!isPdfView(view)) return;
        const parsed = parsePdfSubpath(subpath);
        const prepared = preparedDestinations.get(leaf);
        const nativeDeferred = prepared?.view === view && prepared.subpath === subpath;
        const offset = parsed.offset;
        const zoom = offset?.zoom;
        const hasLinkedZoom = Boolean(offset && zoom !== undefined && Number.isFinite(zoom) && zoom > 0);
        const plainPage = parsed.page !== undefined &&
            !parsed.rect && !parsed.search && !parsed.selection && !parsed.annotation && !offset;
        if (!plainPage && !parsed.rect && !parsed.search && !parsed.selection && !parsed.annotation && !offset) return;
        const target = view as unknown as { contentEl?: HTMLElement; file?: unknown };
        const win = ownerWindow(view.containerEl ?? target.contentEl);
        if (!win) return;
        const owner = win;
        let file = target.file;
        let cancelTimer: (() => void) | null = null;
        let attempts = 0;
        let cancelled = false;
        let cancelFlash: (() => void) | null = null;
        let zoomRequested = false;
        let offsetRequested = false;
        let targetPage: number | null = parsed.page ?? null;
        let pageReadyChecks = 0;
        let pendingSelect = select;
        const applySelection = (): void => {
            const run = pendingSelect;
            pendingSelect = undefined;
            run?.();
        };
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
        function retry(message: string): void {
            if (++attempts >= 120) {
                console.error(message);
                applySelection();
                cancel();
                return;
            }
            schedule(50);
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
                if (plainPage) {
                    // Obsidian scrolls plain page links itself; only mark the page top once it has landed.
                    const pdfViewer = resolved?.pdfViewer as PdfViewerHandle['pdfViewer'] | undefined;
                    const pageView = pdfViewer?.getPageView?.((parsed.page ?? 1) - 1);
                    if (!pdfViewer || Number(pdfViewer.currentPageNumber) !== parsed.page ||
                        pageView?.renderingState !== PDF_PAGE_RENDER_FINISHED || !pageView.div) {
                        if (++attempts >= 120) cancel();
                        else schedule(50);
                        return;
                    }
                    cancelFlash = flashPdfLandingMarker(owner, pageView.div, 0, cancel);
                    return;
                }
                if (resolved && offset) {
                    const pdfViewer = resolved.pdfViewer as PdfViewerHandle['pdfViewer'];
                    const pageNumber = targetPage ?? Number(pdfViewer.currentPageNumber);
                    targetPage = pageNumber;
                    const isTargetPageReady = (): boolean => {
                        const pageView = pdfViewer.getPageView?.(pageNumber - 1);
                        return (nativeDeferred || offsetRequested || Number(pdfViewer.currentPageNumber) === pageNumber) &&
                            pageView?.renderingState === PDF_PAGE_RENDER_FINISHED;
                    };
                    if (!isTargetPageReady()) {
                        pageReadyChecks = 0;
                        retry('commons/pdf: linked PDF page did not become ready');
                        return;
                    }
                    pageReadyChecks++;
                    if (!zoomRequested && pageReadyChecks < PDF_PAGE_STABLE_CHECKS) {
                        schedule(50);
                        return;
                    }
                    if (!zoomRequested) {
                        zoomRequested = true;
                        if (hasLinkedZoom && zoom !== undefined && (!Number.isFinite(pdfViewer.currentScale) ||
                            Math.abs(pdfViewer.currentScale - zoom) >= 0.001)) {
                            pdfViewer.currentScaleValue = String(zoom);
                            pageReadyChecks = 0;
                            if (!nativeDeferred && Number(pdfViewer.currentPageNumber) !== pageNumber) {
                                pdfViewer.currentPageNumber = pageNumber;
                            }
                            if (nativeDeferred) {
                                void preparePdfNavigationPage(view, pageNumber)?.catch((error: unknown) =>
                                    console.error('commons/pdf: rendering the zoomed destination failed', error));
                            }
                            schedule(50);
                            return;
                        }
                    }
                    if (!isTargetPageReady() || (hasLinkedZoom && zoom !== undefined &&
                        (!Number.isFinite(pdfViewer.currentScale) || Math.abs(pdfViewer.currentScale - zoom) >= 0.001))) {
                        pageReadyChecks = 0;
                        retry('commons/pdf: linked PDF view did not become ready');
                        return;
                    }
                    if (!offsetRequested) {
                        if (pageReadyChecks < PDF_PAGE_STABLE_CHECKS) {
                            schedule(50);
                            return;
                        }
                        const scrollContainer = resolved.containerEl.querySelector<HTMLElement>('.pdf-viewer-container') ?? resolved.containerEl;
                        const bounds = scrollContainer.getBoundingClientRect();
                        // Hidden tabs have no viewport; wait for activation, or cancel quietly if they stay hidden.
                        if (!bounds.width || !bounds.height) {
                            if (++attempts >= 120) cancel();
                            else schedule(50);
                            return;
                        }
                        if (!scrollToPdfViewPosition({ pdfViewer, scrollContainer }, {
                            page: pageNumber,
                            left: offset.left,
                            top: offset.top,
                            zoom: hasLinkedZoom && zoom !== undefined ? zoom : pdfViewer.currentScale,
                        })) throw new Error('PDF viewer could not restore the linked PDF offset');
                        offsetRequested = true;
                        pageReadyChecks = 0;
                        schedule(50);
                        return;
                    }
                    if (pageReadyChecks < PDF_PAGE_STABLE_CHECKS) {
                        schedule(50);
                        return;
                    }
                    if (!parsed.search && !parsed.selection && !parsed.rect && !parsed.annotation) {
                        const pageView = pdfViewer.getPageView?.(pageNumber - 1);
                        const pageEl = pageView?.div;
                        const landing = pageView ? pdfLandingFraction(pageView, offset.left, offset.top) : null;
                        if (pageEl && landing !== null) {
                            cancelFlash = flashPdfLandingMarker(owner, pageEl, landing, cancel);
                            return;
                        }
                        cancel();
                        return;
                    }
                }
                if (resolved && parsed.search && resolved.eventBus?.dispatch) {
                    // A find sent while the document is still opening is silently dropped.
                    const pdfViewer = resolved.pdfViewer as PdfViewerHandle['pdfViewer'];
                    const pageView = pdfViewer.getPageView?.(Number(pdfViewer.currentPageNumber) - 1);
                    if (pageView?.renderingState !== undefined && pageView.renderingState !== PDF_PAGE_RENDER_FINISHED) {
                        pageReadyChecks = 0;
                        retry('commons/pdf: PDF did not render before searching');
                        return;
                    }
                    if (++pageReadyChecks < PDF_PAGE_STABLE_CHECKS) {
                        schedule(50);
                        return;
                    }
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
                    if (parsed.rect) {
                        const viewer = resolved.pdfViewer as PdfViewerHandle['pdfViewer'];
                        const pageView = viewer.getPageView?.((parsed.page ?? viewer.currentPageNumber ?? 1) - 1);
                        if (pageView?.renderingState !== undefined && pageView.renderingState !== PDF_PAGE_RENDER_FINISHED) {
                            retry('commons/pdf: linked rectangle page did not finish rendering');
                            return;
                        }
                        scrollToPdfRect(resolved, subpath, { fit: true, align: 'center' });
                        if (pageView?.renderingState !== undefined && pageView.renderingState !== PDF_PAGE_RENDER_FINISHED) {
                            retry('commons/pdf: linked rectangle zoom did not finish rendering');
                            return;
                        }
                    }
                    const handle: PdfViewerHandle = {
                        pdfViewer: resolved.pdfViewer as PdfViewerHandle['pdfViewer'],
                        scrollContainer: resolved.containerEl.querySelector<HTMLElement>('.pdf-viewer-container') ?? resolved.containerEl,
                    };
                    const target = findPdfPreviewTarget(handle, subpath);
                    if (target && (target.kind === 'selection' || target.kind === 'rect' || target.kind === 'annotation')) {
                        cancelFlash = flashPdfTarget(handle, subpath, cancel);
                        // Same task as the centering, so no frame shows the view anywhere else.
                        applySelection();
                        if (parsed.note && target.section) {
                            const Event = target.section.ownerDocument.defaultView?.Event;
                            if (Event) target.section.dispatchEvent(new Event(PDF_NOTE_OPEN_EVENT, { bubbles: true }));
                            if (!cancelFlash) cancel();
                            return;
                        }
                    }
                    if (cancelFlash) return;
                }
            } catch (error) {
                console.error('commons/pdf: navigating to the linked PDF target failed', error);
                cancel();
                return;
            }
            retry('commons/pdf: linked PDF target did not become ready');
        }
        pending.set(leaf, cancel);
        schedule(0);
    };
    let disposeHook: (() => void) | null = null;
    let disposeFactory: (() => void) | null = null;
    function installViewerHook(leaf: WorkspaceLeaf, view: unknown = leaf.view): void {
        const current = viewerHooks.get(leaf);
        if (current?.view === view) return;
        current?.dispose();
        viewerHooks.delete(leaf);
        if (!isPdfView(view)) return;
        const dispose = patchPdfViewApplySubpath(view, (subpath, native) => {
            if (leaf.view !== view) return;
            pending.get(leaf)?.();
            preparedDestinations.delete(leaf);
            const parsed = parsePdfSubpath(subpath);
            if (!parsed.selection && !parsed.rect && !parsed.search && !parsed.annotation &&
                !parsed.offset) {
                // Leave plain page jumps to Obsidian; only add the landing cue.
                if (parsed.page !== undefined) handle(leaf, subpath);
                return;
            }
            focusLeafAndWindow(app, leaf);
            const preparation = parsed.page && (parsed.selection || parsed.rect || parsed.annotation || parsed.offset)
                ? preparePdfNavigationPage(view, parsed.page) : null;
            if (preparation) {
                const destination = { view, subpath };
                preparedDestinations.set(leaf, destination);
                const current = (): boolean => !disposed && leaf.view === view && preparedDestinations.get(leaf) === destination;
                const arrive = (): void => {
                    // Obsidian owns the persistent selected range, so selections still go through it once the target exists.
                    handle(leaf, subpath, parsed.selection ? () => selectPdfTextInPlace(view, native) : undefined);
                };
                void preparation.then(() => {
                    if (current()) arrive();
                }).catch((error: unknown) => {
                    if (error && typeof error === 'object' && 'name' in error &&
                        error.name === 'RenderingCancelledException') {
                        if (current() && leaf.view.containerEl.isConnected && leaf.view.containerEl.getClientRects().length > 0) {
                            arrive();
                        }
                        return;
                    }
                    console.error('commons/pdf: rendering the destination page failed', error);
                    if (parsed.selection && current()) native();
                });
            } else handle(leaf, subpath);
            return preparation ? true : undefined;
        });
        if (dispose) viewerHooks.set(leaf, { view, dispose });
    }
    const tryInstall = (): void => {
        if (disposed) return;
        disposeFactory ??= patchPdfViewFactory(app, installViewerHook);
        disposeHook ??= patchLeafSetEphemeralState(app, (leaf, subpath) => {
            installViewerHook(leaf);
            handle(leaf, subpath);
        });
        const leaves = app.workspace.getLeavesOfType('pdf');
        for (const [leaf, hook] of viewerHooks) {
            if (!leaves.includes(leaf)) {
                hook.dispose();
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
        stopLinkReuse();
        disposeHook?.();
        disposeFactory?.();
        for (const hook of viewerHooks.values()) hook.dispose();
        viewerHooks.clear();
        app.workspace.offref(layoutRef);
        app.workspace.offref(activeRef);
        for (const cancel of pending.values()) cancel();
    };
}
