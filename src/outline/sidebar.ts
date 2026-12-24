import type { Menu } from 'obsidian';
import { buildOutlineControlMenu, type OutlineControlMenuOptions } from './menu';

export type OutlineSidebarView = 'thumbnails' | 'toc';

export interface OutlineSidebarAdapter {
    thumbnailsVisible(): boolean;
    tocVisible(): boolean;
    showThumbnails(): void;
    hideThumbnails(): void;
    showToc(): void | Promise<void>;
    hideToc(): void;
    onChange?(): void;
}

export interface OutlineSidebarControllerOptions {
    initialView?: OutlineSidebarView;
}

export interface OutlineSidebarController {
    active(): OutlineSidebarView | null;
    set(view: OutlineSidebarView | null): Promise<void>;
    toggle(view: OutlineSidebarView): Promise<void>;
    toggleSidebar(): Promise<void>;
    menuOptions(): OutlineControlMenuOptions;
    createMenu(): Menu;
    openMenu(doc: Document, anchor: HTMLElement): void;
}

export function createOutlineSidebarController(
    adapter: OutlineSidebarAdapter,
    options: OutlineSidebarControllerOptions = {},
): OutlineSidebarController {
    let last: OutlineSidebarView = options.initialView ?? 'thumbnails';
    const active = (): OutlineSidebarView | null => {
        if (adapter.thumbnailsVisible()) return 'thumbnails';
        if (adapter.tocVisible()) return 'toc';
        return null;
    };
    const notify = (): void => {
        adapter.onChange?.();
    };
    const controller: OutlineSidebarController = {
        active,
        async set(view: OutlineSidebarView | null): Promise<void> {
            if (view === null) {
                if (adapter.thumbnailsVisible()) adapter.hideThumbnails();
                if (adapter.tocVisible()) adapter.hideToc();
                notify();
                return;
            }
            last = view;
            if (view === 'thumbnails') {
                if (adapter.tocVisible()) adapter.hideToc();
                adapter.showThumbnails();
            } else {
                if (adapter.thumbnailsVisible()) adapter.hideThumbnails();
                await adapter.showToc();
            }
            notify();
        },
        async toggle(view: OutlineSidebarView): Promise<void> {
            if (active() === view) await controller.set(null);
            else await controller.set(view);
        },
        async toggleSidebar(): Promise<void> {
            if (active()) await controller.set(null);
            else await controller.set(last);
        },
        menuOptions(): OutlineControlMenuOptions {
            return {
                thumbnailsActive: adapter.thumbnailsVisible(),
                tocActive: adapter.tocVisible(),
                onToggleThumbnails: () => { void controller.toggle('thumbnails'); },
                onToggleToc: () => { void controller.toggle('toc'); },
            };
        },
        createMenu(): Menu {
            return buildOutlineControlMenu(controller.menuOptions());
        },
        openMenu(doc: Document, anchor: HTMLElement): void {
            const menu = controller.createMenu();
            const rect = anchor.getBoundingClientRect();
            menu.showAtPosition({ x: rect.left, y: rect.bottom }, doc);
        },
    };
    return controller;
}
