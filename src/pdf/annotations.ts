import {
    chunkedStrokeBoxes,
    mergeCoverBoxes,
    outlinePathFromBoxes,
    padBox,
    snapBoxesToTextGaps,
    unionBox,
    type PdfBox,
    type PdfInkAnnotation,
} from './ink-groups';

export type PdfAnnotationKind = 'highlight' | 'area' | 'drawing' | 'textbox' | 'annotation';

export type PdfTextAnnotationKind = 'highlight' | 'area' | 'drawing' | 'textbox' | 'annotation' | null;

const MARKUP_CLASSES = ['highlightAnnotation', 'underlineAnnotation', 'squigglyAnnotation', 'strikeoutAnnotation'] as const;
const SHAPE_CLASSES = ['lineAnnotation', 'polylineAnnotation', 'polygonAnnotation', 'circleAnnotation'] as const;
const RECT_CLASSES = ['stampAnnotation', 'caretAnnotation', 'fileAttachmentAnnotation'] as const;
const ANNOTATION_CLASSES = [
    ...MARKUP_CLASSES, 'squareAnnotation', 'inkAnnotation', 'freeTextAnnotation', ...SHAPE_CLASSES, ...RECT_CLASSES,
] as const;

export const PDF_ANNOTATION_SECTION_SELECTOR = ANNOTATION_CLASSES
    .map((name) => `section.${name}[data-annotation-id]`).join(', ');

/** PDF annotation subtypes that can be linked or inspected. */
export const PDF_ANNOTATION_SUBTYPES = [
    'Highlight', 'Underline', 'Squiggly', 'StrikeOut', 'Square', 'Circle', 'Line', 'PolyLine', 'Polygon',
    'Ink', 'FreeText', 'Stamp', 'Caret', 'FileAttachment', 'Text',
] as const;

export const PDF_DELETABLE_ANNOTATION_SUBTYPES = PDF_ANNOTATION_SUBTYPES;

export function isDeletablePdfAnnotationSubtype(subtype: string): boolean {
    return (PDF_DELETABLE_ANNOTATION_SUBTYPES as readonly string[]).includes(subtype);
}

export function pdfAnnotationKindForSection(section: Element | null | undefined): PdfTextAnnotationKind {
    if (!section?.classList) return null;
    if (section.classList.contains('highlightAnnotation')) return 'highlight';
    if (section.classList.contains('squareAnnotation')) return 'area';
    if (section.classList.contains('inkAnnotation')) return 'drawing';
    if (section.classList.contains('freeTextAnnotation')) return 'textbox';
    if (ANNOTATION_CLASSES.some((name) => section.classList.contains(name))) return 'annotation';
    return null;
}

export function isPdfMarkupSection(section: Element | null | undefined): boolean {
    return !!section?.classList && MARKUP_CLASSES.some((name) => section.classList.contains(name));
}

export function isPdfNativeAnnotationSection(section: Element | null | undefined): boolean {
    return pdfAnnotationKindForSection(section) !== null;
}

export function isNearPdfRegionEdge(rect: DOMRect, x: number, y: number, tolerance = 5): boolean {
    return rect.width > 0 && rect.height > 0 &&
        x >= rect.left - tolerance && x <= rect.right + tolerance &&
        y >= rect.top - tolerance && y <= rect.bottom + tolerance &&
        Math.min(Math.abs(x - rect.left), Math.abs(x - rect.right),
            Math.abs(y - rect.top), Math.abs(y - rect.bottom)) <= tolerance;
}

export function pointInPdfBox(box: Pick<PdfBox, 'left' | 'top' | 'right' | 'bottom'>, x: number, y: number, tolerance = 0): boolean {
    return x >= box.left - tolerance && x <= box.right + tolerance &&
        y >= box.top - tolerance && y <= box.bottom + tolerance;
}

function boxOfRect(rect: DOMRect): PdfBox {
    return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
}

export function inflateDomRect(rect: DOMRect, pad: number): DOMRect {
    const view = rect as unknown as { x?: number; y?: number; toJSON?: () => unknown };
    return {
        left: rect.left - pad, top: rect.top - pad, right: rect.right + pad, bottom: rect.bottom + pad,
        width: rect.width + pad * 2, height: rect.height + pad * 2,
        x: (view.x ?? rect.left) - pad, y: (view.y ?? rect.top) - pad,
        toJSON: () => ({}),
    };
}

