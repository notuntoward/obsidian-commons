import { Platform } from 'obsidian';

/** A scroll action applied to a pinned preview surface. */
export type ScrollAction = 'line-up' | 'line-down' | 'page-up' | 'page-down' | 'top' | 'bottom';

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

interface Chord {
    action: KeyAction;
    modifiers: readonly Modifier[];
    /** Accepted `key` values and `code` values, compared case-insensitively. */
    names: readonly string[];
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

const ALL_CHORDS: readonly Chord[] = [...SCROLL_CHORDS, ...DISMISS_CHORDS];

function heldModifiers(event: KeyLike): Set<Modifier> {
    const held = new Set<Modifier>();
    if (event.ctrlKey) held.add('Ctrl');
    if (event.altKey) held.add('Alt');
    if (event.shiftKey) held.add('Shift');
    if (event.metaKey) held.add('Meta');
    return held;
}

function sameModifiers(chord: Chord, held: Set<Modifier>): boolean {
    return held.size === chord.modifiers.length && chord.modifiers.every((m) => held.has(m));
}

function chordMatches(chord: Chord, event: KeyLike): boolean {
    if (!sameModifiers(chord, heldModifiers(event))) return false;
    const names = chord.names.map((name) => name.toLowerCase());
    return names.includes(event.key.toLowerCase()) || names.includes(event.code.toLowerCase());
}

/** The preview action a key event requests, or null when the key is not one of ours. */
export function scrollActionFor(event: KeyLike): KeyAction | null {
    const chord = ALL_CHORDS.find((candidate) => chordMatches(candidate, event));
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

function normalizeBindingModifier(name: string): Modifier | null {
    const lower = name.trim().toLowerCase();
    if (lower === 'mod') return Platform.isMacOS ? 'Meta' : 'Ctrl';
    if (lower === 'ctrl' || lower === 'control') return 'Ctrl';
    if (lower === 'alt' || lower === 'option') return 'Alt';
    if (lower === 'shift') return 'Shift';
    if (lower === 'meta' || lower === 'cmd' || lower === 'command') return 'Meta';
    return null;
}
