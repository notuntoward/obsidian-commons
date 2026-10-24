import { describe, expect, it } from 'vitest';
import {
    collectValueSources,
    mergeValueSources,
    mergeValueSourcesByMaximumCount,
} from '../src/properties/value-sources';

describe('property value sources', () => {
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
