import { describe, expect, it, vi } from 'vitest';
import {
    collectVaultMetadata,
    getPropertySuggestions,
    getPropertyType,
    isListProperty,
    normalizeTag,
    setDeclaredPropertyWidget,
    ValuePicker,
} from '../src/properties';
import { MockAbstractInputSuggest, MockApp, MockMenu, MockModal, MockTFile } from '../src/testing/obsidian-mock';

function pressConfirmationKey(modal: MockModal, key: string, init: KeyboardEventInit = {}): void {
    const registration = (modal.scope as any).registrations.find(
        (entry: any) => entry.key === key && entry.modifiers === null,
    );
    expect(registration, 'key registration').toBeDefined();
    registration.func(new KeyboardEvent('keydown', { key, ...init }));
}

describe('vault metadata catalog', () => {
    it('collects properties, scalar and list values, and vault tags', () => {
        const app = new MockApp();
        const file = new MockTFile('Notes/example.md');
        app.vault.getMarkdownFiles = () => [file];
        app.metadataCache.setFileCache(file, {
            frontmatter: {
                title: 'Example',
                tags: ['#project', 'research'],
                category: ['notes', 'reference'],
                priority: 2,
                archived: false,
                metadata: { nested: true },
                position: { start: 0, end: 1 },
            },
            tags: [{ tag: '#inline-tag' }],
        });

        const catalog = collectVaultMetadata(app as any);

        expect(catalog.properties.find(({ name }) => name === 'title')).toMatchObject({
            name: 'title',
            kinds: ['string'],
            values: ['Example'],
        });
        expect(catalog.properties.find(({ name }) => name === 'category')).toMatchObject({
            name: 'category',
            kinds: ['string-list'],
            values: ['notes', 'reference'],
        });
        expect(catalog.properties.find(({ name }) => name === 'priority')).toMatchObject({
            kinds: ['number'],
            values: ['2'],
        });
        expect(catalog.properties.find(({ name }) => name === 'archived')).toMatchObject({
            kinds: ['boolean'],
            values: ['false'],
        });
        expect(catalog.properties.find(({ name }) => name === 'metadata')).toMatchObject({
            kinds: ['object'],
            values: [],
        });
        expect(catalog.properties.some(({ name }) => name === 'position')).toBe(false);
        expect(catalog.tags).toEqual(['inline-tag', 'project', 'research']);
        expect(getPropertySuggestions(catalog, 'tags')).toEqual(catalog.tags);
        expect(getPropertySuggestions(catalog, 'title')).toEqual(['Example']);
        expect(getPropertyType(catalog, 'title')).toBe('text');
        expect(isListProperty(catalog, 'priority')).toBe(false);
        expect(isListProperty(catalog, 'title')).toBe(false);
        expect(isListProperty(catalog, 'category')).toBe(true);
        expect(isListProperty(catalog, 'tags')).toBe(true);
        expect(isListProperty(catalog, 'unindexed')).toBe(false);
    });

    it('aggregates mixed observed types and values without coercing objects', () => {
        const app = new MockApp();
        const first = new MockTFile('first.md');
        const second = new MockTFile('second.md');
        app.vault.getMarkdownFiles = () => [first, second];
        app.metadataCache.setFileCache(first, {
            frontmatter: { status: 'ready', labels: ['one', 'two'] },
        });
        app.metadataCache.setFileCache(second, {
            frontmatter: { status: 3, labels: ['three', 4] },
        });

        const catalog = collectVaultMetadata(app as any);

        expect(catalog.properties.find(({ name }) => name === 'status')).toMatchObject({
            kinds: ['string', 'number'],
            values: ['3', 'ready'],
        });
        expect(catalog.properties.find(({ name }) => name === 'labels')).toMatchObject({
            kinds: ['string-list', 'list'],
            values: ['4', 'one', 'three', 'two'],
        });
        expect(getPropertyType(catalog, 'status')).toBe('unknown');
    });

    it('can collect metadata from a caller-provided file scope', () => {
        const app = new MockApp();
        const visible = new MockTFile('visible.md');
        const elsewhere = new MockTFile('elsewhere.md');
        app.vault.getMarkdownFiles = () => [visible, elsewhere];
        app.metadataCache.setFileCache(visible, { frontmatter: { selected: 'yes' } });
        app.metadataCache.setFileCache(elsewhere, { frontmatter: { hidden: 'no' } });

        expect(
            collectVaultMetadata(app as any, [visible as any]).properties.map(({ name }) => name),
        ).toEqual(['selected']);
    });

    it('infers date and datetime property types from consistently formatted values', () => {
        const app = new MockApp();
        const date = new MockTFile('date.md');
        const datetime = new MockTFile('datetime.md');
        app.vault.getMarkdownFiles = () => [date, datetime];
        app.metadataCache.setFileCache(date, {
            frontmatter: { modified: '2026-10-24' },
        });
        app.metadataCache.setFileCache(datetime, {
            frontmatter: { created: '2026-10-24T12:47:41Z' },
        });

        const catalog = collectVaultMetadata(app as any);

        expect(getPropertyType(catalog, 'modified')).toBe('date');
        expect(getPropertyType(catalog, 'created')).toBe('datetime');
        expect(getPropertyType(catalog, 'missing')).toBeUndefined();
        expect(getPropertyType(catalog, 'raw', ['2026-10-24T12:47:41Z'])).toBe('datetime');
        expect(getPropertyType(catalog, 'unknown', ['ordinary text'])).toBeUndefined();
    });

    it('uses the property types declared in Obsidian over inference from values', () => {
        const app = new MockApp();
        const note = new MockTFile('note.md');
        app.vault.getMarkdownFiles = () => [note];
        app.metadataCache.setFileCache(note, {
            frontmatter: { created_date: '2025-11-13T12:40:12-08:00', mixed: '2026-07-14', plain: '2026-07-14' },
        });
        const declared: Record<string, { name: string; widget: string }> = {
            created_date: { name: 'created_date', widget: 'datetime' },
            mixed: { name: 'mixed', widget: 'date' },
            plain: { name: 'plain', widget: 'text' },
            bogus_date: { name: 'bogus_date', widget: 'datetime' },
            labels: { name: 'labels', widget: 'multitext' },
            done: { name: 'done', widget: 'checkbox' },
        };
        (app as any).metadataTypeManager = { getAllProperties: () => declared };

        const catalog = collectVaultMetadata(app as any);

        expect(getPropertyType(catalog, 'created_date', ['not a date'])).toBe('datetime');
        expect(getPropertyType(catalog, 'Mixed')).toBe('date');
        expect(getPropertyType(catalog, 'plain')).toBe('text');
        expect(getPropertyType(catalog, 'bogus_date')).toBe('datetime');
        expect(getPropertyType(catalog, 'labels')).toBe('list');
        expect(getPropertyType(catalog, 'done')).toBe('checkbox');
        expect(isListProperty(catalog, 'labels')).toBe(true);
    });

    it('treats a property with only date and date-time values as a date-time', () => {
        const app = new MockApp();
        const a = new MockTFile('a.md');
        const b = new MockTFile('b.md');
        app.vault.getMarkdownFiles = () => [a, b];
        app.metadataCache.setFileCache(a, { frontmatter: { when: '2025-11-13T12:40:12-08:00' } });
        app.metadataCache.setFileCache(b, { frontmatter: { when: '2026-07-14' } });

        expect(getPropertyType(collectVaultMetadata(app as any), 'when')).toBe('datetime');
    });

    it('normalizes the leading hash from tag values', () => {
        expect(normalizeTag('  ##topic/subtopic  ')).toBe('topic/subtopic');
        expect(normalizeTag('  ')).toBe('');
    });
});

