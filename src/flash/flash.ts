import { setIcon, type ColorComponent, type Setting, type SettingDefinitionGroup, type SettingGroupItem } from 'obsidian';
import { contrastingBlackOrWhite } from '../color/contrast';
import { ownerWindow, setTimeoutIn } from '../windows';

/** Where the line flash is brightest: at the left edge, the right edge, or the given x position. */
export type LineFlashMode = 'left' | 'right' | 'centered';

/** The parts of a CodeMirror `EditorView` a line flash needs; typed structurally so commons needs no CodeMirror dependency. */
export interface LineFlashEditor {
    dom: HTMLElement;
    contentDOM: HTMLElement;
    scrollDOM: HTMLElement | null;
    defaultLineHeight: number;
}

/** Viewport coordinates of the position to flash, as returned by `EditorView.coordsAtPos`. */
export interface LineFlashCoords {
    top: number;
    bottom: number;
    left: number;
}

export interface LineFlashOptions {
    mode: LineFlashMode;
    /** Any CSS color, including `var(--interactive-accent)`. */
    color: string;
    /** Peak opacity, 0 to 1. */
    opacity: number;
    /** Width of the bright part, in characters. */
    sizeChars: number;
    durationMs: number;
}

/** Shared setting vocabulary so every plugin offers the same flash controls. */
export const LINE_FLASH_MODE_LABELS: Record<LineFlashMode, string> = {
    centered: 'Centered around cursor',
    left: 'Left to right',
    right: 'Right to left',
};
export const LINE_FLASH_DURATION = { min: 200, max: 1500, step: 50, default: 1000 } as const;
export const LINE_FLASH_SIZE = { min: 4, max: 30, step: 1, default: 15 } as const;

/** Shared visual defaults so flash-capable plugins look consistent out of the box. */
export const LINE_FLASH_DEFAULT_PROFILE = {
    mode: 'centered',
    durationMs: LINE_FLASH_DURATION.default,
    sizeChars: LINE_FLASH_SIZE.default,
    opacity: 0.8,
} as const satisfies Omit<LineFlashOptions, 'color'>;

export function formatFlashDuration(ms: number): string {
    return `${(ms / 1000).toFixed(2)}s`;
}

export function formatFlashSize(chars: number): string {
    return `${chars}ch`;
}

/**
 * The flash element's class. It is shared on purpose: flashes from different
 * plugins in the same scroller replace each other instead of stacking.
 */
export const LINE_FLASH_CLASS = 'commons-flash-line';
const FADE_ANIMATION = 'commons-flash-line-fade';
export const LINE_FLASH_SETTINGS_CLASS = 'commons-line-flash-settings';
const LINE_FLASH_COLOR_ROW_CLASS = 'commons-line-flash-colors';
const LINE_FLASH_KEYBOARD_FOCUS_CLASS = 'commons-line-flash-keyboard-focus';
const FLASH_SETTINGS_STYLE_ATTRIBUTE = 'data-commons-flash-settings';
const FLASH_SETTINGS_STYLE_VERSION = 7;
const FLASH_CONTRAST_OBSERVER_ATTRIBUTE = 'data-commons-flash-contrast-observer-v6';
const FLASH_SETTINGS_INTERACTION_ATTRIBUTE = 'data-commons-flash-settings-interactions';

type SettingDisabled = boolean | (() => boolean);

export interface LineFlashSettingControl {
    key: string;
    name?: string;
    desc?: string;
    aliases?: string[];
    disabled?: SettingDisabled;
}

export interface LineFlashColorValue<T> {
    get: () => T;
    set: (value: T) => void | Promise<void>;
}

export interface LineFlashColorSettings {
    name?: string;
    aliases?: string[];
    desc?: string;
    disabled?: () => boolean;
    /** The current theme flash color and its opacity at the start of the animation. */
    themeFlash: () => Pick<LineFlashOptions, 'color' | 'opacity'>;
    useTheme: LineFlashColorValue<boolean>;
    light: LineFlashColorValue<string>;
    dark: LineFlashColorValue<string>;
}

