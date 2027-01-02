import { afterEach, describe, expect, it, vi } from 'vitest';
import { App, MarkdownRenderChild, TFile } from 'obsidian';
import * as obsidian from 'obsidian';
import {
    applyPdfRectEmbed,
    installPdfRectEmbeds,
    buildPdfNoteSubpath,
    installPdfSubpathNavigation,
    PDF_NOTE_OPEN_EVENT,
    PDF_PLUS_COMPAT_VERSION,
    parsePdfSubpath,
    preparePdfPreview,
    schedulePdfRectScroll,
    scrollToPdfRect,
    type ResolvedPdfView,
} from '../src/pdf';
import { patchLeafSetEphemeralState, patchPdfEmbedFactory, patchPdfViewApplySubpath, patchPdfViewFactory, preparePdfNavigationPage, rememberPdfEmbedComponent, suppressPdfAnnotationHighlight } from '../src/internals';

function domRect(left: number, top: number, width: number, height: number): DOMRect {
    return {
        left, top, width, height,
        right: left + width, bottom: top + height, x: left, y: top,
        toJSON: () => ({}),
    } as DOMRect;
}

function resolvedView(): ResolvedPdfView {
    const container = document.createElement('div');
    container.className = 'pdf-viewer-container';
    container.scrollTop = 100;
    const page = document.createElement('div');
    page.className = 'page';
    page.dataset.pageNumber = '2';
    container.appendChild(page);
    document.body.appendChild(container);
    container.getBoundingClientRect = () => domRect(0, 0, 600, 800);
    page.getBoundingClientRect = () => domRect(0, 1200, 600, 900);
    const viewport = {
        width: 600,
        height: 900,
        convertToViewportRectangle: () => [120, 300, 480, 620],
    };
    const pdfViewer = {
        currentScale: 1,
        getPageView: (index: number) => (index === 1 ? { div: page, viewport } : undefined),
    };
    return { pdfViewer, pdfDocument: { numPages: 3 }, containerEl: container };
}

afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
});

it('upgrades previously installed PDF preview styles with crop layout rules', () => {
    const doc = document.implementation.createHTMLDocument();
    const oldStyle = doc.createElement('style');
    oldStyle.setAttribute('data-commons-pdf-target', '');
    oldStyle.textContent = '.old-preview-style {}';
    doc.head.appendChild(oldStyle);
    preparePdfPreview(doc.createElement('div'));
    expect(doc.querySelectorAll('style[data-commons-pdf-target]')).toHaveLength(1);
    expect(oldStyle.textContent).toContain('.commons-pdf-rect-embed');
});

it('dims contextual PDF highlights while spotlighting selection targets', () => {
    const doc = document.implementation.createHTMLDocument();
    preparePdfPreview(doc.createElement('div'));
    const styles = Array.from(doc.querySelectorAll<HTMLStyleElement>('style[data-commons-pdf-target]'));
    expect(styles).toHaveLength(1);
    expect(styles[0]?.textContent).toContain('.annotationLayer section.highlightAnnotation:not(.commons-preview-target-item)');
    expect(styles[0]?.textContent).toContain('opacity: 0.28');
    expect(styles[0]?.textContent).toContain('.commons-pdf-context-dim');
    expect(styles[0]?.textContent).toContain('backdrop-filter: grayscale(1)');
});

describe('PDF++ format golden fixtures', () => {
    it('exports the supported compatibility line', () => {
        expect(PDF_PLUS_COMPAT_VERSION).toBe('0.40');
    });

    it.each([
        ['#page=3&selection=1,0,5,12&color=yellow', { page: 3, selection: [1, 0, 5, 12], color: 'yellow' }],
        ['#page=2&rect=100,200,300,400', { page: 2, rect: [100, 200, 300, 400] }],
        ['#page=1&annotation=42R', { page: 1, annotation: '42R' }],
        ['#page=2&annotation=40R1&note=40R1', { page: 2, annotation: '40R1', note: '40R1' }],
        ['#page=2&annotation=40R1&note=41R', { page: 2, annotation: '40R1' }],
        ['#page=2&rect=60,180,540,420&width=300', { page: 2, rect: [60, 180, 540, 420] }],
        ['#page=2&search=hello%20world%20%26%20PDF%2B%2B', { page: 2, search: 'hello world & PDF++' }],
        ['#search=Exact&phrase=true&caseSensitive=true&matchDiacritics=false&entireWord=true&highlightAll=false', {
            search: 'Exact', searchOptions: { phraseSearch: true, caseSensitive: true, matchDiacritics: false, entireWord: true, highlightAll: false },
        }],
        ['#page=2&unknown=value&color=yellow&width=300', { page: 2, color: 'yellow' }],
        ['page=4&offset=-1.5,300,1.25', { page: 4, offset: { left: -1.5, top: 300, zoom: 1.25 } }],
    ])('parses %s', (input, expected) => {
        expect(parsePdfSubpath(input)).toEqual(expected);
    });

    it.each([
        ['#page=2&selection=1,,5,12', { page: 2 }],
        ['#page=2&rect=100,200,,400', { page: 2 }],
        ['#page=2&offset=1,2,bad', { page: 2 }],
        ['#page=2&offset=1,2,', { page: 2 }],
        ['#page=2&selection=1,2,3', { page: 2 }],
        ['#page=2&rect=1,2,3,Infinity', { page: 2 }],
        ['#page=2&rect=1,2,0x10,4', { page: 2 }],
        ['#page=2&offset=1,2,3,4', { page: 2 }],
    ])('rejects malformed tuple %s', (input, expected) => {
        expect(parsePdfSubpath(input)).toEqual(expected);
    });

    it('builds a PDF++-compatible attached-note target', () => {
        expect(buildPdfNoteSubpath(2, '40R1')).toBe('#page=2&annotation=40R1&note=40R1');
        expect(buildPdfNoteSubpath(0, '40R1')).toBeNull();
        expect(buildPdfNoteSubpath(2, 'bad&id')).toBeNull();
    });
});

