// Standard peek header row: a title on the left and the pin hint pinned to
// the right edge. Shared by consumers so the keyboard hint lands in the same
// place (upper right) in every preview; createHoverPopoverSession inserts the
// hint via the returned `hintHost`.

import { installPeekPinStyles } from './pin-styles';
import type { PeekHintHost } from './session';

/** The session's `hintHost` option: resolves to the header at pin time. */
export type PeekHintHostFactory = (popover: HTMLElement) => PeekHintHost | null;

export interface PeekHeaderOptions {
    /** Text for the built-in title span. May be updated later via `title.textContent`. */
    title?: string;
    /** Extra class appended to the header row for consumer styling. */
    className?: string;
    /** Accessible label for the header row. Defaults to the title text. */
    label?: string;
}

export interface PeekHeader {
    /** Header row. Prepend it to the popover root. */
    header: HTMLElement;
    /** The built-in title span, for consumers that want to restyle or fill it later. */
    title: HTMLElement;
    /** Pass directly as the `hintHost` of createHoverPopoverSession; the pin hint lands at the right end of the row. */
    hintHost: PeekHintHostFactory;
}

/**
 * Create a standard peek header row. Installs the shared pin/hint styles (so
 * the hint and the pinned ring render even before the first pin) and returns
 * the header plus the matching `hintHost` for the session.
 */
export function createPeekHeader(doc: Document, options: PeekHeaderOptions = {}): PeekHeader {
    installPeekPinStyles(doc);
    const header = doc.createElement('div');
    header.className = options.className ? `commons-peek-header ${options.className}` : 'commons-peek-header';
    const label = options.label ?? options.title;
    if (label) header.setAttribute('aria-label', label);
    const title = doc.createElement('span');
    title.className = 'commons-peek-header-title';
    if (options.title !== undefined) title.textContent = options.title;
    header.appendChild(title);
    const hintHost: PeekHintHostFactory = () => ({ parent: header, before: null });
    return { header, title, hintHost };
}
