import { describe, expect, it } from 'vitest';
import {
    InkEditor,
    decodeInkLines,
    encodeInkLines,
    inkPen,
    inkPressure,
    inkRgbToHex,
    inkStrokeBounds,
    inkStrokePathData,
    inkWidthAtPressure,
    outlineInkStroke,
    selectedInkIdsByLasso,
    strokeHitByPoint,
    strokeLassoCoverage,
    type InkPoint,
    type InkStroke,
} from '../src/ink';

function stroke(lines: InkPoint[][], overrides: Partial<InkStroke> = {}): InkStroke {
    return {
        id: 'stroke-1', lines, color: inkPen('black').rgb, width: 2, colorName: 'black', page: 1, ...overrides,
    };
}

const line: InkPoint[] = [
    { x: 10, y: 10, pressure: 0.25 },
    { x: 40, y: 10, pressure: 0.5 },
    { x: 70, y: 25, pressure: 1 },
];

describe('ink geometry', () => {
    it('draws a configured marker without changing the remembered opaque pen', () => {
        const editor = new InkEditor();
        editor.setPen('purple', 2.5);
        const markerColor: [number, number, number] = [1, 0.9, 0.35];
        editor.setMarker(markerColor, 18);
        markerColor[0] = 0;
        expect(editor.beginStroke({ x: 10, y: 20 }, 1)).toBe(true);
        editor.appendPoint({ x: 60, y: 20 });
        const marker = editor.finishStroke()!;
        expect(marker.color).toEqual([1, 0.9, 0.35]);
        expect(marker.width).toBe(18);
        expect(marker.opacity).toBeCloseTo(0.35);
        expect(marker.blendMode).toBe('multiply');
        expect(marker.colorName).toBeUndefined();
        editor.setMarker([0.3, 0.6, 1], 8);
        editor.beginStroke({ x: 15, y: 25 }, 1);
        const secondMarker = editor.finishStroke()!;
        expect(secondMarker.color).toEqual([0.3, 0.6, 1]);
        expect(secondMarker.width).toBe(8);
        expect(editor.strokes.get(marker.id)).toMatchObject({ color: [1, 0.9, 0.35], width: 18 });
        editor.setTool('pen');
        expect(editor.beginStroke({ x: 20, y: 30 }, 1)).toBe(true);
        const pen = editor.finishStroke()!;
        expect(pen.color).toEqual(inkPen('purple').rgb);
        expect(pen.width).toBe(2.5);
        expect(pen.opacity ?? 1).toBe(1);
    });

    it('rejects invalid marker styles without changing the active tool', () => {
        const editor = new InkEditor();
        editor.setPen('blue', 1.25);
        expect(() => editor.setMarker([0, Number.NaN, 0], 12)).toThrow(RangeError);
        expect(() => editor.setMarker([0, 0, 0], 0)).toThrow(RangeError);
        expect(editor.getTool()).toBe('pen');
        expect(editor.getColorName()).toBe('blue');
    });

    it('keeps marker strokes translucent and broad without changing the remembered pen', () => {
        const editor = new InkEditor();
        editor.setPen('blue', 2);
        editor.setTool('marker');
        expect(editor.beginStroke({ x: 10, y: 20 }, 1)).toBe(true);
        editor.appendPoint({ x: 60, y: 20 });
        const marker = editor.finishStroke()!;
        expect(marker.opacity).toBeCloseTo(0.35);
        expect(marker.width).toBeGreaterThanOrEqual(10);
        expect(editor.getTool()).toBe('marker');
        editor.setTool('pen');
        editor.beginStroke({ x: 20, y: 30 }, 1);
        const pen = editor.finishStroke()!;
        expect(pen.width).toBe(2);
        expect(pen.opacity ?? 1).toBe(1);
    });

    it('uses the same outline for bounds, SVG path and painting', () => {
        const item = stroke([line]);
        const polygons = outlineInkStroke(item);
        expect(polygons.length).toBeGreaterThan(0);
        const bounds = inkStrokeBounds(item);
        expect(bounds).not.toBeNull();
        const path = inkStrokePathData(item);
        const coordinates = path.split(/[ MLZ]+/).filter(Boolean).map(Number);
        expect(coordinates.length).toBe(polygons[0].points.length * 2);
        expect(path.startsWith('M')).toBe(true);
        expect(path.endsWith('Z')).toBe(true);
        const xs = polygons[0].points.map((point) => point.x);
        expect(bounds![0]).toBeCloseTo(Math.min(...xs), 2);
    });

    it('is deterministic and scales width by pressure', () => {
        const item = stroke([line]);
        expect(inkStrokePathData(item)).toBe(inkStrokePathData(item));
        expect(inkWidthAtPressure(10, 0)).toBeCloseTo(3.5);
        expect(inkWidthAtPressure(10, 1)).toBeCloseTo(10);
        expect(inkWidthAtPressure(10, undefined)).toBeCloseTo(10);
        expect(inkPressure({ pressure: 4 })).toBe(1);
        expect(inkPressure({})).toBe(1);
        const thin = stroke([line.map((point) => ({ ...point, pressure: 0.1 }))]);
        const normal = stroke([line]);
        const thinBounds = inkStrokeBounds(thin)!;
        const normalBounds = inkStrokeBounds(normal)!;
        expect(thinBounds[3] - thinBounds[1]).toBeLessThan(normalBounds[3] - normalBounds[1]);
    });

    it('outlines dots as filled circles', () => {
        const dot = stroke([[{ x: 20, y: 30 }]], { width: 4 });
        const bounds = inkStrokeBounds(dot)!;
        expect(bounds[0]).toBeCloseTo(18, 1);
        expect(bounds[2]).toBeCloseTo(22, 1);
        expect(bounds[1]).toBeCloseTo(28, 1);
        expect(bounds[3]).toBeCloseTo(32, 1);
    });

    it('encodes points losslessly enough for HTML and PDF parity', () => {
        const encoded = encodeInkLines([line]);
        const decoded = decodeInkLines(encoded);
        expect(decoded[0][0].x).toBeCloseTo(10, 2);
        expect(decoded[0][1].pressure).toBeCloseTo(0.5, 2);
        expect(decoded[0][2].pressure).toBe(1);
        expect(inkRgbToHex(inkPen('blue').rgb)).toBe('#1f5fd1');
    });

    it('hit-tests strokes and selects mostly-enclosed lasso strokes', () => {
        const item = stroke([line]);
        expect(strokeHitByPoint(item, 40, 11, 1)).toBe(true);
        expect(strokeHitByPoint(item, 40, 30, 1)).toBe(false);
        const lasso = [
            { x: 0, y: 0 }, { x: 90, y: 0 }, { x: 90, y: 40 }, { x: 0, y: 40 },
        ];
        expect(strokeLassoCoverage(item, lasso)).toBe(1);
        expect(selectedInkIdsByLasso([item], lasso)).toEqual(['stroke-1']);
        const partial = [
            { x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 40 }, { x: 0, y: 40 },
        ];
        expect(strokeLassoCoverage(item, partial)).toBeLessThan(0.6);
        expect(selectedInkIdsByLasso([item], partial)).toEqual([]);
    });
});

