import { describe, expect, it } from 'vitest';
import { centerAxisDelta, centerScrollDelta, centerScrollRect } from '../src/geometry';

describe('preview scroll centering', () => {
    it('centers inside the client viewport rather than behind scrollbars and borders', () => {
        const scroller = document.createElement('div');
        scroller.getBoundingClientRect = () => new DOMRect(10, 20, 500, 400);
        Object.defineProperties(scroller, {
            clientWidth: { value: 480 }, clientHeight: { value: 380 },
            clientLeft: { value: 2 }, clientTop: { value: 2 },
        });
        expect(centerScrollRect(scroller, { left: 152, top: 112, right: 352, bottom: 312 }))
            .toEqual({ dx: 0, dy: 0 });
    });
    it('centers a target on each axis', () => {
        expect(centerAxisDelta(100, 40, 0, 400)).toBe(-80);
        expect(centerAxisDelta(500, 20, 100, 200)).toBe(310);
    });

    it('centers horizontally and vertically by default', () => {
        const delta = centerScrollDelta(
            { left: 900, top: 500, right: 1000, bottom: 520 },
            { left: 0, top: 0, right: 400, bottom: 300 },
        );
        expect(delta).toEqual({ dx: 750, dy: 360 });
    });

    it('can leave horizontal position alone', () => {
        const delta = centerScrollDelta(
            { left: 900, top: 500, right: 1000, bottom: 520 },
            { left: 0, top: 0, right: 400, bottom: 300 },
            { horizontal: false },
        );
        expect(delta).toEqual({ dx: 0, dy: 360 });
    });
});
