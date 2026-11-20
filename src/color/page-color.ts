import { getAllTags, TFile, type App, type CachedMetadata } from 'obsidian';
import { normalizeTag } from '../properties/catalog';

export type PageColorFrontmatterValue = string | number | boolean | null | undefined | PageColorFrontmatterValue[];
export type PageColorFrontmatter = Record<string, PageColorFrontmatterValue>;

/** Includes normalized inline tags alongside frontmatter for page-color rules. */
export function getPageColorRuleProperties(cache: CachedMetadata): PageColorFrontmatter {
    const frontmatter = (cache.frontmatter ?? {});
    const frontmatterTags = Array.isArray(frontmatter.tags)
        ? frontmatter.tags.map(String)
        : frontmatter.tags == null
            ? []
            : [String(frontmatter.tags)];
    const tags = [...new Set([
        ...frontmatterTags,
        ...(getAllTags(cache) ?? []).map(normalizeTag).filter(Boolean),
    ].map(normalizeTag).filter(Boolean))];

    if (tags.length === 0) return frontmatter;
    const properties: PageColorFrontmatter = { ...frontmatter, tags };
    if (!Object.prototype.hasOwnProperty.call(frontmatter, 'tag')) {
        properties.tag = tags;
    }
    return properties;
}

export interface PageColorPluginLike {
    getFileColor?: (file: TFile | string) => string | null;
    linkDecorator?: {
        getMatchingMappingForFile?: (file: TFile) => unknown;
        getResolvedLinkColor?: (mapping: unknown, isUiLabel?: boolean) => string | null;
    };
    settings?: {
        colorMappings?: Array<{
            property: string;
            value: string | string[];
            matchType: 'exact' | 'contains';
            colorLight?: string;
            colorDark?: string;
            linkColorLight?: string;
            linkColorDark?: string;
        }>;
        colorUiLabels?: boolean;
        colorLinks?: boolean;
    };
    isDarkTheme?: boolean;
}

/** Matches list entries by membership or complete unordered equality; scalar contains is substring matching. */
export function matchesPageColorRuleValue(
    propertyValue: unknown,
    ruleValue: string | readonly string[],
    matchType: 'exact' | 'contains',
): boolean {
    if (propertyValue === undefined || propertyValue === null) return false;
    const values = typeof ruleValue === 'string' ? [ruleValue] : ruleValue;
    if (!values.length || (matchType === 'contains' && values.some((value) => !value))) return false;
    if (Array.isArray(propertyValue)) {
        const actual = propertyValue.map(String);
        if (matchType === 'contains') return values.some((value) => actual.includes(value));
        const expected = [...values].sort();
        return actual.length === expected.length &&
            actual.sort().every((value, index) => value === expected[index]);
    }
    if (matchType === 'exact' && typeof propertyValue === 'number') {
        return values.length === 1 && values[0].trim() !== '' &&
            Number.isFinite(propertyValue) && Number(values[0]) === propertyValue;
    }
    let actual: string;
    if (typeof propertyValue === 'string') {
        actual = propertyValue;
    } else if (typeof propertyValue === 'number'
        || typeof propertyValue === 'boolean' || typeof propertyValue === 'bigint') {
        actual = String(propertyValue);
    } else {
        return false;
    }
    return matchType === 'contains'
        ? values.some((value) => actual.includes(value))
        : values.length === 1 && actual === values[0];
}

/**
 * Resolves the page color for a file according to `page-color-prop` rules or frontmatter.
 *
 * Checks in order:
 * 1. The active `page-color-prop` plugin via `getFileColor` or its `linkDecorator`
 * 2. Active `page-color-prop` plugin settings color mappings matched against file metadata
 * 3. Frontmatter property `color`, `page-color`, or `pageColor`
 *
 * When Page Color Prop disables UI-label coloring, no fallback color is applied.
 *
 * @param app - The Obsidian App instance.
 * @param fileOrPath - A `TFile` or vault-relative path string.
 * @returns The resolved color string (hex/hsl/css), or null when uncolored.
 */
