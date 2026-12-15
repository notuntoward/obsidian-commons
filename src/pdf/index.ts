// PDF preview bridge. Viewer discovery depends on PDF++ 0.40.x, whose plugin
// object can find the PDF viewer child associated with a popover element.
// Without that bridge these helpers return null and previews keep their
// native behavior. Every access is guarded because it reaches into a plugin.

import { centerScrollRect, panPreviewHorizontally } from '../geometry';
import {
    computePreviewScale,
    PREVIEW_CONTEXT_HIGHLIGHT_STRENGTH,
    markPreviewHighlights,
    createPreviewFocus,
    previewLineOf,
    type PreviewFocus,
    type PreviewLine,
} from '../preview-focus';
import { elementsXHeightRatio, perceivedFontPx as adjustPerceivedFontPx } from '../preview-focus/xheight';
import { installOutlineStyles } from '../search';

const MIN_SCALE = 0.1;
const MAX_SCALE = 10;
const STYLE_ATTRIBUTE = 'data-commons-pdf-target';
const SPOTLIGHT_PAGE = 'commons-preview-spotlight-page';
const TARGET_ITEM = 'commons-preview-target-item';

export interface PdfSubpath {
    page?: number;
    selection?: [number, number, number, number];
    annotation?: string;
    /** PDF++ rectangle in PDF user space, as PDF++ writes it (`rect=x1,y1,x2,y2`). */
    rect?: [number, number, number, number];
}

export function parsePdfSubpath(subpath: string): PdfSubpath {
    const raw = subpath.startsWith('#') ? subpath.slice(1) : subpath;
    let params: URLSearchParams;
    try {
        params = new URLSearchParams(raw);
    } catch {
        return {};
    }
    const result: PdfSubpath = {};
    const page = Number(params.get('page'));
    if (Number.isInteger(page) && page > 0) result.page = page;
    const selection = params.get('selection');
    if (selection) {
        const values = selection.split(',').map((value) => Number(value.trim()));
        if (values.length === 4 && values.every((value) => Number.isFinite(value))) {
            result.selection = values as [number, number, number, number];
        }
    }
    const annotation = params.get('annotation');
    if (annotation) result.annotation = annotation;
    const rect = params.get('rect');
    if (rect) {
        const values = rect.split(',').map((value) => Number(value.trim()));
        if (values.length === 4 && values.every((value) => Number.isFinite(value))) {
            result.rect = values as [number, number, number, number];
        }
    }
    return result;
}

interface PdfEventBus {
    on?: (name: string, handler: (event: unknown) => void) => void;
    off?: (name: string, handler: (event: unknown) => void) => void;
}

interface PdfViewportLike {
    width?: number;
    height?: number;
    convertToViewportRectangle?: (rect: number[]) => number[];
}

interface PageViewLike {
    div?: HTMLElement;
    textLayer?: { div?: HTMLElement };
    viewport?: PdfViewportLike;
}

interface PdfJsViewerLike {
    currentScale: number;
    currentScaleValue?: string;
    currentPageNumber?: number;
    container?: HTMLElement | null;
    eventBus?: PdfEventBus;
    getPageView?: (index: number) => PageViewLike | undefined;
}

interface PdfPlusLibLike {
    getPDFViewerChildAssociatedWithNode?: (node: Node) => unknown;
}

interface PdfViewerWindow extends Window {
    pdfPlus?: { lib?: PdfPlusLibLike };
}

export interface PdfViewerHandle {
    readonly pdfViewer: PdfJsViewerLike;
    readonly scrollContainer: HTMLElement;
}

function viewerElementFor(root: HTMLElement): HTMLElement | null {
    if (root.matches('.pdf-viewer-container, .pdf-container')) return root;
    return root.querySelector<HTMLElement>('.pdf-viewer-container, .pdf-container') ?? root;
}