export function pdfTextLineBoxes(page: Element): PdfBox[] {
    return Array.from(page.querySelectorAll<HTMLElement>('.textLayer span'))
        .filter((span) => span.childElementCount === 0 && (span.textContent?.trim().length ?? 0) > 0)
        .map((span) => boxOfRect(span.getBoundingClientRect()))
        .filter((box) => box.right > box.left && box.bottom - box.top > 6 && box.bottom - box.top < 40);
}

interface ClientPoint { x: number; y: number }

function transformPoint(ctm: { a: number; b: number; c: number; d: number; e: number; f: number }, x: number, y: number): ClientPoint {
    return { x: ctm.a * x + ctm.c * y + ctm.e, y: ctm.b * x + ctm.d * y + ctm.f };
}

function pointInPolygon(point: ClientPoint, polygon: readonly ClientPoint[]): boolean {
    if (polygon.length < 3) return false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i];
        const b = polygon[j];
        if (distanceToSegment(point, a, b) <= 0.5) return true;
        if ((a.y > point.y) !== (b.y > point.y) &&
            point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) return true;
    }
    return false;
}

function parsePointPairs(value: string | null): [number, number][] {
    if (!value) return [];
    const numbers = (value.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/gi) ?? []).map(Number);
    const points: [number, number][] = [];
    for (let index = 0; index + 1 < numbers.length; index += 2) {
        if (Number.isFinite(numbers[index]) && Number.isFinite(numbers[index + 1])) {
            points.push([numbers[index], numbers[index + 1]]);
        }
    }
    return points;
}

function screenCtm(element: Element): { a: number; b: number; c: number; d: number; e: number; f: number } | null {
    const svg = element as SVGElement & { getScreenCTM?: () => DOMMatrix | null };
    if (typeof svg.getScreenCTM !== 'function') return null;
    try {
        const ctm = svg.getScreenCTM();
        if (!ctm) return null;
        const { a, b, c, d, e, f } = ctm;
        if (![a, b, c, d, e, f].every(Number.isFinite)) return null;
        return { a, b, c, d, e, f };
    } catch {
        return null;
    }
}

function viewportPolygon(polyline: Element, fallback: DOMRect): ClientPoint[] {
    const svg = (polyline as SVGElement).ownerSVGElement;
    if (svg) {
        const ctm = screenCtm(svg);
        const width = Number(svg.getAttribute('width') ?? svg.viewBox?.baseVal?.width);
        const height = Number(svg.getAttribute('height') ?? svg.viewBox?.baseVal?.height);
        if (ctm && Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
            return [
                transformPoint(ctm, 0, 0), transformPoint(ctm, width, 0),
                transformPoint(ctm, width, height), transformPoint(ctm, 0, height),
            ];
        }
    }
    const rect = fallback;
    return [
        { x: rect.left, y: rect.top }, { x: rect.right, y: rect.top },
        { x: rect.right, y: rect.bottom }, { x: rect.left, y: rect.bottom },
    ];
}

export interface ClientStroke {
    points: ClientPoint[];
    scale: number;
}

/** Visible ink strokes in client CSS pixels, clipped to each annotation's rendered viewport. */
export function inkSectionClientStrokes(section: Element, bounds: DOMRect = section.getBoundingClientRect()): ClientStroke[] {
    const strokes: ClientStroke[] = [];
    for (const polyline of Array.from(section.querySelectorAll('polyline'))) {
        const ctm = screenCtm(polyline);
        if (!ctm) continue;
        const raw = parsePointPairs(polyline.getAttribute('points'));
        if (!raw.length) continue;
        const polygon = viewportPolygon(polyline, bounds);
        const scale = Math.hypot(ctm.a, ctm.b) || 1;
        let run: ClientPoint[] = [];
        for (const [x, y] of raw) {
            const point = transformPoint(ctm, x, y);
            if (!pointInPolygon(point, polygon)) {
                if (run.length) strokes.push({ points: run, scale });
                run = [];
                continue;
            }
            run.push(point);
        }
        if (run.length) strokes.push({ points: run, scale });
    }
    return strokes;
}

function distanceToSegment(point: ClientPoint, a: ClientPoint, b: ClientPoint): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    if (!length) return Math.hypot(point.x - a.x, point.y - a.y);
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
    return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

function distanceToStrokes(strokes: readonly ClientStroke[], x: number, y: number): number {
    const point = { x, y };
    let best = Infinity;
    for (const stroke of strokes) {
        if (stroke.points.length === 1) {
            best = Math.min(best, Math.hypot(x - stroke.points[0].x, y - stroke.points[0].y));
            continue;
        }
        for (let index = 1; index < stroke.points.length; index++) {
            best = Math.min(best, distanceToSegment(point, stroke.points[index - 1], stroke.points[index]));
        }
    }
    return best;
}

