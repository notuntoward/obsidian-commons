import { describe, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { MockApp, MockTFile } from '../src/testing/obsidian-mock';
import { discoverPdfBacklinks, installPdfBacklinkHighlights, pdfNativeHighlightsAtPoint, type PdfHighlightActionTarget } from '../src/pdf';

describe('PDF backlink discovery and highlights', () => {
    it('finds only highlight annotations on the target page under the pointer', () => {
        const container = document.createElement('div');
        container.innerHTML = '<div class="page"><span aria-owns="one two elsewhere note">text</span><section id="one" class="highlightAnnotation" data-annotation-id="1R"></section><section id="two" class="highlightAnnotation" data-annotation-id="2R"></section><section id="note" class="textAnnotation" data-annotation-id="3R"></section></div><div class="page"><section id="elsewhere" class="highlightAnnotation" data-annotation-id="4R"></section></div>';
        document.body.append(container);
        const rect = new DOMRect(20, 30, 50, 18);
        const rects = Object.assign([rect], { item: (index: number): DOMRect | null => index === 0 ? rect : null });
        for (const section of container.querySelectorAll('section')) section.getClientRects = () => rects;
        try {
            const span = container.querySelector('span')!;
            expect(pdfNativeHighlightsAtPoint(span, 25, 35).map((element) => element.id)).toEqual(['one', 'two']);
            expect(pdfNativeHighlightsAtPoint(span, 0, 0)).toEqual([]);
        } finally {
            container.remove();
        }
    });

    it('finds text-layer highlights when aria-owns points elsewhere and detects overlaps', () => {
        const container = document.createElement('div');
        container.innerHTML = '<div class="page"><div class="textLayer"><span aria-owns="note">text</span></div><div class="annotationLayer"><section id="one" class="highlightAnnotation" data-annotation-id="1R"></section><section id="two" class="highlightAnnotation" data-annotation-id="2R"></section><section id="note" class="textAnnotation" data-annotation-id="3R"></section></div></div><div class="page"><section id="elsewhere" class="highlightAnnotation" data-annotation-id="4R"></section></div>';
        document.body.append(container);
        const rect = new DOMRect(20, 30, 50, 18);
        const rects = Object.assign([rect], { item: (index: number): DOMRect | null => index === 0 ? rect : null });
        for (const section of container.querySelectorAll('section')) section.getClientRects = () => rects;
        try {
            const span = container.querySelector('span')!;
            const second = container.querySelector('#two')!;
            second.remove();
            expect(pdfNativeHighlightsAtPoint(span, 25, 35).map((element) => element.id)).toEqual(['one']);
            container.querySelector('.annotationLayer')!.append(second);
            expect(pdfNativeHighlightsAtPoint(span, 25, 35).map((element) => element.id)).toEqual(['one', 'two']);
            expect(pdfNativeHighlightsAtPoint(span, 0, 0)).toEqual([]);
            expect(pdfNativeHighlightsAtPoint(container.querySelector('#note')!, 25, 35)).toEqual([]);
        } finally {
            container.remove();
        }
    });

    it.each([
        ['click', 'pdfjs_internal_id_7R'],
        ['contextmenu', 'pdfjs_internal_id_7R'],
        ['click', 'unrelated'],
        ['contextmenu', 'unrelated'],
    ])('routes %s on text over a PDF annotation to shared actions with aria-owns %s', (type, owns) => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        app.vault.getMarkdownFiles = () => [];
        const container = document.createElement('div');
        container.innerHTML = `<div class="page" data-page-number="1"><div class="textLayer"><span aria-owns="${owns}">text</span></div><div class="annotationLayer"><section id="pdfjs_internal_id_7R" class="highlightAnnotation" data-annotation-id="7R"></section></div></div>`;
        const leaf = { view: { getViewType: () => 'pdf', file: pdf, containerEl: container } };
        Reflect.set(app.workspace, 'getLeavesOfType', () => [leaf]);
        document.body.append(container);
        const highlight = container.querySelector<HTMLElement>('.highlightAnnotation')!;
        const rect = new DOMRect(20, 30, 50, 18);
        const rects = Object.assign([rect], { item: (index: number): DOMRect | null => index === 0 ? rect : null });
        highlight.getClientRects = () => rects;
        const actions = vi.fn((_leaf: WorkspaceLeaf, _target: PdfHighlightActionTarget, _event: MouseEvent) => true);
        const dispose = installPdfBacklinkHighlights(app as never, { onHighlightActions: actions });
        try {
            const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: type === 'click' ? 0 : 2, clientX: 25, clientY: 35 });
            container.querySelector('.textLayer span')!.dispatchEvent(event);
            expect(actions).toHaveBeenCalledOnce();
            expect(actions.mock.calls[0][1]).toMatchObject({ anchor: highlight, subpath: '#page=1&annotation=7R' });
            expect(event.defaultPrevented).toBe(true);
        } finally {
            dispose();
            container.remove();
        }
    });

    it('renders saved PDF backlink highlights at a legible opacity', () => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        app.vault.getMarkdownFiles = () => [];
        Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => pdf);
        const container = document.createElement('div');
        const view = { getViewType: () => 'pdf', file: pdf, containerEl: container };
        Reflect.set(app.workspace, 'getLeavesOfType', () => [{ view }]);
        document.body.append(container);
        const dispose = installPdfBacklinkHighlights(app as never);
        try {
            const styles = document.querySelector<HTMLStyleElement>('style[data-commons-pdf-backlinks]');
            expect(styles?.textContent).toContain('opacity: 0.32');
            expect(styles?.textContent).not.toContain('opacity: 0.16');
        } finally {
            dispose();
            container.remove();
        }
    });

    it('caches backlink discovery across PDF render mutations', async () => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        let discoveryCalls = 0;
        app.vault.getMarkdownFiles = () => {
            discoveryCalls++;
            return [];
        };
        Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => pdf);
        const container = document.createElement('div');
        const view = { getViewType: () => 'pdf', file: pdf, containerEl: container };
        Reflect.set(app.workspace, 'getLeavesOfType', () => [{ view }]);
        document.body.append(container);
        const dispose = installPdfBacklinkHighlights(app as never);
        try {
            container.append(document.createElement('div'));
            await new Promise((resolve) => setTimeout(resolve, 100));
            expect(discoveryCalls).toBe(1);
        } finally {
            dispose();
            container.remove();
        }
    });

    it('refreshes only the newly active PDF when duplicate tabs are open', () => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        const source = new MockTFile('source.md', 'source');
        app.vault.getMarkdownFiles = () => [source];
        Reflect.set(app.metadataCache, 'getFileCache', () => ({
            links: [{
                link: 'sample.pdf#page=1&selection=0,0,0,5',
                original: '[[sample.pdf#page=1&selection=0,0,0,5]]',
                displayText: '',
                position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 40, offset: 40 } },
            }],
        }));
        Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => pdf);
        const createLeaf = () => {
            const container = document.createElement('div');
            const getPageView = vi.fn(() => null);
            document.body.append(container);
            return {
                view: {
                    getViewType: () => 'pdf', file: pdf, containerEl: container,
                    viewer: { child: { pdfDocument: { numPages: 1 }, pdfViewer: { pdfViewer: {
                        currentScale: 1, currentPageNumber: 1, getPageView, eventBus: { on: vi.fn(), off: vi.fn() },
                    } } } },
                },
                getPageView,
            };
        };
        const first = createLeaf();
        const second = createLeaf();
        Reflect.set(app.workspace, 'getLeavesOfType', () => [first, second]);
        const dispose = installPdfBacklinkHighlights(app as never);
        try {
            first.getPageView.mockClear();
            second.getPageView.mockClear();
            app.workspace.trigger('active-leaf-change', second);
            expect(first.getPageView, 'an inactive duplicate must not be rescanned').not.toHaveBeenCalled();
            expect(second.getPageView, 'the newly active PDF must be refreshed').toHaveBeenCalled();
        } finally {
            dispose();
            first.view.containerEl.remove();
            second.view.containerEl.remove();
        }
    });

    it('includes page-only references for PDF sidebar navigation', () => {
        const app = new MockApp();
        const pdf = new MockTFile('sample.pdf', 'sample');
        const source = new MockTFile('page-note.md', 'page note');
        app.vault.getMarkdownFiles = () => [source];
        Reflect.set(app.metadataCache, 'getFileCache', () => ({
            links: [{
                link: 'sample.pdf#page=2',
                original: '[[sample.pdf#page=2]]',
                displayText: '',
                position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 26, offset: 26 } },
            }],
        }));
        Reflect.set(app.metadataCache, 'getFirstLinkpathDest', (path: string) => path === 'sample.pdf' ? pdf : null);

        const backlinks = discoverPdfBacklinks(app as never, pdf as never);

        expect(backlinks.resolved).toHaveLength(1);
        expect(backlinks.resolved[0]?.subpath).toBe('#page=2');
    });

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

    it('keeps saved highlights intact while unrelated PDF pages and sidebar controls render', async () => {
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
        const container = document.createElement('div');
        const otherPage = document.createElement('div');
        otherPage.className = 'page';
        otherPage.dataset.pageNumber = '2';
        container.append(page, otherPage);
        document.body.append(container);

        const leaf = {
            view: {
                getViewType: () => 'pdf',
                file: pdf,
                containerEl: container,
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
        const onActivate = vi.fn();
        let dispose = () => {};
        try {
            dispose = installPdfBacklinkHighlights(app as never, {
                getColor: () => 'yellow',
                onStatus,
                onActivate,
            });

            expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(1);
            expect(page.querySelector('.commons-pdf-backlink-highlight')?.getAttribute('data-source')).toBe(source.path);
            await new Promise((resolve) => setTimeout(resolve, 100));
            expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(1);
            expect(onStatus).toHaveBeenCalledOnce();
            const highlight = page.querySelector<HTMLElement>('.commons-pdf-backlink-highlight')!;
            app.workspace.trigger('active-leaf-change', { view: { getViewType: () => 'markdown' } });
            expect(page.querySelector('.commons-pdf-backlink-highlight'), 'switching to a note must not repaint PDF tabs').toBe(highlight);
            expect(onStatus).toHaveBeenCalledOnce();
            highlight.getBoundingClientRect = () => new DOMRect(20, 30, 50, 18);
            container.append(document.createElement('button'));
            otherPage.append(document.createElement('canvas'));
            await new Promise((resolve) => setTimeout(resolve, 100));
            expect(page.querySelector('.commons-pdf-backlink-highlight'), 'unrelated rendering must not rebuild saved highlights').toBe(highlight);
            expect(onStatus).toHaveBeenCalledOnce();
            const rightClick = new MouseEvent('contextmenu', {
                bubbles: true, cancelable: true, clientX: 25, clientY: 35,
            });
            item.dispatchEvent(rightClick);
            expect(rightClick.defaultPrevented, 'right-click keeps the PDF viewer native menu').toBe(false);
            expect(onActivate, 'right-click must not open the saved source link').not.toHaveBeenCalled();
            item.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: 25, clientY: 35 }));
            expect(onActivate, 'double-click opens the saved source link').toHaveBeenCalledOnce();
            item.textContent = 'HELLO AGAIN';
            await new Promise((resolve) => setTimeout(resolve, 100));
            expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(1);
            expect(page.querySelector('.commons-pdf-backlink-highlight'), 'changed target text must refresh its geometry').not.toBe(highlight);
            const updated = page.querySelector('.commons-pdf-backlink-highlight');
            app.workspace.trigger('active-leaf-change', leaf);
            expect(page.querySelector('.commons-pdf-backlink-highlight'), 'activating a PDF must restore its highlights').not.toBe(updated);
        } finally {
            dispose();
            if (originalGetClientRects) {
                Object.defineProperty(Range.prototype, 'getClientRects', { configurable: true, value: originalGetClientRects });
            } else {
                Reflect.deleteProperty(Range.prototype, 'getClientRects');
            }
        }
        expect(page.querySelectorAll('.commons-pdf-backlink-layer'), 'disposal removes the owned overlay layer').toHaveLength(0);
        container.remove();
    });

    describe('while PDF pages render during scrolling', () => {
        const setup = (selections: string[]) => {
            const app = new MockApp();
            const pdf = new MockTFile('sample.pdf', 'sample');
            const source = new MockTFile('source.md', 'source');
            app.vault.getMarkdownFiles = () => [source];
            Reflect.set(app.metadataCache, 'getFileCache', () => ({
                links: selections.map((selection, index) => ({
                    link: `sample.pdf#page=1&selection=${selection}`,
                    original: `[[sample.pdf#page=1&selection=${selection}]]`,
                    displayText: '',
                    position: { start: { line: index, col: 0, offset: index * 50 }, end: { line: index, col: 40, offset: index * 50 + 40 } },
                })),
            }));
            Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => pdf);
            const container = document.createElement('div');
            const scroller = document.createElement('div');
            scroller.className = 'pdf-viewer-container';
            const page = document.createElement('div');
            page.className = 'page';
            page.getBoundingClientRect = () => new DOMRect(0, 0, 600, 800);
            const layer = document.createElement('div');
            layer.className = 'textLayer';
            const items = [0, 1, 2].map((index) => {
                const item = document.createElement('span');
                item.className = 'textLayerNode';
                item.dataset.idx = String(index);
                item.textContent = `TEXT ${index}`;
                layer.append(item);
                return item;
            });
            page.append(layer);
            scroller.append(page);
            container.append(scroller);
            document.body.append(container);
            const getPageView = vi.fn(() => ({ div: page, textLayer: { div: layer, textDivs: items } }));
            const view = {
                getViewType: () => 'pdf', file: pdf, containerEl: container,
                viewer: { child: { pdfDocument: { numPages: 1 }, pdfViewer: { pdfViewer: {
                    currentScale: 1, currentPageNumber: 1, getPageView, eventBus: { on: vi.fn(), off: vi.fn() },
                } } } },
            };
            Reflect.set(app.workspace, 'getLeavesOfType', () => [{ view }]);
            return { app, container, scroller, page, layer, getPageView };
        };

        it('defers backlink painting until scrolling settles', async () => {
            const { app, container, scroller, page, layer, getPageView } = setup(['0,0,0,4']);
            const original = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
            Object.defineProperty(Range.prototype, 'getClientRects', {
                configurable: true, value: () => [new DOMRect(20, 30, 50, 18)],
            });
            const dispose = installPdfBacklinkHighlights(app as never);
            try {
                expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(1);
                getPageView.mockClear();
                for (let step = 0; step < 6; step++) {
                    scroller.dispatchEvent(new Event('scroll'));
                    layer.append(document.createElement('br'));
                    await new Promise((resolve) => setTimeout(resolve, 40));
                }
                expect(getPageView, 'page renders during an active scroll must not trigger backlink layout work').not.toHaveBeenCalled();
                await new Promise((resolve) => setTimeout(resolve, 400));
                expect(page.querySelectorAll('.commons-pdf-backlink-highlight'), 'highlights are restored once scrolling settles').toHaveLength(1);
            } finally {
                dispose();
                if (original) Object.defineProperty(Range.prototype, 'getClientRects', original);
                else Reflect.deleteProperty(Range.prototype, 'getClientRects');
                container.remove();
            }
        });

        it('marks only the final fragment of each linked highlight once', () => {
            const { app, container, page } = setup(['0,0,0,4', '0,0,0,4']);
            const original = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
            Object.defineProperty(Range.prototype, 'getClientRects', {
                configurable: true, value: () => [new DOMRect(20, 30, 50, 18), new DOMRect(20, 50, 80, 18)],
            });
            const dispose = installPdfBacklinkHighlights(app as never);
            try {
                expect(page.querySelectorAll('.commons-pdf-backlink-highlight').length).toBeGreaterThan(1);
                const marks = page.querySelectorAll<HTMLElement>('.commons-pdf-backlink-layer > .commons-linked-mark');
                expect(marks, 'duplicate links to one highlight share one mark').toHaveLength(1);
                expect(marks[0].style.left).toBe('100px');
                expect(marks[0].style.top).toBe('50px');
            } finally {
                dispose();
                if (original) Object.defineProperty(Range.prototype, 'getClientRects', original);
                else Reflect.deleteProperty(Range.prototype, 'getClientRects');
                container.remove();
            }
        });

        it('measures every backlink on a page before inserting highlights', () => {
            const { app, container, page } = setup(['0,0,0,4', '1,0,1,4', '2,0,2,4']);
            let wrote = false;
            let readsAfterWrite = 0;
            const original = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
            Object.defineProperty(Range.prototype, 'getClientRects', {
                configurable: true,
                value: () => {
                    if (wrote) readsAfterWrite++;
                    return [new DOMRect(20, 30, 50, 18)];
                },
            });
            const append = Element.prototype.append;
            Element.prototype.append = function (this: Element, ...nodes: (Node | string)[]) {
                if (page.contains(this) || this === page) wrote = true;
                return append.apply(this, nodes);
            };
            const dispose = installPdfBacklinkHighlights(app as never);
            try {
                expect(page.querySelectorAll('.commons-pdf-backlink-highlight')).toHaveLength(3);
                expect(readsAfterWrite, 'interleaved writes force a synchronous layout per backlink').toBe(0);
            } finally {
                Element.prototype.append = append;
                dispose();
                if (original) Object.defineProperty(Range.prototype, 'getClientRects', original);
                else Reflect.deleteProperty(Range.prototype, 'getClientRects');
                container.remove();
            }
        });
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
