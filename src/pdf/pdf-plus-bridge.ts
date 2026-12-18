import type { App } from 'obsidian';
import { getCommunityPlugin } from '../internals';
import type { PdfEventBus, ResolvedPdfView } from './native';

interface PdfPlusLib {
    getPDFViewerChildAssociatedWithNode?: (node: Node) => unknown;
    getPDFViewer?: (target: unknown) => Record<string, unknown> | undefined;
    getPDFViewerChild?: (target: unknown) => Record<string, unknown> | undefined;
    getPDFDocument?: (target: unknown) => Record<string, unknown> | undefined;
}

function library(win: Window | null): PdfPlusLib | undefined {
    if (!win) return undefined;
    return (win as Window & { pdfPlus?: { lib?: PdfPlusLib } }).pdfPlus?.lib;
}

/** Whether the PDF++ plugin is loaded, so callers can defer overlapping PDF UI to it. */
export function isPdfPlusLoaded(app: App): boolean {
    return Boolean(getCommunityPlugin(app, 'pdf-plus'));
}

export function hasPdfPlusBridge(win: Window | null): boolean {
    try {
        return Boolean(library(win));
    } catch {
        return true;
    }
}

export function resolvePdfPlusPreview(win: Window | null, node: Node): Record<string, unknown> | null {
    try {
        const child = library(win)?.getPDFViewerChildAssociatedWithNode?.(node) as
            | { pdfViewer?: { pdfViewer?: Record<string, unknown> } }
            | null
            | undefined;
        return child?.pdfViewer?.pdfViewer ?? null;
    } catch {
        return null;
    }
}

export function resolvePdfPlusView(view: unknown, containerEl: HTMLElement): ResolvedPdfView | null {
    try {
        const lib = library(containerEl.ownerDocument.defaultView);
        const child = lib?.getPDFViewerChild?.(view);
        const pdfViewer = lib?.getPDFViewer?.(view) ?? (child?.pdfViewer as Record<string, unknown> | undefined);
        const pdfDocument = (child?.pdfDocument as Record<string, unknown> | undefined) ??
            (pdfViewer?.pdfDocument as Record<string, unknown> | undefined) ?? lib?.getPDFDocument?.(view);
        return pdfViewer && pdfDocument ? {
            pdfViewer,
            pdfDocument,
            eventBus: pdfViewer.eventBus as PdfEventBus | undefined,
            containerEl,
        } : null;
    } catch {
        return null;
    }
}
