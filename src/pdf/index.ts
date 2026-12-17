import type { App } from 'obsidian';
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
import { getPdfEmbedComponentFor, getPdfEmbedDocument, getPdfViewContainer, patchPdfEmbedFactory } from '../internals';
import { resolveNativePdfView, type PdfEventBus, type ResolvedPdfView } from './native';
import { hasPdfPlusBridge, resolvePdfPlusPreview, resolvePdfPlusView } from './pdf-plus-bridge';
import { parsePdfSubpath } from './pdf-plus-format';

export { isPdfView } from './native';
export type { ResolvedPdfView } from './native';
export { parsePdfSubpath, PDF_PLUS_COMPAT_VERSION } from './pdf-plus-format';
export { buildPdfSelectionSubpath } from './pdf-plus-format';
export type { PdfSubpath, PdfTextSelection } from './pdf-plus-format';
export { createPdfPreviewEnhancer, openPdfLink } from './preview-enhancer';
export type { PdfPreviewEnhancer, PdfPreviewEnhancerOptions } from './preview-enhancer';
export { registerPdfFeatureOwner, registerPdfSharedFeature } from './ownership';
export { installPdfSubpathNavigation } from './navigation';
export { installReadingPdfPreview } from './reading-preview';
export type { ReadingPdfPreviewOptions } from './reading-preview';
export { discoverPdfBacklinks, installPdfBacklinkHighlights } from './backlinks';
export type { PdfBacklinkHighlightOptions, PdfBacklinkOccurrence, PdfBacklinks, PdfBacklinkStatus } from './backlinks';

import type { PdfTextSelection } from './pdf-plus-format';

function textLayerItemAt(node: Node): HTMLElement | null {
    const element = node.nodeType === Node.ELEMENT_NODE
        ? node as Element
        : node.parentElement;
    return element?.closest<HTMLElement>('.textLayerNode[data-idx]') ?? null;
}

function textOffsetInItem(item: HTMLElement, node: Node, offset: number): number | null {
    if (!item.isConnected || !item.contains(node)) return null;
    try {
        const range = item.ownerDocument.createRange();
        range.selectNodeContents(item);
        range.setEnd(node, offset);
        return range.toString().length;
    } catch {
        return null;
    }
}

/** Capture one ordinary native-PDF text-layer selection as a PDF++-compatible range. */
export function capturePdfTextSelection(selection: Selection | null): PdfTextSelection | null {
    if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
    let range: Range;
    try {
        range = selection.getRangeAt(0);
    } catch {
        return null;
    }
    const startItem = textLayerItemAt(range.startContainer);
    const endItem = textLayerItemAt(range.endContainer);
    if (!startItem || !endItem) return null;
    const startPage = startItem.closest<HTMLElement>('.page[data-page-number]');
    const endPage = endItem.closest<HTMLElement>('.page[data-page-number]');
    if (!startPage || startPage !== endPage) return null;
    const startIndex = Number(startItem.dataset.idx);
    const endIndex = Number(endItem.dataset.idx);
    const page = Number(startPage.dataset.pageNumber);
    if (!Number.isInteger(startIndex) || !Number.isInteger(endIndex) ||
        !Number.isInteger(page) || page < 1) return null;
    const startOffset = textOffsetInItem(startItem, range.startContainer, range.startOffset);
    const endOffset = textOffsetInItem(endItem, range.endContainer, range.endOffset);
    if (startOffset === null || endOffset === null) return null;
    if (startIndex > endIndex || (startIndex === endIndex && startOffset > endOffset)) return null;
    const text = selection.toString().replace(/\s+/g, ' ').trim();
    if (!text) return null;
    return { page, range: [startIndex, startOffset, endIndex, endOffset], text };
}

const MIN_SCALE = 0.1;
const MAX_SCALE = 10;
const STYLE_ATTRIBUTE = 'data-commons-pdf-target';
const SPOTLIGHT_PAGE = 'commons-preview-spotlight-page';
const TARGET_ITEM = 'commons-preview-target-item';

