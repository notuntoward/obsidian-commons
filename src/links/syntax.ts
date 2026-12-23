// Link and embed syntax in a single line of Markdown source. Pure string
// parsing: destinations are not resolved to vault files. Consumers resolve,
// classify and act on the results; the parsing itself lives only here so
// Markdown and wikilink handling cannot drift between plugins.

/** A link or embed as written: `text` is the display text, `destination` the target before any alias. */
export interface LinkSyntax {
    text: string;
    destination: string;
    isWiki: boolean;
    isEmbed: boolean;
}

/** A link or embed with its column span in the line; `end` is exclusive for the span and inclusive for cursor hits. */
export interface LinkSpan {
    link: LinkSyntax;
    start: number;
    end: number;
}

/** The link or embed under the cursor, with which side of its midpoint the cursor is on. */
export interface LinkAtCursor extends LinkSpan {
    enteredFromLeft: boolean;
}

/** The parts of a destination: the target without angle brackets, the path (decoded for Markdown) and the `#` subpath. */
export interface LinkDestinationParts {
    linktext: string;
    path: string;
    subpath: string;
}

const MARKDOWN_LINK = /(!?)\[([^\]]*)\]\(([^)]+)\)/g;

/** Markdown links and embeds in `line`, in order. Empty display text (`[](url)`) is matched. */
export function findMarkdownLinks(line: string): LinkSpan[] {
    const spans: LinkSpan[] = [];
    for (const match of line.matchAll(MARKDOWN_LINK)) {
        const start = match.index ?? 0;
        spans.push({
            link: { text: match[2], destination: match[3], isWiki: false, isEmbed: match[1] === '!' },
            start,
            end: start + match[0].length,
        });
    }
    return spans;
}

/** Wikilinks and wiki embeds in `line`, in order. The alias (after the last `|`) is the display text. */
export function findWikiLinks(line: string): LinkSpan[] {
    const spans: LinkSpan[] = [];
    let searchFrom = 0;
    while (true) {
        const openIndex = line.indexOf('[[', searchFrom);
        if (openIndex === -1) break;
        const closeIndex = line.indexOf(']]', openIndex);
        if (closeIndex === -1) break;
        const isEmbed = openIndex > 0 && line.charAt(openIndex - 1) === '!';
        const start = isEmbed ? openIndex - 1 : openIndex;
        const inner = line.substring(openIndex + 2, closeIndex);
        const pipe = inner.lastIndexOf('|');
        const destination = (pipe === -1 ? inner : inner.substring(0, pipe)).trim();
        const text = pipe === -1 ? destination : inner.substring(pipe + 1).trim();
        spans.push({ link: { text, destination, isWiki: true, isEmbed }, start, end: closeIndex + 2 });
        searchFrom = closeIndex + 2;
    }
    return spans;
}

/** Every Markdown and wikilink span in `line`: Markdown first, then wikilinks, each in order. */
export function findLinks(line: string): LinkSpan[] {
    return [...findMarkdownLinks(line), ...findWikiLinks(line)];
}

export function getEmbedWidth(link: LinkSyntax): number | null {
    const match = /^(\d+)(?:x\d+)?$/.exec(link.text.slice(link.text.lastIndexOf('|') + 1));
    const width = match ? Number(match[1]) : 0;
    return width > 0 && Number.isFinite(width) ? width : null;
}

