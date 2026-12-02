import { prepareFuzzySearch, type App, type TFile } from 'obsidian';
import { mapFuzzyMatchesToDisplayText, renderHighlightedText } from '../modal/modal';

/**
 * Headless search & matching engine for item and file suggestions.
 * Promoted from obsidian-file-palette and obsidian-perplexity-saver.
 */

export enum MatchQuality {
    Fuzzy = 1,
    Substring = 2,
    WordPrefix = 3,
    WholeWord = 4,
}

export enum FieldPriority {
    Subtitle = 1,
    Alias = 2,
    Title = 3,
}

export interface WordMatch {
    quality: MatchQuality;
    fieldPriority: FieldPriority;
    fuzzyScore: number;
}

export function compareWordMatches(a: WordMatch, b: WordMatch): number {
    return (
        a.quality - b.quality ||
        a.fieldPriority - b.fieldPriority ||
        a.fuzzyScore - b.fuzzyScore
    );
}

export function tokenize(text: string): string[] {
    return (
        text
            .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
            .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
            .replace(/(\p{L})(\p{N})/gu, '$1 $2')
            .replace(/(\p{N})(\p{L})/gu, '$1 $2')
            .toLowerCase()
            .match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
    );
}

export function classifyLiteral(
    text: string,
    tokens: readonly string[],
    queryWord: string,
): MatchQuality | null {
    return classifyLowercase(text.toLowerCase(), tokens, queryWord.toLowerCase());
}

function classifyLowercase(
    lowerText: string,
    tokens: readonly string[],
    word: string,
): MatchQuality | null {
    if (tokens.includes(word)) return MatchQuality.WholeWord;
    if (tokens.some((t) => t.startsWith(word))) return MatchQuality.WordPrefix;
    if (lowerText.includes(word)) return MatchQuality.Substring;
    return null;
}

export function findLiteralRanges(text: string, queryWord: string): [number, number][] {
    const lowerText = text.toLowerCase();
    const lowerWord = queryWord.toLowerCase();
    if (!lowerWord) return [];
    const starts: number[] = [];
    const ends: number[] = [];
    // Case folding can expand a character, so map folded offsets back to the original text.
    if (lowerText.length !== text.length) {
        let offset = 0;
        for (const character of text) {
            for (let i = 0; i < character.toLowerCase().length; i++) {
                starts.push(offset);
                ends.push(offset + character.length);
            }
            offset += character.length;
        }
    }
    const ranges: [number, number][] = [];
    let index = lowerText.indexOf(lowerWord);
    while (index >= 0) {
        const end = index + lowerWord.length;
        ranges.push(starts.length ? [starts[index], ends[end - 1]] : [index, end]);
        index = lowerText.indexOf(lowerWord, end);
    }
    return ranges;
}

/**
 * Literal, orderless all-words match: the query is split on whitespace and
 * EVERY word must occur in `text` (case-insensitive substring). Returns the
 * merged highlight ranges of all occurrences, or null when a word is missing
 * or the query is empty. For searching prose (transcripts, notes) where fuzzy
 * letter-scattering would match far too much.
 */
export function matchAllWords(text: string, query: string): [number, number][] | null {
    const words = query.split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;
    const ranges: [number, number][] = [];
    for (const word of words) {
        const found = findLiteralRanges(text, word);
        if (found.length === 0) return null;
        ranges.push(...found);
    }
    return mergeRanges(ranges);
}

