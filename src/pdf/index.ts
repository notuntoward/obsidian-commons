import { loadPdfJs, MarkdownRenderChild, Notice, setIcon } from 'obsidian';
import type { App, EventRef, TFile } from 'obsidian';
import { editorViewOf } from '../editor';
import { findLinks } from '../links/syntax';
import { getHighlightColor, HIGHLIGHT_PALETTE } from '../color';
import { centerScrollRect, panPreviewHorizontally, USER_SCROLL_EVENT } from '../geometry';
import {
    computePreviewScale,
    PREVIEW_MAX_SCALE as MAX_SCALE,
    PREVIEW_MIN_SCALE as MIN_SCALE,
    PREVIEW_CONTEXT_HIGHLIGHT_STRENGTH,
    markPreviewHighlights,
    createPreviewFocus,
    flashPreviewFocus,
    previewLineOf,
    type PreviewFocus,
    type PreviewLine,
} from '../preview-focus';
import { elementsXHeightRatio, perceivedFontPx as adjustPerceivedFontPx } from '../preview-focus/xheight';
import { installOutlineStyles } from '../search';
import { setTimeoutIn } from '../windows';
import { getOpenWindows, openPreviewFile } from '../workspace';
import { observeAreaEmbedSize } from '../links/embed-size';
import { getPdfEmbedComponentFor, getPdfEmbedDocument, getPdfViewContainer, patchPdfEmbedFactory, rememberPdfEmbedComponent, suppressPdfAnnotationHighlight } from '../internals';
import { resolveNativePdfView, type PdfEventBus, type ResolvedPdfView } from './native';
import { hasPdfPlusBridge, resolvePdfPlusPreview, resolvePdfPlusView } from './pdf-plus-bridge';
import { buildPdfRectSubpath, parsePdfSubpath, pdfSubpathAnnotationIds } from './pdf-plus-format';
import type { PdfViewPosition } from './pdf-plus-format';
import {
    annotationQuadsFromSection,
    annotationDataToInk,
    buildPdfInkOutline,
    inflateDomRect,
    isPdfMarkupSection,
    pdfAnnotationKindForSection,
    pdfTextLineBoxes,
} from './annotations';
import { findPdfInkGroup, type PdfInkAnnotation } from './ink-groups';

export { isPdfView } from './native';
export { isPdfPlusLoaded } from './pdf-plus-bridge';
export { getPdfAnnotationText as readPdfAnnotationText } from '../internals';
export { revealPdfOutlinePage, setPdfOutlineCurrent, setPdfSidebarView } from '../internals';
export type { ResolvedPdfView } from './native';
export { parsePdfSubpath, PDF_PLUS_COMPAT_VERSION, pdfSubpathAnnotationIds } from './pdf-plus-format';
export { buildPdfAnnotationSubpath, buildPdfNoteSubpath, buildPdfPageSubpath, buildPdfRectSubpath, buildPdfSelectionSubpath, buildPdfViewSubpath } from './pdf-plus-format';
export type { PdfSubpath, PdfTextSelection, PdfViewPosition } from './pdf-plus-format';
export {
    buildPdfInkOutline, isDeletablePdfAnnotationSubtype, pdfAnnotationKindForSection, pdfAnnotationSectionHit,
    pdfInkOutlineForIds, pdfTextLineBoxes, queryPdfAnnotationSections, PDF_ANNOTATION_SUBTYPES,
} from './annotations';
export { coverInkBoxes, groupPdfInk, inkGroupOutlinePath, isHighlighterInk, unionBox } from './ink-groups';
export { inkColorNameForColor, inkStrokeFromPdfAnnotation } from './ink-data';
export type { PdfInkAnnotation } from './ink-groups';
export { createPdfPreviewEnhancer, openPdfLink } from './preview-enhancer';
export type { PdfPreviewEnhancer, PdfPreviewEnhancerOptions } from './preview-enhancer';
export { registerPdfFeatureOwner, registerPdfSharedFeature } from './ownership';
export { installPdfSubpathNavigation, PDF_NOTE_OPEN_EVENT } from './navigation';
export { readPdfOutlineLinks, readPdfOutlineLinkForElement, readPdfOutlineTree } from './outline';
export type { PdfOutlineLink, PdfOutlineNode, PdfOutlineTarget } from './outline';
export { buildPdfOutline, inferHeadingsFromTextPages, inferPdfOutlineHeadings, normalizeNumberedPdfOutline } from './outline-repair';
export type { PdfOutlineBuildResult, PdfTextItemLike, PdfTextPage } from './outline-repair';
export { installReadingPdfPreview } from './reading-preview';
export type { ReadingPdfPreviewOptions } from './reading-preview';
export { discoverPdfBacklinks, installPdfBacklinkHighlights, pdfBacklinkOccurrenceForElement, pdfNativeHighlightsAtPoint } from './backlinks';
export { findPdfFigureBlocks, findPdfFigureBlocksAsync, findPdfImageBlocks, findPdfTextBlock, PDFJS_FIGURE_OPS, PDFJS_IMAGE_OPS, findPdfTextBlocks, pdfTextBlockAnchor } from './text-blocks';
export type { PdfImageOps, PdfOperatorList, PdfTextBlock, PdfTextRun } from './text-blocks';
export type { PdfBacklinkHighlightOptions, PdfBacklinkOccurrence, PdfBacklinks, PdfBacklinkStatus, PdfHighlightActionTarget } from './backlinks';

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

const STYLE_ATTRIBUTE = 'data-commons-pdf-target';
const SPOTLIGHT_PAGE = 'commons-preview-spotlight-page';
const TARGET_ITEM = 'commons-preview-target-item';
const LANDING_MARKER = 'commons-pdf-landing-marker';

interface PdfViewportLike {
    width?: number;
    height?: number;
        convertToViewportRectangle?: (rect: number[]) => number[];
        convertToViewportPoint?: (x: number, y: number) => number[];
    convertToPdfPoint?: (x: number, y: number) => number[];
}

interface PageViewLike {
    div?: HTMLElement;
    textLayer?: { div?: HTMLElement; textDivs?: HTMLElement[] };
    viewport?: PdfViewportLike;
    renderingState?: number;
}

interface PdfJsViewerLike {
    currentScale: number;
    currentScaleValue?: string;
    currentPageNumber?: number;
    container?: HTMLElement | null;
    pdfDocument?: { numPages?: number };
    eventBus?: PdfEventBus;
    getPageView?: (index: number) => PageViewLike | undefined;
}

export interface PdfViewerHandle {
    readonly pdfViewer: PdfJsViewerLike;
    readonly scrollContainer: HTMLElement;
}

