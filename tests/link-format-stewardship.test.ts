import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { findMarkdownLinks, replaceLinkPath } from '../src/links';
import { parseYouTubeUrl } from '../src/youtube/links';

type FormatExample =
    | { kind: 'path-rewrite'; id: string; original: string; replacementPath: string; expected: string }
    | { kind: 'youtube'; id: string; original: string; url: string; expected: { videoId: string; seconds: number | null } }
    | { kind: 'zotero-uri'; id: string; original: string; url: string; expected: { protocol: string; host: string; pathname: string } };

const root = path.resolve(__dirname, '..');
const requiredFormats = ['markdown', 'markdown-embed', 'wiki', 'wiki-embed', 'heading', 'block',
    'html-highlight', 'html-quote', 'html-note', 'html-area', 'pdf-selection', 'pdf-rectangle', 'pdf-annotated-rectangle', 'pdf-annotation', 'pdf-note',
    'youtube-timestamp', 'zotero-uri'];

function syntaxOffenders(file: string, text: string): string[] {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const offenders: string[] = [];
    const names = /^(findMarkdownLinks|findWikiLinks|findLinks|detectMarkdownLinkAtCursor|detectWikiLinkAtCursor|detectLinkAtCursor|parseLinkDestination|replaceLinkPath)$/;
    const visit = (node: ts.Node): void => {
        if (ts.isFunctionDeclaration(node) && node.name && names.test(node.name.text)) offenders.push(node.name.text);
        if (ts.isRegularExpressionLiteral(node)) {
            const pattern = node.text;
            if (pattern.includes('\\[\\[') || (pattern.includes('\\[') && pattern.includes('\\]') && pattern.includes('\\('))) {
                offenders.push(pattern);
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return offenders;
}

function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? sourceFiles(full) : full.endsWith('.ts') ? [full] : [];
    });
}

describe('link format stewardship', () => {
    it('executes each registered format with its appropriate parser or rewriter', () => {
        const examples = JSON.parse(readFileSync(path.join(root, 'src/links/formats.json'), 'utf8')) as FormatExample[];
        expect(new Set(examples.map((example) => example.id)).size).toBe(examples.length);
        expect(examples.map((example) => example.id)).toEqual(expect.arrayContaining(requiredFormats));
        expect(examples.find((example) => example.id === 'youtube-timestamp')?.kind).toBe('youtube');
        expect(examples.find((example) => example.id === 'zotero-uri')?.kind).toBe('zotero-uri');
        for (const example of examples) {
            if (example.kind === 'path-rewrite') {
                expect(replaceLinkPath(example.original, example.replacementPath), example.id).toBe(example.expected);
            } else if (example.kind === 'youtube' || example.kind === 'zotero-uri') {
                const links = findMarkdownLinks(example.original);
                expect(links, example.id).toHaveLength(1);
                expect(links[0].link.destination, example.id).toBe(example.url);
                expect(replaceLinkPath(example.original, 'replacement.md'), example.id).toBeUndefined();
                if (example.kind === 'youtube') {
                    expect(parseYouTubeUrl(example.url), example.id).toEqual(example.expected);
                } else {
                    const url = new URL(example.url);
                    expect({ protocol: url.protocol, host: url.host, pathname: url.pathname }, example.id).toEqual(example.expected);
                }
            } else {
                throw new Error('Unknown link format kind');
            }
        }
    });

    it('guards known syntax-parser names and literal regex shapes outside syntax.ts', () => {
        expect(syntaxOffenders('example.ts', String.raw`function findWikiLinks() {} const wiki = /\[\[.*\]\]/; const md = /\[.*\]\(.*\)/;`)).toHaveLength(3);
        const offenders = sourceFiles(path.join(root, 'src'))
            .filter((file) => !file.endsWith(path.join('links', 'syntax.ts')) && !file.includes(`${path.sep}testing${path.sep}`))
            .flatMap((file) => syntaxOffenders(file, readFileSync(file, 'utf8')).map((offender) => `${path.relative(root, file)}: ${offender}`));
        // Existing YouTube-specific parsers are exact, tracked legacy exceptions.
        expect(offenders.sort()).toEqual([
            path.join('src', 'youtube', 'links.ts') + ': ' + String.raw`/\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g`,
            path.join('src', 'youtube', 'transcript-timing.ts') + ': ' + String.raw`/^(\s*)\[[^\]]+\]\([^)]*\)(.*)$/`,
        ].sort());
    });
});