export function alignFuzzyRanges(
    text: string,
    ranges: [number, number][],
    queryWord: string,
): [number, number][] {
    const query = queryWord.toLowerCase();
    const lower = text.toLowerCase();
    const isWordChar = (char: string) => /[\p{L}\p{N}]/u.test(char);
    const out: [number, number][] = [];
    let consumed = 0;
    for (const [rangeStart, rangeEnd] of [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
        let start = rangeStart;
        let wordStart = rangeStart;
        while (wordStart > 0 && isWordChar(text[wordStart - 1])) wordStart--;
        const gap = rangeStart - wordStart;
        const previous = out[out.length - 1];
        if (
            gap > 0 &&
            gap <= consumed &&
            (!previous || previous[1] <= wordStart) &&
            lower.slice(wordStart, rangeStart) === query.slice(consumed - gap, consumed)
        ) {
            let remaining = gap;
            while (remaining > 0 && out.length) {
                const last = out[out.length - 1];
                const length = last[1] - last[0];
                if (length <= remaining) {
                    out.pop();
                    remaining -= length;
                } else {
                    last[1] -= remaining;
                    remaining = 0;
                }
            }
            start = wordStart;
        }
        out.push([start, rangeEnd]);
        consumed += rangeEnd - rangeStart;
    }
    return mergeRanges(out);
}

export function pruneShortRuns(ranges: [number, number][], minRun = 2): [number, number][] {
    if (minRun <= 1) return ranges;
    const filtered = ranges.filter(([start, end]) => end - start >= minRun);
    return filtered.length > 0 ? filtered : ranges;
}

export interface SearchItemOptions<T> {
    getTitle?: (item: T) => string;
    getSubtitle?: (item: T) => string | undefined;
    getAliases?: (item: T) => string[] | undefined;
    minHighlightRun?: number;
    sort?: (a: SearchResultItem<T>, b: SearchResultItem<T>) => number;
    limit?: number;
}

export interface SearchResultItem<T> {
    item: T;
    score: number;
    titleMatches: [number, number][];
    subtitleMatches: [number, number][];
    aliasMatches: [number, number][];
    matchedAlias?: string;
    sortedWordMatches: WordMatch[];
}

interface SearchableField {
    text: string;
    lowerText: string;
    tokens: string[];
    fieldPriority: FieldPriority;
}

/** `substring` skips fuzzy matching for large, latency-sensitive pickers. */
export type SearchMode = 'fuzzy' | 'substring';

interface PreparedSearchItem<T> {
    item: T;
    fields: SearchableField[];
}

export class SearchIndex<T> {
    private readonly options?: SearchItemOptions<T>;
    private readonly preparedItems: PreparedSearchItem<T>[];

    constructor(items: T[], options?: SearchItemOptions<T>) {
        this.options = options;
        this.preparedItems = [...items].map((item) => {
            const title = options?.getTitle
                ? options.getTitle(item)
                : ((item as unknown as { title?: string; basename?: string; name?: string })?.title ??
                  (item as unknown as { title?: string; basename?: string; name?: string })?.basename ??
                  (item as unknown as { title?: string; basename?: string; name?: string })?.name ??
                  String(item));
            const subtitle = options?.getSubtitle
                ? options.getSubtitle(item)
                : ((item as unknown as { subtitle?: string; path?: string })?.subtitle ??
                  (item as unknown as { subtitle?: string; path?: string })?.path ??
                  '');
            const aliases = options?.getAliases
                ? options.getAliases(item)
                : ((item as unknown as { aliases?: string[] })?.aliases ?? []);

            const fields: SearchableField[] = [];
            if (title) {
                fields.push({
                    text: title,
                    lowerText: title.toLowerCase(),
                    tokens: tokenize(title),
                    fieldPriority: FieldPriority.Title,
                });
            }
            if (Array.isArray(aliases)) {
                for (const alias of aliases) {
                    const trimmed = alias.trim();
                    if (trimmed) {
                        fields.push({
                            text: trimmed,
                            lowerText: trimmed.toLowerCase(),
                            tokens: tokenize(trimmed),
                            fieldPriority: FieldPriority.Alias,
                        });
                    }
                }
            }
            if (subtitle && subtitle.trim()) {
                fields.push({
                    text: subtitle,
                    lowerText: subtitle.toLowerCase(),
                    tokens: tokenize(subtitle),
                    fieldPriority: FieldPriority.Subtitle,
                });
            }
            return { item, fields };
        });
    }

    search(query: string, mode: SearchMode = 'fuzzy'): SearchResultItem<T>[] {
        return searchPreparedItems(this.preparedItems, query, this.options, mode);
    }
}

export function createSearchIndex<T>(
    items: T[],
    options?: SearchItemOptions<T>,
): SearchIndex<T> {
    return new SearchIndex(items, options);
}

export function searchItems<T>(
    items: T[],
    query: string,
    options?: SearchItemOptions<T>,
): SearchResultItem<T>[] {
    return createSearchIndex(items, options).search(query);
}

function searchPreparedItems<T>(
    preparedItems: PreparedSearchItem<T>[],
    query: string,
    options?: SearchItemOptions<T>,
    mode: SearchMode = 'fuzzy',
): SearchResultItem<T>[] {
    const words = query.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
        const all: SearchResultItem<T>[] = preparedItems.map(({ item }) => ({
            item,
            score: 0,
            titleMatches: [] as [number, number][],
            subtitleMatches: [] as [number, number][],
            aliasMatches: [] as [number, number][],
            sortedWordMatches: [] as WordMatch[],
        }));
        if (options?.sort) {
            all.sort(options.sort);
        }
        return options?.limit ? all.slice(0, options.limit) : all;
    }

    const searchers = mode === 'fuzzy' ? words.map((word) => prepareFuzzySearch(word)) : [];
    const results: SearchResultItem<T>[] = [];

    for (const { item, fields } of preparedItems) {

        const bestWordMatches: WordMatch[] = [];
        const titleRanges: [number, number][] = [];
        const subtitleRanges: [number, number][] = [];
        const aliasRanges: [number, number][] = [];
        let matchedAlias: string | undefined;

        let matchedAllWords = true;
        for (let wIndex = 0; wIndex < words.length; wIndex++) {
            const queryWord = words[wIndex];
            const lowerQueryWord = queryWord.toLowerCase();
            const searcher = searchers[wIndex];
            let bestMatchForWord: WordMatch | null = null;
            let bestFieldForWord: SearchableField | null = null;
            let bestRangesForWord: [number, number][] = [];

            for (const field of fields) {
                const literalQuality =
                    mode === 'substring'
                        ? classifyLowercase(field.lowerText, field.tokens, lowerQueryWord)
                        : classifyLiteral(field.text, field.tokens, queryWord);
                let fieldMatch: WordMatch | null = null;
                let fieldRanges: [number, number][] = [];
                let fieldScore = 0;

                if (literalQuality !== null) {
                    if (mode === 'fuzzy') {
                        const fuzzyResult = searcher(field.text);
                        fieldScore = fuzzyResult ? fuzzyResult.score : 0;
                        fieldRanges = fuzzyResult?.matches?.length
                            ? alignFuzzyRanges(field.text, fuzzyResult.matches, queryWord)
                            : findLiteralRanges(field.text, queryWord);
                    } else {
                        fieldRanges = findLiteralRanges(field.text, queryWord);
                    }
                    fieldMatch = {
                        quality: literalQuality,
                        fieldPriority: field.fieldPriority,
                        fuzzyScore: fieldScore,
                    };
                } else if (mode === 'fuzzy') {
                    const fuzzyResult = searcher(field.text);
                    if (fuzzyResult) {
                        fieldScore = fuzzyResult.score;
                        fieldRanges = alignFuzzyRanges(
                            field.text,
                            (fuzzyResult.matches) ?? [],
                            queryWord,
                        );
                        fieldMatch = {
                            quality: MatchQuality.Fuzzy,
                            fieldPriority: field.fieldPriority,
                            fuzzyScore: fieldScore,
                        };
                    }
                }

                if (
                    fieldMatch &&
                    options?.minHighlightRun &&
                    options.minHighlightRun > 1 &&
                    queryWord.length >= options.minHighlightRun
                ) {
                    fieldRanges = pruneShortRuns(fieldRanges, options.minHighlightRun);
                }

                if (fieldMatch) {
                    if (!bestMatchForWord || compareWordMatches(fieldMatch, bestMatchForWord) > 0) {
                        bestMatchForWord = fieldMatch;
                        bestFieldForWord = field;
                        bestRangesForWord = fieldRanges;
                    }
                }
            }

            if (!bestMatchForWord || !bestFieldForWord) {
                matchedAllWords = false;
                break;
            }

            bestWordMatches.push(bestMatchForWord);
            if (bestFieldForWord.fieldPriority === FieldPriority.Title) {
                titleRanges.push(...bestRangesForWord);
            } else if (bestFieldForWord.fieldPriority === FieldPriority.Alias) {
                aliasRanges.push(...bestRangesForWord);
                matchedAlias = bestFieldForWord.text;
            } else if (bestFieldForWord.fieldPriority === FieldPriority.Subtitle) {
                subtitleRanges.push(...bestRangesForWord);
            }
        }

        if (!matchedAllWords) continue;

        const sortedWordMatches = [...bestWordMatches].sort(compareWordMatches);
        const totalScore = bestWordMatches.reduce((sum, m) => sum + m.fuzzyScore, 0);

        results.push({
            item,
            score: totalScore,
            titleMatches: mergeRanges(titleRanges),
            subtitleMatches: mergeRanges(subtitleRanges),
            aliasMatches: mergeRanges(aliasRanges),
            matchedAlias,
            sortedWordMatches,
        });
    }

    results.sort((left, right) => {
        for (let i = 0; i < left.sortedWordMatches.length; i++) {
            const diff = compareWordMatches(left.sortedWordMatches[i], right.sortedWordMatches[i]);
            if (diff !== 0) return -diff;
        }
        if (options?.sort) {
            const customDiff = options.sort(left, right);
            if (customDiff !== 0) return customDiff;
        }
        const scoreDiff = right.score - left.score;
        if (scoreDiff !== 0) return scoreDiff;

        const leftTitle = options?.getTitle
            ? options.getTitle(left.item)
            : String(
                  (left.item as unknown as { title?: string; basename?: string })?.title ??
                      (left.item as unknown as { title?: string; basename?: string })?.basename ??
                      left.item,
              );
        const rightTitle = options?.getTitle
            ? options.getTitle(right.item)
            : String(
                  (right.item as unknown as { title?: string; basename?: string })?.title ??
                      (right.item as unknown as { title?: string; basename?: string })?.basename ??
                      right.item,
              );
        return leftTitle.localeCompare(rightTitle);
    });

    return options?.limit ? results.slice(0, options.limit) : results;
}