/** Capture the first visible PDF page, which can precede PDF.js's current page. */
export function capturePdfViewPosition(handle: PdfViewerHandle): PdfViewPosition | null {
    let page = handle.pdfViewer.currentPageNumber;
    const zoom = handle.pdfViewer.currentScale;
    if (!Number.isInteger(page) || !page || !Number.isFinite(zoom) || zoom <= 0) return null;
    const scrollRect = handle.scrollContainer.getBoundingClientRect();
    const firstVisible = Array.from(handle.scrollContainer.querySelectorAll<HTMLElement>('.page[data-page-number]'))
        .find((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && intersects(rect, scrollRect);
        });
    const firstPage = Number(firstVisible?.dataset.pageNumber);
    if (Number.isInteger(firstPage) && firstPage > 0) page = firstPage;

    let pageView: PageViewLike | undefined;
    try {
        pageView = handle.pdfViewer.getPageView?.(page - 1);
    } catch {
        return null;
    }
    const element = pageView?.div;
    const viewport = pageView?.viewport;
    if (!element || !viewport?.width || !viewport.height || !viewport.convertToPdfPoint) return null;

    const pageRect = element.getBoundingClientRect();
    const pageLeft = pageRect.left + element.clientLeft;
    const pageTop = pageRect.top + element.clientTop;
    const pageWidth = element.clientWidth || pageRect.width;
    const pageHeight = element.clientHeight || pageRect.height;
    const scrollLeft = scrollRect.left + handle.scrollContainer.clientLeft;
    const scrollTop = scrollRect.top + handle.scrollContainer.clientTop;
    const scrollRight = scrollLeft + (handle.scrollContainer.clientWidth || scrollRect.width);
    const scrollBottom = scrollTop + (handle.scrollContainer.clientHeight || scrollRect.height);
    const visibleLeft = Math.max(pageLeft, scrollLeft);
    const visibleTop = Math.max(pageTop, scrollTop);
    if (!(pageWidth > 0) || !(pageHeight > 0) ||
        visibleLeft >= Math.min(pageLeft + pageWidth, scrollRight) ||
        visibleTop >= Math.min(pageTop + pageHeight, scrollBottom)) return null;

    const x = Math.min(viewport.width, (visibleLeft - pageLeft) * viewport.width / pageWidth);
    const y = Math.min(viewport.height, (visibleTop - pageTop) * viewport.height / pageHeight);
    let point: number[];
    try {
        point = viewport.convertToPdfPoint(x, y);
    } catch {
        return null;
    }
    if (point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;
    return { page, left: point[0], top: point[1], zoom };
}

/** Scroll to a PDF user-space point at the top-left of the visible page viewport. */
export function scrollToPdfViewPosition(handle: PdfViewerHandle, position: PdfViewPosition): boolean {
    const { page, left, top } = position;
    if (!Number.isInteger(page) || page < 1 || !Number.isFinite(left) || !Number.isFinite(top)) return false;
    let pageView: PageViewLike | undefined;
    try {
        pageView = handle.pdfViewer.getPageView?.(page - 1);
    } catch {
        return false;
    }
    const element = pageView?.div;
    const viewport = pageView?.viewport;
    if (!element || !viewport?.width || !viewport.height || !viewport.convertToViewportPoint) return false;
    let point: number[];
    try {
        point = viewport.convertToViewportPoint(left, top);
    } catch {
        return false;
    }
    if (point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return false;

    const pageRect = element.getBoundingClientRect();
    const scrollRect = handle.scrollContainer.getBoundingClientRect();
    const pageWidth = element.clientWidth || pageRect.width;
    const pageHeight = element.clientHeight || pageRect.height;
    if (!(pageWidth > 0) || !(pageHeight > 0) || !(scrollRect.width > 0) || !(scrollRect.height > 0)) return false;
    const visibleLeft = scrollRect.left + handle.scrollContainer.clientLeft;
    const visibleTop = scrollRect.top + handle.scrollContainer.clientTop;
    const pointLeft = pageRect.left + element.clientLeft + point[0] * pageWidth / viewport.width;
    const pointTop = pageRect.top + element.clientTop + point[1] * pageHeight / viewport.height;
    handle.scrollContainer.scrollLeft = Math.max(0, handle.scrollContainer.scrollLeft + pointLeft - visibleLeft);
    handle.scrollContainer.scrollTop = Math.max(0, handle.scrollContainer.scrollTop + pointTop - visibleTop);
    return true;
}

/** Map rendered selection fragments into PDF user-space quadrilaterals. */
export function capturePdfAnnotationGeometry(
    pageElement: HTMLElement,
    viewport: Required<Pick<PdfViewportLike, 'width' | 'height' | 'convertToPdfPoint'>>,
    clientRects: readonly Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>[],
): { rect: [number, number, number, number]; quads: number[] } | null {
    const page = Number(pageElement.dataset.pageNumber);
    const { width, height } = viewport;
    if (!Number.isInteger(page) || page < 1 ||
        !Number.isFinite(width) || width <= 0 ||
        !Number.isFinite(height) || height <= 0) return null;

    const bounds = pageElement.getBoundingClientRect();
    const pageLeft = bounds.left + pageElement.clientLeft;
    const pageTop = bounds.top + pageElement.clientTop;
    const pageWidth = pageElement.clientWidth || bounds.width;
    const pageHeight = pageElement.clientHeight || bounds.height;
    if (!(pageWidth > 0) || !(pageHeight > 0)) return null;
    const pageRight = pageLeft + pageWidth;
    const pageBottom = pageTop + pageHeight;
    const toViewportPoint = (x: number, y: number): [number, number] => [
        (x - pageLeft) * width / pageWidth,
        (y - pageTop) * height / pageHeight,
    ];
    const points: number[][] = [];
    try {
        for (const clientRect of clientRects) {
            if (![clientRect.left, clientRect.top, clientRect.right, clientRect.bottom].every(Number.isFinite)) return null;
            const left = Math.max(pageLeft, Math.min(clientRect.left, clientRect.right));
            const top = Math.max(pageTop, Math.min(clientRect.top, clientRect.bottom));
            const right = Math.min(pageRight, Math.max(clientRect.left, clientRect.right));
            const bottom = Math.min(pageBottom, Math.max(clientRect.top, clientRect.bottom));
            if (!(right > left) || !(bottom > top)) return null;
            const corners = [
                toViewportPoint(left, top), toViewportPoint(right, top),
                toViewportPoint(left, bottom), toViewportPoint(right, bottom),
            ];
            points.push(...corners.map(([x, y]) => viewport.convertToPdfPoint(x, y)));
        }
    } catch {
        return null;
    }
    if (!points.length || points.some((point) => point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1]))) return null;
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return {
        rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        quads: points.flatMap(([x, y]) => [x, y]),
    };
}

