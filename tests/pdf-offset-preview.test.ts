import { afterEach, expect, it, vi } from 'vitest';
import { rememberPdfEmbedComponent } from '../src/internals';
import { createPdfPreviewController, createPdfPreviewEnhancer } from '../src/pdf';

afterEach(() => {
    vi.useRealTimers();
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

it('centers the mapped XYZ offset in a native PDF preview on start, zoom, and reset', async () => {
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
    const controller = createPdfPreviewController(root, '#page=2&offset=400,200');
    try {
        expect(controller).not.toBeNull();
        const started = controller!.start();
        await vi.advanceTimersByTimeAsync(100);
        await started;
        expect(root.classList.contains('commons-pdf-preview-pending')).toBe(false);
        expect(root.classList.contains('commons-pdf-preview-enhanced')).toBe(true);
        expect([scroller.scrollLeft, scroller.scrollTop]).toEqual([500, 550]);
        expect(controller!.zoom('in')).toEqual({ percent: 115 });
        expect(scroller.scrollLeft).toBeCloseTo(560);
        expect(scroller.scrollTop).toBeCloseTo(640);
        await vi.advanceTimersByTimeAsync(120);
        expect(controller!.zoom('reset')).toEqual({ percent: 100 });
        expect(scroller.scrollLeft).toBeCloseTo(500);
        expect(scroller.scrollTop).toBeCloseTo(550);
        await vi.advanceTimersByTimeAsync(120);
    } finally {
        controller?.destroy();
        root.remove();
    }
});
