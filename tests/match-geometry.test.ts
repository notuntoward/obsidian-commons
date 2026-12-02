import { describe, expect, it } from 'vitest';
import { markerBox, matchLineRects, mergedOutlinePath, mergeLineBoxes, type MatchLineRect } from '../src/search';

const line = (top: number, bottom: number, lineTop: number, lineBottom: number): MatchLineRect => ({
	left: 10, right: 50, top, bottom, lineTop, lineBottom, inkTop: top - 3, inkBottom: bottom,
	clip: { left: 0, top: 0, right: 1000, bottom: 1000 },
});

describe('match geometry', () => {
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

	it('outlines overlapping wrapped lines as one shape and disjoint lines separately', () => {
		const wrapped = mergedOutlinePath([
			{ left: 50, right: 100, top: 0, bottom: 20 },
			{ left: 0, right: 70, top: 22, bottom: 42 },
		], 0);
		expect(wrapped.match(/M/g)).toHaveLength(1);
		// The shared edge lies midway between the lines.
		expect(wrapped).toContain('100 21');
		expect(wrapped).toContain('0 21');
		const disjoint = mergedOutlinePath([
			{ left: 50, right: 100, top: 0, bottom: 20 },
			{ left: 0, right: 40, top: 22, bottom: 42 },
		]);
		expect(disjoint.match(/M/g)).toHaveLength(2);
	});

	it('joins adjacent line boxes however loose the line spacing, but not lines further apart', () => {
		// 20px text on 44px lines: a 24px gap between the painted boxes.
		const first = { left: 50, right: 100, top: 12, bottom: 32, lineTop: 0, lineBottom: 44 };
		const next = { left: 0, right: 70, top: 56, bottom: 76, lineTop: 44, lineBottom: 88 };
		expect(mergedOutlinePath([first, next]).match(/M/g)).toHaveLength(1);
		const skipped = { ...next, top: 100, bottom: 120, lineTop: 88, lineBottom: 132 };
		expect(mergedOutlinePath([first, skipped]).match(/M/g)).toHaveLength(2);
	});

	it('rounds corners without exceeding half of a short edge', () => {
		const path = mergedOutlinePath([{ left: 0, right: 4, top: 0, bottom: 20 }], 4);
		expect(path).toBe('M2 0 Q4 0 4 2 L4 18 Q4 20 2 20 L2 20 Q0 20 0 18 L0 2 Q0 0 2 0 Z');
	});

	it('returns no line rects for a range without a window', () => {
		const doc = document.implementation.createDocument(null, 'root', null);
		const range = doc.createRange();
		expect(matchLineRects(range)).toEqual([]);
	});
});
