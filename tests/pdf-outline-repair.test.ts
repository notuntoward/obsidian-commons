import { describe, it, expect } from 'vitest';
import {
    buildPdfOutline,
    inferHeadingsFromTextPages,
    normalizeNumberedPdfOutline,
    type PdfOutlineNode,
    type PdfTextItemLike,
    type PdfTextPage,
    type ResolvedPdfView,
} from '../src/pdf';

function outlineItem(title: string, page: number, items?: unknown[]): Record<string, unknown> {
    return { title, dest: [page - 1, { name: 'Fit' }], ...(items ? { items } : {}) };
}

function mockView(options: {
    pageCount: number;
    outline?: unknown[];
    pages?: Record<number, PdfTextItemLike[]>;
}): ResolvedPdfView {
    return {
        pdfDocument: {
            numPages: options.pageCount,
            getOutline: async () => options.outline ?? null,
            getPage: async (pageNumber: number) => {
                const items = options.pages?.[pageNumber] ?? [];
                return {
                    getViewport: () => ({ height: 842 }),
                    getTextContent: async () => ({ items }),
                };
            },
        },
    } as unknown as ResolvedPdfView;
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

describe('PDF outline repair', () => {
    it('leaves a good hierarchical bookmark tree unchanged', async () => {
        const outline = [
            outlineItem('Paper title', 1, [
                outlineItem('Results', 2, [outlineItem('Cohort', 3)]),
                outlineItem('Methods', 5),
            ]),
        ];
        const result = await buildPdfOutline(mockView({ pageCount: 8, outline }));
        expect(result.repaired).toBe(false);
        expect(result.source).toBe('embedded');
        expect(result.nodes.map((node) => node.label)).toEqual(['Paper title']);
        expect(result.nodes[0].items.map((node) => node.label)).toEqual(['Results', 'Methods']);
        expect(result.nodes[0].items[0].items[0].label).toBe('Cohort');
    });

    it('groups decimal-numbered siblings under their missing parent', () => {
        const outline: PdfOutlineNode[] = [
            { label: 'S8.1 Protocol', depth: 0, items: [] },
            { label: 'S8.2 Search strategy', depth: 0, items: [] },
            { label: 'S9 Funding', depth: 0, items: [] },
        ];
        const result = normalizeNumberedPdfOutline(outline);
        expect(result.changed).toBe(true);
        expect(result.nodes.map((node) => node.label)).toEqual(['S8', 'S9 Funding']);
        expect(result.nodes[0].items.map((node) => node.label)).toEqual(['S8.1 Protocol', 'S8.2 Search strategy']);
        expect(result.nodes[0].source).toBe('normalized');
    });

    it('recovers main sections and supplementary groups for a merged flat outline', async () => {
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
        const outline = [
            outlineItem('S1 Search strategy', 4),
            outlineItem('S8.1 Protocol', 5),
            outlineItem('S8.2 Quality assessment', 6),
            outlineItem('S9 Funding', 7),
        ];
        const result = await buildPdfOutline(mockView({ pageCount: 8, outline, pages }));
        expect(result.repaired).toBe(true);
        expect(result.source).toBe('repaired');
        const top = result.nodes.map((node) => node.label);
        expect(top).toEqual(['Comparative efficacy of intervention A systematic review']);
        const title = result.nodes[0];
        expect(title.items.map((node) => node.label)).toEqual(['Abstract', 'Introduction', 'Methods', 'Results', 'Supplementary material']);
        const supplement = title.items.find((node) => node.label === 'Supplementary material')!;
        expect(supplement.items.map((node) => node.label)).toEqual(['S1 Search strategy', 'S8', 'S9 Funding']);
        const methods = title.items.find((node) => node.label === 'Methods')!;
        expect(methods.items.map((node) => node.label)).toContain('Study design');
        expect(methods.target?.page).toBe(2);
    });

    it('ignores printed table-of-contents pages with dot leaders', async () => {
        const pages: PdfTextPage[] = [{
            page: 1,
            height: 842,
            items: [
                line('Table of contents', 42, 760, 18, 'Headline-Bold'),
                line('S1 Search strategy ............................. 3', 42, 700, 10, 'Body-Regular'),
                line('S2 Eligibility ................................... 4', 42, 680, 10, 'Body-Regular'),
                line('Body text.', 42, 600, 10, 'Body-Regular'),
            ],
        }];
        expect(inferHeadingsFromTextPages(pages)).toEqual([]);
    });

    it('falls back to an empty outline for a PDF with no bookmarks or readable headings', async () => {
        const result = await buildPdfOutline(mockView({ pageCount: 2 }));
        expect(result).toMatchObject({ nodes: [], repaired: false, source: 'empty', sourceLabel: '' });
    });
});
