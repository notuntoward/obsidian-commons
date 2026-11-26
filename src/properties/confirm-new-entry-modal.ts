import { Menu, Modal, Platform, setIcon, type App } from 'obsidian';

export type NewEntryKind = 'property' | 'value';

/** One entry of the type menu offered while creating a new property. */
export interface NewEntryTypeChoice {
    id: string;
    label: string;
    icon: string;
}

export type NewEntryResolution =
    | { action: 'use'; value: string }
    /** `typeId` is the chosen type's id; absent when the modal offers no type choice. */
    | { action: 'create'; value: string; typeId?: string }
    | { action: 'back' };

export interface ConfirmNewEntryModalOptions {
    kind: NewEntryKind;
    input: string;
    /** Already-ranked candidates, with at most five entries. */
    candidates: readonly string[];
    context?: string;
    /** Prefixes modal CSS classes with the consuming plugin's identifier. */
    classPrefix?: string;
    /**
     * Type menu for a new property (`kind: 'property'` only). The first entry is
     * the default. Click the chip or press T to open the menu.
     */
    typeChoices?: readonly NewEntryTypeChoice[];
    onResolve: (result: NewEntryResolution) => void;
}

let nextModalId = 0;

/** Confirms whether to use a nearby existing entry or create the exact input. */
export class ConfirmNewEntryModal extends Modal {
    private readonly options: ConfirmNewEntryModalOptions;
    private readonly candidates: string[];
    private readonly classPrefix: string;
    private readonly optionIds: string[];
    private selectedIndex = 0;
    private openedAt = 0;
    private resolved = false;
    private useButton?: HTMLButtonElement;
    private backButton?: HTMLButtonElement;
    private optionElements: HTMLElement[] = [];
    private listbox?: HTMLElement;
    private announcementEl?: HTMLDivElement;
    private typeIndex = 0;
    private typeButton?: HTMLButtonElement;

    constructor(app: App, options: ConfirmNewEntryModalOptions) {
        super(app);
        this.options = options;
        this.classPrefix = normalizeClassPrefix(options.classPrefix);
        this.candidates = options.candidates.slice(0, 5);
        const modalId = nextModalId++;
        this.optionIds = this.candidates.map((_, index) => `${this.classPrefix}-new-entry-${modalId}-option-${index}`);
    }

    override onOpen(): void {
        this.openedAt = Date.now();
        this.resolved = false;
        this.selectedIndex = 0;
        this.useButton = undefined;
        this.backButton = undefined;
        this.optionElements = [];
        this.listbox = undefined;
        this.announcementEl = undefined;
        this.typeIndex = 0;
        this.typeButton = undefined;
        installNewEntryStyles(this.contentEl.ownerDocument, this.classPrefix);
        this.titleEl.textContent = this.getHeading();
        this.titleEl.setAttribute('role', 'heading');
        this.titleEl.setAttribute('aria-level', '2');
        this.titleEl.classList.add(`${this.classPrefix}-new-entry-title`);
        this.contentEl.empty();
        this.contentEl.classList.add(`${this.classPrefix}-new-entry-modal`);

        if (this.candidates.length) this.renderCandidates();
        const initialFocus = this.renderActions();
        this.registerKeyboardHandlers();
        initialFocus.focus();
    }

    override onClose(): void {
        if (!this.resolved) {
            this.resolved = true;
            this.options.onResolve({ action: 'back' });
        }
        this.contentEl.empty();
    }

    private getHeading(): string {
        if (this.options.kind === 'property') {
            return `No property named "${this.options.input}".`;
        }
        if (this.options.context) {
            return `No value "${this.options.input}" for property "${this.options.context}".`;
        }
        return `No value named "${this.options.input}".`;
    }

    private renderCandidates(): void {
        this.contentEl.createEl('p', {
            cls: 'commons-new-entry-label',
            text: 'Closest existing:',
        });
        this.listbox = this.contentEl.createEl('ol', {
            cls: 'commons-new-entry-list',
        });
        this.listbox.id = `${this.optionIds[0]}-listbox`;
        this.listbox.setAttribute('role', 'listbox');
        this.optionElements = this.candidates.map((candidate, index) => {
            const option = this.listbox!.createEl('li', {
                cls: 'commons-new-entry-option',
            });
            option.id = this.optionIds[index];
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', String(index === this.selectedIndex));
            option.setAttribute('tabindex', '-1');
            option.createSpan({ cls: 'commons-new-entry-option-number', text: `${index + 1}.` });
            option.createSpan({ cls: 'commons-new-entry-option-value', text: candidate });
            option.addEventListener('click', () => this.highlight(index));
            option.addEventListener('dblclick', () =>
                this.finish({ action: 'use', value: candidate }),
            );
            return option;
        });
        this.listbox.setAttribute('tabindex', '0');
        this.announcementEl = this.contentEl.createDiv({ cls: 'commons-new-entry-announcement' });
        this.announcementEl.setAttribute('role', 'status');
        this.announcementEl.setAttribute('aria-live', 'polite');
        this.announcementEl.setAttribute('aria-atomic', 'true');
        this.updateActiveDescendant();
    }

