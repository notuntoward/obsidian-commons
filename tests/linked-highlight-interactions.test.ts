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

import { installModifierHoverActivation } from '../src/links/interaction';

describe('modifier hover activation', () => {
    it('activates with a synthetic pointermove when Ctrl is pressed while the pointer rests in the region', () => {
        const region = document.createElement('div');
        const target = document.createElement('span');
        region.appendChild(target);
        document.body.appendChild(region);
        const calls: PointerEvent[] = [];
        const stop = installModifierHoverActivation(region, (event) => calls.push(event));
        try {
            const move = new PointerEvent('pointermove', { bubbles: true, clientX: 40, clientY: 60, pointerType: 'mouse', isPrimary: true });
            Object.defineProperty(move, 'target', { value: target, configurable: true });
            region.dispatchEvent(move);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, bubbles: true }));
            expect(calls).toHaveLength(1);
            expect(calls[0].ctrlKey).toBe(true);
            expect(calls[0].clientX).toBe(40);
            expect(calls[0].clientY).toBe(60);
            expect(calls[0].target).toBe(target);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, repeat: true, bubbles: true }));
            expect(calls).toHaveLength(1);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Meta', metaKey: true, bubbles: true }));
            expect(calls).toHaveLength(2);
            expect(calls[1].metaKey).toBe(true);
        } finally {
            stop();
            region.remove();
        }
    });

    it('ignores modifier presses after the pointer leaves the region', () => {
        const region = document.createElement('div');
        const target = document.createElement('span');
        region.appendChild(target);
        document.body.appendChild(region);
        const calls: PointerEvent[] = [];
        const stop = installModifierHoverActivation(region, (event) => calls.push(event));
        try {
            const move = new PointerEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10 });
            Object.defineProperty(move, 'target', { value: target, configurable: true });
            region.dispatchEvent(move);
            const out = new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body });
            Object.defineProperty(out, 'target', { value: target, configurable: true });
            region.dispatchEvent(out);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, bubbles: true }));
            expect(calls).toHaveLength(0);
        } finally {
            stop();
            region.remove();
        }
    });
});
