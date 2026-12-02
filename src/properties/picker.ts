import { AbstractInputSuggest, setIcon, type App } from 'obsidian';
import { searchItems } from '../search';
import {
    ConfirmNewEntryModal,
    type NewEntryKind,
    type NewEntryResolution,
    type NewEntryTypeChoice,
} from './confirm-new-entry-modal';
import { rankCandidates } from './rank-candidates';

export interface ValuePickerOptions {
    /** Static suggestions or a callback for values that should be read lazily. */
    suggestions: readonly string[] | (() => readonly string[]);
    /** One value for single mode, or a list of selected values for multiple mode. */
    value?: string | readonly string[];
    /** Defaults to multiple selection. */
    multiple?: boolean;
    /** Allow explicitly confirmed entries that are not in the suggestions. Defaults to true. */
    allowCreate?: boolean;
    /** @deprecated Use allowCreate. */
    allowCustom?: boolean;
    /** Describes the kind of entry being selected. Defaults to `value`. */
    kind?: NewEntryKind;
    /** CSS class prefix for the confirmation modal; defaults to commons. */
    classPrefix?: string;
    /** Optional property name that provides context when selecting a value. */
    context?: string | (() => string);
    /** In single mode, show the chosen value as a removable chip beside the search input. */
    showSingleValueChip?: boolean;
    /** Display selected values as tag bubbles or plain text; defaults to tag bubbles. */
    selectedValueStyle?: 'tag' | 'plain';
    /** Borderless property-row presentation; defaults to a bordered control. */
    appearance?: 'default' | 'property';
    /** Stack selected entries in aligned rows instead of wrapping inline. */
    selectedLayout?: 'inline' | 'rows';
    /** Refocus the input after removing a selected value. Defaults to true. */
    focusInputAfterRemove?: boolean;
    /** Additional existing values that are not present in the suggestion source. */
    knownValues?: readonly string[];
    /** Hide new-entry badges and status for all selected values. */
    suppressNewBadge?: boolean;
    /** Defaults to true; date entries may be accepted without confirmation. */
    confirmNewEntries?: boolean;
    /** Use the browser's native date/time control instead of a text input. */
    inputType?: 'text' | 'number' | 'date' | 'datetime-local';
    /** Converts native date/time input text to the value stored by the picker. */
    parseInputValue?: (value: string) => string;
    /** Converts a stored value to the text displayed by a native date/time input. */
    formatInputValue?: (value: string) => string;
    /** Defaults to true. When false, suggestions appear only after the user types. */
    suggestOnEmpty?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    maxSuggestions?: number;
    normalizeValue?: (value: string) => string;
    getCreateLabel?: (value: string) => string;
    /** Type icon and accessible label for selected entries and existing suggestions. */
    getValuePresentation?: (value: string) => { icon: string; label: string };
    /** With `kind: 'property'`, offers a type menu in the new-property confirmation. */
    typeChoices?: readonly NewEntryTypeChoice[];
    /** Called with the chosen type id just before `onChange` when a new entry is created. */
    onNewEntryType?: (value: string, typeId: string) => void;
    onChange?: (values: string[]) => void;
}

type PickerOption = { kind: 'suggestion' | 'create'; value: string };

function allowCreation(options: { allowCreate?: boolean; allowCustom?: boolean }): boolean {
    return options.allowCreate ?? options.allowCustom ?? true;
}

/**
 * A compact, theme-aware picker for property names, property values, and tags.
 * Obsidian's native input suggester provides the suggestions; this control adds
 * optional multi-value chips without imposing comma-separated syntax.
 */
export class ValuePicker {
    readonly rootEl: HTMLDivElement;
    readonly inputEl: HTMLInputElement;

    private readonly selectedEl: HTMLDivElement;
    private readonly statusEl: HTMLDivElement;
    private readonly suggester: ValuePickerSuggest;
    private readonly options: ValuePickerOptions;
    private readonly multiple: boolean;
    private readonly showSingleValueChip: boolean;
    private selectedValues: string[] = [];

