import { describe, expect, it, vi } from 'vitest';
import { ConfirmNewEntryModal, type NewEntryResolution } from '../src/properties/confirm-new-entry-modal';
import { MockApp, MockModal, Platform } from '../src/testing/obsidian-mock';

function pressKey(
    modal: MockModal,
    key: string,
    modifiers: string[] | null = null,
    init: KeyboardEventInit = {},
): void {
    const registration = (modal.scope as any).registrations.find(
        (entry: any) => entry.key === key && JSON.stringify(entry.modifiers) === JSON.stringify(modifiers),
    );
    expect(registration, `${key} registration`).toBeDefined();
    registration.func(new KeyboardEvent('keydown', { key, ...init }));
}

function makeModal(
    options: ConstructorParameters<typeof ConfirmNewEntryModal>[1],
): ConfirmNewEntryModal {
    return new ConfirmNewEntryModal(new MockApp() as any, options);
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
        expect(listbox.getAttribute('aria-activedescendant')).toBe(
            modal.contentEl.querySelector('[role="option"]')?.id,
        );
        expect(modal.contentEl.textContent).toContain('Closest existing:');
        expect(modal.contentEl.querySelectorAll('[role="option"]')).toHaveLength(2);
        expect(modal.contentEl.querySelector('[role="status"]')?.textContent).toBe('Option 1 of 2: status');

        (modal as any).openedAt -= 151;
        pressKey(modal as any, 'ArrowDown');
        expect(modal.contentEl.querySelector('[role="status"]')?.textContent).toBe('Option 2 of 2: state');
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
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Enter"]')).not.toBeNull();
        expect(modal.contentEl.querySelector('button[aria-keyshortcuts="Escape"]')).not.toBeNull();
        modal.contentEl.querySelector<HTMLButtonElement>('button[aria-keyshortcuts="Enter"]')!.click();

        expect(onResolve).toHaveBeenCalledExactlyOnceWith({ action: 'use', value: 'priority' });
    });
});