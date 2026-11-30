import { describe, expect, it } from 'vitest';
import { HIGHLIGHT_PALETTE, getHighlightColor, getHighlightContrast, getHighlightTextColor } from '../src/color';

describe('highlight palette', () => {
    it('covers SingleFile colors with separate light and dark values', () => {
        expect(HIGHLIGHT_PALETTE.map(({ name }) => name)).toEqual(['yellow', 'pink', 'blue', 'green']);
        expect(getHighlightColor('blue', 'light')).toBe('#95d0ff');
        expect(getHighlightColor('blue', 'dark')).not.toBe(getHighlightColor('blue', 'light'));
    });

    it('selects readable foreground colors for every palette entry', () => {
        for (const { name } of HIGHLIGHT_PALETTE) {
            for (const theme of ['light', 'dark'] as const) {
                expect(getHighlightContrast(name, theme)).toBeGreaterThanOrEqual(4.5);
                expect(['#000000', '#ffffff']).toContain(getHighlightTextColor(name, theme));
            }
        }
    });
});
