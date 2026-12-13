import { describe, expect, it } from 'vitest';
import {
    detectLinkAtCursor,
    findLinks,
    findMarkdownLinks,
    findWikiLinks,
    parseLinkDestination,
    replaceLinkPath,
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

describe('replaceLinkPath', () => {
    it.each([
        ['[[old.html#hl=1|My alias]]', 'Folder/New page.html', '[[Folder/New page.html#hl=1|My alias]]'],
        ['![[old.pdf#page=3&selection=1,2,3,4|300]]', 'Moved/Doc.pdf', '![[Moved/Doc.pdf#page=3&selection=1,2,3,4|300]]'],
        ['[[ old.md#q=a%20b&color=yellow |label ]]', 'new.md', '[[ new.md#q=a%20b&color=yellow |label ]]'],
        ['[escaped \\] label](old%20file.html#note=12 "A \\"title\\"")', 'New folder/a#b%.html', '[escaped \\] label](New%20folder/a%23b%25.html#note=12 "A \\"title\\"")'],
        ['![PDF](<old folder/a.pdf#page=2&rect=1,2,3,4> \'title\')', 'new folder/(final).pdf', '![PDF](<new%20folder/%28final%29.pdf#page=2&rect=1,2,3,4> \'title\')'],
        ['[file](old\\#name.md#Heading "title")', 'literal%20.md', '[file](literal%2520.md#Heading "title")'],
        ['[link](old.md#^block)', 'unicode/é space.md', '[link](unicode/%C3%A9%20space.md#^block)'],
    ])('changes only the path in %s', (original, path, expected) => {
        expect(replaceLinkPath(original, path)).toBe(expected);
    });

    it.each([
        ['prefix [[old]]', 'new'],
        ['[[old|one|two]]', 'new'],
        ['[[old', 'new'],
        ['[[old]]', 'new#fragment'],
        ['[[old]]', 'new|alias'],
        ['[[old]]', ' new '],
        ['[[old]]', 'new]]tail'],
        ['[x](old.md) trailing', 'new'],
        ['[x](old.md "unterminated)', 'new'],
        ['[x](old.md other)', 'new'],
        ['[x](old%ZZ.md)', 'new'],
        ['[x](https://example.test/a.md)', 'new'],
        ['[x](old.md?query=1)', 'new'],
        ['[x](old.md)', ''],
        ['[x](old.md)', 'bad\nname'],
    ])('rejects ambiguous or unsafe input %s', (original, path) => {
        expect(replaceLinkPath(original, path)).toBeUndefined();
    });
});
