import { getAllTags, type App, type TFile } from 'obsidian';
import { getDeclaredPropertyWidgets } from '../internals';

/** Frontmatter value shapes that the shared property controls may encounter. */
export type FrontmatterValueKind =
    'string' | 'number' | 'boolean' | 'null' | 'string-list' | 'list' | 'object' | 'other';

export interface FrontmatterPropertyInfo {
    name: string;
    /** All value kinds observed for this property across the inspected files. */
    kinds: FrontmatterValueKind[];
    /** Distinct scalar values that are useful as suggestions. */
    values: string[];
}

export interface VaultMetadataCatalog {
    properties: FrontmatterPropertyInfo[];
    /** Vault tags, normalized without the leading `#` used by Obsidian's API. */
    tags: string[];
    /** Types assigned in Obsidian's property settings, keyed by lower-case name. */
    declaredTypes?: Record<string, VaultPropertyType>;
}

export type VaultPropertyType = 'text' | 'number' | 'checkbox' | 'date' | 'datetime' | 'list' | 'unknown';

interface MutablePropertyInfo {
    kinds: Set<FrontmatterValueKind>;
    values: Set<string>;
}

const KIND_ORDER: FrontmatterValueKind[] = [
    'string',
    'number',
    'boolean',
    'null',
    'string-list',
    'list',
    'object',
    'other',
];

/**
 * Removes Obsidian's tag marker and surrounding whitespace for display and
 * selection. Tag hierarchy separators are preserved.
 */
