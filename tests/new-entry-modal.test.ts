import { describe, expect, it, vi } from 'vitest';
import { ConfirmNewEntryModal, type NewEntryResolution } from '../src/properties/confirm-new-entry-modal';
import { MockApp, MockMenu, MockModal, Platform } from '../src/testing/obsidian-mock';

function pressKey(
    modal: MockModal,
    key: string,
    modifiers: string[] | null = null,
    init: KeyboardEventInit = {},
    target?: EventTarget,
): boolean | void {
    const registration = (modal.scope as any).registrations.find(
        (entry: any) => entry.key === key && JSON.stringify(entry.modifiers) === JSON.stringify(modifiers),
    );
    expect(registration, `${key} registration`).toBeDefined();
    const event = new KeyboardEvent('keydown', { key, ...init });
    if (target) Object.defineProperty(event, 'target', { value: target });
    return registration.func(event);
}

function makeModal(
    options: ConstructorParameters<typeof ConfirmNewEntryModal>[1],
): ConfirmNewEntryModal {
    return new ConfirmNewEntryModal(new MockApp() as any, options);
}

function tabToButton(modal: ConfirmNewEntryModal, selector: string, tabs: number): HTMLButtonElement {
    const buttons = Array.from(modal.contentEl.querySelectorAll<HTMLButtonElement>('button'));
    let activeButton = modal.contentEl.ownerDocument.activeElement as HTMLButtonElement;
    for (let index = 0; index < tabs; index++) {
        const activeIndex = buttons.indexOf(activeButton);
        activeButton = buttons[(activeIndex + 1) % buttons.length]!;
        activeButton.focus();
    }
    const target = modal.contentEl.querySelector<HTMLButtonElement>(selector)!;
    expect(activeButton).toBe(target);
    return target;
}

