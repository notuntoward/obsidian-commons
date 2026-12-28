import type { ResolvedPdfView } from './native';
import { readPdfOutlineTree, type PdfOutlineNode, type PdfOutlineTarget } from './outline';
import {
    buildOutlineFromHeadings,
    flattenOutline,
    normalizeOutlineLabel,
    setOutlineDepths,
    type OutlineHeading,
    type OutlineNode,
} from '../outline/types';

export interface PdfOutlineBuildResult {
    nodes: OutlineNode<PdfOutlineTarget>[];
    repaired: boolean;
    source: 'embedded' | 'repaired' | 'inferred' | 'empty';
    sourceLabel: string;
}

export interface PdfTextItemLike {
    str?: unknown;
    transform?: unknown;
    width?: unknown;
    height?: unknown;
    fontName?: unknown;
}

export interface PdfTextPage {
    page: number;
    height: number;
    items: readonly PdfTextItemLike[];
}

interface PdfPageLike {
    getTextContent?: (options?: unknown) => Promise<{ items?: unknown[] }>;
    getViewport?: (options?: { scale?: number }) => { height?: unknown };
}

interface PdfTextDocument {
    numPages?: unknown;
    getPage?: (pageNumber: number) => Promise<PdfPageLike>;
}

interface Span {
    text: string;
    x: number;
    y: number;
    size: number;
    font: string;
    weight: number;
    chars: number;
}

interface TextLine {
    text: string;
    x: number;
    y: number;
    size: number;
    font: string;
    weight: number;
    chars: number;
    signature: string;
}

interface HeadingCandidate extends TextLine {
    page: number;
    strength: number;
    rank: number;
    title: boolean;
}

const NOISE_LINE = /^(?:\d+(?:\s*of\s*\d+)?|page\s+\d+.*|(?:protected by copyright|downloaded from|first published as|this article is protected).*|https?:\/\/\S+|www\.\S+|doi:\s*\S+|\S+@\S+\.\S+)$/i;
const MAJOR_HEADING = /^(?:abstract|introduction|background|methods?|materials?\s+and\s+methods|methodology|results?|discussion|conclusions?|references|bibliography|acknowledg(?:e)?ments?|funding|data availability|supplementary (?:files?|material|information))\b/i;
const CAPTION_LINE = /^(?:fig(?:ure)?\.?\s*\d+|table\s+\d+|plate\s+\d+)\b/i;
const NOISE_TEXT = /first published as|protected by copyright|downloaded from|by guest/i;

function cleanText(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
}

function spanSize(item: PdfTextItemLike): number {
    const transform = Array.isArray(item.transform) ? item.transform : [];
    const a = Number(transform[0]);
    const b = Number(transform[1]);
    const scale = Number.isFinite(a) && Number.isFinite(b) ? Math.hypot(a, b) : NaN;
    const height = Number(item.height);
    if (Number.isFinite(scale) && scale > 0) return scale;
    return Number.isFinite(height) && height > 0 ? height : 10;
}

function fontInfo(fontName: string): { normalized: string; weight: number; headline: boolean } {
    const normalized = fontName.replace(/^[A-Z]{6}\+/, '').toLowerCase();
    const bold = /(bold|black|heavy|semibold|demi|extrabold)/.test(normalized);
    const medium = !bold && /medium/.test(normalized);
    return {
        normalized,
        weight: bold ? 2 : medium ? 1 : 0,
        headline: /(headline|title|display|heading)/.test(normalized),
    };
}

function signatureOf(font: string, size: number): string {
    return `${font}|${Math.round(size * 10)}`;
}

function readSpans(page: PdfTextPage): Span[] {
    const spans: Span[] = [];
    for (const item of page.items) {
        if (!item || typeof item !== 'object' || typeof item.str !== 'string') continue;
        const text = cleanText(item.str);
        if (!text) continue;
        const transform = Array.isArray(item.transform) ? item.transform : [];
        const x = Number(transform[4]);
        const y = Number(transform[5]);
        const rawFont = typeof item.fontName === 'string' ? item.fontName : '';
        const font = fontInfo(rawFont);
        const size = spanSize(item);
        const span: Span = {
            text,
            x: Number.isFinite(x) ? x : 0,
            y: Number.isFinite(y) ? y : 0,
            size,
            font: font.normalized,
            weight: font.weight,
            chars: text.length,
        };
        spans.push(span);
    }
    return spans;
}

