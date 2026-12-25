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

interface TextRunBox {
    id: number;
    str: string;
    left: number;
    right: number;
    bottom: number;
    top: number;
    size: number;
}

interface LineCluster {
    runs: TextRunBox[];
    left: number;
    right: number;
    bottom: number;
    top: number;
    size: number;
    minSize: number;
    leftEdge: TextRunBox;
    rightEdge: TextRunBox;
}

const LINE_GAP = 0.9;
/** Wider gaps join only when nearby text covers that span, as in justified word spacing. */
const MAX_WORD_GAP = 3;
const WORD_GAP_CONTEXT = 2;
/** A small superscript run may leave a wider gap to the main text that follows it. */
const SUPERSCRIPT_GAP = 1.25;
/** A run smaller than this share of its line is treated as superscript-like. */
const SUPERSCRIPT_SIZE_RATIO = 0.9;
/** Runs on one visual line share at least this share of the smaller run's height, including superscripts. */
const VERTICAL_OVERLAP = 0.6;
const PARAGRAPH_GAP = 0.6;
const SIZE_RATIO = 1.25;
/** A first line indented beyond this share of its font starts a new paragraph. */
const INDENT_RATIO = 0.5;
/** A justified line ending this far short of the column margin ends its paragraph. */
const SHORT_LINE_RATIO = 0.75;
/** Nearby lines sharing a right edge this closely establish a justified column margin. */
const FLUSH_RIGHT_RATIO = 0.35;
const FLUSH_RIGHT_MIN = 3;
const FLUSH_RIGHT_SHARE = 0.75;
const FLUSH_CONTEXT = 5;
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
/** The PDF.js `OPS` codes figure detection reads: painted images plus vector path graphics. */
export interface PdfFigureOps extends PdfImageOps {
    constructPath: number;
    beginAnnotation: number;
    endAnnotation: number;
}

/** PDF.js `OPS` values for modern PDF.js path operators and annotation wrappers. */
export const PDFJS_FIGURE_OPS: PdfFigureOps = {
    ...PDFJS_IMAGE_OPS,
    constructPath: 91,
    beginAnnotation: 80,
    endAnnotation: 81,
};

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

function* collectPdfImageBlocks(list: PdfOperatorList, ops: PdfImageOps): Generator<void, PdfTextBlock[]> {
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const stack: Matrix[] = [];
    const rects: [number, number, number, number][] = [];
    const paints = new Set([ops.paintImageXObject, ops.paintInlineImageXObject, ops.paintImageMaskXObject]);
    for (let index = 0; index < list.fnArray.length; index++) {
        if (index > 0 && index % 4096 === 0) yield;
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
            if (rect.every(Number.isFinite) && rect[2] - rect[0] >= MIN_IMAGE_SIZE && rect[3] - rect[1] >= MIN_IMAGE_SIZE) rects.push(rect);
        }
    }
    return rects
        .sort((a, b) => b[3] - a[3] || a[0] - b[0])
        .map((rect, index) => ({ kind: 'image', index, rect, text: '', size: rect[3] - rect[1] }));
}

function finishFigureWork<T>(work: Generator<void, T>): T {
    let result = work.next();
    while (!result.done) result = work.next();
    return result.value;
}

/** Finds painted images in a page's operator list: each covers the unit square under the current transform. */
export function findPdfImageBlocks(list: PdfOperatorList, ops: PdfImageOps = PDFJS_IMAGE_OPS): PdfTextBlock[] {
    return finishFigureWork(collectPdfImageBlocks(list, ops));
}

/**
 * Finds figure-like regions: painted image XObjects plus clusters of vector path graphics (charts, diagrams,
 * rasterized panels). Paths inside annotations and full-page backgrounds are ignored; nearby paths merge.
 */
export function findPdfFigureBlocks(
    list: PdfOperatorList,
    pageWidth?: number,
    pageHeight?: number,
    ops: PdfFigureOps = PDFJS_FIGURE_OPS,
): PdfTextBlock[] {
    return finishFigureWork(collectPdfFigureBlocks(list, pageWidth, pageHeight, ops));
}