export interface LineFlashSettingsOptions {
    heading: string;
    mode: LineFlashSettingControl & {
        options?: Record<string, string>;
    };
    duration: LineFlashSettingControl;
    size: LineFlashSettingControl;
    colors?: LineFlashColorSettings;
}

function closestFlashSettingItem(target: EventTarget | null): HTMLElement | null {
    const element = target as { closest?: (selector: string) => Element | null } | null;
    if (typeof element?.closest !== 'function') return null;
    return element.closest(`.${LINE_FLASH_SETTINGS_CLASS} .setting-item`) as HTMLElement | null;
}

function installLineFlashSettingsInteractions(doc: Document): void {
    const root = doc.documentElement;
    if (root.hasAttribute(FLASH_SETTINGS_INTERACTION_ATTRIBUTE)) return;
    root.setAttribute(FLASH_SETTINGS_INTERACTION_ATTRIBUTE, '');

    // Native controls can retain :focus-visible after mouse input; track input modality explicitly.
    let keyboardInput = false;
    const clearKeyboardFocus = (): void => {
        doc.querySelectorAll(`.${LINE_FLASH_KEYBOARD_FOCUS_CLASS}`).forEach((row) => {
            row.classList.remove(LINE_FLASH_KEYBOARD_FOCUS_CLASS);
        });
    };

    doc.addEventListener('pointerdown', () => {
        keyboardInput = false;
        clearKeyboardFocus();
    }, true);
    doc.addEventListener('keydown', (event) => {
        if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
        keyboardInput = true;
        closestFlashSettingItem(event.target)?.classList.add(LINE_FLASH_KEYBOARD_FOCUS_CLASS);
    }, true);
    doc.addEventListener('focusin', (event) => {
        const row = closestFlashSettingItem(event.target);
        if (row) row.classList.toggle(LINE_FLASH_KEYBOARD_FOCUS_CLASS, keyboardInput);
    }, true);
    doc.addEventListener('focusout', (event) => {
        const row = closestFlashSettingItem(event.target);
        if (row && closestFlashSettingItem(event.relatedTarget) !== row) {
            row.classList.remove(LINE_FLASH_KEYBOARD_FOCUS_CLASS);
        }
    }, true);
}

function refreshFlashPreviewContrast(doc: Document): void {
    const win = doc.defaultView;
    if (!win) return;
    const previews = doc.querySelectorAll<HTMLElement>('.commons-line-flash-color-preview:not([hidden])');
    if (!previews.length) return;
    const context = doc.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (!context) {
        console.error('commons/flash: cannot calculate preview contrast without a canvas context');
        return;
    }
    previews.forEach((preview) => {
        const background = win.getComputedStyle(preview).backgroundColor;
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = background;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b, alpha] = context.getImageData(0, 0, 1, 1).data;
        if (alpha !== 255) {
            console.error('commons/flash: preview background is not opaque', background);
            return;
        }
        preview.style.setProperty('--commons-line-flash-lock-color-v6', contrastingBlackOrWhite({ r, g, b }, 0.5));
    });
}

function scheduleFlashPreviewContrast(doc: Document): void {
    doc.defaultView?.requestAnimationFrame(() => refreshFlashPreviewContrast(doc));
}

function observeFlashPreviewContrast(doc: Document): void {
    const root = doc.documentElement;
    const win = doc.defaultView;
    if (!win || root.hasAttribute(FLASH_CONTRAST_OBSERVER_ATTRIBUTE)) return;
    root.setAttribute(FLASH_CONTRAST_OBSERVER_ATTRIBUTE, '');
    const observer = new win.MutationObserver(() => scheduleFlashPreviewContrast(doc));
    observer.observe(root, { attributes: true, attributeFilter: ['class', 'style'] });
    observer.observe(doc.body, { attributes: true, attributeFilter: ['class', 'style'] });
    observer.observe(doc.head, { childList: true, subtree: true, attributes: true, characterData: true });
}

