import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Setting } from 'obsidian';
import {
    createLineFlashSettingsGroup,
    flashEditorLine,
    LINE_FLASH_CLASS,
    LINE_FLASH_DEFAULT_PROFILE,
    LINE_FLASH_SETTINGS_CLASS,
    lineFlashBackground,
    type LineFlashEditor,
} from '../src/flash';

function rect(left: number, top: number, width: number, height: number): DOMRect {
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) } as DOMRect;
}

function fakeEditor(doc: Document): LineFlashEditor {
    const dom = doc.createElement('div');
    const scrollDOM = dom.appendChild(doc.createElement('div'));
    const contentDOM = scrollDOM.appendChild(doc.createElement('div'));
    doc.body.appendChild(dom);
    scrollDOM.getBoundingClientRect = () => rect(0, 100, 600, 400);
    contentDOM.getBoundingClientRect = () => rect(20, 100, 500, 2000);
    scrollDOM.scrollTop = 50;
    return { dom, contentDOM, scrollDOM, defaultLineHeight: 20 };
}

const options = { mode: 'left' as const, color: 'var(--interactive-accent)', opacity: 0.8, sizeChars: 15, durationMs: 500 };

function fakeSetting(doc: Document): Setting {
    const settingEl = doc.createElement('div');
    const controlEl = settingEl.appendChild(doc.createElement('div'));
    const setting = {
        settingEl,
        controlEl,
        setClass(cls: string) {
            settingEl.classList.add(...cls.split(/\s+/).filter(Boolean));
            return this;
        },
        setDisabled(disabled: boolean) {
            settingEl.classList.toggle('is-disabled', disabled);
            return this;
        },
        addToggle(cb: (toggle: {
            setValue: (value: boolean) => unknown;
            setDisabled: (disabled: boolean) => unknown;
            onChange: (handler: (value: boolean) => void | Promise<void>) => unknown;
        }) => void) {
            const input = controlEl.appendChild(doc.createElement('input'));
            input.type = 'checkbox';
            const toggle = {
                setValue(value: boolean) {
                    input.checked = value;
                    return this;
                },
                setDisabled(disabled: boolean) {
                    input.disabled = disabled;
                    return this;
                },
                onChange(handler: (value: boolean) => void | Promise<void>) {
                    input.addEventListener('change', () => {
                        void handler(input.checked);
                    });
                    return this;
                },
            };
            cb(toggle);
            return this;
        },
        addColorPicker(cb: (picker: {
            setValue: (value: string) => unknown;
            setDisabled: (disabled: boolean) => unknown;
            onChange: (handler: (value: string) => void | Promise<void>) => unknown;
        }) => void) {
            const input = controlEl.appendChild(doc.createElement('input'));
            input.type = 'color';
            const picker = {
                setValue(value: string) {
                    input.value = value;
                    return this;
                },
                setDisabled(disabled: boolean) {
                    input.disabled = disabled;
                    return this;
                },
                onChange(handler: (value: string) => void | Promise<void>) {
                    input.addEventListener('change', () => {
                        void handler(input.value);
                    });
                    return this;
                },
            };
            cb(picker);
            return this;
        },
    };
    return setting as unknown as Setting;
}

describe('flashEditorLine', () => {
    afterEach(() => {
        vi.useRealTimers();
        document.body.replaceChildren();
        document.head.querySelectorAll('style[data-commons-flash]').forEach((el) => el.remove());
    });

    it('positions the overlay in the scroller, installs its animation once, and removes it after the duration', () => {
        vi.useFakeTimers();
        const editor = fakeEditor(document);
        const el = flashEditorLine(editor, { top: 200, bottom: 220, left: 120 }, options);
        expect(el?.parentElement).toBe(editor.scrollDOM);
        expect(el?.className).toBe(LINE_FLASH_CLASS);
        expect(el?.style.top).toBe('150px');
        expect(el?.style.left).toBe('20px');
        expect(el?.style.width).toBe('500px');
        expect(el?.style.height).toBe('20px');
        flashEditorLine(editor, { top: 200, bottom: 220, left: 120 }, options);
        expect(editor.scrollDOM!.querySelectorAll(`.${LINE_FLASH_CLASS}`)).toHaveLength(1);
        expect(document.head.querySelectorAll('style[data-commons-flash]')).toHaveLength(1);
        vi.advanceTimersByTime(500);
        expect(editor.scrollDOM!.querySelector(`.${LINE_FLASH_CLASS}`)).toBeNull();
    });

    it('renders into the editor\'s own pop-out document', () => {
        const popout = document.implementation.createHTMLDocument('popout');
        const editor = fakeEditor(popout);
        Object.defineProperty(popout, 'defaultView', { value: window });
        const el = flashEditorLine(editor, { top: 200, bottom: 220, left: 120 }, options);
        expect(el?.ownerDocument).toBe(popout);
        expect(popout.head.querySelector('style[data-commons-flash]')).not.toBeNull();
        expect(document.head.querySelector('style[data-commons-flash]')).toBeNull();
    });

    it('does nothing when the line is outside the visible scroller', () => {
        const editor = fakeEditor(document);
        expect(flashEditorLine(editor, { top: 900, bottom: 920, left: 120 }, options)).toBeNull();
        expect(editor.scrollDOM!.querySelector(`.${LINE_FLASH_CLASS}`)).toBeNull();
    });
});