function strokeBounds(strokes: readonly ClientStroke[]): PdfBox | null {
    let box: PdfBox | null = null;
    for (const stroke of strokes) {
        for (const point of stroke.points) {
            const next = { left: point.x, top: point.y, right: point.x, bottom: point.y };
            box = box ? unionBox(box, next) : next;
        }
    }
    return box;
}

/** Hit-tests an Ink annotation: near a visible stroke, plus half its rendered thickness. */
export function inkSectionHit(section: Element, x: number, y: number): boolean {
    const bounds = section.getBoundingClientRect();
    const strokes = inkSectionClientStrokes(section, bounds);
    if (!strokes.length) return pointInPdfBox(boxOfRect(bounds), x, y, 4);
    const geometry = strokeBounds(strokes);
    const thicknessPad = geometry
        ? Math.max(0, Math.max(bounds.width - (geometry.right - geometry.left), bounds.height - (geometry.bottom - geometry.top)) / 2)
        : 0;
    const tolerance = 4 + Math.min(12, thicknessPad);
    if (distanceToStrokes(strokes, x, y) <= tolerance) return true;
    return false;
}

function clientSegmentsForShape(section: Element): ClientStroke[] {
    const strokes: ClientStroke[] = [];
    const bounds = section.getBoundingClientRect();
    const push = (points: ClientPoint[], scale = 1): void => {
        if (points.length) strokes.push({ points, scale });
    };
    for (const element of Array.from(section.querySelectorAll('line, polyline, polygon, rect, ellipse, circle'))) {
        const ctm = screenCtm(element);
        if (!ctm) continue;
        const scale = Math.hypot(ctm.a, ctm.b) || 1;
        const name = element.tagName.toLowerCase();
        if (name === 'line') {
            const x1 = Number(element.getAttribute('x1'));
            const y1 = Number(element.getAttribute('y1'));
            const x2 = Number(element.getAttribute('x2'));
            const y2 = Number(element.getAttribute('y2'));
            if ([x1, y1, x2, y2].every(Number.isFinite)) {
                push([transformPoint(ctm, x1, y1), transformPoint(ctm, x2, y2)], scale);
            }
        } else if (name === 'polyline' || name === 'polygon') {
            const points = parsePointPairs(element.getAttribute('points')).map(([x, y]) => transformPoint(ctm, x, y));
            if (name === 'polygon' && points.length > 2) points.push(points[0]);
            push(points, scale);
        } else if (name === 'rect') {
            const x = Number(element.getAttribute('x') ?? 0);
            const y = Number(element.getAttribute('y') ?? 0);
            const width = Number(element.getAttribute('width'));
            const height = Number(element.getAttribute('height'));
            if (Number.isFinite(width) && Number.isFinite(height)) {
                push([
                    transformPoint(ctm, x, y), transformPoint(ctm, x + width, y),
                    transformPoint(ctm, x + width, y + height), transformPoint(ctm, x, y + height),
                    transformPoint(ctm, x, y),
                ], scale);
            }
        } else {
            const cx = Number(element.getAttribute('cx'));
            const cy = Number(element.getAttribute('cy'));
            const rx = Number(element.getAttribute(name === 'circle' ? 'r' : 'rx'));
            const ry = Number(element.getAttribute(name === 'circle' ? 'r' : 'ry'));
            if ([cx, cy, rx, ry].every(Number.isFinite) && rx > 0 && ry > 0) {
                const points: ClientPoint[] = [];
                for (let step = 0; step <= 64; step++) {
                    const angle = (step / 64) * Math.PI * 2;
                    points.push(transformPoint(ctm, cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry));
                }
                push(points, scale);
            }
        }
    }
    if (!strokes.length && bounds.width > 0 && bounds.height > 0) {
        push([
            { x: bounds.left, y: bounds.top }, { x: bounds.right, y: bounds.top },
            { x: bounds.right, y: bounds.bottom }, { x: bounds.left, y: bounds.bottom },
            { x: bounds.left, y: bounds.top },
        ]);
    }
    return strokes;
}

function shapeEdgeHit(section: Element, x: number, y: number): boolean {
    const strokes = clientSegmentsForShape(section);
    if (!strokes.length) return isNearPdfRegionEdge(section.getBoundingClientRect(), x, y);
    return distanceToStrokes(strokes, x, y) <= 5;
}

