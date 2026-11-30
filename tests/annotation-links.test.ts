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

    it('renders only declared template variables and rejects unknown names', () => {
        expect(renderLinkTemplate('> {{text}}\n> {{link}}', { text: 'quoted', link: '[[page.html]]' }))
            .toBe('> quoted\n> [[page.html]]');
        expect(() => renderLinkTemplate('{{missing}}', {})).toThrow('Unknown link template variable');
    });
});
