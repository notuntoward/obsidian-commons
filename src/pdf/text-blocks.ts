/** A positioned run of text from PDF.js `getTextContent()`, in PDF page coordinates. */
export interface PdfTextRun {
    str: string;
    transform: number[];
    width: number;
    height: number;
}

/** A paragraph-like block or painted image a note can be attached to, in PDF page coordinates. */
export interface PdfTextBlock {
    /** Present only for image blocks, whose `text` is empty. */
    kind?: 'image';
    index: number;
    /** [left, bottom, right, top] */
    rect: [number, number, number, number];
    text: string;
    size: number;
}

interface Line {
    left: number;
    right: number;
    bottom: number;
    top: number;
    size: number;
    parts: string[];
}

const LINE_GAP = 2.5;
const PARAGRAPH_GAP = 0.8;
const SIZE_RATIO = 1.25;
const ANCHOR_TEXT_LENGTH = 48;
const POINT_SNAP = 24;
const MIN_IMAGE_SIZE = 12;

/** The PDF.js `OPS` codes image detection reads. */
export interface PdfImageOps {
    save: number;
    restore: number;
    transform: number;
    paintFormXObjectBegin: number;
    paintFormXObjectEnd: number;
    paintImageXObject: number;
    paintInlineImageXObject: number;
    paintImageMaskXObject: number;
}

/** PDF.js `OPS` values, unchanged across the PDF.js versions Obsidian ships. */
export const PDFJS_IMAGE_OPS: PdfImageOps = {
    save: 10, restore: 11, transform: 12, paintFormXObjectBegin: 74, paintFormXObjectEnd: 75,
    paintImageMaskXObject: 83, paintImageXObject: 85, paintInlineImageXObject: 86,
};

/** The subset of a PDF.js `getOperatorList()` result image detection reads. */
export interface PdfOperatorList {
    fnArray: ArrayLike<number>;
    argsArray: ArrayLike<unknown>;
}

type Matrix = [number, number, number, number, number, number];

function multiply(a: Matrix, b: Matrix): Matrix {
    return [
        a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
        a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
        a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
    ];
}

function matrixOf(value: unknown): Matrix | null {
    return Array.isArray(value) && value.length >= 6 && value.slice(0, 6).every((n) => typeof n === 'number' && Number.isFinite(n))
        ? value.slice(0, 6) as Matrix : null;
}

/** Finds painted images in a page's operator list: each covers the unit square under the current transform. */
export function findPdfImageBlocks(list: PdfOperatorList, ops: PdfImageOps = PDFJS_IMAGE_OPS): PdfTextBlock[] {
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const stack: Matrix[] = [];
    const rects: [number, number, number, number][] = [];
    const paints = new Set([ops.paintImageXObject, ops.paintInlineImageXObject, ops.paintImageMaskXObject]);
    for (let index = 0; index < list.fnArray.length; index++) {
        const fn = list.fnArray[index];
        const args = list.argsArray[index];
        if (fn === ops.save) stack.push(ctm);
        else if (fn === ops.restore || fn === ops.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
        else if (fn === ops.transform) {
            const matrix = matrixOf(args);
            if (matrix) ctm = multiply(ctm, matrix);
        } else if (fn === ops.paintFormXObjectBegin) {
            stack.push(ctm);
            const matrix = matrixOf(Array.isArray(args) ? args[0] : null);
            if (matrix) ctm = multiply(ctm, matrix);
        } else if (paints.has(fn)) {
            const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [
                ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5],
            ]);
            const xs = corners.map((corner) => corner[0]);
            const ys = corners.map((corner) => corner[1]);
            const rect: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
            if (rect[2] - rect[0] >= MIN_IMAGE_SIZE && rect[3] - rect[1] >= MIN_IMAGE_SIZE) rects.push(rect);
        }
    }
    return rects
        .sort((a, b) => b[3] - a[3] || a[0] - b[0])
        .map((rect, index) => ({ kind: 'image', index, rect, text: '', size: rect[3] - rect[1] }));
}

function normalized(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
}

