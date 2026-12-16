import { getNativePdfView, hasNativePdfViewer } from '../internals';

export interface PdfEventBus {
    on?: (name: string, handler: (event: unknown) => void) => void;
    off?: (name: string, handler: (event: unknown) => void) => void;
    dispatch?: (name: string, event: Record<string, unknown>) => void;
}

export interface ResolvedPdfView {
    pdfViewer: Record<string, unknown> & { currentScale?: number; eventBus?: PdfEventBus };
    pdfDocument: Record<string, unknown>;
    eventBus?: PdfEventBus;
    containerEl: HTMLElement;
}

export function isPdfView(view: unknown): boolean {
    if (!view || typeof view !== 'object') return false;
    try {
        const candidate = view as { getViewType?: () => string; file?: { extension?: string } };
        if (typeof candidate.getViewType === 'function') return candidate.getViewType() === 'pdf';
        if (candidate.file && typeof candidate.file.extension === 'string') {
            return candidate.file.extension.toLowerCase() === 'pdf';
        }
        return hasNativePdfViewer(view);
    } catch {
        return false;
    }
}

export function resolveNativePdfView(view: unknown): ResolvedPdfView | null {
    const native = getNativePdfView(view);
    return native ? { ...native, eventBus: native.eventBus as PdfEventBus | undefined } : null;
}