/** Resolve the PDF.js viewer behind a preview element, or null when unavailable. */
export function resolvePdfViewer(root: HTMLElement): PdfViewerHandle | null {
    const viewerEl = viewerElementFor(root);
    if (!viewerEl) return null;
    const win = root.ownerDocument.defaultView as PdfViewerWindow | null;
    const lib = win?.pdfPlus?.lib;
    if (!lib?.getPDFViewerChildAssociatedWithNode) return null;
    try {
        const child = lib.getPDFViewerChildAssociatedWithNode(viewerEl) as
            | { pdfViewer?: { pdfViewer?: PdfJsViewerLike } }
            | null
            | undefined;
        const pdfViewer = child?.pdfViewer?.pdfViewer;
        if (!pdfViewer || typeof pdfViewer.currentScale !== 'number') return null;
        const scrollContainer =
            (viewerEl.classList.contains('pdf-viewer-container') ? viewerEl : null) ??
            viewerEl.querySelector<HTMLElement>('.pdf-viewer-container') ??
            pdfViewer.container?.closest<HTMLElement>('.pdf-viewer-container') ??
            pdfViewer.container ??
            viewerEl;
        return { pdfViewer, scrollContainer };
    } catch {
        return null;
    }
}

export interface PdfPreviewTarget {
    readonly page: number;
    /** Client-space line fragments, sorted top-left to bottom-right. */
    readonly fragments: DOMRect[];
    /** Text spans that receive the outline, when the page has a text layer. */
    readonly spans: HTMLElement[];
    /** The rendered annotation section for painted (scanned) fallback. */
    readonly painted: Element | null;
    /** The rendered annotation section, when the target is an annotation. */
    readonly section: Element | null;
    /** Rendered font size in CSS pixels, or null when no readable text exists. */
    readonly fontPx: number | null;
    /** Which subpath kind produced the target. */
    readonly kind?: 'annotation' | 'selection' | 'rect';
    /** The rendered page element, when the target is not a text span or annotation. */
    readonly pageEl?: HTMLElement | null;
}

function rectsOf(elements: Iterable<Element>): DOMRect[] {
    const rects: DOMRect[] = [];
    for (const element of elements) {
        const rect = element.getBoundingClientRect();
        if (rect.width > 1 && rect.height > 1) rects.push(rect);
    }
    return rects.sort((a, b) => a.top - b.top || a.left - b.left);
}

function annotationQuads(section: HTMLElement, bounds: DOMRect): DOMRect[] {
    const win = section.ownerDocument.defaultView;
    if (!win) return [];
    return Array.from(section.querySelectorAll('.quadrilateralsContainer rect'))
        .flatMap((rect) => {
            if (rect.parentElement?.getAttribute('clipPathUnits') !== 'objectBoundingBox') return [];
            const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((key) => Number(rect.getAttribute(key)));
            if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return [];
            return [new win.DOMRect(bounds.left + x * bounds.width, bounds.top + y * bounds.height,
                width * bounds.width, height * bounds.height)];
        }).sort((a, b) => a.top - b.top || a.left - b.left);
}

