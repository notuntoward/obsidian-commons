// @vitest-environment jsdom
/**
 * Tests for commons/os captureElementImage. Electron is stubbed; a real capture
 * of a cross-origin iframe needs a live Electron process (manual check).
 */
import { describe, it, expect, vi } from 'vitest';
import { captureElementImage, setFrameStyles } from '../src/os';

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
    it('prepares only the iframe in a second owning document, not the main document', async () => {
        const doc = document.implementation.createHTMLDocument('pop-out');
        const executeJavaScript = vi.fn(async () => {});
        const frame = { name: 'pop-player', url: 'https://www.youtube.com/embed/VID', executeJavaScript };
        const bw = makeBw();
        Object.assign(bw.webContents, { mainFrame: { framesInSubtree: [frame] } });
        const win = { closed: false, document: doc, __electronRemote: { getCurrentWindow: () => bw } };
        Object.defineProperty(doc, 'defaultView', { value: win });
        const iframe = doc.createElement('iframe');
        iframe.name = frame.name;
        iframe.src = frame.url;
        const el = doc.createElement('div');
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 100, 50));
        await setFrameStyles(iframe, 'player-overlays', '.controls { display: none; }');
        expect(bw.webContents.capturePage).not.toHaveBeenCalled();
        expect(await captureElementImage(el, undefined, { iframe, css: '.controls { display: none; }' })).not.toBeNull();
        expect(executeJavaScript).toHaveBeenCalledTimes(3);
        expect(document.querySelector('iframe')).toBeNull();
    });

    it('keeps frame styles applied through capture and restores them afterwards in the owning window', async () => {
        let hidden = false;
        const executeJavaScript = vi.fn(async (script: string) => {
            hidden = !script.includes('.remove()');
        });
        const frame = { name: 'player-1', url: 'https://www.youtube.com/embed/VID', executeJavaScript };
        const bw = {
            isDestroyed: () => false,
            webContents: {
                mainFrame: { framesInSubtree: [frame] },
                capturePage: vi.fn(async () => makeImage([hidden ? 7 : 99])),
            },
        };
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        const iframe = { name: frame.name, src: frame.url, ownerDocument: { defaultView: win } } as unknown as HTMLIFrameElement;
        const png = await captureElementImage(makeEl(win), undefined, { iframe, css: '.controls { visibility: hidden !important; }' });
        expect(Array.from(png ?? [])).toEqual([7]);
        expect(hidden).toBe(false);
        expect(executeJavaScript).toHaveBeenCalledTimes(2);
    });

    it.each(['missing', 'ambiguous', 'wrong-origin', 'different-window', 'preparation-failed'])('refuses an unprepared frame (%s) instead of capturing controls', async (failure) => {
        const executeJavaScript = vi.fn(async () => {
            if (failure === 'preparation-failed') throw new Error('frame navigated');
        });
        const frame = { name: 'player-1', url: failure === 'wrong-origin' ? 'https://other.example/embed/VID' : 'https://www.youtube.com/embed/VID', executeJavaScript };
        const bw = makeBw();
        Object.assign(bw.webContents, { mainFrame: { framesInSubtree: failure === 'missing' ? [] : failure === 'ambiguous' ? [frame, frame] : [frame] } });
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        const iframe = { name: frame.name, src: 'https://www.youtube.com/embed/VID', ownerDocument: { defaultView: failure === 'different-window' ? {} : win } } as unknown as HTMLIFrameElement;
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            expect(await captureElementImage(makeEl(win), undefined, { iframe, css: '.controls { display: none; }' })).toBeNull();
            expect(bw.webContents.capturePage).not.toHaveBeenCalled();
        } finally {
            error.mockRestore();
        }
    });

    it('removes temporary frame styles even when pixel capture fails', async () => {
        const executeJavaScript = vi.fn(async () => {});
        const frame = { name: 'player-1', url: 'https://www.youtube.com/embed/VID', executeJavaScript };
        const bw = {
            isDestroyed: () => false,
            webContents: {
                mainFrame: { framesInSubtree: [frame] },
                capturePage: vi.fn(async () => { throw new Error('capture failed'); }),
            },
        };
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        const iframe = { name: frame.name, src: frame.url, ownerDocument: { defaultView: win } } as unknown as HTMLIFrameElement;
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            expect(await captureElementImage(makeEl(win), undefined, { iframe, css: '.controls { display: none; }' })).toBeNull();
            expect(executeJavaScript).toHaveBeenLastCalledWith(expect.stringContaining('.remove()'));
        } finally {
            error.mockRestore();
        }
    });

    it('discards the image and cleans up if the frame navigates during capture', async () => {
        const executeJavaScript = vi.fn(async () => {});
        const frame = { name: 'player-1', url: 'https://www.youtube.com/embed/VID', executeJavaScript };
        const bw = makeBw();
        Object.assign(bw.webContents, { mainFrame: { framesInSubtree: [frame] } });
        bw.webContents.capturePage.mockImplementation(async () => {
            frame.url = 'https://www.youtube.com/embed/OTHER';
            return makeImage([1]);
        });
        const win = { closed: false, document: { title: '' }, __electronRemote: { getCurrentWindow: () => bw } };
        const iframe = { name: frame.name, src: frame.url, ownerDocument: { defaultView: win } } as unknown as HTMLIFrameElement;
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            expect(await captureElementImage(makeEl(win), undefined, { iframe, css: '.controls { display: none; }' })).toBeNull();
            expect(executeJavaScript).toHaveBeenLastCalledWith(expect.stringContaining('.remove()'));
        } finally {
            error.mockRestore();
        }
    });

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
