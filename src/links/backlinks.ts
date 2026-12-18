import type { App, LinkCache, TFile } from 'obsidian';
import { parseLinktext } from 'obsidian';

export interface CachedLinkOccurrence {
    source: TFile;
    reference: LinkCache;
    path: string;
    subpath: string;
    destination: TFile | null;
    occurrence: number;
    matchCount: number;
}

interface CachedLinkSource {
    links?: LinkCache[];
    embeds?: LinkCache[];
}

/** Resolve cached Markdown links once, retaining duplicate-link occurrence order. */
export function collectLinkOccurrences(app: App, sourceFiles: readonly TFile[]): CachedLinkOccurrence[] {
    const occurrences: CachedLinkOccurrence[] = [];
    for (const source of sourceFiles) {
        let cache: CachedLinkSource | null;
        try {
            cache = app.metadataCache.getFileCache(source);
        } catch {
            cache = null;
        }
        if (!cache) continue;
        const links = [...(cache.links ?? []), ...(cache.embeds ?? [])]
            .sort((a, b) => a.position.start.offset - b.position.start.offset);
        const counts = new Map<string, number>();
        const seen = new Map<string, number>();
        const keyOf = (reference: LinkCache): string => JSON.stringify([reference.link, reference.displayText]);
        for (const reference of links) {
            const key = keyOf(reference);
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        for (const reference of links) {
            let parsed: { path: string; subpath: string };
            try {
                if (typeof parseLinktext === 'function') {
                    parsed = parseLinktext(reference.link);
                } else {
                    const hash = reference.link.indexOf('#');
                    parsed = hash >= 0
                        ? { path: reference.link.slice(0, hash), subpath: reference.link.slice(hash) }
                        : { path: reference.link, subpath: '' };
                }
            } catch {
                continue;
            }
            const key = keyOf(reference);
            let destination: TFile | null = null;
            try {
                destination = app.metadataCache.getFirstLinkpathDest(parsed.path, source.path);
            } catch {
                destination = null;
            }
            occurrences.push({
                source,
                reference,
                path: parsed.path,
                subpath: parsed.subpath,
                destination,
                occurrence: seen.get(key) ?? 0,
                matchCount: counts.get(key) ?? 0,
            });
            seen.set(key, (seen.get(key) ?? 0) + 1);
        }
    }
    return occurrences;
}
