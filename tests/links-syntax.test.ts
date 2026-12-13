import { describe, expect, it } from 'vitest';
import {
    detectLinkAtCursor,
    findLinks,
    findMarkdownLinks,
    findWikiLinks,
    parseLinkDestination,
} from '../src/links/syntax';

describe('findMarkdownLinks', () => {
    it('finds links and embeds in order with spans that include the ! prefix', () => {
        const spans = findMarkdownLinks('a [x](one.md) ![pic](shot.png) b');
        expect(spans.map((s) => [s.link.text, s.link.destination, s.link.isEmbed, s.start, s.end])).toEqual([
            ['x', 'one.md', false, 2, 13],
            ['pic', 'shot.png', true, 14, 30],
        ]);
    });

    it('matches empty display text', () => {
        expect(findMarkdownLinks('[](https://x.test)')[0].link.text).toBe('');
    });
});

describe('findWikiLinks', () => {
    it('uses the alias as display text and the part before the last pipe as destination', () => {
        const [span] = findWikiLinks('see [[Note#Head|alias]]');
        expect(span.link).toEqual({ text: 'alias', destination: 'Note#Head', isWiki: true, isEmbed: false });
        expect(span.start).toBe(4);
        expect(span.end).toBe(23);
    });

    it('marks wiki embeds and includes the ! in the span', () => {
        const [span] = findWikiLinks('x ![[shot.png|300]] y');
        expect(span.link.isEmbed).toBe(true);
        expect(span.link.destination).toBe('shot.png');
        expect(span.start).toBe(2);
    });

    it('ignores an unclosed wikilink', () => {
        expect(findWikiLinks('[[open only')).toEqual([]);
    });
});

describe('detectLinkAtCursor', () => {
    it('includes both edges of a span and reports the side of the midpoint', () => {
        const line = 'see [x](one.md) end';
        expect(detectLinkAtCursor(line, 4)?.start).toBe(4);
        expect(detectLinkAtCursor(line, 4)?.enteredFromLeft).toBe(true);
        expect(detectLinkAtCursor(line, 15)?.enteredFromLeft).toBe(false);
        expect(detectLinkAtCursor(line, 15)?.end).toBe(15);
        expect(detectLinkAtCursor(line, 16)).toBeNull();
    });

    it('prefers a Markdown link over a wikilink covering the same cursor', () => {
        const line = '[md](a.md) [[b]]';
        expect(detectLinkAtCursor(line, 3)?.link.isWiki).toBe(false);
        expect(detectLinkAtCursor(line, 12)?.link.isWiki).toBe(true);
    });

    it('returns null on plain text', () => {
        expect(detectLinkAtCursor('plain', 2)).toBeNull();
    });
});

describe('findLinks', () => {
    it('returns Markdown spans before wikilink spans', () => {
        const kinds = findLinks('[[w]] [m](m.md)').map((s) => s.link.isWiki);
        expect(kinds).toEqual([false, true]);
    });
});

describe('parseLinkDestination', () => {
    const md = (destination: string, isEmbed = false) => ({ text: '', destination, isWiki: false, isEmbed });
    const wiki = (destination: string) => ({ text: '', destination, isWiki: true, isEmbed: false });

    it('splits the subpath and decodes Markdown paths', () => {
        expect(parseLinkDestination(md('My%20Note.md#Heading'))).toEqual({
            linktext: 'My%20Note.md#Heading',
            path: 'My Note.md',
            subpath: '#Heading',
        });
    });

    it('removes angle brackets and a Markdown title', () => {
        expect(parseLinkDestination(md('<my shots/shot.png> "title"')).linktext).toBe('my shots/shot.png');
        expect(parseLinkDestination(md('shot.png "title"')).linktext).toBe('shot.png');
    });

    it('keeps wikilink paths as written', () => {
        expect(parseLinkDestination(wiki('My%20Note#H'))).toEqual({ linktext: 'My%20Note#H', path: 'My%20Note', subpath: '#H' });
    });

    it('tolerates a malformed percent escape', () => {
        expect(parseLinkDestination(md('bad%ZZ.md')).path).toBe('bad%ZZ.md');
    });
});
