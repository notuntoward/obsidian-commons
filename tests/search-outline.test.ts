import { describe, expect, it } from 'vitest';
import { createOutlineOverlay } from '../src/search';

function rect(left: number, top: number, right: number, bottom: number): DOMRect {
    return { left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

describe('linked-target outline overlay', () => {
    it('paints merged client-space boxes into the host and clears them', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(100, 200, 600, 800);
        const overlay = createOutlineOverlay(host);
        overlay.paint([rect(120, 220, 200, 240)], host);
        const path = host.querySelector('path');
        expect(path?.getAttribute('class')).toBe('commons-target-outline');
        expect(path?.getAttribute('d')).toContain('M');
        expect(host.querySelector('svg')?.getAttribute('width')).not.toBeNull();
        overlay.clear();
        expect(host.querySelector('path')).toBeNull();
        overlay.remove();
        expect(host.querySelector('svg')).toBeNull();
        host.remove();
    });
});
