import { describe, expect, it } from 'vitest';
import { joinedOutlinePath, markerBox, matchLineRects, outlinePolygonsPath, mergeLineBoxes, type MatchLineRect } from '../src/search';

const line = (top: number, bottom: number, lineTop: number, lineBottom: number): MatchLineRect => ({
	left: 10, right: 50, top, bottom, lineTop, lineBottom, inkTop: top - 3, inkBottom: bottom,
	clip: { left: 0, top: 0, right: 1000, bottom: 1000 },
});

describe('match geometry', () => {
	it('does not retrace overlapping line edges inside a joined outline', () => {
		const first = { left: 20, right: 200, top: 10, bottom: 30 };
		const second = { left: 0, right: 80, top: 26, bottom: 46 };
		expect(joinedOutlinePath([first, second])).toBe(joinedOutlinePath([
			{ ...first, bottom: 28 }, { ...second, top: 28 },
		]));
	});
	it('merges touching boxes on one line but keeps separate lines apart', () => {
		const merged = mergeLineBoxes([
			{ left: 0, right: 10, top: 0, bottom: 10 },
			{ left: 11, right: 20, top: 1, bottom: 10 },
			{ left: 0, right: 20, top: 12, bottom: 22 },
		]);
		expect(merged).toEqual([
			{ left: 0, right: 20, top: 0, bottom: 10 },
			{ left: 0, right: 20, top: 12, bottom: 22 },
		]);
		const spaced = [{ left: 0, right: 10, top: 0, bottom: 10 }, { left: 16, right: 20, top: 0, bottom: 10 }];
		expect(mergeLineBoxes(spaced)).toHaveLength(2);
		expect(mergeLineBoxes(spaced, undefined, 6)).toEqual([{ left: 0, right: 20, top: 0, bottom: 10 }]);
	});

	it('keeps padding and outline strokes inside the line box', () => {
		// Tight line-height: only 1px of half-leading on each side.
		expect(markerBox(line(100, 116, 99, 117), { padX: 2, padY: 2, outset: 1 }))
			.toEqual({ left: 8, right: 52, top: 100, bottom: 116, lineTop: 99, lineBottom: 117 });
		expect(markerBox(line(100, 116, 94, 122), { padY: 2, outset: 1 }))
			.toEqual({ left: 10, right: 50, top: 98, bottom: 118, lineTop: 94, lineBottom: 122 });
		expect(markerBox(line(100, 116, 94, 122), { ink: true }))
			.toMatchObject({ top: 97, bottom: 116 });
	});

	it('clips marker boxes and drops fully clipped ones', () => {
		const clipped = { ...line(100, 116, 100, 116), clip: { left: 30, top: 0, right: 1000, bottom: 1000 } };
		expect(markerBox(clipped)).toMatchObject({ left: 30, right: 50 });
		expect(markerBox({ ...clipped, clip: { left: 60, top: 0, right: 1000, bottom: 1000 } })).toBeNull();
	});

	it('outlines every wrapped line fragment separately', () => {
		// Approximate wrap geometry can misplace a joined notch several pixels
		// from the real text edge, so each line keeps its own full outline.
		const wrapped = outlinePolygonsPath([
			{ left: 50, right: 100, top: 0, bottom: 20 },
			{ left: 0, right: 70, top: 22, bottom: 42 },
		], 0);
		expect(wrapped.match(/M/g)).toHaveLength(2);
		expect(wrapped).toContain('M100 0');
		expect(wrapped).toContain('M70 22');
		expect(wrapped).not.toContain('100 21');
	});

	it('joins ragged rows with axis-aligned steps, never slanted edges', () => {
		const rows = [
			{ left: 10, right: 300, top: 0, bottom: 20 },
			{ left: 10, right: 240, top: 22, bottom: 42 },
			{ left: 40, right: 260, top: 44, bottom: 64 },
		];
		const path = joinedOutlinePath(rows, 4);
		// Q control points are the polygon vertices. Every consecutive pair must
		// share x or y so the border runs horizontally/vertically between corners.
		const corners = [...path.matchAll(/Q(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+)/g)]
			.map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
		expect(corners.length).toBeGreaterThan(4);
		corners.forEach((corner, index) => {
			const next = corners[(index + 1) % corners.length];
			const axisAligned = Math.abs(corner.x - next.x) < 0.01 || Math.abs(corner.y - next.y) < 0.01;
			expect(axisAligned, `corner ${index} -> ${index + 1}`).toBe(true);
		});
	});

	it('rounds corners without exceeding half of a short edge', () => {
		const path = outlinePolygonsPath([{ left: 0, right: 4, top: 0, bottom: 20 }], 4);
		expect(path).toBe('M2 0 Q4 0 4 2 L4 18 Q4 20 2 20 L2 20 Q0 20 0 18 L0 2 Q0 0 2 0 Z');
	});

	it('returns no line rects for a range without a window', () => {
		const doc = document.implementation.createDocument(null, 'root', null);
		const range = doc.createRange();
		expect(matchLineRects(range)).toEqual([]);
	});
});
