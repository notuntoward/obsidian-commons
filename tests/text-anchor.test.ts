import { describe, expect, it } from 'vitest';
import { createTextQuoteSelector, normalizeText, resolveTextQuoteSelector } from '../src/text-anchor';

describe('text anchors', () => {
    it('normalizes whitespace consistently', () => {
        expect(normalizeText('  one\n\t two   three  ')).toBe('one two three');
    });

    it('creates a quote selector with bounded context and resolves repeated text by context', () => {
        const text = 'first blue phrase; second blue phrase';
        const selector = createTextQuoteSelector(text, 26, 30);
        expect(selector).toEqual({ exact: 'blue', prefix: 'first blue phrase; second ', suffix: ' phrase' });
        expect(resolveTextQuoteSelector(text, selector)).toMatchObject({ start: 26, end: 30, exact: true });
    });

    it('uses the position hint to disambiguate otherwise identical quotes', () => {
        const text = 'blue here; blue there';
        const selector = { exact: 'blue', prefix: '', suffix: '' };
        expect(resolveTextQuoteSelector(text, selector, { positionHint: 12 })).toMatchObject({ start: 11, end: 15 });
        expect(resolveTextQuoteSelector(text, selector)).toBeNull();
    });

    it('resolves a small edit near the position hint when exact text is gone', () => {
        const selector = { exact: 'important phrase', prefix: 'an ', suffix: ' here' };
        expect(resolveTextQuoteSelector('an importent phrase here', selector, { positionHint: 3 }))
            .toMatchObject({ start: 3, end: 19, exact: false });
    });

    it('rejects invalid quote ranges and selectors', () => {
        expect(() => createTextQuoteSelector('text', -1, 2)).toThrow();
        expect(() => createTextQuoteSelector('text', 3, 2)).toThrow();
        expect(resolveTextQuoteSelector('text', { exact: '', prefix: '', suffix: '' })).toBeNull();
    });
});
