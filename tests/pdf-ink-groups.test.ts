import { describe, expect, it } from 'vitest';
import {
    chunkedStrokeBoxes, clipInkPolylines, coverInkBoxes, findPdfInkGroup, groupPdfInk,
    inkGroupOutlinePath, isHighlighterInk, mergeCoverBoxes, outlinePathFromBoxes,
    snapBoxesToTextGaps, type PdfInkAnnotation,
} from '../src/pdf/ink-groups';

function ink(id: string, rect: [number, number, number, number], extra: Partial<PdfInkAnnotation> = {}): PdfInkAnnotation {
    return { id, subtype: 'Ink', rect, color: [0, 0, 1], borderStyle: { rawWidth: 1, width: 1 }, ...extra };
}

describe('PDF ink grouping', () => {
    it('groups same-pen ink whose rectangles chain within the gap threshold', () => {
        const a = ink('1R', [0, 0, 10, 10]);
        const b = ink('2R', [18, 0, 28, 10]);
        const c = ink('3R', [36, 0, 46, 10]);
        const far = ink('4R', [100, 0, 110, 10]);
        const blue = ink('5R', [0, 0, 10, 10], { color: [1, 0, 0] });
        const thick = ink('6R', [0, 0, 10, 10], { borderStyle: { rawWidth: 14, width: 1 } });
        const highlight = ink('7R', [0, 0, 10, 10], { subtype: 'Highlight' });
        const groups = groupPdfInk([a, b, c, far, blue, thick, highlight]);
        expect(groups.map((group) => group.map((item) => item.id))).toEqual([
            ['1R', '2R', '3R'], ['4R'], ['5R'], ['6R'],
        ]);
        expect(findPdfInkGroup([a, b, c, far], '2R')?.map((item) => item.id)).toEqual(['1R', '2R', '3R']);
        expect(findPdfInkGroup([a, b, c, far], 'missing')).toBeNull();
    });

    it('rejects distant annotations with the same pen colour', () => {
        const first = ink('1R', [0, 0, 10, 10]);
        const second = ink('2R', [25, 0, 35, 10]);
        expect(groupPdfInk([first, second]).map((group) => group.length)).toEqual([1, 1]);
    });

    it('detects highlighter ink from raw stroke width and opacity', () => {
        expect(isHighlighterInk(ink('1R', [0, 0, 10, 10], { borderStyle: { rawWidth: 14, width: 1 }, opacity: 0.25 }))).toBe(true);
        expect(isHighlighterInk(ink('2R', [0, 0, 10, 10], { borderStyle: { rawWidth: 14, width: 1 }, opacity: 1 }))).toBe(false);
        expect(isHighlighterInk(ink('3R', [0, 0, 10, 10], { borderStyle: { rawWidth: 1, width: 1 }, opacity: 0.25 }))).toBe(false);
    });
});

