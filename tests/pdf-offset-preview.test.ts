import { afterEach, expect, it, vi } from 'vitest';
import { rememberPdfEmbedComponent } from '../src/internals';
import { findScrollSurface } from '../src/keyboard-peek/surface';
import { createPdfPreviewController, createPdfPreviewEnhancer, findPdfPreviewTarget } from '../src/pdf';

afterEach(() => {
    vi.useRealTimers();
});

it('fits and centers a rectangle when its viewport becomes ready after the initial preview', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = root.appendChild(document.createElement('div'));
    scroller.className = 'pdf-viewer-container';
    const page = scroller.appendChild(document.createElement('div'));
    page.className = 'page';
    document.body.appendChild(root);
    Object.defineProperties(scroller, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    let ready = false;
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    const viewer = {
        currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 },
        eventBus: {
            on: (name: string, handler: (event: unknown) => void) => {
                if (!listeners.has(name)) listeners.set(name, new Set());
                listeners.get(name)!.add(handler);
            },
            off: (name: string, handler: (event: unknown) => void) => { listeners.get(name)?.delete(handler); },
        },
        getPageView: () => ({
            div: page,
            viewport: ready ? {
                width: 600 * viewer.currentScale,
                height: 800 * viewer.currentScale,
                convertToViewportRectangle: () => [120, 600, 300, 700].map((value) => value * viewer.currentScale),
            } : undefined,
        }),
    };
    page.getBoundingClientRect = () => new DOMRect(
        -scroller.scrollLeft, -scroller.scrollTop, 600 * viewer.currentScale, 800 * viewer.currentScale,
    );
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const subpath = '#page=1&rect=120,100,300,200';
    const controller = createPdfPreviewController(root, subpath, { autoReadable: true });
    try {
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(3100);
        await started;
        ready = true;
        for (const listener of [...listeners.get('pagerendered') ?? []]) listener({ pageNumber: 1 });
        await vi.advanceTimersByTimeAsync(600);
        const target = findPdfPreviewTarget({ pdfViewer: viewer, scrollContainer: scroller }, subpath)!;
        expect(target.fragments[0].width).toBeGreaterThan(380);
        expect(target.fragments[0].width).toBeLessThanOrEqual(392);
        expect((target.fragments[0].top + target.fragments[0].bottom) / 2).toBeCloseTo(150);
    } finally {
        controller?.destroy();
        root.remove();
    }
});

it('keeps a rectangle centered when a late page render shifts its page', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = root.appendChild(document.createElement('div'));
    scroller.className = 'pdf-viewer-container';
    const page = scroller.appendChild(document.createElement('div'));
    page.className = 'page';
    document.body.appendChild(root);
    Object.defineProperties(scroller, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    let pageOffset = 0;
    page.getBoundingClientRect = () => new DOMRect(-scroller.scrollLeft, pageOffset - scroller.scrollTop, 600, 800);
    const listeners = new Map<string, (event: unknown) => void>();
    const viewer = {
        currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 },
        eventBus: {
            on: (name: string, handler: (event: unknown) => void) => { listeners.set(name, handler); },
            off: (name: string) => { listeners.delete(name); },
        },
        getPageView: () => ({ div: page, viewport: { width: 600, height: 800, convertToViewportRectangle: () => [120, 600, 300, 700] } }),
    };
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const subpath = '#page=1&rect=120,100,300,200';
    const controller = createPdfPreviewController(root, subpath);
    try {
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(200);
        await started;
        pageOffset = 240;
        listeners.get('pagerendered')?.({ pageNumber: 1 });
        await vi.advanceTimersByTimeAsync(100);
        const target = findPdfPreviewTarget({ pdfViewer: viewer, scrollContainer: scroller }, subpath)!;
        expect((target.fragments[0].top + target.fragments[0].bottom) / 2).toBeCloseTo(150);
    } finally {
        controller?.destroy();
        root.remove();
    }
});

