import { describe, expect, it, vi } from 'vitest';
import * as pdf from '../src/pdf';
import type { ResolvedPdfView } from '../src/pdf';

describe('PDF outline navigation links', () => {
    it('resolves a native row by ownership rather than its possibly repeated title', async () => {
        const first = document.createElement('div');
        const second = document.createElement('div');
        first.className = second.className = 'tree-item-self';
        const target = second.appendChild(document.createElement('span'));
        const pdfDocument = { numPages: 2 };
        const view = { viewer: { child: { pdfViewer: {
            pdfDocument,
            pdfOutlineViewer: { allItems: [
                { selfEl: first, item: { title: 'Chapter' }, getExplicitDestination: async () => [0, { name: 'XYZ' }, 0, 800, null] },
                { selfEl: second, item: { title: 'Chapter' }, getExplicitDestination: async () => [1, { name: 'XYZ' }, 54, 600, null] },
            ] },
        } } } };
        await expect(pdf.readPdfOutlineLinkForElement(view, target)).resolves.toEqual({
            title: 'Chapter', depth: 0, page: 2, offset: { left: 54, top: 600 },
        });
    });

    it.each([1, 3])('reveals the closest chapter without moving current page %s', async (current) => {
        const parent = { item: { title: 'Chapter' }, getPageNumber: async () => 2, setActive: vi.fn(), reveal: vi.fn() };
        const child = { parent, item: { title: 'Section' }, getPageNumber: async () => 2, setActive: vi.fn(), reveal: vi.fn() };
        const next = { item: { title: 'Next chapter' }, getPageNumber: async () => 4, setActive: vi.fn(), reveal: vi.fn() };
        const viewer = { currentPageNumber: current };
        const sidebar = { switchView: vi.fn() };
        const outline = { allItems: [child, parent, next], highlighted: next };
        const view = { viewer: { child: { pdfViewer: { pdfViewer: viewer, pdfSidebar: sidebar, pdfOutlineViewer: outline, pdfDocument: {} } } } };
        await expect(pdf.revealPdfOutlinePage(view)).resolves.toEqual({ page: 2, title: 'Chapter' });
        expect(parent.setActive).toHaveBeenCalledWith(true);
        expect(parent.reveal).toHaveBeenCalledOnce();
        expect(next.setActive).toHaveBeenCalledWith(false);
        expect(sidebar.switchView).toHaveBeenCalledWith(2, true);
        expect(viewer.currentPageNumber).toBe(current);
    });
    it('moves the native current entry among same-titled items and reveals only on change', () => {
        const entry = (title: string) => ({ item: { title }, setActive: vi.fn(), reveal: vi.fn() });
        const first = entry('Summary'), second = entry('Summary ');
        const outline = { allItems: [first, second], highlighted: first };
        const view = { viewer: { child: { pdfViewer: { pdfOutlineViewer: outline } } } };
        expect(pdf.setPdfOutlineCurrent(view, 'Summary', 1)).toBe(true);
        expect(first.setActive).toHaveBeenCalledWith(false);
        expect(second.setActive).toHaveBeenCalledWith(true);
        expect(outline.highlighted).toBe(second);
        pdf.setPdfOutlineCurrent(view, 'Summary', 1);
        expect(second.reveal).toHaveBeenCalledOnce();
        expect(pdf.setPdfOutlineCurrent(view, 'Missing', 0)).toBe(false);
    });
    it('resolves nested named and explicit destinations to one-based pages', async () => {
        const pageRef = {};
        const getDestination = vi.fn(async (name: string) =>
            name === 'chapter-one' ? [pageRef, { name: 'XYZ' }, 0, 800, null] : null);
        const getPageIndex = vi.fn(async (reference: unknown) => reference === pageRef ? 2 : -1);
        const view: ResolvedPdfView = {
            pdfViewer: {},
            pdfDocument: {
                numPages: 3,
                getOutline: async () => [
                    {
                        title: 'Chapter One',
                        dest: 'chapter-one',
                        items: [{ title: 'Section Two', dest: [1, { name: 'XYZ' }, 0, 400, null], items: [] }],
                    },
                    { title: 'External link', url: 'https://example.test', items: [] },
                ],
                getDestination,
                getPageIndex,
            },
            containerEl: document.createElement('div'),
        };
        const readPdfOutlineLinks = Reflect.get(pdf, 'readPdfOutlineLinks');

        expect(readPdfOutlineLinks).toBeTypeOf('function');
        if (typeof readPdfOutlineLinks !== 'function') return;

        await expect(Reflect.apply(readPdfOutlineLinks, undefined, [view])).resolves.toEqual([
            { title: 'Chapter One', page: 3, depth: 0, name: 'chapter-one', offset: { left: 0, top: 800 } },
            { title: 'Section Two', page: 2, depth: 1, offset: { left: 0, top: 400 } },
        ]);
        expect(getDestination).toHaveBeenCalledExactlyOnceWith('chapter-one');
        expect(getPageIndex).toHaveBeenCalledExactlyOnceWith(pageRef);
    });

    it('returns an empty list when the PDF has no outline', async () => {
        const view: ResolvedPdfView = {
            pdfViewer: {},
            pdfDocument: { numPages: 1, getOutline: async () => null },
            containerEl: document.createElement('div'),
        };
        const readPdfOutlineLinks = Reflect.get(pdf, 'readPdfOutlineLinks');

        expect(readPdfOutlineLinks).toBeTypeOf('function');
        if (typeof readPdfOutlineLinks !== 'function') return;

        await expect(Reflect.apply(readPdfOutlineLinks, undefined, [view])).resolves.toEqual([]);
    });

    it('retains explicit zoom and does not invent coordinates for page-fit destinations', async () => {
        const view: ResolvedPdfView = {
            pdfViewer: {},
            pdfDocument: {
                numPages: 2,
                getOutline: async () => [
                    { title: 'Zoomed', dest: [0, { name: 'XYZ' }, 54, 744, 1.25] },
                    { title: 'Page fit', dest: [1, { name: 'Fit' }] },
                    { title: 'Inherited coordinate', dest: [1, { name: 'XYZ' }, null, 744, 0] },
                ],
            },
            containerEl: document.createElement('div'),
        };
        await expect(pdf.readPdfOutlineLinks(view)).resolves.toEqual([
            { title: 'Zoomed', page: 1, depth: 0, offset: { left: 54, top: 744, zoom: 1.25 } },
            { title: 'Page fit', page: 2, depth: 0 },
            { title: 'Inherited coordinate', page: 2, depth: 0 },
        ]);
    });
});