describe('ValuePicker', () => {
    it('notifies when the current suggestion is reselected after editing the input', () => {
        const onChange = vi.fn();
        const picker = new ValuePicker(new MockApp() as any, document.createElement('div'), {
            suggestions: ['Articles'], value: 'Articles', multiple: false, onChange,
        });
        try {
            picker.inputEl.value = 'Art';
            picker.inputEl.dispatchEvent(new Event('input'));
            const suggest = MockAbstractInputSuggest.instances.at(-1)!;
            suggest.select(suggest.suggestions('Art').find((option) => option.kind === 'suggestion')!);
            expect(picker.inputEl.value).toBe('Articles');
            expect(onChange).toHaveBeenCalledExactlyOnceWith(['Articles']);
            suggest.select(suggest.suggestions('Articles').find((option) => option.kind === 'suggestion')!);
            expect(onChange).toHaveBeenCalledOnce();
        } finally {
            picker.destroy();
        }
    });

    it('reports a newly chosen property type before committing its value, but not for existing entries', () => {
        const calls: unknown[] = [];
        const picker = new ValuePicker(new MockApp() as any, document.createElement('div'), {
            suggestions: ['status'],
            kind: 'property',
            typeChoices: [
                { id: 'auto', label: 'Automatic', icon: 'wand-2' },
                { id: 'number', label: 'Number', icon: 'binary' },
            ],
            onNewEntryType: (value, type) => calls.push(['type', value, type]),
            onChange: (values) => calls.push(['change', values]),
        });
        try {
            const suggest = MockAbstractInputSuggest.instances.at(-1)!;
            picker.inputEl.value = 'new-field';
            suggest.select(suggest.suggestions().find((option) => option.kind === 'create')!);
            const modal = MockModal.instances.at(-1)!;
            modal.contentEl.querySelector<HTMLButtonElement>('.commons-new-entry-type')!.click();
            MockMenu.last!.items[1]!.click();
            (modal as any).openedAt -= 151;
            pressConfirmationKey(modal, 'Enter', { ctrlKey: true });
            expect(calls).toEqual([
                ['type', 'new-field', 'number'],
                ['change', ['new-field']],
            ]);

            calls.length = 0;
            picker.inputEl.value = 'status';
            suggest.select(suggest.suggestions().find((option) => option.kind === 'suggestion')!);
            expect(calls).toEqual([['change', ['new-field', 'status']]]);
        } finally {
            picker.destroy();
        }
    });

    it('treats knownValues as existing entries even when they are not suggestions', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['catalog-value'],
            knownValues: ['copied-value'],
            value: 'copied-value',
            multiple: false,
            showSingleValueChip: true,
        });

        const chip = picker.rootEl.querySelector<HTMLElement>('.commons-property-picker-chip');
        expect(chip?.dataset.entry).toBeUndefined();
        expect(chip?.querySelector('.commons-property-picker-new-badge')).toBeNull();
        expect(picker.rootEl.querySelector<HTMLElement>('.commons-property-picker-status')?.hidden).toBe(true);
        picker.destroy();
    });

    it('suppresses new badges and status for every value when requested', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: [],
            value: 'unlisted-date',
            multiple: false,
            showSingleValueChip: true,
            suppressNewBadge: true,
        });

        const chip = picker.rootEl.querySelector<HTMLElement>('.commons-property-picker-chip');
        expect(chip?.dataset.entry).toBeUndefined();
        expect(chip?.querySelector('.commons-property-picker-new-badge')).toBeNull();
        expect(picker.rootEl.querySelector<HTMLElement>('.commons-property-picker-status')?.hidden).toBe(true);
        picker.destroy();
    });

    it('still requires confirmation for a typed value when new badges are suppressed', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['existing'],
            suppressNewBadge: true,
        });
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        const createOption = suggest.suggestions('typed-value').find((option) => option.kind === 'create');

        expect(createOption).toBeDefined();
        suggest.select(createOption!);

        expect(picker.getValue()).toEqual([]);
        expect(MockModal.instances.at(-1)?.titleEl.textContent).toBe('No value named "typed-value".');
        picker.destroy();
    });

    it('can accept typed date values without confirmation', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: [],
            confirmNewEntries: false,
        });
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        const createOption = suggest.suggestions('2026-10-24').find((option) => option.kind === 'create');
        const modalCount = MockModal.instances.length;

        suggest.select(createOption!);

        expect(picker.getValue()).toEqual(['2026-10-24']);
        expect(MockModal.instances).toHaveLength(modalCount);
        picker.destroy();
    });

    it('uses a native date-time input and preserves the stored offset through input parsing', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['2026-10-24T10:00:00-07:00'],
            multiple: false,
            showSingleValueChip: true,
            inputType: 'datetime-local',
            parseInputValue: (value) => `${value}-07:00`,
        });

        expect(picker.inputEl.type).toBe('datetime-local');
        expect(MockAbstractInputSuggest.instances.at(-1)?.suggestions('2026-10-24T10:00')).toEqual([]);
        picker.inputEl.value = '2026-10-24T11:30';
        picker.inputEl.dispatchEvent(new Event('change', { bubbles: true }));

        expect(picker.getValue()).toEqual(['2026-10-24T11:30-07:00']);
        expect(picker.inputEl.value).toBe('');
        picker.destroy();
    });

    it('keeps the selected native date visible and formats stored values back to the input', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: [],
            multiple: false,
            inputType: 'datetime-local',
            parseInputValue: (value) => `${value}-07:00`,
            formatInputValue: (value) => value.replace(/(?:Z|[+-]\d{2}:\d{2})$/i, ''),
        });

        picker.inputEl.value = '2026-10-24T11:30';
        picker.inputEl.dispatchEvent(new Event('change', { bubbles: true }));

        expect(picker.getValue()).toEqual(['2026-10-24T11:30-07:00']);
        expect(picker.inputEl.value).toBe('2026-10-24T11:30');

        picker.inputEl.value = '2026-10-25T09:15';
        picker.inputEl.dispatchEvent(new Event('change', { bubbles: true }));

        expect(picker.getValue()).toEqual(['2026-10-25T09:15-07:00']);
        expect(picker.inputEl.value).toBe('2026-10-25T09:15');
        picker.destroy();
    });

    it.each(['date', 'datetime-local'] as const)(
        'does not commit a partially typed year in a native %s input until it is complete or blurred',
        (inputType) => {
            const app = new MockApp();
            const container = document.createElement('div');
            const onChange = vi.fn();
            const picker = new ValuePicker(app as any, container, {
                suggestions: [],
                multiple: false,
                inputType,
                onChange,
            });
            const time = inputType === 'date' ? '' : 'T10:00';

            for (const partial of ['0002', '0020', '0202']) {
                picker.inputEl.value = `${partial}-02-03${time}`;
                picker.inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            expect(onChange).not.toHaveBeenCalled();
            expect(picker.getValue()).toEqual([]);

            picker.inputEl.value = `2026-02-03${time}`;
            picker.inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            expect(onChange).toHaveBeenCalledTimes(1);
            expect(picker.getValue()).toEqual([`2026-02-03${time}`]);

            picker.inputEl.value = `0202-02-03${time}`;
            picker.inputEl.dispatchEvent(new Event('change', { bubbles: true }));
            picker.inputEl.dispatchEvent(new Event('blur'));
            expect(picker.getValue()).toEqual([`0202-02-03${time}`]);
            picker.destroy();
        },
    );

    it('caps native date inputs at year 9999 so the year field advances after four digits', () => {
        const app = new MockApp();
        for (const [inputType, max] of [
            ['date', '9999-12-31'],
            ['datetime-local', '9999-12-31T23:59'],
        ] as const) {
            const picker = new ValuePicker(app as any, document.createElement('div'), {
                suggestions: [],
                multiple: false,
                inputType,
            });
            expect(picker.inputEl.max).toBe(max);
            picker.destroy();
        }
    });

    it('can hold back suggestions until the user types', () => {
        const app = new MockApp();
        const picker = new ValuePicker(app as any, document.createElement('div'), {
            suggestions: ['alpha', 'beta'],
            multiple: true,
            suggestOnEmpty: false,
        });
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        expect(suggest.suggestions('')).toEqual([]);
        expect(suggest.suggestions('al').length).toBeGreaterThan(0);
        picker.destroy();

        const open = new ValuePicker(app as any, document.createElement('div'), {
            suggestions: ['alpha', 'beta'],
            multiple: true,
        });
        expect(MockAbstractInputSuggest.instances.at(-1)!.suggestions('').length).toBe(2);
        open.destroy();
    });

    it('does not clear a single native date value while typing when custom values are not allowed', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: [],
            multiple: false,
            inputType: 'date',
            allowCreate: false,
            value: ['2026-01-01'],
        });
        picker.inputEl.value = '0002-01-01';
        picker.inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        expect(picker.getValue()).toEqual(['2026-01-01']);
        picker.destroy();
    });

    it('does not refocus the input after removing a value when configured', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        document.body.appendChild(container);
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['alpha', 'beta'],
            multiple: true,
            value: ['alpha'],
            focusInputAfterRemove: false,
        });
        const removeButton = picker.rootEl.querySelector<HTMLButtonElement>(
            '.commons-property-picker-remove',
        )!;

        removeButton.focus();
        removeButton.click();

        expect(picker.getValue()).toEqual([]);
        expect(document.activeElement).not.toBe(picker.inputEl);
        picker.destroy();
        container.remove();
    });

    it('can render selected values as plain text instead of tag bubbles', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: [],
            multiple: true,
            value: ['topic-note'],
            selectedValueStyle: 'plain',
        });

        expect(
            picker.rootEl.querySelector('.commons-property-picker-chip')?.classList.contains('is-plain'),
        ).toBe(true);

        picker.destroy();
    });

    it('renders removable property names as plain rows without changing tag value defaults', () => {
        const container = document.createElement('div');
        const onChange = vi.fn();
        const picker = new ValuePicker(new MockApp() as any, container, {
            suggestions: ['tags', 'title'],
            value: ['tags', 'title'],
            selectedLayout: 'rows',
            selectedValueStyle: 'plain',
            getValuePresentation: () => ({ icon: 'list', label: 'List' }),
            onChange,
        });
        expect(picker.rootEl.dataset.selectedLayout).toBe('rows');
        expect(picker.rootEl.querySelectorAll('.is-plain')).toHaveLength(2);
        expect(picker.rootEl.querySelectorAll('.commons-property-picker-icon')).toHaveLength(2);
        picker.rootEl.querySelector<HTMLButtonElement>('[aria-label="Remove tags"]')!.click();
        expect(onChange).toHaveBeenCalledWith(['title']);
        picker.updateOptions({ selectedLayout: 'inline' });
        expect(picker.rootEl.dataset.selectedLayout).toBe('inline');
        picker.destroy();
        const tags = new ValuePicker(new MockApp() as any, container, { suggestions: ['project'], value: ['project'] });
        expect(tags.rootEl.dataset.selectedLayout).toBe('inline');
        expect(tags.rootEl.querySelector('.is-plain')).toBeNull();
        tags.destroy();
    });

    it('keeps chip remove controls compact inside Obsidian settings styles', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        container.className = 'setting-item-control';
        const themeStyle = document.createElement('style');
        themeStyle.textContent = `
            .setting-item-control button {
                min-width: 2.5rem;
                min-height: 2.5rem;
                padding: 0.5rem 1rem;
                background: white;
            }
        `;
        document.head.appendChild(themeStyle);
        document.body.appendChild(container);

        const picker = new ValuePicker(app as any, container, {
            suggestions: [],
            value: ['tags'],
        });
        const removeButton = picker.rootEl.querySelector<HTMLButtonElement>(
            'button[aria-label="Remove tags"]',
        );
        const computed = container.ownerDocument.defaultView!.getComputedStyle(removeButton!);

        expect(computed.minWidth).toBe('0px');
        expect(computed.minHeight).toBe('0px');
        expect(computed.padding).toBe('0px');
        expect(computed.backgroundColor).toBe('rgba(0, 0, 0, 0)');

        picker.destroy();
        container.remove();
        themeStyle.remove();
    });

    it('supports a borderless property editor without inheriting fixed settings input widths', () => {
        const container = document.createElement('div');
        container.className = 'setting-item-control';
        const theme = document.createElement('style');
        theme.textContent = '.setting-item-control input { width: 150px; }';
        document.head.append(theme);
        document.body.append(container);
        const picker = new ValuePicker(new MockApp() as any, container, {
            suggestions: ['title'],
            value: ['title'],
            appearance: 'property',
        });
        expect(picker.rootEl.dataset.appearance).toBe('property');
        expect(getComputedStyle(picker.inputEl).width).toBe('100%');
        picker.updateOptions({ appearance: 'default' });
        expect(picker.rootEl.dataset.appearance).toBe('default');
        picker.destroy();
        container.remove();
        theme.remove();
    });
    it('uses Obsidian suggestions for property values and multi-value chips', async () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const onChange = vi.fn();
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['status', 'tags'],
            value: ['title'],
            kind: 'property',
            onChange,
        });
        const input = picker.inputEl;
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;

        input.value = 'tag';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const tagOption = suggest
            .suggestions()
            .find((option) => option.kind === 'suggestion' && option.value === 'tags');
        expect(tagOption).toBeDefined();
        await suggest.select(tagOption!);
        expect(picker.getValue()).toEqual(['title', 'tags']);
        expect(onChange).toHaveBeenLastCalledWith(['title', 'tags']);

        const remove = picker.rootEl.querySelector<HTMLButtonElement>(
            'button[aria-label="Remove title"]',
        );
        remove!.click();
        expect(picker.getValue()).toEqual(['tags']);

        input.value = 'new-field';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const createOption = suggest.suggestions().find((option) => option.kind === 'create');
        expect(createOption?.value).toBe('new-field');
        suggest.select(createOption!);
        const modal = MockModal.instances.at(-1)!;
        expect(modal.titleEl.textContent).toBe('No property named "new-field".');
        expect(picker.getValue()).toEqual(['tags']);
        (modal as any).openedAt -= 151;
        pressConfirmationKey(modal, 'Enter', { ctrlKey: true });
        expect(picker.getValue()).toEqual(['tags', 'new-field']);
        picker.destroy();
        expect(container.childElementCount).toBe(0);
    });

    it('supports a single value without rendering chips', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const onChange = vi.fn();
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['completed', 'urgent'],
            value: 'completed',
            multiple: false,
            onChange,
        });

        expect(picker.getValue()).toEqual(['completed']);
        expect(picker.rootEl.querySelector<HTMLElement>('[data-selected-values]')?.hidden).toBe(true);

        const input = picker.inputEl;
        input.value = 'urgent';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(picker.getValue()).toEqual(['urgent']);
        expect(onChange).toHaveBeenLastCalledWith(['urgent']);
    });

    it('shows a selected single value as a removable chip when enabled', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const onChange = vi.fn();
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['completed', 'urgent'],
            value: 'completed',
            multiple: false,
            showSingleValueChip: true,
            onChange,
        });
        const input = picker.inputEl;
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;

        expect(picker.getValue()).toEqual(['completed']);
        expect(input.value).toBe('');
        expect(picker.rootEl.querySelector('.commons-property-picker-chip')?.textContent).toContain('completed');

        input.value = 'urgent';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(picker.getValue()).toEqual(['completed']);
        const urgent = suggest.suggestions().find((option) => option.value === 'urgent');
        expect(urgent).toBeDefined();
        suggest.select(urgent!);
        expect(picker.getValue()).toEqual(['urgent']);
        expect(onChange).toHaveBeenLastCalledWith(['urgent']);

        picker.rootEl.querySelector<HTMLButtonElement>('button[aria-label="Remove urgent"]')!.click();
        expect(picker.getValue()).toEqual([]);
        expect(picker.rootEl.querySelector<HTMLElement>('[data-selected-values]')?.hidden).toBe(true);
        picker.destroy();
    });

    it('offers existing candidates before allowing a new value', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const onChange = vi.fn();
        const picker = new ValuePicker(app as any, container, {
            kind: 'value',
            context: 'tags',
            suggestions: ['politics'],
            onChange,
        });
        const input = picker.inputEl;
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        const createOption = suggest.suggestions('politcs').find((option) => option.kind === 'create');
        expect(createOption).toMatchObject({ kind: 'create', value: 'politcs' });

        suggest.select(createOption!);
        const modal = MockModal.instances.at(-1)!;
        expect(modal.titleEl.textContent).toBe('No value "politcs" for property "tags".');
        expect(modal.contentEl.textContent).toContain('politics');
        expect(picker.getValue()).toEqual([]);
        (modal as any).openedAt -= 151;
        pressConfirmationKey(modal, 'Enter');

        expect(picker.getValue()).toEqual(['politics']);
        expect(onChange).toHaveBeenLastCalledWith(['politics']);
        expect(input.value).toBe('');
        picker.destroy();
    });

    it('keeps the typed text and selection unchanged when backing out', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        document.body.appendChild(container);
        const onChange = vi.fn();
        const picker = new ValuePicker(app as any, container, {
            kind: 'value',
            suggestions: ['politics'],
            onChange,
        });
        const input = picker.inputEl;
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        input.value = '  politcS  ';
        const createOption = suggest.suggestions(input.value).find((option) => option.kind === 'create');
        expect(createOption?.value).toBe('  politcS  ');

        suggest.select(createOption!);
        const modal = MockModal.instances.at(-1)!;
        expect(modal.titleEl.textContent).toBe('No value named "  politcS  ".');
        modal.contentEl.querySelector<HTMLButtonElement>('button[aria-keyshortcuts="Escape"]')!.click();

        expect(picker.getValue()).toEqual([]);
        expect(onChange).not.toHaveBeenCalled();
        expect(input.value).toBe('  politcS  ');
        expect(document.activeElement).toBe(input);
        picker.destroy();
        container.remove();
    });

    it('marks a confirmed property name as new and explains that it is absent from vault metadata', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            kind: 'property',
            suggestions: ['status'],
            multiple: false,
            showSingleValueChip: true,
        });
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;

        suggest.select(suggest.suggestions('state').find((option) => option.kind === 'create')!);
        const modal = MockModal.instances.at(-1)!;
        (modal as any).openedAt -= 151;
        pressConfirmationKey(modal, 'Enter', { ctrlKey: true });

        const chip = picker.rootEl.querySelector<HTMLElement>('.commons-property-picker-chip');
        expect(chip?.dataset.entry).toBe('new');
        expect(chip?.querySelector('.commons-property-picker-new-badge')?.textContent).toBe('New');
        expect(picker.rootEl.querySelector('.commons-property-picker-status')?.textContent).toContain(
            'not present in vault metadata',
        );
        picker.destroy();
    });
    it('marks an explicitly created value and explains that it is not yet in the property', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            kind: 'value',
            context: 'tags',
            suggestions: ['politics'],
        });
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;
        const createOption = suggest.suggestions('poitics').find((option) => option.kind === 'create');
        suggest.select(createOption!);
        const modal = MockModal.instances.at(-1)!;
        (modal as any).openedAt -= 151;
        pressConfirmationKey(modal, 'Enter', { ctrlKey: true });

        const chip = picker.rootEl.querySelector<HTMLElement>('.commons-property-picker-chip');
        expect(chip?.dataset.entry).toBe('new');
        expect(chip?.querySelector('.commons-property-picker-new-badge')?.textContent).toBe('New');
        expect(picker.rootEl.querySelector('.commons-property-picker-status')?.textContent).toContain(
            'not currently used for "tags"',
        );
        picker.destroy();
    });
    it('does not offer new entries when creation is disabled', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['existing'],
            allowCreate: false,
        });
        const input = picker.inputEl;
        const suggest = MockAbstractInputSuggest.instances.at(-1)!;

        input.value = 'new';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(suggest.suggestions()).toEqual([]);
        expect(picker.getValue()).toEqual([]);
    });

    it('supports the deprecated allowCustom alias for disabling creation', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['existing'],
            allowCustom: false,
        });
        const suggest = MockAbstractInputSuggest.instances.find(({ inputEl }) => inputEl === picker.inputEl)!;

        expect(suggest.suggestions('new')).toEqual([]);
        picker.destroy();
    });

    it('requires a suggested value in single mode when creation is disabled', () => {
        const app = new MockApp();
        const container = document.createElement('div');
        const picker = new ValuePicker(app as any, container, {
            suggestions: ['urgent'],
            multiple: false,
            allowCreate: false,
        });
        const input = picker.inputEl;

        input.value = 'new-entry';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(picker.getValue()).toEqual([]);

        input.value = 'URGENT';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(picker.getValue()).toEqual(['urgent']);
    });
});
describe('setDeclaredPropertyWidget', () => {
    it('assigns the type through the metadata type manager', () => {
        const app = new MockApp();
        const setType = vi.fn();
        (app as any).metadataTypeManager = { setType };
        expect(setDeclaredPropertyWidget(app as any, 'rating', 'number')).toBe(true);
        expect(setType).toHaveBeenCalledWith('rating', 'number');
    });

    it('returns false when the manager is missing or throws', () => {
        const app = new MockApp();
        expect(setDeclaredPropertyWidget(app as any, 'rating', 'number')).toBe(false);
        (app as any).metadataTypeManager = {
            setType: () => {
                throw new Error('boom');
            },
        };
        expect(setDeclaredPropertyWidget(app as any, 'rating', 'number')).toBe(false);
    });
});