it('recenters a linked rectangle after the zoomed PDF layout renders', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = root.appendChild(document.createElement('div'));
    scroller.className = 'pdf-viewer-container';
    const page = scroller.appendChild(document.createElement('div'));
    page.className = 'page';
    document.body.appendChild(root);
    Object.defineProperties(scroller, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    let layoutScale = 1;
    const viewer = {
        currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 },
        eventBus: {
            on: (name: string, handler: (event: unknown) => void) => {
                if (!listeners.has(name)) listeners.set(name, new Set());
                listeners.get(name)!.add(handler);
            },
            off: (name: string, handler: (event: unknown) => void) => { listeners.get(name)?.delete(handler); },
        },
        getPageView: () => ({
            div: page,
            viewport: {
                width: 600 * viewer.currentScale,
                height: 800 * viewer.currentScale,
                convertToViewportRectangle: ([x1, y1, x2, y2]: number[]) => [
                    x1 * viewer.currentScale, (800 - y1) * viewer.currentScale,
                    x2 * viewer.currentScale, (800 - y2) * viewer.currentScale,
                ],
            },
        }),
    };
    page.getBoundingClientRect = () => new DOMRect(
        -scroller.scrollLeft, -scroller.scrollTop, 600 * layoutScale, 800 * layoutScale,
    );
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const subpath = '#page=1&rect=150,300,450,500';
    const controller = createPdfPreviewController(root, subpath);
    try {
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(200);
        await started;
        expect([scroller.scrollLeft, scroller.scrollTop]).toEqual([100, 250]);
        expect(controller!.zoom('in')).toEqual({ percent: 115 });
        layoutScale = viewer.currentScale;
        for (const listener of [...listeners.get('pagerendered') ?? []]) listener({ pageNumber: 1 });
        await vi.advanceTimersByTimeAsync(120);
        expect(scroller.scrollLeft).toBeCloseTo(145);
        expect(scroller.scrollTop).toBeCloseTo(310);
        expect(controller!.zoom('reset')).toEqual({ percent: 100 });
        layoutScale = viewer.currentScale;
        for (const listener of [...listeners.get('pagerendered') ?? []]) listener({ pageNumber: 1 });
        await vi.advanceTimersByTimeAsync(120);
        expect(scroller.scrollLeft).toBeCloseTo(100);
        expect(scroller.scrollTop).toBeCloseTo(250);
    } finally {
        controller?.destroy();
        root.remove();
    }
});

it('keeps a keyboard scroll when a late page render arrives', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = root.appendChild(document.createElement('div'));
    scroller.className = 'pdf-viewer-container';
    const page = scroller.appendChild(document.createElement('div'));
    page.className = 'page';
    document.body.appendChild(root);
    Object.defineProperties(scroller, {
        clientWidth: { value: 400 }, clientHeight: { value: 300 }, scrollHeight: { value: 2000 },
    });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    page.getBoundingClientRect = () => new DOMRect(-scroller.scrollLeft, -scroller.scrollTop, 600, 800);
    const listeners = new Map<string, (event: unknown) => void>();
    const viewer = {
        currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 },
        eventBus: {
            on: (name: string, handler: (event: unknown) => void) => { listeners.set(name, handler); },
            off: (name: string) => { listeners.delete(name); },
        },
        getPageView: () => ({ div: page, viewport: { width: 600, height: 800, convertToViewportRectangle: () => [120, 600, 300, 700] } }),
    };
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const controller = createPdfPreviewController(root, '#page=1&rect=120,100,300,200');
    try {
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(200);
        await started;
        const before = scroller.scrollTop;
        findScrollSurface(root, () => scroller)!.scroll('page-down');
        const scrolled = scroller.scrollTop;
        expect(scrolled).toBeGreaterThan(before);
        listeners.get('pagerendered')?.({ pageNumber: 1 });
        await vi.advanceTimersByTimeAsync(100);
        expect(scroller.scrollTop).toBe(scrolled);
    } finally {
        controller?.destroy();
        root.remove();
    }
});