    constructor(app: App, containerEl: HTMLElement, options: ValuePickerOptions) {
        const doc = containerEl.ownerDocument;
        installPickerStyles(doc);

        this.options = options;
        this.multiple = options.multiple ?? true;
        this.showSingleValueChip = !this.multiple && (options.showSingleValueChip ?? false);

        this.rootEl = doc.createElement('div');
        this.rootEl.className = 'commons-property-picker';
        this.rootEl.dataset.multiple = String(this.multiple);
        this.rootEl.dataset.valueStyle = options.selectedValueStyle ?? 'tag';
        this.rootEl.dataset.appearance = options.appearance ?? 'default';
        this.rootEl.dataset.selectedLayout = options.selectedLayout ?? 'inline';

        this.selectedEl = doc.createElement('div');
        this.selectedEl.className = 'commons-property-picker-selected';
        this.selectedEl.dataset.selectedValues = '';
        this.selectedEl.setAttribute('aria-label', 'Selected values');
        this.selectedEl.hidden = !this.multiple && !this.showSingleValueChip;

        this.inputEl = doc.createElement('input');
        this.inputEl.type = options.inputType ?? 'text';
        if (options.inputType === 'number') this.inputEl.step = 'any';
        this.inputEl.className = 'commons-property-picker-input';
        this.inputEl.autocomplete = 'off';
        // Without a max, Chrome's year field accepts six digits and never advances.
        if (options.inputType === 'date') this.inputEl.max = '9999-12-31';
        if (options.inputType === 'datetime-local') this.inputEl.max = '9999-12-31T23:59';
        this.inputEl.placeholder = options.placeholder ?? '';
        this.inputEl.setAttribute('role', 'combobox');
        this.inputEl.setAttribute('aria-autocomplete', 'list');
        this.inputEl.setAttribute('aria-label', options.ariaLabel ?? 'Choose a value');

        this.statusEl = doc.createElement('div');
        this.statusEl.className = 'commons-property-picker-status';
        this.statusEl.setAttribute('role', 'status');
        this.statusEl.hidden = true;

        this.rootEl.append(this.selectedEl, this.inputEl, this.statusEl);
        containerEl.appendChild(this.rootEl);
        this.suggester = new ValuePickerSuggest(
            app,
            this.inputEl,
            options,
            () => this.selectedValues,
            (value) => this.commitValue(value),
        );
        this.bindEvents();
        this.setValue(options.value ?? []);
    }

    /** Returns a copy; single-value mode returns zero or one value. */
    getValue(): string[] {
        return [...this.selectedValues];
    }

    /** Updates the selection without firing `onChange`. */
    setValue(value: string | readonly string[]): void {
        const values: readonly string[] = typeof value === 'string' ? [value] : value;
        this.selectedValues = unique(values.map((item) => this.normalize(item)).filter(Boolean)).slice(
            0,
            this.multiple ? undefined : 1,
        );

        this.inputEl.value =
            this.multiple || this.showSingleValueChip
                ? ''
                : this.formatInputValue(this.selectedValues[0] ?? '');
        this.renderSelected();
        this.suggester.close();
    }

    /** Re-evaluates selected entries against the current suggestion source. */
    refresh(): void {
        this.suggester.close();
        this.renderSelected();
    }

    /** Changes property-specific presentation while keeping the same focused input and selection. */
    updateOptions(options: Partial<ValuePickerOptions>): void {
        Object.assign(this.options, options);
        this.inputEl.type = this.options.inputType ?? 'text';
        this.inputEl.max = this.options.inputType === 'date' ? '9999-12-31'
            : this.options.inputType === 'datetime-local' ? '9999-12-31T23:59' : '';
        this.inputEl.step = this.options.inputType === 'number' ? 'any' : '';
        this.rootEl.dataset.valueStyle = this.options.selectedValueStyle ?? 'tag';
        this.rootEl.dataset.appearance = this.options.appearance ?? 'default';
        this.rootEl.dataset.selectedLayout = this.options.selectedLayout ?? 'inline';
        this.setValue(this.getValue());
    }

    /** Removes the control from its host element and closes its native suggester. */
    destroy(): void {
        this.suggester.close();
        this.rootEl.remove();
    }

