import type { ResolvedPdfView } from './native';
import { getPdfOutlineDestination } from '../internals';
import { setOutlineDepths, type OutlineNode } from '../outline/types';

export interface PdfOutlineLink {
    title: string;
    page: number;
    depth: number;
    name?: string;
    offset?: { left: number; top: number; zoom?: number };
}

export interface PdfOutlineTarget {
    page: number;
    name?: string;
    offset?: { left: number; top: number; zoom?: number };
}

export type PdfOutlineNode = OutlineNode<PdfOutlineTarget>;

/** Resolve the native outline row that owns an element, even with repeated titles. */
export async function readPdfOutlineLinkForElement(view: unknown, element: HTMLElement): Promise<PdfOutlineLink | null> {
    const source = await getPdfOutlineDestination(view, element);
    if (!source?.pdfDocument || typeof source.pdfDocument !== 'object') return null;
    const pdfDocument = source.pdfDocument as PdfOutlineDocument;
    const count = pdfDocument.numPages;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) return null;
    const destination = await pageForDestination(pdfDocument, source.destination, count);
    return destination ? { title: source.title, depth: 0, ...destination } : null;
}

interface PdfOutlineItem {
    title?: unknown;
    dest?: unknown;
    items?: unknown;
}

interface PdfOutlineDocument {
    numPages?: unknown;
    getOutline?: () => unknown;
    getDestination?: (name: string) => unknown;
    getPageIndex?: (reference: unknown) => unknown;
}

async function pageForDestination(
    pdfDocument: PdfOutlineDocument,
    destination: unknown,
    pageCount: number,
): Promise<{ page: number; name?: string; offset?: PdfOutlineLink['offset'] } | null> {
    let name: string | undefined;
    let resolved = destination;
    if (typeof destination === 'string') {
        name = destination;
        if (!pdfDocument.getDestination) return null;
        resolved = await pdfDocument.getDestination.call(pdfDocument, destination);
    }
    if (!Array.isArray(resolved) || !resolved.length) return null;
    const pageReference: unknown = resolved[0];
    const pageIndex = typeof pageReference === 'number'
        ? pageReference
        : pdfDocument.getPageIndex
            ? await pdfDocument.getPageIndex.call(pdfDocument, pageReference)
            : null;
    if (typeof pageIndex !== 'number' || !Number.isInteger(pageIndex) ||
        pageIndex < 0 || pageIndex >= pageCount) return null;
    const destinationType: unknown = resolved[1];
    const typeName = destinationType && typeof destinationType === 'object'
        ? (destinationType as { name?: unknown }).name : undefined;
    const left: unknown = resolved[2];
    const top: unknown = resolved[3];
    const zoom: unknown = resolved[4];
    const offset = typeName === 'XYZ' &&
        typeof left === 'number' && Number.isFinite(left) &&
        typeof top === 'number' && Number.isFinite(top)
        ? { left, top, ...(typeof zoom === 'number' && Number.isFinite(zoom) && zoom > 0 ? { zoom } : {}) }
        : undefined;
    return { page: pageIndex + 1, ...(name ? { name } : {}), ...(offset ? { offset } : {}) };
}

export async function readPdfOutlineTree(view: ResolvedPdfView): Promise<PdfOutlineNode[]> {
    const pdfDocument = view.pdfDocument as PdfOutlineDocument;
    if (typeof pdfDocument.getOutline !== 'function') return [];
    const outline = await pdfDocument.getOutline.call(pdfDocument);
    const pageCount = pdfDocument.numPages;
    if (!Array.isArray(outline) || typeof pageCount !== 'number' ||
        !Number.isInteger(pageCount) || pageCount < 1) return [];

    const visit = async (items: unknown[], depth: number): Promise<PdfOutlineNode[]> => {
        const nodes: PdfOutlineNode[] = [];
        for (const value of items) {
            if (!value || typeof value !== 'object') continue;
            const item = value as PdfOutlineItem;
            const title = typeof item.title === 'string' ? item.title.trim() : '';
            const target = title && item.dest !== undefined
                ? await pageForDestination(pdfDocument, item.dest, pageCount)
                : null;
            const nested = Array.isArray(item.items) ? await visit(item.items, depth + 1) : [];
            if (!title && !nested.length) continue;
            if (!title) {
                nodes.push(...nested.map((child) => ({ ...child, depth })));
                continue;
            }
            nodes.push({
                label: title,
                depth,
                items: nested,
                target: target ?? undefined,
                source: 'embedded',
            });
        }
        return nodes;
    };
    const nodes = await visit(outline, 0);
    setOutlineDepths(nodes);
    return nodes;
}

/** Read navigable outline entries from a resolved native PDF.js viewer. */
export async function readPdfOutlineLinks(view: ResolvedPdfView): Promise<PdfOutlineLink[]> {
    const nodes = await readPdfOutlineTree(view);
    const links: PdfOutlineLink[] = [];
    const visit = (items: readonly PdfOutlineNode[]): void => {
        for (const node of items) {
            if (node.target) links.push({ title: node.label, depth: node.depth, ...node.target });
            visit(node.items);
        }
    };
    visit(nodes);
    return links;
}
