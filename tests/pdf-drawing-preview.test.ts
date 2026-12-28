import { describe, expect, it, vi } from 'vitest';
import { createPdfPreviewController } from '../src/pdf';
import { createPreviewFocus, previewLineOf } from '../src/preview-focus';
import { rememberPdfEmbedComponent } from '../src/internals';

function setRect(element: Element, left: number, top: number, width: number, height: number): DOMRect {
    const rect = new DOMRect(left, top, width, height);
    element.getBoundingClientRect = () => rect;
    return rect;
}

function inkSection(id: string, left: number): HTMLElement {
    const section = document.createElement('section');
    section.className = 'inkAnnotation';
    section.dataset.annotationId = id;
    setRect(section, left, 109, 20, 4);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '4');
    const matrix = { a: 1, b: 0, c: 0, d: 1, e: left, f: 109 } as DOMMatrix;
    svg.getScreenCTM = () => matrix;
    const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline') as SVGPolylineElement;
    polyline.setAttribute('points', '0,1 20,1');
    polyline.getScreenCTM = () => matrix;
    svg.appendChild(polyline);
    section.appendChild(svg);
    return section;
}

describe('PDF drawing preview', () => {
    it('paints a supplied outline path through the shared preview-focus outline', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
        const path = 'M10 10 L90 10 L90 40 L10 40 Z';
        const focus = createPreviewFocus(host);
        try {
            focus.paint([previewLineOf(new DOMRect(10, 10, 80, 30))], { outlinePath: path });
            expect(host.querySelector('.commons-target-outline')?.getAttribute('d')).toBe(path);
        } finally {
            focus.remove();
            host.remove();
        }
    });

    it('spotlights every stroke of a drawing link and paints its drawing outline', async () => {
        vi.useFakeTimers();
        const root = document.createElement('div');
        root.className = 'pdf-embed';
        const scroller = document.createElement('div');
        scroller.className = 'pdf-viewer-container';
        const page = document.createElement('div');
        page.className = 'page';
        page.dataset.pageNumber = '1';
        root.appendChild(scroller);
        scroller.appendChild(page);
        document.body.appendChild(root);
        Object.defineProperties(scroller, { clientWidth: { value: 600 }, clientHeight: { value: 800 } });
        setRect(scroller, 0, 0, 600, 800);
        setRect(page, 0, 0, 600, 800);
        const first = inkSection('1R', 100);
        const second = inkSection('2R', 140);
        const other = document.createElement('section');
        other.className = 'highlightAnnotation';
        other.dataset.annotationId = '9R';
        setRect(other, 300, 100, 50, 15);
        page.append(first, second, other);
        const viewer = {
            currentScale: 1, currentPageNumber: 1, pdfDocument: { numPages: 1 },
            getPageView: () => ({ div: page }),
            eventBus: { on: vi.fn(), off: vi.fn() },
        };
        rememberPdfEmbedComponent({
            containerEl: root,
            viewer: { child: { pdfViewer: { pdfViewer: viewer }, pdfDocument: viewer.pdfDocument } },
        });
        const controller = createPdfPreviewController(root, '#page=1&annotation=1R&strokes=1R,2R');
        try {
            const started = controller!.start();
            await vi.advanceTimersByTimeAsync(100);
            await started;
            expect(controller!.target?.sections).toEqual([first, second]);
            expect(first.style.opacity).not.toBe('0.28');
            expect(second.style.opacity).not.toBe('0.28');
            expect(other.style.opacity).toBe('0.28');
            expect(root.querySelector('.commons-target-outline')?.getAttribute('d')).toBe(controller!.target?.outlinePath);
        } finally {
            controller?.destroy();
            root.remove();
            vi.useRealTimers();
        }
    });
});