/** Detects the same figures while yielding to the owning window during large PDF pages. */
export async function findPdfFigureBlocksAsync(
    list: PdfOperatorList,
    win: Window,
    pageWidth?: number,
    pageHeight?: number,
    ops: PdfFigureOps = PDFJS_FIGURE_OPS,
): Promise<PdfTextBlock[]> {
    const work = collectPdfFigureBlocks(list, pageWidth, pageHeight, ops);
    let sliceStart = win.performance.now();
    for (;;) {
        const result = work.next();
        if (result.done) return result.value;
        if (win.performance.now() - sliceStart >= 8) {
            await new Promise<void>((resolve) => win.setTimeout(resolve, 0));
            sliceStart = win.performance.now();
        }
    }
}

function* collectPdfFigureBlocks(
    list: PdfOperatorList,
    pageWidth: number | undefined,
    pageHeight: number | undefined,
    ops: PdfFigureOps,
): Generator<void, PdfTextBlock[]> {
    const rects: [number, number, number, number][] = (yield* collectPdfImageBlocks(list, ops)).map((block) => block.rect);
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const stack: Matrix[] = [];
    let annotationDepth = 0;
    const paints = new Set([ops.paintImageXObject, ops.paintInlineImageXObject, ops.paintImageMaskXObject]);
    for (let index = 0; index < list.fnArray.length; index++) {
        if (index > 0 && index % 4096 === 0) yield;
        const fn = list.fnArray[index];
        const args = list.argsArray[index];
        if (fn === ops.beginAnnotation) { annotationDepth++; continue; }
        if (fn === ops.endAnnotation) { annotationDepth = Math.max(0, annotationDepth - 1); continue; }
        if (fn === ops.save || fn === ops.paintFormXObjectBegin) {
            stack.push(ctm);
            if (fn === ops.paintFormXObjectBegin) {
                const matrix = matrixOf(Array.isArray(args) ? args[0] : null);
                if (matrix) ctm = multiply(ctm, matrix);
            }
        } else if (fn === ops.restore || fn === ops.paintFormXObjectEnd) {
            ctm = stack.pop() ?? ctm;
        } else if (fn === ops.transform) {
            const matrix = matrixOf(args);
            if (matrix) ctm = multiply(ctm, matrix);
        } else if (fn === ops.constructPath && annotationDepth === 0) {
            const raw: unknown = Array.isArray(args) && args.length >= 3 ? args[2] : null;
            const length = raw && typeof (raw as { length?: unknown }).length === 'number'
                ? (raw as { length: number }).length : 0;
            if (length < 4) continue;
            const values = [0, 1, 2, 3].map((index) => Number((raw as ArrayLike<unknown>)[index]));
            if (!values.every(Number.isFinite)) continue;
            const corners = [[values[0], values[1]], [values[2], values[3]]].map(([x, y]) => [
                ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5],
            ]);
            const xs = corners.map((corner) => corner[0]);
            const ys = corners.map((corner) => corner[1]);
            const rect: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
            if (!rect.every(Number.isFinite)) continue;
            if (rect[2] - rect[0] <= 0.1 || rect[3] - rect[1] <= 0.1) continue;
            if (pageWidth && pageHeight && rect[2] - rect[0] >= pageWidth * 0.9 && rect[3] - rect[1] >= pageHeight * 0.9) continue;
            rects.push(rect);
        } else if (paints.has(fn) && annotationDepth === 0) {
            // Images are already collected by findPdfImageBlocks; only their presence matters for clustering.
        }
    }
    const parent = rects.map((_, index) => index);
    const find = (index: number): number => {
        let root = index;
        while (parent[root] !== root) root = parent[root];
        while (parent[index] !== root) { const next = parent[index]; parent[index] = root; index = next; }
        return root;
    };
    const union = (a: number, b: number): void => {
        const ra = find(a); const rb = find(b);
        if (ra !== rb) parent[rb] = ra;
    };
    const gap = 25;
    const cell = Math.max(16, gap * 2);
    type Bounds = [number, number, number, number];
    type BucketGroup = { members: number[]; bounds: Bounds };
    const near = (a: Bounds, b: Bounds): boolean =>
        a[0] <= b[2] + gap && a[2] >= b[0] - gap && a[1] <= b[3] + gap && a[3] >= b[1] - gap;
    const combine = (a: Bounds, b: Bounds): Bounds => [
        Math.min(a[0], b[0]), Math.min(a[1], b[1]),
        Math.max(a[2], b[2]), Math.max(a[3], b[3]),
    ];
    const grid = new Map<string, BucketGroup[]>();
    const oversized: number[] = [];
    let work = 0;
    for (let index = 0; index < rects.length; index++) {
        const rect = rects[index];
        const x0 = Math.floor((rect[0] - gap) / cell); const x1 = Math.floor((rect[2] + gap) / cell);
        const y0 = Math.floor((rect[1] - gap) / cell); const y1 = Math.floor((rect[3] + gap) / cell);
        for (const other of oversized) {
            if (++work >= 2048) { work = 0; yield; }
            if (near(rect, rects[other])) union(index, other);
        }
        if (![x0, x1, y0, y1].every(Number.isSafeInteger) || (x1 - x0 + 1) * (y1 - y0 + 1) > 10_000) {
            for (let other = 0; other < index; other++) {
                if (++work >= 2048) { work = 0; yield; }
                if (near(rect, rects[other])) union(index, other);
            }
            oversized.push(index);
            continue;
        }
        for (let x = x0; x <= x1; x++) {
            for (let y = y0; y <= y1; y++) {
                if (++work >= 2048) { work = 0; yield; }
                const key = `${x}:${y}`;
                const bucket = grid.get(key);
                if (!bucket) { grid.set(key, [{ members: [index], bounds: rect }]); continue; }
                for (const group of bucket) {
                    if (++work >= 2048) { work = 0; yield; }
                    if (find(index) === find(group.members[0]) || !near(rect, group.bounds)) continue;
                    for (let member = group.members.length - 1; member >= 0; member--) {
                        if (++work >= 2048) { work = 0; yield; }
                        const other = group.members[member];
                        if (near(rect, rects[other])) { union(index, other); break; }
                    }
                }
                const root = find(index);
                const remaining: BucketGroup[] = [];
                let joined: BucketGroup | undefined;
                for (const group of bucket) {
                    if (++work >= 2048) { work = 0; yield; }
                    if (find(group.members[0]) !== root) { remaining.push(group); continue; }
                    if (!joined) { joined = group; continue; }
                    let source = group;
                    if (joined.members.length < source.members.length) [joined, source] = [source, joined];
                    for (const member of source.members) {
                        if (++work >= 2048) { work = 0; yield; }
                        joined.members.push(member);
                    }
                    joined.bounds = combine(joined.bounds, source.bounds);
                }
                if (!joined) joined = { members: [], bounds: rect };
                joined.members.push(index);
                joined.bounds = combine(joined.bounds, rect);
                remaining.push(joined);
                grid.set(key, remaining);
            }
        }
    }
    const groups = new Map<number, { rect: [number, number, number, number]; count: number }>();
    for (let index = 0; index < rects.length; index++) {
        if (++work >= 2048) { work = 0; yield; }
        const rect = rects[index];
        const root = find(index);
        const group = groups.get(root);
        if (!group) groups.set(root, { rect: [...rect], count: 1 });
        else {
            group.rect = [
                Math.min(group.rect[0], rect[0]), Math.min(group.rect[1], rect[1]),
                Math.max(group.rect[2], rect[2]), Math.max(group.rect[3], rect[3]),
            ];
            group.count++;
        }
    }
    const figures = [...groups.values()]
        .filter((group) => group.rect[2] - group.rect[0] >= 30 && group.rect[3] - group.rect[1] >= 24)
        .map((group) => group.rect);
    return figures
        .sort((a, b) => b[3] - a[3] || a[0] - b[0])
        .map((rect, index) => ({ kind: 'image' as const, index, rect, text: '', size: rect[3] - rect[1] }));
}