interface PdfViewportLike {
    width?: number;
    height?: number;
        convertToViewportRectangle?: (rect: number[]) => number[];
        convertToViewportPoint?: (x: number, y: number) => number[];
}

interface PageViewLike {
    div?: HTMLElement;
    textLayer?: { div?: HTMLElement; textDivs?: HTMLElement[] };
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
    const win = root.ownerDocument.defaultView;
    const scrollFor = (pdfViewer: PdfJsViewerLike): HTMLElement =>
        (viewerEl.classList.contains('pdf-viewer-container') ? viewerEl : null) ??
        viewerEl.querySelector<HTMLElement>('.pdf-viewer-container') ??
        pdfViewer.container?.closest<HTMLElement>('.pdf-viewer-container') ??
        pdfViewer.container ??
        viewerEl;
    const component = getPdfEmbedComponentFor(root);
    const nativeViewer = component ? resolveNativePdfView(component)?.pdfViewer as PdfJsViewerLike | undefined : undefined;
    if (nativeViewer && typeof nativeViewer.currentScale === 'number') {
        return { pdfViewer: nativeViewer, scrollContainer: scrollFor(nativeViewer) };
    }
    const bridgeViewer = resolvePdfPlusPreview(win, viewerEl) as PdfJsViewerLike | null;
    if (bridgeViewer && typeof bridgeViewer.currentScale === 'number') {
        return { pdfViewer: bridgeViewer, scrollContainer: scrollFor(bridgeViewer) };
    }
    const resolved = component ? resolvePdfViewerForView(component) : null;
    const pdfViewer = resolved?.pdfViewer as PdfJsViewerLike | undefined;
    if (!pdfViewer || typeof pdfViewer.currentScale !== 'number') return null;
    return { pdfViewer, scrollContainer: scrollFor(pdfViewer) };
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
    readonly kind?: 'annotation' | 'selection' | 'rect' | 'page' | 'position';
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

function textPoint(element: HTMLElement, offset: number): { node: Node; offset: number } | null {
    if (!Number.isInteger(offset) || offset < 0) return null;
    const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
        const length = node.textContent?.length ?? 0;
        if (offset <= length) return { node, offset };
        offset -= length;
    }
    return null;
}

