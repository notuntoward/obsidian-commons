import { describe, expect, it, vi } from 'vitest';
import {
    propertyNamePickerOptions,
    propertyTypeLabel,
    propertyTypeIcon,
    propertyValuePickerOptions,
    navigatePropertyRows,
    ValuePicker,
    type VaultMetadataCatalog,
} from '../src/properties';
import { MockAbstractInputSuggest, MockApp } from '../src/testing/obsidian-mock';

const catalog: VaultMetadataCatalog = {
    properties: [
        { name: 'status', kinds: ['string'], values: ['Done', 'Pending'] },
        { name: 'due', kinds: ['string'], values: ['2026-10-26'] },
        { name: 'archived', kinds: ['boolean'], values: ['true'] },
    ],
    tags: ['project'],
    declaredTypes: { due: 'date', archived: 'checkbox' },
};

describe('shared property presentation', () => {
    it.each([
        ['tags', true, undefined, 'Tags', 'tags'],
        ['status', false, 'text', 'Text', 'align-left'],
        ['due', false, 'date', 'Date', 'calendar'],
        ['archived', false, 'checkbox', 'Checkbox', 'check-square'],
        ['count', false, 'number', 'Number', 'binary'],
        ['items', true, undefined, 'List', 'list'],
        ['unindexed', false, undefined, 'Text', 'align-left'],
    ] as const)('uses the Property Porter label and icon for %s', (name, list, type, label, icon) => {
        expect(propertyTypeLabel(name, list, type)).toBe(label);
        expect(propertyTypeIcon(label)).toBe(icon);
    });

    it('decorates selected names and suggestions without making property names tag bubbles', () => {
        const container = document.body.createDiv();
        const picker = new ValuePicker(new MockApp() as never, container, {
            ...propertyNamePickerOptions(() => catalog),
            value: ['due'],
        });
        const chip = container.querySelector('.commons-property-picker-chip')!;
        expect(chip.classList.contains('is-plain')).toBe(true);
        expect(chip.querySelector('[data-icon="calendar"]')).not.toBeNull();
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        const row = document.createElement('div');
        suggest.renderSuggestion(suggest.suggestions('archived')[0], row);
        expect(row.querySelector('[data-icon="check-square"]')).not.toBeNull();
        expect(row.textContent).toContain('archived');
        expect(row.title).toBe('Checkbox');
        picker.destroy();
        container.remove();
    });

    it('uses native dates, both checkbox choices, and tag normalization for match values', () => {
        expect(propertyValuePickerOptions(catalog, 'due', '')).toMatchObject({ inputType: 'date' });
        const checkbox = propertyValuePickerOptions(catalog, 'archived', '');
        expect(checkbox.suggestions).toEqual(['false', 'true']);
        expect(checkbox.allowCreate).toBe(false);
        const tags = propertyValuePickerOptions(catalog, 'tags', '');
        expect(tags.selectedValueStyle).toBe('tag');
        expect(tags.normalizeValue?.('#project')).toBe('project');
        expect(propertyValuePickerOptions(catalog, 'status', '').selectedValueStyle).toBe('plain');
    });

    it('updates the same input when switching property types and preserves match text in contains mode', () => {
        const container = document.body.createDiv();
        const onChange = vi.fn();
        const picker = new ValuePicker(new MockApp() as never, container, {
            ...propertyValuePickerOptions(catalog, 'status', ''),
            onChange,
        });
        const input = picker.inputEl;
        picker.updateOptions(propertyValuePickerOptions(catalog, 'due', ''));
        expect(picker.inputEl).toBe(input);
        expect(input.type).toBe('date');
        input.value = '2026-10-27';
        input.dispatchEvent(new Event('change'));
        expect(onChange).toHaveBeenLastCalledWith(['2026-10-27']);
        picker.updateOptions(propertyValuePickerOptions(catalog, 'due', '2026-10-27', true));
        expect(input.type).toBe('text');
        expect(picker.getValue()).toEqual(['2026-10-27']);
        picker.destroy();
        container.remove();
    });

    it('installs row navigation and styling in the owning pop-out document and disposes listeners', () => {
        const doc = document.implementation.createHTMLDocument('popout');
        const root = doc.body.createDiv();
        const row = root.createDiv();
        const input = row.createEl('input');
        let active: Element = row;
        Object.defineProperty(doc, 'activeElement', { get: () => active });
        row.focus = () => { active = row; };
        input.focus = () => { active = input; };
        const dispose = navigatePropertyRows(root, [row]);
        expect(doc.querySelector('style[data-commons-property-rows]')).not.toBeNull();
        row.click();
        expect(doc.activeElement).toBe(input);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(doc.activeElement).toBe(row);
        dispose();
        row.click();
        expect(doc.activeElement).toBe(row);
    });
});