export interface SearchFilesOptions
    extends Omit<SearchItemOptions<TFile>, 'getTitle' | 'getSubtitle' | 'getAliases'> {
    searchAliases?: boolean;
}

export function searchFiles(
    app: App,
    files: TFile[],
    query: string,
    options?: SearchFilesOptions,
): SearchResultItem<TFile>[] {
    const searchAliases = options?.searchAliases ?? true;
    return searchItems(files, query, {
        ...options,
        getTitle: (file) => file.basename,
        getSubtitle: (file) => file.path,
        getAliases: searchAliases
            ? (file) => {
                  try {
                      const cache = app.metadataCache?.getFileCache(file);
                      const raw: unknown = cache?.frontmatter?.aliases ?? cache?.frontmatter?.alias;
                      if (Array.isArray(raw)) {
                          return raw.filter((a): a is string => typeof a === 'string');
                      }
                      if (typeof raw === 'string') return [raw];
                  } catch {
                      // ignore metadata cache access error
                  }
                  return [];
              }
            : undefined,
    });
}

/**
 * Search text for the pickers. A row is found by what the user can recognise
 * it by: the titles of the tabs it holds, its window number, and HERE/MAIN.
 * Never by derived counts or labels such as "11 tabs in 4 tab groups".
 */

/** One independently searchable piece of a row. `show` marks a tab title worth listing under the row when it matches. */
export interface SearchPart {
    text: string;
    show?: boolean;
}

