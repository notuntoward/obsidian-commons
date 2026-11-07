/**
 * commons/os – capture the pixels of an on-screen element.
 *
 * Desktop-only. A cross-origin iframe (for example a YouTube embed) cannot be
 * drawn onto a canvas, but Electron's `webContents.capturePage(rect)` captures
 * the composited window, iframes included. The capture goes to the
 * BrowserWindow that owns the element's window, so it works in pop-outs.
 */

import { resolveBrowserWindow } from './raise-window';

/** A rectangle in CSS pixels relative to the element's top-left corner. */
export interface CaptureRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Captures the element's current on-screen rectangle (or `region` of it,
 * clipped to the element) as PNG bytes.
 * Returns null when Electron is unavailable, the area is empty, or the capture fails.
 */
export async function captureElementImage(el: Element, region?: CaptureRegion): Promise<Uint8Array | null> {
    const win = el.ownerDocument?.defaultView;
    if (!win || win.closed) return null;
    const r = el.getBoundingClientRect();
    let left = r.left;
    let top = r.top;
    let right = r.left + r.width;
    let bottom = r.top + r.height;
    if (region) {
        left = Math.max(left, r.left + region.x);
        top = Math.max(top, r.top + region.y);
        right = Math.min(right, r.left + region.x + region.width);
        bottom = Math.min(bottom, r.top + region.y + region.height);
    }
    const rect = {
        x: Math.round(left),
        y: Math.round(top),
        width: Math.round(right - left),
        height: Math.round(bottom - top),
    };
    if (rect.width <= 0 || rect.height <= 0) return null;
    try {
        const bw = resolveBrowserWindow(win);
        const contents = bw?.webContents;
        const capture = contents?.capturePage;
        if (!bw || bw.isDestroyed?.() || !contents || !capture) return null;
        // Client rects are CSS pixels; capturePage wants window pixels (Obsidian's zoom setting scales them).
        let zoom = 1;
        try {
            const z = contents.getZoomFactor?.();
            if (typeof z === 'number' && z > 0) zoom = z;
        } catch {
            // keep 1
        }
        const scaled = {
            x: Math.round(rect.x * zoom),
            y: Math.round(rect.y * zoom),
            width: Math.round(rect.width * zoom),
            height: Math.round(rect.height * zoom),
        };
        const image = await capture.call(contents, scaled);
        if (!image || image.isEmpty?.()) return null;
        const png = image.toPNG();
        return png && png.length > 0 ? new Uint8Array(png) : null;
    } catch {
        return null;
    }
}
