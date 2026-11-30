import { colorContrast, contrastingBlackOrWhite, type RGB } from './contrast';

export const HIGHLIGHT_PALETTE = [
    { name: 'yellow', label: 'Yellow', singleFileClass: 'single-file-highlight-yellow', light: '#ffff7c', dark: '#6b5b00' },
    { name: 'pink', label: 'Pink', singleFileClass: 'single-file-highlight-pink', light: '#ffbbb6', dark: '#70252b' },
    { name: 'blue', label: 'Blue', singleFileClass: 'single-file-highlight-blue', light: '#95d0ff', dark: '#174f75' },
    { name: 'green', label: 'Green', singleFileClass: 'single-file-highlight-green', light: '#93ef8d', dark: '#245c2e' },
] as const;

export type HighlightColorName = (typeof HIGHLIGHT_PALETTE)[number]['name'];
export type HighlightTheme = 'light' | 'dark';
type PaletteEntry = (typeof HIGHLIGHT_PALETTE)[number];

function entryFor(name: HighlightColorName): PaletteEntry {
    const entry = HIGHLIGHT_PALETTE.find((candidate) => candidate.name === name);
    if (!entry) throw new RangeError('Unknown highlight color: ' + name);
    return entry;
}

/** The SingleFile-compatible color in light themes or a contrasting dark-theme pair. */
export function getHighlightColor(name: HighlightColorName, theme: HighlightTheme): string {
    return entryFor(name)[theme];
}

function parseHex(color: string): RGB {
    const match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match) throw new TypeError('Unsupported palette color: ' + color);
    return {
        r: Number.parseInt(match[1].slice(0, 2), 16),
        g: Number.parseInt(match[1].slice(2, 4), 16),
        b: Number.parseInt(match[1].slice(4, 6), 16),
    };
}

export function getHighlightTextColor(name: HighlightColorName, theme: HighlightTheme): '#000000' | '#ffffff' {
    return contrastingBlackOrWhite(parseHex(getHighlightColor(name, theme)));
}

export function getHighlightContrast(name: HighlightColorName, theme: HighlightTheme): number {
    return colorContrast(parseHex(getHighlightColor(name, theme)), parseHex(getHighlightTextColor(name, theme)));
}
