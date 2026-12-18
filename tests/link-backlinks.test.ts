import { describe, expect, it } from 'vitest';
import { MockApp, MockTFile } from '../src/testing/obsidian-mock';
import { collectLinkOccurrences } from '../src/links';

describe('cached link occurrences', () => {
    it('preserves source order and counts duplicate links across links and embeds', () => {
        const app = new MockApp();
        const target = new MockTFile('target.html', 'target');
        const source = new MockTFile('source.md', 'source');
        Reflect.set(app.metadataCache, 'getFileCache', () => ({
            links: [
                { link: 'target.html#q=shared', displayText: 'same', position: { start: { offset: 20 } } },
                { link: 'target.html#q=shared', displayText: 'same', position: { start: { offset: 5 } } },
            ],
            embeds: [
                { link: 'target.html#q=shared', displayText: 'same', position: { start: { offset: 12 } } },
            ],
        }));
        Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => target);

        const occurrences = collectLinkOccurrences(app as never, [source as never]);

        expect(occurrences.map(({ occurrence, matchCount, subpath }) => ({
            occurrence, matchCount, subpath,
        }))).toEqual([
            { occurrence: 0, matchCount: 3, subpath: '#q=shared' },
            { occurrence: 1, matchCount: 3, subpath: '#q=shared' },
            { occurrence: 2, matchCount: 3, subpath: '#q=shared' },
        ]);
        expect(occurrences.every(({ destination }) => destination?.path === target.path)).toBe(true);
    });
});
