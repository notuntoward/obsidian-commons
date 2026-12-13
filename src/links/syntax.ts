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
