export interface RowNavigatorOptions {
    /** Element that contains every row and button (usually `modal.contentEl`). */
    root: HTMLElement;
    /** Matches the rows. Each row must be focusable (`tabindex="0"`). */
    rowSelector: string;
    /** Matches every Tab stop in document order: the rows plus any buttons. */
    stopSelector: string;
    /** Class toggled on a row while focus is inside it (not on the row itself). */
    openClass?: string;
    /** Moves focus into the row's control. Called for Enter or a click on the row. */
    openRow: (row: HTMLElement) => void;
    /** Enter pressed while no row or button has focus. */
    onAccept?: () => void;
    /**
     * While true, Enter and Escape are left to the open suggestion list.
     * Defaults to `isSuggestionListOpen(root.ownerDocument)`.
     */
    isSuggestionOpen?: () => boolean;
    /** Defaults to true for modals; settings should retain native Tab traversal. */
    trapFocus?: boolean;
    /** Handle Escape locally in non-modal settings; modals use leaveOpenRow in their Scope. */
    escapeToRow?: boolean;
    /** Enable Alt+arrows and Ctrl+N/P for settings without a modal Scope. */
    rowShortcuts?: boolean;
}

/**
 * True when an Obsidian input suggestion list is showing. An empty or stale
 * `.suggestion-container` does not count, so it cannot swallow Escape.
 */
export function isSuggestionListOpen(doc: Document): boolean {
    return !!doc.querySelector('.suggestion-container .suggestion-item');
}

const INTERACTIVE = 'button, input, select, textarea, a, label, [contenteditable="true"]';

function isElement(target: EventTarget | null): target is Element {
    return target !== null && 'nodeType' in target && target.nodeType === 1;
}

/**
 * Obsidian-properties-style keyboard model for a modal made of rows.
 *
 * A row is "highlighted" when it has focus and "open" when focus is inside
 * it. Tab and Shift+Tab loop through highlighted rows and buttons; Enter
 * opens a highlighted row; Escape leaves an open row (via `leaveOpenRow`, wired
 * to the modal scope; otherwise the modal cancels); Enter in an empty open
 * control confirms it.
 * Pure DOM: the host supplies styling through `openClass` and the focus ring.
 */
export class RowNavigator {
    private attached = false;

    constructor(private readonly options: RowNavigatorOptions) {
        this.options = {
            ...options,
            isSuggestionOpen:
                options.isSuggestionOpen ?? (() => isSuggestionListOpen(options.root.ownerDocument)),
        };
    }

    attach(): void {
        if (this.attached) return;
        this.attached = true;
        this.options.root.addEventListener('keydown', this.handleKeydown, true);
        this.options.root.addEventListener('focusin', this.handleFocusIn);
        this.options.root.addEventListener('focusout', this.handleFocusOut);
        this.options.root.addEventListener('click', this.handleClick);
    }

    detach(): void {
        if (!this.attached) return;
        this.attached = false;
        this.options.root.removeEventListener('keydown', this.handleKeydown, true);
        this.options.root.removeEventListener('focusin', this.handleFocusIn);
        this.options.root.removeEventListener('focusout', this.handleFocusOut);
        this.options.root.removeEventListener('click', this.handleClick);
    }

    /** Highlights a stop (focuses the row or button itself). */
    focusStop(stop: HTMLElement): void {
        stop.focus();
    }

    /** Opens `row`, delegating to the host's `openRow`. */
    openRowEl(row: HTMLElement): void {
        this.options.openRow(row);
    }

    /** Leaves an open row and highlights it again. */
    closeRow(row: HTMLElement): void {
        row.focus();
    }

    /**
     * Escape handling for the modal's `Scope`. Returns true (and highlights
     * the row again) when `target` is inside an open row; otherwise the
     * caller should close the modal. Obsidian dispatches Escape in the
     * window's capture phase and the stock `Modal` scope closes first, so
     * this cannot be a plain listener inside the modal.
     */
    leaveOpenRow(target: EventTarget | null): boolean {
        if (this.options.isSuggestionOpen?.()) return false;
        const row = this.rowOf(target);
        if (!row || row === target || !this.options.root.contains(row)) return false;
        this.closeRow(row);
        return true;
    }

    /** First visible, enabled stop, optionally filtered by `predicate`. */
    firstStop(predicate?: (stop: HTMLElement) => boolean): HTMLElement | undefined {
        return this.getStops().find((stop) => !predicate || predicate(stop));
    }

