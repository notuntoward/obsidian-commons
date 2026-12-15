import { afterEach, describe, expect, it } from 'vitest';
import { findPdfPreviewTarget, parsePdfSubpath, resolvePdfViewerForView, type PdfViewerHandle } from '../src/pdf';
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

    it('derives the readable size from the note text size', () => {
        document.body.style.setProperty('--font-text-size', '20px');
        expect(minReadablePreviewPx(document)).toBe(15);
        document.body.style.setProperty('--font-text-size', '12px');
        expect(minReadablePreviewPx(document)).toBe(11);
        document.body.style.removeProperty('--font-text-size');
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

    it('returns null when the page view cannot map the rectangle', () => {
        expect(findPdfPreviewTarget(rectHandle(), '#page=2&rect=60,180,540,420')).toBeNull();
        const throwing = rectHandle({
            width: 600,
            height: 900,
            convertToViewportRectangle: () => { throw new Error('no viewport'); },
        });
        expect(findPdfPreviewTarget(throwing, '#page=2&rect=60,180,540,420')).toBeNull();
    });
});
