import { describe, expect, it } from 'vitest';
import {
    computePreviewScale,
    createPreviewFocus,
    createPreviewPathHeader,
    flashPreviewFocus,
    LINK_FLASH_CLASS,
    LINK_FLASH_DURATION,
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
    it('joins justified PDF tokens across word spaces on a single baseline', () => {
        expect(previewOutlinePath([
            previewLineOf({ left: 20, top: 30, right: 68, bottom: 46 }),
            previewLineOf({ left: 76, top: 30, right: 110, bottom: 46 }),
        ])).toBe(previewOutlinePath([
            previewLineOf({ left: 20, top: 30, right: 110, bottom: 46 }),
        ]));
    });
    it('merges adjacent PDF tokens on the same baseline before tracing the boundary', () => {
        const split = [
            previewLineOf({ left: 20, top: 30, right: 68, bottom: 46 }),
            previewLineOf({ left: 68, top: 32, right: 110, bottom: 46 }),
        ];
        expect(previewOutlinePath(split)).toBe(previewOutlinePath([
            previewLineOf({ left: 20, top: 30, right: 110, bottom: 46 }),
        ]));
    });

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

    it('keeps a single outline layer when repainted through a fresh focus handle', () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        createPreviewFocus(host).paint(lines, { targetRect: rect(0, 0, 800, 20) });
        createPreviewFocus(host).paint(lines, { targetRect: rect(0, 0, 800, 20) });
        expect(host.querySelectorAll('.commons-target-outline-layer')).toHaveLength(1);
        expect(host.querySelectorAll('.commons-target-outline')).toHaveLength(1);
        host.remove();
    });

    it('cancels ancestor CSS zoom on the outline without an explicit coordinateScale', () => {
        const zoomed = document.createElement('div');
        zoomed.style.setProperty('zoom', '1.5');
        document.body.appendChild(zoomed);
        const host = document.createElement('div');
        zoomed.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        createPreviewFocus(host).paint(lines, { targetRect: rect(0, 0, 800, 20) });
        const layer = host.querySelector<HTMLElement>('.commons-target-outline-layer');
        const applied = Number.parseFloat((layer?.style.getPropertyValue('zoom') || layer?.style.zoom || '').replace('%', ''));
        expect(applied).toBeCloseTo(100 / 1.5);
        zoomed.remove();
    });
});

describe('flashPreviewFocus', () => {
    function paintedFocus() {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.getBoundingClientRect = () => rect(0, 0, 800, 600);
        const focus = createPreviewFocus(host);
        focus.paint(lines, { targetRect: rect(0, 0, 800, 600) });
        const calls: { keyframes: Keyframe[]; options: KeyframeAnimationOptions; animation: { onfinish: (() => void) | null; oncancel: (() => void) | null; cancel: () => void } }[] = [];
        (focus.element as unknown as { animate: unknown }).animate = (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
            const animation = { onfinish: null as (() => void) | null, oncancel: null as (() => void) | null, cancel: () => animation.oncancel?.() };
            calls.push({ keyframes, options, animation });
            return animation;
        };
        return { host, focus, calls };
    }

    it('fills the outline yellow, holds, fades over the shared duration and removes itself', () => {
        const { host, focus, calls } = paintedFocus();
        let finished = 0;
        const flashed = focus.element!;
        expect(flashPreviewFocus(focus, { classes: ['consumer-flash'], onFinish: () => finished++ })).not.toBeNull();
        expect(flashed.classList.contains(LINK_FLASH_CLASS)).toBe(true);
        expect(flashed.classList.contains('consumer-flash')).toBe(true);
        expect(document.querySelector('style[data-commons-link-flash]')?.textContent).toContain('rgba(255, 208, 0, 0.35)');
        expect(calls[0].options).toMatchObject({ duration: LINK_FLASH_DURATION, fill: 'forwards' });
        expect(calls[0].keyframes.map((frame) => [frame.opacity, frame.offset])).toEqual([[1, 0], [1, 0.7], [0, 1]]);
        calls[0].animation.onfinish?.();
        expect(flashed.isConnected).toBe(false);
        expect(finished).toBe(1);
        host.remove();
    });

    it('cleanup removes the flash without reporting a finish', () => {
        const { host, focus, calls } = paintedFocus();
        let finished = 0;
        const flashed = focus.element!;
        flashPreviewFocus(focus, { onFinish: () => finished++ })!();
        expect(flashed.isConnected).toBe(false);
        calls[0].animation.onfinish?.();
        expect(finished).toBe(0);
        host.remove();
    });
});

describe('createPreviewPathHeader', () => {
    it('shows the path without a button when no open action is given', () => {
        const content = document.createElement('div');
        document.body.appendChild(content);
        const { header, label, button } = createPreviewPathHeader(content, 'sample.pdf');
        expect(header.classList.contains('commons-preview-path')).toBe(true);
        expect(label.textContent).toBe('sample.pdf');
        expect(button).toBeNull();
        expect(content.firstElementChild).toBe(header);
        header.remove();
        content.remove();
    });

    it('adds a shared open button that opens the target without bubbling', () => {
        const content = document.createElement('div');
        document.body.appendChild(content);
        const opened: string[] = [];
        let bubbled = 0;
        content.addEventListener('click', () => { bubbled++; });
        const { header, button } = createPreviewPathHeader(content, 'sample.pdf', { open: () => { opened.push('opened'); } });
        expect(button?.classList.contains('commons-preview-open')).toBe(true);
        expect(button?.getAttribute('aria-label')).toBe('Open link');
        // Icon only: the header's text stays the path.
        expect(header.textContent).toBe('sample.pdf');
        button?.click();
        expect(opened).toEqual(['opened']);
        expect(bubbled).toBe(0);
        content.remove();
    });

    it('reports a rejected open through onError', async () => {
        const content = document.createElement('div');
        document.body.appendChild(content);
        const errors: unknown[] = [];
        const { button } = createPreviewPathHeader(content, 'sample.pdf', {
            open: () => Promise.reject(new Error('nope')),
            onError: (error) => { errors.push(error); },
        });
        button?.click();
        await Promise.resolve();
        await Promise.resolve();
        expect(errors).toHaveLength(1);
        expect(String(errors[0])).toContain('nope');
        content.remove();
    });
});
