import { describe, expect, it } from 'vitest';
import { buildAnnotationSubpath, parseAnnotationSubpath, renderLinkTemplate } from '../src/links';

describe('annotation links', () => {
    it('round-trips an encoded quote selector, color and occurrence', () => {
        const value = {
            type: 'quote' as const,
            quote: { exact: 'a & b = c', prefix: 'before #', suffix: ' after?' },
            color: 'pink',
            nth: 2,
        };
        expect(parseAnnotationSubpath(buildAnnotationSubpath(value))).toEqual(value);
    });

    it('round-trips persistent highlight ids and rejects malformed subpaths', () => {
        expect(parseAnnotationSubpath(buildAnnotationSubpath({ type: 'highlight', id: '00abc123', color: 'blue' })))
            .toEqual({ type: 'highlight', id: '00abc123', color: 'blue' });
        expect(parseAnnotationSubpath('#q=')).toBeNull();
        expect(parseAnnotationSubpath('#hl=one&q=two')).toBeNull();
        expect(parseAnnotationSubpath('#q=quote&t=0')).toBeNull();
    });

    it('round-trips numeric SingleFile highlight ids', () => {
        expect(parseAnnotationSubpath('#hl=1')).toEqual({ type: 'highlight', id: '1' });
        expect(buildAnnotationSubpath({ type: 'highlight', id: '12' })).toBe('#hl=12');
        expect(parseAnnotationSubpath('#hl=')).toBeNull();
        expect(() => buildAnnotationSubpath({ type: 'highlight', id: 'a&b' })).toThrow();
    });

    it('round-trips note ids and rejects mixed or malformed note subpaths', () => {
        expect(buildAnnotationSubpath({ type: 'note', id: '12' })).toBe('#note=12');
        expect(parseAnnotationSubpath('#note=12')).toEqual({ type: 'note', id: '12' });
        expect(parseAnnotationSubpath('#hl=1')).toEqual({ type: 'highlight', id: '1' });
        for (const bad of ['#note=', '#note=abc', '#note=1&note=2', '#note=1&hl=1', '#note=1&color=blue']) {
            expect(parseAnnotationSubpath(bad)).toBeNull();
        }
        expect(() => buildAnnotationSubpath({ type: 'note', id: 'x' })).toThrow(TypeError);
    });

    it('round-trips versioned area geometry and rejects ambiguous or invalid fragments', () => {
        const area = {
            type: 'area' as const, id: '1', anchor: 'hpp-area-anchor-1',
            rect: { left: -8.5, top: 12, right: 58, bottom: 72 },
            layoutWidth: 920, color: 'yellow',
        };
        const subpath = buildAnnotationSubpath(area);
        expect(subpath).toBe('#area=1&v=1&anchor=hpp-area-anchor-1&rect=-8.5%2C12%2C58%2C72&width=920&color=yellow');
        expect(parseAnnotationSubpath(subpath)).toEqual(area);
        for (const bad of [
            '#area=1&v=2&anchor=a&rect=1,2,3,4&width=920',
            '#area=1&v=1&anchor=a&rect=1,2,3,4&width=0',
            '#area=1&v=1&anchor=a&rect=3,2,1,4&width=920',
            '#area=1&v=1&anchor=a&rect=1,2,Infinity,4&width=920',
            '#area=1&v=1&anchor=a&rect=1,2,3,4&width=920&hl=1',
            '#area=1&area=2&v=1&anchor=a&rect=1,2,3,4&width=920',
        ]) expect(parseAnnotationSubpath(bad), bad).toBeNull();
        expect(() => buildAnnotationSubpath({ ...area, rect: { ...area.rect, right: -9 } })).toThrow(TypeError);
    });

    it('round-trips saved HTML ink stroke ids and rejects mixed or unsafe fragments', () => {
        expect(buildAnnotationSubpath({ type: 'ink', id: 'ink-abc-1' })).toBe('#ink=ink-abc-1');
        expect(parseAnnotationSubpath('#ink=ink-abc-1')).toEqual({ type: 'ink', id: 'ink-abc-1' });
        for (const bad of ['#ink=', '#ink=a&ink=b', '#ink=a&hl=1', '#ink=a%20b']) {
            expect(parseAnnotationSubpath(bad), bad).toBeNull();
        }
        expect(() => buildAnnotationSubpath({ type: 'ink', id: 'a&b' })).toThrow(TypeError);
    });

    it('preserves the explicit HTML drawing members rather than linking only its first stroke', () => {
        const drawing = { type: 'ink' as const, id: 'ink-a', strokes: ['ink-a', 'ink-b'] };
        expect(parseAnnotationSubpath(buildAnnotationSubpath(drawing))).toEqual(drawing);
        for (const bad of [
            '#ink=ink-a&strokes=ink-b',
            '#ink=ink-a&strokes=ink-a,ink-a',
            '#ink=ink-a&strokes=ink-a,',
            '#ink=ink-a&strokes=ink-a,unsafe%20id',
            '#ink=ink-a&strokes=ink-a&strokes=ink-b',
        ]) expect(parseAnnotationSubpath(bad), bad).toBeNull();
        expect(() => buildAnnotationSubpath({ ...drawing, strokes: ['ink-b'] })).toThrow(TypeError);
    });

    it('renders only declared template variables and rejects unknown names', () => {
        expect(renderLinkTemplate('> {{text}}\n> {{link}}', { text: 'quoted', link: '[[page.html]]' }))
            .toBe('> quoted\n> [[page.html]]');
        expect(() => renderLinkTemplate('{{missing}}', {})).toThrow('Unknown link template variable');
    });
});
