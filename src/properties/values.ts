/** Empty frontmatter values are omitted without dropping false or zero. */
export function isEmptyPropertyValue(value: unknown): boolean {
    return (
        value === null ||
        value === undefined ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
    );
}

/** Displays a parsed property value in a conflict option or provenance key. */
export function formatRawValue(value: unknown): string {
    return Array.isArray(value) ? value.join(', ') : String(value);
}