function normalized(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
}

/** Groups text runs into lines and lines into paragraph blocks, in reading order (top to bottom, left to right). */
export function findPdfTextBlocks(runs: readonly PdfTextRun[]): PdfTextBlock[] {
    const items: TextRunBox[] = runs
        .filter((run) => normalized(run.str) && run.height > 0 && run.transform.length >= 6 &&
            run.transform[0] > 1e-6 && Math.abs(run.transform[1]) <= 0.1 * Math.abs(run.transform[0]))
        .map((run, id) => {
            const x = run.transform[4];
            const y = run.transform[5];
            return { id, str: run.str, left: x, right: x + Math.max(0, run.width), bottom: y, top: y + run.height, size: run.height };
        })
        .filter((run) => [run.left, run.right, run.bottom, run.top].every(Number.isFinite))
        .sort((a, b) => b.bottom - a.bottom || a.left - b.left);

    const makeCluster = (run: TextRunBox): LineCluster => ({
        runs: [run], left: run.left, right: run.right, bottom: run.bottom, top: run.top,
        size: run.size, minSize: run.size, leftEdge: run, rightEdge: run,
    });
    const absorb = (target: LineCluster, source: LineCluster): void => {
        target.runs.push(...source.runs);
        target.left = Math.min(target.left, source.left);
        target.right = Math.max(target.right, source.right);
        target.bottom = Math.min(target.bottom, source.bottom);
        target.top = Math.max(target.top, source.top);
        target.minSize = Math.min(target.minSize, source.minSize);
        target.size = Math.max(target.size, source.size);
        if (source.leftEdge.left < target.leftEdge.left) target.leftEdge = source.leftEdge;
        if (source.rightEdge.right > target.rightEdge.right) target.rightEdge = source.rightEdge;
    };
    const canJoin = (a: LineCluster, b: LineCluster): boolean => {
        const overlap = Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom);
        if (overlap < VERTICAL_OVERLAP * Math.min(a.minSize, b.minSize)) return false;
        const gap = Math.max(b.left - a.right, a.left - b.right, 0);
        if (gap === 0) return true;
        const left = a.left <= b.left ? a : b;
        const right = left === a ? b : a;
        const mainSize = Math.max(a.size, b.size);
        const superscriptEdge = left.rightEdge.size < SUPERSCRIPT_SIZE_RATIO * left.size ||
            right.leftEdge.size < SUPERSCRIPT_SIZE_RATIO * right.size;
        const allowed = (superscriptEdge ? SUPERSCRIPT_GAP : LINE_GAP) * mainSize;
        if (gap <= allowed) return true;
        if (superscriptEdge || gap > MAX_WORD_GAP * mainSize) return false;
        const lineTop = Math.max(a.top, b.top);
        const lineBottom = Math.min(a.bottom, b.bottom);
        const lineHeight = Math.min(a.minSize, b.minSize);
        const blocked = items.some((run) => {
            const overlap = Math.min(run.top, lineTop) - Math.max(run.bottom, lineBottom);
            if (overlap < VERTICAL_OVERLAP * Math.min(run.size, lineHeight)) return false;
            const center = (run.left + run.right) / 2;
            return center > left.right + 0.05 * mainSize && center < right.left - 0.05 * mainSize;
        });
        if (blocked) return false;
        const verticalMargin = WORD_GAP_CONTEXT * mainSize;
        const coverTolerance = 0.1 * mainSize;
        return items.some((run) =>
            run.bottom < lineTop + verticalMargin && run.top > lineBottom - verticalMargin &&
            run.left <= left.right + coverTolerance && run.right >= right.left - coverTolerance);
    };

    const clusters: LineCluster[] = [];
    for (const run of items) {
        const cluster = makeCluster(run);
        const match = clusters.find((candidate) => canJoin(candidate, cluster));
        if (match) absorb(match, cluster);
        else clusters.push(cluster);
    }
    // Superscript rows are processed before the main fragments they sit between, so merge any
    // remaining compatible clusters, including a superscript cluster enclosed by its line.
    let merged = true;
    while (merged) {
        merged = false;
        for (let first = 0; first < clusters.length && !merged; first++) {
            for (let second = first + 1; second < clusters.length; second++) {
                if (!canJoin(clusters[first], clusters[second])) continue;
                absorb(clusters[first], clusters[second]);
                clusters.splice(second, 1);
                merged = true;
                break;
            }
        }
    }

    const lines: Line[] = clusters.map((cluster) => {
        const ordered = [...cluster.runs].sort((a, b) => a.left - b.left || b.bottom - a.bottom);
        const parts: string[] = [];
        let cursor = -Infinity;
        let previousSize = 0;
        for (const run of ordered) {
            let spaced = false;
            if (parts.length) {
                const gap = run.left - cursor;
                const closing = /^[.,;:!?)\]}]/.test(run.str);
                const whitespace = /\s$/.test(parts[parts.length - 1] ?? '') || /^\s/.test(run.str);
                if (!closing && !whitespace) {
                    if (gap > 0.15 * run.size) spaced = true;
                    else if (run.size < SUPERSCRIPT_SIZE_RATIO * previousSize && gap >= -0.05 * previousSize) spaced = true;
                }
            }
            parts.push(spaced ? ` ${run.str}` : run.str);
            cursor = Math.max(cursor, run.right);
            previousSize = run.size;
        }
        return { left: cluster.left, right: cluster.right, bottom: cluster.bottom, top: cluster.top, size: cluster.size, parts };
    });
    lines.sort((a, b) => b.top - a.top || a.left - b.left);
    const flushRight = new Set<Line>();
    for (const line of lines) {
        const tolerance = FLUSH_RIGHT_RATIO * line.size;
        const lineCenter = (line.bottom + line.top) / 2;
        let matching = 1;
        let neighbors = 0;
        for (const other of lines) {
            if (other === line) continue;
            if (Math.abs((other.bottom + other.top) / 2 - lineCenter) > FLUSH_CONTEXT * line.size) continue;
            if (Math.min(other.right, line.right) <= Math.max(other.left, line.left)) continue;
            neighbors++;
            if (Math.abs(other.right - line.right) <= tolerance) matching++;
        }
        if (neighbors > 0 && matching >= FLUSH_RIGHT_MIN &&
            matching / (neighbors + 1) >= FLUSH_RIGHT_SHARE) flushRight.add(line);
    }

    const blocks: { lines: Line[]; rect: [number, number, number, number]; size: number }[] = [];
    for (const line of lines) {
        let best: (typeof blocks)[number] | null = null;
        let bestGap = Infinity;
        for (const block of blocks) {
            const last = block.lines[block.lines.length - 1];
            const gap = last.bottom - line.top;
            const overlaps = Math.min(last.right, line.right) > Math.max(last.left, line.left);
            const ratio = Math.max(block.size, line.size) / Math.min(block.size, line.size);
            if (!(overlaps && gap >= -0.5 * line.size && gap <= PARAGRAPH_GAP * line.size &&
                ratio <= SIZE_RATIO && gap < bestGap)) continue;
            if (line.left - block.rect[0] > INDENT_RATIO * line.size) continue;
            const shortTolerance = SHORT_LINE_RATIO * line.size;
            if (flushRight.has(line) && last.right < line.right - shortTolerance) continue;
            if (block.lines.some((candidate) => flushRight.has(candidate)) &&
                last.right < block.rect[2] - shortTolerance) continue;
            best = block;
            bestGap = gap;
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
