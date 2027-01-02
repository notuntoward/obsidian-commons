import { App, TFile } from 'obsidian';
import { afterEach, expect, it, vi } from 'vitest';
import { installReadingPdfPreview, openPdfLink } from '../src/pdf';
import { createFakeWorkspace } from '../src/testing';

vi.mock('obsidian', async (importOriginal) => ({
    ...await importOriginal<typeof import('obsidian')>(),
    parseLinktext: (linktext: string) => {
        const index = linktext.indexOf('#');
        return index < 0
            ? { path: linktext, subpath: '' }
            : { path: linktext.slice(0, index), subpath: linktext.slice(index) };
    },
}));

afterEach(() => {
    vi.useRealTimers();
});

function makeHotkeyManager() {
    const source = [
        { id: 'editor:open-link-in-new-leaf', hotkey: { modifiers: ['Mod'], key: 'Enter' } },
        { id: 'other:keep', hotkey: { modifiers: ['Ctrl'], key: 'K' } },
    ];
    const manager = {
        baked: true,
        bakedIds: [] as string[],
        bakedHotkeys: [] as unknown[],
        bake() {
            this.bakedIds = source.map((binding) => binding.id);
            this.bakedHotkeys = source.map((binding) => binding.hotkey);
            this.baked = true;
        },
    };
    manager.bake();
    return manager;
}

it('reuses the existing PDF rather than replacing the source note on a normal visit', async () => {
    const fw = createFakeWorkspace();
    const group = fw.addGroup(fw.main);
    const pdf = fw.addLeaf(group, 'example.pdf');
    const note = fw.addLeaf(group, 'source.md');
    fw.setActive(note);
    const file = { path: 'example.pdf' } as TFile;

    await openPdfLink(fw.app as unknown as App, file, '#page=2&rect=1,2,3,4', fw.main.win, {
        newLeaf: false,
        preferredLeaf: note as never,
    });

    expect(fw.workspace.activeLeaf).toBe(pdf);
    expect(note.filePath).toBe('source.md');
    expect(pdf.getEphemeralState()).toEqual({ subpath: '#page=2&rect=1,2,3,4' });
});

it('cancels a pending reading-hover poll when its owner unloads', async () => {
    vi.useFakeTimers();
    const app = new App();
    const file = new TFile();
    Object.assign(file, { path: 'example.pdf', extension: 'pdf' });
    Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => file);
    Reflect.set(app.workspace, 'getActiveViewOfType', () => null);
    const target = document.createElement('a');
    let reads = 0;
    const hoverParent = { get hoverPopover() { reads++; return null; } };
    const dispose = installReadingPdfPreview(app, {
        readableZoom: () => true,
        unifiedPreview: () => true,
        onOpenError: vi.fn(),
    });
    Reflect.apply(Reflect.get(app.workspace, 'emit'), app.workspace, [
        'hover-link', { linktext: 'example.pdf#page=2', targetEl: target, hoverParent },
    ]);
    expect(reads).toBe(1);
    expect(vi.getTimerCount()).toBe(1);
    dispose();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(reads).toBe(1);
});