/**
 * Install the compact settings layout in the tab's own document. Consumers can
 * safely call this repeatedly; each document receives one style element.
 */
export function installLineFlashSettingsStyles(doc: Document): void {
    installLineFlashSettingsInteractions(doc);
    observeFlashPreviewContrast(doc);
    const installed = Array.from(doc.querySelectorAll<HTMLStyleElement>(
        `style[${FLASH_SETTINGS_STYLE_ATTRIBUTE}]`,
    ));
    const latest = installed.reduce<HTMLStyleElement | undefined>((candidate, style) => {
        const version = Number(style.getAttribute(FLASH_SETTINGS_STYLE_ATTRIBUTE));
        const candidateVersion = candidate
            ? Number(candidate.getAttribute(FLASH_SETTINGS_STYLE_ATTRIBUTE))
            : -1;
        return Number.isFinite(version) && version >= candidateVersion ? style : candidate;
    }, undefined);
    const latestVersion = latest
        ? Number(latest.getAttribute(FLASH_SETTINGS_STYLE_ATTRIBUTE))
        : -1;
    if (latestVersion >= FLASH_SETTINGS_STYLE_VERSION) {
        installed.forEach((style) => {
            if (style !== latest) style.remove();
        });
        return;
    }
    installed.forEach((style) => style.remove());

    const style = doc.createElement('style');
    style.setAttribute(FLASH_SETTINGS_STYLE_ATTRIBUTE, String(FLASH_SETTINGS_STYLE_VERSION));
    style.textContent = `
        .${LINE_FLASH_SETTINGS_CLASS} {
            container-type: inline-size;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item {
            position: relative;
            display: grid;
            grid-template-columns: minmax(10rem, 1fr) minmax(17rem, 26rem);
            align-items: center;
            gap: 6px 16px;
            min-height: 42px;
            padding-block: 8px;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item-info {
            display: contents;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item-name {
            grid-column: 1;
            grid-row: 1;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item-control {
            grid-column: 2;
            grid-row: 1;
            min-width: 0;
            max-width: 100%;
            padding: 0;
            justify-content: flex-start;
            gap: var(--size-4-2);
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item:not(.mod-toggle) .setting-item-control select {
            width: auto;
            min-width: 0;
            max-width: 100%;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item-control input[type="range"] {
            width: min(12rem, 100%);
            min-width: 8rem;
            margin-inline-start: 0;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item-description {
            position: absolute;
            z-index: 20;
            top: calc(100% - 2px);
            inset-inline-end: 0;
            width: min(34rem, 100%);
            margin: 0;
            padding: var(--size-4-2) var(--size-4-3);
            color: var(--text-normal);
            background: var(--background-secondary);
            border: 1px solid var(--background-modifier-border);
            border-radius: var(--radius-s);
            box-shadow: var(--shadow-s);
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
            transform: translateY(-2px);
            transition: opacity 100ms ease, transform 100ms ease, visibility 100ms ease;
        }
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item:hover .setting-item-description,
        .${LINE_FLASH_SETTINGS_CLASS} .setting-item.${LINE_FLASH_KEYBOARD_FOCUS_CLASS} .setting-item-description {
            opacity: 1;
            visibility: visible;
            transform: translateY(0);
        }
        .${LINE_FLASH_SETTINGS_CLASS} .${LINE_FLASH_COLOR_ROW_CLASS} .setting-item-control {
            flex-wrap: wrap;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-theme-label,
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-color-label {
            color: var(--text-normal);
            white-space: nowrap;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-color-label {
            margin-inline-start: var(--size-4-3);
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} input[type="color"],
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-color-preview {
            width: 32px;
            height: 32px;
            flex: 0 0 32px;
            box-sizing: border-box;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} input[type="color"] {
            appearance: none;
            padding: 3px;
            border: 2px solid var(--text-muted);
            border-radius: 50%;
            background: var(--background-primary);
            cursor: pointer;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} input[type="color"]::-webkit-color-swatch-wrapper {
            padding: 0;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} input[type="color"]::-webkit-color-swatch {
            border: 0;
            border-radius: 50%;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-color-preview {
            display: grid;
            place-items: center;
            border-radius: 50%;
            background: color-mix(in srgb, var(--commons-line-flash-auto-color, var(--interactive-accent)) var(--commons-line-flash-auto-opacity, 100%), var(--background-primary));
            color: var(--commons-line-flash-lock-color-v6, var(--text-normal));
            pointer-events: none;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-color-preview svg {
            width: 18px;
            height: 18px;
            stroke-width: 2.5;
        }
        .${LINE_FLASH_COLOR_ROW_CLASS} .commons-line-flash-color-preview[hidden],
        .${LINE_FLASH_COLOR_ROW_CLASS}.is-using-theme-colors input[type="color"] {
            display: none;
        }
        @container (max-width: 560px) {
            .${LINE_FLASH_SETTINGS_CLASS} .setting-item {
                grid-template-columns: minmax(0, 1fr);
            }
            .${LINE_FLASH_SETTINGS_CLASS} .setting-item-control {
                grid-column: 1;
                grid-row: 2;
                justify-content: flex-start;
            }
        }
    `;
    doc.head.appendChild(style);
}

