import { Platform } from 'obsidian';
import { isModEnterBinding, type HotkeyBinding } from '../keyboard';

/**
 * True for the open-in-new-tab Mod+Enter binding. A pending or open peek hides
 * it, because Obsidian dispatches hotkeys before the peek's listener sees the chord.
 */
export function isPeekPinBinding(binding: HotkeyBinding): boolean {
    return binding.id === 'editor:open-link-in-new-leaf' && isModEnterBinding(binding);
}

/** A scroll action applied to a pinned preview surface. */
export type ScrollAction = 'line-up' | 'line-down' | 'page-up' | 'page-down' | 'top' | 'bottom';

/** Zoom steps for a pinned preview. `reset` returns to the readable auto scale. */
export type ZoomAction = 'in' | 'out' | 'reset';

/** Horizontal pan steps for a pinned preview. */
export type PanAction = 'left' | 'right';

/** Any action a pinned preview reacts to. */
export type KeyAction = ScrollAction | 'dismiss';

/** The keyboard fields the chord matcher reads; a KeyboardEvent satisfies it. */
export interface KeyLike {
    key: string;
    code: string;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    metaKey: boolean;
}

type Modifier = 'Ctrl' | 'Alt' | 'Shift' | 'Meta';
type ChordModifier = Modifier | 'Mod';

interface Chord {
    action: KeyAction;
    modifiers: readonly ChordModifier[];
    /** Accepted `key` values and `code` values, compared case-insensitively. */
    names: readonly string[];
}

interface ZoomChord extends Omit<Chord, 'action'> {
    action: ZoomAction;
}

interface PanChord extends Omit<Chord, 'action'> {
    action: PanAction;
}

/**
 * Native and Emacs-style chords. Modifiers must match exactly, so Ctrl+Shift+N
 * or Alt+N never scroll. Letter chords accept either the layout key or the
 * physical code, which keeps Alt+V working where Option produces a glyph.
 */
export const SCROLL_CHORDS: readonly Chord[] = [
    { action: 'line-up', modifiers: [], names: ['ArrowUp', 'Up'] },
    { action: 'line-down', modifiers: [], names: ['ArrowDown', 'Down'] },
    { action: 'page-up', modifiers: [], names: ['PageUp', 'PgUp'] },
    { action: 'page-down', modifiers: [], names: ['PageDown', 'PgDn'] },
    { action: 'top', modifiers: [], names: ['Home'] },
    { action: 'bottom', modifiers: [], names: ['End'] },
    { action: 'line-down', modifiers: ['Ctrl'], names: ['n', 'KeyN'] },
    { action: 'line-up', modifiers: ['Ctrl'], names: ['p', 'KeyP'] },
    { action: 'page-down', modifiers: ['Ctrl'], names: ['v', 'KeyV'] },
    { action: 'page-up', modifiers: ['Alt'], names: ['v', 'KeyV'] },
    { action: 'top', modifiers: ['Alt', 'Shift'], names: [',', '<', 'Comma'] },
    { action: 'bottom', modifiers: ['Alt', 'Shift'], names: ['.', '>', 'Period'] },
];

/** Dismissal chords: Escape and Ctrl+G, as in Emacs. */
export const DISMISS_CHORDS: readonly Chord[] = [
    { action: 'dismiss', modifiers: [], names: ['Escape', 'Esc'] },
    { action: 'dismiss', modifiers: ['Ctrl'], names: ['g', 'KeyG'] },
];

/** Zoom chords accept both bare keys and Mod (Ctrl, or Cmd on macOS). */
export const ZOOM_CHORDS: readonly ZoomChord[] = [
    { action: 'in', modifiers: [], names: ['+', '=', 'Add', 'NumpadAdd'] },
    { action: 'in', modifiers: ['Mod'], names: ['+', '=', 'Add', 'NumpadAdd'] },
    { action: 'out', modifiers: [], names: ['-', 'Subtract', 'NumpadSubtract'] },
    { action: 'out', modifiers: ['Mod'], names: ['-', 'Subtract', 'NumpadSubtract'] },
    { action: 'reset', modifiers: [], names: ['0', 'Digit0', 'Numpad0'] },
    { action: 'reset', modifiers: ['Mod'], names: ['0', 'Digit0', 'Numpad0'] },
];

/** Horizontal pan chords, including the Emacs Ctrl+B / Ctrl+F pair. */
export const PAN_CHORDS: readonly PanChord[] = [
    { action: 'left', modifiers: [], names: ['ArrowLeft', 'Left'] },
    { action: 'right', modifiers: [], names: ['ArrowRight', 'Right'] },
    { action: 'left', modifiers: ['Ctrl'], names: ['b', 'KeyB'] },
    { action: 'right', modifiers: ['Ctrl'], names: ['f', 'KeyF'] },
];