function intersects(a: DOMRect, b: DOMRect): boolean {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function median(values: number[]): number | null {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? null;
}

function textSpans(pageView: PageViewLike): HTMLElement[] {
    const layer = pageView.textLayer?.div ?? pageView.div?.querySelector<HTMLElement>('.textLayer');
    return layer ? Array.from(layer.querySelectorAll<HTMLElement>('span')) : [];
}

function fontPxOf(spans: HTMLElement[]): number | null {
    return median(
        spans
            .map((span) => Number.parseFloat(span.ownerDocument.defaultView?.getComputedStyle(span).fontSize ?? ''))
            .filter((size) => Number.isFinite(size) && size > 0),
    );
}

/**
 * Client-space rectangle for a PDF++ `rect=` subpath. PDF++ writes the region
 * in PDF user space (already normalized), so it is mapped through the page
 * view's own viewport and then scaled to the rendered page element. Returns
 * null when the page view cannot map it, so callers keep native behavior.
 */
function rectRegion(pageView: PageViewLike, rect: readonly [number, number, number, number]): DOMRect | null {
    const div = pageView.div;
    const win = div?.ownerDocument.defaultView;
    const viewport = pageView.viewport;
    if (!div || !win || typeof viewport?.convertToViewportRectangle !== 'function') return null;
    let mapped: unknown;
    try {
        mapped = viewport.convertToViewportRectangle([rect[0], rect[1], rect[2], rect[3]]);
    } catch {
        return null;
    }
    if (!Array.isArray(mapped) || mapped.length < 4 || !mapped.slice(0, 4).every((value) => Number.isFinite(value))) return null;
    const [x1, y1, x2, y2] = mapped.slice(0, 4) as number[];
    const pageRect = div.getBoundingClientRect();
    const scaleX = viewport.width && viewport.width > 0 ? pageRect.width / viewport.width : 1;
    const scaleY = viewport.height && viewport.height > 0 ? pageRect.height / viewport.height : 1;
    const width = Math.abs(x2 - x1) * scaleX;
    const height = Math.abs(y2 - y1) * scaleY;
    if (!(width > 1) || !(height > 1)) return null;
    return new win.DOMRect(pageRect.left + Math.min(x1, x2) * scaleX, pageRect.top + Math.min(y1, y2) * scaleY, width, height);
}

/** Locate the linked selection, annotation or rectangle in a rendered preview page. */
export function findPdfPreviewTarget(handle: PdfViewerHandle, subpath: string): PdfPreviewTarget | null {
    const parsed = parsePdfSubpath(subpath);
    const page = parsed.page ?? handle.pdfViewer.currentPageNumber;
    if (!page) return null;
    let pageView: PageViewLike | null = null;
    try {
        pageView = handle.pdfViewer.getPageView?.(page - 1) ?? null;
    } catch {
        return null;
    }
    if (!pageView?.div) return null;
    const spans = textSpans(pageView);

    if (parsed.annotation) {
        const id = parsed.annotation.replace(/"/g, '\\"');
        const section = pageView.div.querySelector<HTMLElement>(`section[data-annotation-id="${id}"]`);
        if (section) {
            const sectionRect = section.getBoundingClientRect();
            if (sectionRect.width > 1 && sectionRect.height > 1) {
                const quads = annotationQuads(section, sectionRect);
                const shapes = Array.from(section.querySelectorAll<SVGElement>('path, polygon, rect'));
                const paintedRects = rectsOf(shapes);
                const candidateRects = quads.length ? quads : paintedRects.length ? paintedRects : [sectionRect];
                const targetSpans = section.matches('.squareAnnotation') ? [] : spans.filter((span) => {
                    const rect = span.getBoundingClientRect();
                    return rect.width > 1 && rect.height > 1 && candidateRects.some((painted) => intersects(rect, painted));
                });
                const spanRects = rectsOf(targetSpans);
                return {
                    page,
                    fragments: quads.length || section.matches('.highlightAnnotation') || !spanRects.length ? candidateRects : spanRects,
                    spans: targetSpans,
                    painted: spanRects.length ? null : section,
                    section,
                    fontPx: fontPxOf(targetSpans),
                    kind: 'annotation',
                };
            }
        }
    }

    if (parsed.selection) {
        const selected = Array.from(
            pageView.div.querySelectorAll<HTMLElement>('.textLayer .selected, .textLayer span.selected'),
        ).filter((span, index, all) => all.indexOf(span) === index);
        const fragments = rectsOf(selected);
        if (fragments.length) {
            return { page, fragments, spans: selected, painted: null, section: null, fontPx: fontPxOf(selected), kind: 'selection' };
        }
    }

    if (parsed.rect) {
        const region = rectRegion(pageView, parsed.rect);
        if (region) {
            return {
                page,
                fragments: [region],
                spans: [],
                painted: null,
                section: null,
                fontPx: null,
                kind: 'rect',
                pageEl: pageView.div,
            };
        }
    }
    return null;
}

export interface PdfPreviewControllerOptions {
    /** Apply the readable-size zoom once when the target renders. */
    autoReadable?: boolean;
    /** Target text size in CSS pixels. */
    minReadablePx?: number;
    /** x-height ratio of the note text font; enables perceived-size matching with the note. */
    noteXHeightRatio?: number | null;
    /** Called after the controller first settles, for diagnostics. */
    onReady?: () => void;
}

export interface PdfPreviewController {
    readonly target: PdfPreviewTarget | null;
    percent(): number;
    zoom(action: 'in' | 'out' | 'reset'): { percent: number } | null;
    pan(direction: 'left' | 'right'): boolean;
    /** Re-apply zoom/outline once the popover content is rendered. */
    start(): Promise<void>;
    destroy(): void;
}

export function preparePdfPreview(root: HTMLElement): void {
    installPdfStyles(root.ownerDocument);
    root.classList.add('commons-pdf-preview-pending');
}

function installPdfStyles(doc: Document): void {
    installOutlineStyles(doc);
    if (doc.querySelector(`style[${STYLE_ATTRIBUTE}]`)) return;
    const style = doc.createElement('style');
    style.setAttribute(STYLE_ATTRIBUTE, '');
    style.textContent = `
.${SPOTLIGHT_PAGE} .annotationLayer section.highlightAnnotation:not(.${TARGET_ITEM})::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  backdrop-filter: saturate(${PREVIEW_CONTEXT_HIGHLIGHT_STRENGTH});
}
.${SPOTLIGHT_PAGE} .pdf-plus-backlink:not(.${TARGET_ITEM}) { opacity: 0.45; }
.commons-pdf-preview-pending .pdf-viewer-container,
.commons-pdf-preview-pending .pdf-container { visibility: hidden !important; opacity: 0 !important; }

/* Previews carry their own outline; hide the yellow focus box PDF++ draws. */
.commons-pdf-preview-enhanced .annotationLayer .boundingRect {
  display: none;
}
`;
    (doc.head ?? doc.documentElement).appendChild(style);
}

function clampScale(value: number): number {
    return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

/**
 * PDF text spans report their glyph rect, which sits inside the line box that
 * the page pins to a baseline. Use the nearer line edge so the drawn line sits
 * on the baseline (does not overlap text) and the joined outline spans the
 * whole line.
 */
function linesOf(fragments: readonly DOMRect[], span?: HTMLElement | null): PreviewLine[] {
    const lineHeight = span?.parentElement ? span.parentElement.getBoundingClientRect().height : 0;
    return fragments.map((rect) => {
        const top = lineHeight > rect.height + 4 ? rect.bottom - lineHeight : rect.top;
        const bottom = Math.max(rect.bottom, top + 1);
        return previewLineOf({ left: rect.left, top, right: rect.right, bottom });
    });
}

/**
 * Creates a per-preview controller. Returns null when PDF++ or the PDF viewer
 * is unavailable, so previews without that bridge keep native behavior.
 */
export function createPdfPreviewController(
    root: HTMLElement,
    subpath: string,
    options: PdfPreviewControllerOptions = {},
): PdfPreviewController | null {
    const resolved = resolvePdfViewer(root);
    if (!resolved) return null;
    const handle: PdfViewerHandle = resolved;
    const doc = root.ownerDocument;
    installPdfStyles(doc);
    let target: PdfPreviewTarget | null = null;
    let focus: PreviewFocus | null = null;
    let spotlightPage: HTMLElement | null = null;
    let baseScale = handle.pdfViewer.currentScale;
    let destroyed = false;
    let applying = false;
    let scaleRevision = 0;
    let initial = true;
    let started = false;
    const releases: Array<() => void> = [];

    const scale = (): number => handle.pdfViewer.currentScale;

    function clearFocus(): void {
        focus?.clear();
    }

    function intersectsPage(a: DOMRect, b: DOMRect): boolean {
        return intersects(a, b);
    }

    function applySpotlight(page: HTMLElement | null): void {
        if (spotlightPage && spotlightPage !== page) spotlightPage.classList.remove(SPOTLIGHT_PAGE);
        spotlightPage = page;
        if (!page || !target) {
            page?.classList.remove(SPOTLIGHT_PAGE);
            return;
        }
        const candidates = Array.from(page.querySelectorAll<HTMLElement>('section[data-annotation-id], .pdf-plus-backlink'));
        const fragments = target.fragments;
        const section = target.section;
        const spotlight = markPreviewHighlights(candidates, TARGET_ITEM, (element) =>
            section ? element === section : fragments.some((rect) => intersectsPage(element.getBoundingClientRect(), rect)));
        page.classList.toggle(SPOTLIGHT_PAGE, spotlight);
    }

    function decorate(): void {
        clearFocus();
        if (!target) {
            applySpotlight(null);
            return;
        }
        const page = (target.pageEl ?? target.spans[0]?.closest<HTMLElement>('.page') ?? target.section?.closest<HTMLElement>('.page') ?? (target.painted?.instanceOf(HTMLElement) ? target.painted.closest<HTMLElement>('.page') : null)) ?? null;
        applySpotlight(page);
        const lines = linesOf(target.fragments, target.section ? null : target.spans[0]);
        if (target.spans.length) {
            if (!page) return;
            focus ??= createPreviewFocus(page);
            focus.paint(lines, { scheme: 'light' });
            return;
        }
        if (target.painted) {
            // Scanned pages have no text layer: outline the painted annotation
            // fragments themselves, keeping the annotation's own colors.
            if (!page) return;
            focus ??= createPreviewFocus(page);
            focus.paint(target.fragments.map((fragment) => previewLineOf(fragment)), { scheme: 'light' });
            return;
        }
        if (target.kind === 'rect') {
            // A rectangle link targets a page region, not text: outline the
            // region itself so the preview shows what the link points at.
            if (!page) return;
            focus ??= createPreviewFocus(page);
            focus.paint(target.fragments.map((fragment) => previewLineOf(fragment)), { scheme: 'light' });
        }
    }

    function recenterFirst(): void {
        const fragments = findPdfPreviewTarget(handle, subpath)?.fragments;
        if (!fragments?.length) return;
        const bounds = {
            left: Math.min(...fragments.map((rect) => rect.left)),
            top: Math.min(...fragments.map((rect) => rect.top)),
            right: Math.max(...fragments.map((rect) => rect.right)),
            bottom: Math.max(...fragments.map((rect) => rect.bottom)),
        };
        try {
            centerScrollRect(handle.scrollContainer, bounds);
        } catch {
            // Scrolling is best-effort; the target may have been unmounted.
        }
    }

    async function waitForRender(page: number): Promise<void> {
        const bus = handle.pdfViewer.eventBus;
        if (!bus?.on || !bus.off) {
            await new Promise((resolve) => doc.defaultView?.setTimeout(resolve, 120));
            return;
        }
        await new Promise<void>((resolve) => {
            let timer = 0;
            const finish = (): void => {
                if (timer) doc.defaultView?.clearTimeout(timer);
                bus.off?.('textlayerrendered', onEvent);
                bus.off?.('pagerendered', onEvent);
                resolve();
            };
            const onEvent = (event: unknown): void => {
                const number = (event as { pageNumber?: number } | null)?.pageNumber;
                if (number === undefined || number === page) finish();
            };
            bus.on?.('textlayerrendered', onEvent);
            bus.on?.('pagerendered', onEvent);
            timer = doc.defaultView?.setTimeout(finish, 500) ?? 0;
        });
    }

    async function applyScale(value: number, recenterAfter: boolean): Promise<void> {
        const next = clampScale(value);
        if (Math.abs(next - scale()) < 0.0005) {
            if (recenterAfter) recenterFirst();
            return;
        }
        const revision = ++scaleRevision;
        applying = true;
        try {
            handle.pdfViewer.currentScale = next;
        } catch {
            applying = false;
            return;
        }
        if (recenterAfter) recenterFirst();
        await waitForRender(target?.page ?? 1);
        if (revision !== scaleRevision) return;
        applying = false;
        if (destroyed) return;
        target = findPdfPreviewTarget(handle, subpath) ?? target;
        decorate();
    }

    async function start(): Promise<void> {
        const win = doc.defaultView;
        if (destroyed || started || !win) return;
        started = true;
        const parsed = parsePdfSubpath(subpath);
        const scroller = handle.scrollContainer;
        try {
            if (!parsed.annotation && !parsed.selection && !parsed.rect) return;
            preparePdfPreview(root);
            let previous = '';
            let stable = 0;
            for (let attempt = 0; attempt < 120; attempt++) {
                await new Promise<void>((resolve) => win.setTimeout(resolve, 25));
                if (destroyed) return;
                target = findPdfPreviewTarget(handle, subpath);
                if (!target || !scroller.clientWidth) continue;
                const sample = [scale(), scroller.clientWidth, scroller.clientHeight, scroller.scrollTop,
                    scroller.scrollLeft, target.fontPx, ...target.fragments.flatMap((rect) => [rect.left, rect.top, rect.width, rect.height])].join(',');
                stable = sample === previous ? stable + 1 : 0;
                previous = sample;
                if (stable >= (target.fontPx === null && target.section?.matches('.highlightAnnotation') ? 10 : 2)) break;
            }
            if (!target) return;
            if (options.autoReadable) {
                const current = scale();
                const region = target.kind === 'rect';
                const pageWidth = target.section?.closest('.page')?.getBoundingClientRect().width;
                const targetRatio = elementsXHeightRatio(target.spans);
                const perceived = target.fontPx === null ? null
                    : adjustPerceivedFontPx(target.fontPx, targetRatio, options.noteXHeightRatio ?? null);
                const factor = computePreviewScale({ lines: linesOf(target.fragments), fontPx: perceived }, {
                    minReadablePx: options.minReadablePx ?? 11,
                    viewportWidth: scroller.clientWidth,
                    fitWholeWidth: Boolean(target.section) || region,
                    widthRatio: target.section || region ? 0.98 : undefined,
                    ...(target.section && pageWidth ? { minimumFactor: Math.min(1, scroller.clientWidth / pageWidth) } : {}),
                    ...((target.section && target.fontPx === null) || region
                        ? { viewportHeight: scroller.clientHeight, maxGrow: MAX_SCALE / current }
                        : {}),
                });
                baseScale = clampScale(current * factor);
                await applyScale(baseScale, false);
            }
            if (destroyed) return;
            target = findPdfPreviewTarget(handle, subpath) ?? target;
            decorate();
            recenterFirst();
            root.classList.add('commons-pdf-preview-enhanced');
        } finally {
            initial = false;
            root.classList.remove('commons-pdf-preview-pending');
            if (!destroyed) options.onReady?.();
        }
    }

    const bus = handle.pdfViewer.eventBus;
    const onRender = (event: unknown): void => {
        if (destroyed || applying || initial) return;
        const number = (event as { pageNumber?: number } | null)?.pageNumber;
        if (number !== undefined && number !== target?.page) return;
        target = findPdfPreviewTarget(handle, subpath) ?? target;
        decorate();
    };
    if (bus?.on) {
        bus.on('textlayerrendered', onRender);
        bus.on('pagerendered', onRender);
        releases.push(() => bus.off?.('textlayerrendered', onRender));
        releases.push(() => bus.off?.('pagerendered', onRender));
    }

    return {
        get target() {
            return target;
        },
        percent: () => Math.round(scale() * 100),
        zoom(action) {
            if (destroyed) return null;
            const next = action === 'reset'
                ? baseScale
                : clampScale(scale() * (action === 'in' ? 1.15 : 1 / 1.15));
            void applyScale(next, true);
            return { percent: Math.round(next * 100) };
        },
        pan(direction) {
            if (destroyed) return false;
            return panPreviewHorizontally(handle.scrollContainer, direction);
        },
        start,
        destroy() {
            if (destroyed) return;
            destroyed = true;
            root.classList.remove('commons-pdf-preview-enhanced', 'commons-pdf-preview-pending');
            for (const release of releases.splice(0)) release();
            clearFocus();
            focus?.remove();
            focus = null;
            spotlightPage?.classList.remove(SPOTLIGHT_PAGE);
            for (const element of Array.from(spotlightPage?.querySelectorAll(`.${TARGET_ITEM}`) ?? [])) element.classList.remove(TARGET_ITEM);
            spotlightPage = null;
        },
    };
}

/** Structural view shape used to resolve an Obsidian PDF tab through PDF++ or native fields. */
interface PdfViewShape {
    getViewType?: () => string;
    file?: { extension?: string };
    contentEl?: HTMLElement;
    containerEl?: HTMLElement;
    viewer?: Record<string, unknown>;
    child?: Record<string, unknown>;
    pdfViewer?: Record<string, unknown>;
}

export interface ResolvedPdfView {
    pdfViewer: Record<string, unknown> & { currentScale?: number; eventBus?: PdfEventBus };
    pdfDocument: Record<string, unknown>;
    eventBus?: PdfEventBus;
    containerEl: HTMLElement;
}

export function isPdfView(view: unknown): boolean {
    if (!view || typeof view !== 'object') return false;
    const candidate = view as PdfViewShape;
    if (typeof candidate.getViewType === 'function') return candidate.getViewType() === 'pdf';
    if (candidate.file && typeof candidate.file.extension === 'string') {
        return candidate.file.extension.toLowerCase() === 'pdf';
    }
    return Boolean(candidate.viewer || candidate.pdfViewer || candidate.child);
}

/**
 * Resolve a PDF viewpoint from an Obsidian view. PDF++ provides the reliable
 * path; native traversal covers stock PDF views. Undocumented reads stay in
 * this module behind guards.
 */
export function resolvePdfViewerForView(view: unknown): ResolvedPdfView | null {
    if (!view || typeof view !== 'object') return null;
    const candidate = view as PdfViewShape;
    const containerEl =
        candidate.contentEl ??
        candidate.containerEl ??
        (candidate.viewer?.child as { containerEl?: HTMLElement } | undefined)?.containerEl ??
        (candidate.viewer as { containerEl?: HTMLElement } | undefined)?.containerEl;
    if (!containerEl) return null;
    const win = containerEl.ownerDocument.defaultView as PdfViewerWindow | null;
    const container: HTMLElement = containerEl;
    try {
        const lib = win?.pdfPlus?.lib as
            | {
                getPDFViewer?: (target: unknown) => Record<string, unknown> | undefined;
                getPDFViewerChild?: (target: unknown) => Record<string, unknown> | undefined;
                getPDFDocument?: (target: unknown) => Record<string, unknown> | undefined;
            }
            | undefined;
        const child = lib?.getPDFViewerChild?.(candidate);
        const pdfViewer = lib?.getPDFViewer?.(candidate) ?? (child?.pdfViewer as Record<string, unknown> | undefined);
        const pdfDocument =
            (child?.pdfDocument as Record<string, unknown> | undefined) ??
            (pdfViewer?.pdfDocument as Record<string, unknown> | undefined) ??
            lib?.getPDFDocument?.(candidate);
        if (pdfViewer && pdfDocument) {
            return {
                pdfViewer,
                pdfDocument,
                eventBus: pdfViewer.eventBus as PdfEventBus | undefined,
                containerEl: container,
            };
        }
    } catch {
        // Fall through to native traversal.
    }
    const child = (candidate.viewer?.child ?? candidate.child) as Record<string, unknown> | undefined;
    const candidates = [
        (child?.pdfViewer as Record<string, unknown> | undefined)?.pdfViewer,
        child?.pdfViewer,
        candidate.viewer?.pdfViewer,
        candidate.pdfViewer?.pdfViewer,
        candidate.pdfViewer,
        candidate.viewer,
    ].filter((value): value is Record<string, unknown> => Boolean(value && typeof value === 'object'));
    for (const pdfViewer of candidates) {
        const pdfDocument = (pdfViewer.pdfDocument ?? child?.pdfDocument ?? candidate.viewer?.pdfDocument) as
            | Record<string, unknown>
            | undefined;
        if (pdfDocument && typeof pdfDocument.numPages === 'number') {
            return {
                pdfViewer: pdfViewer,
                pdfDocument,
                eventBus: (pdfViewer.eventBus ?? child?.eventBus) as PdfEventBus | undefined,
                containerEl: container,
            };
        }
    }
    if (child && typeof child.getPage === 'function') {
        return {
            pdfViewer: child,
            pdfDocument: (child.pdfDocument ?? child) as Record<string, unknown>,
            eventBus: child.eventBus as PdfEventBus | undefined,
            containerEl: container,
        };
    }
    return null;
}