it('cleans up a pending shared PDF preview when its owner closes', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    document.body.appendChild(root);
    try {
        const win = root.ownerDocument.defaultView;
        if (!win) throw new Error('Expected the preview owner window');
        const enhancer = createPdfPreviewEnhancer({
            path: 'example.pdf',
            subpath: '#page=2',
            sourceEl: root,
            win,
            autoReadable: () => true,
        });
        enhancer.enhance(root);
        expect(root.classList.contains('commons-pdf-preview-pending')).toBe(true);
        expect(vi.getTimerCount()).toBe(1);
        enhancer.destroy();
        expect(vi.getTimerCount()).toBe(0);
        await vi.advanceTimersByTimeAsync(3000);
        expect(root.classList.contains('commons-pdf-preview-pending')).toBe(false);
        expect(root.querySelector('.commons-preview-path')).toBeNull();
    } finally {
        root.remove();
    }
});

it('waits for delayed selection geometry before settling the preview', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = document.createElement('div');
    scroller.className = 'pdf-viewer-container';
    const page = document.createElement('div');
    page.className = 'page';
    const layer = document.createElement('div');
    layer.className = 'textLayer';
    page.appendChild(layer);
    scroller.appendChild(page);
    root.appendChild(scroller);
    document.body.appendChild(root);
    Object.defineProperties(scroller, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    page.getBoundingClientRect = () => new DOMRect(0, 0, 600, 800);
    const text = document.createElement('span');
    text.textContent = 'delayed target';
    text.getBoundingClientRect = () => new DOMRect(20, 30, 100, 20);
    const range = document.createRange();
    Object.defineProperty(range, 'getClientRects', { value: () => [new DOMRect(20, 30, 100, 20)] });
    const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
    const viewer = { currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 }, getPageView: () => ({ div: page, textLayer: { div: layer } }) };
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const controller = createPdfPreviewController(root, '#page=1&selection=0,0,0,7');
    try {
        expect(controller).not.toBeNull();
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(150);
        layer.appendChild(text);
        await vi.advanceTimersByTimeAsync(3000);
        await started;
        expect(controller!.target?.kind).toBe('selection');
    } finally {
        controller?.destroy();
        createRange.mockRestore();
        root.remove();
    }
});

it('keeps a native highlight under a selection target undimmed while dimming other highlights', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = document.createElement('div');
    scroller.className = 'pdf-viewer-container';
    const page = document.createElement('div');
    page.className = 'page';
    const layer = document.createElement('div');
    layer.className = 'textLayer';
    const text = document.createElement('span');
    text.textContent = 'selected target';
    text.getBoundingClientRect = () => new DOMRect(20, 30, 100, 20);
    layer.appendChild(text);
    const under = document.createElement('section');
    under.className = 'highlightAnnotation';
    under.dataset.annotationId = 'under';
    under.getBoundingClientRect = () => new DOMRect(18, 28, 104, 24);
    const other = document.createElement('section');
    other.className = 'highlightAnnotation';
    other.dataset.annotationId = 'other';
    other.getBoundingClientRect = () => new DOMRect(20, 200, 100, 20);
    page.append(layer, under, other);
    scroller.appendChild(page);
    root.appendChild(scroller);
    document.body.appendChild(root);
    Object.defineProperties(scroller, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    page.getBoundingClientRect = () => new DOMRect(0, 0, 600, 800);
    const range = document.createRange();
    Object.defineProperty(range, 'getClientRects', { value: () => [new DOMRect(20, 30, 100, 20)] });
    const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
    const viewer = { currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 }, getPageView: () => ({ div: page, textLayer: { div: layer } }) };
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const controller = createPdfPreviewController(root, '#page=1&selection=0,0,0,8');
    try {
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(3000);
        await started;
        expect(controller!.target?.kind).toBe('selection');
        expect(under.classList.contains('commons-preview-target-item')).toBe(true);
        expect(under.style.opacity).toBe('1');
        expect(other.style.opacity).toBe('0.28');
        const dims = Array.from(page.querySelectorAll<HTMLElement>('.commons-pdf-context-dim'));
        expect(dims.map((dim) => dim.style.top)).toEqual(['200px']);
    } finally {
        controller?.destroy();
        createRange.mockRestore();
        root.remove();
    }
});