export function annotationQuadsFromSection(section: HTMLElement, bounds: DOMRect): DOMRect[] {
    const win = section.ownerDocument.defaultView;
    if (!win) return [];
    return Array.from(section.querySelectorAll('.quadrilateralsContainer rect'))
        .flatMap((rect) => {
            if (rect.parentElement?.getAttribute('clipPathUnits') !== 'objectBoundingBox') return [];
            const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((key) => Number(rect.getAttribute(key)));
            if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return [];
            return [new win.DOMRect(bounds.left + x * bounds.width, bounds.top + y * bounds.height,
                width * bounds.width, height * bounds.height)];
        }).sort((a, b) => a.top - b.top || a.left - b.left);
}

/** Whether a point hits the visible part of a rendered annotation section. */
export function pdfAnnotationSectionHit(section: HTMLElement, x: number, y: number): boolean {
    const kind = pdfAnnotationKindForSection(section);
    if (!kind) return false;
    const rect = section.getBoundingClientRect();
    if (kind === 'highlight') {
        return annotationQuadsFromSection(section, rect).some((quad) => pointInPdfBox(boxOfRect(quad), x, y, 1)) ||
            Array.from(section.getClientRects()).some((part) => pointInPdfBox(boxOfRect(part), x, y, 1));
    }
    if (kind === 'area') return isNearPdfRegionEdge(rect, x, y);
    if (kind === 'drawing') return inkSectionHit(section, x, y);
    if (kind === 'textbox') return pointInPdfBox(boxOfRect(rect), x, y);
    if (section.matches('section.lineAnnotation, section.polylineAnnotation, section.polygonAnnotation, section.circleAnnotation')) {
        return shapeEdgeHit(section, x, y);
    }
    if (section.matches('section.underlineAnnotation, section.squigglyAnnotation, section.strikeoutAnnotation')) {
        return annotationQuadsFromSection(section, rect).some((quad) => pointInPdfBox(boxOfRect(quad), x, y, 1)) ||
            Array.from(section.getClientRects()).some((part) => pointInPdfBox(boxOfRect(part), x, y, 1));
    }
    return pointInPdfBox(boxOfRect(rect), x, y, 2);
}

/** Finds rendered annotation sections for explicit annotation/stroke IDs on a page. */
export function queryPdfAnnotationSections(
    root: ParentNode,
    page: number | undefined,
    ids: readonly string[],
): HTMLElement[] {
    if (!ids.length) return [];
    const rootPage = (root as Node).nodeType === 1 && (root as Element).matches('.page[data-page-number]')
        ? root as HTMLElement : null;
    const pages = page === undefined
        ? [...(rootPage ? [rootPage] : []), ...Array.from(root.querySelectorAll<HTMLElement>('.page[data-page-number]'))]
        : [
            ...(rootPage && rootPage.dataset.pageNumber === String(page) ? [rootPage] : []),
            ...Array.from(root.querySelectorAll<HTMLElement>(`.page[data-page-number="${page}"]`)),
        ];
    const found: HTMLElement[] = [];
    for (const pageEl of pages) {
        for (const section of Array.from(pageEl.querySelectorAll<HTMLElement>(PDF_ANNOTATION_SECTION_SELECTOR))) {
            const id = section.dataset.annotationId;
            if (id && ids.includes(id) && !found.includes(section)) found.push(section);
        }
    }
    if (found.length) {
        return found.sort((a, b) => {
            const left = ids.indexOf(a.dataset.annotationId ?? '');
            const right = ids.indexOf(b.dataset.annotationId ?? '');
            return (left < 0 ? Number.MAX_SAFE_INTEGER : left) - (right < 0 ? Number.MAX_SAFE_INTEGER : right);
        });
    }
    if (page !== undefined) return [];
    // Keep the existing generic page-agnostic section lookup working for callers without page wrappers.
    for (const section of Array.from(root.querySelectorAll<HTMLElement>(PDF_ANNOTATION_SECTION_SELECTOR))) {
        const id = section.dataset.annotationId;
        if (id && ids.includes(id)) found.push(section);
    }
    return found;
}

export interface PdfInkOutlineResult {
    /** Path in coordinates relative to the supplied origin (or client coordinates without one). */
    path: string;
    /** Client-space outline boxes, after text-gap alignment. */
    boxes: PdfBox[];
    /** Client-space bounds containing the outline. */
    bounds: PdfBox;
}

export interface PdfInkOutlineOptions {
    origin?: { left: number; top: number };
    lineBoxes?: readonly PdfBox[];
    page?: Element;
    radius?: number;
    fillHoles?: boolean;
}

