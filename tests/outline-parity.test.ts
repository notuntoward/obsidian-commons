import { describe, it, expect } from 'vitest';
import { buildOutlineControlMenu, createOutlinePanel, flattenOutline, type OutlineNode } from '../src/outline';
import { extractHtmlOutline } from '../src/outline/html';
import { buildPdfOutline, type PdfTextItemLike, type ResolvedPdfView } from '../src/pdf';

function htmlDocument(html: string): Document {
    return new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
}

function line(text: string, x: number, y: number, size: number, fontName: string): PdfTextItemLike {
    return {
        str: text,
        transform: [size, 0, 0, size, x, y],
        width: text.length * size * 0.5,
        height: size,
        fontName,
    };
}

function pdfView(): ResolvedPdfView {
    const outline = [
        { title: 'S1 Search strategy', dest: [3, { name: 'Fit' }] },
        { title: 'S8.1 Protocol', dest: [4, { name: 'Fit' }] },
        { title: 'S8.2 Quality assessment', dest: [5, { name: 'Fit' }] },
        { title: 'S9 Funding', dest: [6, { name: 'Fit' }] },
    ];
    const pages: Record<number, PdfTextItemLike[]> = {
        1: [
            line('Comparative efficacy of intervention', 42, 710, 17, 'MetaHeadlineOT-Bold'),
            line('A systematic review', 42, 690, 17, 'MetaHeadlineOT-Bold'),
            line('Abstract', 42, 600, 10, 'MetaHeadlineOT-Bold'),
            line('Body text of the article.', 42, 560, 9, 'MetaProNormal-Regular'),
            line('Introduction', 320, 600, 9, 'MetaHeadlineOT-Bold'),
            line('Body text in the second column.', 320, 560, 9, 'MetaProNormal-Regular'),
        ],
        2: [
            line('Methods', 42, 760, 9, 'MetaHeadlineOT-Bold'),
            line('Study design', 42, 720, 9, 'MetaProMedium-Regular'),
            line('Body text of the methods.', 42, 700, 9, 'MetaProNormal-Regular'),
        ],
        3: [
            line('Results', 42, 760, 9, 'MetaHeadlineOT-Bold'),
            line('Study selection', 42, 720, 9, 'MetaProMedium-Regular'),
            line('Body text of the results.', 42, 700, 9, 'MetaProNormal-Regular'),
        ],
    };
    return {
        pdfDocument: {
            numPages: 8,
            getOutline: async () => outline,
            getPage: async (pageNumber: number) => ({
                getViewport: () => ({ height: 842 }),
                getTextContent: async () => ({ items: pages[pageNumber] ?? [] }),
            }),
        },
    } as unknown as ResolvedPdfView;
}

const HTML_PARITY_SOURCE = `
    <nav><h2>Site menu</h2></nav>
    <main>
        <h1>Comparative efficacy of intervention A systematic review</h1>
        <h2>Abstract</h2>
        <h2>Introduction</h2>
        <h2>Methods</h2>
        <h3>Study design</h3>
        <h2>Results</h2>
        <h3>Study selection</h3>
        <h2>Supplementary material</h2>
        <h3>S1 Search strategy</h3>
        <h3>S8</h3>
        <h4>S8.1 Protocol</h4>
        <h4>S8.2 Quality assessment</h4>
        <h3>S9 Funding</h3>
    </main>
    <footer><h3>Footer</h3></footer>
`;

function canonical<T>(nodes: readonly OutlineNode<T>[]): Array<[string, number]> {
    return flattenOutline(nodes).map((node) => [node.label, node.depth]);
}

describe('HTML/PDF outline parity', () => {
    it('produces the same canonical structure for equivalent HTML and repaired-PDF documents', async () => {
        const htmlOutline = extractHtmlOutline(htmlDocument(HTML_PARITY_SOURCE));
        const pdfOutline = await buildPdfOutline(pdfView());
        expect(pdfOutline.repaired).toBe(true);
        expect(canonical(pdfOutline.nodes)).toEqual(canonical(htmlOutline));
    });

    it('drives the same panel selection and reveal behavior from both formats', async () => {
        const doc = htmlDocument('<div id="html-panel"></div><div id="pdf-panel"></div>');
        const htmlOutline = extractHtmlOutline(htmlDocument(HTML_PARITY_SOURCE));
        const pdfOutline = (await buildPdfOutline(pdfView())).nodes;
        const htmlHost = doc.querySelector<HTMLElement>('#html-panel')!;
        const pdfHost = doc.querySelector<HTMLElement>('#pdf-panel')!;
        const htmlSelected: string[] = [];
        const pdfSelected: string[] = [];
        const htmlPanel = createOutlinePanel(htmlHost, { label: 'Table of contents', onSelect: (node) => htmlSelected.push(node.label) });
        const pdfPanel = createOutlinePanel(pdfHost, { label: 'Table of contents', onSelect: (node) => pdfSelected.push(node.label) });
        htmlPanel.setNodes(htmlOutline, { sourceLabel: 'Page headings' });
        pdfPanel.setNodes(pdfOutline, { sourceLabel: 'Rehabilitated hierarchy from PDF text' });
        htmlPanel.show();
        pdfPanel.show();

        const htmlRows = Array.from(htmlHost.querySelectorAll<HTMLButtonElement>('.commons-outline-label'));
        const pdfRows = Array.from(pdfHost.querySelectorAll<HTMLButtonElement>('.commons-outline-label'));
        expect(htmlRows.map((row) => row.textContent)).toEqual(pdfRows.map((row) => row.textContent));

        htmlRows[4].click();
        pdfRows[4].click();
        expect(htmlSelected).toEqual(pdfSelected);
        expect(htmlSelected).toEqual(['Study design']);

        const htmlMethods = htmlOutline[0].items.find((node) => node.label === 'Methods')!;
        const pdfTitle = pdfOutline[0];
        const pdfMethods = pdfTitle.items.find((node) => node.label === 'Methods')!;
        htmlPanel.setActive(htmlMethods);
        pdfPanel.setActive(pdfMethods);
        expect(htmlHost.querySelector('.commons-outline-row.is-active .commons-outline-label')?.textContent)
            .toBe(pdfHost.querySelector('.commons-outline-row.is-active .commons-outline-label')?.textContent);
        expect(htmlPanel.revealActive()).toBe(pdfPanel.revealActive());
        htmlPanel.destroy();
        pdfPanel.destroy();
    });

    it('exposes exactly the same menu items, icons and check states for HTML and PDF', () => {
        const make = () => buildOutlineControlMenu({
            thumbnailsActive: true,
            tocActive: false,
            onToggleThumbnails: () => undefined,
            onToggleToc: () => undefined,
        }) as unknown as { items: Array<{ title: string; icon: string; checked: boolean }> };
        expect(make().items.map(({ title, icon, checked }) => ({ title, icon, checked }))).toEqual([
            { title: 'Thumbnails', icon: 'layout-grid', checked: true },
            { title: 'Table of contents', icon: 'list', checked: false },
        ]);
    });
});
