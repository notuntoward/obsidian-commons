import { Notice, type App, type TFile, type WorkspaceLeaf } from 'obsidian';
import { minReadablePreviewPx, noteXHeightRatio, type PreviewControls } from '../keyboard-peek';
import { createPreviewPathHeader } from '../preview-focus';
import { setTimeoutIn } from '../windows';
import { openPreviewFile } from '../workspace';
import { createPdfPreviewController, parsePdfSubpath, preparePdfPreview, type PdfPreviewController } from './index';

export interface PdfPreviewEnhancer {
    enhance(root: HTMLElement): boolean;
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
    keyboard?: boolean;
    onReplaced?: () => void;
    onMissingAnnotation?: () => void;
}

interface PreviewOwner {
    keyboard: boolean;
    release(): void;
}

// The keyboard and mouse providers can live in different plugin bundles.
const PREVIEW_OWNER = Symbol.for('notuntoward.commons.pdfPreviewOwner.v1');

export function createPdfPreviewEnhancer(options: PdfPreviewEnhancerOptions): PdfPreviewEnhancer {
    if (options.unifiedChrome === false) {
        return { enhance: () => true, controls: () => ({ zoom: () => null, pan: () => false }), destroy: () => undefined };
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
            onMissingAnnotation: () => {
                destroy();
                options.onMissingAnnotation?.();
                new Notice('Could not find the linked PDF annotation.');
            },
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

    const destroy = (): void => {
        if (destroyed) return;
        destroyed = true;
        cancelRetry?.();
        cancelRetry = undefined;
        header?.remove();
        pendingRoot?.classList.remove('commons-pdf-preview-pending');
        controller?.destroy();
        controller = null;
        if (pendingRoot && Reflect.get(pendingRoot, PREVIEW_OWNER) === owner) {
            Reflect.deleteProperty(pendingRoot, PREVIEW_OWNER);
        }
    };
    const owner: PreviewOwner = {
        keyboard: options.keyboard === true,
        release() {
            destroy();
            options.onReplaced?.();
        },
    };
    return {
        enhance(root) {
            if (destroyed) return false;
            if (pendingRoot === root) return true;
            const existing = Reflect.get(root, PREVIEW_OWNER) as PreviewOwner | undefined;
            if (existing && (!owner.keyboard || existing.keyboard)) return false;
            existing?.release();
            if (!Reflect.set(root, PREVIEW_OWNER, owner)) throw new Error('Could not claim PDF preview');
            pendingRoot = root;
            if (parsed.annotation || parsed.selection || parsed.rect || parsed.page || parsed.offset || parsed.search) preparePdfPreview(root);
            ensure(root);
            return true;
        },
        controls(root) {
            if (pendingRoot !== root || destroyed) return {};
            ensure(root);
            return {
                zoom: (action) => {
                    if (!controller) ensure(root);
                    return controller?.zoom(action) ?? null;
                },
                pan: (direction) => controller?.pan(direction) ?? false,
            };
        },
        destroy,
    };
}

export function openPdfLink(
    app: App,
    file: TFile,
    subpath: string,
    win: Window,
    options: { newLeaf: boolean; preferredLeaf?: WorkspaceLeaf | null },
): Promise<void> {
    return openPreviewFile(app, file, {
        preferredWindow: win,
        newLeaf: options.newLeaf,
        sourceLeaf: options.preferredLeaf,
        subpath,
    }).then(() => undefined);
}