function groupLines(spans: Span[]): TextLine[] {
    const sorted = [...spans].sort((a, b) => b.y - a.y || a.x - b.x);
    const grouped: Array<{ y: number; size: number; lastX: number; spans: Span[] }> = [];
    for (const span of sorted) {
        const tolerance = Math.max(2, span.size * 0.35);
        const maxGap = Math.max(24, span.size * 3);
        const line = grouped.find((candidate) =>
            Math.abs(candidate.y - span.y) <= tolerance &&
            span.x >= candidate.lastX - 2 &&
            span.x - candidate.lastX <= maxGap);
        if (line) {
            line.spans.push(span);
            line.lastX = span.x + Math.max(0, span.chars * span.size * 0.35);
            line.size = Math.max(line.size, span.size);
        } else {
            grouped.push({
                y: span.y,
                size: span.size,
                lastX: span.x + Math.max(0, span.chars * span.size * 0.35),
                spans: [span],
            });
        }
    }
    return grouped.map((line) => {
        const ordered = [...line.spans].sort((a, b) => a.x - b.x);
        let text = '';
        let previous: Span | null = null;
        for (const span of ordered) {
            if (previous && text && !/\s$/.test(text) && !/^\s/.test(span.text)) text += ' ';
            text += span.text;
            previous = span;
        }
        text = cleanText(text);
        const dominant = [...ordered].sort((a, b) => b.chars - a.chars || b.size - a.size)[0];
        return {
            text,
            x: ordered[0]?.x ?? 0,
            y: line.y,
            size: dominant?.size ?? line.size,
            font: dominant?.font ?? '',
            weight: dominant?.weight ?? 0,
            chars: text.length,
            signature: signatureOf(dominant?.font ?? '', dominant?.size ?? line.size),
        };
    });
}

function isNoiseLine(line: TextLine, pageHeight: number): boolean {
    if (line.chars < 2 || line.chars > 140) return true;
    if (/\.{3,}/.test(line.text)) return true;
    if (NOISE_LINE.test(line.text) || NOISE_TEXT.test(line.text)) return true;
    if (/^(\w+)\s+\1$/i.test(line.text)) return true;
    if (/[.,;]$/.test(line.text) && !MAJOR_HEADING.test(line.text)) return true;
    if (pageHeight > 0 && (line.y > pageHeight - 30 || line.y < 30)) return true;
    return false;
}

function rankStrengths(values: number[]): Map<number, number> {
    const unique = [...new Set(values)].sort((a, b) => b - a);
    const ranks = new Map<number, number>();
    let rank = 1;
    let previous: number | null = null;
    for (const value of unique) {
        if (previous !== null && previous - value > 4) rank++;
        ranks.set(value, rank);
        previous = value;
    }
    return ranks;
}