    private bindEvents(): void {
        const nativeInput = (): boolean => this.options.inputType === 'date' || this.options.inputType === 'datetime-local' || this.options.inputType === 'number';
        const commitInput = (): void => {
            if (!nativeInput()) return;
            const inputValue = this.inputEl.value;
            if (!inputValue) return;
            this.commitValue(this.options.parseInputValue?.(inputValue) ?? inputValue);
            if (this.multiple || this.showSingleValueChip) this.inputEl.value = '';
        };
        // Browsers fire `change` for every valid partial year (0002, 0020...)
        // while the user types; wait for a full year or for blur.
        this.inputEl.addEventListener('change', () => {
            if (this.options.inputType !== 'number' && hasPartialYear(this.inputEl.value)) return;
            commitInput();
        });
        this.inputEl.addEventListener('blur', commitInput);
        if (!this.multiple && !this.showSingleValueChip) {
            this.inputEl.addEventListener('input', () => {
                if (nativeInput()) return;
                this.setSingleInputValue(this.inputEl.value);
            });
        }
        this.inputEl.addEventListener('keydown', (event) => {
            if (
                event.key === 'Backspace' &&
                this.multiple &&
                !this.inputEl.value &&
                this.selectedValues.length
            ) {
                event.preventDefault();
                this.removeValue(this.selectedValues[this.selectedValues.length - 1]);
            }
        });
    }

    private renderSelected(): void {
        while (this.selectedEl.firstChild) this.selectedEl.removeChild(this.selectedEl.firstChild);
        this.selectedEl.hidden =
            !this.multiple && (!this.showSingleValueChip || this.selectedValues.length === 0);

        const doc = this.selectedEl.ownerDocument;
        const knownEntries = new Set([
            ...this.getSuggestionValues(),
            ...(this.options.knownValues ?? []).map((value) => this.normalize(value)).filter(Boolean),
        ]);
        for (const value of this.selectedValues) {
            const isNew = !this.options.suppressNewBadge && !knownEntries.has(value);
            const chip = doc.createElement('span');
            chip.className = 'commons-property-picker-chip';
            if (this.options.selectedValueStyle === 'plain') chip.classList.add('is-plain');
            if (isNew) {
                chip.dataset.entry = 'new';
                chip.setAttribute('aria-label', `${value}, new ${this.options.kind ?? 'value'}`);
            }

            renderValueIcon(chip, value, this.options);
            const label = doc.createElement('span');
            label.className = 'commons-property-picker-label';
            label.textContent = value;
            chip.appendChild(label);

            if (isNew) {
                const badge = doc.createElement('span');
                badge.className = 'commons-property-picker-new-badge';
                badge.textContent = 'New';
                chip.appendChild(badge);
            }

            const removeButton = doc.createElement('button');
            removeButton.type = 'button';
            removeButton.className = 'commons-property-picker-remove';
            removeButton.textContent = '×';
            removeButton.setAttribute('aria-label', `Remove ${value}`);
            removeButton.addEventListener('click', () => {
                this.removeValue(value);
                this.suggester.close();
                if (this.options.focusInputAfterRemove ?? true) this.inputEl.focus();
            });
            chip.appendChild(removeButton);
            this.selectedEl.appendChild(chip);
        }
        this.renderStatus(knownEntries);
    }

    private renderStatus(knownEntries: ReadonlySet<string>): void {
        if (this.options.suppressNewBadge) {
            this.statusEl.hidden = true;
            this.statusEl.textContent = '';
            return;
        }
        const unrecognized = this.selectedValues.filter((value) => !knownEntries.has(value));
        this.statusEl.hidden = unrecognized.length === 0;
        if (!unrecognized.length) {
            this.statusEl.textContent = '';
            return;
        }

        const kind = this.options.kind ?? 'value';
        if (kind === 'property') {
            this.statusEl.textContent =
                unrecognized.length === 1
                    ? 'New property: this name is not present in vault metadata yet.'
                    : 'New properties: these names are not present in vault metadata yet.';
            return;
        }
        const context = this.getContext();
        this.statusEl.textContent = context
            ? `New value: this value is not currently used for "${context}" in the vault.`
            : 'New value: this value is not currently present in vault metadata for this property.';
    }

