import { describe, it, expect } from 'vitest';
import { Menu } from 'obsidian';
import {
    buildOutlineControlMenu,
    buildOutlineFromHeadings,
    createOutlinePanel,
    extractHtmlOutline,
    flattenOutline,
} from '../src/outline';

function htmlDocument(html: string): Document {
    const parser = new DOMParser();
    return parser.parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
}

describe('outline tree', () => {
    it('nests headings by level without inventing skipped-level parents', () => {
        const nodes = buildOutlineFromHeadings([
            { label: 'A', level: 2 },
            { label: 'B', level: 4 },
            { label: 'C', level: 3 },
            { label: 'D', level: 2 },
        ]);
        expect(nodes.map((node) => node.label)).toEqual(['A', 'D']);
        expect(nodes[0].items.map((node) => node.label)).toEqual(['B', 'C']);
        expect(nodes[0].items[0].depth).toBe(1);
        expect(flattenOutline(nodes).map((node) => node.label)).toEqual(['A', 'B', 'C', 'D']);
    });
});

describe('HTML outline extraction', () => {
    it('uses the rendered heading elements, ignores navigation, and keeps duplicates', () => {
        const doc = htmlDocument(`
            <nav><h2>Site menu</h2></nav>
            <main>
                <h1>Paper title</h1>
                <h2 id="dup">Methods</h2>
                <h3>Study design</h3>
                <h2 id="dup">Results</h2>
                <div hidden><h2>Hidden</h2></div>
            </main>
            <footer><h3>Footer</h3></footer>
        `);
        const nodes = extractHtmlOutline(doc);
        expect(flattenOutline(nodes).map((node) => [node.label, node.depth])).toEqual([
            ['Paper title', 0],
            ['Methods', 1],
            ['Study design', 2],
            ['Results', 1],
        ]);
        const methods = nodes[0].items[0];
        expect(methods.target).toBe(doc.querySelector('main h2'));
    });

    it('omits headings hidden by display, visibility, opacity, or clipping', () => {
        const doc = htmlDocument(`
            <main>
                <h1>Visible</h1>
                <div style="display:none"><h2>Display hidden</h2></div>
                <h2 style="visibility:hidden">Visibility hidden</h2>
                <h2 style="opacity:0">Transparent</h2>
                <h2 style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Screen reader only</h2>
            </main>
        `);
        const root = doc.documentElement;
        const rect = { width: 500, height: 800, top: 0, left: 0, right: 500, bottom: 800, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
        root.getBoundingClientRect = () => rect;
        for (const element of Array.from(root.querySelectorAll<HTMLElement>('h1, h2'))) {
            const hidden = element.textContent === 'Screen reader only';
            const box = hidden
                ? { ...rect, width: 1, height: 1 }
                : { ...rect, width: 100, height: 20 };
            element.getClientRects = (() => [box as DOMRect]) as unknown as typeof element.getClientRects;
        }
        expect(extractHtmlOutline(doc).map((node) => node.label)).toEqual(['Visible']);
    });

    it('includes a page title in the header that precedes the main content', () => {
        const doc = htmlDocument(`
            <header><h1>Article title</h1></header>
            <main><h2>Section one</h2><p>Body</p><h2>Section two</h2></main>
        `);
        expect(flattenOutline(extractHtmlOutline(doc)).map((node) => [node.label, node.depth])).toEqual([
            ['Article title', 0],
            ['Section one', 1],
            ['Section two', 1],
        ]);
    });

    it('supports aria headings and returns no entries for an unheaded page', () => {
        const doc = htmlDocument('<main><div role="heading" aria-level="2">ARIA heading</div></main>');
        expect(extractHtmlOutline(doc).map((node) => node.label)).toEqual(['ARIA heading']);
        expect(extractHtmlOutline(htmlDocument('<main><p>Only prose</p></main>'))).toEqual([]);
    });
});

describe('shared outline panel', () => {
    it('renders rows, collapses children, selects and reveals the active row across equivalent documents', () => {
        const doc = htmlDocument('<div id="host"></div>');
        const host = doc.querySelector<HTMLElement>('#host')!;
        const nodes = buildOutlineFromHeadings([
            { label: 'A', level: 1, target: 'a' },
            { label: 'A.1', level: 2, target: 'a1' },
            { label: 'B', level: 1, target: 'b' },
        ]);
        const selected: string[] = [];
        const panel = createOutlinePanel(host, { label: 'Table of contents', onSelect: (node) => selected.push(node.label) });
        panel.setNodes(nodes, { sourceLabel: 'Page headings' });
        panel.show();
        expect(panel.visible).toBe(true);
        expect(host.querySelectorAll('.commons-outline-label')).toHaveLength(3);
        expect(host.querySelector('.commons-outline-source')?.textContent).toBe('Page headings');

        host.querySelectorAll<HTMLButtonElement>('.commons-outline-label')[1].click();
        expect(selected).toEqual(['A.1']);
        panel.setActive(nodes[0].items[0]);
        expect(host.querySelector('.commons-outline-row.is-active .commons-outline-label')?.textContent).toBe('A.1');

        const toggle = host.querySelector<HTMLButtonElement>('.commons-outline-toggle')!;
        toggle.click();
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(panel.revealActive()).toBe(true);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        panel.destroy();
        expect(host.querySelector('.commons-outline-panel')).toBeNull();
    });

    it('renders the same empty state contract for HTML and PDF panels', () => {
        const doc = htmlDocument('<div id="html"></div><div id="pdf"></div>');
        const htmlPanel = createOutlinePanel(doc.querySelector<HTMLElement>('#html')!, { label: 'Table of contents', onSelect: () => undefined });
        const pdfPanel = createOutlinePanel(doc.querySelector<HTMLElement>('#pdf')!, { label: 'Table of contents', onSelect: () => undefined });
        htmlPanel.setNodes([], { emptyText: 'No headings found.' });
        pdfPanel.setNodes([], { emptyText: 'No headings found.' });
        expect(doc.querySelectorAll('.commons-outline-empty')[0].textContent).toBe('No headings found.');
        expect(doc.querySelectorAll('.commons-outline-empty')[1].textContent).toBe('No headings found.');
    });
});

describe('shared outline control menu', () => {
    it('offers the same Thumbnails and combined Table of contents items for PDF and HTML', () => {
        const actions: string[] = [];
        const menu = buildOutlineControlMenu({
            thumbnailsActive: false,
            tocActive: true,
            onToggleThumbnails: () => actions.push('thumbnails'),
            onToggleToc: () => actions.push('toc'),
        }) as unknown as Menu & { items: Array<{ title: string; icon: string; checked: boolean; click: () => void }> };
        expect(menu.items.map((item) => ({ title: item.title, icon: item.icon, checked: item.checked }))).toEqual([
            { title: 'Thumbnails', icon: 'layout-grid', checked: false },
            { title: 'Table of contents', icon: 'list', checked: true },
        ]);
        menu.items[1].click();
        expect(actions).toEqual(['toc']);
    });
});