function renderLineFlashColors(setting: Setting, colors: LineFlashColorSettings): void {
    let useTheme = colors.useTheme.get();
    let lightPicker: ColorComponent | undefined;
    let darkPicker: ColorComponent | undefined;
    const rowDisabled = (): boolean => colors.disabled?.() ?? false;
    const sync = (): void => {
        const disabled = rowDisabled();
        setting.setDisabled(disabled);
        setting.settingEl.classList.toggle('is-using-theme-colors', useTheme);
        lightPicker?.setDisabled(disabled || useTheme);
        darkPicker?.setDisabled(disabled || useTheme);
        const appearance = useTheme ? colors.themeFlash() : null;
        setting.controlEl.querySelectorAll<HTMLElement>('.commons-line-flash-color-preview').forEach((preview) => {
            preview.hidden = !useTheme;
            if (appearance) {
                preview.style.setProperty('--commons-line-flash-auto-color', appearance.color);
                preview.style.setProperty('--commons-line-flash-auto-opacity', `${flashOpacityPercent(appearance.opacity)}%`);
            }
        });
        if (appearance) scheduleFlashPreviewContrast(setting.controlEl.ownerDocument);
    };

    setting.setClass(LINE_FLASH_COLOR_ROW_CLASS);
    setting.addToggle((toggle) => {
        toggle.toggleEl.setAttribute('aria-label', 'Automatic theme colors');
        toggle
            .setValue(useTheme)
            .setDisabled(rowDisabled())
            .onChange((value) => {
                useTheme = value;
                sync();
                return colors.useTheme.set(value);
            });
    });

    const doc = setting.controlEl.ownerDocument;
    const themeLabel = doc.createElement('span');
    themeLabel.className = 'commons-line-flash-theme-label';
    themeLabel.textContent = 'Auto';
    setting.controlEl.appendChild(themeLabel);

    const addPreview = (theme: string): void => {
        const preview = doc.createElement('span');
        preview.className = 'commons-line-flash-color-preview';
        preview.setAttribute('role', 'img');
        preview.setAttribute('aria-label', theme + ' theme: current theme flash color at peak opacity');
        setIcon(preview, 'lock');
        setting.controlEl.appendChild(preview);
    };

    const lightLabel = doc.createElement('span');
    lightLabel.className = 'commons-line-flash-color-label';
    lightLabel.textContent = 'Light';
    lightLabel.setAttribute('aria-hidden', 'true');
    setting.controlEl.appendChild(lightLabel);
    setting.addColorPicker((picker) => {
        lightPicker = picker
            .setValue(colors.light.get())
            .onChange(colors.light.set);
    });
    addPreview('Light');

    const darkLabel = doc.createElement('span');
    darkLabel.className = 'commons-line-flash-color-label';
    darkLabel.textContent = 'Dark';
    darkLabel.setAttribute('aria-hidden', 'true');
    setting.controlEl.appendChild(darkLabel);
    setting.addColorPicker((picker) => {
        darkPicker = picker
            .setValue(colors.dark.get())
            .onChange(colors.dark.set);
    });
    addPreview('Dark');

    const inputs = setting.controlEl.querySelectorAll('input[type="color"]');
    inputs[0]?.setAttribute('aria-label', 'Light theme color');
    inputs[1]?.setAttribute('aria-label', 'Dark theme color');
    sync();
}

