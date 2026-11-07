// @vitest-environment node
/**
 * Tests for commons/os captureElementImage. Electron is stubbed; a real capture
 * of a cross-origin iframe needs a live Electron process (manual check).
 */
import { describe, it, expect, vi } from 'vitest';
import { captureElementImage } from '../src/os';

function makeImage(bytes: number[], empty = false) {
    return { isEmpty: () => empty, toPNG: () => Uint8Array.from(bytes) };
}

function makeBw(image = makeImage([1, 2, 3])) {
    return {
        isDestroyed: () => false,
        webContents: { capturePage: vi.fn(async () => image) },
    };
}

function makeEl(win: unknown, rect = { left: 10.4, top: 20.6, width: 100.2, height: 50 }) {
    return {
        ownerDocument: { defaultView: win },
        getBoundingClientRect: () => rect,
    } as unknown as Element;
}

describe('captureElementImage', () => {
    it('captures the element rect from the BrowserWindow that owns its window', async () => {
        const bw = makeBw();
        const win = { closed: false, document: { title: 'x' }, __electronRemote: { getCurrentWindow: () => bw } };
        const png = await captureElementImage(makeEl(win));
        expect(bw.webContents.capturePage).toHaveBeenCalledWith({ x: 10, y: 21, width: 100, height: 50 });
        expect(Array.from(png ?? [])).toEqual([1, 2, 3]);
    });

    it('uses a pop-out window found by title marker when it has no own remote', async () => {
        const mainBw = makeBw(makeImage([9]));
        const popBw = makeBw(makeImage([7]));
        const popWin: { closed: boolean; document: { title: string }; require: (m: string) => unknown } = {
            closed: false,
            document: { title: 'pop' },
            require: () => {
                throw new Error('no require in pop-out');
            },
        };
        const remote = {
            BrowserWindow: {
                getAllWindows: () => [
                    { ...mainBw, getTitle: () => 'main' },
                    { ...popBw, getTitle: () => popWin.document.title },
                ],
            },
        };
        (popWin as unknown as { electron: unknown }).electron = { remote };
        const png = await captureElementImage(makeEl(popWin));
        expect(popBw.webContents.capturePage).toHaveBeenCalled();
        expect(mainBw.webContents.capturePage).not.toHaveBeenCalled();
        expect(Array.from(png ?? [])).toEqual([7]);
        expect(popWin.document.title).toBe('pop');
    });

    it('scales the CSS-pixel rect by the window zoom factor', async () => {
        const bw = makeBw();
        (bw.webContents as unknown as { getZoomFactor: () => number }).getZoomFactor = () => 1.5;
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        await captureElementImage(makeEl(win, { left: 10, top: 20, width: 100, height: 50 }));
        expect(bw.webContents.capturePage).toHaveBeenCalledWith({ x: 15, y: 30, width: 150, height: 75 });
    });

    it('returns null without Electron', async () => {
        expect(await captureElementImage(makeEl({ closed: false, document: { title: '' } }))).toBeNull();
    });

    it('returns null for an element with no size or no window', async () => {
        const bw = makeBw();
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        expect(await captureElementImage(makeEl(win, { left: 0, top: 0, width: 0, height: 10 }))).toBeNull();
        expect(await captureElementImage(makeEl(null))).toBeNull();
        expect(bw.webContents.capturePage).not.toHaveBeenCalled();
    });

    it('captures only a region of the element, clipped to it and zoom-scaled', async () => {
        const bw = makeBw();
        (bw.webContents as unknown as { getZoomFactor: () => number }).getZoomFactor = () => 2;
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        const el = makeEl(win, { left: 10, top: 20, width: 100, height: 50 });
        await captureElementImage(el, { x: 30, y: 10, width: 200, height: 20 });
        // x 40..110 (clipped to the element's right edge), y 30..50.
        expect(bw.webContents.capturePage).toHaveBeenCalledWith({ x: 80, y: 60, width: 140, height: 40 });
    });

    it('returns null for a region outside the element', async () => {
        const bw = makeBw();
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        const el = makeEl(win, { left: 10, top: 20, width: 100, height: 50 });
        expect(await captureElementImage(el, { x: 120, y: 0, width: 10, height: 10 })).toBeNull();
        expect(bw.webContents.capturePage).not.toHaveBeenCalled();
    });

    it('returns null when the capture is empty or throws', async () => {
        const empty = makeBw(makeImage([], true));
        const w1 = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => empty } };
        expect(await captureElementImage(makeEl(w1))).toBeNull();
        const failing = { isDestroyed: () => false, webContents: { capturePage: vi.fn(async () => { throw new Error('x'); }) } };
        const w2 = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => failing } };
        expect(await captureElementImage(makeEl(w2))).toBeNull();
    });
});