describe('parsePdfSubpath extensions', () => {
    it('parses offset with and without zoom', () => {
        expect(parsePdfSubpath('#page=2&offset=0,300')).toEqual({ page: 2, offset: { left: 0, top: 300 } });
        expect(parsePdfSubpath('#page=2&offset=10,300,1.5')).toEqual({ page: 2, offset: { left: 10, top: 300, zoom: 1.5 } });
        expect(parsePdfSubpath('#offset=abc,1')).toEqual({});
        expect(parsePdfSubpath('#offset=1')).toEqual({});
    });

    it('preserves search options and ignores unknown keys', () => {
        expect(parsePdfSubpath('#page=2&search=hello%20world&highlightAll=true&unknown=value')).toEqual({
            page: 2, search: 'hello world', searchOptions: { highlightAll: true },
        });
    });
});

describe('PDF subpath navigation', () => {
    it('dispatches an attached-note request on the exact annotation, but not for a normal link', async () => {
        vi.useFakeTimers();
        const container = document.createElement('div');
        container.getBoundingClientRect = () => domRect(0, 0, 600, 800);
        const page = document.createElement('div');
        page.dataset.pageNumber = '2';
        page.getBoundingClientRect = () => domRect(0, 0, 600, 800);
        const annotation = document.createElement('section');
        annotation.className = 'highlightAnnotation';
        annotation.dataset.annotationId = '40R1';
        annotation.getBoundingClientRect = () => domRect(20, 20, 60, 16);
        page.append(annotation);
        container.append(page);
        document.body.append(container);
        let opened = 0;
        annotation.addEventListener(PDF_NOTE_OPEN_EVENT, () => opened++);
        const pdfViewer = {
            currentScale: 1,
            currentPageNumber: 2,
            pdfDocument: { numPages: 2 },
            getPageView: () => ({ renderingState: 3, div: page }),
        };
        const child = { containerEl: container, pdfViewer: { pdfViewer }, applySubpath: vi.fn() };
        const pdfView = { getViewType: () => 'pdf', file: { extension: 'pdf' }, containerEl: container, viewer: { child } };
        class FakeLeaf {
            constructor(readonly view: typeof pdfView) {}
            setEphemeralState(state: unknown): unknown { return state; }
        }
        const leaf = new FakeLeaf(pdfView);
        const app = {
            workspace: {
                activeLeaf: leaf,
                openLinkText: vi.fn(),
                iterateAllLeaves: (callback: (candidate: FakeLeaf) => void) => callback(leaf),
                getLeavesOfType: () => [leaf],
                on: () => ({}),
                offref: vi.fn(),
                onLayoutReady: (callback: () => void) => callback(),
            },
        };
        const dispose = installPdfSubpathNavigation(app as never);
        try {
            leaf.setEphemeralState({ subpath: '#page=2&annotation=40R1' });
            await vi.advanceTimersByTimeAsync(50);
            expect(opened).toBe(0);
            leaf.setEphemeralState({ subpath: '#page=2&annotation=40R1&note=40R1' });
            await vi.advanceTimersByTimeAsync(500);
            expect(opened).toBe(1);
        } finally {
            dispose();
            container.remove();
            vi.useRealTimers();
        }
    });

    it.each([undefined, 1, 1.5])('restores the linked offset at zoom %s', async (zoom) => {
        vi.useFakeTimers();
        const container = document.createElement('div');
        container.getBoundingClientRect = () => domRect(0, 0, 600, 800);
        const page = document.createElement('div');
        page.getBoundingClientRect = () => domRect(0, 400 - container.scrollTop, 600, 842);
        const pdfDocument = { numPages: 3 };
        let currentScaleValue = '1';
        let zoomAppliedAtPage: number | null = null;
        let zoomAppliedAfterReadyChecks: number | null = null;
        let targetPageRenderingState = 0;
        let targetPageReadyChecks = 0;
        const pdfViewer = {
            currentScale: 1,
            get currentScaleValue(): string { return currentScaleValue; },
            set currentScaleValue(value: string) {
                zoomAppliedAtPage = this.currentPageNumber;
                zoomAppliedAfterReadyChecks = targetPageReadyChecks;
                currentScaleValue = value;
                this.currentScale = Number(value);
                this.currentPageNumber = 1;
            },
            currentPageNumber: 1,
            pdfDocument,
            getPageView: () => {
                if (targetPageRenderingState === 3) targetPageReadyChecks++;
                return {
                    renderingState: targetPageRenderingState,
                    div: page,
                    viewport: { width: 600, height: 842, convertToViewportPoint: (left: number, top: number) => [left, 842 - top] },
                };
            },
        };
        const child = { containerEl: container, pdfViewer: { pdfViewer }, applySubpath: vi.fn() };
        const pdfView = {
            getViewType: () => 'pdf',
            file: { extension: 'pdf' },
            containerEl: container,
            viewer: { child },
        };
        class FakeLeaf {
            constructor(readonly view: typeof pdfView) {}
            setEphemeralState(state: unknown): unknown {
                pdfViewer.currentPageNumber = 2;
                return state;
            }
        }
        const leaf = new FakeLeaf(pdfView);
        const app = {
            workspace: {
                activeLeaf: leaf,
                openLinkText: vi.fn(),
                iterateAllLeaves: (callback: (candidate: FakeLeaf) => void) => callback(leaf),
                getLeavesOfType: () => [leaf],
                on: () => ({}),
                offref: vi.fn(),
                onLayoutReady: (callback: () => void) => callback(),
            },
        };
        const dispose = installPdfSubpathNavigation(app as never);
        try {
            window.setTimeout(() => { pdfViewer.currentPageNumber = 2; }, 25);
            window.setTimeout(() => { targetPageRenderingState = 3; }, 75);
            leaf.setEphemeralState({ subpath: '#page=2&offset=0,842' + (zoom === undefined ? '' : ',' + zoom) });
            await vi.advanceTimersByTimeAsync(500);
            if (zoom === 1.5) {
                expect(zoomAppliedAtPage).toBe(2);
                expect(zoomAppliedAfterReadyChecks).toBeGreaterThanOrEqual(3);
            } else {
                expect(zoomAppliedAtPage).toBeNull();
            }
            expect(currentScaleValue).toBe(String(zoom ?? 1));
            expect(pdfViewer.currentPageNumber).toBe(2);
            expect(pdfViewer.currentScale).toBe(zoom ?? 1);
            expect(container.scrollTop).toBe(400);
            const marker = page.querySelector<HTMLElement>('.commons-pdf-landing-marker');
            expect(marker?.style.top).toBe('0%');
            await vi.advanceTimersByTimeAsync(3000);
            expect(page.querySelector('.commons-pdf-landing-marker')).toBeNull();
            expect(vi.getTimerCount()).toBe(0);
        } finally {
            dispose();
        }
    });

    it('searches only after the opening document has rendered, so the request is not lost', async () => {
        vi.useFakeTimers();
        try {
            let renderingState = 0;
            const dispatch = vi.fn();
            const container = document.createElement('div');
            const pdfViewer = {
                currentScale: 1,
                currentPageNumber: 1,
                pdfDocument: { numPages: 3 },
                eventBus: { dispatch },
                getPageView: () => ({ renderingState, div: document.createElement('div') }),
            };
            const child = { containerEl: container, pdfViewer: { pdfViewer }, applySubpath: vi.fn() };
            const pdfView = { getViewType: () => 'pdf', file: { extension: 'pdf' }, containerEl: container, viewer: { child } };
            class FakeLeaf {
                constructor(readonly view: typeof pdfView) {}
                setEphemeralState(state: unknown): unknown { return state; }
            }
            const leaf = new FakeLeaf(pdfView);
            const app = {
                workspace: {
                    activeLeaf: leaf,
                    openLinkText: vi.fn(),
                    iterateAllLeaves: (callback: (candidate: FakeLeaf) => void) => callback(leaf),
                    getLeavesOfType: () => [leaf],
                    on: () => ({}),
                    offref: vi.fn(),
                    onLayoutReady: (callback: () => void) => callback(),
                },
            };
            const dispose = installPdfSubpathNavigation(app as never);
            try {
                leaf.setEphemeralState({ subpath: '#search=hello' });
                await vi.advanceTimersByTimeAsync(300);
                expect(dispatch).not.toHaveBeenCalled();
                renderingState = 3;
                await vi.advanceTimersByTimeAsync(500);
                expect(dispatch).toHaveBeenCalledTimes(1);
                expect(dispatch).toHaveBeenCalledWith('find', expect.objectContaining({ query: 'hello' }));
                expect(vi.getTimerCount()).toBe(0);
            } finally {
                dispose();
            }
        } finally {
            vi.useRealTimers();
        }
    });

    it('marks the top of the page when a plain page link is followed', async () => {
        vi.useFakeTimers();
        try {
            const container = document.createElement('div');
            const page = document.createElement('div');
            let renderingState = 0;
            const pdfViewer = {
                currentScale: 1,
                currentPageNumber: 1,
                pdfDocument: { numPages: 3 },
                getPageView: () => ({ renderingState, div: page }),
            };
            const child = { containerEl: container, pdfViewer: { pdfViewer }, applySubpath: vi.fn() };
            const pdfView = { getViewType: () => 'pdf', file: { extension: 'pdf' }, containerEl: container, viewer: { child } };
            class FakeLeaf {
                constructor(readonly view: typeof pdfView) {}
                setEphemeralState(state: unknown): unknown { return state; }
            }
            const leaf = new FakeLeaf(pdfView);
            const app = {
                workspace: {
                    activeLeaf: leaf,
                    openLinkText: vi.fn(),
                    iterateAllLeaves: (callback: (candidate: FakeLeaf) => void) => callback(leaf),
                    getLeavesOfType: () => [leaf],
                    on: () => ({}),
                    offref: vi.fn(),
                    onLayoutReady: (callback: () => void) => callback(),
                },
            };
            const dispose = installPdfSubpathNavigation(app as never);
            try {
                leaf.setEphemeralState({ subpath: '#page=2' });
                window.setTimeout(() => { pdfViewer.currentPageNumber = 2; }, 25);
                window.setTimeout(() => { renderingState = 3; }, 75);
                await vi.advanceTimersByTimeAsync(400);
                expect(pdfViewer.currentPageNumber).toBe(2);
                expect(page.querySelector<HTMLElement>('.commons-pdf-landing-marker')?.style.top).toBe('0%');
                await vi.advanceTimersByTimeAsync(3000);
                expect(page.querySelector('.commons-pdf-landing-marker')).toBeNull();
                expect(vi.getTimerCount()).toBe(0);
            } finally {
                dispose();
            }
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('scrollToPdfRect', () => {
    it('scrolls the container so the rect region sits near the top', () => {
        const view = resolvedView();
        const ok = scrollToPdfRect(view, '#page=2&rect=60,180,540,420');
        expect(ok).toBe(true);
        // pageRect.top (1200) - containerTop (0) + regionTop (300 * 900/900 = 300) - margin (8) + existing scrollTop (100)
        expect(view.containerEl.scrollTop).toBe(100 + 1200 + 300 - 8);
    });

    it('returns false when there is no rect in the subpath', () => {
        const view = resolvedView();
        expect(scrollToPdfRect(view, '#page=2&selection=0,0,0,5')).toBe(false);
    });

    it('returns false when the page view cannot map the rectangle', () => {
        const view = resolvedView();
        (view.pdfViewer.getPageView as unknown) = () => ({ div: document.createElement('div'), viewport: undefined });
        expect(scrollToPdfRect(view, '#page=2&rect=1,2,3,4')).toBe(false);
    });

    it('waits until the page has nonzero rendered dimensions', () => {
        const view = resolvedView();
        const page = view.containerEl.querySelector<HTMLElement>('.page')!;
        page.getBoundingClientRect = () => domRect(0, 1200, 0, 0);
        expect(scrollToPdfRect(view, '#page=2&rect=60,180,540,420')).toBe(false);
    });

    it('brings a horizontally offscreen rectangle into view', () => {
        const view = resolvedView();
        view.containerEl.getBoundingClientRect = () => domRect(0, 0, 300, 800);
        const page = view.containerEl.querySelector<HTMLElement>('.page')!;
        const viewport = { width: 600, height: 900, convertToViewportRectangle: () => [400, 300, 550, 620] };
        (view.pdfViewer.getPageView as unknown) = () => ({ div: page, viewport });
        expect(scrollToPdfRect(view, '#page=2&rect=1,2,3,4')).toBe(true);
        expect(view.containerEl.scrollLeft).toBe(392);
    });

    it('schedulePdfRectScroll retries until the page is ready', () => {
        vi.useFakeTimers();
        const view = resolvedView();
        const cancel = schedulePdfRectScroll(view, '#page=2&rect=60,180,540,420', { attempts: 5, intervalMs: 10 });
        vi.runAllTimers();
        expect(view.containerEl.scrollTop).toBe(100 + 1200 + 300 - 8);
        cancel();
    });
});

describe('patchPdfViewApplySubpath', () => {
    it.each([false, true])('handles a pending viewer and respects early disposal (%s)', async (cancelled) => {
        const original = vi.fn();
        const child = { applySubpath: original };
        let resolve!: (loaded: typeof child) => void;
        const viewer = new Promise<typeof child>((ready) => { resolve = ready; });
        const handler = vi.fn(() => true);
        const dispose = patchPdfViewApplySubpath({ viewer }, handler)!;
        if (cancelled) dispose();
        resolve(child);
        await viewer;
        try {
            child.applySubpath('#page=2&annotation=8R');
            expect(handler).toHaveBeenCalledTimes(cancelled ? 0 : 1);
            expect(original).toHaveBeenCalledTimes(cancelled ? 1 : 0);
        } finally {
            dispose();
        }
        expect(child.applySubpath).toBe(original);
    });

    it('can handle a rendered target without first invoking native page navigation', () => {
        const original = vi.fn();
        const child = { applySubpath: original };
        const dispose = patchPdfViewApplySubpath({ viewer: { child } }, () => true)!;
        try {
            child.applySubpath('#page=2&annotation=8R');
            expect(original).not.toHaveBeenCalled();
        } finally {
            dispose();
        }
    });
    it('observes direct navigation without changing arguments, receiver or result', () => {
        const original = vi.fn(function (this: unknown, ..._args: unknown[]) { return this; });
        const child = { applySubpath: original };
        const handler = vi.fn();
        const dispose = patchPdfViewApplySubpath({ viewer: { child } }, handler)!;
        const options = { highlight: true };
        expect(child.applySubpath('#page=2&selection=8,0,8,15', options)).toBe(child);
        expect(original).toHaveBeenCalledWith('#page=2&selection=8,0,8,15', options);
        expect(handler).toHaveBeenCalledExactlyOnceWith('#page=2&selection=8,0,8,15', expect.any(Function));
        dispose();
        expect(child.applySubpath).toBe(original);
        child.applySubpath('#page=3');
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it.each([false, true])('treats the link re-applied by a reload of the same file as not navigation (deferred: %s)', (deferred) => {
        const original = vi.fn();
        const file = { path: 'a.pdf' };
        let apply = (): void => {};
        // PDF++ reloads a modified PDF by loading the same file with the previous link.
        const child = {
            file: null as typeof file | null,
            applySubpath: original,
            loadFile(next: typeof file, subpath?: string): void {
                this.file = null;
                apply = () => { if (subpath) this.applySubpath(subpath); this.file = next; };
                if (!deferred) apply();
            },
        };
        const load = child.loadFile;
        const handler = vi.fn();
        const dispose = patchPdfViewApplySubpath({ viewer: { child } }, handler)!;
        const open = (next: typeof file, subpath?: string): void => { child.loadFile(next, subpath); if (deferred) apply(); };
        const link = '#page=2&annotation=8R';
        open(file, link);
        expect(handler).toHaveBeenCalledTimes(1);
        open(file, link);
        expect(original).toHaveBeenCalledTimes(2);
        expect(handler).toHaveBeenCalledTimes(1);
        child.applySubpath(link);
        expect(handler).toHaveBeenCalledTimes(2);
        open({ path: 'b.pdf' }, link);
        expect(handler).toHaveBeenCalledTimes(3);
        dispose();
        expect(child.loadFile).toBe(load);
        expect(child.applySubpath).toBe(original);
    });

    it('disables a retained wrapper without overwriting a later plugin patch', () => {
        const original = vi.fn();
        const prototype = { applySubpath: original };
        const child = Object.create(prototype) as typeof prototype;
        const handler = vi.fn();
        const dispose = patchPdfViewApplySubpath({ viewer: { child } }, handler)!;
        const wrapped = child.applySubpath;
        const later = vi.fn((subpath: string) => wrapped.call(child, subpath));
        child.applySubpath = later;
        dispose();
        child.applySubpath('#page=2&selection=8,0,8,15');
        expect(original).toHaveBeenCalledOnce();
        expect(handler).not.toHaveBeenCalled();
        expect(child.applySubpath).toBe(later);
    });
});

describe('cold PDF navigation', () => {
    it.each([false, true])('suspends competing native preview highlights and preserves later patches (%s)', (laterPatch) => {
        const original = vi.fn();
        const child = { highlightAnnotation: original, clearAnnotationHighlight: vi.fn() };
        const restore = suppressPdfAnnotationHighlight({ viewer: { child } });
        child.highlightAnnotation();
        expect(original).not.toHaveBeenCalled();
        expect(child.clearAnnotationHighlight).toHaveBeenCalledOnce();
        const later = vi.fn();
        if (laterPatch) child.highlightAnnotation = later;
        restore?.();
        expect(child.highlightAnnotation).toBe(laterPatch ? later : original);
    });

    it.each(['page-width', '1.25'])('prepares %s navigation against the visible viewport, not a hidden tab size', async (scaleValue) => {
        vi.useFakeTimers();
        let width = 0;
        const container = { get clientWidth() { return width; }, clientHeight: 700 };
        const drawnWidths: number[] = [];
        const page = {
            renderingState: 0, viewport: { width: 600, height: 800 }, pdfPage: {},
            draw: vi.fn(() => { drawnWidths.push(page.viewport.width); }), setPdfPage: vi.fn(),
        };
        let currentPage = 1;
        const setScale = vi.fn(() => { page.viewport = { width: currentPage === 2 ? 500 : 501, height: 700 }; });
        const viewer = {
            container, getPageView: () => page,
            _setCurrentPageNumber: vi.fn((page: number, reset: boolean) => {
                if (reset) throw new Error('Preparing a destination must not scroll the native viewer');
                currentPage = page;
                return true;
            }),
            get currentScaleValue() { return scaleValue; },
            set currentScaleValue(_value: string) { setScale(); },
        };
        const wrapper = { pdfDocument: { getPage: vi.fn() }, pdfViewer: viewer };
        const preparation = preparePdfNavigationPage({ containerEl: document.createElement('div'), child: { pdfViewer: wrapper } }, 2);
        await vi.advanceTimersByTimeAsync(60);
        expect(page.draw, 'a hidden tab must not render at its stale positive page size').not.toHaveBeenCalled();
        width = 500;
        await vi.advanceTimersByTimeAsync(60);
        await preparation;
        expect(drawnWidths).toEqual([scaleValue === 'page-width' ? 500 : 600]);
        expect(setScale).toHaveBeenCalledTimes(scaleValue === 'page-width' ? 1 : 0);
    });

    it('renders a linked selection page, then selects natively without a second page jump', async () => {
        vi.useFakeTimers();
        const container = document.createElement('div');
        const scroller = container.appendChild(document.createElement('div'));
        scroller.className = 'pdf-viewer-container';
        const div = scroller.appendChild(document.createElement('div'));
        div.className = 'page';
        div.innerHTML = '<div class="textLayer"><span class="textLayerNode" data-idx="2">abcdefghijklmnopqrstuvwxyz</span></div>';
        const proto = Range.prototype as unknown as { getClientRects?: () => unknown };
        const rects = proto.getClientRects;
        proto.getClientRects = () => [{ left: 10, top: 10, right: 60, bottom: 20, width: 50, height: 10 }];
        const calls: string[] = [];
        const page = {
            div, renderingState: 0, viewport: { width: 600, height: 800 }, pdfPage: {}, setPdfPage: vi.fn(),
            draw: vi.fn(() => { calls.push('draw'); page.renderingState = 3; }),
        };
        const task = { promise: Promise.resolve() };
        const jump = vi.fn();
        const wrapper = Object.assign(Object.create({ applySubpath: jump }) as { applySubpath(dest: string): void }, {
            pdfLoadingTask: task, pdfDocument: { numPages: 3, getPage: vi.fn() }, pdfViewer: { pdfDocument: { numPages: 3 }, getPageView: () => page },
        });
        const child = {
            containerEl: container,
            pdfViewer: wrapper,
            subpathHighlight: null as unknown,
            highlightText: vi.fn(() => { calls.push('draw-highlight'); scroller.scrollTop = 500; }),
            // Obsidian's shape: the page jump waits for the loading task, the highlight is stored at once.
            applySubpath(_subpath: string): void {
                calls.push('native');
                void this.pdfViewer.pdfLoadingTask.promise.then(() => { this.pdfViewer.applySubpath('#page=2'); });
                this.subpathHighlight = { type: 'text', page: 2, range: [[2, 0], [2, 20]] };
            },
        };
        const view = { getViewType: () => 'pdf', file: { extension: 'pdf' }, containerEl: container, viewer: { child } };
        const leaf = { view };
        const app = {
            workspace: {
                activeLeaf: leaf, openLinkText: vi.fn(), setActiveLeaf: vi.fn(),
                iterateAllLeaves: (callback: (candidate: typeof leaf) => void) => callback(leaf),
                getLeavesOfType: () => [leaf], on: () => ({}), offref: vi.fn(),
                onLayoutReady: (callback: () => void) => callback(),
            },
        };
        const dispose = installPdfSubpathNavigation(app as never);
        try {
            child.applySubpath('#page=2&selection=2,0,2,20');
            expect(calls).not.toContain('native');
            await vi.advanceTimersByTimeAsync(500);
            expect(calls).toEqual(['draw', 'native', 'draw-highlight']);
            expect(child.highlightText).toHaveBeenCalledWith(2, [[2, 0], [2, 20]]);
            expect(jump).not.toHaveBeenCalled();
            expect(scroller.scrollTop).not.toBe(500);
            expect(Object.prototype.hasOwnProperty.call(wrapper, 'applySubpath')).toBe(false);
        } finally {
            dispose();
            proto.getClientRects = rects;
            vi.useRealTimers();
        }
    });

    it('does not draw a hidden PDF page before its viewport becomes positive', async () => {
        vi.useFakeTimers();
        const page = {
            renderingState: 0, viewport: { width: -40, height: -60 },
            pdfPage: {}, draw: vi.fn(), setPdfPage: vi.fn(),
        };
        const wrapper = { pdfDocument: { getPage: vi.fn() }, pdfViewer: { getPageView: () => page } };
        const preparation = preparePdfNavigationPage({ containerEl: document.createElement('div'), child: { pdfViewer: wrapper } }, 2);
        await vi.advanceTimersByTimeAsync(60);
        expect(page.draw).not.toHaveBeenCalled();
        page.viewport = { width: 600, height: 800 };
        await vi.advanceTimersByTimeAsync(60);
        await preparation;
        expect(page.draw).toHaveBeenCalledOnce();
    });

    it('resumes an offscreen render that pauses after drawing starts', async () => {
        vi.useFakeTimers();
        let finish!: () => void;
        const rendering = new Promise<void>((resolve) => { finish = resolve; });
        const page = {
            renderingState: 0, viewport: { width: 600, height: 800 }, pdfPage: {},
            draw: vi.fn(() => { page.renderingState = 2; return rendering; }),
            resume: vi.fn(() => { page.renderingState = 3; finish(); }),
            setPdfPage: vi.fn(),
        };
        const wrapper = { pdfDocument: { getPage: vi.fn() }, pdfViewer: { getPageView: () => page } };
        const preparation = preparePdfNavigationPage({ containerEl: document.createElement('div'), child: { pdfViewer: wrapper } }, 2);
        try {
            await vi.advanceTimersByTimeAsync(60);
            expect(page.resume).toHaveBeenCalledOnce();
        } finally {
            finish();
            await preparation;
        }
    });

    it.each([false, true])('waits for page creation without rendering a replaced document (%s)', async (replaced) => {
        let finish!: () => void;
        let ready = false;
        const firstPagePromise = new Promise<void>((resolve) => { finish = resolve; });
        const pdfPage = {};
        const page = { renderingState: 0, viewport: { width: 600, height: 800 }, draw: vi.fn(), setPdfPage: vi.fn(), pdfPage: undefined };
        const pdfDocument = { getPage: vi.fn(async () => pdfPage) };
        const wrapper = {
            pdfDocument,
            pdfViewer: { getPageView: vi.fn(() => ready ? page : undefined), firstPagePromise },
        };
        const preparation = preparePdfNavigationPage({ child: { pdfViewer: wrapper } }, 2);
        expect(preparation).not.toBeNull();
        expect(pdfDocument.getPage).not.toHaveBeenCalled();
        ready = true;
        if (replaced) wrapper.pdfDocument = { getPage: vi.fn() };
        finish();
        await preparation;
        expect(pdfDocument.getPage).toHaveBeenCalledTimes(replaced ? 0 : 1);
        expect(page.draw).toHaveBeenCalledTimes(replaced ? 0 : 1);
        if (!replaced) expect(page.setPdfPage).toHaveBeenCalledExactlyOnceWith(pdfPage);
    });

    it('disables the construction hook without overwriting a later factory patch', () => {
        const view = {};
        const leaf = { setEphemeralState: vi.fn() };
        const factory = vi.fn(() => view);
        const registry = { pdf: factory };
        const onCreate = vi.fn();
        const dispose = patchPdfViewFactory({ viewRegistry: { viewByType: registry } } as never, onCreate)!;
        const wrapped = registry.pdf;
        const later = vi.fn((...args: unknown[]) => Reflect.apply(wrapped, registry, args));
        registry.pdf = later;
        expect(Reflect.apply(registry.pdf, registry, [leaf])).toBe(view);
        expect(onCreate).toHaveBeenCalledExactlyOnceWith(leaf, view);
        dispose();
        Reflect.apply(registry.pdf, registry, [leaf]);
        expect(onCreate).toHaveBeenCalledOnce();
        expect(factory).toHaveBeenCalledTimes(2);
        expect(registry.pdf).toBe(later);
    });
});

describe('patchLeafSetEphemeralState', () => {
    class FakeLeaf {
        setEphemeralState(state: unknown): unknown {
            return { applied: state };
        }
    }

    it('intercepts subpath states and restores the original on dispose', () => {
        const leaf = new FakeLeaf();
        const app = {
            workspace: {
                activeLeaf: leaf,
                iterateAllLeaves: (cb: (l: FakeLeaf) => void) => cb(leaf),
                getLeavesOfType: () => [leaf],
            },
        };
        const seen: string[] = [];
        const dispose = patchLeafSetEphemeralState(
            app as never,
            (_leaf, subpath) => seen.push(subpath),
        );
        expect(dispose).not.toBeNull();
        leaf.setEphemeralState({ subpath: '#page=2&rect=1,2,3,4' });
        leaf.setEphemeralState({ focus: true });
        expect(seen).toEqual(['#page=2&rect=1,2,3,4']);
        dispose?.();
        leaf.setEphemeralState({ subpath: '#page=3' });
        expect(seen).toEqual(['#page=2&rect=1,2,3,4']);

    });

    it('notifies independent subscribers and disables each when disposed under another wrapper', () => {
        class Leaf { setEphemeralState(state: unknown): unknown { return state; } }
        const leaf = new Leaf();
        const app = { workspace: { activeLeaf: leaf } };
        const first = vi.fn();
        const second = vi.fn();
        const disposeFirst = patchLeafSetEphemeralState(app as never, first)!;
        const disposeSecond = patchLeafSetEphemeralState(app as never, second)!;
        const wrapped = Leaf.prototype.setEphemeralState;
        Leaf.prototype.setEphemeralState = function (state: unknown) { return wrapped.call(this, state); };
        try {
            leaf.setEphemeralState({ subpath: '#page=1' });
            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
            disposeFirst();
            disposeSecond();
            leaf.setEphemeralState({ subpath: '#page=2' });
            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
        } finally {
            disposeFirst();
            disposeSecond();
        }
    });

    it('disables a disposed embed callback under a later wrapper', () => {
        const table = { pdf: () => ({}) };
        const seen = vi.fn();
        const dispose = patchPdfEmbedFactory({ embedRegistry: { embedByExtension: table } } as never, seen)!;
        const wrapped = table.pdf;
        table.pdf = () => wrapped();
        table.pdf();
        expect(seen).toHaveBeenCalledTimes(1);
        dispose();
        table.pdf();
        expect(seen).toHaveBeenCalledTimes(1);
    });

    it('returns null when no leaf instance is available', () => {
        const app = { workspace: {} };
        expect(patchLeafSetEphemeralState(app as never, () => undefined)).toBeNull();
    });
});

describe('PDF rect embeds', () => {
    it('can replace an area embed before the native viewer is constructed', () => {
        const containerEl = document.createElement('div');
        const file = new TFile();
        const original = vi.fn((_context: unknown, _file: unknown, _subpath: string) => ({}));
        const table = { pdf: original };
        const app = { embedRegistry: { embedByExtension: table } } as unknown as App;
        const replacement = Object.assign(new MarkdownRenderChild(containerEl), { loadFile: vi.fn() });
        const onEmbed = vi.fn();
        const choose = vi.fn((request: { subpath: string }) =>
            request.subpath.includes('rect=') ? replacement : undefined);
        const restore = patchPdfEmbedFactory(app, onEmbed, choose);
        try {
            expect(table.pdf({ containerEl }, file, '#page=1&rect=1,2,3,4')).toBe(replacement);
            expect(original).not.toHaveBeenCalled();
            expect(choose).toHaveBeenCalledOnce();
            expect(table.pdf({ containerEl }, file, '#page=1')).toEqual({});
            expect(original).toHaveBeenCalledOnce();
            expect(onEmbed).toHaveBeenCalledOnce();
        } finally {
            restore?.();
        }
    });

    it('releases the directly loaded document after rendering and stops on disposal', async () => {
        const embed = document.createElement('div');
        embed.className = 'internal-embed pdf-embed';
        document.body.append(embed);
        const file = new TFile();
        const destroy = vi.fn(async () => undefined);
        const render = vi.fn(() => ({ promise: Promise.resolve() }));
        const getDocument = vi.fn(() => ({
            promise: Promise.resolve({
                getPage: async () => ({
                    getViewport: () => ({ width: 595, height: 842, convertToViewportRectangle: () => [100, 612, 260, 692] }),
                    render,
                }),
            }),
            destroy,
        }));
        const pdfJs = vi.spyOn(obsidian, 'loadPdfJs').mockResolvedValue({ getDocument });
        const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
        const app = new App();
        const offref = vi.fn();
        Object.assign(app.vault, { readBinary: vi.fn(async () => new ArrayBuffer(1)), on: vi.fn(() => ({})), offref });
        const original = vi.fn((_context: unknown, _file: unknown, _subpath: string) => ({}));
        const table = { pdf: original };
        Object.assign(app, { embedRegistry: { embedByExtension: table } });
        const dispose = installPdfRectEmbeds(app);
        const component = table.pdf({ containerEl: embed }, file, '#page=1&rect=100,150,260,230') as unknown as {
            onload(): void;
            loadFile(): Promise<void>;
            onunload(): void;
        };
        try {
            component.onload();
            await component.loadFile();
            await vi.waitFor(() => expect(destroy).toHaveBeenCalledOnce());
            expect(getDocument).toHaveBeenCalledOnce();
            expect(original).not.toHaveBeenCalled();
            expect(embed.querySelector('.commons-pdf-rect-canvas')).not.toBeNull();
            dispose();
            expect(offref).toHaveBeenCalledOnce();
            expect(embed.querySelector('.commons-pdf-rect-canvas')).toBeNull();
            expect(destroy).toHaveBeenCalledOnce();
        } finally {
            component.onunload();
            dispose();
            context.mockRestore();
            pdfJs.mockRestore();
            embed.remove();
        }
    });

    it('shows an explicit error when the PDF area cannot be read', async () => {
        const embed = document.createElement('div');
        embed.className = 'internal-embed pdf-embed';
        document.body.append(embed);
        const file = new TFile();
        const readBinary = vi.fn(async () => { throw new Error('read failed'); });
        const pdfJs = vi.spyOn(obsidian, 'loadPdfJs').mockResolvedValue({ getDocument: vi.fn() });
        const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const app = new App();
        Object.assign(app.vault, { readBinary, on: vi.fn(() => ({})), offref: vi.fn() });
        const table = { pdf: vi.fn((_context: unknown, _file: unknown, _subpath: string) => ({})) };
        Object.assign(app, { embedRegistry: { embedByExtension: table } });
        const dispose = installPdfRectEmbeds(app);
        const component = table.pdf({ containerEl: embed }, file, '#page=1&rect=100,150,260,230') as unknown as {
            onload(): void;
            loadFile(): Promise<void>;
            onunload(): void;
        };
        try {
            component.onload();
            await component.loadFile();
            expect(readBinary).toHaveBeenCalledOnce();
            expect(embed.textContent).toContain('Could not render PDF area');
            expect(log).toHaveBeenCalledOnce();
        } finally {
            component.onunload();
            dispose();
            log.mockRestore();
            pdfJs.mockRestore();
            embed.remove();
        }
    });

    it('takes over an already indexed rectangle embed when the service installs', async () => {
        const embed = document.createElement('div');
        embed.className = 'internal-embed pdf-embed';
        document.body.append(embed);
        const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(Object.assign({} as CanvasRenderingContext2D, { drawImage: vi.fn() }));
        const render = vi.fn(() => ({ promise: Promise.resolve() }));
        rememberPdfEmbedComponent({
            containerEl: embed, subpath: '#page=1&rect=100,150,260,230',
            viewer: { child: { pdfViewer: { pdfDocument: {
                getPage: async () => ({
                    getViewport: () => ({ width: 595, height: 842, convertToViewportRectangle: () => [100, 612, 260, 692] }),
                    render,
                }),
            } } } },
        });
        const cancel = installPdfRectEmbeds(new App());
        try {
            await vi.waitFor(() => expect(embed.querySelector('.commons-pdf-rect-canvas')).not.toBeNull());
        } finally {
            cancel();
            context.mockRestore();
        }
    });
    it('renders only the crop-sized surface without annotation appearances', async () => {
        const embed = document.createElement('div');
        embed.className = 'internal-embed pdf-embed';
        document.body.append(embed);
        const render = vi.fn((_options: Record<string, unknown>) => ({ promise: Promise.resolve() }));
        const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
            return Object.assign({} as CanvasRenderingContext2D, { canvas: this, drawImage: vi.fn() });
        });
        const cancel = applyPdfRectEmbed({
            containerEl: embed, subpath: '#page=1&rect=100,150,260,230&annotation=5R&color=yellow',
            viewer: { child: { pdfViewer: { pdfDocument: {
                getPage: async () => ({
                    getViewport: ({ scale }: { scale: number }) => ({
                        width: 595 * scale, height: 842 * scale,
                        convertToViewportRectangle: () => [100 * scale, 612 * scale, 260 * scale, 692 * scale],
                    }),
                    render,
                }),
            } } } },
        }, { attempts: 2, intervalMs: 1 });
        try {
            await vi.waitFor(() => expect(render).toHaveBeenCalledOnce());
            expect(render.mock.calls[0][0]).toMatchObject({
                annotationMode: 0,
                transform: [1, 0, 0, 1, -100, -612],
                canvasContext: { canvas: { width: 160, height: 80 } },
            });
        } finally {
            cancel();
            context.mockRestore();
        }
    });
    it('parses width and ignores it for normal links', () => {
        // width is read only by the embed path; the subpath parser leaves it out.
        expect(parsePdfSubpath('#page=2&rect=60,180,540,420&width=300')).toEqual({ page: 2, rect: [60, 180, 540, 420] });
    });

    it('does nothing for an embed without rect or when PDF++ is present', () => {
        const containerEl = document.createElement('div');
        const embed = document.createElement('span');
        embed.className = 'internal-embed';
        embed.appendChild(containerEl);
        document.body.appendChild(embed);
        const noRect = applyPdfRectEmbed({ containerEl, subpath: '#page=2' });
        noRect();
        expect(containerEl.querySelector('canvas')).toBeNull();
        (window as unknown as { pdfPlus: unknown }).pdfPlus = { lib: {} };
        const withPdfPlus = applyPdfRectEmbed({ containerEl, subpath: '#page=2&rect=1,2,3,4' });
        withPdfPlus();
        delete (window as unknown as { pdfPlus?: unknown }).pdfPlus;
        expect(containerEl.querySelector('canvas')).toBeNull();
    });

    it('restores the embed when the viewer is never available', () => {
        const containerEl = document.createElement('div');
        const embed = document.createElement('p');
        embed.className = 'internal-embed';
        embed.appendChild(containerEl);
        document.body.appendChild(embed);
        const cancel = applyPdfRectEmbed({ containerEl, subpath: '#page=2&rect=1,2,3,4&width=300' }, { attempts: 1, intervalMs: 1 });
        cancel();
        expect(embed.classList.contains('commons-pdf-rect-embed')).toBe(false);
        expect(containerEl.querySelector('.commons-pdf-rect-canvas')).toBeNull();
    });
});
