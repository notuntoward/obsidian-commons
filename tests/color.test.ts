import { describe, it, expect, beforeEach } from 'vitest';
import { TFile, type App } from 'obsidian';
import { FakeWorkspace } from '../src/testing';
import { getFilePageColor, applyFilePageColor } from '../src/color';

describe('page-color resolution and element coloring', () => {
    let ws: FakeWorkspace;
    let app: App;

    beforeEach(() => {
        ws = new FakeWorkspace();
        app = ws.app as unknown as App;
    });

    it('returns null when given nullish inputs or non-file paths', () => {
        expect(getFilePageColor(app, null)).toBeNull();
        expect(getFilePageColor(app, undefined)).toBeNull();
        expect(getFilePageColor(app, 'nonexistent.md')).toBeNull();
    });

    it('resolves color via page-color-prop plugin getFileColor API', () => {
        const file = new TFile();
        file.path = 'Notes/Important.md';
        file.basename = 'Important';

        const pcpMock = {
            getFileColor: (f: TFile | string) => {
                const p = typeof f === 'string' ? f : f.path;
                return p === 'Notes/Important.md' ? '#0e9afd' : null;
            },
        };

        const appWithPlugin = app as unknown as {
            plugins: { getPlugin: (id: string) => unknown };
        };
        appWithPlugin.plugins = {
            getPlugin: (id: string) => (id === 'page-color-prop' ? pcpMock : null),
        };

        expect(getFilePageColor(app, file)).toBe('#0e9afd');
        expect(getFilePageColor(app, 'Notes/Important.md')).toBe('#0e9afd');
    });

    it('resolves color via page-color-prop linkDecorator when available', () => {
        const file = new TFile();
        file.path = 'Notes/Starred.md';
        file.basename = 'Starred';

        const mapping = { id: 'm1' };
        const pcpMock = {
            linkDecorator: {
                getMatchingMappingForFile: (f: TFile) => (f.path === 'Notes/Starred.md' ? mapping : null),
                getResolvedLinkColor: (m: unknown) => (m === mapping ? '#7849e4' : null),
            },
        };

        const appWithPlugin = app as unknown as {
            plugins: { plugins: Record<string, unknown> };
        };
        appWithPlugin.plugins = {
            plugins: { 'page-color-prop': pcpMock },
        };

        expect(getFilePageColor(app, file)).toBe('#7849e4');
    });

    it('resolves color via frontmatter fallback when direct color property is defined', () => {
        const file = new TFile();
        file.path = 'Notes/Colored.md';
        file.basename = 'Colored';

        (app.metadataCache as unknown as {
            getFileCache: (f: TFile) => { frontmatter: Record<string, unknown> } | null;
        }).getFileCache = (f: TFile) => {
            if (f.path === 'Notes/Colored.md') {
                return { frontmatter: { color: '#e63946' } };
            }
            return null;
        };

        expect(getFilePageColor(app, file)).toBe('#e63946');
    });

    it('applyFilePageColor styles element and sets data-path when color matches', () => {
        const file = new TFile();
        file.path = 'Notes/Tasks.md';
        file.basename = 'Tasks';

        const pcpMock = {
            getFileColor: () => '#2a9d8f',
        };
        (app as unknown as { plugins: { getPlugin: (id: string) => unknown } }).plugins = {
            getPlugin: (id: string) => (id === 'page-color-prop' ? pcpMock : null),
        };

        const el = document.createElement('div');
        const color = applyFilePageColor(app, el, file);

        expect(color).toBe('#2a9d8f');
        expect(el.style.getPropertyValue('--page-color')).toBe('#2a9d8f');
        expect(el.style.getPropertyValue('--page-color-prop-link-color')).toBe('#2a9d8f');
        expect(el.style.color).toBe('rgb(42, 157, 143)');
        expect(el.classList.contains('has-page-color')).toBe(true);
        expect(el.classList.contains('page-color-prop-link')).toBe(true);
        expect(el.getAttribute('data-path')).toBe('Notes/Tasks.md');
    });

    it('applyFilePageColor clears styles when no color matches', () => {
        const file = new TFile();
        file.path = 'Notes/Plain.md';
        file.basename = 'Plain';

        const el = document.createElement('div');
        el.style.setProperty('--page-color', '#123456');
        el.style.color = '#123456';
        el.classList.add('has-page-color', 'page-color-prop-link');

        const color = applyFilePageColor(app, el, file);

        expect(color).toBeNull();
        expect(el.style.getPropertyValue('--page-color')).toBe('');
        expect(el.style.color).toBe('');
        expect(el.classList.contains('has-page-color')).toBe(false);
        expect(el.classList.contains('page-color-prop-link')).toBe(false);
        expect(el.getAttribute('data-path')).toBe('Notes/Plain.md');
    });
});