    private getTypeChoices(): readonly NewEntryTypeChoice[] {
        return this.options.kind === 'property' ? (this.options.typeChoices ?? []) : [];
    }

    private renderTypeChip(row: HTMLElement): void {
        const choice = this.getTypeChoices()[this.typeIndex];
        if (!choice) return;
        const modifier = 'T';
        const button = row.createEl('button', { cls: 'commons-new-entry-button commons-new-entry-type' });
        button.type = 'button';
        button.setAttribute('aria-keyshortcuts', modifier);
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-label', `Property type: ${choice.label}. Change type`);
        setIcon(button.createSpan({ cls: 'commons-new-entry-type-icon' }), choice.icon);
        button.createSpan({ cls: 'commons-new-entry-button-label', text: `Type: ${choice.label}` });
        button.createEl('kbd', { cls: 'commons-new-entry-shortcut', text: modifier });
        button.addEventListener('click', () => this.openTypeMenu());
        this.typeButton = button;
    }

    private openTypeMenu(): void {
        const choices = this.getTypeChoices();
        if (!choices.length || this.resolved) return;
        const menu = new Menu();
        choices.forEach((choice, index) => {
            menu.addItem((item) =>
                item
                    .setTitle(choice.label)
                    .setIcon(choice.icon)
                    .setChecked(index === this.typeIndex)
                    .onClick(() => this.chooseType(index)),
            );
        });
        const rect = this.typeButton?.getBoundingClientRect();
        menu.showAtPosition({ x: rect?.left ?? 0, y: rect?.bottom ?? 0 });
    }

    private chooseType(index: number): void {
        this.typeIndex = index;
        const choice = this.getTypeChoices()[index];
        const button = this.typeButton;
        if (!choice || !button) return;
        button.setAttribute('aria-label', `Property type: ${choice.label}. Change type`);
        setIcon(button.querySelector<HTMLElement>('.commons-new-entry-type-icon')!, choice.icon);
        button.querySelector('.commons-new-entry-button-label')!.textContent = `Type: ${choice.label}`;
        button.focus();
    }

    private renderActions(): HTMLButtonElement {
        const row = this.contentEl.createDiv({ cls: 'commons-new-entry-actions' });
        this.renderTypeChip(row);
        if (this.candidates.length) {
            this.useButton = this.createActionButton(
                row,
                `Use "${this.candidates[this.selectedIndex]}"`,
                'Enter',
                'Enter',
                () => this.finish({ action: 'use', value: this.candidates[this.selectedIndex] }),
            );
            this.useButton.addClass('mod-cta');
            if (this.listbox) this.useButton.setAttribute('aria-controls', this.listbox.id);
        }
        const modifierLabel = Platform.isMacOS ? '⌘' : 'Ctrl';
        const modifierShortcut = Platform.isMacOS ? 'Meta+Enter' : 'Control+Enter';
        const createButton = this.createActionButton(
            row,
            `Create "${this.options.input}"`,
            `${modifierLabel}+Enter`,
            modifierShortcut,
            () => this.finishCreate(),
        );
        if (!this.candidates.length) createButton.addClass('mod-cta');
        this.backButton = this.createActionButton(
            row,
            'Back',
            'Esc',
            'Escape',
            () => this.finish({ action: 'back' }),
        );
        return this.useButton ?? this.backButton;
    }

    private createActionButton(
        container: HTMLElement,
        label: string,
        shortcutLabel: string,
        shortcut: string,
        onClick: () => void,
    ): HTMLButtonElement {
        const button = container.createEl('button', {
            cls: 'commons-new-entry-button',
        });
        button.type = 'button';
        button.setAttribute('aria-keyshortcuts', shortcut);
        button.createSpan({ cls: 'commons-new-entry-button-label', text: label });
        button.createEl('kbd', { cls: 'commons-new-entry-shortcut', text: shortcutLabel });
        button.addEventListener('click', onClick);
        return button;
    }

    private registerKeyboardHandlers(): void {
        this.scope.register(null, 'Enter', (event) => {
            const target = event.targetNode ?? (event.target as Node | null);
            if (target?.nodeName === 'BUTTON' && target !== this.useButton) return true;
            if (this.shouldIgnore(event)) return false;
            const isPlatformMod = Platform.isMacOS
                ? event.metaKey && !event.ctrlKey
                : event.ctrlKey && !event.metaKey;
            if (isPlatformMod && !event.altKey && !event.shiftKey) {
                this.finishCreate();
            } else if (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
                if (this.candidates.length) {
                    this.finish({ action: 'use', value: this.candidates[this.selectedIndex] });
                }
            }
            return false;
        });
        this.scope.register(null, 'Escape', (event) => {
            if (
                !this.shouldIgnore(event) &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey
            ) {
                this.finish({ action: 'back' });
            }
            return false;
        });
        this.scope.register(null, 'ArrowUp', (event) => {
            if (
                !this.shouldIgnore(event) &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey
            ) {
                this.moveHighlight(-1);
            }
            return false;
        });
        this.scope.register(null, 'ArrowDown', (event) => {
            if (
                !this.shouldIgnore(event) &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey
            ) {
                this.moveHighlight(1);
            }
            return false;
        });
        if (this.getTypeChoices().length) {
            this.scope.register(null, 't', (event) => {
                if (this.shouldIgnore(event) || event.ctrlKey || event.metaKey || event.altKey) return true;
                this.openTypeMenu();
                return false;
            });
        }
        for (let number = 1; number <= this.candidates.length; number++) {
            this.scope.register(null, String(number), (event) => {
                if (!this.shouldIgnore(event)) this.highlight(number - 1);
                return false;
            });
        }
    }

