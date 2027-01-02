export type InkColorName = 'black' | 'blue' | 'red' | 'green' | 'purple';
export type InkRgb = [number, number, number];

export interface InkPoint {
    x: number;
    y: number;
    /** Normalized 0..1 pen pressure. Absent means full width (mouse or keyboard input). */
    pressure?: number;
}

export interface InkStroke {
    id: string;
    /** Center lines. Most strokes have one; split or foreign ink may have several. */
    lines: InkPoint[][];
    color: InkRgb;
    /** Width in page units at full pressure (PDF points or CSS pixels). */
    width: number;
    /** Stroke opacity 0..1; omitted means fully opaque. */
    opacity?: number;
    /** Optional blend mode for translucent marker ink. */
    blendMode?: 'multiply';
    colorName?: InkColorName;
    page?: number;
    /** Whether the stroke is persisted in the backing document. */
    saved?: boolean;
}

export interface InkPolygon {
    points: InkPoint[];
    bounds: InkBounds;
}

export type InkBounds = [number, number, number, number];

export interface InkPenDefinition {
    name: InkColorName;
    label: string;
    hex: string;
    rgb: InkRgb;
}

export const INK_PENS: readonly InkPenDefinition[] = [
    { name: 'black', label: 'Black', hex: '#1f1f1f', rgb: [31 / 255, 31 / 255, 31 / 255] },
    { name: 'blue', label: 'Blue', hex: '#1f5fd1', rgb: [31 / 255, 95 / 255, 209 / 255] },
    { name: 'red', label: 'Red', hex: '#cf2e2e', rgb: [207 / 255, 46 / 255, 46 / 255] },
    { name: 'green', label: 'Green', hex: '#1f8a4c', rgb: [31 / 255, 138 / 255, 76 / 255] },
    { name: 'purple', label: 'Purple', hex: '#8043aa', rgb: [128 / 255, 67 / 255, 170 / 255] },
];

export const INK_WIDTHS: readonly number[] = [0.75, 1.25, 2, 3];
export const DEFAULT_INK_WIDTH = 1.25;
export const INK_COLOR_NAMES: readonly InkColorName[] = INK_PENS.map((pen) => pen.name);
export const INK_LASSO_COVERAGE = 0.6;
export const MIN_PRESSURE_WIDTH_SCALE = 0.35;

export function inkPen(name: InkColorName): InkPenDefinition {
    return INK_PENS.find((pen) => pen.name === name) ?? INK_PENS[0];
}

export function isInkColorName(value: unknown): value is InkColorName {
    return typeof value === 'string' && (INK_COLOR_NAMES as readonly string[]).includes(value);
}

export function inkRgbToHex(rgb: InkRgb): string {
    return '#' + rgb.map((component) => {
        const value = Math.round(clamp(component, 0, 1) * 255);
        return value.toString(16).padStart(2, '0');
    }).join('');
}

export function inkHexToRgb(hex: string): InkRgb | null {
    const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
    if (!match) return null;
    const digits = match[1];
    return [
        Number.parseInt(digits.slice(0, 2), 16) / 255,
        Number.parseInt(digits.slice(2, 4), 16) / 255,
        Number.parseInt(digits.slice(4, 6), 16) / 255,
    ];
}

export function inkRgbCss(rgb: InkRgb): string {
    return `rgb(${rgb.map((component) => Math.round(clamp(component, 0, 1) * 255)).join(', ')})`;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

export function inkPressure(point: Pick<InkPoint, 'pressure'>): number {
    const value = point.pressure;
    return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 1) : 1;
}

/** Maps a pressure sample to the painted stroke width. Missing pressure is full width. */
export function inkWidthAtPressure(baseWidth: number, pressure: number | undefined): number {
    const p = typeof pressure === 'number' && Number.isFinite(pressure) ? clamp(pressure, 0, 1) : 1;
    return baseWidth * (MIN_PRESSURE_WIDTH_SCALE + (1 - MIN_PRESSURE_WIDTH_SCALE) * p);
}

export function cleanInkPoint(point: InkPoint): InkPoint | null {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
    const pressure = typeof point.pressure === 'number' && Number.isFinite(point.pressure)
        ? clamp(point.pressure, 0, 1) : undefined;
    return pressure === undefined ? { x: point.x, y: point.y } : { x: point.x, y: point.y, pressure };
}

export function cleanInkLines(lines: readonly (readonly InkPoint[])[]): InkPoint[][] {
    return lines.map((line) => line.flatMap((point) => {
        const clean = cleanInkPoint(point);
        return clean ? [clean] : [];
    })).filter((line) => line.length > 0);
}