/** Build a PDF++ rectangle link from a client-space rectangle on one rendered page. */
export function capturePdfRectSubpath(
    pageElement: HTMLElement,
    viewport: Required<Pick<PdfViewportLike, 'width' | 'height' | 'convertToPdfPoint'>>,
    clientRect: Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>,
): string | null {
    const geometry = capturePdfAnnotationGeometry(pageElement, viewport, [clientRect]);
    if (!geometry) return null;
    const [left, bottom, right, top] = geometry.rect.map(Math.round);
    return buildPdfRectSubpath(Number(pageElement.dataset.pageNumber), [left, bottom, right, top]);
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
    /** Every rendered section participating in a drawing link. */
    readonly sections?: Element[];
    /** Page-local outline path for drawings, replacing the per-line outline. */
    readonly outlinePath?: string;
    /** Rendered font size in CSS pixels, or null when no readable text exists. */
    readonly fontPx: number | null;
    /** Which subpath kind produced the target. */
    readonly kind?: 'annotation' | 'selection' | 'rect' | 'page' | 'position';
    /** The rendered page element, when the target is not a text span or annotation. */
    readonly pageEl?: HTMLElement | null;
    /** For page and offset links, the linked line as a fraction of page height from the top. */
    readonly landing?: number;
}

function rectsOf(elements: Iterable<Element>): DOMRect[] {
    const rects: DOMRect[] = [];
    for (const element of elements) {
        const rect = element.getBoundingClientRect();
        if (rect.width > 1 && rect.height > 1) rects.push(rect);
    }
    return rects.sort((a, b) => a.top - b.top || a.left - b.left);
}

function boxToDomRect(box: { left: number; top: number; right: number; bottom: number }, doc: Document): DOMRect {
    const win = doc.defaultView;
    if (win?.DOMRect) return new win.DOMRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
    return {
        left: box.left, top: box.top, right: box.right, bottom: box.bottom,
        width: box.right - box.left, height: box.bottom - box.top, x: box.left, y: box.top,
        toJSON: () => ({}),
    };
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

function selectionGeometry(pageView: PageViewLike, selection: readonly [number, number, number, number], indexedOnly = false): { spans: HTMLElement[]; fragments: DOMRect[]; range?: Range } | null {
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
        return fragments.length ? { spans, fragments, range } : null;
    } catch {
        return null;
    }
}

