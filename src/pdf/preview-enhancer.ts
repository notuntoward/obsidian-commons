import type { App, TFile, WorkspaceLeaf } from 'obsidian';
import { minReadablePreviewPx, noteXHeightRatio, type PreviewControls } from '../keyboard-peek';
import { createPreviewPathHeader } from '../preview-focus';
import { setTimeoutIn } from '../windows';
import { openFileInLeaf } from '../workspace';
import { createPdfPreviewController, parsePdfSubpath, preparePdfPreview, type PdfPreviewController } from './index';

export interface PdfPreviewEnhancer {
    enhance(root: HTMLElement): void;
    controls(root: HTMLElement): PreviewControls;
    destroy(): void;
}

export interface PdfPreviewEnhancerOptions {
    path: string;
    subpath: string;
    sourceEl: HTMLElement;
    win: Window;
    autoReadable: () => boolean;
    open?: () => void | Promise<void>;
    onOpenError?: (error: unknown) => void;
    unifiedChrome?: boolean;
}

export function createPdfPreviewEnhancer(options: PdfPreviewEnhancerOptions): PdfPreviewEnhancer {
    if (options.unifiedChrome === false) {
        return { enhance: () => undefined, controls: () => ({ zoom: () => null, pan: () => false }), destroy: () => undefined };
    }
    let controller: PdfPreviewController | null = null;
    let header: HTMLElement | undefined;
    let destroyed = false;
    let pendingRoot: HTMLElement | undefined;
    let cancelRetry: (() => void) | undefined;
    const parsed = parsePdfSubpath(options.subpath);
    const headerOptions = {
        ...(options.open ? { open: options.open } : {}),
        ...(options.onOpenError ? { onError: options.onOpenError } : {}),
    };

    const ensure = (root: HTMLElement, attempt = 0): void => {
        if (destroyed || controller || !root.isConnected) return;
        controller = createPdfPreviewController(root, options.subpath, {
            autoReadable: options.autoReadable(),
            minReadablePx: minReadablePreviewPx(root.ownerDocument, options.sourceEl),
            noteXHeightRatio: noteXHeightRatio(root.ownerDocument, options.sourceEl),
        });
        if (controller) {
            cancelRetry?.();
            cancelRetry = undefined;
            header = createPreviewPathHeader(root, options.path, headerOptions).header;
            void controller.start();
            return;
        }
        if (attempt < 150 && !cancelRetry) {
            cancelRetry = setTimeoutIn(options.win, () => {
                cancelRetry = undefined;
                ensure(root, attempt + 1);
            }, 16);
        } else if (attempt >= 150) {
            root.classList.remove('commons-pdf-preview-pending');
            if (options.unifiedChrome && !header) header = createPreviewPathHeader(root, options.path, headerOptions).header;
        }
    };

    return {
        enhance(root) {
            if (destroyed || pendingRoot === root) return;
            pendingRoot = root;
            if (parsed.annotation || parsed.selection || parsed.rect || parsed.page || parsed.offset || parsed.search) preparePdfPreview(root);
            ensure(root);
        },
        controls(root) {
            ensure(root);
            return {
                zoom: (action) => {
                    if (!controller) ensure(root);
                    return controller?.zoom(action) ?? null;
                },
                pan: (direction) => controller?.pan(direction) ?? false,
            };
        },
        destroy() {
            destroyed = true;
            cancelRetry?.();
            cancelRetry = undefined;
            header?.remove();
            pendingRoot?.classList.remove('commons-pdf-preview-pending');
            controller?.destroy();
            controller = null;
        },
    };
}

export function openPdfLink(
    app: App,
    file: TFile,
    subpath: string,
    win: Window,
    options: { newLeaf: boolean; preferredLeaf?: WorkspaceLeaf | null },
): Promise<void> {
    return openFileInLeaf(app, file, {
        preferredWindow: win,
        ...(options.newLeaf
            ? { reuseExisting: false }
            : {
                reuseExisting: false,
                ...(options.preferredLeaf ? { preferredLeaf: options.preferredLeaf } : {}),
            }),
        ...(subpath ? { eState: { subpath } } : {}),
    }).then(() => undefined);
}