    private commitValue(value: string): void {
        const normalized = this.normalize(value);
        if (!normalized) return;

        if (this.multiple) {
            if (!this.selectedValues.includes(normalized)) {
                this.selectedValues = [...this.selectedValues, normalized];
                this.renderSelected();
                this.options.onChange?.(this.getValue());
            }
            this.inputEl.value = '';
            this.suggester.close();
            this.inputEl.focus();
            return;
        }

        const reselectedAfterEdit = !this.showSingleValueChip
            && sameValues(this.selectedValues, [normalized])
            && this.inputEl.value !== this.formatInputValue(normalized);
        this.setSingleValue(normalized);
        this.inputEl.value = this.showSingleValueChip ? '' : this.formatInputValue(normalized);
        if (reselectedAfterEdit) this.options.onChange?.(this.getValue());
        this.suggester.close();
    }

    private setSingleInputValue(value: string): void {
        const normalized = this.normalize(value);
        const matchingSuggestion = this.getSuggestionValues().find(
            (candidate) => candidate.toLowerCase() === normalized.toLowerCase(),
        );
        if (matchingSuggestion) {
            this.setSingleValue(matchingSuggestion);
        } else if (!allowCreation(this.options)) {
            this.setSingleValue('');
        }
    }

    private setSingleValue(value: string): void {
        const normalized = this.normalize(value);
        const next = normalized ? [normalized] : [];
        const changed = !sameValues(this.selectedValues, next);
        this.selectedValues = next;
        this.renderSelected();
        if (changed) this.options.onChange?.(this.getValue());
    }

    private removeValue(value: string): void {
        const next = this.selectedValues.filter((item) => item !== value);
        if (next.length === this.selectedValues.length) return;
        this.selectedValues = next;
        this.renderSelected();
        this.options.onChange?.(this.getValue());
    }

    private getSuggestionValues(): string[] {
        const source =
            typeof this.options.suggestions === 'function' ? this.options.suggestions() : this.options.suggestions;
        return unique(source.map((value) => this.normalize(value))).filter(Boolean);
    }

    private getContext(): string {
        const context = this.options.context;
        return (typeof context === 'function' ? context() : context)?.trim() ?? '';
    }

    private normalize(value: string): string {
        return normalizeValue(this.options, value);
    }

    private formatInputValue(value: string): string {
        return this.options.formatInputValue?.(value) ?? value;
    }
}

class ValuePickerSuggest extends AbstractInputSuggest<PickerOption> {
    private readonly maxSuggestions: number;

    constructor(
        app: App,
        private readonly inputEl: HTMLInputElement,
        private readonly options: ValuePickerOptions,
        private readonly getSelectedValues: () => readonly string[],
        onChoose: (value: string) => void,
    ) {
        super(app, inputEl);
        this.maxSuggestions = Math.max(1, options.maxSuggestions ?? 8);
        this.limit = this.maxSuggestions;
        this.onSelect((option) => this.choose(option, onChoose));
    }

    private choose(option: PickerOption, onChoose: (value: string) => void): void {
        if (option.kind === 'suggestion') {
            onChoose(option.value);
            return;
        }

        if (this.options.confirmNewEntries === false) {
            onChoose(option.value);
            return;
        }

        this.close();
        const kind = this.options.kind ?? 'value';
        const source = this.getAllCandidates();
        const context = this.options.context;
        const modal = new ConfirmNewEntryModal(this.app, {
            kind,
            input: option.value,
            candidates: rankCandidates(option.value, source, 5),
            context: typeof context === 'function' ? context() : context,
            classPrefix: this.options.classPrefix,
            typeChoices: this.options.typeChoices,
            onResolve: (result: NewEntryResolution) => {
                if (result.action === 'create' && result.typeId !== undefined) {
                    this.options.onNewEntryType?.(result.value, result.typeId);
                }
                if (result.action === 'use' || result.action === 'create') {
                    onChoose(result.value);
                } else {
                    this.inputEl.value = option.value;
                    this.inputEl.focus();
                }
            },
        });
        modal.open();
    }

