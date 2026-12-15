import { describe, expect, it } from 'vitest';
import { elementsXHeightRatio, noteXHeightRatio, perceivedFontPx } from '../src/preview-focus/readable';

describe('perceivedFontPx', () => {
    it('scales up a small-x-height font toward the note reference', () => {
        // Target font has 0.43em x-height, note font 0.52em: needs ~21% more px.
        expect(perceivedFontPx(20, 0.43, 0.52)).toBeCloseTo(20 * 0.43 / 0.52, 6);
    });

    it('scales down a large-x-height font', () => {
        expect(perceivedFontPx(20, 0.56, 0.5)).toBeCloseTo(20 * 0.56 / 0.5, 6);
    });

    it('returns the input unchanged when a ratio is missing', () => {
        expect(perceivedFontPx(20, null, 0.5)).toBe(20);
        expect(perceivedFontPx(20, 0.5, null)).toBe(20);
    });
});

describe('x-height measurement without a canvas', () => {
    it('returns null ratios instead of throwing (jsdom has no 2d context)', () => {
        const element = document.createElement('span');
        document.body.appendChild(element);
        expect(elementsXHeightRatio([element])).toBeNull();
        expect(noteXHeightRatio(document, element)).toBeNull();
        element.remove();
    });
});
