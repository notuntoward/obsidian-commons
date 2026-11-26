import { describe, expect, it, vi } from 'vitest';
import {
    SelectPropertiesModal,
    propertyReviewStatus,
    reviewStatusText,
    type SelectPropertiesModalOptions,
} from '../src/properties/review-modal';
import type { VaultMetadataCatalog } from '../src/properties/catalog';
import { MockApp } from '../src/testing/obsidian-mock';

const catalog: VaultMetadataCatalog = {
    properties: [
        { name: 'tags', kinds: ['string-list'], values: ['dev', 'notes'] },
        { name: 'related', kinds: ['string-list'], values: [] },
        { name: 'status', kinds: ['string'], values: ['draft', 'published'] },
        { name: 'title', kinds: ['string'], values: [] },
    ],
    tags: ['dev', 'notes'],
};

function openModal(
    proposed: Record<string, unknown>,
    options: SelectPropertiesModalOptions,
    context: ConstructorParameters<typeof SelectPropertiesModal>[5] = {},
) {
    const onSubmit = vi.fn();
    const modal = new SelectPropertiesModal(new MockApp() as any, catalog, proposed, onSubmit, vi.fn(), context, {
        classPrefix: 'rv',
        ...options,
    });
    modal.open();
    const card = (name: string) => modal.propertyStates.get(name)!.cardEl!;
    return { modal, onSubmit, card };
}

describe('propertyReviewStatus', () => {
    it('classifies a reviewed value against the current note', () => {
        const original = { tags: ['#dev'], status: 'draft', related: ['A'] };
        expect(propertyReviewStatus('tags', original, ['dev'], false)).toBe('unchanged');
        expect(propertyReviewStatus('related', original, ['A', 'B'], false)).toBe('extended');
        expect(propertyReviewStatus('status', original, ['published'], false)).toBe('changed');
        expect(propertyReviewStatus('title', original, ['X'], false)).toBe('added');
        expect(propertyReviewStatus('status', original, ['published'], true)).toBe('kept');
        expect(propertyReviewStatus('status', original, [], false)).toBe('kept');
    });

    it('describes how many properties change', () => {
        expect(reviewStatusText(1, 0)).toBe('1 property will change.');
        expect(reviewStatusText(2, 3)).toBe('2 properties will change; 3 stay as they are.');
        expect(reviewStatusText(0, 6)).toBe('No properties will change.');
    });
});

describe('SelectPropertiesModal review mode', () => {
    it('uses the class prefix and installs its styles once per document', () => {
        const { modal } = openModal({ title: 'X' }, {});
        expect(modal.contentEl.classList.contains('rv-select-properties-modal')).toBe(true);
        expect(modal.contentEl.querySelector('[class^="pp-"]')).toBeNull();
        const second = openModal({ title: 'Y' }, {});
        second.modal.close();
        const styles = document.querySelectorAll('style[data-commons-property-review="rv"]');
        expect(styles).toHaveLength(1);
        expect(styles[0]!.textContent).toContain('.rv-property-card');
        modal.close();
    });

    it('badges each row, shows the original value and names the notes that supplied new values', () => {
        const { modal, card } = openModal(
            { related: ['A', 'B'], status: 'published', title: 'New title', tags: ['dev'] },
            { original: { related: ['A'], status: 'draft', tags: ['dev'] } },
            { related: { valueSources: { related: { A: [{ note: 'Keeper', count: 1 }], B: [{ note: 'Duplicate', count: 1 }] } } } },
        );
        expect(card('related').querySelector('.rv-property-status')!.textContent).toBe('Values added');
        expect(card('related').querySelector('.rv-review-source')!.textContent).toBe('From Duplicate: B');
        expect(card('status').querySelector('.rv-property-status')!.textContent).toBe('Changed');
        expect(card('status').querySelector('.rv-review-original')!.textContent).toBe('Was: draft');
        expect(card('title').querySelector('.rv-property-status')!.textContent).toBe('New');
        expect(card('title').querySelector('.rv-review-revert')).toBeNull();
        expect(modal.contentEl.querySelector('.rv-multi-select-hint')!.textContent).toBe(
            '3 properties will change; 1 stays as it is.',
        );
        // The button finishes the whole operation, so it does not show a property count.
        expect(modal.contentEl.querySelector('.rv-finish-button')!.textContent).toBe('Continue');
        modal.close();
    });

    it('collapses unchanged rows behind a toggle', () => {
        const { modal, card } = openModal({ tags: ['dev'], title: 'New' }, { original: { tags: ['#dev'] } });
        const list = card('tags').parentElement!;
        expect(list.hidden).toBe(true);
        const toggle = modal.contentEl.querySelector<HTMLButtonElement>('.rv-section-toggle')!;
        expect(toggle.textContent).toBe('Show 1 unchanged property');
        toggle.click();
        expect(list.hidden).toBe(false);
        expect(toggle.textContent).toBe('Hide 1 unchanged property');
        expect(card('title').parentElement!.hidden).toBe(false);
        modal.close();
    });

    it('puts the original value back with Keep original and treats a kept row as unchanged', () => {
        const { modal, onSubmit, card } = openModal(
            { status: 'published', related: ['A', 'B'] },
            { original: { status: 'draft', related: ['A'] } },
        );
        card('status').querySelector<HTMLButtonElement>('.rv-review-revert')!.click();
        card('related').querySelector<HTMLButtonElement>('.rv-review-revert')!.click();
        expect(card('status').querySelector('.rv-property-status')!.textContent).toBe('Unchanged');
        expect(modal.getSelectedProperties()).toEqual({ status: 'draft', related: ['A'] });
        expect(modal.contentEl.querySelector('.rv-multi-select-hint')!.textContent).toBe(
            'No properties will change.',
        );

        const skip = card('related').querySelector<HTMLInputElement>('.rv-property-skip-checkbox')!;
        expect(skip.title).toBe('Keep current value');
        modal.submit();
        expect(onSubmit).toHaveBeenCalledWith({ status: 'draft', related: ['A'] });
    });

    it('offers one bulk button that switches between current and proposed values', () => {
        const { modal } = openModal({ status: 'published', title: 'New' }, { original: { status: 'draft' } });
        const bulk = () => Array.from(modal.contentEl.querySelectorAll<HTMLButtonElement>('.rv-multi-select-buttons button'));
        expect(bulk().map((button) => button.textContent)).toEqual(['Keep current values', 'Continue']);
        bulk()[0]!.click();
        expect(modal.getSelectedProperties()).toEqual({});
        expect(bulk()[0]!.textContent).toBe('Use proposed values');
        bulk()[0]!.click();
        expect(modal.getSelectedProperties()).toEqual({ status: 'published', title: 'New' });
        expect(bulk()[0]!.textContent).toBe('Keep current values');
        modal.close();
    });

    it('shows read-only properties for reference without returning them', () => {
        const { modal } = openModal(
            { title: 'X' },
            { original: {}, readOnly: { citekey: 'Smith24', authors: ['Smith'] }, readOnlyNote: 'Managed by Zotero.' },
        );
        const rows = Array.from(modal.contentEl.querySelectorAll('.rv-readonly-row')).map((row) => row.textContent);
        expect(rows).toEqual(['citekeySmith24', 'authorsSmith']);
        expect(modal.contentEl.textContent).toContain('Managed by Zotero.');
        expect(modal.contentEl.querySelector('.rv-readonly-row')!.parentElement!.hidden).toBe(true);
        expect(modal.getSelectedProperties()).toEqual({ title: 'X' });
        modal.close();
    });
});
