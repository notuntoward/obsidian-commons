import { describe, expect, it } from 'vitest';
import type { PdfViewerHandle } from '../src/pdf';
import {
    buildPdfAnnotationSubpath, buildPdfInkOutline, findPdfPreviewTarget, pdfAnnotationKindForSection,
    pdfAnnotationSectionHit, pdfNativeHighlightsAtPoint, pdfSubpathAnnotationIds, parsePdfSubpath,
    queryPdfAnnotationSections, resolvePdfInkGroup,
} from '../src/pdf';
import { pdfNativeHighlightsAtPoint as hitFromBacklinks } from '../src/pdf/backlinks';
import { outlinePathFromBoxes } from '../src/pdf/ink-groups';

function setRect(element: Element, left: number, top: number, width: number, height: number): DOMRect {
    const rect = new DOMRect(left, top, width, height);
    element.getBoundingClientRect = () => rect;
    return rect;
}

function identityMatrix(tx = 0, ty = 0): DOMMatrix {
    return { a: 1, b: 0, c: 0, d: 1, e: tx, f: ty } as DOMMatrix;
}

function makeInkSection(
    id: string,
    rect: { left: number; top: number; width: number; height: number },
    polylines: { points: string; matrix?: DOMMatrix }[] = [],
): HTMLElement {
    const section = document.createElement('section');
    section.className = 'inkAnnotation';
    section.dataset.annotationId = id;
    setRect(section, rect.left, rect.top, rect.width, rect.height);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
    svg.setAttribute('width', String(rect.width));
    svg.setAttribute('height', String(rect.height));
    svg.getScreenCTM = () => identityMatrix(rect.left, rect.top);
    for (const item of polylines) {
        const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline') as SVGPolylineElement;
        polyline.setAttribute('points', item.points);
        polyline.getScreenCTM = () => item.matrix ?? identityMatrix(rect.left, rect.top);
        svg.appendChild(polyline);
    }
    section.appendChild(svg);
    return section;
}