describe('PDF ink geometry', () => {
    it('clips stale InkList points outside Rect and ignores them in cover boxes', () => {
        const annotation = ink('2068R', [10, 10, 20, 20], {
            color: [0, 0.44, 0.75], borderStyle: { rawWidth: 14, width: 1 }, opacity: 0.26,
            inkLists: [[12, 12, 18, 18, 100, 100, 120, 120, 14, 15]],
        });
        expect(clipInkPolylines(annotation)).toEqual([
            [[12, 12], [18, 18]], [[14, 15]],
        ]);
        const boxes = coverInkBoxes([annotation]);
        expect(boxes.every((box) => box.left >= 10 && box.top >= 10 && box.right <= 20 && box.bottom <= 20)).toBe(true);
        expect(boxes.some((box) => box.right > 90)).toBe(false);
    });

    it('keeps a fallback box for an annotation whose InkList has no points inside Rect', () => {
        const annotation = ink('erased', [10, 10, 20, 20], { inkLists: [[100, 100, 120, 120]] });
        expect(coverInkBoxes([annotation], { pad: 0 })).toEqual([
            { left: 10, top: 10, right: 20, bottom: 20 },
        ]);
    });

    it('chunks long diagonal strokes and preserves their clip bounds', () => {
        const strokes = [[[0, 0], [30, 0], [50, 50]]] as [number, number][][];
        const boxes = chunkedStrokeBoxes(strokes, { left: 0, top: 0, right: 60, bottom: 60 }, { chunk: 10 });
        expect(boxes.length).toBeGreaterThan(1);
        expect(boxes.every((box) => box.left >= 0 && box.right <= 60)).toBe(true);
        expect(boxes.at(-1)?.right).toBe(50);
        const padded = chunkedStrokeBoxes([[[5, 5], [6, 6]]], { left: 0, top: 0, right: 10, bottom: 10 }, { pad: 2 });
        expect(padded).toEqual([{ left: 3, top: 3, right: 8, bottom: 8 }]);
    });

    it('merges compact boxes but leaves far-apart boxes separate', () => {
        const merged = mergeCoverBoxes([
            { left: 0, top: 0, right: 10, bottom: 10 },
            { left: 11, top: 0, right: 21, bottom: 10 },
        ], 110);
        expect(merged).toHaveLength(1);
        expect(merged[0]).toEqual({ left: 0, top: 0, right: 21, bottom: 10 });
        const split = mergeCoverBoxes([
            { left: 0, top: 0, right: 10, bottom: 10 },
            { left: 100, top: 100, right: 110, bottom: 110 },
        ], 110);
        expect(split).toHaveLength(2);
    });

    it('builds a rounded rectilinear outline and preserves enclosed holes', () => {
        const single = outlinePathFromBoxes([{ left: 0, top: 0, right: 40, bottom: 20 }], { radius: 4, snap: 0 });
        expect(single.match(/M/g)).toHaveLength(1);
        expect(single).toContain('Q');
        expect(single.endsWith('Z')).toBe(true);
        const ring = [
            { left: 0, top: 0, right: 30, bottom: 10 },
            { left: 0, top: 20, right: 30, bottom: 30 },
            { left: 0, top: 10, right: 10, bottom: 20 },
            { left: 20, top: 10, right: 30, bottom: 20 },
        ];
        const outline = outlinePathFromBoxes(ring, { radius: 4, snap: 0 });
        expect(outline.match(/M/g)?.length).toBeGreaterThanOrEqual(2);
        expect(inkGroupOutlinePath([ink('1R', [0, 0, 10, 10])], { snap: 0 })).toContain('Z');
    });

    it('fills enclosed gaps without outlining their islands or bridging separate selections', () => {
        const outline = outlinePathFromBoxes([
            { left: 0, top: 0, right: 40, bottom: 8 },
            { left: 0, top: 32, right: 40, bottom: 40 },
            { left: 0, top: 8, right: 8, bottom: 32 },
            { left: 32, top: 8, right: 40, bottom: 32 },
            { left: 16, top: 16, right: 24, bottom: 24 },
            { left: 60, top: 0, right: 80, bottom: 20 },
        ], { radius: 4, snap: 0, fillHoles: true });
        const exterior = outlinePathFromBoxes([
            { left: 0, top: 0, right: 40, bottom: 40 },
            { left: 60, top: 0, right: 80, bottom: 20 },
        ], { radius: 4, snap: 0 });
        expect(outline, 'solid exterior contours only').toBe(exterior);
    });

    it('moves horizontal box edges into printed line gaps without moving unrelated edges', () => {
        const padded = [{ left: 20, top: 9, right: 120, bottom: 31 }];
        const core = [{ left: 22, top: 11, right: 118, bottom: 29 }];
        const lines = [
            { left: 10, top: 0, right: 200, bottom: 20 },
            { left: 10, top: 20, right: 200, bottom: 40 },
        ];
        const adjusted = snapBoxesToTextGaps(padded, core, lines);
        // Top edge lands at the first line's top gap, bottom edge at the second line's bottom gap.
        expect(adjusted[0].top).toBeCloseTo(1.2);
        expect(adjusted[0].bottom).toBeCloseTo(38.8);
        const untouched = snapBoxesToTextGaps(
            [{ left: 300, top: 9, right: 400, bottom: 31 }],
            [{ left: 302, top: 11, right: 398, bottom: 29 }], lines,
        );
        expect(untouched[0]).toEqual({ left: 300, top: 9, right: 400, bottom: 31 });
    });
});
