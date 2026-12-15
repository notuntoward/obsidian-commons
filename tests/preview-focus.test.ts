import { describe, expect, it } from 'vitest';
import {
    computePreviewScale,
    createPreviewFocus,
    previewLineOf,
    previewOutlinePath,
    previewUnderlinePath,
    type PreviewLine,
} from '../src/preview-focus';

function rect(left: number, top: number, right: number, bottom: number): DOMRect {
    return { left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

const lines: PreviewLine[] = [
    previewLineOf({ left: 120, top: 80, right: 300, bottom: 100 }),
    previewLineOf({ left: 96, top: 104, right: 260, bottom: 124 }),
];

function shift(lines: PreviewLine[], originLeft: number, originTop: number): PreviewLine[] {
    return lines.map((line) => previewLineOf({
        left: line.left - originLeft,
        top: line.top - originTop,
        right: line.right - originLeft,
        bottom: line.bottom - originTop,
        lineTop: line.lineTop - originTop,
        lineBottom: line.lineBottom - originTop,
    }));
}

describe('computePreviewScale', () => {
    it('fits the full width of a fixed-layout target', () => {
        expect(computePreviewScale({ lines, fontPx: 9 }, {
            minReadablePx: 18, viewportWidth: 204, fitWholeWidth: true,
        })).toBeCloseTo(0.9);
    });

    it('fits a non-text region by both width and height', () => {
        expect(computePreviewScale({ lines, fontPx: null }, {
            minReadablePx: 12, viewportWidth: 612, viewportHeight: 88,
        })).toBeCloseTo(1.8);
    });
});

describe('createPreviewFocus', () => {
    it('draws the outline in the overlay-local space anchored at the target origin', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        const origin = rect(40, 64, 700, 84);
        const focus = createPreviewFocus(host);
        focus.paint(lines, { targetRect: origin, underline: true });
        const local = shift(lines, origin.left, origin.top);
        const expected = `${previewUnderlinePath(local)} ${previewOutlinePath(local)}`;
        expect(host.querySelector('path')?.getAttribute('d')).toBe(expected);
        focus.remove();
        host.remove();
    });

    it('joins wrapped lines into one continuous outline', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        const origin = rect(0, 0, 800, 20);
        const focus = createPreviewFocus(host);
        focus.paint(lines, { targetRect: origin, underline: false });
        const d = host.querySelector('path')?.getAttribute('d') ?? '';
        // One outer boundary for both lines, not one subpath per line.
        expect((d.match(/Z/g) ?? []).length).toBe(1);
        expect(d.indexOf('M')).toBe(0);
        focus.remove();
        host.remove();
    });

    it('keeps the underline below the final line', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        const origin = rect(0, 0, 800, 20);
        const focus = createPreviewFocus(host);
        focus.paint(lines, { targetRect: origin, underline: true });
        const d = host.querySelector('path')?.getAttribute('d') ?? '';
        expect(d.startsWith(previewUnderlinePath(shift(lines, 0, 0)))).toBe(true);
        focus.remove();
        host.remove();
    });
});
