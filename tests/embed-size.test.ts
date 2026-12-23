import { describe, expect, it, vi } from 'vitest';
import { findLinks, getEmbedWidth, setEmbedWidth } from '../src/links/syntax';
import { observeAreaEmbedSize } from '../src/links/embed-size';

describe('area embed sizing', () => {
    it('changes only the display size, preserving HTML capture layout and PDF rectangle geometry', () => {
        expect(setEmbedWidth('![[page.html#area=1&width=920&rect=0,0,160,80|300]]', 450))
            .toBe('![[page.html#area=1&width=920&rect=0,0,160,80|450]]');
        expect(setEmbedWidth('![[page.pdf#page=2&rect=1,2,3,4&width=300|400]]', null))
            .toBe('![[page.pdf#page=2&rect=1,2,3,4]]');
        expect(setEmbedWidth('![[  page.pdf#page=2&rect=1,2,3,4&width=300  |400]]', null))
            .toBe('![[  page.pdf#page=2&rect=1,2,3,4  ]]');
        expect(setEmbedWidth('![Chart|300](<page.html#area=1&width=920> "Title")', 450))
            .toBe('![Chart|450](<page.html#area=1&width=920> "Title")');
        expect(setEmbedWidth('![Chart|300](page.pdf#page=2&rect=1,2,3,4)', null))
            .toBe('![Chart](page.pdf#page=2&rect=1,2,3,4)');
        expect(getEmbedWidth(findLinks('![[page.pdf#rect=1,2,3,4|300]]')[0].link)).toBe(300);
        expect(getEmbedWidth(findLinks('![Chart|450](page.html#area=1&width=920)')[0].link)).toBe(450);
        expect(getEmbedWidth(findLinks('![[page.html#area=1&width=920]]')[0].link)).toBeNull();
    });

    it('rejects invalid sizes and non-embed source rather than rewriting unrelated text', () => {
        for (const width of [0, -1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
            expect(() => setEmbedWidth('![[page.pdf#rect=1,2,3,4]]', width)).toThrow();
        }
        expect(() => setEmbedWidth('text [[page.pdf]]', 300)).toThrow();
    });

    it('uses the owner window, reacts to native width changes, clamps to available space and cleans up', async () => {
        const doc = document.implementation.createHTMLDocument('popout');
        Object.defineProperty(doc, 'defaultView', { value: document.defaultView });
        const parent = doc.createElement('div'), embed = doc.createElement('span');
        parent.append(embed); doc.body.append(parent);
        Object.defineProperty(parent, 'clientWidth', { configurable: true, value: 500 });
        embed.setAttribute('width', '300');
        const render = vi.fn();
        const cleanup = observeAreaEmbedSize(embed, 2, render);
        expect(render).toHaveBeenLastCalledWith(300, 150);
        embed.setAttribute('width', '800');
        await vi.waitFor(() => expect(render).toHaveBeenLastCalledWith(500, 250));
        embed.removeAttribute('width');
        await vi.waitFor(() => expect(render).toHaveBeenLastCalledWith(500, 250));
        cleanup();
        render.mockClear();
        embed.setAttribute('width', '200');
        await Promise.resolve();
        expect(render).not.toHaveBeenCalled();
    });
});