export function getFilePageColor(
    app: App,
    fileOrPath: TFile | string | null | undefined,
): string | null {
    if (!app || !fileOrPath) return null;

    let file: TFile | null = null;
    if (typeof fileOrPath === 'string') {
        try {
            const abstract = app.vault?.getAbstractFileByPath?.(fileOrPath);
            if (abstract instanceof TFile) {
                file = abstract;
            } else {
                const resolved = app.metadataCache?.getFirstLinkpathDest?.(fileOrPath, '') ?? null;
                if (resolved instanceof TFile) {
                    file = resolved;
                }
            }
        } catch {
            return null;
        }
    } else if (fileOrPath instanceof TFile || (typeof fileOrPath === 'object' && 'path' in fileOrPath)) {
        file = fileOrPath;
    }

    if (!file) return null;

    // 1. Check live `page-color-prop` plugin if active
    try {
        const plugins = (
            app as unknown as {
                plugins?: {
                    getPlugin?: (id: string) => unknown;
                    plugins?: Record<string, unknown>;
                };
            }
        ).plugins;

        const pcp = (plugins?.getPlugin?.('page-color-prop') ??
            plugins?.plugins?.['page-color-prop']) as PageColorPluginLike | undefined;

        if (pcp) {
            if (typeof pcp.getFileColor === 'function') {
                const color = pcp.getFileColor(file);
                if (color) return color;
            }

            if (
                pcp.linkDecorator &&
                typeof pcp.linkDecorator.getMatchingMappingForFile === 'function' &&
                typeof pcp.linkDecorator.getResolvedLinkColor === 'function'
            ) {
                const mapping = pcp.linkDecorator.getMatchingMappingForFile(file);
                if (mapping) {
                    const color = pcp.linkDecorator.getResolvedLinkColor(mapping, true);
                    if (color) return color;
                }
            }

            if (pcp.settings?.colorUiLabels === false) return null;

            // Fallback matching against pcp settings if linkDecorator returned null/uninitialized
            if (Array.isArray(pcp.settings?.colorMappings)) {
                const cache = app.metadataCache?.getFileCache?.(file);
                if (cache) {
                    const properties = getPageColorRuleProperties(cache);
                    const isDark = pcp.isDarkTheme ?? false;
                    for (let index = pcp.settings.colorMappings.length - 1; index >= 0; index--) {
                        const mapping = pcp.settings.colorMappings[index];
                        const val = properties[mapping.property];
                        if (val === undefined || val === null) continue;
                        if (matchesPageColorRuleValue(val, mapping.value, mapping.matchType)) {
                            const color = isDark
                                ? mapping.linkColorDark || mapping.colorDark
                                : mapping.linkColorLight || mapping.colorLight;
                            if (color) return color;
                            break;
                        }
                    }
                }
            }
        }
    } catch {
        // Plugin query is defensive
    }

    // 2. Direct frontmatter color property fallback (e.g. `color: "#..."`, `page-color: "..."`)
    try {
        const cache = app.metadataCache?.getFileCache?.(file);
        const fm = cache?.frontmatter;
        if (fm) {
            const raw: unknown = fm.color ?? fm['page-color'] ?? fm.pageColor;
            if (typeof raw === 'string' && raw.trim()) {
                return raw.trim();
            }
        }
    } catch {
        // Metadata access error ignored
    }

    return null;
}

/**
 * Applies the resolved page color of a file to an HTML element (typically a file name / title span).
 *
 * Sets:
 * - `el.style.color = color` (direct text color for immediate styling)
 * - `el.style.setProperty('--page-color', color)`
 * - `el.style.setProperty('--page-color-prop-link-color', color)`
 * - `el.classList.add('has-page-color', 'page-color-prop-link')`
 * - `el.setAttribute('data-path', file.path)`
 *
 * If no color matches, clears these styles and classes.
 *
 * @param app - The Obsidian App instance.
 * @param element - The HTML element to color.
 * @param fileOrPath - The file whose page color to apply.
 * @returns The applied color string, or null when cleared.
 */
export function applyFilePageColor(
    app: App,
    element: HTMLElement | null | undefined,
    fileOrPath: TFile | string | null | undefined,
): string | null {
    if (!element) return null;
    if (!fileOrPath) {
        clearFilePageColor(element);
        return null;
    }

    const path = typeof fileOrPath === 'string' ? fileOrPath : fileOrPath.path;
    if (path) {
        element.setAttribute('data-path', path);
    }

    const color = getFilePageColor(app, fileOrPath);
    if (color) {
        element.style.setProperty('--page-color', color);
        element.style.setProperty('--page-color-prop-link-color', color);
        element.style.color = color;
        element.classList.add('has-page-color');
        element.classList.add('page-color-prop-link');
        return color;
    } else {
        clearFilePageColor(element);
        return null;
    }
}

/** Clears page-color styles and classes from an element. */
export function clearFilePageColor(element: HTMLElement | null | undefined): void {
    if (!element) return;
    element.style.removeProperty('--page-color');
    element.style.removeProperty('--page-color-prop-link-color');
    element.style.removeProperty('color');
    element.classList.remove('has-page-color');
    element.classList.remove('page-color-prop-link');
}
