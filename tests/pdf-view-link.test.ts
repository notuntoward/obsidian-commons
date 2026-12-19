import { describe, expect, it } from 'vitest';
import {
    buildPdfPageSubpath,
    buildPdfRectSubpath,
    buildPdfViewSubpath,
    capturePdfAnnotationGeometry,
    capturePdfRectSubpath,
    capturePdfViewPosition,
    parsePdfSubpath,
    scrollToPdfViewPosition,
} from '../src/pdf';

describe('PDF page and view links', () => {
    it('builds page links and rejects invalid page numbers', () => {
        expect(buildPdfPageSubpath(3)).toBe('#page=3');
        expect(buildPdfPageSubpath(0)).toBeNull();
        expect(buildPdfPageSubpath(1.5)).toBeNull();
    });

    it('builds PDF++-compatible view links and rejects invalid coordinates', () => {
        expect(buildPdfViewSubpath({ page: 2, left: 56.25, top: 600, zoom: 1.5 }))
            .toBe('#page=2&offset=56.25,600,1.5');
        expect(buildPdfViewSubpath({ page: 46, left: 54, top: 744 }))
            .toBe('#page=46&offset=54,744');
        expect(buildPdfViewSubpath({ page: 2, left: Number.NaN, top: 600, zoom: 1 }))
            .toBeNull();
        expect(buildPdfViewSubpath({ page: 2, left: 0, top: 600, zoom: 0 }))
            .toBeNull();
    });

    it('normalizes PDF rectangle coordinates and rejects empty regions', () => {
        const subpath = buildPdfRectSubpath(5, [300, 700, 100, 500]);
        expect(subpath).toBe('#page=5&rect=100,500,300,700');
        if (subpath) expect(parsePdfSubpath(subpath)).toEqual({ page: 5, rect: [100, 500, 300, 700] });
        expect(buildPdfRectSubpath(5, [100, 500, 100, 700])).toBeNull();
        expect(buildPdfRectSubpath(0, [100, 500, 300, 700])).toBeNull();
    });

    it('maps all four screen corners through the rotated, cropped PDF viewport', () => {
        const page = document.createElement('div');
        page.dataset.pageNumber = '5';
        page.getBoundingClientRect = () => new DOMRect(100, 200, 400, 600);
        const viewport = {
            width: 800,
            height: 1200,
            convertToPdfPoint: (x: number, y: number): [number, number] => [y + 50, 820 - x],
        };
        expect(capturePdfRectSubpath(page, viewport, new DOMRect(150, 250, 100, 100)))
            .toBe('#page=5&rect=150,520,350,720');
        expect(capturePdfRectSubpath(page, viewport, new DOMRect(0, 0, 20, 20))).toBeNull();
        expect(capturePdfRectSubpath(page, {
            ...viewport,
            convertToPdfPoint: () => [Number.NaN, 0],
        }, new DOMRect(150, 250, 100, 100))).toBeNull();
    });

    it('maps each selected line into separate rotated PDF quadrilaterals', () => {
        const page = document.createElement('div');
        page.dataset.pageNumber = '5';
        page.getBoundingClientRect = () => new DOMRect(100, 200, 400, 600);
        const viewport = {
            width: 800, height: 1200, offset: 50,
            convertToPdfPoint(x: number, y: number): [number, number] { return [y + this.offset, 820 - x]; },
        };
        expect(capturePdfAnnotationGeometry(page, viewport, [
            new DOMRect(150, 250, 100, 20),
            new DOMRect(150, 300, 75, 20),
        ])).toEqual({
            rect: [150, 520, 290, 720],
            quads: [150, 720, 150, 520, 190, 720, 190, 520, 250, 720, 250, 570, 290, 720, 290, 570],
        });
    });

    it('rounds captured rectangle coordinates to PDF++ copy precision', () => {
        const page = document.createElement('div');
        page.dataset.pageNumber = '2';
        page.getBoundingClientRect = () => new DOMRect(100, 200, 400, 600);
        const viewport = {
            width: 800,
            height: 1200,
            convertToPdfPoint: (x: number, y: number): [number, number] => [x + 0.4, y + 0.4],
        };

        expect(capturePdfRectSubpath(page, viewport, new DOMRect(150, 250, 100, 100)))
            .toBe('#page=2&rect=100,100,300,300');
    });

    it('maps the visible PDF viewport origin through the page view transform', () => {
        const page = document.createElement('div');
        page.getBoundingClientRect = () => new DOMRect(100, 200, 400, 600);
        const scrollContainer = document.createElement('div');
        scrollContainer.getBoundingClientRect = () => new DOMRect(150, 300, 300, 400);
        Object.defineProperty(scrollContainer, 'clientLeft', { value: 2 });
        Object.defineProperty(scrollContainer, 'clientTop', { value: 3 });
        const convertToPdfPoint = (x: number, y: number): [number, number] => [x * 2, y * -2 + 1200];
        const position = capturePdfViewPosition({
            pdfViewer: {
                currentScale: 1.5,
                currentPageNumber: 4,
                getPageView: (index) => index === 3 ? {
                    div: page,
                    viewport: { width: 800, height: 1200, convertToPdfPoint },
                } : undefined,
            },
            scrollContainer,
        });

        expect(position).toEqual({ page: 4, left: 208, top: 788, zoom: 1.5 });
    });

    it('returns null when the viewer cannot map its visible page position', () => {
        expect(capturePdfViewPosition({
            pdfViewer: { currentScale: 1, currentPageNumber: 1 },
            scrollContainer: document.createElement('div'),
        })).toBeNull();
    });

    it('captures the first visible page rather than the current page below it', () => {
        const scrollContainer = document.createElement('div');
        scrollContainer.getBoundingClientRect = () => new DOMRect(0, 100, 600, 600);
        const pages = [document.createElement('div'), document.createElement('div')];
        pages.forEach((element, index) => {
            element.dataset.pageNumber = String(index + 1);
            element.className = 'page';
            scrollContainer.appendChild(element);
            element.getBoundingClientRect = () => new DOMRect(0, -500 + index * 800, 600, 800);
        });
        const position = capturePdfViewPosition({
            pdfViewer: {
                currentScale: 1,
                currentPageNumber: 2,
                getPageView: (index) => ({
                    div: pages[index],
                    viewport: { width: 600, height: 800, convertToPdfPoint: (x, y) => [x, 800 - y] },
                }),
            },
            scrollContainer,
        });
        expect(position).toEqual({ page: 1, left: 0, top: 200, zoom: 1 });
    });

    it('scrolls to the requested point using the cropped and rotated page viewport', () => {
        const page = document.createElement('div');
        const scrollContainer = document.createElement('div');
        let scrollLeft = 10;
        let scrollTop = 20;
        Object.defineProperties(page, {
            clientLeft: { value: 2 },
            clientTop: { value: 3 },
            clientWidth: { value: 400 },
            clientHeight: { value: 600 },
        });
        Object.defineProperties(scrollContainer, {
            clientLeft: { value: 2 },
            clientTop: { value: 3 },
            clientWidth: { value: 300 },
            clientHeight: { value: 400 },
            scrollLeft: { get: () => scrollLeft, set: (value: number) => { scrollLeft = value; } },
            scrollTop: { get: () => scrollTop, set: (value: number) => { scrollTop = value; } },
        });
        page.getBoundingClientRect = () => new DOMRect(100 - scrollLeft, 200 - scrollTop, 400, 600);
        scrollContainer.getBoundingClientRect = () => new DOMRect(150, 300, 300, 400);
        const viewport = {
            width: 800,
            height: 1200,
            convertToViewportPoint: (left: number, top: number): [number, number] => [820 - top, left - 50],
            convertToPdfPoint: (x: number, y: number): [number, number] => [y + 50, 820 - x],
        };
        const handle = {
            pdfViewer: {
                currentScale: 1.5,
                currentPageNumber: 2,
                getPageView: (index: number) => index === 1 ? { div: page, viewport } : undefined,
            },
            scrollContainer,
        };
        const target = { page: 2, left: 500, top: 700, zoom: 1.5 };

        expect(scrollToPdfViewPosition(handle, target)).toBe(true);
        expect(capturePdfViewPosition(handle)).toEqual(target);
    });
});