export interface PartHit {
    part: SearchPart;
    matches: number[][];
}

/**
 * Orderless fuzzy match. The query is split into words and EVERY word must
 * match some part (a tab title, the window number, HERE/MAIN); different words
 * may match different parts and in any order. Inside one word the letters must
 * appear in order but may be scattered ("lfsp" finds "Lifespan"). Returns the
 * parts that matched with their highlight ranges, or [] when any word matches
 * nothing (or the query is empty).
 */
export function matchParts(query: string, parts: SearchPart[]): PartHit[] {
    const words = query.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    const byPart = new Map<SearchPart, number[][]>();
    for (const word of words) {
        const search = prepareFuzzySearch(word);
        let found = false;
        for (const part of parts) {
            const m = search(part.text);
            if (!m) continue;
            found = true;
            byPart.set(part, [...(byPart.get(part) ?? []), ...m.matches]);
        }
        if (!found) return [];
    }
    return parts
        .filter((p) => byPart.has(p))
        .map((part) => ({ part, matches: mergeRanges(byPart.get(part)!) }));
}

export function mergeRanges(ranges: [number, number][] | number[][]): [number, number][] {
    const sorted: [number, number][] = ranges
        .map(([a, b]) => [a, b] as [number, number])
        .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const out: [number, number][] = [];
    for (const r of sorted) {
        const last = out[out.length - 1];
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
        else out.push(r);
    }
    return out;
}
/** Distinct, non-empty titles in order, first occurrence wins. */
export function uniqueTitles(titles: Array<string | null | undefined>): string[] {
    const out: string[] = [];
    for (const t of titles) {
        const title = (t ?? '').trim();
        if (title && !out.includes(title)) out.push(title);
    }
    return out;
}

