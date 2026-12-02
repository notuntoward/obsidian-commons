import { describe, it, expect } from 'vitest';
import {
    tokenize,
    classifyLiteral,
    MatchQuality,
    FieldPriority,
    compareWordMatches,
    findLiteralRanges,
    matchAllWords,
    alignFuzzyRanges,
    pruneShortRuns,
    searchItems,
    searchFiles,
} from '../src/search';
import { MockApp, MockTFile } from '../src/testing/obsidian-mock';

describe('search engine - tokenize', () => {
    it('splits camelCase and PascalCase into tokens', () => {
        expect(tokenize('fooBarBaz')).toEqual(['foo', 'bar', 'baz']);
        expect(tokenize('PerplexitySaverPlugin')).toEqual(['perplexity', 'saver', 'plugin']);
    });

    it('splits numbers and letters', () => {
        expect(tokenize('note2026version2')).toEqual(['note', '2026', 'version', '2']);
    });

    it('handles unicode and punctuation', () => {
        expect(tokenize('über-cool_note (draft)')).toEqual(['über', 'cool', 'note', 'draft']);
    });
});

describe('search engine - classifyLiteral', () => {
    const text = 'Quick Brown Fox';
    const tokens = tokenize(text); // ['quick', 'brown', 'fox']

    it('classifies WholeWord', () => {
        expect(classifyLiteral(text, tokens, 'brown')).toBe(MatchQuality.WholeWord);
    });

    it('classifies WordPrefix', () => {
        expect(classifyLiteral(text, tokens, 'bro')).toBe(MatchQuality.WordPrefix);
        expect(classifyLiteral(text, tokens, 'qui')).toBe(MatchQuality.WordPrefix);
    });

    it('classifies Substring', () => {
        expect(classifyLiteral(text, tokens, 'own')).toBe(MatchQuality.Substring);
        expect(classifyLiteral(text, tokens, 'ick')).toBe(MatchQuality.Substring);
    });

    it('returns null when no match exists', () => {
        expect(classifyLiteral(text, tokens, 'wolf')).toBeNull();
    });
});

describe('search engine - matchAllWords', () => {
    it('requires every query word, in any order, case-insensitively', () => {
        expect(matchAllWords('The Quick brown fox', 'fox quick')).toEqual([
            [4, 9],
            [16, 19],
        ]);
        expect(matchAllWords('The quick brown fox', 'fox wolf')).toBeNull();
    });

    it('highlights every occurrence and merges overlaps', () => {
        expect(matchAllWords('banana band', 'an ban')).toEqual([
            [0, 5],
            [7, 10],
        ]);
    });

    it('matches literally, not fuzzily', () => {
        expect(matchAllWords('lifespan', 'lfsp')).toBeNull();
    });

    it('returns null for an empty query', () => {
        expect(matchAllWords('anything', '   ')).toBeNull();
    });
});

describe('search engine - findLiteralRanges and alignFuzzyRanges', () => {
    it('finds literal ranges for all occurrences', () => {
        expect(findLiteralRanges('banana', 'an')).toEqual([
            [1, 3],
            [3, 5],
        ]);
    });

    it('returns original text offsets after a length-changing case fold', () => {
        expect(findLiteralRanges('İ beta and BETA', 'beta')).toEqual([[2, 6], [11, 15]]);
        expect(findLiteralRanges('İ a.b A.B', 'a.b')).toEqual([[2, 5], [6, 9]]);
        expect(findLiteralRanges('İ', 'i')).toEqual([[0, 1]]);
        expect(findLiteralRanges('😀 İ BETA', 'beta')).toEqual([[5, 9]]);
    });

    it('aligns fuzzy ranges to word boundaries where possible', () => {
        const text = 'my-important-note';
        const rawRanges: [number, number][] = [[3, 6]];
        const aligned = alignFuzzyRanges(text, rawRanges, 'imp');
        expect(aligned.length).toBeGreaterThan(0);
        expect(aligned[0][0]).toBe(3);
    });

    it('prunes short runs when minRun > 1', () => {
        const ranges: [number, number][] = [
            [0, 1],
            [5, 8],
            [10, 11],
        ];
        expect(pruneShortRuns(ranges, 2)).toEqual([[5, 8]]);
    });

    it('retains ranges if all ranges would be pruned', () => {
        const ranges: [number, number][] = [
            [0, 1],
            [5, 6],
        ];
        expect(pruneShortRuns(ranges, 2)).toEqual(ranges);
    });
});

