import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TFile, type App } from 'obsidian';
import { FakeWorkspace } from '../src/testing';
import { getFilePageColor, applyFilePageColor, matchesPageColorRuleValue, colorContrast, contrastingBlackOrWhite } from '../src/color';

describe('color contrast', () => {
    it('uses WCAG contrast and chooses the higher-contrast black or white', () => {
        const black = { r: 0, g: 0, b: 0 };
        const white = { r: 255, g: 255, b: 255 };
        expect(colorContrast(black, white)).toBeCloseTo(21);
        expect(contrastingBlackOrWhite(black)).toBe('#ffffff');
        expect(contrastingBlackOrWhite(white)).toBe('#000000');
        expect(contrastingBlackOrWhite({ r: 117, g: 117, b: 117 })).toBe('#ffffff');
        expect(contrastingBlackOrWhite({ r: 118, g: 118, b: 118 })).toBe('#000000');
        expect(contrastingBlackOrWhite({ r: 50, g: 50, b: 220 })).toBe('#ffffff');
        expect(contrastingBlackOrWhite({ r: 40, g: 200, b: 40 })).toBe('#000000');
        const purple = { r: 117, g: 106, b: 215 };
        expect(contrastingBlackOrWhite(purple)).toBe('#000000');
        expect(contrastingBlackOrWhite(purple, 0.5)).toBe('#ffffff');
        expect(contrastingBlackOrWhite({ r: 118, g: 107, b: 216 }, 0.5)).toBe('#000000');
    });
});

describe('page-color resolution and element coloring', () => {
    let ws: FakeWorkspace;
    let app: App;

    beforeEach(() => {
        ws = new FakeWorkspace();
        app = ws.app as unknown as App;
    });

    it('matches numeric properties by numeric value without changing text comparisons', () => {
        expect(matchesPageColorRuleValue(1, '1.0', 'exact')).toBe(true);
        expect(matchesPageColorRuleValue('1', '1.0', 'exact')).toBe(false);
        expect(matchesPageColorRuleValue(0, '', 'exact')).toBe(false);
        expect(matchesPageColorRuleValue(1, 'not a number', 'exact')).toBe(false);
    });

    it('returns null when given nullish inputs or non-file paths', () => {
        const getFileCache = vi.spyOn(app.metadataCache, 'getFileCache');

        expect(getFilePageColor(app, null)).toBeNull();
        expect(getFilePageColor(app, undefined)).toBeNull();
        expect(getFilePageColor(app, 'nonexistent.md')).toBeNull();
        expect(getFileCache).not.toHaveBeenCalled();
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
        (app.vault as unknown as { getAbstractFileByPath: (path: string) => TFile | null })
            .getAbstractFileByPath = (path: string) => path === file.path ? file : null;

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

    it('matches multiple configured list values in the settings fallback', () => {
        const file = new TFile();
        file.path = 'Notes/Lists.md';
        const rule = {
            property: 'tags',
            value: ['alpha', 'beta'],
            matchType: 'contains',
            colorLight: '#123456',
        };
        (app as unknown as { plugins: { getPlugin: () => unknown } }).plugins = {
            getPlugin: () => ({ settings: { colorMappings: [rule] } }),
        };
        let tags = ['beta', 'other'];
        (app.metadataCache as unknown as {
            getFileCache: () => { frontmatter: { tags: string[] } };
        }).getFileCache = () => ({ frontmatter: { tags } });

        expect(getFilePageColor(app, file)).toBe('#123456');
        tags = ['other'];
        expect(getFilePageColor(app, file)).toBeNull();
        rule.matchType = 'exact';
        tags = ['beta', 'alpha'];
        expect(getFilePageColor(app, file)).toBe('#123456');
        tags = ['beta', 'alpha', 'other'];
        expect(getFilePageColor(app, file)).toBeNull();
    });

    it('uses the lowest matching rule in the settings fallback', () => {
        const file = new TFile();
        file.path = 'Notes/Priority.md';
        const rules = [
            { property: 'status', value: 'ready', matchType: 'exact', colorLight: '#aa0000' },
            { property: 'status', value: 'ready', matchType: 'exact', colorLight: '#0000bb' },
        ];
        (app as unknown as { plugins: { getPlugin: () => unknown } }).plugins = {
            getPlugin: () => ({ settings: { colorMappings: rules } }),
        };
        (app.metadataCache as unknown as { getFileCache: () => unknown }).getFileCache = () => ({
            frontmatter: { status: 'ready' },
        });

        expect(getFilePageColor(app, file)).toBe('#0000bb');
        rules[1].colorLight = '';
        expect(getFilePageColor(app, file)).toBeNull();
    });

    it('matches normalized inline and frontmatter tags in the settings fallback', () => {
        const file = new TFile();
        file.path = 'Notes/Tags.md';
        const rule = { property: 'tags', value: ['alpha', 'beta'], matchType: 'exact', colorLight: '#123456' };
        (app as unknown as { plugins: { getPlugin: () => unknown } }).plugins = {
            getPlugin: () => ({ settings: { colorMappings: [rule] } }),
        };
        (app.metadataCache as unknown as { getFileCache: () => unknown }).getFileCache = () => ({
            frontmatter: { tags: ['#alpha'] },
            tags: [{ tag: '#beta' }, { tag: '#alpha' }],
        });

        expect(getFilePageColor(app, file)).toBe('#123456');
        rule.property = 'tag';
        expect(getFilePageColor(app, file)).toBe('#123456');
        rule.value = ['beta'];
        rule.matchType = 'contains';
        (app.metadataCache as unknown as { getFileCache: () => unknown }).getFileCache = () => ({
            tags: [{ tag: '#beta' }],
        });
        expect(getFilePageColor(app, file)).toBe('#123456');
        (app.metadataCache as unknown as { getFileCache: () => unknown }).getFileCache = () => ({
            frontmatter: { tag: 'explicit' },
            tags: [{ tag: '#beta' }],
        });
        expect(getFilePageColor(app, file)).toBeNull();
    });

    it('does not reapply a rule or direct color when UI label coloring is disabled', () => {
        const file = new TFile();
        file.path = 'Notes/Disabled.md';
        (app as unknown as { plugins: { getPlugin: () => unknown } }).plugins = {
            getPlugin: () => ({
                getFileColor: () => null,
                settings: {
                    colorUiLabels: false,
                    colorMappings: [{ property: 'status', value: 'ready', matchType: 'exact', colorLight: '#123456' }],
                },
            }),
        };
        (app.metadataCache as unknown as { getFileCache: () => unknown }).getFileCache = () => ({
            frontmatter: { status: 'ready', color: '#abcdef' },
        });

        expect(getFilePageColor(app, file)).toBeNull();
    });

    it('retains the direct frontmatter fallback when label coloring is enabled and no rule matches', () => {
        const file = new TFile();
        file.path = 'Notes/Direct.md';
        (app as unknown as { plugins: { getPlugin: () => unknown } }).plugins = {
            getPlugin: () => ({ getFileColor: () => null, settings: { colorUiLabels: true, colorMappings: [] } }),
        };
        (app.metadataCache as unknown as { getFileCache: () => unknown }).getFileCache = () => ({
            frontmatter: { color: '#abcdef' },
        });

        expect(getFilePageColor(app, file)).toBe('#abcdef');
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