/** Build the shared compact flash controls while leaving storage and color policy with the consumer. */
export function createLineFlashSettingsGroup(
    options: LineFlashSettingsOptions,
    doc?: Document,
): SettingDefinitionGroup<string> {
    if (doc) installLineFlashSettingsStyles(doc);
    const items: SettingGroupItem<string>[] = [
        {
            name: options.mode.name ?? 'Flash Style',
            aliases: options.mode.aliases ?? ['Flash direction', 'Line highlight'],
            desc: options.mode.desc ?? 'Choose the direction or turn off the line flash.',
            control: {
                type: 'dropdown' as const,
                key: options.mode.key,
                options: options.mode.options ?? { off: 'Off', ...LINE_FLASH_MODE_LABELS },
                disabled: options.mode.disabled,
            },
        },
        {
            name: options.duration.name ?? 'Duration',
            aliases: options.duration.aliases ?? ['Flash duration'],
            desc: options.duration.desc ?? 'How long the line flash remains visible.',
            control: {
                type: 'slider' as const,
                key: options.duration.key,
                min: LINE_FLASH_DURATION.min,
                max: LINE_FLASH_DURATION.max,
                step: LINE_FLASH_DURATION.step,
                displayFormat: formatFlashDuration,
                disabled: options.duration.disabled,
            },
        },
        {
            name: options.size.name ?? 'Width',
            aliases: options.size.aliases ?? ['Flash size', 'Flash width'],
            desc: options.size.desc ?? 'Width of the bright part of the line flash.',
            control: {
                type: 'slider' as const,
                key: options.size.key,
                min: LINE_FLASH_SIZE.min,
                max: LINE_FLASH_SIZE.max,
                step: LINE_FLASH_SIZE.step,
                displayFormat: formatFlashSize,
                disabled: options.size.disabled,
            },
        },
    ];
    if (options.colors) {
        const colors = options.colors;
        items.push({
            name: colors.name ?? 'Colors',
            aliases: colors.aliases ?? ['Flash colors', 'Use theme colors', 'Light theme color', 'Dark theme color'],
            desc: colors.desc ?? 'Use the theme accent, or choose light- and dark-theme flash colors.',
            render: (setting: Setting) => renderLineFlashColors(setting, colors),
        });
    }
    return {
        type: 'group',
        heading: options.heading,
        cls: LINE_FLASH_SETTINGS_CLASS,
        items,
    };
}

function flashOpacityPercent(opacity: number): number {
    return Math.round(Math.max(0, Math.min(1, opacity)) * 1000) / 10;
}