it('puts the mapped XYZ offset near the preview top on start, zoom, and reset without dimming highlights', async () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    root.className = 'pdf-embed';
    const scroller = document.createElement('div');
    scroller.className = 'pdf-viewer-container';
    const page = document.createElement('div');
    page.className = 'page';
    root.appendChild(scroller);
    scroller.appendChild(page);
    document.body.appendChild(root);
    Object.defineProperties(scroller, {
        clientWidth: { value: 400 },
        clientHeight: { value: 300 },
    });
    scroller.getBoundingClientRect = () => new DOMRect(100, 50, 400, 300);
    const viewer = {
        currentScale: 1,
        currentPageNumber: 2,
        pdfDocument: { numPages: 3 },
        getPageView: (index: number) => index === 1 ? {
            div: page,
            viewport: {
                width: 600 * viewer.currentScale,
                height: 800 * viewer.currentScale,
                convertToViewportPoint: (x: number, y: number) => [x * viewer.currentScale, (800 - y) * viewer.currentScale],
                convertToViewportRectangle: ([x1, y1, x2, y2]: number[]) => [x1 * viewer.currentScale, (800 - y1) * viewer.currentScale, x2 * viewer.currentScale, (800 - y2) * viewer.currentScale],
            },
        } : undefined,
    };
    page.getBoundingClientRect = () => new DOMRect(
        200 - scroller.scrollLeft,
        150 - scroller.scrollTop,
        600 * viewer.currentScale,
        800 * viewer.currentScale,
    );
    rememberPdfEmbedComponent({ containerEl: root, viewer: { child: { pdfViewer: { pdfViewer: viewer } } } });
    const highlight = page.appendChild(document.createElement('section'));
    highlight.className = 'highlightAnnotation';
    highlight.dataset.annotationId = 'a1';
    const controller = createPdfPreviewController(root, '#page=2&offset=400,200');
    try {
        expect(controller).not.toBeNull();
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(100);
        await started;
        expect(page.classList.contains('commons-preview-spotlight-page')).toBe(false);
        expect(highlight.style.opacity).toBe('');
        expect(page.querySelectorAll('.commons-pdf-landing-marker')).toHaveLength(1);
        expect(page.querySelector<HTMLElement>('.commons-pdf-landing-marker')?.style.top).toBe('75%');
        expect(root.classList.contains('commons-pdf-preview-pending')).toBe(false);
        expect(root.classList.contains('commons-pdf-preview-enhanced')).toBe(true);
        expect([scroller.scrollLeft, scroller.scrollTop]).toEqual([500, 692]);
        expect(controller!.zoom('in')).toEqual({ percent: 115 });
        expect(scroller.scrollLeft).toBeCloseTo(560);
        expect(scroller.scrollTop).toBeCloseTo(782);
        await vi.advanceTimersByTimeAsync(120);
        expect(controller!.zoom('reset')).toEqual({ percent: 100 });
        expect(scroller.scrollLeft).toBeCloseTo(500);
        expect(scroller.scrollTop).toBeCloseTo(692);
        await vi.advanceTimersByTimeAsync(120);
        expect(page.querySelectorAll('.commons-pdf-landing-marker')).toHaveLength(1);
    } finally {
        controller?.destroy();
        expect(page.querySelector('.commons-pdf-landing-marker')).toBeNull();
        root.remove();
    }
});
