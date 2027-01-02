import { afterEach, describe, expect, it, vi } from 'vitest';
import { findPdfPreviewTarget, isPdfView, parsePdfSubpath, resolvePdfViewer, resolvePdfViewerForView, type PdfViewerHandle } from '../src/pdf';
import { getPdfEmbedComponentFor, rememberPdfEmbedComponent } from '../src/internals';
import { minReadablePreviewPx } from '../src/keyboard-peek';

afterEach(() => {
    delete (window as unknown as { pdfPlus?: unknown }).pdfPlus;
});

describe('PDF preview helpers', () => {
    it('parses page, selection and annotation subpaths', () => {
        expect(parsePdfSubpath('#page=2&selection=1,2,3,4&annotation=abc')).toEqual({
            page: 2,
            selection: [1, 2, 3, 4],
            annotation: 'abc',
        });
        expect(parsePdfSubpath('#annotation=abc')).toEqual({ annotation: 'abc' });
        expect(parsePdfSubpath('#page=0')).toEqual({});
    });

    it('resolves a PDF view through the PDF++ bridge', () => {
        const containerEl = document.createElement('div');
        const pdfDocument = { numPages: 3 };
        const pdfViewer = { currentScale: 1, pdfDocument, pagesCount: 3 };
        (window as unknown as { pdfPlus: unknown }).pdfPlus = {
            lib: {
                getPDFViewer: () => pdfViewer,
                getPDFDocument: () => pdfDocument,
            },
        };
        const resolved = resolvePdfViewerForView({ getViewType: () => 'pdf', containerEl });
        expect(resolved?.pdfViewer).toBe(pdfViewer);
        expect(resolved?.pdfDocument).toBe(pdfDocument);
        expect(resolved?.containerEl).toBe(containerEl);
    });

    it('returns null when PDF++ is absent and no native viewer exists', () => {
        expect(resolvePdfViewerForView({ getViewType: () => 'pdf', containerEl: document.createElement('div') })).toBeNull();
    });

    it('prefers native viewers for PDF tabs and embeds even when a bridge exists', () => {
        const containerEl = document.createElement('div');
        containerEl.className = 'pdf-embed';
        const scrollContainer = document.createElement('div');
        scrollContainer.className = 'pdf-viewer-container';
        containerEl.appendChild(scrollContainer);
        const nativeDocument = { numPages: 2 };
        const nativeViewer = { currentScale: 1, pdfDocument: nativeDocument };
        const bridgeViewer = { currentScale: 2, pdfDocument: { numPages: 3 } };
        const view = { getViewType: () => 'pdf', containerEl, viewer: { child: { pdfViewer: { pdfViewer: nativeViewer }, pdfDocument: nativeDocument } } };
        rememberPdfEmbedComponent(view);
        (window as unknown as { pdfPlus: unknown }).pdfPlus = {
            lib: {
                getPDFViewer: () => bridgeViewer,
                getPDFDocument: () => bridgeViewer.pdfDocument,
                getPDFViewerChildAssociatedWithNode: () => ({ pdfViewer: { pdfViewer: bridgeViewer } }),
            },
        };
        expect(resolvePdfViewerForView(view)?.pdfViewer).toBe(nativeViewer);
        expect(resolvePdfViewer(containerEl)?.pdfViewer).toBe(nativeViewer);
    });

    it('skips incomplete native wrappers and falls back to the PDF++ viewer', () => {
        const containerEl = document.createElement('div');
        const bridgeViewer = { currentScale: 1, getPageView: () => null };
        const pdfDocument = { numPages: 2 };
        const view = { containerEl, viewer: { child: { pdfViewer: {}, pdfDocument } } };
        (window as unknown as { pdfPlus: unknown }).pdfPlus = { lib: { getPDFViewer: () => bridgeViewer, getPDFDocument: () => pdfDocument } };
        expect(resolvePdfViewerForView(view)?.pdfViewer).toBe(bridgeViewer);
    });

    it('accepts a native viewer that carries its own document', () => {
        const containerEl = document.createElement('div');
        const nativeViewer = { pdfDocument: { numPages: 3 }, pagesCount: 3 };
        const view = { getViewType: () => 'pdf', contentEl: containerEl, viewer: { child: { pdfViewer: { pdfViewer: nativeViewer } } } };
        expect(resolvePdfViewerForView(view)?.pdfDocument).toBe(nativeViewer.pdfDocument);
    });
    it('returns safely when native PDF view properties throw', () => {
        const view = Object.defineProperty({}, 'containerEl', { get: () => { throw new Error('unavailable'); } });
        const pdfShape = Object.defineProperty({}, 'viewer', { get: () => { throw new Error('unavailable'); } });
        expect(() => resolvePdfViewerForView(view)).not.toThrow();
        expect(resolvePdfViewerForView(view)).toBeNull();
        expect(() => isPdfView(pdfShape)).not.toThrow();
        expect(isPdfView(pdfShape)).toBe(false);
    });

    it('indexes PDF embed components from another window', () => {
        const iframe = document.createElement('iframe');
        document.body.appendChild(iframe);
        try {
            const doc = iframe.contentDocument!;
            const root = doc.createElement('div');
            root.className = 'pdf-embed';
            const component = { containerEl: root };
            rememberPdfEmbedComponent(component);
            expect(getPdfEmbedComponentFor(root)).toBe(component);
        } finally {
            iframe.remove();
        }
    });

    it('safely handles encoded special characters in annotation IDs', () => {
        const page = document.createElement('div');
        const section = document.createElement('section');
        section.dataset.annotationId = 'a\nb';
        section.getBoundingClientRect = () => new DOMRect(10, 20, 30, 40);
        page.appendChild(section);
        const handle = { pdfViewer: { currentPageNumber: 1, getPageView: () => ({ div: page }) }, scrollContainer: page } as unknown as PdfViewerHandle;
        expect(() => findPdfPreviewTarget(handle, '#page=1&annotation=a%0Ab')).not.toThrow();
        expect(findPdfPreviewTarget(handle, '#page=1&annotation=a%0Ab')?.section).toBe(section);
    });

    it('uses PDF++ selected spans when its text layer has no textDivs', () => {
        const page = document.createElement('div');
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const first = document.createElement('span');
        first.textContent = 'FIRST';
        const selected = document.createElement('span');
        selected.className = 'selected textLayerNode';
        selected.textContent = 'SELECTED TEXT';
        selected.getBoundingClientRect = () => new DOMRect(30, 40, 120, 18);
        layer.append(first, selected);
        page.appendChild(layer);
        const handle = {
            pdfViewer: { currentPageNumber: 1, getPageView: () => ({ div: page, textLayer: { div: layer } }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
        const target = findPdfPreviewTarget(handle, '#page=1&selection=2,0,2,12');
        expect(target?.kind).toBe('selection');
        expect(target?.spans).toEqual([selected]);
        expect(target?.fragments.map(({ left, width }) => [left, width])).toEqual([[30, 120]]);
    });

    it('prefers PDF++ selected spans even when its text indices are in range', () => {
        const page = document.createElement('div');
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const wrong = document.createElement('span');
        wrong.textContent = 'WRONG ITEM';
        wrong.getBoundingClientRect = () => new DOMRect(0, 0, 10, 10);
        const selected = document.createElement('span');
        selected.className = 'selected textLayerNode';
        selected.textContent = 'SELECTED ITEM';
        selected.getBoundingClientRect = () => new DOMRect(40, 60, 90, 18);
        layer.append(wrong, selected);
        page.appendChild(layer);
        const handle = {
            pdfViewer: { currentPageNumber: 1, getPageView: () => ({ div: page, textLayer: { div: layer } }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
        (window as unknown as { pdfPlus: unknown }).pdfPlus = { lib: {} };
        try {
            const target = findPdfPreviewTarget(handle, '#page=1&selection=0,0,0,5');
            expect(target?.spans).toEqual([selected]);
            expect(target?.fragments.map(({ left, top }) => [left, top])).toEqual([[40, 60]]);
        } finally {
            delete (window as unknown as { pdfPlus?: unknown }).pdfPlus;
        }
    });

    it('matches text spans under a highlight annotation that has no svg shapes', () => {
        const page = document.createElement('div');
        page.className = 'page';
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        page.appendChild(layer);
        const span = document.createElement('span');
        span.textContent = 'HIGHLIGHTED';
        span.style.fontSize = '12px';
        layer.appendChild(span);
        const section = document.createElement('section');
        section.dataset.annotationId = '83R';
        section.className = 'highlightAnnotation';
        page.appendChild(section);
        const rect = (element: Element, left: number, top: number, right: number, bottom: number): void => {
            element.getBoundingClientRect = () => ({
                left, top, right, bottom,
                width: right - left, height: bottom - top,
                x: left, y: top, toJSON: () => ({}),
            }) as DOMRect;
        };
        rect(section, 10, 100, 300, 120);
        rect(span, 20, 104, 150, 116);
        const handle = {
            pdfViewer: { currentPageNumber: 1, getPageView: () => ({ div: page, textLayer: { div: layer } }) },
            scrollContainer: page,
            pdfDocument: {},
            containerEl: page,
        } as unknown as PdfViewerHandle;
        const target = findPdfPreviewTarget(handle, '#page=1&annotation=83R');
        expect(target?.spans).toEqual([span]);
        expect(target?.painted).toBeNull();
        expect(target?.fontPx).toBe(12);
        expect(target?.fragments).toHaveLength(1);
        expect(target?.fragments[0]?.right).toBe(300);

        rect(section, 20, 100, 150, 140);
        section.innerHTML = '<svg class="quadrilateralsContainer"><defs><clipPath clipPathUnits="objectBoundingBox"><rect x="0.5" y="0" width="0.5" height="0.5"/><rect x="0" y="0.5" width="0.4" height="0.5"/></clipPath></defs></svg>';
        const wrapped = findPdfPreviewTarget(handle, '#page=1&annotation=83R');
        expect(wrapped?.fragments.map(({ left, top, right, bottom }) => [left, top, right, bottom])).toEqual([
            [85, 100, 150, 120], [20, 120, 72, 140],
        ]);
    });

    it.each([false, true])('resolves sparse text-item IDs independently of selected markup (PDF++: %s)', (pdfPlus) => {
        const page = document.createElement('div');
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        page.appendChild(layer);
        const spans = ['HEADER', 'office', 'MULTILINE FIRST', 'MULTILINE LAST'].map((text, index) => {
            const span = document.createElement('span');
            span.className = 'textLayerNode';
            span.dataset.idx = String([0, 10, 14, 15][index]);
            span.textContent = text;
            layer.appendChild(span);
            return span;
        });
        const partial = document.createElement('span');
        partial.className = 'selected';
        partial.textContent = 'MULTILINE FIRST';
        spans[2].replaceChildren(partial);
        partial.getBoundingClientRect = () => new DOMRect(10, 50, 100, 15);
        const range = document.createRange();
        Object.defineProperty(range, 'getClientRects', { value: () => [new DOMRect(10, 50, 100, 15), new DOMRect(10, 75, 100, 15)] });
        const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
        if (pdfPlus) (window as unknown as { pdfPlus: unknown }).pdfPlus = { lib: {} };
        const handle = {
            pdfViewer: { currentPageNumber: 1, getPageView: () => ({ div: page, textLayer: { div: layer, textDivs: spans } }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
        try {
            const target = findPdfPreviewTarget(handle, '#page=1&selection=14,0,15,14');
            expect(target?.spans).toEqual(spans.slice(2));
            expect(range.startContainer).toBe(partial.firstChild);
            expect(range.endContainer).toBe(spans[3].firstChild);
            expect(range.endOffset).toBe(14);
            expect(target?.fragments).toHaveLength(2);
            const word = findPdfPreviewTarget(handle, '#page=1&selection=10,0,10,6');
            expect(word?.spans).toEqual([spans[1]]);
            expect(range.startContainer).toBe(spans[1].firstChild);
        } finally {
            createRange.mockRestore();
        }
    });

    it('uses the selected character range instead of a stale selected span', () => {
        const page = document.createElement('div');
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        page.appendChild(layer);
        const decoration = document.createElement('span');
        decoration.textContent = 'DECORATION';
        const text = document.createElement('span');
        text.textContent = 'ALPHA BRAVO';
        const stale = document.createElement('span');
        stale.className = 'selected';
        stale.textContent = 'OTHER';
        layer.append(decoration, text, stale);
        const box = (left: number, width: number) => ({ left, top: 20, width, height: 10, right: left + width, bottom: 30, x: left, y: 20, toJSON: () => ({}) }) as DOMRect;
        text.getBoundingClientRect = () => box(10, 110);
        stale.getBoundingClientRect = () => box(200, 50);
        const range = document.createRange();
        Object.defineProperty(range, 'getClientRects', { value: () => [box(70, 50)] });
        const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
        const handle = {
            pdfViewer: { currentPageNumber: 1, getPageView: () => ({ div: page, textLayer: { div: layer, textDivs: [text, stale] } }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
        try {
            const target = findPdfPreviewTarget(handle, '#page=1&selection=0,6,0,11');
            expect(target?.spans).toEqual([text]);
            expect(target?.fragments.map(({ left, width }) => [left, width])).toEqual([[70, 50]]);
            expect([range.startContainer, range.startOffset, range.endContainer, range.endOffset]).toEqual([text.firstChild, 6, text.firstChild, 11]);
        } finally {
            createRange.mockRestore();
        }
    });

    it('matches the full configured note text size', () => {
        try {
            document.body.style.setProperty('--font-text-size', '20px');
            expect(minReadablePreviewPx(document)).toBe(20);
            document.body.style.setProperty('--font-text-size', '12px');
            expect(minReadablePreviewPx(document)).toBe(12);
        } finally {
            document.body.style.removeProperty('--font-text-size');
        }
    });
});

describe('PDF rectangle targets', () => {
    function rectHandle(viewport?: { width: number; height: number; convertToViewportRectangle?: (rect: number[]) => number[] }): PdfViewerHandle {
        const page = document.createElement('div');
        page.className = 'page';
        page.getBoundingClientRect = () => ({
            left: 100, top: 50, right: 700, bottom: 950, width: 600, height: 900, x: 100, y: 50, toJSON: () => ({}),
        }) as DOMRect;
        return {
            pdfViewer: { currentPageNumber: 2, getPageView: () => ({ div: page, ...(viewport ? { viewport } : {}) }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
    }

    it('parses a rect subpath and rejects malformed ones', () => {
        expect(parsePdfSubpath('#page=2&rect=60,180,540,420')).toEqual({ page: 2, rect: [60, 180, 540, 420] });
        expect(parsePdfSubpath('#rect=1,2,3')).toEqual({});
    });

    it('maps a rect subpath onto the rendered page region', () => {
        const handle = rectHandle({ width: 600, height: 900, convertToViewportRectangle: () => [120, 300, 480, 620] });
        const target = findPdfPreviewTarget(handle, '#page=2&rect=60,180,540,420');
        expect(target?.kind).toBe('rect');
        expect(target?.spans).toEqual([]);
        expect(target?.section).toBeNull();
        expect(target?.fontPx).toBeNull();
        expect(target?.pageEl).toBe(handle.scrollContainer);
        expect(target?.fragments.map(({ left, top, width, height }) => [left, top, width, height])).toEqual([[220, 350, 360, 320]]);
    });

    it('scales the mapped region to the rendered page size', () => {
        const handle = rectHandle({ width: 300, height: 450, convertToViewportRectangle: () => [120, 300, 480, 620] });
        const target = findPdfPreviewTarget(handle, '#page=2&rect=60,180,540,420');
        expect(target?.fragments.map(({ left, top, width, height }) => [left, top, width, height])).toEqual([[340, 650, 720, 640]]);
    });

    it('measures text inside a rectangle for readable zoom without including outside text', () => {
        const handle = rectHandle({ width: 600, height: 900, convertToViewportRectangle: () => [120, 300, 480, 620] });
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const inside = document.createElement('span');
        inside.style.fontSize = '18px';
        inside.getBoundingClientRect = () => new DOMRect(240, 400, 100, 18);
        const outside = document.createElement('span');
        outside.style.fontSize = '48px';
        outside.getBoundingClientRect = () => new DOMRect(240, 100, 100, 48);
        layer.append(inside, outside);
        handle.scrollContainer.append(layer);
        document.body.append(handle.scrollContainer);
        try {
            const target = findPdfPreviewTarget(handle, '#page=2&rect=60,180,540,420');
            expect(target?.spans).toEqual([inside]);
            expect(target?.fontPx).toBe(18);
            expect(target?.fragments).toHaveLength(1);
        } finally {
            handle.scrollContainer.remove();
        }
    });

    it('falls back to a page preview when the rectangle cannot be mapped', () => {
        for (const handle of [rectHandle(), rectHandle({
            width: 600,
            height: 900,
            convertToViewportRectangle: () => { throw new Error('no viewport'); },
        })]) {
            const target = findPdfPreviewTarget(handle, '#page=2&rect=60,180,540,420');
            expect(target?.kind).toBe('page');
            expect(target?.fragments).toEqual([]);
        }
    });
});