export function normalizeTag(value: string): string {
    return value.trim().replace(/^#+/, '');
}

function findPropertyInfo(catalog: VaultMetadataCatalog, property: string): FrontmatterPropertyInfo | undefined {
    const propertyName = property.trim();
    const normalized = propertyName.toLowerCase();
    return (
        catalog.properties.find((candidate) => candidate.name === propertyName) ??
        catalog.properties.find((candidate) => candidate.name.toLowerCase() === normalized)
    );
}

/**
 * Reads vault property names, scalar/list values, and tags using Obsidian's
 * public metadata APIs. Callers may pass a narrower file set, for example the
 * files currently selected in a multi-file command.
 *
 * Metadata that is not indexed yet is skipped for this snapshot; callers can
 * call again after indexing or when reopening their picker.
 */
export function collectVaultMetadata(app: App, files?: readonly TFile[]): VaultMetadataCatalog {
    let filesToInspect: readonly TFile[];
    try {
        filesToInspect = files ?? app.vault.getMarkdownFiles();
    } catch {
        filesToInspect = [];
    }

    const properties = new Map<string, MutablePropertyInfo>();
    const tags = new Set<string>();

    for (const file of filesToInspect) {
        let cache;
        try {
            cache = app.metadataCache.getFileCache(file);
        } catch {
            continue;
        }
        if (!cache) continue;

        const frontmatter = cache.frontmatter as Record<string, unknown> | undefined;
        if (frontmatter) {
            for (const [name, value] of Object.entries(frontmatter)) {
                // Obsidian adds this positional cache record; it is not a
                // user-authored frontmatter property.
                if (name === 'position' || value === undefined) continue;

                let info = properties.get(name);
                if (!info) {
                    info = { kinds: new Set(), values: new Set() };
                    properties.set(name, info);
                }

                info.kinds.add(getFrontmatterValueKind(value));
                for (const suggestion of getScalarSuggestions(value)) {
                    info.values.add(suggestion);
                }
            }
        }

        try {
            for (const tag of getAllTags(cache) ?? []) {
                const normalized = normalizeTag(tag);
                if (normalized) tags.add(normalized);
            }
        } catch {
            // A bad metadata cache should not prevent property suggestions.
        }
    }

    const orderedProperties = [...properties.entries()]
        .sort(([left], [right]) => compareText(left, right))
        .map(([name, info]) => ({
            name,
            kinds: KIND_ORDER.filter((kind) => info.kinds.has(kind)),
            values: [...info.values].sort(compareText),
        }));

    return {
        properties: orderedProperties,
        tags: [...tags].sort(compareText),
        declaredTypes: getDeclaredTypes(app),
    };
}

const WIDGET_TYPES: Record<string, VaultPropertyType> = {
    text: 'text',
    number: 'number',
    checkbox: 'checkbox',
    date: 'date',
    datetime: 'datetime',
    multitext: 'list',
    tags: 'list',
    aliases: 'list',
};

function getDeclaredTypes(app: App): Record<string, VaultPropertyType> {
    const types: Record<string, VaultPropertyType> = {};
    for (const [name, widget] of Object.entries(getDeclaredPropertyWidgets(app))) {
        const type = WIDGET_TYPES[widget];
        if (type) types[name] = type;
    }
    return types;
}

function getDeclaredType(catalog: VaultMetadataCatalog, property: string): VaultPropertyType | undefined {
    const types = catalog.declaredTypes;
    const key = property.trim().toLowerCase();
    return types && Object.prototype.hasOwnProperty.call(types, key) ? types[key] : undefined;
}

/**
 * Returns true if a property is observed as a list property (multiple values,
 * one per line in YAML) rather than a scalar property across the vault.
 * Tags and aliases are always list properties in Obsidian.
 */
export function isListProperty(catalog: VaultMetadataCatalog, property: string): boolean {
    const propertyName = property.trim();
    const normalized = propertyName.toLowerCase();
    if (normalized === 'tag' || normalized === 'tags' || normalized === 'alias' || normalized === 'aliases') {
        return true;
    }

    const info = findPropertyInfo(catalog, propertyName);
    if (getDeclaredType(catalog, propertyName) === 'list') return true;
    if (!info) return false;
    return info.kinds.includes('string-list') || info.kinds.includes('list');
}

/**
 * Infers a property type from observed frontmatter values. Date and datetime
 * are returned only when all observed string values use the same ISO format.
 */
export function getPropertyType(
    catalog: VaultMetadataCatalog,
    property: string,
    observedValues: readonly string[] = [],
): VaultPropertyType | undefined {
    const propertyName = property.trim();
    const normalized = propertyName.toLowerCase();
    if (!propertyName) return undefined;

    if (normalized === 'tag' || normalized === 'tags' || normalized === 'alias' || normalized === 'aliases') {
        return 'list';
    }

    const declared = getDeclaredType(catalog, propertyName);
    if (declared) return declared;

    const info = findPropertyInfo(catalog, propertyName);
    if (!info) return inferStringPropertyType(observedValues);
    if (info.kinds.includes('string-list') || info.kinds.includes('list')) return 'list';
    if (info.kinds.length !== 1) return 'unknown';

    switch (info.kinds[0]) {
        case 'string':
            return inferStringPropertyType(observedValues.length ? observedValues : info.values) ?? 'text';
        case 'number':
            return 'number';
        case 'boolean':
            return 'checkbox';
        default:
            return 'unknown';
    }
}

function inferStringPropertyType(values: readonly string[]): 'date' | 'datetime' | undefined {
    if (!values.length) return undefined;
    if (values.every(isIsoDateTime)) return 'datetime';
    if (values.every(isIsoDate)) return 'date';
    if (values.every((value) => isIsoDate(value) || isIsoDateTime(value))) return 'datetime';
    return undefined;
}

export function getPropertySuggestions(catalog: VaultMetadataCatalog, property: string): string[] {
    const propertyName = property.trim();
    const normalizedProperty = propertyName.toLowerCase();
    if (normalizedProperty === 'tag' || normalizedProperty === 'tags') {
        return [...catalog.tags];
    }

    const info = findPropertyInfo(catalog, propertyName);
    return info ? [...info.values] : [];
}

function isIsoDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function isIsoDateTime(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/i.test(value)) {
        return false;
    }
    return !Number.isNaN(Date.parse(value));
}

function getFrontmatterValueKind(value: unknown): FrontmatterValueKind {
    if (value === null) return 'null';
    if (Array.isArray(value)) {
        return value.every((item) => typeof item === 'string') ? 'string-list' : 'list';
    }
    if (typeof value === 'string') return 'string';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (typeof value === 'object') return 'object';
    return 'other';
}

function getScalarSuggestions(value: unknown): string[] {
    const values = Array.isArray(value) ? value : [value];
    const suggestions: string[] = [];

    for (const item of values) {
        if (typeof item === 'string') {
            if (item.trim()) suggestions.push(item);
        } else if (typeof item === 'number' || typeof item === 'boolean') {
            suggestions.push(String(item));
        }
    }

    return suggestions;
}

function compareText(left: string, right: string): number {
    return left.toLowerCase().localeCompare(right.toLowerCase()) || left.localeCompare(right);
}