export function cloneInkStroke(stroke: InkStroke): InkStroke {
    return {
        ...stroke,
        color: [...stroke.color] as InkRgb,
        lines: stroke.lines.map((line) => line.map((point) => ({ ...point }))),
    };
}

function rounded(value: number, digits = 2): number {
    const scale = 10 ** digits;
    return Math.round(value * scale) / scale;
}

function smoothLine(points: readonly InkPoint[]): InkPoint[] {
    const unique: InkPoint[] = [];
    for (const point of points) {
        const previous = unique[unique.length - 1];
        if (!previous || Math.hypot(point.x - previous.x, point.y - previous.y) >= 0.05) unique.push({ ...point });
    }
    if (unique.length < 3) return unique;
    const smoothed: InkPoint[] = [unique[0]];
    for (let index = 1; index < unique.length - 1; index++) {
        const previous = unique[index - 1];
        const current = unique[index];
        const next = unique[index + 1];
        const pressure = (inkPressure(previous) + inkPressure(current) * 2 + inkPressure(next)) / 4;
        smoothed.push({
            x: previous.x * 0.25 + current.x * 0.5 + next.x * 0.25,
            y: previous.y * 0.25 + current.y * 0.5 + next.y * 0.25,
            pressure,
        });
    }
    smoothed.push(unique[unique.length - 1]);
    return smoothed;
}

export function polylineLength(points: readonly InkPoint[]): number {
    let total = 0;
    for (let index = 1; index < points.length; index++) {
        total += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
    }
    return total;
}

export function resampleInkLine(points: readonly InkPoint[], step: number): InkPoint[] {
    if (points.length <= 1) return points.map((point) => ({ ...point }));
    const total = polylineLength(points);
    if (total < 1e-6) return [{ ...points[0], pressure: inkPressure(points[0]) }];
    const spacing = Math.max(0.15, step);
    const count = Math.max(1, Math.ceil(total / spacing));
    const result: InkPoint[] = [{ ...points[0], pressure: inkPressure(points[0]) }];
    let segment = 0;
    let traversed = 0;
    let segmentLength = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
    for (let index = 1; index <= count; index++) {
        const target = (total * index) / count;
        while (segment < points.length - 2 && traversed + segmentLength < target) {
            traversed += segmentLength;
            segment++;
            segmentLength = Math.hypot(points[segment + 1].x - points[segment].x, points[segment + 1].y - points[segment].y);
        }
        const t = segmentLength > 0 ? clamp((target - traversed) / segmentLength, 0, 1) : 0;
        const start = points[segment];
        const end = points[segment + 1];
        result.push({
            x: start.x + (end.x - start.x) * t,
            y: start.y + (end.y - start.y) * t,
            pressure: inkPressure(start) + (inkPressure(end) - inkPressure(start)) * t,
        });
    }
    return result;
}

function circlePolygon(x: number, y: number, radius: number, segments = 16): InkPoint[] {
    const points: InkPoint[] = [];
    for (let index = 0; index < segments; index++) {
        const angle = (index / segments) * Math.PI * 2;
        points.push({ x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius });
    }
    return points;
}

function boundsOfPolygon(points: readonly InkPoint[]): InkBounds {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const point of points) {
        left = Math.min(left, point.x);
        top = Math.min(top, point.y);
        right = Math.max(right, point.x);
        bottom = Math.max(bottom, point.y);
    }
    return [left, top, right, bottom];
}

/**
 * Returns the filled outline of one center line. The same outline drives the
 * live canvas, the PDF appearance stream and the HTML SVG path.
 */
