import { describe, expect, it } from 'vitest';
import { rankCandidates } from '../src/properties/rank-candidates';

describe('rankCandidates', () => {
    it('ranks exact matches case-insensitively before other candidates', () => {
        expect(rankCandidates('POLITICS', ['politic', 'Politics', 'politics'])).toEqual([
            'Politics',
            'politics',
            'politic',
        ]);
    });

    it('includes a one-typo candidate', () => {
        expect(rankCandidates('politcs', ['politics'])).toEqual(['politics']);
    });

    it('recognizes adjacent transpositions', () => {
        expect(rankCandidates('form', ['from'])).toEqual(['from']);
    });

    it('returns no candidates outside the distance and substring thresholds', () => {
        expect(rankCandidates('zzzzzzzz', ['abcdefgh'])).toEqual([]);
    });

    it('uses max(2, floor(input length * 0.3)) as the edit-distance threshold', () => {
        expect(
            rankCandidates('abcdefghij', ['abcXYZghij', 'abcdWXYZij']),
        ).toEqual(['abcXYZghij']);
    });
});