function subtractOrigin(box: PdfBox, origin: { left: number; top: number }): PdfBox {
    return { left: box.left - origin.left, top: box.top - origin.top, right: box.right - origin.left, bottom: box.bottom - origin.top };
}

/** Builds the rectilinear selection/preview border for an ink drawing from rendered sections. */
export function buildPdfInkOutline(sections: readonly HTMLElement[], options: PdfInkOutlineOptions = {}): PdfInkOutlineResult | null {
    if (!sections.length) return null;
    const origin = options.origin ?? { left: 0, top: 0 };
    const { radius, fillHoles } = options;
    const rects = sections.map((section) => section.getBoundingClientRect());
    let boxes: PdfBox[];
    if (sections.length === 1) {
        boxes = [boxOfRect(rects[0])];
    } else {
        const lineBoxes = options.lineBoxes ?? (options.page ? pdfTextLineBoxes(options.page) : []);
        const raw: PdfBox[] = [];
        let scale = 0;
        for (let index = 0; index < sections.length; index++) {
            const section = sections[index];
            const rect = rects[index];
            const strokes = inkSectionClientStrokes(section, rect);
            if (!strokes.length) {
                if (rect.width > 0 && rect.height > 0) raw.push(boxOfRect(rect));
                continue;
            }
            scale = scale || strokes[0].scale || 1;
            const chunk = 10 * scale;
            raw.push(...chunkedStrokeBoxes(strokes.map((stroke) => stroke.points.map((point) => [point.x, point.y] as [number, number])),
                boxOfRect(rect), { chunk, pad: 0 }));
        }
        const unitScale = scale || 1;
        const waste = 110 * unitScale * unitScale;
        const core = mergeCoverBoxes(raw, waste);
        const padded = core.map((box) => padBox(box, 1.8 * unitScale));
        boxes = lineBoxes.length ? snapBoxesToTextGaps(padded, core, lineBoxes) : padded;
    }
    if (!boxes.length) return null;
    const bounds = boxes.reduce((union, box) => unionBox(union, box));
    const local = boxes.map((box) => subtractOrigin(box, origin));
    const path = outlinePathFromBoxes(local, { radius, fillHoles }) || outlinePathFromBoxes(local, { radius, fillHoles, snap: 0 });
    return { path, boxes, bounds };
}

/** Builds the drawing border and bounds directly from a rendered page and annotation IDs. */
export function pdfInkOutlineForIds(
    root: ParentNode,
    page: number | undefined,
    ids: readonly string[],
): PdfInkOutlineResult | null {
    const sections = queryPdfAnnotationSections(root, page, ids);
    if (!sections.length) return null;
    const pageEl = sections[0].closest<HTMLElement>('.page');
    const pageRect = pageEl?.getBoundingClientRect();
    return buildPdfInkOutline(sections, {
        origin: pageRect ? { left: pageRect.left, top: pageRect.top } : undefined,
        page: pageEl ?? undefined,
    });
}

export function annotationDataToInk(raw: unknown): PdfInkAnnotation | null {
    if (!raw || typeof raw !== 'object') return null;
    const record = raw as Record<string, unknown>;
    if (typeof record.id !== 'string' || typeof record.subtype !== 'string') return null;
    const rectValue = record.rect;
    if (!Array.isArray(rectValue) || rectValue.length !== 4 ||
        !rectValue.every((value) => typeof value === 'number' && Number.isFinite(value))) return null;
    const colorValue = record.color;
    const color = colorValue && (typeof colorValue === 'object') && 'length' in colorValue
        ? Array.from(colorValue as ArrayLike<number>) : null;
    const border = record.borderStyle && typeof record.borderStyle === 'object'
        ? record.borderStyle as { rawWidth?: unknown; width?: unknown } : undefined;
    const inkLists = Array.isArray(record.inkLists)
        ? record.inkLists.filter((list): list is ArrayLike<number> => !!list && typeof list === 'object' && 'length' in list)
        : undefined;
    return {
        id: record.id,
        subtype: record.subtype,
        rect: [rectValue[0], rectValue[1], rectValue[2], rectValue[3]] as [number, number, number, number],
        color,
        opacity: typeof record.opacity === 'number' ? record.opacity : undefined,
        borderStyle: border ? {
            rawWidth: typeof border.rawWidth === 'number' ? border.rawWidth : undefined,
            width: typeof border.width === 'number' ? border.width : undefined,
        } : undefined,
        inkLists,
    };
}