    private shouldIgnore(event: KeyboardEvent): boolean {
        if (this.resolved || event.repeat || event.isComposing) return true;
        return (
            event.key === 'Enter' &&
            Date.now() - this.openedAt < 150
        );
    }

    private moveHighlight(direction: number): void {
        if (!this.candidates.length) return;
        const next = (this.selectedIndex + direction + this.candidates.length) % this.candidates.length;
        this.highlight(next);
    }

    private highlight(index: number): void {
        if (index < 0 || index >= this.candidates.length) return;
        this.selectedIndex = index;
        for (const [candidateIndex, option] of this.optionElements.entries()) {
            option.setAttribute('aria-selected', String(candidateIndex === index));
            option.classList.toggle('is-active', candidateIndex === index);
        }
        this.updateActiveDescendant();
        if (this.useButton) this.useButton.querySelector('.commons-new-entry-button-label')!.textContent =
            `Use "${this.candidates[index]}"`;
    }

    private updateActiveDescendant(): void {
        if (this.listbox && this.optionIds[this.selectedIndex]) {
            this.listbox.setAttribute('aria-activedescendant', this.optionIds[this.selectedIndex]);
            if (this.announcementEl) {
                this.announcementEl.textContent =
                    `Option ${this.selectedIndex + 1} of ${this.candidates.length}: ${this.candidates[this.selectedIndex]}`;
            }
        }
    }

    private finishCreate(): void {
        const typeId = this.getTypeChoices()[this.typeIndex]?.id;
        this.finish(
            typeId === undefined
                ? { action: 'create', value: this.options.input }
                : { action: 'create', value: this.options.input, typeId },
        );
    }

    private finish(result: NewEntryResolution): void {
        if (this.resolved) return;
        this.resolved = true;
        this.close();
        this.options.onResolve(result);
    }
}

export function normalizeClassPrefix(prefix?: string): string {
    const sanitized = prefix?.trim().replace(/[^A-Za-z0-9_-]/g, '') ?? '';
    return sanitized && /^[A-Za-z_]/.test(sanitized) ? sanitized : 'commons';
}

function installNewEntryStyles(doc: Document, classPrefix: string): void {
    if (Array.from(doc.querySelectorAll('style[data-commons-new-entry-modal]')).some((existing) => existing.getAttribute('data-commons-new-entry-modal') === classPrefix)) return;

    const style = doc.createElement('style');
    style.setAttribute('data-commons-new-entry-modal', classPrefix);
    style.textContent = `
        .${classPrefix}-new-entry-title {
            font-weight: 600;
        }
        .${classPrefix}-new-entry-modal {
            display: flex;
            flex-direction: column;
            gap: 0.6rem;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-label {
            margin: 0;
            color: var(--text-muted);
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-list {
            max-height: 14rem;
            overflow-y: auto;
            margin: 0;
            padding: 0;
            list-style: none;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-option {
            display: flex;
            align-items: baseline;
            gap: 0.6rem;
            padding: 0.45rem 0.6rem;
            border-left: 3px solid transparent;
            border-radius: var(--radius-s, 4px);
            cursor: pointer;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-option.is-active {
            border-left-color: var(--interactive-accent);
            background: var(--background-modifier-hover);
            font-weight: 600;
            outline: 1px solid var(--interactive-accent);
            outline-offset: -1px;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-option-number {
            min-width: 1.4em;
            color: var(--text-muted);
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-announcement {
            position: absolute;
            width: 1px;
            height: 1px;
            padding: 0;
            margin: -1px;
            overflow: hidden;
            clip: rect(0, 0, 0, 0);
            white-space: nowrap;
            border: 0;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-actions {
            display: flex;
            flex-wrap: wrap;
            justify-content: flex-end;
            gap: 0.5rem;
            margin-top: 0.25rem;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-button {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-type {
            margin-right: auto;
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-type-icon {
            display: inline-flex;
            color: var(--text-muted);
        }
        .${classPrefix}-new-entry-modal .commons-new-entry-shortcut {
            color: var(--text-muted);
            font-size: 0.8em;
        }
    `;
    (doc.head ?? doc.documentElement).appendChild(style);
}