function selectionGeometry(pageView: PageViewLike, selection: readonly [number, number, number, number], indexedOnly = false): { spans: HTMLElement[]; fragments: DOMRect[] } | null {
    let [startIndex, startOffset, endIndex, endOffset] = selection;
    if (![startIndex, startOffset, endIndex, endOffset].every((value) => Number.isInteger(value) && value >= 0)) return null;
    if (startIndex > endIndex || (startIndex === endIndex && startOffset > endOffset)) {
        [startIndex, endIndex] = [endIndex, startIndex];
        [startOffset, endOffset] = [endOffset, startOffset];
    }
    const layer = pageView.textLayer?.div ?? pageView.div?.querySelector<HTMLElement>('.textLayer');
    // Text-item IDs include non-rendered items (for example line breaks), so
    // they are not offsets into either the DOM spans or textDivs.
    const items = Array.from(layer?.querySelectorAll<HTMLElement>('.textLayerNode[data-idx]') ?? []);
    if (indexedOnly && !items.length) return null;
    const spans = items.length
        ? items.filter((item) => Number(item.dataset.idx) >= startIndex && Number(item.dataset.idx) <= endIndex)
        : spansInPage(pageView).slice(startIndex, endIndex + 1);
    const first = items.length ? spans.find((item) => Number(item.dataset.idx) === startIndex) : spans[0];
    const last = items.length ? spans.find((item) => Number(item.dataset.idx) === endIndex) : spans[spans.length - 1];
    const indexed = !!pageView.textLayer?.textDivs?.length;
    const pdfPlusPresent = hasPdfPlusBridge(pageView.div?.ownerDocument.defaultView ?? null);
    if (!items.length && (pdfPlusPresent || (!indexed && (!first || !last)))) {
        const selected = layer
            ? Array.from(layer.querySelectorAll<HTMLElement>('.selected'))
            : [];
        const fragments = rectsOf(selected);
        if (fragments.length) return { spans: selected, fragments };
    }
    if (!first || !last) return null;
    try {
        const start = textPoint(first, startOffset);
        const end = textPoint(last, endOffset);
        if (!start || !end) return null;
        const range = first.ownerDocument.createRange();
        range.setStart(start.node, start.offset);
        range.setEnd(end.node, end.offset);
        const fragments = Array.from(range.getClientRects()).filter((rect) => rect.width > 1 && rect.height > 1)
            .sort((a, b) => a.top - b.top || a.left - b.left);
        return fragments.length ? { spans, fragments } : null;
    } catch {
        return null;
    }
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
export function findPdfPreviewTarget(handle: PdfViewerHandle, subpath: string, options?: { indexedSelectionOnly?: boolean }): PdfPreviewTarget | null {
    const parsed = parsePdfSubpath(subpath);
    const page = parsed.page ?? handle.pdfViewer.currentPageNumber;
    if (!page) return null;
    let pageView: PageViewLike | null = null;
    try {
        pageView = handle.pdfViewer.getPageView?.(page - 1) ?? null;
    } catch {
        return null;
    }
    const pageDiv = pageView?.div;
    if (!pageView || !pageDiv) return null;
    const spans = textSpans(pageView);

    if (parsed.annotation) {
        const section = Array.from(pageDiv.querySelectorAll<HTMLElement>('section[data-annotation-id]'))
            .find((item) => item.dataset.annotationId === parsed.annotation);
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
        const selected = selectionGeometry(pageView, parsed.selection, options?.indexedSelectionOnly);
        if (selected) {
            return { page, fragments: selected.fragments, spans: selected.spans, painted: null, section: null, fontPx: fontPxOf(selected.spans), kind: 'selection' };
        }
        if (options?.indexedSelectionOnly) return null;
    }

    if (parsed.rect) {
        const region = rectRegion(pageView, parsed.rect);
        if (region) {
            const regionSpans = spans.filter((span) => intersects(span.getBoundingClientRect(), region));
            return {
                page,
                fragments: [region],
                spans: regionSpans,
                painted: null,
                section: null,
                fontPx: fontPxOf(regionSpans),
                kind: 'rect',
                pageEl: pageDiv,
            };
        }
    }

    // Plain page links and position-only links (offset/search) preview the page
    // itself: no outline, but the page is spotlighted and shown.
    if (parsed.offset || parsed.search) {
        return { page, fragments: [], spans: [], painted: null, section: null, fontPx: null, kind: 'position', pageEl: pageDiv };
    }
    if (parsed.page) {
        return { page, fragments: [], spans: [], painted: null, section: null, fontPx: null, kind: 'page', pageEl: pageDiv };
    }
    return null;
}

function spansInPage(pageView: PageViewLike): HTMLElement[] {
    try {
        const textDivs = pageView.textLayer?.textDivs;
        if (Array.isArray(textDivs) && textDivs.length) return textDivs;
        const div = pageView.div;
        if (!div) return [];
        return Array.from(div.querySelectorAll<HTMLElement>('.textLayer > span'));
    } catch {
        return [];
    }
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
    const existing = doc.querySelector<HTMLStyleElement>(`style[${STYLE_ATTRIBUTE}]`);
    if (existing?.getAttribute('data-commons-pdf-style-version') === '2') return;
    const style = existing ?? doc.createElement('style');
    style.setAttribute(STYLE_ATTRIBUTE, '');
    style.setAttribute('data-commons-pdf-style-version', '2');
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
.commons-pdf-link-flash .commons-target-outline {
  fill: rgba(255, 208, 0, 0.35);
  animation: none;
}

.commons-pdf-rect-canvas { display: block; }
.internal-embed.pdf-embed.commons-pdf-rect-embed {
  width: var(--commons-pdf-crop-w) !important;
  height: var(--commons-pdf-crop-h) !important;
  max-width: 100%;
}
.internal-embed.pdf-embed.commons-pdf-rect-embed .pdf-toolbar { display: none !important; }

/* Previews carry their own outline; hide the yellow focus box PDF++ draws. */
.commons-pdf-preview-enhanced .annotationLayer .boundingRect {
  display: none;
}
`;
    if (!existing) (doc.head ?? doc.documentElement).appendChild(style);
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
    const lineHeight = span?.getBoundingClientRect().height ?? 0;
    return fragments.map((rect) => {
        const top = lineHeight > rect.height + 4 ? rect.bottom - lineHeight : rect.top;
        const bottom = Math.max(rect.bottom, top + 1);
        return previewLineOf({ left: rect.left, top, right: rect.right, bottom });
    });
}

/** Flash the complete linked selection, annotation or rectangle without changing zoom. */
export function flashPdfTarget(handle: PdfViewerHandle, subpath: string, onFinish: () => void): (() => void) | null {
    let target = findPdfPreviewTarget(handle, subpath);
    if ((target?.kind !== 'selection' && target?.kind !== 'rect' && target?.kind !== 'annotation') || !target.fragments.length) return null;
    centerScrollRect(handle.scrollContainer, {
        left: Math.min(...target.fragments.map((rect) => rect.left)),
        top: Math.min(...target.fragments.map((rect) => rect.top)),
        right: Math.max(...target.fragments.map((rect) => rect.right)),
        bottom: Math.max(...target.fragments.map((rect) => rect.bottom)),
    });
    target = findPdfPreviewTarget(handle, subpath);
    const page = target?.pageEl ?? target?.spans[0]?.closest<HTMLElement>('.page') ?? target?.section?.closest<HTMLElement>('.page');
    if (!target || !page) return null;
    installPdfStyles(page.ownerDocument);
    const focus = createPreviewFocus(page);
    focus.paint(target.fragments.map((rect) => previewLineOf(rect)), { scheme: 'light' });
    const element = focus.element;
    if (!element) return null;
    element.classList.add('commons-pdf-link-flash');
    if (target.kind === 'rect') element.classList.add('commons-pdf-navigation-outline');
    const animation = element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, fill: 'forwards' });
    let removed = false;
    const cleanup = (): void => {
        if (removed) return;
        removed = true;
        animation.cancel();
        focus.remove();
    };
    const finish = (): void => {
        if (removed) return;
        cleanup();
        onFinish();
    };
    animation.onfinish = finish;
    animation.oncancel = finish;
    return cleanup;
}

export { flashPdfTarget as flashPdfSelection };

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
        const current = findPdfPreviewTarget(handle, subpath) ?? target;
        const offset = parsePdfSubpath(subpath).offset;
        if (offset && current?.kind === 'position') {
            try {
                const pageView = handle.pdfViewer.getPageView?.(current.page - 1);
                const viewport = pageView?.viewport;
                const pageRect = pageView?.div?.getBoundingClientRect();
                const point = viewport?.convertToViewportPoint?.(offset.left, offset.top);
                if (pageRect && pageRect.width > 0 && pageRect.height > 0 && viewport && point?.length === 2 && point.every(Number.isFinite)) {
                    const x = pageRect.left + point[0] * (viewport.width ? pageRect.width / viewport.width : 1);
                    const y = pageRect.top + point[1] * (viewport.height ? pageRect.height / viewport.height : 1);
                    const scroller = handle.scrollContainer;
                    const bounds = scroller.getBoundingClientRect();
                    scroller.scrollLeft = Math.max(0, scroller.scrollLeft + x - bounds.left);
                    scroller.scrollTop = Math.max(0, scroller.scrollTop + y - bounds.top - bounds.height / 2);
                    return;
                }
            } catch {
                return;
            }
        }
        if (current && !current.fragments.length && current.pageEl) {
            try {
                const scroller = handle.scrollContainer;
                const page = current.pageEl.getBoundingClientRect();
                scroller.scrollTop = Math.max(0, scroller.scrollTop + page.top - scroller.getBoundingClientRect().top - 8);
            } catch {
                // Best effort.
            }
            return;
        }
        const fragments = current?.fragments;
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
            if (!parsed.annotation && !parsed.selection && !parsed.rect && !parsed.page && !parsed.offset && !parsed.search) return;
            preparePdfPreview(root);
            let previous = '';
            let stable = 0;
            for (let attempt = 0; attempt < 120; attempt++) {
                await new Promise<void>((resolve) => win.setTimeout(resolve, 25));
                if (destroyed) return;
                target = findPdfPreviewTarget(handle, subpath);
                if (!target || !scroller.clientWidth) continue;
                if ((parsed.annotation || parsed.selection || parsed.rect) && target.kind === 'page' && attempt < 119) continue;
                const sample = [scale(), scroller.clientWidth, scroller.clientHeight, scroller.scrollTop,
                    scroller.scrollLeft, target.fontPx, ...target.fragments.flatMap((rect) => [rect.left, rect.top, rect.width, rect.height])].join(',');
                stable = sample === previous ? stable + 1 : 0;
                previous = sample;
                if (stable >= (target.fontPx === null && target.section?.matches('.highlightAnnotation') ? 10 : 2)) break;
            }
            if (!target) return;
            if (options.autoReadable && (target.kind === 'annotation' || target.kind === 'selection' || target.kind === 'rect')) {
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

export function resolvePdfViewerForView(view: unknown): ResolvedPdfView | null {
    if (!view || typeof view !== 'object') return null;
    const native = resolveNativePdfView(view);
    if (native) return native;
    const containerEl = getPdfViewContainer(view);
    return containerEl ? resolvePdfPlusView(view, containerEl) : null;
}

export function scrollToPdfStart(view: ResolvedPdfView): boolean {
    try {
        const container = containerFor(view.containerEl);
        const viewer = view.pdfViewer as PdfJsViewerLike;
        const page = viewer.getPageView?.(0)?.div;
        const bounds = page?.getBoundingClientRect();
        if (!container || !bounds || bounds.width <= 0 || bounds.height <= 0) return false;
        viewer.currentPageNumber = 1;
        container.scrollTop = 0;
        return true;
    } catch {
        return false;
    }
}

export function scrollToPdfRect(view: ResolvedPdfView, subpath: string, options: { margin?: number; fit?: boolean; outline?: boolean } = {}): boolean {
    const margin = options.margin ?? 8;
    const parsed = parsePdfSubpath(subpath);
    if (!parsed.rect) return false;
    const page = parsed.page ?? 1;
    const container = containerFor(view.containerEl);
    if (!container) return false;
    const pageView = pageViewOf(view.pdfViewer, page);
    const div = pageView?.div;
    const viewport = pageView?.viewport;
    if (!div || typeof viewport?.convertToViewportRectangle !== 'function') return false;
    let mapped: unknown;
    try {
        mapped = viewport.convertToViewportRectangle([...parsed.rect]);
    } catch {
        return false;
    }
    if (!Array.isArray(mapped) || mapped.length < 4 || !mapped.slice(0, 4).every((value) => Number.isFinite(value))) return false;
    const [x1, y1, x2, y2] = mapped.slice(0, 4) as number[];
    const pageRect = div.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const viewer = view.pdfViewer as PdfJsViewerLike;
    const currentScale = viewer.currentScale;
    if (options.fit && Number.isFinite(currentScale) && currentScale > 0 && pageView) {
        const bounds = rectRegion(pageView, parsed.rect);
        if (bounds && container.clientWidth > 2 * margin && container.clientHeight > 2 * margin) {
            const fit = Math.min(10, currentScale * Math.min((container.clientWidth - 2 * margin) / bounds.width,
                (container.clientHeight - 2 * margin) / bounds.height));
            if (fit > 0 && Math.abs(fit - currentScale) > 0.01) {
                viewer.currentScale = fit;
                if (options.outline) {
                    scrollToPdfRect(view, subpath, { margin });
                    return false;
                }
                return scrollToPdfRect(view, subpath, { margin });
            }
        }
    }
    if (!(pageRect.width > 0) || !(pageRect.height > 0) || !(containerRect.width > 0) || !(containerRect.height > 0)) return false;
    const scaleX = viewport.width && viewport.width > 0 ? pageRect.width / viewport.width : 1;
    const scaleY = viewport.height && viewport.height > 0 ? pageRect.height / viewport.height : 1;
    if (options.outline) {
        Array.from(container.querySelectorAll('.commons-pdf-navigation-outline')).forEach((existing) => existing.remove());
        const outline = div.ownerDocument.createElement('div');
        outline.className = 'commons-pdf-navigation-outline';
        outline.setAttribute('aria-hidden', 'true');
        Object.assign(outline.style, {
            position: 'absolute', pointerEvents: 'none', zIndex: '5', boxSizing: 'border-box',
            border: '2px solid var(--interactive-accent, #646cff)',
            left: `${100 * Math.min(x1, x2) * scaleX / pageRect.width}%`,
            top: `${100 * Math.min(y1, y2) * scaleY / pageRect.height}%`,
            width: `${100 * Math.abs(x2 - x1) * scaleX / pageRect.width}%`,
            height: `${100 * Math.abs(y2 - y1) * scaleY / pageRect.height}%`,
        });
        const layer = div.querySelector('.canvasWrapper');
        if (!layer?.querySelector('canvas')) return false;
        layer.appendChild(outline);
    }
    const regionTop = Math.min(y1, y2) * scaleY;
    const regionLeft = pageRect.left + Math.min(x1, x2) * scaleX;
    const regionRight = pageRect.left + Math.max(x1, x2) * scaleX;
    const target = container.scrollTop + (pageRect.top - containerRect.top) + regionTop - margin;
    container.scrollTop = Math.max(0, target);
    if (regionLeft < containerRect.left + margin || regionRight > containerRect.right - margin) {
        container.scrollLeft = Math.max(0, container.scrollLeft + regionLeft - containerRect.left - margin);
    }
    return true;
}

function containerFor(containerEl: HTMLElement): HTMLElement | null {
    if (containerEl.matches('.pdf-viewer-container, .pdf-container')) return containerEl;
    return containerEl.querySelector<HTMLElement>('.pdf-viewer-container')
        ?? containerEl.closest<HTMLElement>('.pdf-viewer-container')
        ?? null;
}

function pageViewOf(pdfViewer: Record<string, unknown>, page: number): { div?: HTMLElement; viewport?: { width?: number; height?: number; convertToViewportRectangle?: (rect: number[]) => number[] } } | null {
    try {
        const getPageView = pdfViewer.getPageView as ((index: number) => { div?: HTMLElement; viewport?: PdfViewportLike } | undefined) | undefined;
        if (page < 1) return null;
        return getPageView?.call(pdfViewer, page - 1) ?? null;
    } catch {
        return null;
    }
}

/**
 * Poll until `scrollToPdfRect` succeeds or the attempt budget is exhausted.
 * Uses the owner window's timers so pop-out windows keep working while hidden.
 * Returns a cancel function.
 */
export function schedulePdfRectScroll(
    view: ResolvedPdfView,
    subpath: string,
    options: { attempts?: number; intervalMs?: number; margin?: number } = {},
): () => void {
    const attempts = options.attempts ?? 40;
    const interval = options.intervalMs ?? 50;
    const win = view.containerEl.ownerDocument.defaultView ?? undefined;
    if (!win) return () => undefined;
    let remaining = attempts;
    let cancelled = false;
    let timer = 0;
    const tick = (): void => {
        if (cancelled) return;
        let done = false;
        try {
            done = scrollToPdfRect(view, subpath, { margin: options.margin });
        } catch {
            done = false;
        }
        if (done || --remaining <= 0) return;
        timer = win.setTimeout(tick, interval);
    };
    timer = win.setTimeout(tick, 0);
    return () => {
        cancelled = true;
        win.clearTimeout(timer);
    };
}
export { patchLeafSetEphemeralState } from '../internals';

export { patchPdfEmbedFactory } from '../internals';

export function installPdfRectEmbeds(app: App): () => void {
    const cancels = new Set<() => void>();
    const restore = patchPdfEmbedFactory(app, (component) => {
        const host = component as PdfRectEmbedHost;
        if (!host?.containerEl || !host.subpath) return;
        cancels.add(applyPdfRectEmbed(host));
    });
    return () => {
        restore?.();
        for (const cancel of cancels) cancel();
        cancels.clear();
    };
}

export interface PdfRectEmbedHost {
    subpath?: string;
    containerEl: HTMLElement;
    viewer?: unknown;
}

/**
 * Crop a stock PDF embed to a `rect=` region, honoring `width=` in pixels.
 * Obsidian ignores both parameters for PDF embeds, and clipping PDF.js's own
 * viewer fights its renderer. Instead, the region is rendered once into a
 * plugin-owned canvas with PDF.js's page renderer (the same engine), sized
 * from the subpath, and shown in place of the stock viewer. Does nothing when
 * PDF++ is present. Returns a cleanup function.
 */
export function applyPdfRectEmbed(host: PdfRectEmbedHost, options: { attempts?: number; intervalMs?: number } = {}): () => void {
    const noop = (): void => undefined;
    const parsed = host.subpath ? parsePdfSubpath(host.subpath) : {};
    if (!parsed.rect) return noop;
    const win = host.containerEl.ownerDocument.defaultView;
    if (!win || hasPdfPlusBridge(win)) return noop;
    installPdfStyles(host.containerEl.ownerDocument);
    const [a1, b1, a2, b2] = parsed.rect;
    const page = parsed.page ?? 1;
    const region = {
        left: Math.min(a1, a2),
        right: Math.max(a1, a2),
        bottom: Math.min(b1, b2),
        top: Math.max(b1, b2),
    };
    const regionW = region.right - region.left;
    const regionH = region.top - region.bottom;
    if (!(regionW > 0) || !(regionH > 0)) return noop;
    const width = subpathWidth(host.subpath ?? '');
    const attempts = options.attempts ?? 200;
    const interval = options.intervalMs ?? 50;
    let cancelled = false;
    let timer = 0;
    let canvas: HTMLCanvasElement | null = null;
    let renderTask: { cancel?: () => void } | null = null;

    const cleanup = (): void => {
        cancelled = true;
        win.clearTimeout(timer);
        try { renderTask?.cancel?.(); } catch { /* ignore */ }
        canvas?.remove();
        const embed = host.containerEl.closest<HTMLElement>('.internal-embed');
        embed?.classList.remove('commons-pdf-rect-embed');
        embed?.style.removeProperty('--commons-pdf-crop-w');
        embed?.style.removeProperty('--commons-pdf-crop-h');
    };

    let running = false;
    const start = async (): Promise<boolean> => {
        if (running) return false;
        if (host.containerEl.closest('.hover-popover')) return true;
        running = true;
        const pdfDocument = getPdfEmbedDocument(host) as { getPage?: (n: number) => Promise<unknown> } | undefined;
        if (!pdfDocument || typeof pdfDocument.getPage !== 'function') { running = false; return false; }
        let pdfPage: {
            getViewport: (options: { scale: number }) => { width: number; height: number };
            render: (options: { canvasContext: CanvasRenderingContext2D; viewport: unknown; transform?: number[] }) => { promise: Promise<void>; cancel?: () => void };
        };
        try {
            pdfPage = (await pdfDocument.getPage(page)) as typeof pdfPage;
        } catch {
            running = false;
            return false;
        }
        if (cancelled || host.containerEl.closest('.hover-popover') || !pdfPage?.getViewport) { running = false; return false; }
        const base = pdfPage.getViewport({ scale: 1 });
        const pageHeightPts = base.height || 842;
        const cssW = Math.max(1, Math.round(width ?? regionW));
        const cssH = Math.max(1, Math.round(cssW * (regionH / regionW)));
        const dpr = win.devicePixelRatio || 1;
        const scale = (cssW / regionW) * dpr;
        const viewport = pdfPage.getViewport({ scale });
        // Render the whole page offscreen, then copy the region; this avoids
        // PDF.js transform-origin ambiguities across versions.
        const off = host.containerEl.ownerDocument.createElement('canvas');
        off.width = Math.max(1, Math.ceil(viewport.width));
        off.height = Math.max(1, Math.ceil(viewport.height));
        const offContext = off.getContext('2d');
        if (!offContext) return false;
        const task = (pdfPage as { render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown; annotationMode?: number }) => { promise: Promise<void>; cancel?: () => void } }).render({ canvasContext: offContext, viewport, annotationMode: 1 });
        renderTask = task;
        try {
            await task.promise;
        } catch {
            // PDF.js reports cancellation when the view re-renders; retry later.
            running = false;
            return false;
        }
        if (cancelled || host.containerEl.closest('.hover-popover')) { running = false; return true; }
        canvas = host.containerEl.ownerDocument.createElement('canvas');
        canvas.className = 'commons-pdf-rect-canvas';
        canvas.width = Math.max(1, Math.round(regionW * scale));
        canvas.height = Math.max(1, Math.round(regionH * scale));
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
        const context = canvas.getContext('2d');
        if (!context) { running = false; return false; }
        context.drawImage(
            off,
            Math.round(region.left * scale),
            Math.round((pageHeightPts - region.top) * scale),
            canvas.width,
            canvas.height,
            0,
            0,
            canvas.width,
            canvas.height,
        );
        const existing = host.containerEl.querySelector('.commons-pdf-rect-canvas');
        if (existing && existing !== canvas) existing.remove();
        canvas.dataset.rendered = String(Date.now());
        host.containerEl.appendChild(canvas);
        const embed = host.containerEl.closest<HTMLElement>('.internal-embed');
        if (embed) {
            embed.classList.add('commons-pdf-rect-embed');
            embed.style.setProperty('--commons-pdf-crop-w', `${cssW}px`);
            embed.style.setProperty('--commons-pdf-crop-h', `${cssH}px`);
        }
        return true;
    };

    const deadline = Date.now() + attempts * interval;
    const tick = (): void => {
        if (cancelled) return;
        start().then((done) => {
            if (!done && !cancelled && Date.now() < deadline) timer = win.setTimeout(tick, interval);
        }).catch(() => {
            if (!cancelled && Date.now() < deadline) timer = win.setTimeout(tick, interval);
        });
    };
    timer = win.setTimeout(tick, 0);
    return cleanup;
}

function subpathWidth(subpath: string): number | null {
    const match = /(?:^|[#&])width=(\d+(?:\.\d+)?)/.exec(subpath);
    if (!match) return null;
    const value = Number(match[1]);
    return value > 0 ? value : null;
}
