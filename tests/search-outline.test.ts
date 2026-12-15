import { describe, expect, it } from 'vitest';
import { createOutlineOverlay } from '../src/search';

function rect(left: number, top: number, right: number, bottom: number): DOMRect {
    return { left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

describe('linked-target outline overlay', () => {
    it('paints a halo under the ink with identical geometry and clears both', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(100, 200, 600, 800);
        const overlay = createOutlineOverlay(host);
        overlay.paint([rect(120, 220, 200, 240)], host);
        const halo = host.querySelector('.commons-target-outline-halo');
        const ink = host.querySelector('.commons-target-outline');
        expect(halo?.getAttribute('d')).toBeTruthy();
        expect(ink?.getAttribute('d')).toBe(halo?.getAttribute('d'));
        expect(
            Array.from(host.querySelectorAll('path')).map((path) => path.classList.contains('commons-target-outline-halo')),
        ).toEqual([true, false]);
        expect(host.querySelector('svg')?.getAttribute('width')).not.toBeNull();
        overlay.clear();
        expect(host.querySelector('path')).toBeNull();
        overlay.remove();
        expect(host.querySelector('svg')).toBeNull();
        host.remove();
    });
});