describe('lineFlashBackground', () => {
    it('fades from the bright edge and accepts any CSS color', () => {
        expect(lineFlashBackground('left', 'var(--c)', 0.8, 40)).toBe(
            'linear-gradient(to right, color-mix(in srgb, var(--c) 80%, transparent) 0%, color-mix(in srgb, var(--c) 40%, transparent) 20%, transparent 40%, transparent 100%)');
        expect(lineFlashBackground('right', '#fff', 1, 10)).toContain('linear-gradient(to left, color-mix(in srgb, #fff 100%, transparent) 0%');
    });

    it('peaks at the cursor for the centered mode and clamps its edges', () => {
        const background = lineFlashBackground('centered', 'red', 0.8, 5, 10);
        expect(background).toContain('transparent 0%, transparent 0%');
        expect(background).toContain('color-mix(in srgb, red 80%, transparent) 5%');
        expect(background).toContain('color-mix(in srgb, red 60%, transparent) 2.5%');
        expect(background).toContain('transparent 15%');
    });
});

describe('line flash settings', () => {
    afterEach(() => {
        document.body.replaceChildren();
        document.head.querySelectorAll('style[data-commons-flash-settings]').forEach((el) => el.remove());
    });

    it('shares Visible Cursor visual defaults through one profile', () => {
        expect(LINE_FLASH_DEFAULT_PROFILE).toEqual({
            mode: 'centered',
            durationMs: 1000,
            sizeChars: 15,
            opacity: 0.8,
        });
    });

    it('upgrades a stale shared style installed by another flash consumer', () => {
        const stale = document.head.appendChild(document.createElement('style'));
        stale.setAttribute('data-commons-flash-settings', '');
        stale.textContent = `
            .commons-line-flash-settings .setting-item:focus-within .setting-item-description {
                visibility: visible;
            }
        `;

        createLineFlashSettingsGroup({
            heading: 'Insertion flash',
            mode: { key: 'flashMode' },
            duration: { key: 'flashDuration' },
            size: { key: 'flashSize' },
        }, document);

        const styles = document.head.querySelectorAll<HTMLStyleElement>('style[data-commons-flash-settings]');
        expect(styles).toHaveLength(1);
        expect(styles[0]?.getAttribute('data-commons-flash-settings')).toBe('2');
        expect(styles[0]?.textContent).toContain('commons-line-flash-keyboard-focus');
        expect(styles[0]?.textContent).not.toContain(':focus-within');

        createLineFlashSettingsGroup({
            heading: 'Visible cursor flash',
            mode: { key: 'cursorMode' },
            duration: { key: 'cursorDuration' },
            size: { key: 'cursorSize' },
        }, document);
        expect(document.head.querySelectorAll('style[data-commons-flash-settings]')).toHaveLength(1);
    });

    it('creates compact native controls with one shared color row', () => {
        let useTheme = true;
        let flashOff = false;
        const setUseTheme = vi.fn((value: boolean) => {
            useTheme = value;
        });
        const group = createLineFlashSettingsGroup({
            heading: 'Insertion flash',
            mode: { key: 'flashMode' },
            duration: { key: 'flashDuration' },
            size: { key: 'flashSize' },
            colors: {
                disabled: () => flashOff,
                useTheme: {
                    get: () => useTheme,
                    set: setUseTheme,
                },
                light: {
                    get: () => '#111111',
                    set: vi.fn(),
                },
                dark: {
                    get: () => '#eeeeee',
                    set: vi.fn(),
                },
            },
        }, document);

        expect(group.cls).toBe(LINE_FLASH_SETTINGS_CLASS);
        expect(group.items?.map((item) => item.name)).toEqual(['Direction', 'Duration', 'Width', 'Colors']);
        expect(group.items?.[0]).toMatchObject({
            control: {
                type: 'dropdown',
                key: 'flashMode',
                options: {
                    off: 'Off',
                    centered: 'Centered around cursor',
                    left: 'Left to right',
                    right: 'Right to left',
                },
            },
        });
        expect(group.items?.[3]).toMatchObject({
            name: 'Colors',
            render: expect.any(Function),
        });
        const colorItem = group.items?.[3];
        if (!colorItem || !('render' in colorItem) || !colorItem.render) {
            throw new Error('Missing color row renderer');
        }
        const setting = fakeSetting(document);
        colorItem.render(setting, {} as never);
        const [light, dark] = Array.from(setting.controlEl.querySelectorAll<HTMLInputElement>('input[type="color"]'));
        expect(light?.ariaLabel).toBe('Light theme color');
        expect(dark?.ariaLabel).toBe('Dark theme color');
        expect(light?.disabled).toBe(true);
        expect(dark?.disabled).toBe(true);
        expect(setting.settingEl.classList.contains('is-using-theme-colors')).toBe(true);
        expect(light?.title).toContain('Use theme');
        const settingsCss = document.head.querySelector('style[data-commons-flash-settings]')?.textContent ?? '';
        expect(settingsCss).toContain('.commons-line-flash-colors.is-using-theme-colors');
        expect(settingsCss).toMatch(
            /\.commons-line-flash-settings \.setting-item-control \{\s*grid-column: 2;[^}]*justify-content: flex-start;/,
        );
        expect(settingsCss).toMatch(
            /\.commons-line-flash-settings \.setting-item-control select \{[^}]*width: auto;[^}]*min-width: 0;/,
        );
        expect(settingsCss).toMatch(
            /\.commons-line-flash-settings \.setting-item-control input\[type="range"\] \{[^}]*width: min\(12rem, 100%\);/,
        );
        expect(settingsCss).not.toContain('margin-inline-end: auto');
        expect(settingsCss).toContain(
            '.commons-line-flash-settings .setting-item.commons-line-flash-keyboard-focus .setting-item-description',
        );
        expect(settingsCss).not.toContain(
            '.commons-line-flash-settings .setting-item:focus-within .setting-item-description',
        );
        expect(settingsCss).not.toContain(
            '.commons-line-flash-settings .setting-item:has(:focus-visible) .setting-item-description',
        );

        const toggle = setting.controlEl.querySelector<HTMLInputElement>('input[type="checkbox"]');
        if (!toggle) throw new Error('Missing theme toggle');
        toggle.checked = false;
        toggle.dispatchEvent(new Event('change'));
        expect(setUseTheme).toHaveBeenCalledWith(false);
        expect(light?.disabled).toBe(false);
        expect(dark?.disabled).toBe(false);
        expect(setting.settingEl.classList.contains('is-using-theme-colors')).toBe(false);

        flashOff = true;
        const disabledSetting = fakeSetting(document);
        colorItem.render(disabledSetting, {} as never);
        expect(disabledSetting.settingEl.classList.contains('is-disabled')).toBe(true);
        expect(disabledSetting.controlEl.querySelector<HTMLInputElement>('input[type="checkbox"]')?.disabled).toBe(true);

        expect(document.head.querySelectorAll('style[data-commons-flash-settings]')).toHaveLength(1);

        createLineFlashSettingsGroup({
            heading: 'Another flash',
            mode: { key: 'otherMode' },
            duration: { key: 'otherDuration' },
            size: { key: 'otherSize' },
        }, document);
        expect(document.head.querySelectorAll('style[data-commons-flash-settings]')).toHaveLength(1);
    });

    it('shows descriptions after keyboard focus but not after pointer focus for every control row', () => {
        createLineFlashSettingsGroup({
            heading: 'Insertion flash',
            mode: { key: 'flashMode' },
            duration: { key: 'flashDuration' },
            size: { key: 'flashSize' },
        }, document);

        const group = document.body.appendChild(document.createElement('div'));
        group.className = LINE_FLASH_SETTINGS_CLASS;
        const controls = [
            group.appendChild(document.createElement('div')),
            group.appendChild(document.createElement('div')),
            group.appendChild(document.createElement('div')),
            group.appendChild(document.createElement('div')),
        ];
        controls.forEach((row, index) => {
            row.className = 'setting-item';
            const control = row.appendChild(
                index === 0
                    ? document.createElement('select')
                    : document.createElement('input'),
            );
            if (control instanceof HTMLInputElement) {
                control.type = index === 3 ? 'checkbox' : 'range';
            }
            row.appendChild(document.createElement('div')).className = 'setting-item-description';
        });

        const focusables = controls.map((row) =>
            row.querySelector<HTMLElement>('select, input')!
        );
        for (const focusable of focusables) {
            focusable.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            focusable.focus();
            expect(focusable.closest('.setting-item')?.classList.contains('commons-line-flash-keyboard-focus')).toBe(false);
            focusable.blur();

            focusable.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
            focusable.focus();
            expect(focusable.closest('.setting-item')?.classList.contains('commons-line-flash-keyboard-focus')).toBe(true);
            focusable.blur();
            expect(focusable.closest('.setting-item')?.classList.contains('commons-line-flash-keyboard-focus')).toBe(false);
        }

        const settingsCss = document.head.querySelector('style[data-commons-flash-settings]')?.textContent ?? '';
        expect(settingsCss).toContain(
            '.commons-line-flash-settings .setting-item.commons-line-flash-keyboard-focus .setting-item-description',
        );
    });
});