describe('ConfirmNewEntryModal', () => {
    it('shows ranked candidates and uses the highlighted candidate with Enter', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'property',
            input: 'statuz',
            candidates: ['status', 'state'],
            classPrefix: 'page-color-prop',
            onResolve,
        });
        modal.open();

        expect(modal.titleEl.textContent).toBe('No property named "statuz".');
        expect(modal.contentEl.classList.contains('page-color-prop-new-entry-modal')).toBe(true);
        expect(modal.titleEl.classList.contains('page-color-prop-new-entry-title')).toBe(true);
        const listbox = modal.contentEl.querySelector('[role="listbox"]')!;
        expect(listbox.getAttribute('tabindex')).toBe('0');
        expect(listbox.getAttribute('aria-activedescendant')).toBe(
            modal.contentEl.querySelector('[role="option"]')?.id,
        );
        expect((modal.scope as any).registrations.filter((entry: any) => /^[1-9]$/.test(entry.key)).map(
            (entry: any) => entry.key,
        )).toEqual(['1', '2']);
        expect(modal.contentEl.textContent).toContain('Closest existing:');
        expect(modal.contentEl.querySelectorAll('[role="option"]')).toHaveLength(2);
        expect(modal.contentEl.querySelector('[role="status"]')?.textContent).toBe('Option 1 of 2: status');

        (modal as any).openedAt -= 151;
        pressKey(modal as any, 'ArrowDown');
        expect(modal.contentEl.querySelector('[role="status"]')?.textContent).toBe('Option 2 of 2: state');
        for (const key of ['ArrowUp', 'ArrowDown', 'Escape']) {
            for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) {
                pressKey(modal as any, key, null, { [modifier]: true });
            }
        }
        expect(modal.contentEl.querySelector('[role="status"]')?.textContent).toBe('Option 2 of 2: state');
        expect(onResolve).not.toHaveBeenCalled();
        pressKey(modal as any, 'Enter');

        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'use', value: 'state' });
    });

    it('allows explicit create with Mod+Enter and displays the platform shortcut', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'new-status',
            candidates: [],
            context: 'workflow',
            onResolve,
        });
        modal.open();

        expect(modal.titleEl.textContent).toBe('No value "new-status" for property "workflow".');
        expect(modal.contentEl.querySelector('[role="listbox"]')).toBeNull();
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Control+Enter"]')).not.toBeNull();
        expect(
            modal.contentEl.querySelector('button[aria-keyshortcuts="Control+Enter"]')?.classList.contains('mod-cta'),
        ).toBe(true);
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Escape"]')?.classList.contains('mod-cta')).toBe(false);
        expect(modal.contentEl.textContent).toContain('Ctrl');

        (modal as any).openedAt -= 151;
        pressKey(modal as any, 'Enter');
        expect(onResolve).not.toHaveBeenCalled();
        pressKey(modal as any, 'Enter', null, { ctrlKey: true });
        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'create', value: 'new-status' });
    });

    it('uses the macOS Mod+Enter shortcut and rejects Ctrl+Enter on macOS', () => {
        const previousPlatform = Platform.isMacOS;
        Platform.isMacOS = true;
        try {
            const onResolve = vi.fn<(result: NewEntryResolution) => void>();
            const modal = makeModal({
                kind: 'property',
                input: 'project',
                candidates: [],
                onResolve,
            });
            modal.open();

            expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Meta+Enter"]')).not.toBeNull();
            (modal as any).openedAt -= 151;
            pressKey(modal as any, 'Enter', null, { ctrlKey: true });
            expect(onResolve).not.toHaveBeenCalled();
            pressKey(modal as any, 'Enter', null, { metaKey: true });
            expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'create', value: 'project' });
        } finally {
            Platform.isMacOS = previousPlatform;
        }
    });
    it('ignores the opening Enter, repeats, and IME composition; close resolves back once', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'draft',
            candidates: ['ready'],
            onResolve,
        });
        modal.open();

        pressKey(modal as any, 'Enter');
        expect(onResolve).not.toHaveBeenCalled();
        (modal as any).openedAt -= 151;
        pressKey(modal as any, 'Enter', null, { repeat: true });
        pressKey(modal as any, 'Enter', null, { isComposing: true });
        expect(onResolve).not.toHaveBeenCalled();

        modal.close();
        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'back' });
    });

    it('lets Tab to Back and Enter activate the Back button', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'draft',
            candidates: ['ready'],
            onResolve,
        });
        document.body.appendChild(modal.contentEl);
        modal.open();
        const backButton = tabToButton(modal, 'button[aria-keyshortcuts="Escape"]', 2);

        const result = pressKey(modal as any, 'Enter', null, {}, backButton);

        expect(result).toBe(true);
        expect(onResolve).not.toHaveBeenCalled();
        backButton.click();
        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'back' });
    });

    it('lets Tab to Create and Enter activate the Create button', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'new-value',
            candidates: ['existing'],
            onResolve,
        });
        document.body.appendChild(modal.contentEl);
        modal.open();
        const createButton = tabToButton(modal, 'button[aria-keyshortcuts="Control+Enter"]', 1);

        const result = pressKey(modal as any, 'Enter', null, {}, createButton);

        expect(result).toBe(true);
        expect(onResolve).not.toHaveBeenCalled();
        createButton.click();
        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'create', value: 'new-value' });
    });

    it('ignores Enter within 150 ms of opening', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'draft',
            candidates: ['ready'],
            onResolve,
        });
        modal.open();

        pressKey(modal as any, 'Enter');

        expect(onResolve).not.toHaveBeenCalled();
    });

    it('uses a candidate on double-click', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'urgent',
            candidates: ['priority'],
            onResolve,
        });
        modal.open();

        modal.contentEl.querySelector<HTMLElement>('[role="option"]')!.dispatchEvent(
            new MouseEvent('dblclick', { bubbles: true }),
        );

        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'use', value: 'priority' });
    });

    it('selects a clicked candidate and labels the action buttons for assistive technology', () => {
        const onResolve = vi.fn<(result: NewEntryResolution) => void>();
        const modal = makeModal({
            kind: 'value',
            input: 'urgent',
            candidates: ['priority'],
            context: 'tags',
            onResolve,
        });
        modal.open();

        const candidate = modal.contentEl.querySelector<HTMLElement>('[role="option"]')!;
        candidate.click();
        expect(candidate.getAttribute('aria-selected')).toBe('true');
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Enter"]')?.classList.contains('mod-cta')).toBe(true);
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Control+Enter"]')?.classList.contains('mod-cta')).toBe(false);
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Enter"]')).not.toBeNull();
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Escape"]')).not.toBeNull();
        modal.contentEl.querySelector<HTMLButtonElement>('button[aria-keyshortcuts="Enter"]')!.click();

        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'use', value: 'priority' });
    });

    describe('type choice for a new property', () => {
        const typeChoices = [
            { id: 'auto', label: 'Automatic', icon: 'wand-2' },
            { id: 'number', label: 'Number', icon: 'binary' },
        ];

        it('shows a type chip and returns the chosen type with create', () => {
            const onResolve = vi.fn<(result: NewEntryResolution) => void>();
            const modal = makeModal({ kind: 'property', input: 'fred', candidates: [], typeChoices, onResolve });
            modal.open();

            const chip = modal.contentEl.querySelector<HTMLButtonElement>('.commons-new-entry-type')!;
            expect(chip.textContent).toContain('Type: Automatic');
            chip.click();
            const menu = MockMenu.last!;
            expect(menu.items.map((item) => [item.title, item.checked])).toEqual([
                ['Automatic', true],
                ['Number', false],
            ]);
            menu.items[1]!.click();
            expect(chip.textContent).toContain('Type: Number');

            (modal as any).openedAt -= 151;
            pressKey(modal as any, 'Enter', null, { ctrlKey: true });
            expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'create', value: 'fred', typeId: 'number' });
        });

        it('opens the type menu with T but not with a modifier', () => {
            const modal = makeModal({ kind: 'property', input: 'fred', candidates: [], typeChoices, onResolve: vi.fn() });
            modal.open();
            (modal as any).openedAt -= 151;
            MockMenu.last = null;

            pressKey(modal as any, 't', null, { ctrlKey: true });
            expect(MockMenu.last).toBeNull();
            pressKey(modal as any, 't');
            expect(MockMenu.last).not.toBeNull();
        });

        it('offers no type chip for values or when no choices are given', () => {
            for (const options of [
                { kind: 'value' as const, input: 'x', candidates: [], typeChoices },
                { kind: 'property' as const, input: 'x', candidates: [] },
            ]) {
                const modal = makeModal({ ...options, onResolve: vi.fn() });
                modal.open();
                expect(modal.contentEl.querySelector('.commons-new-entry-type')).toBeNull();
                expect((modal.scope as any).registrations.some((entry: any) => entry.key === 't')).toBe(false);
            }
        });
    });
});