    protected override getSuggestions(query: string): PickerOption[] {
        if (this.options.inputType === 'date' || this.options.inputType === 'datetime-local' || this.options.inputType === 'number') return [];
        const normalizedQuery = query.trim();
        if (!normalizedQuery && this.options.suggestOnEmpty === false) return [];
        const allCandidates = this.getAllCandidates();
        const selected = new Set(this.getSelectedValues());
        const candidates = allCandidates.filter(
            (value) => value && (!this.options.multiple || !selected.has(value)),
        );
        const allowCreate = allowCreation(this.options);
        const hasExactMatch = allCandidates.some(
            (value) => value.toLowerCase() === normalizedQuery.toLowerCase(),
        );
        const addCreateOption = Boolean(normalizedQuery && allowCreate && !hasExactMatch);
        const suggestionLimit = addCreateOption ? Math.max(0, this.maxSuggestions - 1) : this.maxSuggestions;
        const matches = normalizedQuery
            ? searchItems(candidates, normalizedQuery, {
                  getTitle: (value) => value,
                  limit: suggestionLimit,
              })
            : candidates.slice(0, suggestionLimit).map((value) => ({ item: value }));
        const suggestions: PickerOption[] = matches.map(({ item }) => ({ kind: 'suggestion', value: item }));
        if (addCreateOption) suggestions.push({ kind: 'create', value: query });
        return suggestions;
    }

    override renderSuggestion(option: PickerOption, element: HTMLElement): void {
        if (option.kind === 'create') {
            element.addClass('commons-property-picker-create');
            const kind = this.options.kind ?? 'value';
            element.setText(this.options.getCreateLabel?.(option.value) ?? `Create new ${kind} "${option.value}"…`);
        } else {
            element.empty();
            renderValueIcon(element, option.value, this.options);
            element.createSpan({ text: option.value });
        }
    }

    private getAllCandidates(): string[] {
        const source =
            typeof this.options.suggestions === 'function' ? this.options.suggestions() : this.options.suggestions;
        return unique(source.map((value) => normalizeValue(this.options, value))).filter(Boolean);
    }
}

function renderValueIcon(element: HTMLElement, value: string, options: ValuePickerOptions): void {
    const presentation = options.getValuePresentation?.(value);
    if (!presentation) return;
    element.title = presentation.label;
    const icon = element.createSpan({ cls: 'commons-property-picker-icon' });
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', presentation.label);
    setIcon(icon, presentation.icon);
}

function normalizeValue(options: ValuePickerOptions, value: string): string {
    return (options.normalizeValue ?? ((item) => item.trim()))(value).trim();
}

function hasPartialYear(inputValue: string): boolean {
    const year = inputValue.match(/^(\d{4,6})-/)?.[1];
    return year !== undefined && Number(year) < 1000;
}

function unique(values: string[]): string[] {
    return [...new Set(values)];
}

function sameValues(left: string[], right: string[]): boolean {
    return left.length === right.length && left.every((value, index) => value === right[index]);
}

