import { describe, it, expect } from 'vitest';
import { ringOrder, windowScreenRect, cyclicNeighbor, relativeDirection, directionalNeighbor, type Rect } from '../src/geometry';

const byName = (a: string, b: string) => a.localeCompare(b);
const order = (rects: Record<string, Rect>, names = Object.keys(rects).reverse()) =>
    ringOrder(names, (n) => rects[n], byName);
const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

describe('ringOrder', () => {
    it('orders a 2x2 grid clockwise: TL, TR, BR, BL', () => {
        const rects = {
            tl: r(0, 0, 10, 10),
            tr: r(10, 0, 10, 10),
            bl: r(0, 10, 10, 10),
            br: r(10, 10, 10, 10),
        };
        expect(order(rects)).toEqual(['tl', 'tr', 'br', 'bl']);
    });

    it('orders left/middle/right as a cycle l -> m -> r', () => {
        const rects = { l: r(0, 0, 10, 20), m: r(10, 0, 10, 20), r: r(20, 0, 10, 20) };
        const o = order(rects);
        expect(cyclicNeighbor(o, 'l', 1)).toBe('m');
        expect(cyclicNeighbor(o, 'm', 1)).toBe('r');
        expect(cyclicNeighbor(o, 'r', 1)).toBe('l');
        expect(cyclicNeighbor(o, 'l', -1)).toBe('r');
    });

    it('orders a column top -> middle -> bottom as a cycle', () => {
        const rects = { t: r(0, 0, 20, 10), m: r(0, 10, 20, 10), b: r(0, 20, 20, 10) };
        const o = order(rects);
        expect(cyclicNeighbor(o, 't', 1)).toBe('m');
        expect(cyclicNeighbor(o, 'm', 1)).toBe('b');
        expect(cyclicNeighbor(o, 'b', 1)).toBe('t');
    });

    it('puts edge-touching items first, then interior items (clockwise spiral)', () => {
        const rects = {
            tl: r(0, 0, 10, 10),
            tr: r(20, 0, 10, 10),
            bl: r(0, 20, 10, 10),
            br: r(20, 20, 10, 10),
            mid: r(10, 10, 10, 10),
        };
        expect(order(rects)).toEqual(['tl', 'tr', 'br', 'bl', 'mid']);
    });

    it('orders the three-window screenshot layout TL, right, BL', () => {
        const w1 = r(0, 0, 1000, 720);
        const w3 = r(0, 727, 1000, 600);
        const w2 = r(1000, 0, 1000, 1333);
        const o = ringOrder(['w3', 'w2', 'w1'], (n) => ({ w1, w2, w3 })[n as 'w1'], byName);
        expect(o).toEqual(['w1', 'w2', 'w3']);
        expect(cyclicNeighbor(o, 'w1', 1)).toBe('w2');
        expect(cyclicNeighbor(o, 'w1', -1)).toBe('w3');
    });

    it('falls back to the stable order when windows overlap heavily', () => {
        const rects = { b: r(0, 0, 100, 100), a: r(5, 5, 100, 100), c: r(300, 0, 100, 100) };
        expect(order(rects)).toEqual(['a', 'b', 'c']);
    });

    it('falls back to the stable order when a rectangle is unknown', () => {
        expect(ringOrder(['b', 'a'], (n) => (n === 'a' ? r(0, 0, 1, 1) : null), byName)).toEqual(['a', 'b']);
    });

    it('reads window screen rectangles', () => {
        expect(
            windowScreenRect({ screenX: 1, screenY: 2, outerWidth: 3, outerHeight: 4 } as unknown as Window),
        ).toEqual(r(1, 2, 3, 4));
        expect(windowScreenRect({} as Window)).toBeNull();
        expect(windowScreenRect(undefined)).toBeNull();
    });
});

describe('relativeDirection', () => {
    const ref = r(100, 100, 100, 100);

    it('names the side of the reference by the dominant axis between centres', () => {
        expect(relativeDirection(r(100, 0, 100, 100), ref)).toBe('above');
        expect(relativeDirection(r(100, 200, 100, 100), ref)).toBe('below');
        expect(relativeDirection(r(0, 100, 100, 100), ref)).toBe('left');
        expect(relativeDirection(r(200, 100, 100, 100), ref)).toBe('right');
    });

    it('prefers the vertical axis on a tie and the dominant axis for diagonals', () => {
        expect(relativeDirection(r(200, 200, 100, 100), ref)).toBe('below');
        expect(relativeDirection(r(300, 150, 100, 100), ref)).toBe('right');
        expect(relativeDirection(r(120, 0, 100, 100), ref)).toBe('above');
    });

    it('is null when either rectangle is unknown', () => {
        expect(relativeDirection(null, ref)).toBeNull();
        expect(relativeDirection(ref, null)).toBeNull();
        expect(relativeDirection(null, null)).toBeNull();
    });
});

describe('directionalNeighbor', () => {
    // A two-column page: an article column on the left and an infobox on the right
    // whose bottom row holds several inline links.
    const rects: Record<string, Rect> = {
        intro: r(0, 0, 700, 40),
        para1: r(0, 50, 380, 120),
        para2: r(0, 180, 380, 80),
        boxTitle: r(400, 50, 300, 30),
        boxRow: r(400, 160, 300, 24),
        linkA: r(400, 200, 90, 20),
        linkB: r(500, 200, 90, 20),
        linkC: r(600, 200, 90, 20),
        footer: r(0, 300, 700, 40),
    };
    const names = Object.keys(rects);
    const go = (from: string, direction: 'left' | 'right' | 'above' | 'below') =>
        directionalNeighbor(names, (n) => rects[n], from, direction);

    it('moves horizontally between columns to the aligned item, not by document order', () => {
        expect(go('boxRow', 'left')).toBe('para2');
        expect(go('boxTitle', 'left')).toBe('para1');
        expect(go('para1', 'right')).toBe('boxTitle');
    });

    it('moves left and right within a row and leaves the row downward', () => {
        expect(go('linkA', 'right')).toBe('linkB');
        expect(go('linkB', 'right')).toBe('linkC');
        expect(go('linkC', 'left')).toBe('linkB');
        expect(go('linkB', 'below')).toBe('footer');
        expect(go('linkC', 'above')).toBe('boxRow');
    });

    it('prefers the vertically aligned column when moving up and down', () => {
        expect(go('boxTitle', 'below')).toBe('boxRow');
        expect(go('para1', 'below')).toBe('para2');
        expect(go('para1', 'above')).toBe('intro');
    });

    it('does not move to a container or an item behind the current one', () => {
        const nested: Record<string, Rect> = { outer: r(0, 0, 200, 200), inner: r(20, 20, 100, 40) };
        const keys = Object.keys(nested);
        expect(directionalNeighbor(keys, (n) => nested[n], 'inner', 'below')).toBeNull();
        expect(directionalNeighbor(keys, (n) => nested[n], 'inner', 'left')).toBeNull();
    });

    it('returns null at an edge or when the current rectangle is unknown', () => {
        expect(go('linkA', 'left')).toBe('para2');
        expect(go('footer', 'below')).toBeNull();
        expect(go('intro', 'above')).toBeNull();
        expect(directionalNeighbor(names, () => null, 'intro', 'below')).toBeNull();
    });
});
