import { describe, expect, it, vi } from 'vitest';
import { dispatchSearchNavigation, onSearchNavigation } from '../src/search';

describe('cross-consumer search command navigation', () => {
    it('does not claim commands when no focused receiver exists', () => {
        expect(dispatchSearchNavigation(null, 'forward', true)).toBe(false);
        expect(dispatchSearchNavigation(document.createElement('input'), 'backward', false)).toBe(false);
    });

    it('checks availability without executing and dispatches each direction once', () => {
        const input = document.createElement('input');
        const received = vi.fn(() => true);
        const cleanup = onSearchNavigation(input, received);
        expect(dispatchSearchNavigation(input, 'forward', true)).toBe(true);
        expect(received).toHaveBeenLastCalledWith('forward', true);
        expect(dispatchSearchNavigation(input, 'backward', false)).toBe(true);
        expect(received).toHaveBeenLastCalledWith('backward', false);
        expect(received).toHaveBeenCalledTimes(2);
        cleanup();
        expect(dispatchSearchNavigation(input, 'forward', false)).toBe(false);
    });

    it('lets an unavailable receiver decline without cancelling the command', () => {
        const input = document.createElement('input');
        onSearchNavigation(input, () => false);
        expect(dispatchSearchNavigation(input, 'forward', false)).toBe(false);
    });

    it('uses the target document for a pop-out with no main-window event dependency', () => {
        const doc = document.implementation.createHTMLDocument();
        const input = doc.createElement('input');
        const received = vi.fn(() => true);
        onSearchNavigation(input, received);
        expect(dispatchSearchNavigation(input, 'forward', false)).toBe(true);
        expect(received).toHaveBeenCalledOnce();
    });
});
