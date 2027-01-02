import { roundedOutlinePath, type MatchBox } from '../search/match-geometry';

export type PdfBox = MatchBox;

/** Minimal annotation fields shared by PDF.js annotation data and PDF records. */
export interface PdfInkAnnotation {
    id: string;
    subtype: string;
    /** PDF user-space rectangle [x1, y1, x2, y2]. */
    rect: readonly [number, number, number, number];
    color?: ArrayLike<number> | null;
    opacity?: number;
    borderStyle?: { rawWidth?: number; width?: number };
    inkLists?: ArrayLike<ArrayLike<number>>;
}

export interface InkOutlineOptions {
    pad?: number;
    waste?: number;
    chunk?: number;
    radius?: number;
    snap?: number;
    /** Omit interior boundaries when drawing a solid selection. */
    fillHoles?: boolean;
}

function normalizedRect(rect: readonly number[]): [number, number, number, number] {
    const [x1, y1, x2, y2] = rect;
    return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
}

function rectGap(a: readonly number[], b: readonly number[]): number {
    return Math.hypot(
        Math.max(0, a[0] - b[2], b[0] - a[2]),
        Math.max(0, a[1] - b[3], b[1] - a[3]),
    );
}

function rawWidth(annotation: PdfInkAnnotation): number {
    return annotation.borderStyle?.rawWidth ?? annotation.borderStyle?.width ?? 1;
}

function penKey(annotation: PdfInkAnnotation): string {
    return `${Array.from(annotation.color ?? []).join(',')}|${rawWidth(annotation)}`;
}

export function isHighlighterInk(annotation: PdfInkAnnotation): boolean {
    return rawWidth(annotation) >= 8 && (annotation.opacity ?? 1) <= 0.5;
}

/**
 * Groups ink strokes that belong to one hand-drawn annotation. Zotero exports
 * each pen stroke as a separate Ink annotation; nearby strokes of the same pen
 * form one drawing at link-creation time.
 */
export function groupPdfInk<T extends PdfInkAnnotation>(annotations: readonly T[], maxGap = 10): T[][] {
    const ink = annotations.filter((annotation) => annotation.subtype === 'Ink');
    const remaining = new Set(ink);
    const groups: T[][] = [];
    for (const seed of ink) {
        if (!remaining.has(seed)) continue;
        remaining.delete(seed);
        const group = [seed];
        for (let index = 0; index < group.length; index++) {
            const current = group[index];
            for (const candidate of ink) {
                if (!remaining.has(candidate)) continue;
                if (penKey(candidate) !== penKey(current)) continue;
                if (rectGap(normalizedRect(candidate.rect), normalizedRect(current.rect)) > maxGap) continue;
                remaining.delete(candidate);
                group.push(candidate);
            }
        }
        group.sort((a, b) => ink.indexOf(a) - ink.indexOf(b));
        groups.push(group);
    }
    return groups.sort((a, b) => ink.indexOf(a[0]) - ink.indexOf(b[0]));
}

export function findPdfInkGroup<T extends PdfInkAnnotation>(
    annotations: readonly T[], seedId: string, maxGap = 10,
): T[] | null {
    for (const group of groupPdfInk(annotations, maxGap)) {
        if (group.some((annotation) => annotation.id === seedId)) return group;
    }
    return null;
}

/**
 * Returns contiguous in-rectangle point runs for every stroke. Some editors
 * leave stale InkList points outside Rect after an erase; those must never
 * contribute to geometry or hit testing.
 */
