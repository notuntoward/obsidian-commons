import { AbstractInputSuggest, type App } from 'obsidian';
import { searchItems } from '../search';

export interface ValuePickerOptions {
    /** Static suggestions or a callback for values that should be read lazily. */
    suggestions: readonly string[] | (() => readonly string[]);
    /** One value for single mode, or a list of selected values for multiple mode. */
    value?: string | readonly string[];
    /** Defaults to multiple selection. */
    multiple?: boolean;
    /** Allow values that are not in the suggestions. Defaults to true. */
    allowCustom?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    maxSuggestions?: number;
    normalizeValue?: (value: string) => string;
    getCreateLabel?: (value: string) => string;
    onChange?: (values: string[]) => void;
}

type PickerOption = { kind: 'suggestion' | 'create'; value: string };

/**
 * A compact, theme-aware picker for property names, property values, and tags.
 * Obsidian's native input suggester provides the suggestions; this control adds
 * optional multi-value chips without imposing comma-separated syntax.
 */
export class ValuePicker {
    readonly rootEl: HTMLDivElement;
    readonly inputEl: HTMLInputElement;

    private readonly selectedEl: HTMLDivElement;
    private readonly suggester: ValuePickerSuggest;
    private readonly options: ValuePickerOptions;
    private readonly multiple: boolean;
    private selectedValues: string[] = [];

    constructor(app: App, containerEl: HTMLElement, options: ValuePickerOptions) {
        const doc = containerEl.ownerDocument;
        installPickerStyles(doc);

        this.options = options;
        this.multiple = options.multiple ?? true;

        this.rootEl = doc.createElement('div');
        this.rootEl.className = 'commons-property-picker';
        this.rootEl.dataset.multiple = String(this.multiple);

        this.selectedEl = doc.createElement('div');
        this.selectedEl.className = 'commons-property-picker-selected';
        this.selectedEl.dataset.selectedValues = '';
        this.selectedEl.setAttribute('aria-label', 'Selected values');
        this.selectedEl.hidden = !this.multiple;

        this.inputEl = doc.createElement('input');
        this.inputEl.type = 'text';
        this.inputEl.className = 'commons-property-picker-input';
        this.inputEl.autocomplete = 'off';
        this.inputEl.placeholder = options.placeholder ?? '';
        this.inputEl.setAttribute('role', 'combobox');
        this.inputEl.setAttribute('aria-autocomplete', 'list');
        this.inputEl.setAttribute('aria-label', options.ariaLabel ?? 'Choose a value');

        this.rootEl.append(this.selectedEl, this.inputEl);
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
        const values = Array.isArray(value) ? value : [value];
        const normalized = values.map((item) => this.normalize(item)).filter(Boolean);
        this.selectedValues = unique(normalized).slice(0, this.multiple ? undefined : 1);

        this.inputEl.value = this.multiple ? '' : (this.selectedValues[0] ?? '');
        this.renderSelected();
        this.suggester.close();
    }

    /** Removes the control from its host element and closes its native suggester. */
    destroy(): void {
        this.suggester.close();
        this.rootEl.remove();
    }

    private bindEvents(): void {
        this.inputEl.addEventListener('input', () => {
            if (!this.multiple) this.setSingleInputValue(this.inputEl.value);
        });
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
        if (!this.multiple) return;

        const doc = this.selectedEl.ownerDocument;
        for (const value of this.selectedValues) {
            const chip = doc.createElement('span');
            chip.className = 'commons-property-picker-chip';

            const label = doc.createElement('span');
            label.textContent = value;
            chip.appendChild(label);

            const removeButton = doc.createElement('button');
            removeButton.type = 'button';
            removeButton.className = 'commons-property-picker-remove';
            removeButton.textContent = '×';
            removeButton.setAttribute('aria-label', `Remove ${value}`);
            removeButton.addEventListener('click', () => {
                this.removeValue(value);
                this.inputEl.focus();
            });
            chip.appendChild(removeButton);
            this.selectedEl.appendChild(chip);
        }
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

        this.setSingleValue(normalized);
        this.inputEl.value = normalized;
        this.suggester.close();
    }