it('hovering a PDF link creates the hover session and suppresses the Mod+Enter pin hotkey until disposed', () => {
    const app = new App();
    const file = new TFile();
    Object.assign(file, { path: 'example.pdf', extension: 'pdf' });
    Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => file);
    Reflect.set(app.workspace, 'getActiveViewOfType', () => null);
    const manager = makeHotkeyManager();
    Reflect.set(app, 'hotkeyManager', manager);
    const target = document.createElement('a');
    const root = document.createElement('div');
    const viewer = document.createElement('div');
    viewer.className = 'pdf-viewer-container';
    root.appendChild(viewer);
    document.body.appendChild(root);
    const dispose = installReadingPdfPreview(app, {
        readableZoom: () => true,
        unifiedPreview: () => true,
        onOpenError: vi.fn(),
    });
    try {
        expect(manager.bakedIds).toContain('editor:open-link-in-new-leaf');
        Reflect.apply(Reflect.get(app.workspace, 'emit'), app.workspace, [
            'hover-link', { linktext: 'example.pdf#page=2', targetEl: target, hoverParent: { hoverPopover: { hoverEl: root } } },
        ]);
        expect(root.hasAttribute('data-commons-pdf-preview')).toBe(true);
        expect(manager.bakedIds).not.toContain('editor:open-link-in-new-leaf');
        expect(manager.bakedIds).toContain('other:keep');

        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
        });
        document.body.dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(true);
        expect(root.classList.contains('commons-peek-pinned')).toBe(true);
        expect(root.querySelector('.commons-peek-hint')).not.toBeNull();
    } finally {
        dispose();
        root.remove();
    }
    expect(manager.bakedIds).toContain('editor:open-link-in-new-leaf');
});

it('cleans an attached reading preview when its owner unloads', () => {
    vi.useFakeTimers();
    const app = new App();
    const file = new TFile();
    Object.assign(file, { path: 'example.pdf', extension: 'pdf' });
    Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => file);
    Reflect.set(app.workspace, 'getActiveViewOfType', () => null);
    const target = document.createElement('a');
    const root = document.createElement('div');
    document.body.appendChild(root);
    const dispose = installReadingPdfPreview(app, {
        readableZoom: () => true,
        unifiedPreview: () => true,
        onOpenError: vi.fn(),
    });
    try {
        Reflect.apply(Reflect.get(app.workspace, 'emit'), app.workspace, [
            'hover-link', { linktext: 'example.pdf#page=2', targetEl: target, hoverParent: { hoverPopover: { hoverEl: root } } },
        ]);
        expect(root.hasAttribute('data-commons-pdf-preview')).toBe(true);
        expect(root.classList.contains('commons-pdf-preview-pending')).toBe(true);
        dispose();
        expect(root.hasAttribute('data-commons-pdf-preview')).toBe(false);
        expect(root.classList.contains('commons-pdf-preview-pending')).toBe(false);
    } finally {
        dispose();
        root.remove();
    }
});

it('enhances the hovered link popover, not a caret peek popover still open on the same hover parent', async () => {
    vi.useFakeTimers();
    const app = new App();
    const file = new TFile();
    Object.assign(file, { path: 'example.pdf', extension: 'pdf' });
    Reflect.set(app.metadataCache, 'getFirstLinkpathDest', () => file);
    Reflect.set(app.workspace, 'getActiveViewOfType', () => null);
    const target = document.createElement('a');
    const caretRoot = document.createElement('div');
    Reflect.set(caretRoot, Symbol.for('notuntoward.commons.pdfPreviewOwner.v1'), { keyboard: true, release: vi.fn() });
    const hoveredRoot = document.createElement('div');
    document.body.append(caretRoot, hoveredRoot);
    const hoverParent: { hoverPopover: { hoverEl: HTMLElement } } = { hoverPopover: { hoverEl: caretRoot } };
    const dispose = installReadingPdfPreview(app, {
        readableZoom: () => true,
        unifiedPreview: () => true,
        onOpenError: vi.fn(),
    });
    try {
        Reflect.apply(Reflect.get(app.workspace, 'emit'), app.workspace, [
            'hover-link', { linktext: 'example.pdf#page=2&annotation=13R', targetEl: target, hoverParent },
        ]);
        hoverParent.hoverPopover = { hoverEl: hoveredRoot };
        await vi.advanceTimersByTimeAsync(100);
        expect(caretRoot.hasAttribute('data-commons-pdf-preview')).toBe(false);
        expect(hoveredRoot.hasAttribute('data-commons-pdf-preview')).toBe(true);
    } finally {
        dispose();
        caretRoot.remove();
        hoveredRoot.remove();
    }
});