export function clipInkPolylines(annotation: PdfInkAnnotation): [number, number][][] {
    const [left, bottom, right, top] = normalizedRect(annotation.rect);
    const runs: [number, number][][] = [];
    const epsilon = 1e-6;
    const inkLists = annotation.inkLists;
    const listCount = inkLists?.length ?? 0;
    for (let listIndex = 0; listIndex < listCount; listIndex++) {
        const list = inkLists![listIndex];
        const values = Array.from(list);
        let run: [number, number][] = [];
        for (let index = 0; index + 1 < values.length; index += 2) {
            const x = Number(values[index]);
            const y = Number(values[index + 1]);
            if (!Number.isFinite(x) || !Number.isFinite(y) ||
                x < left - epsilon || x > right + epsilon || y < bottom - epsilon || y > top + epsilon) {
                if (run.length) runs.push(run);
                run = [];
                continue;
            }
            run.push([x, y]);
        }
        if (run.length) runs.push(run);
    }
    return runs;
}

export function boxWidth(box: PdfBox): number {
    return box.right - box.left;
}

export function boxHeight(box: PdfBox): number {
    return box.bottom - box.top;
}

export function padBox(box: PdfBox, pad: number): PdfBox {
    return { left: box.left - pad, top: box.top - pad, right: box.right + pad, bottom: box.bottom + pad };
}

export function unionBox(a: PdfBox, b: PdfBox): PdfBox {
    return {
        left: Math.min(a.left, b.left),
        top: Math.min(a.top, b.top),
        right: Math.max(a.right, b.right),
        bottom: Math.max(a.bottom, b.bottom),
    };
}

function boxArea(box: PdfBox): number {
    return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);
}

