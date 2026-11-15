import { ownerWindow, setTimeoutIn } from '../windows';

/** Where the line flash is brightest: at the left edge, the right edge, or the given x position. */
export type LineFlashMode = 'left' | 'right' | 'centered';

/** The parts of a CodeMirror `EditorView` a line flash needs; typed structurally so commons needs no CodeMirror dependency. */
export interface LineFlashEditor {
    dom: HTMLElement;
    contentDOM: HTMLElement;
    scrollDOM: HTMLElement | null;
    defaultLineHeight: number;
}

/** Viewport coordinates of the position to flash, as returned by `EditorView.coordsAtPos`. */
export interface LineFlashCoords {
    top: number;
    bottom: number;
    left: number;
}

export interface LineFlashOptions {
    mode: LineFlashMode;
    /** Any CSS color, including `var(--interactive-accent)`. */
    color: string;
    /** Peak opacity, 0 to 1. */
    opacity: number;
    /** Width of the bright part, in characters. */
    sizeChars: number;
    durationMs: number;
}

/** Shared setting vocabulary so every plugin offers the same flash controls. */
export const LINE_FLASH_MODE_LABELS: Record<LineFlashMode, string> = {
    centered: 'Centered around cursor',
    left: 'Left to right',
    right: 'Right to left',
};
export const LINE_FLASH_DURATION = { min: 200, max: 1500, step: 50, default: 1000 } as const;
export const LINE_FLASH_SIZE = { min: 4, max: 30, step: 1, default: 15 } as const;

export function formatFlashDuration(ms: number): string {
    return `${(ms / 1000).toFixed(2)}s`;
}

export function formatFlashSize(chars: number): string {
    return `${chars}ch`;
}

/**
 * The flash element's class. It is shared on purpose: flashes from different
 * plugins in the same scroller replace each other instead of stacking.
 */
export const LINE_FLASH_CLASS = 'commons-flash-line';
const FADE_ANIMATION = 'commons-flash-line-fade';

function tint(color: string, opacity: number): string {
    const percent = Math.round(Math.max(0, Math.min(1, opacity)) * 1000) / 10;
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

/**
 * CSS gradient for a line flash. `percent` is the bright width for left/right,
 * or the cursor's x position for centered; `spreadPercent` is used only by centered.
 */
export function lineFlashBackground(mode: LineFlashMode, color: string, opacity: number, percent: number, spreadPercent = 0): string {
    if (mode === 'centered') {
        const leftEdge = Math.max(0, percent - spreadPercent);
        const rightEdge = Math.min(100, percent + spreadPercent);
        const fade = tint(color, opacity * 0.75);
        return `linear-gradient(to right, transparent 0%, transparent ${leftEdge}%, ${fade} ${(leftEdge + percent) / 2}%, ${tint(color, opacity)} ${percent}%, ${fade} ${(percent + rightEdge) / 2}%, transparent ${rightEdge}%, transparent 100%)`;
    }
    const direction = mode === 'left' ? 'to right' : 'to left';
    return `linear-gradient(${direction}, ${tint(color, opacity)} 0%, ${tint(color, opacity * 0.5)} ${percent * 0.5}%, transparent ${percent}%, transparent 100%)`;
}

function installFlashStyles(doc: Document): void {
    if (doc.querySelector('style[data-commons-flash]')) return;
    const style = doc.createElement('style');
    style.setAttribute('data-commons-flash', '');
    style.textContent = `
        @keyframes ${FADE_ANIMATION} {
            0% { opacity: 1; }
            70% { opacity: 0.6; }
            100% { opacity: 0; }
        }
        .${LINE_FLASH_CLASS} {
            pointer-events: none;
            contain: paint;
            will-change: opacity;
            animation-fill-mode: forwards;
        }
    `;
    doc.head.appendChild(style);
}

/**
 * Briefly highlight the editor line at `coords` with a fading gradient. The
 * overlay lives in the editor's own scroller (so it scrolls with the text) and
 * its own document (so it works in pop-out windows). Returns the overlay, or
 * null when the position is outside the visible scroller.
 */
export function flashEditorLine(editor: LineFlashEditor, coords: LineFlashCoords, options: LineFlashOptions): HTMLElement | null {
    const win = ownerWindow(editor.contentDOM);
    if (!win) return null;
    const scroller = editor.scrollDOM;
    const editorRect = editor.contentDOM.getBoundingClientRect();
    const scrollRect = scroller ? scroller.getBoundingClientRect() : editorRect;
    if (scroller && scrollRect.height > 0 && (coords.bottom < scrollRect.top - 2 || coords.top > scrollRect.bottom + 2)) return null;
    if (editorRect.width <= 0) return null;

    const defaultHeight = editor.defaultLineHeight || 20;
    let lineHeight = coords.bottom - coords.top || defaultHeight;
    if (lineHeight > defaultHeight * 2.5 || lineHeight <= 0) lineHeight = defaultHeight;
    const fontSize = parseFloat(win.getComputedStyle(editor.contentDOM).fontSize) || 16;
    const charWidth = fontSize * 0.6;
    const background = options.mode === 'centered'
        ? lineFlashBackground('centered', options.color, options.opacity,
            ((coords.left - editorRect.left) / editorRect.width) * 100,
            ((options.sizeChars / 2) * charWidth / editorRect.width) * 100)
        : lineFlashBackground(options.mode, options.color, options.opacity,
            Math.min(100, (options.sizeChars * charWidth / editorRect.width) * 100));

    const left = editorRect.left - scrollRect.left + (scroller?.scrollLeft ?? 0);
    const top = coords.top - scrollRect.top + (scroller?.scrollTop ?? 0);
    const parent = scroller ?? editor.dom.ownerDocument.body;
    const doc = parent.ownerDocument;
    installFlashStyles(doc);
    parent.querySelectorAll(`.${LINE_FLASH_CLASS}`).forEach((el) => el.remove());

    const el = doc.createElement('div');
    el.className = LINE_FLASH_CLASS;
    el.style.cssText = `position: ${scroller ? 'absolute' : 'fixed'}; left: ${left}px; top: ${top}px; ` +
        `width: ${editorRect.width}px; height: ${lineHeight}px; background: ${background}; ` +
        `pointer-events: none; z-index: 1; animation: ${FADE_ANIMATION} ${options.durationMs}ms ease-out forwards;`;
    parent.appendChild(el);

    let removed = false;
    const cleanup = (): void => {
        if (removed) return;
        removed = true;
        el.remove();
    };
    el.addEventListener('animationend', cleanup, { once: true });
    setTimeoutIn(win, cleanup, options.durationMs);
    return el;
}