export function inferHeadingsFromTextPages(pages: readonly PdfTextPage[]): OutlineHeading<PdfOutlineTarget>[] {
    const usablePages: Array<{ page: PdfTextPage; lines: TextLine[] }> = [];
    const fontCharacters = new Map<string, number>();
    const repeatedText = new Map<string, number>();

    for (const page of pages) {
        const rawItems = page.items.filter((item) => item && typeof item === 'object' && typeof item.str === 'string');
        const dotLeaderCount = rawItems.filter((item) => /\.{3,}/.test(String(item.str))).length;
        if (dotLeaderCount >= 2 || rawItems.some((item) => /\.{5,}/.test(String(item.str)))) continue;
        const lines = groupLines(readSpans(page));
        for (const line of lines) {
            if (line.chars >= 2) {
                const textCount = repeatedText.get(line.text) ?? 0;
                repeatedText.set(line.text, textCount + 1);
                const band = page.height > 0 && (line.y > page.height - 30 || line.y < 30);
                const statNoise = band || /\.{3,}/.test(line.text) || NOISE_LINE.test(line.text) || NOISE_TEXT.test(line.text) || CAPTION_LINE.test(line.text);
                if (!statNoise) {
                    const count = fontCharacters.get(line.signature) ?? 0;
                    fontCharacters.set(line.signature, count + line.chars);
                }
            }
        }
        usablePages.push({ page, lines });
    }

    const regularSignatures = [...fontCharacters.entries()]
        .filter(([signature]) => fontInfo(signature.split('|')[0]).weight === 0)
        .sort((a, b) => b[1] - a[1]);
    const allSignatures = [...fontCharacters.entries()].sort((a, b) => b[1] - a[1]);
    const bodyPool = regularSignatures.length ? regularSignatures : allSignatures;
    const primaryBody = bodyPool[0];
    const maxChars = primaryBody?.[1] ?? 0;
    const primarySize = primaryBody ? Number(primaryBody[0].split('|')[1]) / 10 || 0 : 0;
    const bodySize = primarySize > 0 ? primarySize : 10;
    const bodyWeight = primaryBody ? fontInfo(primaryBody[0].split('|')[0]).weight : 0;
    const bodySignatures = new Set<string>();
    for (const [signature, count] of bodyPool) {
        if (bodySignatures.size >= 2 || count < maxChars * 0.05) continue;
        const size = Number(signature.split('|')[1]) / 10 || 0;
        if (size >= bodySize * 0.85 && size <= bodySize * 1.15) bodySignatures.add(signature);
    }
    bodySignatures.add(primaryBody?.[0] ?? '');

    const candidates: Array<HeadingCandidate & { order: number }> = [];
    let order = 0;
    for (const { page, lines } of usablePages) {
        const pageCandidates: TextLine[] = [];
        for (const line of lines) {
            if (isNoiseLine(line, page.height)) continue;
            if ((repeatedText.get(line.text) ?? 0) >= 3) continue;
            const body = bodySignatures.has(line.signature);
            const info = fontInfo(line.font);
            const enlarged = line.size >= bodySize * 1.2;
            const weightStronger = line.weight > bodyWeight && line.size >= bodySize * 0.95;
            const headingFamily = info.headline;
            const distinctScale = !body && line.size >= bodySize * 0.98;
            const slightlyLarger = !body && line.weight === bodyWeight && line.size >= bodySize * 1.03 && line.size < bodySize * 1.2;
            if (!(enlarged || weightStronger || headingFamily || distinctScale || slightlyLarger)) continue;
            if (body && !enlarged && !weightStronger && !headingFamily) continue;
            if (CAPTION_LINE.test(line.text) || /^x+\s+x+$/i.test(line.text)) continue;
            if ((line.text.match(/,/g)?.length ?? 0) >= 4) continue;
            if ((line.text.match(/\d/g)?.length ?? 0) > 6 && (line.text.match(/,/g)?.length ?? 0) > 2) continue;
            pageCandidates.push(line);
        }
        const merged: TextLine[] = [];
        for (const line of pageCandidates) {
            const previous = merged[merged.length - 1];
            const gap = previous ? previous.y - line.y : Infinity;
            if (previous && previous.signature === line.signature &&
                gap >= 0 && gap <= Math.max(3, line.size * 1.6) &&
                (previous.chars >= 20 || /^[a-z(]/.test(line.text) || /[-–—:(]$/.test(previous.text))) {
                const glue = /[-–—]$/.test(previous.text) ? '' : ' ';
                previous.text = cleanText(previous.text.replace(/[-–—]$/, '') + glue + line.text);
                previous.chars = previous.text.length;
                previous.x = Math.min(previous.x, line.x);
                previous.y = Math.min(previous.y, line.y);
                continue;
            }
            merged.push({ ...line });
        }
        for (const line of merged) {
            const info = fontInfo(line.font);
            const strength = line.size * 10 + line.weight * 3 + (info.headline ? 2 : 0) + (/^[A-Z0-9 .:-]+$/.test(line.text) ? 1 : 0);
            candidates.push({ ...line, page: page.page, strength, rank: 0, title: false, order: order++ });
        }
    }

    if (!candidates.length) return [];
    const ranks = rankStrengths(candidates.map((candidate) => candidate.strength));
    for (const candidate of candidates) candidate.rank = ranks.get(candidate.strength) ?? 1;

    const pageOne = candidates.filter((candidate) => candidate.page === 1);
    if (pageOne.length) {
        const largest = pageOne.reduce((best, candidate) => candidate.size > best.size ? candidate : best, pageOne[0]);
        const others = pageOne.filter((candidate) => candidate !== largest);
        const nextSize = others.reduce((max, candidate) => Math.max(max, candidate.size), 0);
        if (largest.size >= bodySize * 1.2 && (nextSize === 0 || largest.size >= nextSize * 1.15)) {
            largest.title = true;
        }
    }
    const hasTitle = candidates.some((candidate) => candidate.title);
    const majorLevel = hasTitle ? 2 : 1;
    const headings: OutlineHeading<PdfOutlineTarget>[] = [];
    for (const candidate of candidates) {
        const label = normalizeOutlineLabel(candidate.text);
        if (!label) continue;
        let level: number;
        if (candidate.title) level = 1;
        else if (MAJOR_HEADING.test(label)) level = majorLevel;
        else level = Math.min(4, majorLevel + Math.min(2, candidate.rank));
        headings.push({
            label,
            level,
            target: { page: candidate.page, offset: { left: candidate.x, top: candidate.y } },
            source: 'inferred',
        });
    }
    return headings;
}

export async function inferPdfOutlineHeadings(
    view: ResolvedPdfView,
    pageNumbers?: readonly number[],
): Promise<OutlineHeading<PdfOutlineTarget>[]> {
    const pdfDocument = view.pdfDocument as PdfTextDocument;
    const count = pdfDocument.numPages;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || typeof pdfDocument.getPage !== 'function') return [];
    const pages = pageNumbers?.length
        ? pageNumbers.filter((page) => Number.isInteger(page) && page >= 1 && page <= count)
        : Array.from({ length: count }, (_, index) => index + 1);
    const textPages: PdfTextPage[] = [];
    for (const pageNumber of pages) {
        try {
            const page = await pdfDocument.getPage.call(pdfDocument, pageNumber);
            if (!page || typeof page.getTextContent !== 'function') continue;
            const content = await page.getTextContent.call(page);
            const viewport = page.getViewport?.({ scale: 1 });
            const height = Number(viewport?.height);
            textPages.push({
                page: pageNumber,
                height: Number.isFinite(height) && height > 0 ? height : 0,
                items: Array.isArray(content?.items) ? content.items as PdfTextItemLike[] : [],
            });
        } catch {
            // Unreadable pages contribute no heading text; other pages still infer headings.
        }
    }
    return inferHeadingsFromTextPages(textPages);
}

interface NumberedLabel {
    base: string;
    rest: string;
}

function numberedLabel(label: string): NumberedLabel | null {
    const match = /^([A-Za-z]{0,4}\d+)((?:\.\d+)+)(?=$|[\s:.)\-–—])/.exec(label);
    return match ? { base: match[1], rest: match[2] } : null;
}

