import { describe, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { MockApp, MockTFile } from '../src/testing/obsidian-mock';
import { installPdfBacklinkHighlights, type PdfHighlightActionTarget } from '../src/pdf';

function setRect(element: Element, left: number, top: number, width: number, height: number): DOMRect {
    const rect = new DOMRect(left, top, width, height);
    element.getBoundingClientRect = () => rect;
    return rect;
}

function identityMatrix(tx = 0, ty = 0): DOMMatrix {
    return { a: 1, b: 0, c: 0, d: 1, e: tx, f: ty } as DOMMatrix;
}

function inkSection(id: string, left: number, top: number, points: string): HTMLElement {
    const section = document.createElement('section');
    section.className = 'inkAnnotation';
    section.dataset.annotationId = id;
    setRect(section, left, top, 20, 4);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '4');
    svg.getScreenCTM = () => identityMatrix(left, top);
    const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline') as SVGPolylineElement;
    polyline.setAttribute('points', points);
    polyline.getScreenCTM = () => identityMatrix(left, top);
    svg.appendChild(polyline);
    section.appendChild(svg);
    return section;
}

function drawingFixture(subpath: string) {
    const app = new MockApp();
    const pdf = new MockTFile('sample.pdf', 'sample');
    const source = new MockTFile('source.md', 'source');
    app.vault.getMarkdownFiles = () => [source];
    Reflect.set(app.metadataCache, 'getFileCache', () => ({
        links: [{
            link: `sample.pdf${subpath}`,
            original: `[[sample.pdf${subpath}]]`,
            displayText: '',
            position: { start: { line: 0, col: 0, offset: 0 }, end: { line: 0, col: 80, offset: 80 } },
        }],
    }));
    Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => pdf);
    const container = document.createElement('div');
    container.innerHTML = '<div class="page" data-page-number="1"><div class="textLayer"></div><div class="annotationLayer"></div></div>';
    const page = container.querySelector<HTMLElement>('.page')!;
    const layer = container.querySelector<HTMLElement>('.annotationLayer')!;
    setRect(page, 0, 0, 600, 800);
    const first = inkSection('1R', 100, 109, '0,1 20,1');
    const second = inkSection('2R', 140, 109, '0,1 20,1');
    layer.append(first, second);
    document.body.append(container);
    const pageView = { div: page, textLayer: { div: container.querySelector('.textLayer'), textDivs: [] } };
    const view = {
        getViewType: () => 'pdf', file: pdf, containerEl: container,
        viewer: { child: { pdfDocument: { numPages: 1 }, pdfViewer: { pdfViewer: {
            currentScale: 1, currentPageNumber: 1, getPageView: () => pageView, eventBus: { on: vi.fn(), off: vi.fn() },
        } } } },
    };
    Reflect.set(app.workspace, 'getLeavesOfType', () => [{ view }]);
    return { app, pdf, container, page, first, second };
}

describe('PDF drawing backlinks', () => {
    it('paints one linked mark for a drawing and treats the strokes as native annotations', () => {
        const { app, container, page } = drawingFixture('#page=1&annotation=1R&strokes=1R,2R');
        const dispose = installPdfBacklinkHighlights(app as never, { getColor: () => 'red' });
        try {
            const overlays = Array.from(page.querySelectorAll<HTMLElement>('.commons-pdf-backlink-highlight'));
            expect(overlays).toHaveLength(1);
            expect(overlays[0]?.dataset.subpath).toBe('#page=1&annotation=1R&strokes=1R,2R');
            expect(getComputedStyle(overlays[0]!).backgroundColor).toBe('rgba(0, 0, 0, 0)');
            expect(page.querySelectorAll('.commons-pdf-backlink-layer > .commons-linked-mark')).toHaveLength(1);
        } finally {
            dispose();
            container.remove();
        }
    });

    it('opens drawing actions only on a stroke, not inside the blank area of the drawing', () => {
        const { app, container, page } = drawingFixture('#page=1&annotation=1R&strokes=1R,2R');
        const actions = vi.fn((_leaf: WorkspaceLeaf, _target: PdfHighlightActionTarget) => true);
        const onHover = vi.fn();
        const dispose = installPdfBacklinkHighlights(app as never, { onHighlightActions: actions, onHover });
        try {
            const blank = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, clientX: 110, clientY: 100 });
            page.dispatchEvent(blank);
            expect(actions).not.toHaveBeenCalled();
            page.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, ctrlKey: true, clientX: 110, clientY: 100 }));
            expect(onHover).toHaveBeenLastCalledWith(expect.anything(), expect.any(MouseEvent), undefined, '');

            const stroke = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, clientX: 120, clientY: 110 });
            page.dispatchEvent(stroke);
            expect(actions).toHaveBeenCalledOnce();
            expect(actions.mock.calls[0]?.[1]).toMatchObject({
                anchor: expect.objectContaining({ dataset: expect.objectContaining({ annotationId: '1R' }) }),
                subpath: '#page=1&annotation=1R',
                backlinks: [expect.objectContaining({ subpath: '#page=1&annotation=1R&strokes=1R,2R' })],
            });
            page.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, ctrlKey: true, clientX: 120, clientY: 110 }));
            expect(onHover).toHaveBeenCalledWith(expect.anything(), expect.any(MouseEvent),
                expect.objectContaining({ subpath: '#page=1&annotation=1R&strokes=1R,2R' }), expect.any(String));
        } finally {
            dispose();
            container.remove();
        }
    });

    it('matches a backlink when a member stroke other than the first is clicked', () => {
        const { app, container, page } = drawingFixture('#page=1&annotation=1R&strokes=1R,2R');
        const actions = vi.fn((_leaf: WorkspaceLeaf, _target: PdfHighlightActionTarget) => true);
        const dispose = installPdfBacklinkHighlights(app as never, { onHighlightActions: actions });
        try {
            page.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, clientX: 150, clientY: 110 }));
            expect(actions).toHaveBeenCalledOnce();
            expect(actions.mock.calls[0]?.[1]).toMatchObject({
                anchor: expect.objectContaining({ dataset: expect.objectContaining({ annotationId: '2R' }) }),
                subpath: '#page=1&annotation=2R',
                backlinks: [expect.objectContaining({ subpath: '#page=1&annotation=1R&strokes=1R,2R' })],
            });
        } finally {
            dispose();
            container.remove();
        }
    });
});