/** Groups text runs into lines and lines into paragraph blocks, in reading order (top to bottom, left to right). */
export function findPdfTextBlocks(runs: readonly PdfTextRun[]): PdfTextBlock[] {
    const items = runs
        .filter((run) => normalized(run.str) && run.height > 0 && run.transform.length >= 6)
        .map((run) => {
            const x = run.transform[4];
            const y = run.transform[5];
            return { str: run.str, left: x, right: x + Math.max(0, run.width), bottom: y, top: y + run.height, size: run.height };
        })
        .filter((run) => [run.left, run.right, run.bottom, run.top].every(Number.isFinite))
        .sort((a, b) => b.bottom - a.bottom || a.left - b.left);
    const lines: Line[] = [];
    for (const run of items) {
        const line = lines.find((candidate) =>
            Math.abs(candidate.bottom - run.bottom) < 0.5 * Math.min(candidate.size, run.size) &&
            run.left >= candidate.left - run.size &&
            run.left - candidate.right <= LINE_GAP * run.size);
        if (!line) {
            lines.push({ ...run, parts: [run.str] });
            continue;
        }
        const spaced = run.left - line.right > 0.15 * run.size && !/\s$/.test(line.parts.at(-1) ?? '') && !/^\s/.test(run.str);
        line.parts.push(spaced ? ` ${run.str}` : run.str);
        line.left = Math.min(line.left, run.left);
        line.right = Math.max(line.right, run.right);
        line.bottom = Math.min(line.bottom, run.bottom);
        line.top = Math.max(line.top, run.top);
        line.size = Math.max(line.size, run.size);
    }
    lines.sort((a, b) => b.top - a.top || a.left - b.left);
    const blocks: { lines: Line[]; rect: [number, number, number, number]; size: number }[] = [];
    for (const line of lines) {
        let best: (typeof blocks)[number] | null = null;
        let bestGap = Infinity;
        for (const block of blocks) {
            const last = block.lines.at(-1)!;
            const gap = last.bottom - line.top;
            const overlaps = Math.min(last.right, line.right) > Math.max(last.left, line.left);
            const ratio = Math.max(block.size, line.size) / Math.min(block.size, line.size);
            if (overlaps && gap >= -0.5 * line.size && gap <= PARAGRAPH_GAP * line.size && ratio <= SIZE_RATIO && gap < bestGap) {
                best = block;
                bestGap = gap;
            }
        }
        if (!best) {
            blocks.push({ lines: [line], rect: [line.left, line.bottom, line.right, line.top], size: line.size });
            continue;
        }
        best.lines.push(line);
        best.rect = [
            Math.min(best.rect[0], line.left), Math.min(best.rect[1], line.bottom),
            Math.max(best.rect[2], line.right), Math.max(best.rect[3], line.top),
        ];
    }
    return blocks
        .sort((a, b) => b.rect[3] - a.rect[3] || a.rect[0] - b.rect[0])
        .map((block, index) => ({
            index,
            rect: block.rect,
            text: normalized(block.lines.map((line) => line.parts.join('')).join(' ')),
            size: block.size,
        }));
}

/** The anchor key stored with a note so it can find its block again after the page re-renders. */
export function pdfTextBlockAnchor(block: PdfTextBlock): string {
    if (block.kind === 'image') return `image:${block.rect.map((value) => Math.round(value)).join(',')}`;
    return `block:${block.text.slice(0, ANCHOR_TEXT_LENGTH)}`;
}

/** Finds a note's block by its stored anchor, falling back to the block nearest the note's saved point. */
export function findPdfTextBlock(
    blocks: readonly PdfTextBlock[], anchor: string | undefined, point?: [number, number],
): PdfTextBlock | null {
    if (anchor) {
        const exact = blocks.find((block) => pdfTextBlockAnchor(block) === anchor);
        if (exact) return exact;
    }
    if (!point) return null;
    let nearest: PdfTextBlock | null = null;
    let nearestDistance = POINT_SNAP;
    for (const block of blocks) {
        const [left, bottom, right, top] = block.rect;
        const distance = Math.hypot(
            Math.max(left - point[0], 0, point[0] - right),
            Math.max(bottom - point[1], 0, point[1] - top),
        );
        if (distance <= nearestDistance) {
            nearest = block;
            nearestDistance = distance;
        }
    }
    return nearest;
}