export function outlineInkLine(line: readonly InkPoint[], baseWidth: number): InkPolygon[] {
    const cleaned = cleanInkLines([line])[0] ?? [];
    if (!cleaned.length || !(baseWidth > 0) || !Number.isFinite(baseWidth)) return [];
    const smoothed = smoothLine(cleaned);
    const total = polylineLength(smoothed);
    if (total < 1e-4) {
        const radius = inkWidthAtPressure(baseWidth, inkPressure(smoothed[0])) / 2;
        const points = circlePolygon(smoothed[0].x, smoothed[0].y, Math.max(radius, baseWidth / 4));
        return [{ points, bounds: boundsOfPolygon(points) }];
    }
    const step = clamp(baseWidth * 0.35, 0.35, 1.25);
    const samples = resampleInkLine(smoothed, step);
    const left: InkPoint[] = [];
    const right: InkPoint[] = [];
    for (let index = 0; index < samples.length; index++) {
        const previous = samples[Math.max(0, index - 1)];
        const next = samples[Math.min(samples.length - 1, index + 1)];
        let tx = next.x - previous.x;
        let ty = next.y - previous.y;
        const length = Math.hypot(tx, ty);
        if (length < 1e-6) {
            tx = 1;
            ty = 0;
        } else {
            tx /= length;
            ty /= length;
        }
        const nx = -ty;
        const ny = tx;
        const radius = inkWidthAtPressure(baseWidth, inkPressure(samples[index])) / 2;
        left.push({ x: samples[index].x + nx * radius, y: samples[index].y + ny * radius });
        right.push({ x: samples[index].x - nx * radius, y: samples[index].y - ny * radius });
    }
    const polygon: InkPoint[] = [...left];
    const end = samples[samples.length - 1];
    const endRadius = inkWidthAtPressure(baseWidth, inkPressure(end)) / 2;
    const endPrevious = samples[samples.length - 2] ?? { x: end.x - 1, y: end.y };
    let endAngle = Math.atan2(end.y - endPrevious.y, end.x - endPrevious.x) + Math.PI / 2;
    const capSegments = 6;
    for (let index = 1; index < capSegments; index++) {
        const angle = endAngle - (index / capSegments) * Math.PI;
        polygon.push({ x: end.x + Math.cos(angle) * endRadius, y: end.y + Math.sin(angle) * endRadius });
    }
    polygon.push(...right.reverse());
    const start = samples[0];
    const startRadius = inkWidthAtPressure(baseWidth, inkPressure(start)) / 2;
    const startNext = samples[1] ?? { x: start.x + 1, y: start.y };
    const startAngle = Math.atan2(start.y - startNext.y, start.x - startNext.x) + Math.PI / 2;
    for (let index = 1; index < capSegments; index++) {
        const angle = startAngle - (index / capSegments) * Math.PI;
        polygon.push({ x: start.x + Math.cos(angle) * startRadius, y: start.y + Math.sin(angle) * startRadius });
    }
    return [{ points: polygon, bounds: boundsOfPolygon(polygon) }];
}

export function outlineInkStroke(stroke: { lines: readonly (readonly InkPoint[])[]; width: number }): InkPolygon[] {
    const polygons: InkPolygon[] = [];
    for (const line of stroke.lines) polygons.push(...outlineInkLine(line, stroke.width));
    return polygons;
}

export function inkStrokeBounds(stroke: { lines: readonly (readonly InkPoint[])[]; width: number }): InkBounds | null {
    const polygons = outlineInkStroke(stroke);
    if (!polygons.length) return null;
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const polygon of polygons) {
        left = Math.min(left, polygon.bounds[0]);
        top = Math.min(top, polygon.bounds[1]);
        right = Math.max(right, polygon.bounds[2]);
        bottom = Math.max(bottom, polygon.bounds[3]);
    }
    return [left, top, right, bottom];
}

export function formatInkCoordinate(value: number): string {
    return String(rounded(value, 2));
}

/** Serializes the same outline used by the PDF writer into an SVG path. */
export function inkStrokePathData(stroke: { lines: readonly (readonly InkPoint[])[]; width: number }): string {
    return outlineInkStroke(stroke).map((polygon) => polygon.points
        .map((point, index) => `${index === 0 ? 'M' : 'L'}${formatInkCoordinate(point.x)} ${formatInkCoordinate(point.y)}`)
        .join(' ') + ' Z').join(' ');
}

export interface InkCanvasMapping {
    x: number;
    y: number;
    scale?: number;
}

/** Paints a stroke outline on a canvas context using the shared geometry. */
export function paintInkStroke(
    context: Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'lineTo' | 'closePath' | 'fill' | 'fillStyle' | 'globalAlpha'>,
    stroke: { lines: readonly (readonly InkPoint[])[]; width: number; color: InkRgb },
    map: (point: InkPoint) => { x: number; y: number },
    options: { alpha?: number } = {},
): void {
    const polygons = outlineInkStroke(stroke);
    if (!polygons.length) return;
    context.fillStyle = inkRgbCss(stroke.color);
    const previousAlpha = context.globalAlpha;
    if (options.alpha !== undefined) context.globalAlpha = previousAlpha * options.alpha;
    for (const polygon of polygons) {
        const mapped = polygon.points.map(map);
        if (!mapped.length) continue;
        context.beginPath();
        context.moveTo(mapped[0].x, mapped[0].y);
        for (let index = 1; index < mapped.length; index++) context.lineTo(mapped[index].x, mapped[index].y);
        context.closePath();
        context.fill();
    }
    if (options.alpha !== undefined) context.globalAlpha = previousAlpha;
}

