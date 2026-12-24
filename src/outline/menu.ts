import { Menu } from 'obsidian';

export interface OutlineControlMenuOptions {
    thumbnailsActive?: boolean;
    tocActive: boolean;
    onToggleThumbnails?: () => void;
    onToggleToc: () => void;
}

export function buildOutlineControlMenu(options: OutlineControlMenuOptions): Menu {
    const menu = new Menu();
    menu.addItem((item) => item
        .setTitle('Thumbnails')
        .setIcon('layout-grid')
        .setChecked(!!options.thumbnailsActive)
        .onClick(() => options.onToggleThumbnails?.()));
    menu.addItem((item) => item
        .setTitle('Table of contents')
        .setIcon('list')
        .setChecked(options.tocActive)
        .onClick(options.onToggleToc));
    return menu;
}
