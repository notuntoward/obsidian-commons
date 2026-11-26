import { describe, expect, it } from 'vitest';
import { deepMerge, findPropertyKey, findScalarConflicts, mergeArrays, unionFrontmatter } from '../src/properties/merge';
import type { VaultMetadataCatalog } from '../src/properties/catalog';

describe('mergeArrays', () => {
    it('keeps destination order, appends new source items and removes duplicates', () => {
        expect(mergeArrays(['a', 'a', 'b', 'c'], ['b', 'c', 'd'])).toEqual(['b', 'c', 'd', 'a']);
    });

    it('compares objects by value', () => {
        expect(mergeArrays([{ x: 1 }, { x: 2 }], [{ x: 2 }])).toEqual([{ x: 2 }, { x: 1 }]);
    });

    it("treats #a and a as the same tag only for tag properties", () => {
        expect(mergeArrays(['#a', 'b'], ['a', 'c'], 'tags')).toEqual(['a', 'c', 'b']);
        expect(mergeArrays(['#1 result'], ['#2 result'], 'aliases')).toEqual(['#2 result', '#1 result']);
    });
});

describe('mergeArrays tag case', () => {
    it('treats tags that differ only in case as one tag, keeping the first spelling', () => {
        expect(mergeArrays(['Project', 'new'], ['project'], 'tags')).toEqual(['project', 'new']);
        expect(mergeArrays(['Alpha'], ['alpha'], 'related')).toEqual(['alpha', 'Alpha']);
    });
});

describe('deepMerge', () => {
    it('keeps the other value when one side is empty', () => {
        expect(deepMerge('', 'dest')).toBe('dest');
        expect(deepMerge(['src'], [])).toEqual(['src']);
    });

    it('unions lists and merges objects field by field', () => {
        expect(deepMerge(['a', 'b'], ['b', 'c'])).toEqual(['b', 'c', 'a']);
        expect(deepMerge({ a: { x: 1 } }, { a: { y: 2 } })).toEqual({ a: { x: 1, y: 2 } });
    });

    it('takes the source scalar over a destination scalar', () => {
        expect(deepMerge('src', 'dest')).toBe('src');
    });

    it('adds a single value to a list instead of replacing the list', () => {
        expect(deepMerge('[[C]]', ['[[A]]', '[[B]]'])).toEqual(['[[A]]', '[[B]]', '[[C]]']);
        expect(deepMerge(['a'], 'dest')).toEqual(['dest', 'a']);
        expect(deepMerge('#x', ['y'], 'tags')).toEqual(['y', 'x']);
    });
});

describe('unionFrontmatter', () => {
    it('unions lists, keeps equal scalars and ignores empty values', () => {
        expect(unionFrontmatter([
            { tags: ['a'], status: 'draft', empty: '' },
            { tags: ['#b', 'a'], status: 'draft', empty: [] },
        ])).toEqual({ tags: ['a', 'b'], status: 'draft' });
    });

    it('keeps the first scalar, or gathers every distinct value as candidates', () => {
        const inputs = [{ status: 'draft' }, { status: 'final' }, { status: 'draft' }];
        expect(unionFrontmatter(inputs)).toEqual({ status: 'draft' });
        expect(unionFrontmatter(inputs, { gatherConflicts: true })).toEqual({ status: ['draft', 'final'] });
    });

    it('does not strip # from values of properties other than tags', () => {
        expect(unionFrontmatter([{ aliases: ['#1 result'] }, { aliases: ['other'] }])).toEqual({ aliases: ['#1 result', 'other'] });
    });
});

describe('property name case', () => {
    it('finds a property key regardless of case, preferring an exact match', () => {
        expect(findPropertyKey({ Tags: ['a'] }, 'tags')).toBe('Tags');
        expect(findPropertyKey({ Tags: ['a'], tags: ['b'] }, 'tags')).toBe('tags');
        expect(findPropertyKey({ title: 'x' }, 'author')).toBeUndefined();
    });

    it('unions properties whose names differ only in case under the first spelling', () => {
        expect(unionFrontmatter([{ Tags: ['a'] }, { tags: ['b'], Author: 'x' }, { author: 'y' }], { gatherConflicts: true })).toEqual({
            Tags: ['a', 'b'],
            Author: ['x', 'y'],
        });
    });
});

describe('findScalarConflicts', () => {
    const catalog: VaultMetadataCatalog = {
        properties: [{ name: 'related', kinds: ['string-list'], values: [] }],
        tags: [],
    };

    it('reports gathered candidates only for properties that are not lists', () => {
        const union = unionFrontmatter([
            { status: 'draft', related: '[[A]]', tags: ['a'] },
            { status: 'final', related: '[[B]]', tags: ['b'] },
        ], { gatherConflicts: true });
        expect(findScalarConflicts(catalog, union)).toEqual({ status: ['draft', 'final'] });
    });
});