function boxIntersectionArea(a: PdfBox, b: PdfBox): number {
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
        Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

export interface StrokeBoxOptions {
    /** Maximum width and height of each stroke chunk in the coordinate units. */
    chunk?: number;
    /** Extra padding around each chunk. */
    pad?: number;
}

/**
 * Turns clipped stroke point runs into small boxes. Long diagonal strokes are
 * split into chunks so a rectilinear outline can follow them instead of
 * enclosing their whole bounding box.
 */
export function chunkedStrokeBoxes(
    strokes: readonly (readonly [number, number][])[],
    clip: PdfBox,
    options: StrokeBoxOptions = {},
): PdfBox[] {
    const { chunk = 10, pad = 0 } = options;
    const boxes: PdfBox[] = [];
    for (const stroke of strokes) {
        let current: PdfBox | null = null;
        for (let index = 0; index < stroke.length; index++) {
            const [x, y] = stroke[index];
            if (x < clip.left || x > clip.right || y < clip.top || y > clip.bottom) {
                current = null;
                continue;
            }
            if (!current) {
                current = { left: x, top: y, right: x, bottom: y };
                boxes.push(current);
                continue;
            }
            const nextLeft = Math.min(current.left, x);
            const nextTop = Math.min(current.top, y);
            const nextRight = Math.max(current.right, x);
            const nextBottom = Math.max(current.bottom, y);
            if (nextRight - nextLeft > chunk && nextBottom - nextTop > chunk && index > 0) {
                const previous = stroke[index - 1];
                current = {
                    left: Math.min(previous[0], x),
                    top: Math.min(previous[1], y),
                    right: Math.max(previous[0], x),
                    bottom: Math.max(previous[1], y),
                };
                boxes.push(current);
            } else {
                current.left = nextLeft;
                current.top = nextTop;
                current.right = nextRight;
                current.bottom = nextBottom;
            }
        }
    }
    return pad ? boxes.map((box) => padBox(box, pad)) : boxes;
}

/** Merges boxes only while the union wastes little area, approximating a stroke's footprint. */
export function mergeCoverBoxes(boxes: readonly PdfBox[], waste = 110): PdfBox[] {
    let result = boxes.map((box) => ({ ...box }));
    for (;;) {
        let best = Infinity;
        let first = -1;
        let second = -1;
        for (let i = 0; i < result.length; i++) {
            for (let j = 0; j < i; j++) {
                const union = unionBox(result[i], result[j]);
                const cost = boxArea(union) - boxArea(result[i]) - boxArea(result[j]) +
                    boxIntersectionArea(result[i], result[j]);
                if (cost < best) {
                    best = cost;
                    first = i;
                    second = j;
                }
            }
        }
        if (best > waste || first < 0 || second < 0) break;
        const union = unionBox(result[first], result[second]);
        result = result.filter((_, index) => index !== first && index !== second);
        result.push(union);
    }
    return result;
}

export interface InkCoverOptions extends StrokeBoxOptions {
    waste?: number;
}

/** Boxes covering an ink group's visible strokes, clipped to each annotation Rect. */
export function coverInkBoxes(annotations: readonly PdfInkAnnotation[], options: InkCoverOptions = {}): PdfBox[] {
    const { waste = 110, pad = 1.8, chunk = 10 } = options;
    const boxes: PdfBox[] = [];
    for (const annotation of annotations) {
        const [left, lower, right, upper] = normalizedRect(annotation.rect);
        const clip = { left, top: lower, right, bottom: upper };
        const strokeBoxes = chunkedStrokeBoxes(clipInkPolylines(annotation), clip, { chunk, pad });
        if (strokeBoxes.length) boxes.push(...strokeBoxes);
        else if (right > left && upper > lower) boxes.push(pad ? padBox(clip, pad) : clip);
    }
    return mergeCoverBoxes(boxes, waste);
}

/**
 * Moves horizontal box edges into the vertical gaps between printed text lines
 * so a drawing outline does not look like a strikethrough. Coordinates are
 * client CSS pixels, matching the measured line boxes.
 */
export function snapBoxesToTextGaps(
    padded: readonly PdfBox[],
    core: readonly PdfBox[],
    lineBoxes: readonly PdfBox[],
): PdfBox[] {
    const spans = lineBoxes.filter((rect) => rect.bottom - rect.top > 6 && rect.bottom - rect.top < 40);
    return padded.map((box, index) => {
        const base = core[index] ?? box;
        const next = { ...box };
        for (const side of ['top', 'bottom'] as const) {
            for (let pass = 0; pass < 2; pass++) {
                const y = next[side];
                const hit = spans.filter((rect) =>
                    Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 2 &&
                    y > rect.top + (rect.bottom - rect.top) * 0.12 &&
                    y < rect.bottom - (rect.bottom - rect.top) * 0.12);
                if (!hit.length) break;
                const top = Math.min(...hit.map((rect) => rect.top + (rect.bottom - rect.top) * 0.06));
                const bottom = Math.max(...hit.map((rect) => rect.bottom - (rect.bottom - rect.top) * 0.06));
                const candidates = [top, bottom]
                    .filter((value) => side === 'top' ? value <= base.top + 2.5 : value >= base.bottom - 2.5)
                    .sort((a, b) => Math.abs(a - y) - Math.abs(b - y));
                if (!candidates.length) break;
                next[side] = candidates[0];
            }
        }
        return next;
    });
}

function snapValues(values: readonly number[], tolerance: number): Map<number, number> {
    const sorted = [...new Set(values)].sort((a, b) => a - b);
    const result = new Map<number, number>();
    let reference = -Infinity;
    for (const value of sorted) {
        if (value - reference > tolerance) reference = value;
        result.set(value, reference);
    }
    return result;
}

function orderedRings(boxes: readonly PdfBox[], snap: number, fillHoles: boolean): { x: number; y: number }[][] {
    const snapX = snapValues(boxes.flatMap((box) => [box.left, box.right]), snap);
    const snapY = snapValues(boxes.flatMap((box) => [box.top, box.bottom]), snap);
    const normalized = boxes
        .map((box) => ({
            left: snapX.get(box.left)!, right: snapX.get(box.right)!,
            top: snapY.get(box.top)!, bottom: snapY.get(box.bottom)!,
        }))
        .filter((box) => box.right > box.left && box.bottom > box.top);
    if (!normalized.length) return [];
    const xs = [...new Set(normalized.flatMap((box) => [box.left, box.right]))].sort((a, b) => a - b);
    const ys = [...new Set(normalized.flatMap((box) => [box.top, box.bottom]))].sort((a, b) => a - b);
    const width = xs.length - 1;
    const height = ys.length - 1;
    const cells = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            cells[y * width + x] = Number(normalized.some((box) =>
                box.left <= xs[x] && box.right >= xs[x + 1] && box.top <= ys[y] && box.bottom >= ys[y + 1]));
        }
    }
    const exterior = 2;
    if (fillHoles) {
        // Only empty cells reachable from the perimeter stay clear.
        const pending: number[] = [];
        const visit = (x: number, y: number): void => {
            if (x < 0 || y < 0 || x >= width || y >= height) return;
            const index = y * width + x;
            if (cells[index] !== 0) return;
            cells[index] = exterior;
            pending.push(index);
        };
        for (let x = 0; x < width; x++) {
            visit(x, 0);
            visit(x, height - 1);
        }
        for (let y = 0; y < height; y++) {
            visit(0, y);
            visit(width - 1, y);
        }
        while (pending.length) {
            const index = pending.pop()!;
            const x = index % width;
            const y = Math.floor(index / width);
            visit(x - 1, y);
            visit(x + 1, y);
            visit(x, y - 1);
            visit(x, y + 1);
        }
    }
    const filled = (x: number, y: number): boolean =>
        x >= 0 && y >= 0 && x < width && y < height &&
        (fillHoles ? cells[y * width + x] !== exterior : cells[y * width + x] === 1);
    const edges = new Map<string, { x: number; y: number }[]>();
    const addEdge = (from: { x: number; y: number }, to: { x: number; y: number }): void => {
        const key = `${from.x},${from.y}`;
        const list = edges.get(key);
        if (list) list.push(to);
        else edges.set(key, [to]);
    };
    for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
            if (!filled(x, y)) continue;
            if (!filled(x, y - 1)) addEdge({ x, y }, { x: x + 1, y });
            if (!filled(x + 1, y)) addEdge({ x: x + 1, y }, { x: x + 1, y: y + 1 });
            if (!filled(x, y + 1)) addEdge({ x: x + 1, y: y + 1 }, { x, y: y + 1 });
            if (!filled(x - 1, y)) addEdge({ x, y: y + 1 }, { x, y });
        }
    }
    const rings: { x: number; y: number }[][] = [];
    for (;;) {
        const start = [...edges.entries()].find(([, targets]) => targets.length > 0);
        if (!start) break;
        const [startX, startY] = start[0].split(',').map(Number);
        let cursor = { x: startX, y: startY };
        const gridPoints: { x: number; y: number }[] = [];
        do {
            gridPoints.push(cursor);
            const targets = edges.get(`${cursor.x},${cursor.y}`);
            const next = targets?.pop();
            if (!next) break;
            cursor = next;
        } while (cursor.x !== startX || cursor.y !== startY);
        const points = gridPoints
            .map((point) => ({ x: xs[point.x], y: ys[point.y] }))
            .filter((point, index, array) => {
                const previous = array[(index + array.length - 1) % array.length];
                const next = array[(index + 1) % array.length];
                return !((previous.x === point.x && point.x === next.x) ||
                    (previous.y === point.y && point.y === next.y));
            });
        if (points.length >= 3) rings.push(points);
    }
    return rings;
}

/**
 * Rounded rectilinear boundary of a union of boxes, in their coordinate space.
 * Interior contours use opposite winding unless a solid selection is requested.
 */
export function outlinePathFromBoxes(
    boxes: readonly PdfBox[],
    options: Pick<InkOutlineOptions, 'radius' | 'snap' | 'fillHoles'> = {},
): string {
    if (!boxes.length) return '';
    const { radius = 4, snap = 5, fillHoles = false } = options;
    return orderedRings(boxes, snap, fillHoles).map((ring) => roundedOutlinePath(ring, radius)).join(' ');
}

/** Full drawing outline path from PDF-space ink annotations. */
export function inkGroupOutlinePath(annotations: readonly PdfInkAnnotation[], options: InkOutlineOptions = {}): string {
    return outlinePathFromBoxes(coverInkBoxes(annotations, options), options);
}