describe('search engine - compareWordMatches', () => {
    it('ranks Title over Subtitle when match quality is equal', () => {
        const titleMatch = {
            quality: MatchQuality.WholeWord,
            fieldPriority: FieldPriority.Title,
            fuzzyScore: 0,
        };
        const subtitleMatch = {
            quality: MatchQuality.WholeWord,
            fieldPriority: FieldPriority.Subtitle,
            fuzzyScore: 0,
        };
        expect(compareWordMatches(titleMatch, subtitleMatch)).toBeGreaterThan(0);
    });

    it('ranks a stronger match over a higher-priority field', () => {
        const exactSubtitleMatch = {
            quality: MatchQuality.WholeWord,
            fieldPriority: FieldPriority.Subtitle,
            fuzzyScore: 0,
        };
        const fuzzyTitleMatch = {
            quality: MatchQuality.Fuzzy,
            fieldPriority: FieldPriority.Title,
            fuzzyScore: 0,
        };
        expect(compareWordMatches(exactSubtitleMatch, fuzzyTitleMatch)).toBeGreaterThan(0);
    });

    it('ranks WholeWord over WordPrefix and Substring within the same field', () => {
        const whole = {
            quality: MatchQuality.WholeWord,
            fieldPriority: FieldPriority.Title,
            fuzzyScore: 0,
        };
        const prefix = {
            quality: MatchQuality.WordPrefix,
            fieldPriority: FieldPriority.Title,
            fuzzyScore: 0,
        };
        const substr = {
            quality: MatchQuality.Substring,
            fieldPriority: FieldPriority.Title,
            fuzzyScore: 0,
        };
        expect(compareWordMatches(whole, prefix)).toBeGreaterThan(0);
        expect(compareWordMatches(prefix, substr)).toBeGreaterThan(0);
    });
});

describe('search engine - searchItems', () => {
    interface TestItem {
        title: string;
        subtitle?: string;
        aliases?: string[];
        recency?: number;
    }

    const items: TestItem[] = [
        {
            title: 'Meeting Notes',
            subtitle: 'work/projects/2026.md',
            aliases: ['Sync', 'Weekly'],
            recency: 10,
        },
        {
            title: 'Project Alpha Overview',
            subtitle: 'work/archive/alpha.md',
            recency: 5,
        },
        {
            title: 'General Notes',
            subtitle: 'work/meetings/notes.md',
            recency: 20,
        },
        {
            title: 'Weekly Standup',
            subtitle: 'personal/diary.md',
            recency: 30,
        },
    ];

    it('returns all items when query is empty', () => {
        const results = searchItems(items, '');
        expect(results).toHaveLength(items.length);
    });

    it('performs multi-token AND matching across fields', () => {
        const results = searchItems(items, 'meeting notes');
        const titles = results.map((r) => r.item.title);
        expect(titles).toContain('Meeting Notes');
        expect(titles).toContain('General Notes'); // matches 'Notes' in title, 'meeting' in subtitle
        expect(titles).not.toContain('Project Alpha Overview');
    });

    it('prioritizes title match over subtitle match', () => {
        const results = searchItems(items, 'meeting');
        expect(results.length).toBeGreaterThan(1);
        expect(results[0].item.title).toBe('Meeting Notes'); // title match beats 'work/meetings/notes.md' subtitle match
    });

    it('prioritizes subtitle WholeWord over title WordPrefix', () => {
        const testItems: TestItem[] = [
            { title: 'Other File', subtitle: 'folder/meet/other.md' },
            { title: 'Meeting File', subtitle: 'folder/misc/test.md' },
        ];
        const results = searchItems(testItems, 'meet');
        expect(results[0].item.title).toBe('Other File');
    });

    it('finds items by alias and sets matchedAlias', () => {
        const results = searchItems(items, 'sync');
        expect(results).toHaveLength(1);
        expect(results[0].item.title).toBe('Meeting Notes');
        expect(results[0].matchedAlias).toBe('Sync');
        expect(results[0].aliasMatches.length).toBeGreaterThan(0);
    });

    it('respects custom sort hook for tie-breaking', () => {
        // Both match 'Notes' in title
        const results = searchItems(items, 'notes', {
            sort: (a, b) => (b.item.recency ?? 0) - (a.item.recency ?? 0),
        });
        expect(results[0].item.title).toBe('General Notes'); // recency 20 > 10
        expect(results[1].item.title).toBe('Meeting Notes');
    });

    it('respects limit option', () => {
        const results = searchItems(items, 'notes', { limit: 1 });
        expect(results).toHaveLength(1);
    });
});

describe('search engine - searchFiles', () => {
    it('searches TFile array with basename, path, and frontmatter aliases', () => {
        const app = new MockApp();
        const file1 = new MockTFile('work/project/Planning.md', 'Planning');
        const file2 = new MockTFile('archive/planning/Old.md', 'Old');
        const file3 = new MockTFile('notes/Meeting.md', 'Meeting');

        app.metadataCache.setFileCache(file3 as any, {
            frontmatter: { aliases: ['Planning Sync'] },
        } as any);

        const files = [file1, file2, file3] as any;
        const results = searchFiles(app as any, files, 'Planning');

        expect(results).toHaveLength(3);
        // Basename match should be #1
        expect(results[0].item.basename).toBe('Planning');
        // Alias match should beat path match
        expect(results[1].item.basename).toBe('Meeting');
        expect(results[1].matchedAlias).toBe('Planning Sync');
        // Path match should be last
        expect(results[2].item.basename).toBe('Old');
    });
});
