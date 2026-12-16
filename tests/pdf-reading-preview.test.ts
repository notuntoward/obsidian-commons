import { App, TFile } from 'obsidian';
import { afterEach, expect, it, vi } from 'vitest';
import { installReadingPdfPreview } from '../src/pdf';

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