export function readPdfBacklinkSelectionText(view: unknown, subpath: string): string | null {
    const parsed = parsePdfSubpath(subpath);
    const resolved = resolvePdfViewerForView(view);
    if (!parsed.page || !parsed.selection || !resolved) return null;
    const viewer = resolved.pdfViewer as PdfJsViewerLike;
    const page = viewer.getPageView?.(parsed.page - 1);
    return page ? selectionGeometry(page, parsed.selection, true)?.range?.toString() ?? null : null;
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
export function findPdfPreviewTarget(handle: PdfViewerHandle, subpath: string, options?: { indexedSelectionOnly?: boolean; requireAllAnnotations?: boolean }): PdfPreviewTarget | null {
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

    const annotationIds = pdfSubpathAnnotationIds(parsed);
    if (annotationIds.length) {
        const rendered = Array.from(pageDiv.querySelectorAll<HTMLElement>('section[data-annotation-id]'))
            .filter((item) => annotationIds.includes(item.dataset.annotationId ?? ''));
        const sections = annotationIds.flatMap((id) =>
            rendered.filter((item) => item.dataset.annotationId === id)).filter((item, index, list) => list.indexOf(item) === index);
        if (options?.requireAllAnnotations &&
            annotationIds.some((id) => !sections.some((item) => item.dataset.annotationId === id))) return null;
        const section = sections[0];
        if (section) {
            const kind = pdfAnnotationKindForSection(section);
            if (parsed.strokes?.length || kind === 'drawing') {
                const pageRect = pageDiv.getBoundingClientRect();
                const outline = buildPdfInkOutline(sections, {
                    origin: { left: pageRect.left, top: pageRect.top },
                    lineBoxes: pdfTextLineBoxes(pageDiv),
                    page: pageDiv,
                });
                if (outline?.boxes.length) {
                    const fragments = outline.boxes.map((box) => boxToDomRect(box, pageDiv.ownerDocument));
                    const text = spans.flatMap((span) => {
                        const rect = span.getBoundingClientRect();
                        return span.childElementCount === 0 && span.textContent?.trim() && rect.width > 1 && rect.height > 1
                            ? [{ span, rect }] : [];
                    });
                    const overlapping = text.filter(({ rect }) => fragments.some((fragment) => intersects(rect, fragment)));
                    const context = (overlapping.length ? overlapping : text).map(({ span }) => span);
                    return {
                        page,
                        fragments,
                        spans: context,
                        painted: null,
                        section,
                        sections,
                        outlinePath: outline.path,
                        fontPx: fontPxOf(context),
                        kind: 'annotation',
                    };
                }
            }
            if (kind === 'textbox') {
                const sectionRect = section.getBoundingClientRect();
                if (sectionRect.width > 1 && sectionRect.height > 1) {
                    return {
                        page,
                        fragments: [inflateDomRect(sectionRect, 4)],
                        spans: [],
                        painted: section,
                        section,
                        sections,
                        fontPx: null,
                        kind: 'annotation',
                    };
                }
            }
            const sectionRect = section.getBoundingClientRect();
            if (sectionRect.width > 1 && sectionRect.height > 1) {
                const quads = annotationQuadsFromSection(section, sectionRect);
                const shapes = Array.from(section.querySelectorAll<SVGElement>('path, polygon, rect, polyline, line, ellipse, circle'));
                const paintedRects = rectsOf(shapes);
                const candidateRects = quads.length ? quads : paintedRects.length ? paintedRects : [sectionRect];
                const markup = isPdfMarkupSection(section);
                const targetSpans = kind !== null && !markup ? [] : spans.filter((span) => {
                    const rect = span.getBoundingClientRect();
                    return rect.width > 1 && rect.height > 1 && candidateRects.some((painted) => intersects(rect, painted));
                });
                const spanRects = rectsOf(targetSpans);
                return {
                    page,
                    fragments: quads.length || markup || !spanRects.length ? candidateRects : spanRects,
                    spans: targetSpans,
                    painted: spanRects.length ? null : section,
                    section,
                    sections,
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
    // itself, marking the linked line rather than outlining text.
    if (parsed.search) {
        const selected = Array.from(pageDiv.querySelectorAll<HTMLElement>('.textLayer .highlight.selected'))
            .map((element) => element.getBoundingClientRect())
            .filter((rect) => rect.width > 1 && rect.height > 1);
        return {
            page, fragments: selected, spans: [], painted: null, section: null, fontPx: null, kind: 'position', pageEl: pageDiv,
        };
    }
    if (parsed.offset) {
        const landing = pdfLandingFraction(pageView, parsed.offset.left, parsed.offset.top);
        return {
            page, fragments: [], spans: [], painted: null, section: null, fontPx: null, kind: 'position', pageEl: pageDiv,
            ...(landing === null ? {} : { landing }),
        };
    }
    if (parsed.page) {
        return { page, fragments: [], spans: [], painted: null, section: null, fontPx: null, kind: 'page', pageEl: pageDiv, landing: 0 };
    }
    return null;
}

export function pdfLandingFraction(pageView: PageViewLike, left: number, top: number): number | null {
    const viewport = pageView.viewport;
    if (!viewport?.height || typeof viewport.convertToViewportPoint !== 'function') return null;
    try {
        const y = viewport.convertToViewportPoint(left, top)[1];
        return Number.isFinite(y) ? Math.min(1, Math.max(0, y / viewport.height)) : null;
    } catch {
        return null;
    }
}

/** Briefly mark a followed page/offset link's landing line; returns an idempotent cleanup. */
export function flashPdfLandingMarker(owner: Window, page: HTMLElement, landing: number, onDone: () => void): () => void {
    const marker = paintPdfLandingMarker(page, landing);
    marker.classList.add('commons-pdf-landing-fade');
    let done = false;
    const finish = (): void => {
        if (done) return;
        done = true;
        cancelTimer();
        marker.remove();
        onDone();
    };
    marker.addEventListener('animationend', finish, { once: true });
    const cancelTimer = setTimeoutIn(owner, finish, 2500);
    return finish;
}

/** Mark a page/offset link's linked line on its page; percentages keep it aligned through zoom. */
export function paintPdfLandingMarker(page: HTMLElement, landing: number): HTMLElement {
    installPdfStyles(page.ownerDocument);
    page.querySelectorAll(`.${LANDING_MARKER}`).forEach((element) => element.remove());
    const marker = page.ownerDocument.createElement('div');
    marker.className = LANDING_MARKER;
    marker.style.top = `${Math.round(landing * 10000) / 100}%`;
    page.append(marker);
    return marker;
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
    /** Called if the linked annotation does not render within the initial target wait. */
    onMissingAnnotation?: () => void;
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
    if (existing?.getAttribute('data-commons-pdf-style-version') === '5') return;
    const style = existing ?? doc.createElement('style');
    style.setAttribute(STYLE_ATTRIBUTE, '');
    style.setAttribute('data-commons-pdf-style-version', '5');
    style.textContent = `
.${LANDING_MARKER} {
  position: absolute;
  left: 0;
  right: 0;
  height: 3.5em;
  z-index: 6;
  pointer-events: none;
  border-top: 2px solid var(--interactive-accent, #7c5cff);
  background: linear-gradient(to bottom, rgba(var(--interactive-accent-rgb, 124, 92, 255), 0.16), transparent);
}
.${LANDING_MARKER}::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  border-style: solid;
  border-width: 0.65em 0 0.65em 0.75em;
  border-color: transparent transparent transparent var(--interactive-accent, #7c5cff);
}
.${LANDING_MARKER}.commons-pdf-landing-fade {
  animation: commons-pdf-landing-fade 2s ease-in forwards;
}
@keyframes commons-pdf-landing-fade {
  0%, 70% { opacity: 1; }
  100% { opacity: 0; }
}
.${SPOTLIGHT_PAGE} .annotationLayer section.highlightAnnotation:not(.${TARGET_ITEM})::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  backdrop-filter: saturate(${PREVIEW_CONTEXT_HIGHLIGHT_STRENGTH});
}
.${SPOTLIGHT_PAGE} .pdf-plus-backlink:not(.${TARGET_ITEM}) { opacity: 0.45; }
.${SPOTLIGHT_PAGE} .annotationLayer section.highlightAnnotation:not(.${TARGET_ITEM}) { opacity: 0.28 !important; }
.${SPOTLIGHT_PAGE} .pdf-plus-backlink:not(.${TARGET_ITEM}) { opacity: 0.22 !important; }
.commons-pdf-context-dim {
  position: absolute;
  z-index: 5;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: grayscale(1) saturate(0.22);
  mix-blend-mode: saturation;
}
.commons-pdf-preview-pending .pdf-viewer-container,
.commons-pdf-preview-pending .pdf-container { visibility: hidden !important; opacity: 0 !important; }
.commons-pdf-preview-pending .pdf-sidebar-container,
.commons-pdf-preview-enhanced .pdf-sidebar-container,
.commons-pdf-preview-pending .pdf-toolbar,
.commons-pdf-preview-enhanced .pdf-toolbar { display: none !important; }

.commons-pdf-rect-canvas { display: block; }
.internal-embed.pdf-embed.commons-pdf-rect-embed {
  width: var(--commons-pdf-crop-w) !important;
  height: var(--commons-pdf-crop-h) !important;
  max-width: 100%;
  border: 0;
  border-radius: 0;
  padding: 0;
  background: transparent;
}
.internal-embed.pdf-embed.commons-pdf-rect-embed .pdf-toolbar { display: none !important; }

/* Previews carry their own outline; hide the yellow focus box PDF++ draws. */
.commons-pdf-preview-enhanced .annotationLayer .boundingRect {
  display: none;
}
.commons-pdf-preview-colored-selection .textLayer .mod-focused.selected {
  background-color: transparent !important;
}
.commons-pdf-preview-colored-selection .commons-target-outline {
  fill-opacity: 0.32;
  mix-blend-mode: multiply;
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
    focus.paint(target.fragments.map((rect) => previewLineOf(rect)), {
        scheme: 'light',
        ...(target.outlinePath ? { outlinePath: target.outlinePath } : {}),
    });
    return flashPreviewFocus(focus, {
        classes: target.kind === 'rect' ? ['commons-pdf-link-flash', 'commons-pdf-navigation-outline'] : ['commons-pdf-link-flash'],
        onFinish,
    });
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
    let landingMarker: HTMLElement | null = null;
    let baseScale = handle.pdfViewer.currentScale;
    let destroyed = false;
    let applying = false;
    let scaleRevision = 0;
    let initial = true;
    let started = false;
    let userPositioned = false;
    let readableApplied = false;
    const releases: Array<() => void> = [];
    const restoreNativeHighlight = suppressPdfAnnotationHighlight(getPdfEmbedComponentFor(root));
    if (restoreNativeHighlight) releases.push(restoreNativeHighlight);
    const markUserPosition = (): void => { userPositioned = true; };
    handle.scrollContainer.addEventListener('wheel', markUserPosition, { passive: true });
    handle.scrollContainer.addEventListener('pointerdown', markUserPosition);
    handle.scrollContainer.addEventListener(USER_SCROLL_EVENT, markUserPosition);
    releases.push(() => {
        handle.scrollContainer.removeEventListener('wheel', markUserPosition);
        handle.scrollContainer.removeEventListener('pointerdown', markUserPosition);
        handle.scrollContainer.removeEventListener(USER_SCROLL_EVENT, markUserPosition);
    });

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
        const spotlightTarget = target;
        const candidates = Array.from(page.querySelectorAll<HTMLElement>('section[data-annotation-id], .pdf-plus-backlink'));
        const fragments = spotlightTarget.fragments;
        const section = spotlightTarget.section;
        const targetSections = spotlightTarget.sections?.length ? spotlightTarget.sections : section ? [section] : [];
        if (spotlightTarget.kind === 'page' || spotlightTarget.kind === 'position') {
            // No single highlight is the target: keep every highlight at full strength.
            page.classList.remove(SPOTLIGHT_PAGE);
            for (const candidate of candidates) candidate.style.opacity = '';
            page.querySelectorAll<HTMLElement>('.commons-pdf-context-dim').forEach((element) => element.remove());
            return;
        }
        // A native highlight under a linked selection is the target; only other annotations are context.
        const spotlight = markPreviewHighlights(candidates, TARGET_ITEM, (element) =>
            spotlightTarget.kind !== 'selection' && targetSections.length
                ? targetSections.includes(element)
                : fragments.some((rect) => intersectsPage(element.getBoundingClientRect(), rect)));
        for (const candidate of candidates) {
            const isTarget = candidate.classList.contains(TARGET_ITEM);
            candidate.style.opacity = isTarget ? '1' : '0.28';
        }
        page.querySelectorAll<HTMLElement>('.commons-pdf-context-dim').forEach((element) => element.remove());
        const pageRect = page.getBoundingClientRect();
        for (const candidate of candidates) {
            if (candidate.classList.contains(TARGET_ITEM)) continue;
            const rect = candidate.getBoundingClientRect();
            if (rect.width <= 1 || rect.height <= 1) continue;
            const dim = page.ownerDocument.createElement('span');
            dim.className = 'commons-pdf-context-dim';
            dim.style.left = `${rect.left - pageRect.left - page.clientLeft}px`;
            dim.style.top = `${rect.top - pageRect.top - page.clientTop}px`;
            dim.style.width = `${rect.width}px`;
            dim.style.height = `${rect.height}px`;
            page.append(dim);
        }
        page.classList.toggle(SPOTLIGHT_PAGE, spotlight || (spotlightTarget.kind === 'selection' && candidates.length > 0));
    }

    function decorate(): void {
        clearFocus();
        if (!target) {
            landingMarker?.remove();
            landingMarker = null;
            applySpotlight(null);
            return;
        }
        const page = (target.pageEl ?? target.spans[0]?.closest<HTMLElement>('.page') ?? target.section?.closest<HTMLElement>('.page') ?? (target.painted?.instanceOf(HTMLElement) ? target.painted.closest<HTMLElement>('.page') : null)) ?? null;
        applySpotlight(page);
        if (target.landing !== undefined && page) {
            if (landingMarker?.parentElement !== page || landingMarker.style.top !== `${Math.round(target.landing * 10000) / 100}%`) {
                landingMarker?.remove();
                landingMarker = paintPdfLandingMarker(page, target.landing);
            }
        } else {
            landingMarker?.remove();
            landingMarker = null;
        }
        const lines = linesOf(target.fragments, target.section ? null : target.spans[0]);
        if (target.outlinePath) {
            if (!page) return;
            focus ??= createPreviewFocus(page);
            focus.paint(lines, { scheme: 'light', outlinePath: target.outlinePath });
            return;
        }
        if (target.spans.length) {
            if (!page) return;
            focus ??= createPreviewFocus(page);
            focus.paint(lines, { scheme: 'light' });
            const parsed = parsePdfSubpath(subpath);
            const color = parsed.selection && HIGHLIGHT_PALETTE.find((entry) => entry.name === parsed.color)?.name;
            const path = focus.element?.querySelector<SVGPathElement>('.commons-target-outline');
            if (color && path) {
                root.classList.add('commons-pdf-preview-colored-selection');
                path.style.fill = getHighlightColor(color, doc.body.classList.contains('theme-dark') ? 'dark' : 'light');
            }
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
            if (scrollToPdfViewPosition(handle, { page: current.page, left: offset.left, top: offset.top, zoom: scale() })) {
                // The saved point is where the wanted content begins.
                handle.scrollContainer.scrollTop = Math.max(0, handle.scrollContainer.scrollTop - 8);
            }
            return;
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

    async function waitForRender(page: number, waitForTextLayer = false): Promise<void> {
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
            if (!waitForTextLayer) bus.on?.('pagerendered', onEvent);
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
        const parsedSubpath = parsePdfSubpath(subpath);
        await waitForRender(target?.page ?? 1, Boolean(parsedSubpath.selection || parsedSubpath.search));
        if (revision !== scaleRevision) return;
        applying = false;
        if (destroyed) return;
        target = findPdfPreviewTarget(handle, subpath) ?? target;
        decorate();
        if (recenterAfter) recenterFirst();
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
            if (parsed.search && handle.pdfViewer.eventBus?.dispatch) {
                handle.pdfViewer.eventBus.dispatch('find', {
                    source: handle.pdfViewer,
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
            }
            let previous = '';
            let stable = 0;
            const requiresAnnotation = pdfSubpathAnnotationIds(parsed).length > 0;
            for (let attempt = 0; attempt < 120; attempt++) {
                await new Promise<void>((resolve) => win.setTimeout(resolve, 16));
                if (destroyed) return;
                target = findPdfPreviewTarget(handle, subpath, { requireAllAnnotations: true });
                if (!target || !scroller.clientWidth) continue;
                if (requiresAnnotation && target.kind !== 'annotation') continue;
                if ((parsed.annotation || parsed.selection || parsed.rect) && target.kind === 'page' && attempt < 119) continue;
                if (parsed.search && target.fragments.length === 0 && attempt < 39) continue;
                const sample = [scale(), scroller.clientWidth, scroller.clientHeight, scroller.scrollTop,
                    scroller.scrollLeft, target.fontPx, ...target.fragments.flatMap((rect) => [rect.left, rect.top, rect.width, rect.height])].join(',');
                stable = sample === previous ? stable + 1 : 0;
                previous = sample;
                if (stable >= (target.fontPx === null && target.section?.matches('.highlightAnnotation') ? 4 : 2)) break;
            }
            if (!target || (requiresAnnotation && target.kind !== 'annotation')) {
                if (requiresAnnotation) options.onMissingAnnotation?.();
                return;
            }
            if (options.autoReadable && !userPositioned && target.outlinePath && target.fontPx === null) {
                await waitForRender(target.page, true);
                if (destroyed) return;
                target = findPdfPreviewTarget(handle, subpath) ?? target;
            }
            await fitReadableTarget();
            if (destroyed) return;
            target = findPdfPreviewTarget(handle, subpath) ?? target;
            decorate();
            recenterFirst();
            if (target.kind === 'page' || target.kind === 'position') {
                const pageView = handle.pdfViewer.getPageView?.(target.page - 1) as { renderingState?: number } | null | undefined;
                if (typeof pageView?.renderingState === 'number' && pageView.renderingState !== 3) await waitForRender(target.page);
                if (!destroyed && !userPositioned) recenterFirst();
            }
            root.classList.add('commons-pdf-preview-enhanced');
        } finally {
            initial = false;
            root.classList.remove('commons-pdf-preview-pending');
            if (!destroyed) options.onReady?.();
        }
    }

    async function fitReadableTarget(): Promise<void> {
        if (!options.autoReadable || readableApplied || userPositioned || !target ||
            (target.kind !== 'annotation' && target.kind !== 'selection' && target.kind !== 'rect')) return;
        const current = scale();
        const scroller = handle.scrollContainer;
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
            ...(perceived !== null ? { minimumFactor: 0, maxGrow: MAX_SCALE / current }
                : target.section && pageWidth ? { minimumFactor: Math.min(1, scroller.clientWidth / pageWidth) } : {}),
            ...((target.section && target.fontPx === null) || region
                ? { viewportHeight: scroller.clientHeight, maxGrow: MAX_SCALE / current } : {}),
        });
        readableApplied = true;
        baseScale = clampScale(current * factor);
        await applyScale(baseScale, false);
    }

    const bus = handle.pdfViewer.eventBus;
    const onRender = (): void => {
        if (destroyed || applying || initial) return;
        target = findPdfPreviewTarget(handle, subpath) ?? target;
        void fitReadableTarget().then(() => {
            if (destroyed) return;
            target = findPdfPreviewTarget(handle, subpath) ?? target;
            if (!userPositioned) recenterFirst();
            decorate();
        }).catch((error: unknown) => console.error('commons/pdf: fitting the rendered preview failed', error));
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
            userPositioned = true;
            const next = action === 'reset'
                ? baseScale
                : clampScale(scale() * (action === 'in' ? 1.15 : 1 / 1.15));
            void applyScale(next, true);
            return { percent: Math.round(next * 100) };
        },
        pan(direction) {
            if (destroyed) return false;
            userPositioned = true;
            return panPreviewHorizontally(handle.scrollContainer, direction);
        },
        start,
        destroy() {
            if (destroyed) return;
            destroyed = true;
            root.classList.remove('commons-pdf-preview-enhanced', 'commons-pdf-preview-pending', 'commons-pdf-preview-colored-selection');
            for (const release of releases.splice(0)) release();
            clearFocus();
            focus?.remove();
            focus = null;
            landingMarker?.remove();
            landingMarker = null;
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

interface PdfPageAnnotationsDocument {
    getPage?: (page: number) => Promise<{ getAnnotations?: () => Promise<unknown[]> }>;
}

const inkAnnotationPages = new WeakMap<object, Map<number, Promise<PdfInkAnnotation[]>>>();

function inkAnnotationsForPage(doc: PdfPageAnnotationsDocument, page: number): Promise<PdfInkAnnotation[]> {
    let pages = inkAnnotationPages.get(doc);
    if (!pages) {
        pages = new Map();
        inkAnnotationPages.set(doc, pages);
    }
    const cached = pages.get(page);
    if (cached) return cached;
    const promise = (async () => {
        if (!doc.getPage) return [];
        const pageProxy = await doc.getPage(page);
        const raw = await pageProxy.getAnnotations?.() ?? [];
        return raw.map(annotationDataToInk).filter((annotation): annotation is PdfInkAnnotation => annotation !== null);
    })();
    pages.set(page, promise);
    promise.catch(() => pages?.delete(page));
    return promise;
}

/** Resolves the geometric ink group containing an annotation ID using the live PDF.js page data. */
export async function resolvePdfInkGroup(view: unknown, page: number, id: string): Promise<string[] | null> {
    const resolved = resolvePdfViewerForView(view);
    const doc = resolved?.pdfDocument as PdfPageAnnotationsDocument | undefined;
    if (!doc || typeof doc.getPage !== 'function') return null;
    const annotations = await inkAnnotationsForPage(doc, page);
    const group = findPdfInkGroup(annotations, id);
    return group ? group.map((annotation) => annotation.id) : null;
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

export function scrollToPdfRect(view: ResolvedPdfView, subpath: string, options: { margin?: number; fit?: boolean; outline?: boolean; align?: 'start' | 'center' } = {}): boolean {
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
                return scrollToPdfRect(view, subpath, { margin, align: options.align });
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
    if (options.align === 'center') {
        centerScrollRect(container, {
            left: regionLeft, right: regionRight,
            top: pageRect.top + regionTop,
            bottom: pageRect.top + Math.max(y1, y2) * scaleY,
        });
        return true;
    }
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

interface PdfDocumentForCrop {
    getPage(page: number): Promise<unknown>;
}

interface PdfLoadingTask {
    promise: Promise<PdfDocumentForCrop>;
    destroy(): Promise<void>;
}

interface PdfRectEmbedControl {
    pause(): void;
    resume(): void;
    onUnload(callback: () => void): () => void;
}

const PDF_RECT_EMBED_CONTROL = Symbol.for('notuntoward.commons.pdfRectEmbedControl.v1');

function isPdfRectEmbedControl(value: unknown): value is PdfRectEmbedControl {
    return !!value && typeof value === 'object' &&
        typeof Reflect.get(value, 'pause') === 'function' &&
        typeof Reflect.get(value, 'resume') === 'function' &&
        typeof Reflect.get(value, 'onUnload') === 'function';
}

function isPdfJsLibrary(value: unknown): value is { getDocument(options: { data: Uint8Array }): PdfLoadingTask } {
    return !!value && typeof value === 'object' && typeof Reflect.get(value, 'getDocument') === 'function';
}

class PdfRectEmbed extends MarkdownRenderChild {
    private generation = 0;
    private loadingTask: PdfLoadingTask | null = null;
    private cancelCrop: (() => void) | null = null;
    private modifyEvent: EventRef | null = null;
    private paused = false;
    private unloaded = false;
    private readonly unloadListeners = new Set<() => void>();
    private readonly status: HTMLElement;
    private readonly open = (event: MouseEvent): void => {
        if (event.target !== this.containerEl.querySelector('.commons-pdf-rect-canvas')) return;
        event.stopPropagation();
        const win = this.containerEl.ownerDocument.defaultView;
        if (!win) {
            new Notice('Could not open PDF area: its window is unavailable.');
            return;
        }
        void openPreviewFile(this.app, this.file, { preferredWindow: win, newLeaf: false, subpath: this.subpath })
            .catch((error: unknown) => new Notice(`Could not open PDF area: ${String(error)}`));
    };
    readonly [PDF_RECT_EMBED_CONTROL]: PdfRectEmbedControl = {
        pause: () => this.pause(),
        resume: () => this.resume(),
        onUnload: (callback) => {
            this.unloadListeners.add(callback);
            return () => this.unloadListeners.delete(callback);
        },
    };

    constructor(
        private readonly app: App,
        containerEl: HTMLElement,
        private readonly file: TFile,
        readonly subpath: string,
    ) {
        super(containerEl);
        containerEl.classList.add('pdf-embed');
        this.status = containerEl.ownerDocument.createElement('span');
        this.status.className = 'commons-pdf-rect-status';
    }

    onload(): void {
        this.unloaded = false;
        this.listen();
    }

    loadFile(): Promise<void> {
        return this.paused ? Promise.resolve() : this.start();
    }

    onunload(): void {
        this.unloaded = true;
        this.generation++;
        this.unlisten();
        this.clear();
        this.status.remove();
        for (const listener of this.unloadListeners) listener();
        this.unloadListeners.clear();
    }

    private listen(): void {
        if (this.modifyEvent || this.paused) return;
        this.modifyEvent = this.app.vault.on('modify', (file) => {
            if (file === this.file) void this.start();
        });
        this.containerEl.addEventListener('dblclick', this.open);
    }

    private unlisten(): void {
        if (this.modifyEvent) this.app.vault.offref(this.modifyEvent);
        this.modifyEvent = null;
        this.containerEl.removeEventListener('dblclick', this.open);
    }

    private pause(): void {
        if (this.paused || this.unloaded) return;
        this.paused = true;
        this.generation++;
        this.unlisten();
        this.clear();
        this.status.textContent = 'PDF area preview is disabled. Reopen this note to view the PDF.';
        this.containerEl.appendChild(this.status);
    }

    private resume(): void {
        if (!this.paused || this.unloaded) return;
        this.paused = false;
        this.listen();
        void this.start();
    }

    private clear(): void {
        this.cancelCrop?.();
        this.cancelCrop = null;
        this.closeDocument();
    }

    private closeDocument(): void {
        const task = this.loadingTask;
        this.loadingTask = null;
        if (task) void task.destroy().catch((error: unknown) => console.error('commons/pdf: could not close area document', error));
    }

    private start(): Promise<void> {
        const generation = ++this.generation;
        this.clear();
        this.status.textContent = 'Loading PDF area…';
        this.containerEl.appendChild(this.status);
        return this.loadDocument(generation);
    }

    private async loadDocument(generation: number): Promise<void> {
        try {
            const pdfJsPromise: Promise<unknown> = loadPdfJs();
            const [pdfJs, bytes] = await Promise.all([
                pdfJsPromise,
                this.app.vault.readBinary(this.file),
            ]);
            if (generation !== this.generation) return;
            if (!isPdfJsLibrary(pdfJs)) throw new Error('Obsidian PDF.js is unavailable.');
            const task = pdfJs.getDocument({ data: new Uint8Array(bytes) });
            this.loadingTask = task;
            const pdfDocument = await task.promise;
            if (generation !== this.generation) return;
            this.cancelCrop = applyPdfRectEmbed(this, {
                pdfDocument,
                onRendered: () => {
                    this.status.remove();
                    this.closeDocument();
                    this.addEditButton();
                },
                onError: (error) => this.fail(generation, error),
            });
        } catch (error) {
            this.fail(generation, error);
        }
    }

    /** Replacing the native embed component also drops its Live Preview edit button; restore it. */
    private addEditButton(): void {
        const host = this.containerEl;
        if (!host.closest('.cm-content') || host.querySelector('.edit-block-button')) return;
        const doc = host.ownerDocument;
        const actions = host.appendChild(doc.createElement('div'));
        actions.className = 'embed-actions';
        const button = actions.appendChild(doc.createElement('div'));
        button.className = 'embed-action edit-block-button';
        button.setAttribute('aria-label', 'Edit this block');
        setIcon(button, 'code-2');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const view = editorViewOf(host);
            if (!view) return;
            const from = view.posAtDOM(host);
            const line = view.state.doc.lineAt(from);
            const span = findLinks(line.text).find((found) => found.link.isEmbed && line.from + found.end > from);
            view.dispatch({ selection: span ? { anchor: line.from + span.start, head: line.from + span.end } : { anchor: from } });
            view.focus();
        });
    }

    private fail(generation: number, error: unknown): void {
        if (generation !== this.generation) return;
        console.error('commons/pdf: could not render PDF area', error);
        this.clear();
        this.status.textContent = 'Could not render PDF area. Open the PDF to view it.';
        this.containerEl.appendChild(this.status);
    }
}

export function installPdfRectEmbeds(app: App): () => void {
    const cancels = new Set<() => void>();
    const controls = new Map<PdfRectEmbedControl, () => void>();
    const track = (control: PdfRectEmbedControl): void => {
        if (!controls.has(control)) controls.set(control, control.onUnload(() => controls.delete(control)));
    };
    const enhanced = new WeakSet<object>();
    let active = true;
    const enhance = (component: unknown): void => {
        const host = component as PdfRectEmbedHost;
        if (!active || !host?.containerEl || !host.subpath || enhanced.has(host) || !parsePdfSubpath(host.subpath).rect) return;
        enhanced.add(host);
        cancels.add(applyPdfRectEmbed(host));
    };
    const restore = patchPdfEmbedFactory(app, enhance, ({ containerEl, file, subpath }) => {
        const win = containerEl.ownerDocument.defaultView;
        if (!active || !win || hasPdfPlusBridge(win) || containerEl.closest('.hover-popover') || !parsePdfSubpath(subpath).rect) return undefined;
        const component = new PdfRectEmbed(app, containerEl, file, subpath);
        enhanced.add(component);
        track(component[PDF_RECT_EMBED_CONTROL]);
        rememberPdfEmbedComponent(component);
        return component;
    });
    const scan = (): void => {
        if (!active) return;
        for (const win of getOpenWindows(app)) {
            win.document.querySelectorAll<HTMLElement>('.internal-embed.pdf-embed').forEach((embed) => {
                const component = getPdfEmbedComponentFor(embed);
                if (component && typeof component === 'object') {
                    const control: unknown = Reflect.get(component, PDF_RECT_EMBED_CONTROL);
                    if (isPdfRectEmbedControl(control)) {
                        if (!enhanced.has(component)) {
                            enhanced.add(component);
                            track(control);
                            control.resume();
                        }
                        return;
                    }
                }
                enhance(component);
            });
        }
    };
    scan();
    app.workspace.onLayoutReady(scan);
    const layout = app.workspace.on('layout-change', scan);
    return () => {
        active = false;
        app.workspace.offref(layout);
        restore?.();
        for (const [control, untrack] of controls) {
            untrack();
            control.pause();
        }
        controls.clear();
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
 * Crop a stock PDF embed to a `rect=` region, using its available width unless
 * `width=` sets an explicit pixel width.
 * Obsidian ignores both parameters for PDF embeds, and clipping PDF.js's own
 * viewer fights its renderer. Instead, the region is rendered once into a
 * plugin-owned canvas with PDF.js's page renderer (the same engine), sized
 * from the subpath, and shown in place of the stock viewer. Does nothing when
 * PDF++ is present. Returns a cleanup function.
 */
export function applyPdfRectEmbed(host: PdfRectEmbedHost, options: {
    attempts?: number;
    intervalMs?: number;
    pdfDocument?: PdfDocumentForCrop;
    onRendered?: () => void;
    onError?: (error: unknown) => void;
} = {}): () => void {
    const noop = (): void => undefined;
    const parsed = host.subpath ? parsePdfSubpath(host.subpath) : {};
    if (!parsed.rect) return noop;
    const win = host.containerEl.ownerDocument.defaultView;
    if (!win || (!options.pdfDocument && hasPdfPlusBridge(win))) return noop;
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
    const embed = host.containerEl.closest<HTMLElement>('.internal-embed');
    const nativeWidth = Number(embed?.getAttribute('width'));
    const width = Number.isFinite(nativeWidth) && nativeWidth > 0 ? nativeWidth : subpathWidth(host.subpath ?? '');
    const attempts = options.attempts ?? 200;
    const interval = options.intervalMs ?? 50;
    let cancelled = false;
    let timer = 0;
    let canvas: HTMLCanvasElement | null = null;
    let renderTask: { cancel?: () => void } | null = null;
    let stopSizing: (() => void) | null = null;

    const cleanup = (): void => {
        cancelled = true;
        win.clearTimeout(timer);
        stopSizing?.();
        try { renderTask?.cancel?.(); } catch { /* ignore */ }
        canvas?.remove();
        embed?.classList.remove('commons-pdf-rect-embed');
        embed?.style.removeProperty('--commons-pdf-crop-w');
        embed?.style.removeProperty('--commons-pdf-crop-h');
    };

    let running = false;
    const start = async (): Promise<boolean> => {
        if (running) return false;
        if (host.containerEl.closest('.hover-popover')) return true;
        running = true;
        const pdfDocument = options.pdfDocument ?? getPdfEmbedDocument(host) as { getPage?: (n: number) => Promise<unknown> } | undefined;
        if (!pdfDocument || typeof pdfDocument.getPage !== 'function') { running = false; return false; }
        let pdfPage: {
            getViewport: (options: { scale: number }) => {
                width: number;
                height: number;
                convertToViewportRectangle: (rect: number[]) => [number, number, number, number];
            };
            render: (options: { canvasContext: CanvasRenderingContext2D; viewport: unknown; transform?: number[]; annotationMode?: number }) => { promise: Promise<void>; cancel?: () => void };
        };
        try {
            pdfPage = (await pdfDocument.getPage(page)) as typeof pdfPage;
        } catch (error) {
            running = false;
            if (options.onError) { options.onError(error); return true; }
            return false;
        }
        if (cancelled || host.containerEl.closest('.hover-popover') || !pdfPage?.getViewport) { running = false; return false; }
        const pdfRect = [a1, b1, a2, b2];
        const base = pdfPage.getViewport({ scale: 1 });
        const [baseX1, baseY1, baseX2, baseY2] = base.convertToViewportRectangle(pdfRect);
        const displayW = Math.abs(baseX2 - baseX1);
        const displayH = Math.abs(baseY2 - baseY1);
        if (!(displayW > 0) || !(displayH > 0)) { running = false; return false; }
        const availableWidth = embed?.parentElement?.clientWidth ?? 0;
        const requestedWidth = width ?? (availableWidth || displayW);
        const cssW = Math.max(1, Math.round(availableWidth > 0 ? Math.min(requestedWidth, availableWidth) : requestedWidth));
        const cssH = Math.max(1, Math.round(cssW * (displayH / displayW)));
        const dpr = win.devicePixelRatio || 1;
        const scale = (cssW / displayW) * dpr;
        const viewport = pdfPage.getViewport({ scale });
        const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(pdfRect);
        const cropLeft = Math.min(x1, x2);
        const cropTop = Math.min(y1, y2);
        const cropW = Math.abs(x2 - x1);
        const cropH = Math.abs(y2 - y1);
        if (!(cropW > 0) || !(cropH > 0)) { running = false; return false; }
        canvas = host.containerEl.ownerDocument.createElement('canvas');
        canvas.className = 'commons-pdf-rect-canvas';
        canvas.width = Math.max(1, Math.round(cropW));
        canvas.height = Math.max(1, Math.round(cropH));
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
        const context = canvas.getContext('2d');
        if (!context) { running = false; return false; }
        const task = pdfPage.render({
            canvasContext: context, viewport,
            transform: [1, 0, 0, 1, -cropLeft, -cropTop],
            annotationMode: 0,
        });
        renderTask = task;
        try {
            await task.promise;
        } catch (error) {
            // PDF.js reports cancellation when the view re-renders; retry later.
            running = false;
            if (!cancelled && options.onError) { options.onError(error); return true; }
            return false;
        }
        if (cancelled || host.containerEl.closest('.hover-popover')) { running = false; return true; }
        const existing = host.containerEl.querySelector('.commons-pdf-rect-canvas');
        if (existing && existing !== canvas) existing.remove();
        canvas.dataset.rendered = String(Date.now());
        host.containerEl.appendChild(canvas);
        if (embed) {
            embed.classList.add('commons-pdf-rect-embed');
            embed.style.setProperty('--commons-pdf-crop-w', `${cssW}px`);
            embed.style.setProperty('--commons-pdf-crop-h', `${cssH}px`);
            stopSizing = observeAreaEmbedSize(embed, displayW / displayH, (width, height) => {
                if (canvas) {
                    canvas.style.width = `${width}px`;
                    canvas.style.height = `${height}px`;
                }
                embed.style.setProperty('--commons-pdf-crop-w', `${width}px`);
                embed.style.setProperty('--commons-pdf-crop-h', `${height}px`);
            }, subpathWidth(host.subpath ?? ''), displayW);
        }
        options.onRendered?.();
        return true;
    };

    const deadline = Date.now() + attempts * interval;
    const tick = (): void => {
        if (cancelled) return;
        start().then((done) => {
            if (!done && !cancelled && Date.now() < deadline) timer = win.setTimeout(tick, interval);
            else if (!done && !cancelled) options.onError?.(new Error('PDF area rendering timed out.'));
        }).catch((error: unknown) => {
            if (!cancelled && options.onError) { options.onError(error); return; }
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
