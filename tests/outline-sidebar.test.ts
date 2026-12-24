import { describe, expect, it } from 'vitest';
import { Menu } from 'obsidian';
import {
    buildOutlineFromHeadings,
    createOutlineSidebarController,
    firstOutlineNode,
    selectOutlineNode,
    type OutlineSidebarView,
} from '../src/outline';

function makeController(initial: Partial<{ thumbnails: boolean; toc: boolean }> = {}) {
    const state = { thumbnails: !!initial.thumbnails, toc: !!initial.toc, lastCall: '' };
    const controller = createOutlineSidebarController({
        thumbnailsVisible: () => state.thumbnails,
        tocVisible: () => state.toc,
        showThumbnails: () => { state.thumbnails = true; state.lastCall = 'show-thumbnails'; },
        hideThumbnails: () => { state.thumbnails = false; state.lastCall = 'hide-thumbnails'; },
        showToc: () => { state.toc = true; state.lastCall = 'show-toc'; },
        hideToc: () => { state.toc = false; state.lastCall = 'hide-toc'; },
    });
    return { state, controller };
}

describe('shared outline sidebar controller', () => {
    it('switches mutually exclusive thumbnails/TOC views and remembers the last view', async () => {
        const { state, controller } = makeController();
        expect(controller.active()).toBeNull();
        await controller.toggle('thumbnails');
        expect(state).toMatchObject({ thumbnails: true, toc: false });
        await controller.toggle('toc');
        expect(state).toMatchObject({ thumbnails: false, toc: true });
        await controller.toggleSidebar();
        expect(controller.active()).toBeNull();
        await controller.toggleSidebar();
        expect(controller.active()).toBe('toc');
        await controller.toggle('toc');
        expect(controller.active()).toBeNull();
    });

    it('builds the same menu options and opens the shared menu at the anchor', async () => {
        const { state, controller } = makeController({ thumbnails: true });
        expect(controller.menuOptions()).toMatchObject({ thumbnailsActive: true, tocActive: false });
        const anchor = { getBoundingClientRect: () => ({ left: 12, bottom: 34 }) } as unknown as HTMLElement;
        controller.openMenu(document, anchor);
        const menu = Menu as unknown as { last: { items: Array<{ title: string; checked: boolean; click: () => void }>; shownAt: { x: number; y: number } } };
        expect(menu.last.items.map((item) => item.title)).toEqual(['Thumbnails', 'Table of contents']);
        expect(menu.last.items[0].checked).toBe(true);
        expect(menu.last.shownAt).toEqual({ x: 12, y: 34 });
        menu.last.items[1].click();
        await Promise.resolve();
        expect(state.toc).toBe(true);
        expect(state.thumbnails).toBe(false);
    });
});

describe('shared outline node selection', () => {
    const nodes = buildOutlineFromHeadings<number>([
        { label: 'Page 1', level: 1, target: 1 },
        { label: 'Page 2', level: 2, target: 2 },
        { label: 'Page 2 child', level: 3, target: 2 },
        { label: 'Page 4', level: 1, target: 4 },
    ]);

    it('selects the last matching node by default and supports a comparator', () => {
        expect(selectOutlineNode(nodes, () => true)?.label).toBe('Page 4');
        expect(selectOutlineNode(
            nodes,
            (node) => (node.target ?? 99) <= 2,
            (candidate, best) => (best.target ?? 0) - (candidate.target ?? 0) || candidate.depth - best.depth,
        )?.label).toBe('Page 2');
    });

    it('finds the first matching node', () => {
        expect(firstOutlineNode(nodes, (node) => (node.target ?? 99) >= 2)?.label).toBe('Page 2');
        expect(firstOutlineNode(nodes, () => false)).toBeNull();
    });
});