const ALL_CHORDS: readonly Chord[] = [...SCROLL_CHORDS, ...DISMISS_CHORDS];

function heldModifiers(event: KeyLike): Set<Modifier> {
    const held = new Set<Modifier>();
    if (event.ctrlKey) held.add('Ctrl');
    if (event.altKey) held.add('Alt');
    if (event.shiftKey) held.add('Shift');
    if (event.metaKey) held.add('Meta');
    return held;
}

function sameModifiers(chord: { modifiers: readonly ChordModifier[] }, held: Set<Modifier>): boolean {
    return held.size === chord.modifiers.length && chord.modifiers.every((m) => m !== 'Mod' && held.has(m));
}

function expandedModifiers(modifiers: readonly ChordModifier[]): Modifier[] {
    return modifiers.flatMap((m) => (m === 'Mod' ? [Platform.isMacOS ? 'Meta' : 'Ctrl'] : [m]));
}

function chordNamesMatch(chord: { names: readonly string[] }, event: KeyLike): boolean {
    const names = chord.names.map((name) => name.toLowerCase());
    return names.includes(event.key.toLowerCase()) || names.includes(event.code.toLowerCase());
}

function chordMatches(chord: Chord, event: KeyLike): boolean {
    if (!sameModifiers(chord, heldModifiers(event))) return false;
    return chordNamesMatch(chord, event);
}

function modChordMatches(chord: { modifiers: readonly ChordModifier[]; names: readonly string[] }, event: KeyLike): boolean {
    const held = heldModifiers(event);
    if (!sameModifiers({ modifiers: expandedModifiers(chord.modifiers) }, held)) return false;
    return chordNamesMatch(chord, event);
}

/** The preview action a key event requests, or null when the key is not one of ours. */
export function scrollActionFor(event: KeyLike): KeyAction | null {
    const chord = ALL_CHORDS.find((candidate) => chordMatches(candidate, event));
    return chord?.action ?? null;
}

/** The zoom action a key event requests, ignoring Shift so `+` and numpad chords work. */
export function zoomActionFor(event: KeyLike): ZoomAction | null {
    const chord = ZOOM_CHORDS.find((candidate) => {
        const held = heldModifiers(event);
        if (candidate.action === 'in') held.delete('Shift');
        return sameModifiers({ modifiers: expandedModifiers(candidate.modifiers) }, held) && chordNamesMatch(candidate, event);
    });
    return chord?.action ?? null;
}

/** The horizontal pan action a key event requests, or null. */
export function panActionFor(event: KeyLike): PanAction | null {
    const chord = PAN_CHORDS.find((candidate) => modChordMatches(candidate, event));
    return chord?.action ?? null;
}

/** Whether a stored Obsidian binding is exactly one of the preview scroll or dismiss chords. */
export function bindingUsesScrollChord(binding: { modifiers: string[]; key: string }): boolean {
    const mods = new Set(binding.modifiers.map(normalizeBindingModifier).filter((m): m is Modifier => m !== null));
    const key = binding.key.toLowerCase();
    return SCROLL_CHORDS.concat(DISMISS_CHORDS).some(
        (chord) => sameModifiers(chord, mods) && chord.names.some((name) => name.toLowerCase() === key),
    );
}

/** Whether a stored Obsidian binding belongs to any pinned-preview chord. */
export function bindingUsesPeekChord(binding: { modifiers: string[]; key: string }): boolean {
    if (bindingUsesScrollChord(binding)) return true;
    const mods = new Set(binding.modifiers.map(normalizeBindingModifier).filter((m): m is Modifier => m !== null));
    const key = binding.key.toLowerCase();
    return [...ZOOM_CHORDS, ...PAN_CHORDS].some(
        (chord) => sameModifiers({ modifiers: expandedModifiers(chord.modifiers) }, mods) &&
            chord.names.some((name) => name.toLowerCase() === key),
    );
}

function normalizeBindingModifier(name: string): Modifier | null {
    const lower = name.trim().toLowerCase();
    if (lower === 'mod') return Platform.isMacOS ? 'Meta' : 'Ctrl';
    if (lower === 'ctrl' || lower === 'control') return 'Ctrl';
    if (lower === 'alt' || lower === 'option') return 'Alt';
    if (lower === 'shift') return 'Shift';
    if (lower === 'meta' || lower === 'cmd' || lower === 'command') return 'Meta';
    return null;
}
