import type { App, Plugin } from 'obsidian';
import { interceptNativeFollowLink } from '../internals';
import { forEachWindow } from '../windows';

const LINK_ACTIVATION_EVENT = 'commons:link-activation';
const EXTERNAL_LINK_IMAGE_EXTENSIONS = new Set(['bmp', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif']);
export type LinkActivationHandler = (target: Element, checking: boolean) => boolean;

interface ExternalFileLike {
    path: string;
    getRealPath?: () => string;
}

function encodeUriPathSegment(segment: string): string {
    return encodeURIComponent(segment).replace(/[!'()*]/g, (char) =>
        `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeFileUriPath(path: string): string {
    return path
        .split('/')
        .map((segment, index) =>
            index === 0 && /^[A-Za-z]:$/.test(segment) ? segment : encodeUriPathSegment(segment))
        .join('/');
}

function encodeSubpath(subpath: string): string {
    if (subpath.startsWith('#')) {
        return `#${encodeUriPathSegment(subpath.slice(1)).replace(/%5E/gi, '^')}`;
    }
    return encodeUriPathSegment(subpath);
}

function escapeMarkdownLinkText(text: string): string {
    return text.replace(/\\/g, '\\\\').replace(/([[\]])/g, '\\$1');
}

/** Return the OS path exposed by Obsidian's public external-file abstraction. */
export function getExternalFilePath(file: unknown): string | null {
    if (!file || typeof file !== 'object' || !('path' in file)) return null;
    const candidate = file as ExternalFileLike;
    if (typeof candidate.getRealPath === 'function') {
        const path = candidate.getRealPath();
        return typeof path === 'string' && path.length > 0 ? path : null;
    }
    return candidate.path.startsWith('file:') ? candidate.path.slice(5) : null;
}

/** Build an absolute Markdown file link, including supported folders and subpaths. */
export function generateExternalMarkdownLink(
    targetPath: string,
    isFolder = false,
    subpath = '',
    alias?: string,
): string {
    const normalized = targetPath.replace(/\\/g, '/');
    const trimmed = normalized !== '/' && !/^[A-Za-z]:\/$/.test(normalized)
        ? normalized.replace(/\/+$/, '')
        : normalized;

    let filename: string;
    if (/^[A-Za-z]:\/$/.test(trimmed)) filename = trimmed.slice(0, 2);
    else if (trimmed === '/') filename = '/';
    else filename = trimmed.slice(trimmed.lastIndexOf('/') + 1);

    let title = filename;
    let extension = '';
    if (!isFolder && trimmed !== '/' && !/^[A-Za-z]:\/$/.test(trimmed)) {
        const dotIndex = filename.lastIndexOf('.');
        if (dotIndex > 0 && dotIndex < filename.length - 1) {
            extension = filename.slice(dotIndex + 1).toLowerCase();
            if (extension === 'md') title = filename.slice(0, dotIndex);
        }
    }
    title = escapeMarkdownLinkText(alias ?? title);

    const encodedPath = encodeFileUriPath(trimmed);
    const uri = encodedPath.startsWith('//')
        ? `file:${encodedPath}`
        : encodedPath.startsWith('/')
            ? `file://${encodedPath}`
            : `file:///${encodedPath}`;
    const link = `[${title}](${uri}${encodeSubpath(subpath)})`;
    return !isFolder && !alias && EXTERNAL_LINK_IMAGE_EXTENSIONS.has(extension) ? `!${link}` : link;
}

/** Offer keyboard link following to a consumer; true means it claimed the activation. */
export function dispatchLinkActivation(target: Element | null, checking = false): boolean {
    if (!target) return false;
    const CustomEventConstructor = target.ownerDocument.defaultView?.CustomEvent ?? CustomEvent;
    const event = new CustomEventConstructor(LINK_ACTIVATION_EVENT, {
        bubbles: true,
        cancelable: true,
        detail: { checking },
    });
    return !target.dispatchEvent(event);
}

/** Checks must not open anything. The DOM protocol works across separately bundled copies. */
export function onLinkActivation(element: Document | HTMLElement, handler: LinkActivationHandler): () => void {
    const listener = (event: Event): void => {
        const target = event.target as Element | null;
        const detail: unknown = (event as CustomEvent).detail;
        if (!target || typeof target.closest !== 'function'
            || !detail || typeof detail !== 'object' || !('checking' in detail)
            || typeof detail.checking !== 'boolean') return;
        if (handler(target, detail.checking)) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    };
    element.addEventListener(LINK_ACTIVATION_EVENT, listener);
    return () => element.removeEventListener(LINK_ACTIVATION_EVENT, listener);
}

/** Receiver lifecycle includes existing/future pop-outs and plugin unload. */
export function registerLinkActivation(plugin: Plugin, handler: LinkActivationHandler): void {
    forEachWindow(plugin, (win) => onLinkActivation(win.document, handler));
}

/** Intercept the native command, not a hardcoded key: existing hotkeys/rebinding remain native. */
export function registerNativeLinkActivation(
    app: App,
    focusedElement: () => Element | null = () => activeDocument.activeElement,
): (() => void) | null {
    return interceptNativeFollowLink(app, (checking, nativeAvailable) => {
        const target = focusedElement();
        // Editor tokens are checked by Obsidian, keeping URLs in code/plain text out.
        // Reading-view anchor activation uses the native command's open-link fallback.
        if (nativeAvailable !== true && !target?.closest('a[href]')) return false;
        return dispatchLinkActivation(target, checking);
    });
}

export * from './annotation';
export * from './backlinks';
export * from './url';
export * from './syntax';
export * from './linked-marks';
export * from './interaction';
export * from './embed-size';
export * from './embed-resize';