/** Set a native embed display width without changing its crop or HTML capture layout. */
export function setEmbedWidth(source: string, width: number | null): string {
    if (width !== null && (!Number.isSafeInteger(width) || width <= 0)) throw new Error('Embed width must be a positive whole number.');
    const spans = findLinks(source);
    const span = spans[0];
    if (spans.length !== 1 || !span?.link.isEmbed || span.start !== 0 || span.end !== source.length) {
        throw new Error('The selected source is not a single Markdown embed.');
    }
    const parts = parseLinkDestination(span.link);
    if (parts.path.toLowerCase().endsWith('.pdf')) {
        const destination = span.link.destination.replace(parts.linktext,
            parts.linktext.replace(/([#&])width=\d+(?:\.\d+)?(&|$)/, (_match, prefix: string, next: string) => next ? prefix : ''));
        if (destination !== span.link.destination) {
            const start = span.link.isWiki ? source.indexOf(span.link.destination, 3) : source.indexOf('](') + 2;
            source = source.slice(0, start) + destination + source.slice(start + span.link.destination.length);
        }
    }
    if (span.link.isWiki) {
        const pipe = source.lastIndexOf('|');
        const target = pipe < 0 ? source.slice(0, -2) : source.slice(0, pipe);
        const alias = pipe < 0 ? '' : source.slice(pipe + 1, -2);
        return width === null
            ? target + (alias && !/^\d+(?:x\d+)?$/.test(alias) ? `|${alias}` : '') + ']]'
            : `${target}|${width}]]`;
    }
    const end = source.indexOf(']');
    const label = source.slice(2, end).replace(/\|\d+(?:x\d+)?$/, '');
    return `![${label}${width === null ? '' : `|${width}`}${source.slice(end)}`;
}

function coveringSpan(spans: LinkSpan[], cursorCh: number): LinkAtCursor | null {
    for (const span of spans) {
        if (cursorCh >= span.start && cursorCh <= span.end) {
            return { ...span, enteredFromLeft: cursorCh <= (span.start + span.end) / 2 };
        }
    }
    return null;
}

/** The Markdown link or embed covering `cursorCh`, or null. */
export function detectMarkdownLinkAtCursor(line: string, cursorCh: number): LinkAtCursor | null {
    return coveringSpan(findMarkdownLinks(line), cursorCh);
}

/** The wikilink or wiki embed covering `cursorCh`, or null. */
export function detectWikiLinkAtCursor(line: string, cursorCh: number): LinkAtCursor | null {
    return coveringSpan(findWikiLinks(line), cursorCh);
}

/**
 * The link or embed covering `cursorCh`, or null. A Markdown link takes precedence
 * over a wikilink that also covers the cursor. Embeds are included (`isEmbed`).
 */
export function detectLinkAtCursor(line: string, cursorCh: number): LinkAtCursor | null {
    return detectMarkdownLinkAtCursor(line, cursorCh) ?? detectWikiLinkAtCursor(line, cursorCh);
}

function safeDecode(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

/**
 * Split a link destination into its target and subpath. Angle brackets and a
 * Markdown title (`<a b.md> "title"`) are removed. Markdown paths are
 * percent-decoded; wikilink paths are used as written.
 */
export function parseLinkDestination(link: LinkSyntax): LinkDestinationParts {
    let linktext = link.destination.trim();
    const bracketed = /^<([^>]*)>(?:\s+"[^"]*")?$/.exec(linktext);
    if (bracketed) linktext = bracketed[1].trim();
    else if (!link.isWiki) linktext = linktext.replace(/\s+"[^"]*"$/, '').trim();
    const hash = linktext.indexOf('#');
    const path = hash === -1 ? linktext : linktext.slice(0, hash);
    const subpath = hash === -1 ? '' : linktext.slice(hash);
    return { linktext, path: link.isWiki ? path : safeDecode(path), subpath };
}

interface PathRange {
    start: number;
    end: number;
    wiki: boolean;
}

function wikiPathRange(original: string, start: number): PathRange | undefined {
    if (!original.endsWith(']]')) return;
    const innerStart = start + 2;
    const inner = original.slice(innerStart, -2);
    if (['[', ']', '\\'].some((char) => inner.includes(char)) || (inner.match(/\|/g)?.length ?? 0) > 1) return;
    const pipe = inner.indexOf('|');
    const target = pipe < 0 ? inner : inner.slice(0, pipe);
    const hash = target.indexOf('#');
    const rawPath = hash < 0 ? target : target.slice(0, hash);
    const leading = rawPath.length - rawPath.trimStart().length;
    const trailing = rawPath.trimEnd().length;
    if (leading >= trailing) return;
    return { start: innerStart + leading, end: innerStart + trailing, wiki: true };
}

function markdownPathRange(original: string, start: number): PathRange | undefined {
    if (original[start] !== '[' || !original.endsWith(')')) return;
    let cursor = start + 1;
    for (; cursor < original.length; cursor++) {
        if (original[cursor] === '\\') {
            if (++cursor >= original.length) return;
        } else if (original[cursor] === '[') return;
        else if (original[cursor] === ']') break;
    }
    if (original.slice(cursor, cursor + 2) !== '](') return;
    cursor += 2;
    const angle = original[cursor] === '<';
    if (angle) cursor++;
    const pathStart = cursor;
    let pathEnd = -1;
    let destinationEnd = -1;
    for (; cursor < original.length; cursor++) {
        const char = original[cursor];
        if (char === '\\') {
            if (++cursor >= original.length || !/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(original[cursor])) return;
            continue;
        }
        if (char === '#' && pathEnd < 0) pathEnd = cursor;
        if (angle ? char === '>' : /\s/.test(char) || char === ')') {
            destinationEnd = cursor;
            break;
        }
        if (char === '<' || (!angle && (char === '(' || char === '>' || char === '[' || char === ']'))) return;
    }
    if (destinationEnd < 0) return;
    if (pathEnd < 0) pathEnd = destinationEnd;
    if (pathEnd === pathStart) return;
    const tail = original.slice(destinationEnd + (angle ? 1 : 0), -1);
    if (tail && !/^\s+(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\))\s*$/.test(tail)) return;
    const rawPath = original.slice(pathStart, pathEnd);
    try {
        const decoded = decodeURIComponent(rawPath.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~])/g, '$1'));
        if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(decoded) || rawPath.includes('?')) return;
    } catch {
        return;
    }
    return { start: pathStart, end: pathEnd, wiki: false };
}

function hasControlCharacters(value: string): boolean {
    return Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
}

/**
 * Replace the path of one complete indexed link or embed. `replacementPath` is
 * a literal, already-resolved vault path (not URI-encoded). Returns undefined
 * for syntax that cannot be rewritten without guessing. All non-path bytes
 * are retained verbatim; Markdown paths are encoded as URI path segments.
 */
export function replaceLinkPath(original: string, replacementPath: string): string | undefined {
    if (!replacementPath || replacementPath.includes('\\') || hasControlCharacters(replacementPath) || hasControlCharacters(original)) return;
    const start = original.startsWith('!') ? 1 : 0;
    const range = original.startsWith('[[', start)
        ? wikiPathRange(original, start)
        : markdownPathRange(original, start);
    if (!range) return;
    if (range.wiki && (['#', '|', '[', ']'].some((char) => replacementPath.includes(char)) || replacementPath !== replacementPath.trim())) return;
    let replacement: string;
    try {
        replacement = range.wiki ? replacementPath : replacementPath.split('/').map((part) =>
            encodeURIComponent(part).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`),
        ).join('/');
    } catch {
        return;
    }
    return original.slice(0, range.start) + replacement + original.slice(range.end);
}
