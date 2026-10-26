import { describe, expect, it } from 'vitest';
import {
    collectValueSources,
    mergeValueSources,
    mergeValueSourcesByMaximumCount,
} from '../src/properties/value-sources';
import { formatRawValue, isEmptyPropertyValue } from '../src/properties/values';

describe('property value sources', () => {
    it('shares empty-value and display semantics without dropping false or zero', () => {
        for (const value of [null, undefined, '', []]) expect(isEmptyPropertyValue(value)).toBe(true);
        for (const value of [false, 0, ' ', {}, ['']]) expect(isEmptyPropertyValue(value)).toBe(false);
        expect(formatRawValue(['a', 'b'])).toBe('a, b');
        expect(formatRawValue(false)).toBe('false');
        expect(formatRawValue(0)).toBe('0');
    });

    it.each([mergeValueSources, mergeValueSourcesByMaximumCount])('does not mutate provenance inputs when combining counts', (merge) => {
        const source = { status: { draft: [{ note: 'A', count: 2 }] } };
        const other = { status: { draft: [{ note: 'A', count: 3 }, { note: 'B', count: 1 }] } };
        const before = structuredClone([source, other]);
        const result = merge(source, other);
        result.status.draft[0].count = 100;
        expect([source, other]).toEqual(before);
    });

    it('counts normalized tag occurrences and skips empty values', () => {
        expect(
            collectValueSources([
                {
                    note: 'Note-06',
                    frontmatter: { tags: ['#a', 'a', 'b'], status: '', empty: [], object: { value: 1 } },
                },
            ]),
        ).toEqual({
            tags: {
                a: [{ note: 'Note-06', count: 2 }],
                b: [{ note: 'Note-06', count: 1 }],
            },
            object: {
                '[object Object]': [{ note: 'Note-06', count: 1 }],
            },
        });
    });

    it('merges provenance counts by summing or retaining the maximum per note', () => {
        const clipboardSources = collectValueSources([
            { note: 'source', frontmatter: { tags: ['a', 'a', 'b'] } },
        ]);
        const targetSources = collectValueSources([
            { note: 'source', frontmatter: { tags: ['a', 'a', 'b'] } },
            { note: 'other', frontmatter: { tags: ['a'] } },
        ]);

        expect(mergeValueSources(clipboardSources, targetSources)).toEqual({
            tags: {
                a: [
                    { note: 'source', count: 4 },
                    { note: 'other', count: 1 },
                ],
                b: [{ note: 'source', count: 2 }],
            },
        });
        expect(mergeValueSourcesByMaximumCount(clipboardSources, targetSources)).toEqual({
            tags: {
                a: [
                    { note: 'source', count: 2 },
                    { note: 'other', count: 1 },
                ],
                b: [{ note: 'source', count: 1 }],
            },
        });
    });
});