function installPickerStyles(doc: Document): void {
    if (doc.querySelector('style[data-commons-property-picker]')) return;

    const style = doc.createElement('style');
    style.setAttribute('data-commons-property-picker', '');
    style.textContent = `
        .commons-property-picker {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.25rem;
            min-width: 12rem;
            padding: 0.25rem;
            border: 1px solid var(--background-modifier-border);
            border-radius: var(--input-radius, 5px);
            background: var(--background-primary);
        }
        .commons-property-picker:focus-within {
            border-color: var(--interactive-accent);
        }
        .commons-property-picker[data-appearance="property"] {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
            padding: 0.25rem;
            gap: 0.35rem 0.5rem;
            border-color: transparent;
            background: transparent;
        }
        .commons-property-picker[data-appearance="property"]:hover {
            border-color: var(--background-modifier-border-hover);
        }
        .commons-property-picker[data-appearance="property"]:focus-within {
            border-color: var(--background-modifier-border-focus, var(--interactive-accent));
            background: var(--background-primary);
        }
        .commons-property-picker[data-appearance="property"] .commons-property-picker-chip:not(.is-plain) {
            padding: var(--tag-padding-y, 0.15rem) var(--tag-padding-x, 0.45rem);
            border-radius: var(--tag-radius, 999px);
            font-size: var(--tag-size, 1em);
        }
        .commons-property-picker-selected {
            display: contents;
        }
        .commons-property-list-setting {
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: var(--size-4-2, 8px);
        }
        .commons-property-list-setting .setting-item-control {
            width: 100%;
            min-width: 0;
        }
        .commons-property-picker[data-selected-layout="rows"] .commons-property-picker-selected {
            display: flex;
            flex-direction: column;
            flex: 1 0 100%;
            min-width: 0;
        }
        .commons-property-picker[data-selected-layout="rows"] .commons-property-picker-chip {
            display: flex;
            gap: 0.5rem;
            padding: 0.3rem 0.25rem;
            border-bottom: 1px solid var(--background-modifier-border);
        }
        .commons-property-picker[data-selected-layout="rows"] .commons-property-picker-label {
            flex: 1 1 auto;
        }
        .commons-property-picker[data-selected-layout="rows"] .commons-property-picker-icon {
            width: 1rem;
            margin: 0;
        }
        .commons-property-picker[data-selected-layout="rows"] .commons-property-picker-remove {
            margin-inline-start: auto;
            color: var(--text-muted);
        }
        .commons-property-picker-icon {
            display: inline-flex;
            flex: 0 0 auto;
            vertical-align: middle;
            color: var(--text-muted);
            margin-inline-end: 0.25rem;
        }
        .commons-property-picker-icon svg {
            width: 16px;
            height: 16px;
        }
        .commons-property-picker-selected[hidden] {
            display: none;
        }
        .commons-property-picker-chip {
            display: inline-flex;
            align-items: center;
            gap: 0.2rem;
            max-width: 100%;
            padding: 0.15rem 0.45rem;
            border-radius: 999px;
            color: var(--tag-color, var(--text-accent));
            background: var(--tag-background, var(--background-modifier-hover));
            overflow-wrap: anywhere;
        }
        .commons-property-picker-label {
            min-width: 0;
            overflow-wrap: anywhere;
        }
        .commons-property-picker-chip[data-entry="new"] {
            border: 1px dashed var(--text-muted);
            background: var(--background-primary);
        }
        .commons-property-picker-chip.is-plain {
            gap: 0.1rem;
            padding: 0;
            border-radius: 0;
            color: var(--text-normal);
            background: transparent;
        }
        .commons-property-picker-chip.is-plain[data-entry="new"] {
            border: 0;
            background: transparent;
        }
        .commons-property-picker-new-badge {
            border: 1px solid currentColor;
            border-radius: 3px;
            padding: 0.05rem 0.2rem;
            color: var(--text-muted);
            font-size: 0.65em;
            font-weight: 700;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }
        .commons-property-picker-status {
            flex: 1 0 100%;
            margin: 0;
            color: var(--text-muted);
            font-size: 0.8em;
            line-height: 1.35;
        }
        .commons-property-picker-status[hidden] {
            display: none;
        }
        .commons-property-picker .commons-property-picker-remove {
            display: inline-flex;
            flex: 0 0 1.25em;
            align-items: center;
            justify-content: center;
            width: 1.25em;
            height: 1.25em;
            min-width: 0;
            min-height: 0;
            margin: 0;
            border: 0;
            border-radius: 50%;
            padding: 0;
            color: inherit;
            background: transparent;
            box-shadow: none;
            font: inherit;
            line-height: 1;
            appearance: none;
            cursor: pointer;
        }
        .commons-property-picker .commons-property-picker-remove:hover {
            background-color: var(--background-modifier-hover);
        }
        .commons-property-picker .commons-property-picker-remove:focus-visible {
            outline: 2px solid var(--interactive-accent);
            outline-offset: 1px;
        }
        .commons-property-picker-input {
            border: 0;
            outline: 0;
            color: var(--text-normal);
            background: transparent;
        }
        .commons-property-picker input.commons-property-picker-input {
            flex: 1 1 7rem;
            width: 100%;
            min-width: min(7rem, 100%);
            max-width: 100%;
            box-sizing: border-box;
            color: var(--text-normal);
        }
        .commons-property-picker[data-appearance="property"] input.commons-property-picker-input {
            box-shadow: none;
            border: 1px solid var(--background-modifier-border);
            border-radius: var(--input-radius, 5px);
            background: var(--background-primary);
        }
        .commons-property-picker[data-appearance="property"] input.commons-property-picker-input:focus-visible {
            outline: 2px solid var(--interactive-accent);
            outline-offset: -1px;
        }
    `;
    (doc.head ?? doc.documentElement).appendChild(style);
}