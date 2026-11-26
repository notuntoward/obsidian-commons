import { isListProperty, normalizeTag, type VaultMetadataCatalog } from './catalog';
import { isEmptyPropertyValue } from './values';

/** Tag values may carry Obsidian's leading `#`; other properties keep their values verbatim. */
function isTagProperty(property: string | undefined): boolean {
    const name = property?.trim().toLowerCase();
    return name === 'tag' || name === 'tags';
}

function normalizeItems(items: unknown[], property?: string): unknown[] {
    return isTagProperty(property)
        ? items.map((item) => (typeof item === 'string' ? normalizeTag(item) : item))
        : items;
}

/**
 * Union two lists: the destination's distinct values in order, then the source's new values.
 * Values are compared by value. Tags compare as Obsidian does: `#a`, `a` and `A` are the same
 * tag, and the first spelling seen is kept.
 */
export function mergeArrays(source: unknown[], destination: unknown[], property?: string): unknown[] {
    const result: unknown[] = [];
    const seen = new Set<string>();
    for (const item of [...normalizeItems(destination, property), ...normalizeItems(source, property)]) {
        const key = isTagProperty(property) && typeof item === 'string' ? `tag:${item.toLowerCase()}` : JSON.stringify(item);
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(item);
    }
    return result;
}

/**
 * Merge a source value into a destination value: empty values give way, lists are unioned (a single
 * value merged with a list is added to it), objects are merged field by field, and otherwise the
 * source scalar wins.
 */
export function deepMerge(source: unknown, destination: unknown, property?: string): unknown {
    if (isEmptyPropertyValue(source)) return destination;
    if (isEmptyPropertyValue(destination)) return source;
    if (Array.isArray(source) || Array.isArray(destination)) {
        return mergeArrays(
            Array.isArray(source) ? source : [source],
            Array.isArray(destination) ? destination : [destination],
            property,
        );
    }
    if (typeof source === 'object' && typeof destination === 'object') {
        const sourceObject = source as Record<string, unknown>;
        const out: Record<string, unknown> = { ...(destination as Record<string, unknown>) };
        for (const key of Object.keys(sourceObject)) {
            out[key] = key in out ? deepMerge(sourceObject[key], out[key], key) : sourceObject[key];
        }
        return out;
    }
    return source;
}

/**
 * The key of `record` that names `property`, ignoring case as Obsidian does for property names;
 * an exact match wins. Undefined when the record has no such property.
 */
export function findPropertyKey(record: Record<string, unknown>, property: string): string | undefined {
    if (Object.prototype.hasOwnProperty.call(record, property)) return property;
    const lower = property.toLowerCase();
    return Object.keys(record).find((key) => key.toLowerCase() === lower);
}

/**
 * Union several notes' properties. Property names match regardless of case; the first spelling seen
 * is kept. Lists accumulate every distinct value. For a single value, the
 * first non-empty value wins; with `gatherConflicts`, every distinct value is gathered into a list of
 * candidates instead, in the order the inputs give them (see `findScalarConflicts`).
 */
export function unionFrontmatter(
    inputs: Record<string, unknown>[],
    options?: { gatherConflicts?: boolean },
): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const input of inputs) {
        for (const [inputKey, value] of Object.entries(input)) {
            if (isEmptyPropertyValue(value)) continue;
            const key = findPropertyKey(result, inputKey) ?? inputKey;
            if (!(key in result)) {
                result[key] = Array.isArray(value) ? mergeArrays(value, [], key) : value;
                continue;
            }
            const existing = result[key];
            if (Array.isArray(existing) && Array.isArray(value)) {
                result[key] = mergeArrays(value, existing, key);
            } else if (options?.gatherConflicts) {
                const merged = mergeArrays(Array.isArray(value) ? value : [value], Array.isArray(existing) ? existing : [existing], key);
                result[key] = merged.length === 1 && !Array.isArray(existing) && !Array.isArray(value) ? merged[0] : merged;
            }
        }
    }
    return result;
}

/**
 * The properties of a `unionFrontmatter(..., { gatherConflicts: true })` result whose notes gave
 * different single values: list-valued entries of properties the vault does not use as lists.
 */
export function findScalarConflicts(catalog: VaultMetadataCatalog, union: Record<string, unknown>): Record<string, unknown[]> {
    const conflicts: Record<string, unknown[]> = {};
    for (const [key, value] of Object.entries(union)) {
        if (Array.isArray(value) && !isListProperty(catalog, key)) conflicts[key] = value;
    }
    return conflicts;
}