function tint(color: string, opacity: number): string {
    const percent = flashOpacityPercent(opacity);
    return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

/**
 * CSS gradient for a line flash. `percent` is the bright width for left/right,
 * or the cursor's x position for centered; `spreadPercent` is used only by centered.
 */
export function lineFlashBackground(mode: LineFlashMode, color: string, opacity: number, percent: number, spreadPercent = 0): string {
    if (mode === 'centered') {
        const leftEdge = Math.max(0, percent - spreadPercent);
        const rightEdge = Math.min(100, percent + spreadPercent);
        const fade = tint(color, opacity * 0.75);
        return `linear-gradient(to right, transparent 0%, transparent ${leftEdge}%, ${fade} ${(leftEdge + percent) / 2}%, ${tint(color, opacity)} ${percent}%, ${fade} ${(percent + rightEdge) / 2}%, transparent ${rightEdge}%, transparent 100%)`;
    }
    const direction = mode === 'left' ? 'to right' : 'to left';
    return `linear-gradient(${direction}, ${tint(color, opacity)} 0%, ${tint(color, opacity * 0.5)} ${percent * 0.5}%, transparent ${percent}%, transparent 100%)`;
}

function installFlashStyles(doc: Document): void {
    if (doc.querySelector('style[data-commons-flash]')) return;
    const style = doc.createElement('style');
    style.setAttribute('data-commons-flash', '');
    style.textContent = `
        @keyframes ${FADE_ANIMATION} {
            0% { opacity: 1; }
            70% { opacity: 0.6; }
            100% { opacity: 0; }
        }
        .${LINE_FLASH_CLASS} {
            pointer-events: none;
            contain: paint;
            will-change: opacity;
            animation-fill-mode: forwards;
        }
    `;
    doc.head.appendChild(style);
}

/**
 * Briefly highlight the editor line at `coords` with a fading gradient. The
 * overlay lives in the editor's own scroller (so it scrolls with the text) and
 * its own document (so it works in pop-out windows). Returns the overlay, or
 * null when the position is outside the visible scroller.
 */
export function flashEditorLine(editor: LineFlashEditor, coords: LineFlashCoords, options: LineFlashOptions): HTMLElement | null {
    const win = ownerWindow(editor.contentDOM);
    if (!win) return null;
    const scroller = editor.scrollDOM;
    const editorRect = editor.contentDOM.getBoundingClientRect();
    const scrollRect = scroller ? scroller.getBoundingClientRect() : editorRect;
    if (scroller && scrollRect.height > 0 && (coords.bottom < scrollRect.top - 2 || coords.top > scrollRect.bottom + 2)) return null;
    if (editorRect.width <= 0) return null;

    const defaultHeight = editor.defaultLineHeight || 20;
    let lineHeight = coords.bottom - coords.top || defaultHeight;
    if (lineHeight > defaultHeight * 2.5 || lineHeight <= 0) lineHeight = defaultHeight;
    const fontSize = parseFloat(win.getComputedStyle(editor.contentDOM).fontSize) || 16;
    const charWidth = fontSize * 0.6;
    const background = options.mode === 'centered'
        ? lineFlashBackground('centered', options.color, options.opacity,
            ((coords.left - editorRect.left) / editorRect.width) * 100,
            ((options.sizeChars / 2) * charWidth / editorRect.width) * 100)
        : lineFlashBackground(options.mode, options.color, options.opacity,
            Math.min(100, (options.sizeChars * charWidth / editorRect.width) * 100));

    const left = editorRect.left - scrollRect.left + (scroller?.scrollLeft ?? 0);
    const top = coords.top - scrollRect.top + (scroller?.scrollTop ?? 0);
    const parent = scroller ?? editor.dom.ownerDocument.body;
    const doc = parent.ownerDocument;
    installFlashStyles(doc);
    parent.querySelectorAll(`.${LINE_FLASH_CLASS}`).forEach((el) => el.remove());

    const el = doc.createElement('div');
    el.className = LINE_FLASH_CLASS;
    el.style.cssText = `position: ${scroller ? 'absolute' : 'fixed'}; left: ${left}px; top: ${top}px; ` +
        `width: ${editorRect.width}px; height: ${lineHeight}px; background: ${background}; ` +
        `pointer-events: none; z-index: 1; animation: ${FADE_ANIMATION} ${options.durationMs}ms ease-out forwards;`;
    parent.appendChild(el);

    let removed = false;
    const cleanup = (): void => {
        if (removed) return;
        removed = true;
        el.remove();
    };
    el.addEventListener('animationend', cleanup, { once: true });
    setTimeoutIn(win, cleanup, options.durationMs);
    return el;
}
