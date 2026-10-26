import { RowNavigator } from '../modal/row-navigator';
import {
    getPropertySuggestions, getPropertyType, isListProperty, normalizeTag,
    type VaultMetadataCatalog, type VaultPropertyType,
} from './catalog';
import { datetimePickerOptions } from './datetime';
import type { ValuePickerOptions } from './picker';

export interface PropertyTypeChoice {
    label: string;
    icon: string;
    widget?: string;
    type?: VaultPropertyType;
}

export const PROPERTY_TYPE_CHOICES: readonly PropertyTypeChoice[] = [
    { label: 'Automatic', icon: 'wand-2' },
    { label: 'Text', icon: 'align-left', widget: 'text', type: 'text' },
    { label: 'List', icon: 'list', widget: 'multitext', type: 'list' },
    { label: 'Number', icon: 'binary', widget: 'number', type: 'number' },
    { label: 'Checkbox', icon: 'check-square', widget: 'checkbox', type: 'checkbox' },
    { label: 'Date', icon: 'calendar', widget: 'date', type: 'date' },
    { label: 'Date & time', icon: 'clock', widget: 'datetime', type: 'datetime' },
];

export function propertyTypeLabel(name: string, isList: boolean, type?: string): string {
    if (name === 'tags' || name === 'tag') return 'Tags';
    if (isList) return 'List';
    return PROPERTY_TYPE_CHOICES.find((choice) => choice.type !== undefined && choice.type === type)?.label ?? 'Text';
}

export function propertyTypeIcon(label: string): string {
    if (label === 'Tags') return 'tags';
    return PROPERTY_TYPE_CHOICES.find((choice) => choice.label === label)?.icon ?? 'align-left';
}

/** Shared property-name presentation; consumers may narrow the suggestions. */
export function propertyNamePickerOptions(
    catalog: () => VaultMetadataCatalog,
): Pick<ValuePickerOptions, 'suggestions' | 'kind' | 'selectedValueStyle' | 'getValuePresentation'> {
    return {
        suggestions: () => catalog().properties.map(({ name }) => name),
        kind: 'property',
        selectedValueStyle: 'plain',
        getValuePresentation: (name) => {
            const snapshot = catalog();
            const label = propertyTypeLabel(name.toLowerCase(), isListProperty(snapshot, name), getPropertyType(snapshot, name));
            return { icon: propertyTypeIcon(label), label };
        },
    };
}

/** A single match value, not a replacement for the property's entire list. */
export function propertyValuePickerOptions(
    catalog: VaultMetadataCatalog,
    name: string,
    initial: string,
    textMatch = false,
): ValuePickerOptions {
    const type = getPropertyType(catalog, name);
    const tags = name.toLowerCase() === 'tags' || name.toLowerCase() === 'tag';
    return {
        suggestions: type === 'checkbox' ? ['false', 'true'] : getPropertySuggestions(catalog, name),
        kind: 'value',
        context: name,
        multiple: false,
        showSingleValueChip: true,
        selectedValueStyle: tags ? 'tag' : 'plain',
        normalizeValue: tags ? normalizeTag : undefined,
        allowCreate: textMatch || type !== 'checkbox',
        inputType: 'text',
        parseInputValue: undefined,
        formatInputValue: undefined,
        confirmNewEntries: true,
        ...(!textMatch && type === 'number' ? { inputType: 'number', confirmNewEntries: false } : {}),
        ...(!textMatch && type === 'date' ? { inputType: 'date', confirmNewEntries: false } : {}),
        ...(!textMatch && type === 'datetime' ? { ...datetimePickerOptions(initial), confirmNewEntries: false } : {}),
    };
}

/** Reuses modal row interactions without trapping Tab inside a settings page. */
export function navigatePropertyRows(root: HTMLElement, rows: readonly HTMLElement[]): () => void {
    const doc = root.ownerDocument;
    if (!doc.querySelector('style[data-commons-property-rows]')) {
        const style = doc.createElement('style');
        style.setAttribute('data-commons-property-rows', '');
        style.textContent = `
            .commons-property-row:focus {
                outline: 2px solid var(--interactive-accent);
                outline-offset: 2px;
                border-radius: var(--input-radius, 5px);
            }
            .commons-property-row.is-open { background: var(--background-secondary); }
        `;
        doc.head.appendChild(style);
    }
    for (const row of rows) {
        row.classList.add('commons-property-row');
        row.tabIndex = 0;
        row.setAttribute('aria-description', 'Enter or click to edit; Escape to return to the row; arrows or Ctrl+N/P to move between rows.');
    }
    const rowNavigation = new RowNavigator({
        root,
        rowSelector: '.commons-property-row',
        stopSelector: '.commons-property-row',
        openClass: 'is-open',
        trapFocus: false,
        escapeToRow: true,
        rowShortcuts: true,
        openRow: (row) => (row.querySelector<HTMLElement>('input') ?? row.querySelector<HTMLElement>('button, select'))?.focus(),
    });
    rowNavigation.attach();
    return rowNavigation.detach.bind(rowNavigation);
}
