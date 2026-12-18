import { Platform } from 'obsidian';
import { setTimeoutIn, type CancelTimer } from '../windows';

export type HoldKey = 'Mod' | 'Alt';

export interface ModifierHoldOptions {
    /** `Mod` is Ctrl on Windows/Linux and Cmd on macOS, as in Obsidian hotkeys. */
    key?: HoldKey;
    /** Hold time before reporting, so quick chords such as Ctrl+C never flash. */
    delayMs?: number;
    onChange: (held: boolean) => void;
}

function matchesKey(key: string, hold: HoldKey): boolean {
    if (hold === 'Alt') return key === 'Alt';
    return Platform.isMacOS ? key === 'Meta' : key === 'Control';
}

/**
 * Report while a bare modifier is held in one window. Never prevents default,
 * so the key keeps all native and shortcut behavior; any other key, a wheel
 * gesture, blur or hiding the window ends the hold until the key is released.
 * Returns a cleanup function.
 */
export function trackModifierHold(win: Window, options: ModifierHoldOptions): () => void {
    const hold = options.key ?? 'Mod';
    const delay = options.delayMs ?? 250;
    let pressed = false;
    let held = false;
    let cancelTimer: CancelTimer | null = null;

    const report = (next: boolean): void => {
        if (held === next) return;
        held = next;
        options.onChange(next);
    };
    const end = (): void => {
        cancelTimer?.();
        cancelTimer = null;
        report(false);
    };
    const onKeydown = (event: KeyboardEvent): void => {
        if (matchesKey(event.key, hold)) {
            if (event.repeat || pressed) return;
            const chorded = event.shiftKey || event.altKey !== (hold === 'Alt') ||
                (hold === 'Mod' ? (Platform.isMacOS ? event.ctrlKey : event.metaKey) : event.ctrlKey || event.metaKey);
            pressed = true;
            if (chorded) return;
            cancelTimer = setTimeoutIn(win, () => {
                cancelTimer = null;
                report(true);
            }, delay);
            return;
        }
        end();
    };
    const onKeyup = (event: KeyboardEvent): void => {
        if (!matchesKey(event.key, hold)) return;
        pressed = false;
        end();
    };
    const onInterrupt = (): void => {
        end();
    };
    const onBlur = (): void => {
        pressed = false;
        end();
    };
    const onVisibility = (): void => {
        if (win.document.visibilityState === 'hidden') onBlur();
    };
    win.addEventListener('keydown', onKeydown, true);
    win.addEventListener('keyup', onKeyup, true);
    win.addEventListener('wheel', onInterrupt, { capture: true, passive: true });
    win.addEventListener('pointerdown', onInterrupt, true);
    win.addEventListener('blur', onBlur);
    win.document.addEventListener('visibilitychange', onVisibility);
    return () => {
        win.removeEventListener('keydown', onKeydown, true);
        win.removeEventListener('keyup', onKeyup, true);
        win.removeEventListener('wheel', onInterrupt, true);
        win.removeEventListener('pointerdown', onInterrupt, true);
        win.removeEventListener('blur', onBlur);
        win.document.removeEventListener('visibilitychange', onVisibility);
        cancelTimer?.();
        cancelTimer = null;
        if (held) {
            held = false;
            options.onChange(false);
        }
    };
}
