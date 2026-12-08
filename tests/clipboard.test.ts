import { afterEach, expect, it, vi } from 'vitest';
import { writeClipboardItemsIn } from '../src/windows';

afterEach(() => vi.unstubAllGlobals());

it('writes image items to the owner window rather than the main clipboard', async () => {
    const popout = document.implementation.createHTMLDocument('popout');
    const write = vi.fn().mockResolvedValue(undefined);
    const mainWrite = vi.fn();
    const win = Object.create(window) as Window;
    Object.defineProperty(win, 'navigator', { value: { clipboard: { write } } });
    Object.defineProperty(popout, 'defaultView', { value: win });
    vi.stubGlobal('activeWindow', { navigator: { clipboard: { write: mainWrite } } });
    const blob = new Blob(['image bytes'], { type: 'image/png' });
    const item: ClipboardItem = {
        types: ['image/png'], presentationStyle: 'unspecified', getType: () => Promise.resolve(blob),
    };
    expect(await writeClipboardItemsIn(popout.defaultView!, [item])).toBe(true);
    expect(write).toHaveBeenCalledWith([item]);
    expect(mainWrite).not.toHaveBeenCalled();
    write.mockRejectedValueOnce(new Error('Clipboard denied'));
    await expect(writeClipboardItemsIn(win, [item])).rejects.toThrow('Clipboard denied');
});