export function translateInkStroke(stroke: InkStroke, dx: number, dy: number): InkStroke {
    return {
        ...stroke,
        color: [...stroke.color] as InkRgb,
        lines: stroke.lines.map((line) => line.map((point) => ({ ...point, x: point.x + dx, y: point.y + dy }))),
    };
}

export function translateInkLines(lines: readonly InkPoint[][], dx: number, dy: number): InkPoint[][] {
    return lines.map((line) => line.map((point) => ({ ...point, x: point.x + dx, y: point.y + dy })));
}

export function pointInPolygon(point: Pick<InkPoint, 'x' | 'y'>, polygon: readonly Pick<InkPoint, 'x' | 'y'>[]): boolean {
    let inside = false;
    for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
        const a = polygon[index];
        const b = polygon[previous];
        const intersects = ((a.y > point.y) !== (b.y > point.y)) &&
            point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y || Number.EPSILON) + a.x;
        if (intersects) inside = !inside;
    }
    return inside;
}

export function distanceToSegment(
    x: number, y: number,
    ax: number, ay: number,
    bx: number, by: number,
): number {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared < 1e-9) return Math.hypot(x - ax, y - ay);
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1);
    return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

export function strokeHitByPoint(stroke: { lines: readonly (readonly InkPoint[])[]; width: number }, x: number, y: number, radius: number): boolean {
    const threshold = Math.max(0, radius) + stroke.width / 2;
    for (const line of stroke.lines) {
        if (!line.length) continue;
        if (line.length === 1) {
            if (Math.hypot(x - line[0].x, y - line[0].y) <= threshold) return true;
            continue;
        }
        for (let index = 1; index < line.length; index++) {
            const a = line[index - 1];
            const b = line[index];
            if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) <= threshold) return true;
        }
    }
    return false;
}

export function inkLineSamples(line: readonly InkPoint[], spacing = 1.5): InkPoint[] {
    return resampleInkLine(line, spacing);
}

/** Fraction of a stroke's centerline length lying inside a closed lasso polygon. */
export function strokeLassoCoverage(stroke: { lines: readonly (readonly InkPoint[])[] }, lasso: readonly Pick<InkPoint, 'x' | 'y'>[]): number {
    if (lasso.length < 3) return 0;
    let total = 0;
    let inside = 0;
    for (const line of stroke.lines) {
        if (!line.length) continue;
        if (line.length === 1) {
            total += 1;
            if (pointInPolygon(line[0], lasso)) inside += 1;
            continue;
        }
        for (let index = 1; index < line.length; index++) {
            const a = line[index - 1];
            const b = line[index];
            const length = Math.hypot(b.x - a.x, b.y - a.y);
            if (length < 1e-6) continue;
            const pieces = Math.max(1, Math.ceil(length / 1.5));
            for (let piece = 0; piece < pieces; piece++) {
                const t = (piece + 0.5) / pieces;
                const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
                total += length / pieces;
                if (pointInPolygon(point, lasso)) inside += length / pieces;
            }
        }
    }
    return total > 0 ? inside / total : 0;
}

export function selectedInkIdsByLasso(
    strokes: readonly InkStroke[],
    lasso: readonly Pick<InkPoint, 'x' | 'y'>[],
    coverage = INK_LASSO_COVERAGE,
): string[] {
    return strokes.filter((stroke) => strokeLassoCoverage(stroke, lasso) >= coverage).map((stroke) => stroke.id);
}

/** Compact point encoding shared by HTML ink attributes and parity fixtures. */
export function encodeInkLines(lines: readonly InkPoint[][]): string {
    return lines.map((line) => line.map((point) => [
        rounded(point.x, 2), rounded(point.y, 2), rounded(inkPressure(point) * 255, 0),
    ].join(',')).join(';')).join('|');
}

export function decodeInkLines(value: string): InkPoint[][] {
    return value.split('|').map((line) => line.split(';').flatMap((encoded) => {
        const parts = encoded.split(',');
        if (parts.length !== 3) return [];
        const [x, y, pressure] = parts.map(Number);
        if (![x, y, pressure].every(Number.isFinite)) return [];
        return [{ x, y, pressure: clamp(pressure / 255, 0, 1) }];
    })).filter((line) => line.length > 0);
}

export interface InkChangeBase {
    strokes: InkStroke[];
}

export type InkEdit =
    | ({ kind: 'add' } & InkChangeBase)
    | ({ kind: 'delete' } & InkChangeBase)
    | { kind: 'move'; ids: string[]; dx: number; dy: number; saved: boolean }
    | ({
        kind: 'recolor'; ids: string[]; color: InkRgb; colorName?: InkColorName; width: number;
        /** Per-id target styles when an inverse restores different previous styles. */
        styles?: Record<string, InkStyle>;
        /** Per-id styles before this edit was applied. */
        previous: Record<string, InkStyle>;
        saved: boolean;
    });