    getStops(): HTMLElement[] {
        return Array.from(this.options.root.querySelectorAll<HTMLElement>(this.options.stopSelector)).filter(
            (stop) => !stop.closest('[hidden]') && !(stop as HTMLButtonElement).disabled,
        );
    }

    /**
     * Moves focus from `from` to the next (1) or previous (-1) stop, wrapping,
     * exactly as ArrowDown/ArrowUp do on a highlighted row. Returns false when
     * `from` is not a row, so the caller can handle other controls itself.
     */
    stepFrom(from: EventTarget | null, delta: 1 | -1): boolean {
        const row = this.rowOf(from);
        if (!row || row !== from) return false;
        this.move(row, delta);
        return true;
    }

    private rowOf(target: EventTarget | null): HTMLElement | null {
        if (!isElement(target)) return null;
        const row = target.closest<HTMLElement>(this.options.rowSelector);
        return row && this.options.root.contains(row) ? row : null;
    }

    private stopOf(target: EventTarget | null): HTMLElement | null {
        if (!isElement(target)) return null;
        const row = this.rowOf(target);
        if (row && this.options.root.contains(row)) return row;
        const stop = target.closest<HTMLElement>(this.options.stopSelector);
        return stop && this.options.root.contains(stop) ? stop : null;
    }

    private move(from: HTMLElement | null, delta: 1 | -1): void {
        const stops = this.getStops();
        if (!stops.length) return;
        const index = from ? stops.indexOf(from) : -1;
        const next =
            index === -1
                ? delta === 1
                    ? stops[0]
                    : stops[stops.length - 1]
                : stops[(index + delta + stops.length) % stops.length];
        next.focus();
    }

    private readonly handleKeydown = (event: KeyboardEvent): void => {
        const target = event.target;
        if (!isElement(target)) return;
        const row = this.rowOf(target);
        if (!row && this.options.trapFocus === false) return;
        const inOpenRow = row !== null && row !== target;
        const consume = (): void => {
            event.preventDefault();
            event.stopPropagation();
        };

        if (event.key === 'Tab') {
            if (this.options.trapFocus === false) return;
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            consume();
            this.move(this.stopOf(target), event.shiftKey ? -1 : 1);
            return;
        }

        if (this.options.isSuggestionOpen?.()) return;
        if (this.options.escapeToRow && event.key === 'Escape' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
            if (this.leaveOpenRow(target)) consume();
            return;
        }
        if (this.options.rowShortcuts && row && !event.shiftKey && !event.metaKey) {
            const altArrow = event.altKey && !event.ctrlKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp');
            const ctrlMotion = event.ctrlKey && !event.altKey && row === target && (event.key === 'n' || event.key === 'p');
            if (altArrow || ctrlMotion) {
                consume();
                this.move(row, event.key === 'ArrowDown' || event.key === 'n' ? 1 : -1);
                return;
            }
        }
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;

        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && row === target) {
            consume();
            this.move(row, event.key === 'ArrowDown' ? 1 : -1);
            return;
        }

        if (event.key !== 'Enter') return;
        if (row === target) {
            consume();
            this.options.openRow(row);
            return;
        }
        if (target.matches('button, a')) return;
        if (inOpenRow && row) {
            const input = target.closest<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
            const hasText =
                input === target && input !== null &&
                input.type !== 'radio' && input.type !== 'checkbox' &&
                input.value.trim() !== '';
            if (hasText) return;
            consume();
            this.closeRow(row);
            return;
        }
        if (this.stopOf(target)) return;
        consume();
        this.options.onAccept?.();
    };

    private readonly handleFocusIn = (event: FocusEvent): void => {
        const { openClass } = this.options;
        if (!openClass) return;
        const target = event.target;
        for (const row of Array.from(this.options.root.querySelectorAll<HTMLElement>(this.options.rowSelector))) {
            row.classList.toggle(openClass, isElement(target) && row !== target && row.contains(target));
        }
    };

    private readonly handleFocusOut = (event: FocusEvent): void => {
        const { root, openClass } = this.options;
        if (!openClass || (isElement(event.relatedTarget) && root.contains(event.relatedTarget))) return;
        for (const row of Array.from(root.querySelectorAll<HTMLElement>(this.options.rowSelector))) {
            row.classList.remove(openClass);
        }
    };

    private readonly handleClick = (event: MouseEvent): void => {
        const target = event.target;
        if (!isElement(target)) return;
        const row = this.rowOf(target);
        if (!row || target.closest(INTERACTIVE)) return;
        this.options.openRow(row);
    };
}
