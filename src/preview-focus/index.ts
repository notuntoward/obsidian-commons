/**
 * Shared focus rendering for link-preview targets (PDF and HTML). One module
 * owns how a target is measured, outlined and spotlit so the two preview
 * kinds cannot drift apart. Consumers only provide the target's line boxes
 * and the page that contains their other highlights.
 */
import { setIcon } from 'obsidian';
import { centerScrollRect, type ClientRectLike } from '../geometry';
import { createOutlineOverlay, type OutlineOverlay } from '../search';
import { joinedOutlinePath, mergeLineBoxes } from '../search/match-geometry';
import { outlineSchemeFor, PREVIEW_OUTLINE_HALO, PREVIEW_OUTLINE_INK, type PreviewOutlineScheme } from './backdrop';

export interface PreviewLine {
    left: number;
    top: number;
    right: number;
    bottom: number;
    /** Distance from the glyph line to the line box, absorbed by the outline. */
    lineTop: number;
    lineBottom: number;
}

export interface PreviewTarget {
    /** Visual line fragments in reading order. */
    lines: readonly PreviewLine[];
    /** Rendered text size in CSS pixels, or null when the target has no readable text. */
    fontPx: number | null;
}

export interface PreviewFitOptions {
    /** Readable text size from `minReadablePreviewPx`. */
    minReadablePx: number;
    /** Visible width of the preview viewport. */
    viewportWidth: number;
    viewportHeight?: number;
    widthRatio?: number;
    minimumFactor?: number;
    fitWholeWidth?: boolean;
    /** Largest factor the text may be enlarged by (ignored for shrinking). */
    maxGrow?: number;
}

export const PREVIEW_FIT_WIDTH_RATIO = 0.9;
export const PREVIEW_MAX_GROW = 3;
export const PREVIEW_MIN_SCALE = 0.1;
export const PREVIEW_MAX_SCALE = 10;
export const PREVIEW_CONTEXT_HIGHLIGHT_STRENGTH = 0.22;

/**
 * Scale factor that makes a target readable within the preview width. Shrinks
 * only when the target is too narrow to divide into lines; never grows more
 * than `maxGrow`, and never beyond the width cap.
 */
export function computePreviewScale(target: PreviewTarget, options: PreviewFitOptions): number {
    const widths = target.lines.map((line) => line.right - line.left).filter((width) => width > 1);
    const widest = options.fitWholeWidth && target.lines.length
        ? Math.max(...target.lines.map((line) => line.right)) - Math.min(...target.lines.map((line) => line.left))
        : widths.length ? Math.max(...widths) : 0;
    const widthCap = widest > 0 && options.viewportWidth > 0
        ? (options.viewportWidth * (options.widthRatio ?? PREVIEW_FIT_WIDTH_RATIO)) / widest
        : Number.POSITIVE_INFINITY;
    const maxGrow = options.maxGrow ?? PREVIEW_MAX_GROW;
    const font = target.fontPx;
    const readable = font && font > 0 ? options.minReadablePx / font : maxGrow;
    const height = target.lines.length
        ? Math.max(...target.lines.map((line) => line.bottom)) - Math.min(...target.lines.map((line) => line.top))
        : 0;
    const heightCap = height > 0 && options.viewportHeight && options.viewportHeight > 0
        ? options.viewportHeight * PREVIEW_FIT_WIDTH_RATIO / height : Number.POSITIVE_INFINITY;
    const desired = Math.min(Math.max(options.minimumFactor ?? 1, Math.min(readable, maxGrow)), widthCap, heightCap);
    return Number.isFinite(desired) ? desired : 1;
}

export interface PreviewPathHeaderOptions {
    /** Opens the previewed target; adds the shared open button to the header row. */
    open?: () => void | Promise<void>;
    /** Called when `open` throws or rejects. */
    onError?: (error: unknown) => void;
}

export function createPreviewPathHeader(
    content: HTMLElement,
    path: string,
    options: PreviewPathHeaderOptions = {},
): { header: HTMLDivElement; label: HTMLSpanElement; button: HTMLButtonElement | null } {
    const doc = content.ownerDocument;
    if (!doc.querySelector('style[data-commons-preview-path]')) {
        const style = doc.createElement('style');
        style.setAttribute('data-commons-preview-path', '');
        style.textContent = `.commons-preview-path {
            align-items: center; background: var(--background-primary);
            border-bottom: 1px solid var(--background-modifier-border);
            color: var(--text-muted); display: flex; font-size: var(--font-ui-small);
            gap: var(--size-4-2); justify-content: space-between; overflow-wrap: anywhere;
            padding: var(--size-4-2); position: sticky; top: 0; z-index: 1;
        }
        .commons-preview-path > span { min-width: 0; }
        .commons-preview-open { flex: none; }
        .commons-preview-path-host:has(> .commons-preview-path) {
            flex-direction: column; align-items: stretch;
        }
        .commons-preview-path-host > .commons-preview-path { flex: none; min-width: 0; }`;
        (doc.head ?? doc.documentElement).appendChild(style);
    }
    const header = doc.createElement('div');
    header.className = 'commons-preview-path';
    const label = doc.createElement('span');
    label.textContent = path;
    header.append(label);
    let button: HTMLButtonElement | null = null;
    if (options.open) {
        const open = options.open;
        button = doc.createElement('button');
        button.className = 'clickable-icon commons-preview-open';
        button.setAttribute('aria-label', 'Open link');
        button.setAttribute('title', 'Open link');
        // Icon only: the header's text stays the path, so existing chrome
        // assertions and screen readers reading the row are unaffected.
        setIcon(button, 'maximize-2');
        button.addEventListener('click', (event) => {
            event.stopPropagation();
            try {
                const result = open();
                if (result) void Promise.resolve(result).catch((error: unknown) => options.onError?.(error));
            } catch (error) {
                options.onError?.(error);
            }
        });
        header.append(button);
    }
    content.classList.add('commons-preview-path-host');
    content.prepend(header);
    return { header, label, button };
}

