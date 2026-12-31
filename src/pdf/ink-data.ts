import { INK_PENS, type InkColorName, type InkPoint, type InkRgb, type InkStroke } from '../ink';
import { annotationDataToInk } from './annotations';
import { clipInkPolylines } from './ink-groups';

export interface PdfInkAnnotationLike {
    id: string;
    subtype: string;
    color?: number[] | Uint8Array | null;
    borderStyle?: { rawWidth?: number; width?: number };
}

function normalizedInkColor(color: ArrayLike<number> | null | undefined): InkRgb {
    if (!color || color.length < 3) return [0, 0, 0];
    const values = [Number(color[0]), Number(color[1]), Number(color[2])];
    if (!values.every(Number.isFinite)) return [0, 0, 0];
    const scale = values.some((value) => value > 1) ? 255 : 1;
    return values.map((value) => Math.min(1, Math.max(0, value / scale))) as InkRgb;
}

export function inkColorNameForColor(color: InkRgb, tolerance = 0.02): InkColorName | undefined {
    for (const pen of INK_PENS) {
        if (pen.rgb.every((value, index) => Math.abs(value - color[index]) < tolerance)) return pen.name;
    }
    return undefined;
}

/**
 * Converts a PDF.js or stored annotation record into the shared ink model.
 * Stale InkList points outside Rect are clipped, matching the grouping helpers.
 */
export function inkStrokeFromPdfAnnotation(raw: unknown, page: number): InkStroke | null {
    const annotation = annotationDataToInk(raw);
    if (!annotation || annotation.subtype !== 'Ink') return null;
    const lines = clipInkPolylines(annotation).map((line): InkPoint[] =>
        line.map(([x, y]) => ({ x, y })));
    if (!lines.length) return null;
    const color = normalizedInkColor(annotation.color);
    const width = annotation.borderStyle?.rawWidth ?? annotation.borderStyle?.width ?? 1;
    const colorName = inkColorNameForColor(color);
    return {
        id: annotation.id,
        lines,
        color,
        width: Number.isFinite(width) && width > 0 ? width : 1,
        ...(colorName ? { colorName } : {}),
        page,
        saved: true,
    };
}

export function inkStrokeColorName(raw: unknown): InkColorName | undefined {
    const annotation = annotationDataToInk(raw);
    if (!annotation) return undefined;
    return inkStrokeFromPdfAnnotation(annotation, 1)?.colorName;
}