describe('rendered PDF annotation geometry', () => {
    it('hit-tests visible ink strokes, not the empty interior of a drawing', () => {
        const section = makeInkSection('1R', { left: 100, top: 50, width: 60, height: 40 }, [
            { points: '0,0 60,0 60,40 0,40 0,0' },
        ]);
        expect(pdfAnnotationSectionHit(section, 130, 50)).toBe(true);
        expect(pdfAnnotationSectionHit(section, 130, 70)).toBe(false);
        expect(pdfAnnotationSectionHit(section, 90, 70)).toBe(false);
    });

    it('accepts clicks inside the thick rendered band of a highlighter stroke', () => {
        const section = makeInkSection('2075R', { left: 100, top: 50, width: 60, height: 20 }, [
            { points: '2,10 58,10' },
        ]);
        expect(pdfAnnotationSectionHit(section, 130, 58)).toBe(true);
        expect(pdfAnnotationSectionHit(section, 130, 51)).toBe(true);
        expect(pdfAnnotationSectionHit(section, 130, 90)).toBe(false);
    });

    it('clips stale ink geometry outside the annotation viewport for hit testing and outlines', () => {
        const section = makeInkSection('2068R', { left: 100, top: 50, width: 20, height: 10 }, [
            { points: '2,5 18,5 500,5' },
        ]);
        expect(pdfAnnotationSectionHit(section, 110, 55)).toBe(true);
        expect(pdfAnnotationSectionHit(section, 300, 55)).toBe(false);
        const outline = buildPdfInkOutline([section]);
        expect(outline?.boxes[0]).toEqual({ left: 100, top: 50, right: 120, bottom: 60 });
    });

    it('hit-tests text boxes anywhere inside their rect and shapes only on their edge', () => {
        const textBox = document.createElement('section');
        textBox.className = 'freeTextAnnotation';
        setRect(textBox, 10, 20, 40, 60);
        expect(pdfAnnotationSectionHit(textBox, 30, 50)).toBe(true);
        expect(pdfAnnotationSectionHit(textBox, 30, 90)).toBe(false);

        const square = document.createElement('section');
        square.className = 'squareAnnotation';
        setRect(square, 10, 20, 40, 60);
        expect(pdfAnnotationSectionHit(square, 10, 40)).toBe(true);
        expect(pdfAnnotationSectionHit(square, 30, 50)).toBe(false);

        const line = document.createElement('section');
        line.className = 'lineAnnotation';
        setRect(line, 10, 20, 40, 20);
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const segment = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        segment.setAttribute('x1', '0'); segment.setAttribute('y1', '0');
        segment.setAttribute('x2', '40'); segment.setAttribute('y2', '20');
        (segment as unknown as { getScreenCTM: () => DOMMatrix }).getScreenCTM = () => identityMatrix(10, 20);
        svg.appendChild(segment);
        line.appendChild(svg);
        expect(pdfAnnotationSectionHit(line, 30, 30)).toBe(true);
        expect(pdfAnnotationSectionHit(line, 12, 38)).toBe(false);

        const stamp = document.createElement('section');
        stamp.className = 'stampAnnotation';
        setRect(stamp, 50, 50, 30, 20);
        expect(pdfAnnotationSectionHit(stamp, 60, 60)).toBe(true);
        expect(pdfAnnotationKindForSection(stamp)).toBe('annotation');
    });

    it('builds a page-local selection outline for one annotation and a group of strokes', () => {
        const section = makeInkSection('1R', { left: 100, top: 60, width: 20, height: 20 });
        const origin = { left: 100, top: 60 };
        const single = buildPdfInkOutline([section], { origin });
        expect(single?.boxes).toEqual([{ left: 100, top: 60, right: 120, bottom: 80 }]);
        expect(single?.path).toBe(outlinePathFromBoxes([{ left: 0, top: 0, right: 20, bottom: 20 }], { radius: 4 }));

        const first = makeInkSection('1R', { left: 100, top: 100, width: 10, height: 10 }, [{ points: '0,0 10,10' }]);
        const second = makeInkSection('2R', { left: 140, top: 100, width: 10, height: 10 }, [{ points: '0,0 10,10' }]);
        const group = buildPdfInkOutline([first, second], { page: document.createElement('div') });
        expect(group).not.toBeNull();
        expect(group!.boxes.every((box) => box.left >= 98 && box.right <= 153)).toBe(true);
        expect(group!.bounds.left).toBeLessThan(140);
        expect(group!.bounds.right).toBeGreaterThan(140);
        expect(group!.path).toContain('M');
    });

    it('pads text box preview fragments by 4px and skips printed spans underneath', () => {
        const page = document.createElement('div');
        page.className = 'page';
        page.dataset.pageNumber = '10';
        setRect(page, 100, 50, 600, 800);
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const span = document.createElement('span');
        span.textContent = 'printed words';
        setRect(span, 200, 100, 100, 12);
        layer.appendChild(span);
        page.appendChild(layer);
        const textBox = document.createElement('section');
        textBox.className = 'freeTextAnnotation';
        textBox.dataset.annotationId = '2079R';
        setRect(textBox, 500, 100, 60, 40);
        page.appendChild(textBox);
        const handle = {
            pdfViewer: { currentPageNumber: 10, getPageView: () => ({ div: page, textLayer: { div: layer, textDivs: [span] } }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
        const target = findPdfPreviewTarget(handle, '#page=10&annotation=2079R');
        expect(target?.spans).toEqual([]);
        expect(target?.painted).toBe(textBox);
        expect(target?.fragments[0]?.left).toBe(496);
        expect(target?.fragments[0]?.top).toBe(96);
        expect(target?.fragments[0]?.right).toBe(564);
        expect(target?.fragments[0]?.bottom).toBe(144);
    });

    it('resolves explicit drawing strokes, tolerates missing members and falls back when all are missing', () => {
        const page = document.createElement('div');
        page.className = 'page';
        page.dataset.pageNumber = '10';
        setRect(page, 100, 50, 600, 800);
        const first = makeInkSection('1952R', { left: 200, top: 100, width: 10, height: 10 });
        const second = makeInkSection('1956R', { left: 240, top: 100, width: 10, height: 10 });
        page.append(first, second);
        const unused = document.createElement('section');
        unused.className = 'highlightAnnotation';
        unused.dataset.annotationId = 'other';
        page.appendChild(unused);
        const handle = {
            pdfViewer: { currentPageNumber: 10, getPageView: () => ({ div: page }) },
            scrollContainer: page,
        } as unknown as PdfViewerHandle;
        const target = findPdfPreviewTarget(handle, '#page=10&annotation=1952R&strokes=1952R,missing,1956R');
        expect(target?.sections).toEqual([first, second]);
        expect(target?.section).toBe(first);
        expect(target?.spans).toEqual([]);
        expect(target?.painted).toBeNull();
        expect(target?.outlinePath).toBeTruthy();
        expect(target?.fragments.length).toBeGreaterThan(0);
        expect(queryPdfAnnotationSections(page, 10, ['1956R', '1952R'])).toEqual([second, first]);

        const allMissing = findPdfPreviewTarget(handle, '#page=10&annotation=999R&strokes=999R,998R');
        expect(allMissing?.kind).toBe('page');
        expect(allMissing?.outlinePath).toBeUndefined();
    });

    it('resolves the geometric ink group from live PDF.js page annotations', async () => {
        const page = { getAnnotations: async () => [
            { id: '1R', subtype: 'Ink', rect: [10, 20, 30, 40], color: Uint8Array.from([0, 0, 255]), borderStyle: { rawWidth: 1, width: 1 } },
            { id: '2R', subtype: 'Ink', rect: [32, 20, 52, 40], color: Uint8Array.from([0, 0, 255]), borderStyle: { rawWidth: 1, width: 1 } },
            { id: '3R', subtype: 'Ink', rect: [400, 20, 420, 40], color: Uint8Array.from([0, 0, 255]), borderStyle: { rawWidth: 1, width: 1 } },
            { id: '4R', subtype: 'Highlight', rect: [10, 20, 30, 40] },
        ] };
        const pdfDocument = { numPages: 1, getPage: async (number: number) => {
            if (number !== 1) throw new Error('unexpected page');
            return page;
        } };
        const viewer = { currentScale: 1, pdfDocument };
        (window as unknown as { pdfPlus: unknown }).pdfPlus = {
            lib: { getPDFViewer: () => viewer, getPDFDocument: () => pdfDocument },
        };
        try {
            const view = { getViewType: () => 'pdf', containerEl: document.createElement('div') };
            await expect(resolvePdfInkGroup(view, 1, '2R')).resolves.toEqual(['1R', '2R']);
            await expect(resolvePdfInkGroup(view, 1, '3R')).resolves.toEqual(['3R']);
            await expect(resolvePdfInkGroup(view, 1, '4R')).resolves.toBeNull();
        } finally {
            delete (window as unknown as { pdfPlus?: unknown }).pdfPlus;
        }
    });

    it('builds and parses explicit stroke subpaths', () => {
        expect(buildPdfAnnotationSubpath(10, '1952R', ['1952R', '1956R', '1956R']))
            .toBe('#page=10&annotation=1952R&strokes=1952R,1956R');
        expect(buildPdfAnnotationSubpath(10, '2079R')).toBe('#page=10&annotation=2079R');
        expect(buildPdfAnnotationSubpath(0, '2079R')).toBeNull();
        expect(buildPdfAnnotationSubpath(10, '2079R', ['bad'])).toBeNull();
        expect(parsePdfSubpath('#page=10&annotation=1952R&strokes=1952R,1956R,1952R')).toEqual({
            page: 10, annotation: '1952R', strokes: ['1952R', '1956R'],
        });
        expect(pdfSubpathAnnotationIds(parsePdfSubpath('#page=10&annotation=1952R&strokes=1952R,1956R')))
            .toEqual(['1952R', '1956R']);
    });

    it('finds ink through the text layer only when the pointer is near ink', () => {
        const page = document.createElement('div');
        page.className = 'page';
        page.dataset.pageNumber = '10';
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const span = document.createElement('span');
        span.textContent = 'text';
        layer.appendChild(span);
        page.appendChild(layer);
        const ink = makeInkSection('1952R', { left: 100, top: 50, width: 40, height: 40 }, [
            { points: '0,0 40,0 40,40 0,40 0,0' },
        ]);
        page.appendChild(ink);
        document.body.appendChild(page);
        try {
            expect(hitFromBacklinks(span, 120, 50)).toEqual([ink]);
            expect(hitFromBacklinks(span, 120, 70)).toEqual([]);
            expect(pdfNativeHighlightsAtPoint(span, 120, 50)).toEqual([ink]);
            expect(pdfNativeHighlightsAtPoint(ink, 120, 70)).toEqual([]);
        } finally {
            page.remove();
        }
    });
});
