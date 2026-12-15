/**
 * Chooses the ink/halo pair for the linked-target outline by sampling the
 * backdrop behind the target. The HTML preview renders arbitrary saved pages,
 * so neither the Obsidian theme nor the OS color scheme can be trusted; the
 * only reliable signal is the nearest opaque background ancestor (falling
 * back to the root's `color-scheme`, then to a light page).
 */

export type PreviewOutlineScheme = 'light' | 'dark';

export const PREVIEW_OUTLINE_INK: Record<PreviewOutlineScheme, string> = {
    light: 'rgba(23, 26, 33, 0.85)',
    dark: 'rgba(240, 244, 250, 0.88)',
};

export const PREVIEW_OUTLINE_HALO: Record<PreviewOutlineScheme, string> = {
    light: 'rgba(255, 255, 255, 0.8)',
    dark: 'rgba(12, 14, 18, 0.78)',
};

interface Rgba {
    r: number;
    g: number;
    b: number;
    a: number;
}

function parseCssColor(value: string): Rgba | null {
    const input = value.trim().toLowerCase();
    if (!input || input === 'transparent' || input === 'none') return null;
    const hex = /^#([0-9a-f]{3,8})$/.exec(input);
    if (hex) {
        const h = hex[1];
        const expand = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
        const value8 = Number.parseInt(expand.slice(0, 8).padEnd(8, 'f'), 16);
        if (!Number.isFinite(value8)) return null;
        return {
            r: (value8 >>> 24) & 0xff,
            g: (value8 >>> 16) & 0xff,
            b: (value8 >>> 8) & 0xff,
            a: ((value8 & 0xff) / 255),
        };
    }
    const fn = /^rgba?\(\s*([^)]+)\)$/.exec(input);
    if (!fn) return null;
    const parts = fn[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const channel = (raw: string): number | null => {
        if (raw.endsWith('%')) {
            const percent = Number.parseFloat(raw);
            return Number.isFinite(percent) ? (percent / 100) * 255 : null;
        }
        const num = Number.parseFloat(raw);
        return Number.isFinite(num) ? Math.min(255, Math.max(0, num)) : null;
    };
    const r = channel(parts[0]);
    const g = channel(parts[1]);
    const b = channel(parts[2]);
    if (r === null || g === null || b === null) return null;
    let a = 1;
    if (parts[3] !== undefined) {
        const raw = parts[3];
        a = raw.endsWith('%') ? Number.parseFloat(raw) / 100 : Number.parseFloat(raw);
        if (!Number.isFinite(a)) return null;
    }
    return { r, g, b, a };
}

function luma({ r, g, b }: Rgba): number {
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function computedBackground(element: Element): Rgba | null {
    const view = element.ownerDocument.defaultView;
    if (!view) return null;
    try {
        return parseCssColor(view.getComputedStyle(element).backgroundColor ?? '');
    } catch {
        return null;
    }
}

/**
 * Pick the outline scheme for a preview. Walks from `from` (typically the
 * preview body or the page element) up through ancestors; the first opaque
 * background decides. When no ancestor paints a background, the root's
 * `color-scheme` decides (a dark canvas is the norm for `color-scheme: dark`
 * pages that omit a background); otherwise the page is assumed light, as
 * browsers default the canvas to white.
 */
export function outlineSchemeFor(doc: Document, from?: Element | null): PreviewOutlineScheme {
    for (let element: Element | null = from ?? doc.body ?? doc.documentElement; element; element = element.parentElement) {
        const background = computedBackground(element);
        if (background && background.a >= 0.5) return luma(background) >= 140 ? 'light' : 'dark';
    }
    const view = doc.defaultView;
    if (view && doc.documentElement) {
        try {
            const scheme = view.getComputedStyle(doc.documentElement).colorScheme ?? '';
            if (scheme.split(/\s+/).includes('dark')) return 'dark';
        } catch {
            // Fall through to the light default.
        }
    }
    return 'light';
}