/** The status words a row's HERE/MAIN pill stands for, lower-cased, so "here" and "main" find it. */
export function statusWords(status: string | undefined): string[] {
    return (status ?? '')
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter(Boolean);
}

/**
 * Search text for the Obsidian-fuzzy pickers, which match one string per item:
 * the titles joined with " · ", then `suffix` (location, window number, ...).
 * `spans` records where each title sits so matches can be mapped back to it.
 */
export interface JoinedSearch {
    text: string;
    spans: Array<{ title: string; start: number }>;
}

export function joinedSearch(titles: string[], suffix: string): JoinedSearch {
    const spans: JoinedSearch['spans'] = [];
    let text = '';
    for (const title of titles) {
        if (text) text += ' · ';
        spans.push({ title, start: text.length });
        text += title;
    }
    if (suffix) text += (text ? ' · ' : '') + suffix;
    return { text, spans };
}

/**
 * Appends a short list of matching tab titles (highlighted) under a row's content column.
 * CSS classes are `<prefix>-col-content`, `<prefix>-scope-item`, ... and are styled by the host plugin.
 */
function appendHitList(
    el: HTMLElement,
    hits: PartHit[],
    isShown: (title: string) => boolean,
    prefix: string,
    max = 4,
): void {
    const content = el.querySelector<HTMLElement>(`.${prefix}-col-content`);
    const shown = hits.filter((h) => h.part.show && !isShown(h.part.text));
    if (!content || shown.length === 0) return;
    content.addClass(`${prefix}-col-content-multiline`);
    const list = content.createDiv({ cls: `${prefix}-scope-items ${prefix}-match-items` });
    for (const hit of shown.slice(0, max)) {
        const item = list.createDiv({ cls: `${prefix}-scope-item ${prefix}-scope-item-match` });
        renderHighlightedText(item, hit.part.text, hit.matches);
    }
    if (shown.length > max) {
        list.createDiv({
            cls: `${prefix}-scope-item ${prefix}-scope-item-more`,
            text: `+${shown.length - max} more matches`,
        });
    }
}

/** For the checkbox pickers: list the matching tab titles this row does not already show. */
export function renderMatchingTitles(
    el: HTMLElement,
    hits: PartHit[],
    isShown: (title: string) => boolean,
    prefix = 'picker',
): void {
    appendHitList(el, hits, isShown, prefix);
}

/** For the Obsidian-fuzzy pickers: list tab titles (other than the first, already displayed) hit by `matches`. */
export function renderJoinedHits(
    el: HTMLElement,
    search: JoinedSearch,
    matches: number[][],
    prefix = 'picker',
): void {
    const hits: PartHit[] = [];
    search.spans.forEach((span, i) => {
        if (i === 0) return;
        const mapped = mapFuzzyMatchesToDisplayText(search.text, span.title, span.start, matches);
        if (mapped.length > 0) hits.push({ part: { text: span.title, show: true }, matches: mapped });
    });
    appendHitList(el, hits, () => false, prefix);
}