    private setSingleInputValue(value: string): void {
        const normalized = this.normalize(value);
        if (!normalized || (this.options.allowCustom ?? true)) {
            this.setSingleValue(normalized);
            return;
        }

        const matchingSuggestion = this.getSuggestionValues().find(
            (candidate) => candidate.toLowerCase() === normalized.toLowerCase(),
        );
        this.setSingleValue(matchingSuggestion ?? '');
    }

    private setSingleValue(value: string): void {
        const normalized = this.normalize(value);
        const next = normalized ? [normalized] : [];
        if (sameValues(this.selectedValues, next)) return;
        this.selectedValues = next;
        this.options.onChange?.(this.getValue());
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
            typeof this.options.suggestions === 'function'
                ? this.options.suggestions()
                : this.options.suggestions;
        return unique(source.map((value) => this.normalize(value))).filter(Boolean);
    }

    private normalize(value: string): string {
        return normalizeValue(this.options, value);
    }
}

class ValuePickerSuggest extends AbstractInputSuggest<PickerOption> {
    private readonly maxSuggestions: number;

    constructor(
        app: App,
        inputEl: HTMLInputElement,
        private readonly options: ValuePickerOptions,
        private readonly getSelectedValues: () => readonly string[],
        onChoose: (value: string) => void,
    ) {
        super(app, inputEl);
        this.maxSuggestions = Math.max(1, options.maxSuggestions ?? 8);
        this.limit = this.maxSuggestions;
        this.onSelect((option) => onChoose(option.value));
    }

    protected override getSuggestions(query: string): PickerOption[] {
        const normalizedQuery = query.trim();
        const source =
            typeof this.options.suggestions === 'function'
                ? this.options.suggestions()
                : this.options.suggestions;
        const allCandidates = unique(source.map((value) => normalizeValue(this.options, value))).filter(Boolean);
        const selected = new Set(this.getSelectedValues());
        const candidates = allCandidates.filter(
            (value) => value && (!this.options.multiple || !selected.has(value)),
        );
        const allowCustom = this.options.allowCustom ?? true;
        const hasExactMatch = allCandidates.some(
            (value) => value.toLowerCase() === normalizedQuery.toLowerCase(),
        );
        const addCustomValue = Boolean(normalizedQuery && allowCustom && !hasExactMatch);
        const suggestionLimit = addCustomValue ? Math.max(0, this.maxSuggestions - 1) : this.maxSuggestions;
        const matches = normalizedQuery
            ? searchItems(candidates, normalizedQuery, {
                  getTitle: (value) => value,
                  limit: suggestionLimit,
              })
            : candidates.slice(0, suggestionLimit).map((value) => ({ item: value }));
        const suggestions: PickerOption[] = matches.map(({ item }) => ({ kind: 'suggestion', value: item }));
        if (addCustomValue) suggestions.push({ kind: 'create', value: normalizedQuery });
        return suggestions;
    }

    override renderSuggestion(option: PickerOption, element: HTMLElement): void {
        if (option.kind === 'create') {
            element.addClass('commons-property-picker-create');
            element.setText(this.options.getCreateLabel?.(option.value) ?? `Add "${option.value}"`);
        } else {
            element.setText(option.value);
        }
    }
}

function normalizeValue(options: ValuePickerOptions, value: string): string {
    return (options.normalizeValue ?? ((item) => item.trim()))(value).trim();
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
        .commons-property-picker-selected {
            display: contents;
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
            flex: 1 1 7rem;
            min-width: 7rem;
            border: 0;
            outline: 0;
            color: var(--text-normal);
            background: transparent;
        }
    `;
    (doc.head ?? doc.documentElement).appendChild(style);
}