export interface InkStyle {
    color: InkRgb;
    colorName?: InkColorName;
    width: number;
}

export type InkTool = 'select' | 'pen' | 'marker' | 'eraser' | 'lasso';

export interface InkEditorHistoryStep {
    edit: InkEdit;
    inverse: InkEdit;
}

export interface InkEditorOptions {
    onChange?: (edit: InkEdit) => void;
}

function cloneStyle(style: InkStyle): InkStyle {
    return {
        color: [...style.color] as InkRgb,
        ...(style.colorName ? { colorName: style.colorName } : {}),
        width: style.width,
    };
}

function targetStyle(edit: Extract<InkEdit, { kind: 'recolor' }>, id: string): InkStyle {
    return edit.styles?.[id] ?? {
        color: [...edit.color] as InkRgb,
        ...(edit.colorName ? { colorName: edit.colorName } : {}),
        width: edit.width,
    };
}

function inverseEdit(edit: InkEdit): InkEdit {
    if (edit.kind === 'add') {
        return { kind: 'delete', strokes: edit.strokes.map((stroke) => cloneInkStroke(stroke)) };
    }
    if (edit.kind === 'delete') {
        return { kind: 'add', strokes: edit.strokes.map((stroke) => cloneInkStroke(stroke)) };
    }
    if (edit.kind === 'move') {
        return { kind: 'move', ids: [...edit.ids], dx: -edit.dx, dy: -edit.dy, saved: edit.saved };
    }
    const previous: Record<string, InkStyle> = {};
    for (const id of edit.ids) previous[id] = cloneStyle(targetStyle(edit, id));
    const styles: Record<string, InkStyle> = {};
    for (const [id, style] of Object.entries(edit.previous)) styles[id] = cloneStyle(style);
    return {
        kind: 'recolor', ids: [...edit.ids], color: [...edit.color] as InkRgb,
        ...(edit.colorName ? { colorName: edit.colorName } : {}), width: edit.width,
        styles, previous, saved: edit.saved,
    };
}

/**
 * Shared ink model and gesture logic for PDF and HTML views. Coordinates are
 * always in the surface's own page/document space; callers map pointer input.
 */
export class InkEditor {
    readonly strokes = new Map<string, InkStroke>();
    readonly selection = new Set<string>();
    readonly history: InkEditorHistoryStep[] = [];
    readonly future: InkEditorHistoryStep[] = [];
    private tool: InkTool = 'select';
    private fingerDrawing = false;
    private colorName: InkColorName = 'black';
    private width = DEFAULT_INK_WIDTH;
    private markerColor: InkRgb | null = null;
    private markerWidth = 12;
    private widths = new Map<InkColorName, number>();
    private activeStroke: InkStroke | null = null;
    private gestureIds = new Set<string>();
    private moveSnapshot = new Map<string, InkStroke>();
    private moveOrigins = new Map<string, InkPosition>();
    private moveApplied = { dx: 0, dy: 0 };
    private idCounter = 0;
    private readonly instanceId = Math.random().toString(36).slice(2, 8);
    private readonly onChange?: (edit: InkEdit) => void;
    private lastEraseGesture: InkStroke[] = [];

    constructor(options: InkEditorOptions = {}) {
        this.onChange = options.onChange;
    }

    getTool(): InkTool { return this.tool; }
    getFingerDrawing(): boolean { return this.fingerDrawing; }
    setFingerDrawing(enabled: boolean): void { this.fingerDrawing = enabled; }
    getColorName(): InkColorName { return this.colorName; }
    getColor(): InkRgb { return [...inkPen(this.colorName).rgb] as InkRgb; }
    getWidth(): number { return this.width; }
    getActiveStroke(): InkStroke | null { return this.activeStroke; }
    getSelectedStrokes(): InkStroke[] {
        return [...this.selection].map((id) => this.strokes.get(id)).filter((stroke): stroke is InkStroke => !!stroke);
    }
    isDrawing(): boolean { return !!this.activeStroke; }
    canUndo(): boolean { return this.history.length > 0; }
    canRedo(): boolean { return this.future.length > 0; }

    setTool(tool: InkTool): void {
        if (this.activeStroke) this.finishStroke();
        this.tool = tool;
        if (tool === 'select') this.selection.clear();
    }

    setPen(colorName: InkColorName, width?: number): void {
        this.colorName = colorName;
        const stored = width ?? this.widths.get(colorName) ?? DEFAULT_INK_WIDTH;
        this.width = stored;
        this.tool = 'pen';
    }