export function markPreviewHighlights<T extends Element>(
    candidates: readonly T[], targetClass: string, isTarget: (candidate: T) => boolean,
): boolean {
    let targets = 0;
    for (const candidate of candidates) {
        const selected = isTarget(candidate);
        candidate.classList.toggle(targetClass, selected);
        if (selected) targets++;
    }
    return targets > 0 && targets < candidates.length;
}

export function previewLineOf(line: Partial<PreviewLine> & { left: number; top: number; right: number; bottom: number }): PreviewLine {
    return {
        left: line.left,
        top: line.top,
        right: line.right,
        bottom: line.bottom,
        lineTop: line.lineTop ?? line.top,
        lineBottom: line.lineBottom ?? line.bottom,
    };
}

export function rectToPreviewLine(rect: ClientRectLike): PreviewLine {
    return previewLineOf({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
}

/** Breathing room between the target's ink and the outline stroke. */
export const PREVIEW_OUTLINE_PAD_X = 2.5;
export const PREVIEW_OUTLINE_PAD_Y = 1.5;

/** One rounded polygon around the whole target, joined line to line like a browser outline. */
export function previewOutlinePath(lines: readonly PreviewLine[]): string {
    if (!lines.length) return '';
    const padded = mergeLineBoxes(lines, undefined, Number.POSITIVE_INFINITY).map((line) => ({
        left: line.left - PREVIEW_OUTLINE_PAD_X,
        right: line.right + PREVIEW_OUTLINE_PAD_X,
        top: line.top - PREVIEW_OUTLINE_PAD_Y,
        bottom: line.bottom + PREVIEW_OUTLINE_PAD_Y,
    }));
    return joinedOutlinePath(padded);
}

/** Width of the widest target line, used by consumers to judge a fit. */
export function widestPreviewLine(lines: readonly PreviewLine[]): number {
    return lines.reduce((widest, line) => Math.max(widest, line.right - line.left), 0);
}


export interface PreviewFocusOptions {
    /** Draw the outline polygon around the target. */
    outline?: boolean;
    /** Precomputed origin-relative outline path, such as a drawing border. */
    outlinePath?: string;
    /**
     * Light or dark backdrop behind the target. Defaults to probing the
     * ancestors of `target`/`host` for an opaque background. Pass `'light'`
     * for PDF pages, which are always light canvases.
     */
    scheme?: PreviewOutlineScheme;
    /** CSS zoom currently applied by an ancestor, so the overlay cancels it. */
    coordinateScale?: number;
    /**
     * Element whose viewport position the drawing is anchored to (defaults to
     * the overlay host). A zoomed document root reports a document-sized rect,
     * so callers pass a viewport-sized element such as the body.
     */
    target?: HTMLElement;
    /** Client rect of `target` when it must be measured rather than read. */
    targetRect?: DOMRect;
    /** Extra client-space shift for hosts whose positioning places overlays low. */
    offsetY?: number;
}

export interface PreviewFocus {
    /** The drawing's SVG element, for diagnostics and placement checks. */
    readonly element: SVGSVGElement | null;
    /** Re-render the focus drawing from the latest line measurement. */
    paint(lines: readonly PreviewLine[], options?: PreviewFocusOptions): void;
    clear(): void;
    remove(): void;
}

/**
 * Focus drawing for one preview target. Consumers call `paint` again after
 * scrolling, zooming or re-rendering; the same SVG is reused so the target
 * never flickers between measurements.
 */
function cssZoomOf(element: HTMLElement): number {
    let zoom = 1;
    const win = element.ownerDocument.defaultView;
    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
        const raw = (win?.getComputedStyle(current).zoom || current.style.getPropertyValue('zoom') || '').trim();
        if (!raw) continue;
        const value = raw.endsWith('%') ? Number.parseFloat(raw) / 100 : Number.parseFloat(raw);
        if (Number.isFinite(value) && value > 0) zoom *= value;
    }
    return zoom;
}

export function createPreviewFocus(host: HTMLElement): PreviewFocus {
    let overlay: OutlineOverlay | null = null;
    const svg = (): OutlineOverlay => {
        if (overlay && (overlay.element.parentElement !== host || !overlay.element.isConnected)) {
            overlay.remove();
            overlay = null;
        }
        if (!overlay) {
            let stale = host.firstElementChild;
            while (stale) {
                const next = stale.nextElementSibling;
                if (stale.classList.contains('commons-target-outline-layer')) stale.remove();
                stale = next;
            }
            overlay = createOutlineOverlay(host, { radius: 4 });
        }
        return overlay;
    };
    return {
        get element() {
            return overlay?.element ?? null;
        },
        paint(lines, options = {}) {
            if (!lines.length) {
                overlay?.clear();
                return;
            }
            const factor = options.coordinateScale && options.coordinateScale > 0 ? options.coordinateScale : cssZoomOf(host);
            const shift = options.offsetY ?? 0;
            const origin = options.targetRect ?? (options.target ?? host).getBoundingClientRect();
            // The overlay path lives in coordinates relative to the overlay's
            // origin; converting the measured lines once keeps the drawn
            // outline glued to the text they were measured from.
            const local = lines.map((line) => ({
                ...line,
                left: line.left - origin.left,
                top: line.top - origin.top + shift,
                right: line.right - origin.left,
                bottom: line.bottom - origin.top + shift,
                lineTop: line.lineTop - origin.top + shift,
                lineBottom: line.lineBottom - origin.top + shift,
            }));
            const scheme = options.scheme ?? outlineSchemeFor(host.ownerDocument, options.target ?? host);
            const d = options.outline === false ? '' : options.outlinePath ?? previewOutlinePath(local);
            if (!d) {
                overlay?.clear();
                return;
            }
            const boxes = [{
                left: Math.min(...lines.map((line) => line.left)),
                top: Math.min(...lines.map((line) => line.top)) + shift,
                right: Math.max(...lines.map((line) => line.right)),
                bottom: Math.max(...lines.map((line) => line.bottom)) + shift,
            }];
            const view = svg();
            const svgElement = view.element as SVGSVGElement & { style: CSSStyleDeclaration };
            svgElement.style.setProperty('--commons-outline-ink', PREVIEW_OUTLINE_INK[scheme]);
            svgElement.style.setProperty('--commons-outline-halo', PREVIEW_OUTLINE_HALO[scheme]);
            view.paint(boxes, options.target ?? host, 4, factor, options.targetRect, d);
        },
        clear() {
            overlay?.clear();
        },
        remove() {
            overlay?.remove();
            overlay = null;
        },
    };
}

/** Class on every link-arrival flash, in PDF and HTML alike. */
export const LINK_FLASH_CLASS = 'commons-link-flash';
/** Arrival flash length; it holds for 70% and then fades. */
export const LINK_FLASH_DURATION = 2000;
const LINK_FLASH_STYLE_ATTRIBUTE = 'data-commons-link-flash';

function installLinkFlashStyles(doc: Document): void {
    if (doc.querySelector(`style[${LINK_FLASH_STYLE_ATTRIBUTE}]`)) return;
    const style = doc.createElement('style');
    style.setAttribute(LINK_FLASH_STYLE_ATTRIBUTE, '');
    style.textContent = `
.${LINK_FLASH_CLASS} .commons-target-outline {
  fill: rgba(255, 208, 0, 0.35);
  animation: none;
}
`;
    (doc.head ?? doc.documentElement).appendChild(style);
}

export interface LinkFlashOptions {
    /** Extra classes for the flash element, such as a consumer-specific marker. */
    classes?: readonly string[];
    /** Called once when the flash finishes or is cancelled; not called by the returned cleanup. */
    onFinish?: () => void;
}

/**
 * Turn a painted focus into the shared link-arrival flash: the outline is
 * filled yellow, holds and then fades, and the focus is removed afterwards.
 * Every annotation type in every format flashes through this one function.
 * Returns a cleanup that removes the flash immediately, or null when the
 * focus has nothing painted.
 */
export function flashPreviewFocus(focus: PreviewFocus, options: LinkFlashOptions = {}): (() => void) | null {
    const element = focus.element;
    if (!element || typeof element.animate !== 'function') {
        focus.remove();
        return null;
    }
    installLinkFlashStyles(element.ownerDocument);
    element.classList.add(LINK_FLASH_CLASS, ...(options.classes ?? []));
    const animation = element.animate(
        [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.7 }, { opacity: 0, offset: 1 }],
        { duration: LINK_FLASH_DURATION, fill: 'forwards' },
    );
    let removed = false;
    const cleanup = (): void => {
        if (removed) return;
        removed = true;
        animation.cancel();
        focus.remove();
    };
    const finish = (): void => {
        if (removed) return;
        cleanup();
        options.onFinish?.();
    };
    animation.onfinish = finish;
    animation.oncancel = finish;
    return cleanup;
}

/** Scroll a preview viewport so the target's first line is centered. */
export function centerPreviewTarget(scroller: Element, lines: readonly PreviewLine[]): void {
    const first = lines[0];
    if (!first) return;
    try {
        centerScrollRect(scroller, { left: first.left, top: first.top, right: first.right, bottom: first.bottom });
    } catch {
        // The preview may have been dismissed while scrolling.
    }
}
