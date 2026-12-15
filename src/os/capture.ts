/**
 * commons/os – capture the pixels of an on-screen element.
 *
 * Desktop-only. A cross-origin iframe (for example a YouTube embed) cannot be
 * drawn onto a canvas, but Electron's `webContents.capturePage(rect)` captures
 * the composited window, iframes included. The capture goes to the
 * BrowserWindow that owns the element's window, so it works in pop-outs.
 */

import { resolveBrowserWindow, type CaptureFrame } from './raise-window';

/** A rectangle in CSS pixels relative to the element's top-left corner. */
export interface CaptureRegion {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Temporarily style one uniquely named iframe while its composited pixels are captured. */
export interface CaptureFrameStyles {
    iframe: HTMLIFrameElement;
    css: string;
    /** Refuse thumbnails, unloaded/error frames and in-progress seeks when capturing video. */
    videoSelector?: string;
}

let nextCaptureId = 0;

function findCaptureFrame(iframe: HTMLIFrameElement, win: Window, frames: readonly CaptureFrame[] | undefined): CaptureFrame {
    if (iframe.ownerDocument.defaultView !== win || !iframe.name) throw new Error('Capture iframe must belong to the captured window and have a unique name.');
    const source = new URL(iframe.src);
    const matches = frames?.filter((candidate) => candidate.name === iframe.name && candidate.url === source.href) ?? [];
    if (matches.length !== 1) throw new Error('Could not uniquely resolve the capture iframe.');
    return matches[0];
}

/**
 * Install or replace a named stylesheet in an iframe's current document.
 * Resolves once installed, even in a hidden window; the caller can reveal the
 * iframe afterwards without flashing its unstyled contents. Rejects on failure.
 */
export async function setFrameStyles(iframe: HTMLIFrameElement, id: string, css: string): Promise<void> {
    const win = iframe.ownerDocument.defaultView;
    if (!win || win.closed) throw new Error('The styled iframe has no owning window.');
    const bw = resolveBrowserWindow(win);
    if (!bw || bw.isDestroyed?.()) throw new Error('The styled iframe has no Electron window.');
    const frame = findCaptureFrame(iframe, win, bw.webContents?.mainFrame?.framesInSubtree);
    await frame.executeJavaScript(`(${installFrameStyle.toString()}).call(globalThis, ${JSON.stringify(id)}, ${JSON.stringify(css)}, undefined, false)`);
}

/**
 * Captures the element's current on-screen rectangle (or `region` of it,
 * clipped to the element) as PNG bytes.
 * Frame styles apply to late-created descendants too and are removed even on failure.
 * Returns null when Electron is unavailable, the area is empty, preparation or capture fails.
 */
export async function captureElementImage(el: Element, region?: CaptureRegion, styles?: CaptureFrameStyles): Promise<Uint8Array | null> {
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
        if (!bw || bw.isDestroyed?.() || !contents || typeof contents.capturePage !== 'function') return null;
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
        let frame: CaptureFrame | undefined;
        const styleId = `commons-capture-${Date.now()}-${++nextCaptureId}`;
        if (styles) {
            const iframe = styles.iframe;
            frame = findCaptureFrame(iframe, win, contents.mainFrame?.framesInSubtree);
        }
        try {
            if (frame && styles) {
                await frame.executeJavaScript(`(${installFrameStyle.toString()}).call(globalThis, ${JSON.stringify(styleId)}, ${JSON.stringify(styles.css)}, ${JSON.stringify(styles.videoSelector)})`);
            }
            const image = await contents.capturePage(scaled);
            if (frame && frame.url !== styles?.iframe.src) throw new Error('The capture iframe navigated during capture.');
            if (!image || image.isEmpty?.()) return null;
            const png = image.toPNG();
            return png && png.length > 0 ? new Uint8Array(png) : null;
        } finally {
            if (frame) await frame.executeJavaScript(`globalThis.document.getElementById(${JSON.stringify(styleId)})?.remove()`);
        }
    } catch (error) {
        console.error('commons/os: could not capture element image', error);
        return null;
    }
}

/** Runs in the target frame, not in the caller's main window. */
function installFrameStyle(this: Window, id: string, css: string, videoSelector?: string, waitForPaint = true): Promise<void> {
    const doc = this.document;
    const win = doc.defaultView;
    if (!win || (waitForPaint && doc.visibilityState === 'hidden')) throw new Error('The capture iframe is not visible.');
    if (videoSelector) {
        const video = doc.querySelector<HTMLVideoElement>(videoSelector);
        if (!video || video.readyState < 2 || !video.videoWidth || video.seeking || video.error) throw new Error('The video picture is not ready for capture.');
    }
    const style = doc.createElement('style');
    style.id = id;
    style.textContent = css;
    const previous = doc.getElementById(id);
    if (previous) previous.replaceWith(style);
    else doc.documentElement.appendChild(style);
    if (!style.sheet?.cssRules.length) throw new Error('The iframe stylesheet could not be applied.');
    if (!waitForPaint) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const timeout = win.setTimeout(() => reject(new Error('The capture iframe did not paint.')), 2000);
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => {
            win.clearTimeout(timeout);
            resolve();
        }));
    });
}
