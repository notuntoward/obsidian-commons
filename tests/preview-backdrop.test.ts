import { afterEach, describe, expect, it, vi } from 'vitest';
import { outlineSchemeFor, PREVIEW_OUTLINE_HALO, PREVIEW_OUTLINE_INK } from '../src/preview-focus/backdrop';

function stubComputedStyle(doc: Document, backgrounds: Map<Element, string>, rootScheme = ''): void {
    vi.spyOn(doc.defaultView as unknown as Window, 'getComputedStyle').mockImplementation(((element: Element) => ({
        backgroundColor: backgrounds.get(element) ?? 'rgba(0, 0, 0, 0)',
        colorScheme: element === doc.documentElement ? rootScheme : '',
    })) as unknown as typeof window.getComputedStyle);
}

afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('outlineSchemeFor', () => {
    it('picks a light scheme behind a light opaque ancestor', () => {
        const host = document.createElement('div');
        const child = document.createElement('span');
        host.appendChild(child);
        document.body.appendChild(host);
        stubComputedStyle(document, new Map([[host, 'rgb(250, 250, 250)']]));
        expect(outlineSchemeFor(document, child)).toBe('light');
    });

    it('picks a dark scheme behind a dark opaque ancestor', () => {
        const host = document.createElement('div');
        const child = document.createElement('span');
        host.appendChild(child);
        document.body.appendChild(host);
        stubComputedStyle(document, new Map([[host, 'rgb(18, 18, 18)']]));
        expect(outlineSchemeFor(document, child)).toBe('dark');
    });

    it('skips transparent ancestors', () => {
        const outer = document.createElement('div');
        const inner = document.createElement('div');
        const child = document.createElement('span');
        inner.appendChild(child);
        outer.appendChild(inner);
        document.body.appendChild(outer);
        stubComputedStyle(document, new Map([
            [inner, 'rgba(0, 0, 0, 0)'],
            [outer, 'rgb(30, 30, 30)'],
        ]));
        expect(outlineSchemeFor(document, child)).toBe('dark');
    });

    it('honours the root color-scheme when no ancestor paints a background', () => {
        const child = document.createElement('div');
        document.body.appendChild(child);
        stubComputedStyle(document, new Map(), 'dark');
        expect(outlineSchemeFor(document, child)).toBe('dark');
    });

    it('defaults to light when nothing is knowable', () => {
        const child = document.createElement('div');
        document.body.appendChild(child);
        stubComputedStyle(document, new Map(), 'normal');
        expect(outlineSchemeFor(document, child)).toBe('light');
    });

    it('exposes paired ink/halo colors', () => {
        expect(PREVIEW_OUTLINE_INK.light).not.toBe(PREVIEW_OUTLINE_INK.dark);
        expect(PREVIEW_OUTLINE_HALO.light).not.toBe(PREVIEW_OUTLINE_HALO.dark);
    });
});