describe('shared ink editor', () => {
    it('draws a pressure stroke and commits one undoable edit', () => {
        const changes: string[] = [];
        const editor = new InkEditor({ onChange: (edit) => changes.push(edit.kind) });
        editor.setPen('blue', 2);
        expect(editor.beginStroke({ x: 0, y: 0, pressure: 0.2 }, 3)).toBe(true);
        editor.appendPoints([{ x: 10, y: 10, pressure: 0.8 }, { x: 20, y: 5 }]);
        const finished = editor.finishStroke()!;
        expect(finished.colorName).toBe('blue');
        expect(finished.lines[0].length).toBe(3);
        expect(finished.page).toBe(3);
        expect(changes).toEqual(['add']);
        expect(editor.undo()?.kind).toBe('delete');
        expect(editor.strokes.size).toBe(0);
        expect(editor.redo()?.kind).toBe('add');
        expect(editor.strokes.size).toBe(1);
    });

    it('erases whole strokes in one gesture and undoes it', () => {
        const editor = new InkEditor();
        editor.loadStrokes([stroke([line], { id: 'a' }), stroke([[{ x: 200, y: 200 }, { x: 220, y: 200 }]], { id: 'b' })]);
        editor.beginErase();
        expect(editor.eraseAt(40, 10, 4)).toEqual(['a']);
        expect(editor.eraseAt(41, 11, 4)).toEqual([]);
        expect(editor.endErase()?.kind).toBe('delete');
        expect([...editor.strokes.keys()]).toEqual(['b']);
        editor.undo();
        expect([...editor.strokes.keys()].sort()).toEqual(['a', 'b']);
        editor.redo();
        expect([...editor.strokes.keys()]).toEqual(['b']);
    });

    it('lasso selects, moves and recolors saved strokes', () => {
        const edits: string[] = [];
        const editor = new InkEditor({ onChange: (edit) => edits.push(edit.kind) });
        editor.loadStrokes([stroke([line], { id: 'a' }), stroke([[{ x: 200, y: 200 }, { x: 220, y: 200 }]], { id: 'b' })]);
        const lasso = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }];
        expect(editor.lassoSelect(lasso)).toEqual(['a']);
        expect(editor.beginMove()).toBe(true);
        editor.moveSelection(15, -5);
        editor.moveSelection(15, -5);
        const moved = editor.endMove()!;
        expect(moved.kind).toBe('move');
        expect(editor.strokes.get('a')!.lines[0][0].x).toBeCloseTo(25);
        expect(editor.strokes.get('a')!.lines[0][0].y).toBeCloseTo(5);
        const recolored = editor.recolorSelection('red', 3)!;
        expect(recolored.kind).toBe('recolor');
        expect(editor.strokes.get('a')!.colorName).toBe('red');
        expect(editor.strokes.get('a')!.width).toBe(3);
        editor.undo();
        expect(editor.strokes.get('a')!.colorName).toBe('black');
        expect(editor.strokes.get('a')!.width).toBe(2);
        editor.undo();
        expect(editor.strokes.get('a')!.lines[0][0].x).toBeCloseTo(10);
        editor.redo();
        expect(editor.strokes.get('a')!.lines[0][0].x).toBeCloseTo(25);
        expect(edits).toEqual(['move', 'recolor', 'recolor', 'move', 'move']);
    });

    it('selects every stroke inside a mouse-drag rectangle on the requested page', () => {
        const editor = new InkEditor();
        editor.loadStrokes([
            stroke([line], { id: 'pen', page: 1 }),
            stroke([[{ x: 20, y: 30 }, { x: 80, y: 30 }]], {
                id: 'marker', page: 1, color: [1, 0.9, 0.35], width: 18, opacity: 0.35, blendMode: 'multiply',
            }),
            stroke([[{ x: 20, y: 30 }, { x: 80, y: 30 }]], { id: 'other-page', page: 2 }),
            stroke([[{ x: 120, y: 30 }, { x: 180, y: 30 }]], { id: 'outside', page: 1 }),
        ]);
        expect(editor.selectRectangle({ x: 0, y: 0 }, { x: 100, y: 50 }, 1)).toEqual(['pen', 'marker']);
        expect(editor.selectRectangle({ x: 100, y: 50 }, { x: 0, y: 0 }, 1)).toEqual(['pen', 'marker']);
    });

    it('rebinds temporary ids after persistence so undo still targets the saved annotation', () => {
        const editor = new InkEditor();
        editor.setPen('black');
        editor.beginStroke({ x: 1, y: 2 });
        editor.appendPoint({ x: 5, y: 6 });
        const temporary = editor.finishStroke()!.id;
        editor.markPersisted([temporary], { [temporary]: '12R' });
        expect(editor.strokes.has('12R')).toBe(true);
        expect(editor.strokes.get('12R')!.saved).toBe(true);
        editor.undo();
        expect(editor.strokes.size).toBe(0);
        editor.redo();
        expect(editor.strokes.has('12R')).toBe(true);
    });

    it('deletes selection as one undoable gesture and ignores empty gestures', () => {
        const editor = new InkEditor();
        editor.loadStrokes([stroke([line], { id: 'a' })]);
        expect(editor.endErase()).toBeNull();
        expect(editor.endMove()).toBeNull();
        editor.selectStroke('a');
        expect(editor.deleteSelection()?.kind).toBe('delete');
        expect(editor.strokes.size).toBe(0);
        editor.undo();
        expect(editor.strokes.has('a')).toBe(true);
    });
});
