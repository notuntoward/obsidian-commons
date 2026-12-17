import { describe, expect, it, vi } from 'vitest';
import { MockApp, MockTFile } from '../src/testing/obsidian-mock';
import { discoverPdfBacklinks, installPdfBacklinkHighlights } from '../src/pdf';

describe('PDF backlink discovery and highlights', () => {
    it('preserves duplicate resolved occurrences and reports unresolved targets', () => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        const first = new MockTFile('first.md', 'first');
        const second = new MockTFile('second.md', 'second');
        app.vault.getMarkdownFiles = () => [first, second];
        const vault = app.vault as unknown as { getAbstractFileByPath: (path: string) => unknown };
        const metadata = app.metadataCache as unknown as {
            getFileCache: (file: unknown) => unknown;
            getFirstLinkpathDest: (path: string, sourcePath: string) => unknown;
        };
        vault.getAbstractFileByPath = (path: string) => path === pdf.path ? pdf : path === first.path ? first : path === second.path ? second : null;
        metadata.getFileCache = (file: unknown) => file === first
            ? {
                links: [
                    { link: 'sample.pdf#page=2&selection=2,0,2,12&color=yellow', original: '[[sample.pdf#page=2&selection=2,0,2,12&color=yellow]]', displayText: '', position: { start: { line: 1, col: 0, offset: 0 }, end: { line: 1, col: 50, offset: 50 } } },
                    { link: 'sample.pdf#page=2&selection=2,0,2,12&color=yellow', original: '[[sample.pdf#page=2&selection=2,0,2,12&color=yellow]]', displayText: '', position: { start: { line: 4, col: 0, offset: 60 }, end: { line: 4, col: 50, offset: 110 } } },
                ],
            }
            : file === second
                ? { embeds: [{ link: 'sample.pdf#page=1&selection=0,0,0,5&color=blue', original: '![[sample.pdf#page=1&selection=0,0,0,5&color=blue]]', displayText: '', position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 60, offset: 60 } } }] }
                : null;
        metadata.getFirstLinkpathDest = (path: string, sourcePath: string) => path === 'sample.pdf' && sourcePath === first.path ? pdf : null;

        const occurrences = discoverPdfBacklinks(app as never, pdf as never);

        expect(occurrences.resolved).toHaveLength(2);
        expect(occurrences.resolved.map((entry) => entry.occurrence)).toEqual([0, 1]);
        expect(occurrences.resolved.map((entry) => entry.matchCount)).toEqual([2, 2]);
        expect(occurrences.unresolved).toHaveLength(1);
        expect(occurrences.unresolved[0]?.sourcePath).toBe(second.path);
    });

    it('paints one independent overlay per resolved selection without reacting to its own DOM writes', async () => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        const source = new MockTFile('source.md', 'source');
        app.vault.getMarkdownFiles = () => [source];
        const vault = app.vault as unknown as { getAbstractFileByPath: (path: string) => unknown };
        const metadata = app.metadataCache as unknown as {
            getFileCache: (file: unknown) => unknown;
            getFirstLinkpathDest: (path: string, sourcePath: string) => unknown;
        };
        vault.getAbstractFileByPath = (path: string) => path === pdf.path ? pdf : path === source.path ? source : null;
        metadata.getFileCache = () => ({
            links: [
                { link: 'sample.pdf#page=1&selection=0,0,0,5&color=yellow', original: '[[sample.pdf#page=1&selection=0,0,0,5&color=yellow]]', displayText: '', position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 60, offset: 60 } } },
            ],
        });
        metadata.getFirstLinkpathDest = (path: string) => path === 'sample.pdf' ? pdf : null;
        const page = document.createElement('div');
        page.className = 'page';
        page.dataset.pageNumber = '1';
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const item = document.createElement('span');
        item.className = 'textLayerNode';
        item.dataset.idx = '0';
        item.textContent = 'HELLO';
        item.getBoundingClientRect = () => new DOMRect(20, 30, 50, 18);
        layer.append(item);
        page.append(layer);
        page.getBoundingClientRect = () => new DOMRect(0, 0, 600, 800);
        document.body.append(page);

        const leaf = {
            view: {
                getViewType: () => 'pdf',
                file: pdf,
                containerEl: page,
                viewer: { child: { pdfDocument: { numPages: 1 }, pdfViewer: { pdfViewer: {
                    currentScale: 1,
                    currentPageNumber: 1,
                    getPageView: () => ({
                        div: page,
                        textLayer: { div: layer, textDivs: [item] },
                        viewport: { width: 600, height: 800 },
                    }),
                    eventBus: { on: vi.fn(), off: vi.fn() },
                } } } },
            },
        };
        const workspace = app.workspace as unknown as { getLeavesOfType: (type: string) => unknown[] };
        workspace.getLeavesOfType = () => [leaf];
        const originalGetClientRects = Range.prototype.getClientRects;
        Object.defineProperty(Range.prototype, 'getClientRects', {
            configurable: true,
            value() {
                return [new DOMRect(20, 30, 50, 18)];
            },
        });

        const onStatus = vi.fn();
        let dispose = () => {};
        try {
            dispose = installPdfBacklinkHighlights(app as never, {
                getColor: () => 'yellow',
                onStatus,
            });

            expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(1);
            expect(page.querySelector('.commons-pdf-backlink-highlight')?.getAttribute('data-source')).toBe(source.path);
            await new Promise((resolve) => setTimeout(resolve, 100));
            expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(1);
            expect(onStatus).toHaveBeenCalledOnce();
        } finally {
            dispose();
            if (originalGetClientRects) {
                Object.defineProperty(Range.prototype, 'getClientRects', { configurable: true, value: originalGetClientRects });
            } else {
                Reflect.deleteProperty(Range.prototype, 'getClientRects');
            }
        }
        expect(page.querySelectorAll('.commons-pdf-backlink-layer'), 'disposal removes the owned overlay layer').toHaveLength(0);
        page.remove();
    });

    it.each([
        ['paints indexed text after the viewer becomes ready', true],
        ['does not mistake transient selected text for a saved backlink', false],
    ])('%s', async (_description, indexed) => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf');
        const source = new MockTFile('source.md');
        app.vault.getMarkdownFiles = () => [source];
        Reflect.set(app.metadataCache, 'getFileCache', () => ({
            links: [{
                link: 'sample.pdf#page=1&selection=0,0,0,5',
                original: '[[sample.pdf#page=1&selection=0,0,0,5]]',
                position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 38, offset: 38 } },
            }],
        }));
        Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => pdf);
        const container = document.createElement('div');
        const page = document.createElement('div');
        page.className = 'page';
        page.getBoundingClientRect = () => new DOMRect(0, 0, 600, 800);
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const item = document.createElement('span');
        item.className = indexed ? 'textLayerNode' : 'selected';
        if (indexed) item.dataset.idx = '0';
        item.textContent = 'HELLO';
        item.getBoundingClientRect = () => new DOMRect(20, 30, 50, 18);
        layer.append(item);
        page.append(layer);
        document.body.append(container);
        const view = { getViewType: () => 'pdf', file: pdf, containerEl: container };
        Reflect.set(app.workspace, 'getLeavesOfType', () => [{ view }]);
        const original = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
        Object.defineProperty(Range.prototype, 'getClientRects', {
            configurable: true, value: () => [new DOMRect(20, 30, 50, 18)],
        });
        const dispose = installPdfBacklinkHighlights(app as never);
        try {
            Reflect.set(view, 'viewer', { child: { pdfDocument: { numPages: 1 }, pdfViewer: { pdfViewer: {
                currentScale: 1,
                getPageView: () => ({ div: page, textLayer: { div: layer, textDivs: indexed ? [item] : [] } }),
            } } } });
            container.append(page);
            await new Promise((resolve) => setTimeout(resolve, 200));
            expect(container.querySelectorAll('.commons-pdf-backlink-highlight'), 'only indexed saved selections are painted').toHaveLength(indexed ? 1 : 0);
        } finally {
            dispose();
            if (original) Object.defineProperty(Range.prototype, 'getClientRects', original);
            else Reflect.deleteProperty(Range.prototype, 'getClientRects');
            container.remove();
        }
    });
});