    setMarker(color: InkRgb, width: number): void {
        if (color.some((component) => !Number.isFinite(component) || component < 0 || component > 1)
            || !Number.isFinite(width) || width <= 0) {
            throw new RangeError('Invalid marker color or width.');
        }
        this.markerColor = [...color];
        this.markerWidth = width;
        this.setTool('marker');
    }

    setWidth(width: number): void {
        if (!Number.isFinite(width) || width <= 0) return;
        this.width = width;
        this.widths.set(this.colorName, width);
    }

    loadStrokes(strokes: readonly InkStroke[]): void {
        this.strokes.clear();
        this.selection.clear();
        this.history.length = 0;
        this.future.length = 0;
        for (const stroke of strokes) this.strokes.set(stroke.id, cloneInkStroke({ ...stroke, saved: true }));
    }

    addSavedStroke(stroke: InkStroke): void {
        this.strokes.set(stroke.id, cloneInkStroke({ ...stroke, saved: true }));
    }

    private nextId(): string {
        this.idCounter++;
        return `ink-${this.instanceId}-${this.idCounter}`;
    }

    beginStroke(point: InkPoint, page?: number): boolean {
        if (this.tool !== 'pen' && this.tool !== 'marker') return false;
        const clean = cleanInkPoint(point);
        if (!clean) return false;
        this.activeStroke = {
            id: this.nextId(), lines: [[clean]],
            color: this.tool === 'marker' && this.markerColor ? [...this.markerColor] : this.getColor(),
            width: this.tool === 'marker' ? this.markerWidth : this.width,
            ...(this.tool === 'marker' ? { opacity: 0.35, blendMode: 'multiply' as const } : {}),
            ...(!this.markerColor || this.tool !== 'marker' ? { colorName: this.colorName } : {}),
            ...(page !== undefined ? { page } : {}), saved: false,
        };
        return true;
    }

    appendPoint(point: InkPoint): boolean {
        if (!this.activeStroke) return false;
        const clean = cleanInkPoint(point);
        if (!clean) return false;
        const line = this.activeStroke.lines[0];
        const previous = line[line.length - 1];
        if (previous && Math.hypot(clean.x - previous.x, clean.y - previous.y) < 0.05) return false;
        line.push(clean);
        return true;
    }

    appendPoints(points: readonly InkPoint[]): boolean {
        let changed = false;
        for (const point of points) changed = this.appendPoint(point) || changed;
        return changed;
    }

    cancelStroke(): void {
        this.activeStroke = null;
    }

    finishStroke(): InkStroke | null {
        const stroke = this.activeStroke;
        this.activeStroke = null;
        if (!stroke || !stroke.lines[0]?.length) return null;
        this.strokes.set(stroke.id, stroke);
        if (!stroke.lines.length || !stroke.lines.every((line) => line.length > 0)) {
            throw new Error('An ink stroke needs at least one point.');
        }
        const edit: InkEdit = { kind: 'add', strokes: [cloneInkStroke(stroke)] };
        this.record(edit);
        return stroke;
    }

    private record(edit: InkEdit): void {
        this.history.push({ edit, inverse: inverseEdit(edit) });
        this.future.length = 0;
        this.onChange?.(edit);
    }

    /** Applies an edit to the local model without recording a new history entry. */
    applyEdit(edit: InkEdit): void {
        if (edit.kind === 'add') {
            for (const stroke of edit.strokes) this.strokes.set(stroke.id, cloneInkStroke(stroke));
            return;
        }
        if (edit.kind === 'delete') {
            for (const stroke of edit.strokes) {
                this.strokes.delete(stroke.id);
                this.selection.delete(stroke.id);
            }
            return;
        }
        if (edit.kind === 'move') {
            for (const id of edit.ids) {
                const stroke = this.strokes.get(id);
                if (stroke) this.strokes.set(id, translateInkStroke(stroke, edit.dx, edit.dy));
            }
            return;
        }
        for (const id of edit.ids) {
            const stroke = this.strokes.get(id);
            if (!stroke) continue;
            const target = targetStyle(edit, id);
            this.strokes.set(id, {
                ...stroke, color: [...target.color] as InkRgb,
                ...(target.colorName ? { colorName: target.colorName } : { colorName: undefined }),
                width: target.width,
            });
        }
    }

    undo(): InkEdit | null {
        const step = this.history.pop();
        if (!step) return null;
        this.future.push(step);
        this.applyEdit(step.inverse);
        this.onChange?.(step.inverse);
        return step.inverse;
    }

