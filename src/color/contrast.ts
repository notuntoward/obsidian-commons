/** sRGB channels in the range 0-255. */
export interface RGB {
    r: number;
    g: number;
    b: number;
}

export function srgbToLinear(channel: number): number {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance of an sRGB color. */
export function relativeLuminance(color: RGB): number {
    return 0.2126 * srgbToLinear(color.r) +
        0.7152 * srgbToLinear(color.g) +
        0.0722 * srgbToLinear(color.b);
}

/** WCAG contrast ratio between two opaque sRGB colors. */
export function colorContrast(first: RGB, second: RGB): number {
    const a = relativeLuminance(first);
    const b = relativeLuminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Choose black or white; optionally prefer white when its contrast is close. */
export function contrastingBlackOrWhite(background: RGB, whitePreference = 0): '#000000' | '#ffffff' {
    const black = { r: 0, g: 0, b: 0 };
    const white = { r: 255, g: 255, b: 255 };
    return colorContrast(background, white) + whitePreference > colorContrast(background, black) ? '#ffffff' : '#000000';
}
