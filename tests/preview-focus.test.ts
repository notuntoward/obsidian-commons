import { describe, expect, it } from 'vitest';
import {
    computePreviewScale,
    createPreviewFocus,
    previewLineOf,
    previewOutlinePath,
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
        focus.paint(lines, { targetRect: origin });
        const local = shift(lines, origin.left, origin.top);
        expect(host.querySelector('.commons-target-outline')?.getAttribute('d')).toBe(previewOutlinePath(local));
        focus.remove();
        host.remove();
    });

    it('joins wrapped lines into one continuous outline', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        const origin = rect(0, 0, 800, 20);
        const focus = createPreviewFocus(host);
        focus.paint(lines, { targetRect: origin });
        const d = host.querySelector('.commons-target-outline')?.getAttribute('d') ?? '';
        // One outer boundary for both lines, not one subpath per line.
        expect((d.match(/Z/g) ?? []).length).toBe(1);
        expect(d.indexOf('M')).toBe(0);
        focus.remove();
        host.remove();
    });

    it('paints a halo under the ink with matching geometry', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        const focus = createPreviewFocus(host);
        focus.paint(lines, { targetRect: rect(0, 0, 800, 20) });
        const halo = host.querySelector('.commons-target-outline-halo');
        const ink = host.querySelector('.commons-target-outline');
        expect(halo?.getAttribute('d')).toBeTruthy();
        expect(halo?.getAttribute('d')).toBe(ink?.getAttribute('d'));
        expect(host.querySelectorAll('path').length).toBe(2);
        focus.remove();
        host.remove();
    });

    it('pads the outline around the target lines', () => {
        const single = [lines[0]];
        const d = previewOutlinePath(single);
        // Left edge of the padded path starts at left - PAD_X.
        expect(d).toContain(String(single[0].left - 2.5));
        expect(d).toContain(String(single[0].top - 1.5));
    });
});