    redo(): InkEdit | null {
        const step = this.future.pop();
        if (!step) return null;
        this.history.push(step);
        this.applyEdit(step.edit);
        this.onChange?.(step.edit);
        return step.edit;
    }

    /** Removes all strokes hit at this page point. Call beginErase/endErase around a gesture. */
    beginErase(): void {
        this.lastEraseGesture = [];
        this.gestureIds.clear();
    }

    eraseAt(x: number, y: number, radius: number, page?: number): string[] {
        const removed: string[] = [];
        for (const stroke of this.strokes.values()) {
            if (page !== undefined && stroke.page !== page) continue;
            if (this.gestureIds.has(stroke.id)) continue;
            if (!strokeHitByPoint(stroke, x, y, radius)) continue;
            this.gestureIds.add(stroke.id);
            removed.push(stroke.id);
            this.lastEraseGesture.push(cloneInkStroke(stroke));
        }
        for (const id of removed) {
            this.strokes.delete(id);
            this.selection.delete(id);
        }
        return removed;
    }

    endErase(): InkEdit | null {
        if (!this.lastEraseGesture.length) return null;
        const strokes = this.lastEraseGesture.map(cloneInkStroke);
        this.lastEraseGesture = [];
        this.gestureIds.clear();
        const edit: InkEdit = { kind: 'delete', strokes };
        this.record(edit);
        return edit;
    }

    /** Selects strokes mostly inside the lasso; returns selected ids. */
    lassoSelect(lasso: readonly Pick<InkPoint, 'x' | 'y'>[], page?: number): string[] {
        this.selection.clear();
        const candidates = [...this.strokes.values()].filter((stroke) => page === undefined || stroke.page === page);
        for (const id of selectedInkIdsByLasso(candidates, lasso)) this.selection.add(id);
        return [...this.selection];
    }