function baseOfLabel(label: string): string | null {
    const match = /^([A-Za-z]{0,4}\d+)(?![.\d])/.exec(label);
    return match ? match[1] : null;
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cloneNode(node: PdfOutlineNode): PdfOutlineNode {
    return {
        ...node,
        items: node.items.map(cloneNode),
        target: node.target ? { ...node.target, ...(node.target.offset ? { offset: { ...node.target.offset } } : {}) } : undefined,
    };
}

function normalizeList(list: readonly PdfOutlineNode[], parentLabel: string | null): { nodes: PdfOutlineNode[]; changed: boolean } {
    let changed = false;
    let working = list.map((node) => {
        const cloned = cloneNode(node);
        const child = normalizeList(cloned.items, cloned.label);
        cloned.items = child.nodes;
        if (child.changed) changed = true;
        return cloned;
    });

    interface Group {
        base: string;
        members: PdfOutlineNode[];
        firstIndex: number;
        existingParent: PdfOutlineNode | null;
    }
    const groups = new Map<string, Group>();
    for (let index = 0; index < working.length; index++) {
        const node = working[index];
        const numbered = numberedLabel(node.label);
        if (!numbered) continue;
        if (parentLabel && numbered.base === baseOfLabel(parentLabel)) continue;
        const group = groups.get(numbered.base) ?? { base: numbered.base, members: [], firstIndex: index, existingParent: null };
        group.members.push(node);
        if (index < group.firstIndex) group.firstIndex = index;
        groups.set(numbered.base, group);
    }
    for (const group of groups.values()) {
        const parentMatcher = new RegExp(`^${escapeRegExp(group.base)}(?![.\\d])`);
        group.existingParent = working.find((node) => node !== group.members[0] && parentMatcher.test(node.label)) ?? null;
    }

    for (const group of groups.values()) {
        const memberSet = new Set(group.members);
        if (group.existingParent) {
            const additions = group.members.filter((node) => node !== group.existingParent);
            if (!additions.length) continue;
            group.existingParent.items.push(...additions);
            working = working.filter((node) => !memberSet.has(node) || node === group.existingParent);
            changed = true;
            continue;
        }
        if (group.members.length < 2) continue;
        const parent: PdfOutlineNode = {
            label: group.base,
            depth: 0,
            items: group.members,
            target: group.members[0].target,
            source: 'normalized',
            synthetic: true,
        };
        const first = group.members[0];
        const at = working.indexOf(first);
        working = working.flatMap((node) => {
            if (node === first) return [parent];
            if (memberSet.has(node)) return [];
            return [node];
        });
        if (at < 0) working.push(parent);
        changed = true;
    }
    return { nodes: working, changed };
}

export function normalizeNumberedPdfOutline(nodes: readonly PdfOutlineNode[]): { nodes: PdfOutlineNode[]; changed: boolean } {
    const result = normalizeList(nodes, null);
    setOutlineDepths(result.nodes);
    return result;
}

function looksSupplementary(nodes: readonly PdfOutlineNode[]): boolean {
    if (!nodes.length) return false;
    const top = nodes.filter((node) => node.depth === 0);
    const numbered = top.filter((node) => /^S\d+\b|^supplement/i.test(node.label)).length;
    return numbered >= Math.max(1, Math.ceil(top.length * 0.8));
}

function setPageBadges(nodes: readonly PdfOutlineNode[]): void {
    for (const node of nodes) {
        if (node.target) node.badge = String(node.target.page);
        setPageBadges(node.items);
    }
}

function minTargetPage(nodes: readonly PdfOutlineNode[]): number | null {
    let minimum: number | null = null;
    for (const node of flattenOutline(nodes)) {
        if (!node.target) continue;
        minimum = minimum === null ? node.target.page : Math.min(minimum, node.target.page);
    }
    return minimum;
}

export async function buildPdfOutline(view: ResolvedPdfView): Promise<PdfOutlineBuildResult> {
    const embedded = await readPdfOutlineTree(view);
    const pdfDocument = view.pdfDocument as PdfTextDocument;
    const pageCount = typeof pdfDocument?.numPages === 'number' && Number.isInteger(pdfDocument.numPages)
        ? pdfDocument.numPages : 0;

    if (!embedded.length) {
        const inferred = await inferPdfOutlineHeadings(view);
        if (!inferred.length) {
            return { nodes: [], repaired: false, source: 'empty', sourceLabel: '' };
        }
        const nodes = buildOutlineFromHeadings(inferred);
        setOutlineDepths(nodes);
        setPageBadges(nodes);
        return { nodes, repaired: true, source: 'inferred', sourceLabel: 'From PDF text' };
    }

    const normalized = normalizeNumberedPdfOutline(embedded);
    let nodes = normalized.nodes;
    let repaired = normalized.changed;
    let source: PdfOutlineBuildResult['source'] = repaired ? 'repaired' : 'embedded';
    let sourceLabel = repaired ? 'PDF bookmarks grouped by numbering' : 'PDF bookmarks';
    const firstPage = minTargetPage(nodes);

    if (firstPage !== null && firstPage > 1 && pageCount >= firstPage) {
        const pages = Array.from({ length: firstPage - 1 }, (_, index) => index + 1);
        const inferred = await inferPdfOutlineHeadings(view, pages);
        const hasMajor = inferred.some((heading) => MAJOR_HEADING.test(heading.label));
        if (inferred.length >= 2 && (inferred.length >= 3 || hasMajor)) {
            const main = buildOutlineFromHeadings(inferred);
            setOutlineDepths(main);
            const supplement = looksSupplementary(nodes)
                ? [{
                    label: 'Supplementary material',
                    depth: 0,
                    items: nodes,
                    target: nodes.find((node) => node.target)?.target,
                    source: 'normalized',
                    synthetic: true,
                } satisfies PdfOutlineNode]
                : nodes;
            if (main.length === 1 && main[0].items.length) {
                main[0].items.push(...supplement);
                nodes = main;
            } else {
                nodes = [...main, ...supplement];
            }
            setOutlineDepths(nodes);
            repaired = true;
            source = 'repaired';
            sourceLabel = 'From PDF text';
        }
    }

    setPageBadges(nodes);
    return { nodes, repaired, source, sourceLabel };
}
