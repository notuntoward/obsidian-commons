import { describe, expect, it } from 'vitest';
import { resolveLinkedHighlightInteraction } from '../src/links/interaction';

describe('linked-highlight interaction policy', () => {
    it('opens a linked note on double-click in any text tool', () => {
        expect(resolveLinkedHighlightInteraction({
            gesture: 'double-click',
            tool: 'highlight',
            hasSavedHighlight: true,
            hasBacklink: true,
        })).toBe('open-note');
    });

    it('shows saved-highlight actions instead of creating a duplicate highlight', () => {
        expect(resolveLinkedHighlightInteraction({
            gesture: 'double-click',
            tool: 'highlight',
            hasSavedHighlight: true,
            hasBacklink: false,
        })).toBe('actions');
    });

    it('does not activate hidden highlights or linked notes', () => {
        expect(resolveLinkedHighlightInteraction({
            gesture: 'double-click',
            tool: 'select',
            hasSavedHighlight: true,
            hasBacklink: true,
            annotationsVisible: false,
        })).toBe('none');
    });

    it('creates a highlight on plain text only when highlight mode is armed', () => {
        expect(resolveLinkedHighlightInteraction({
            gesture: 'double-click',
            tool: 'highlight',
            hasSavedHighlight: false,
            hasBacklink: false,
        })).toBe('create-highlight');
        expect(resolveLinkedHighlightInteraction({
            gesture: 'double-click',
            tool: 'select',
            hasSavedHighlight: false,
            hasBacklink: false,
        })).toBe('none');
    });

    it('keeps click and context-menu actions consistent and defers placement tools', () => {
        const common = {
            tool: 'select' as const,
            hasSavedHighlight: true,
            hasBacklink: false,
        };
        expect(resolveLinkedHighlightInteraction({ ...common, gesture: 'click' })).toBe('actions');
        expect(resolveLinkedHighlightInteraction({ ...common, gesture: 'context-menu' })).toBe('menu');
        expect(resolveLinkedHighlightInteraction({ ...common, gesture: 'double-click', tool: 'placement' })).toBe('none');
    });

    it('does not arm a highlight on Alt-double-click', () => {
        expect(resolveLinkedHighlightInteraction({
            gesture: 'double-click',
            tool: 'highlight',
            hasSavedHighlight: false,
            hasBacklink: false,
            altKey: true,
        })).toBe('none');
    });
});