    selectRectangle(start: Pick<InkPoint, 'x' | 'y'>, end: Pick<InkPoint, 'x' | 'y'>, page?: number): string[] {
        return this.lassoSelect([
            { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y) },
            { x: Math.max(start.x, end.x), y: Math.min(start.y, end.y) },
            { x: Math.max(start.x, end.x), y: Math.max(start.y, end.y) },
            { x: Math.min(start.x, end.x), y: Math.max(start.y, end.y) },
        ], page);
    }

    clearSelection(): void {
        this.selection.clear();
    }

    selectStroke(id: string, additive = false): void {
        if (!this.strokes.has(id)) return;
        if (!additive) this.selection.clear();
        if (additive && this.selection.has(id)) this.selection.delete(id);
        else this.selection.add(id);
    }

    beginMove(): boolean {
        if (!this.selection.size) return false;
        this.moveSnapshot.clear();
        this.moveOrigins.clear();
        this.moveApplied = { dx: 0, dy: 0 };
        for (const id of this.selection) {
            const stroke = this.strokes.get(id);
            if (!stroke) continue;
            this.moveSnapshot.set(id, cloneInkStroke(stroke));
            const first = stroke.lines[0]?.[0];
            if (first) this.moveOrigins.set(id, { x: first.x, y: first.y });
        }
        return this.moveSnapshot.size > 0;
    }

    moveSelection(dx: number, dy: number): boolean {
        if (!this.moveSnapshot.size) return false;
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
        for (const [id] of this.moveSnapshot) {
            const current = this.strokes.get(id);
            const origin = this.moveOrigins.get(id);
            if (!current || !origin) continue;
            const deltaX = dx - this.moveApplied.dx;
            const deltaY = dy - this.moveApplied.dy;
            this.strokes.set(id, translateInkStroke(current, deltaX, deltaY));
        }
        this.moveApplied = { dx: dx, dy: dy };
        return true;
    }

    endMove(): InkEdit | null {
        if (!this.moveSnapshot.size) return null;
        const dx = this.moveApplied.dx;
        const dy = this.moveApplied.dy;
        const ids = [...this.moveSnapshot.keys()];
        this.moveSnapshot.clear();
        this.moveOrigins.clear();
        this.moveApplied = { dx: 0, dy: 0 };
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return null;
        const saved = ids.some((id) => this.strokes.get(id)?.saved === true);
        const edit: InkEdit = { kind: 'move', ids, dx, dy, saved };
        this.record(edit);
        return edit;
    }

    recolorSelection(colorName: InkColorName, width?: number): InkEdit | null {
        if (!this.selection.size) return null;
        const color = [...inkPen(colorName).rgb] as InkRgb;
        const ids = [...this.selection].filter((id) => this.strokes.has(id));
        if (!ids.length) return null;
        const previous: Record<string, InkStyle> = {};
        const styles: Record<string, InkStyle> = {};
        let changed = false;
        for (const id of ids) {
            const stroke = this.strokes.get(id)!;
            previous[id] = {
                color: [...stroke.color] as InkRgb,
                ...(stroke.colorName ? { colorName: stroke.colorName } : {}),
                width: stroke.width,
            };
            const targetWidth = width ?? stroke.width;
            styles[id] = { color: [...color] as InkRgb, colorName, width: targetWidth };
            if (stroke.width !== targetWidth || stroke.color.some((v, i) => Math.abs(v - color[i]) > 1e-6)) changed = true;
        }
        if (!changed) return null;
        const first = previous[ids[0]];
        const edit: InkEdit = {
            kind: 'recolor', ids, color, colorName, width: width ?? first.width, previous, styles,
            saved: ids.some((id) => this.strokes.get(id)?.saved === true),
        };
        for (const id of ids) {
            const stroke = this.strokes.get(id)!;
            const style = styles[id];
            this.strokes.set(id, {
                ...stroke, color: [...style.color] as InkRgb, colorName: style.colorName, width: style.width,
            });
        }
        this.record(edit);
        return edit;
    }

    deleteSelection(): InkEdit | null {
        if (!this.selection.size) return null;
        const strokes = this.getSelectedStrokes().map((stroke) => cloneInkStroke(stroke));
        if (!strokes.length) return null;
        this.selection.clear();
        for (const stroke of strokes) this.strokes.delete(stroke.id);
        const edit: InkEdit = { kind: 'delete', strokes };
        this.record(edit);
        return edit;
    }

    /**
     * Marks strokes persisted and optionally rebinds temporary ids to ids
     * assigned by the PDF writer, updating history so undo keeps working.
     */
    markPersisted(ids: readonly string[], realIds: Record<string, string> = {}): void {
        const remap = new Map<string, string>();
        for (const id of ids) remap.set(id, realIds[id] ?? id);
        if ([...remap].some(([from, to]) => from !== to)) {
            const renamed = new Map<string, InkStroke>();
            for (const [id, stroke] of this.strokes) {
                const nextId = remap.get(id) ?? id;
                renamed.set(nextId, { ...stroke, id: nextId, saved: true });
            }
            this.strokes.clear();
            for (const [id, stroke] of renamed) this.strokes.set(id, stroke);
            const nextSelection = new Set<string>();
            for (const id of this.selection) nextSelection.add(remap.get(id) ?? id);
            this.selection.clear();
            for (const id of nextSelection) this.selection.add(id);
            const rewriteEdit = (edit: InkEdit): InkEdit => {
                if (edit.kind === 'add' || edit.kind === 'delete') {
                    return { ...edit, strokes: edit.strokes.map((stroke) => {
                        const nextId = remap.get(stroke.id) ?? stroke.id;
                        return { ...cloneInkStroke(stroke), id: nextId, saved: true };
                    }) };
                }
                if (edit.kind === 'move') return { ...edit, ids: edit.ids.map((id) => remap.get(id) ?? id), saved: true };
                const previous: Record<string, InkStyle> = {};
                for (const [id, style] of Object.entries(edit.previous)) previous[remap.get(id) ?? id] = cloneStyle(style);
                let styles: Record<string, InkStyle> | undefined;
                if (edit.styles) {
                    styles = {};
                    for (const [id, style] of Object.entries(edit.styles)) styles[remap.get(id) ?? id] = cloneStyle(style);
                }
                return {
                    ...edit, ids: edit.ids.map((id) => remap.get(id) ?? id), previous,
                    ...(styles ? { styles } : {}), saved: true,
                };
            };
            for (const step of [...this.history, ...this.future]) {
                step.edit = rewriteEdit(step.edit);
                step.inverse = rewriteEdit(step.inverse);
            }
        }
        const savedIds = new Set([...remap.values(), ...ids]);
        for (const id of savedIds) {
            const stroke = this.strokes.get(id);
            if (stroke) this.strokes.set(id, { ...stroke, saved: true });
        }
        for (const step of [...this.history, ...this.future]) {
            for (const edit of [step.edit, step.inverse]) {
                if (edit.kind === 'add' || edit.kind === 'delete') {
                    edit.strokes = edit.strokes.map((stroke) => savedIds.has(stroke.id)
                        ? { ...stroke, saved: true } : stroke);
                } else if (edit.kind === 'move' && edit.ids.some((id) => savedIds.has(id))) {
                    edit.saved = true;
                } else if (edit.kind === 'recolor' && edit.ids.some((id) => savedIds.has(id))) {
                    edit.saved = true;
                }
            }
        }
    }
}

export interface InkPosition { x: number; y: number }
