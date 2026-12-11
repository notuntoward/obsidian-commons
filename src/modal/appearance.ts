import type { Modal } from 'obsidian';

export interface ModalAppearanceOptions {
    /** Omit to preserve the consumer's existing width and scrolling layout. */
    size?: 'compact' | 'standard';
    /** Opt in to a theme-accent outline on keyboard-focused buttons. */
    buttonFocus?: boolean;
}

/**
 * Opt-in modal chrome. Does not rebuild content, register keys, move focus,
 * reorder actions, or change scrolling. See docs/modal-appearance.md.
 */
export function applyModalAppearance(
    modal: Pick<Modal, 'modalEl'>,
    options: ModalAppearanceOptions = {},
): void {
    const { modalEl } = modal;
    const doc = modalEl.ownerDocument;
    if (!doc.querySelector('style[data-commons-modal]')) {
        const style = doc.createElement('style');
        style.setAttribute('data-commons-modal', '');
        style.textContent = `
.modal.commons-modal .modal-title {
    color: var(--text-normal);
    text-align: start;
}
.modal.commons-modal-compact { width: min(440px, calc(100vw - 32px)); }
.modal.commons-modal-standard { width: min(640px, calc(100vw - 32px)); }
.commons-modal .commons-modal-intro {
    margin: var(--size-4-3) 0;
    color: var(--text-normal);
    font-size: var(--font-ui-medium);
    line-height: 1.5;
    text-align: start;
    overflow-wrap: anywhere;
}
.commons-modal .commons-modal-intro > p { margin: 0; }
.commons-modal .commons-modal-intro > p + p { margin-top: var(--size-4-2); }
.commons-modal .commons-modal-field {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    align-items: baseline;
    gap: var(--size-4-4);
    margin-block: var(--size-4-4);
    text-align: start;
    font-size: var(--font-ui-medium);
    font-weight: var(--font-normal);
}
.commons-modal .commons-modal-control {
    display: grid;
    gap: var(--size-4-2);
    min-width: 0;
}
.commons-modal .commons-modal-description {
    color: var(--text-muted);
    font-size: var(--font-ui-small);
    line-height: 1.5;
}
@media (max-width: 480px) {
    .commons-modal .commons-modal-field {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--size-4-2);
    }
}
.commons-modal input.commons-modal-input {
    width: 100%;
    min-width: 0;
    font-family: var(--font-monospace);
    font-size: var(--font-ui-medium);
}
.commons-modal .commons-modal-error {
    color: var(--text-error);
    font-size: var(--font-ui-small);
    line-height: 1.5;
    overflow-wrap: anywhere;
}
.commons-modal .commons-modal-error:not(:empty) { margin-block: var(--size-4-2); }
.commons-modal .commons-modal-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--size-4-2);
    margin-top: var(--size-4-4);
}
.commons-modal .commons-modal-actions > button {
    height: auto;
    min-height: var(--input-height);
    white-space: normal;
    overflow-wrap: anywhere;
    max-width: 100%;
}
.commons-modal-button-focus button:focus-visible {
    box-shadow: none;
    outline: 2px solid var(--interactive-accent);
    outline-offset: var(--commons-modal-button-focus-offset, 2px);
}
`;
        doc.head.appendChild(style);
    }
    modalEl.classList.add('commons-modal');
    modalEl.classList.toggle('commons-modal-button-focus', options.buttonFocus === true);
    if (options.size) {
        modalEl.classList.remove('commons-modal-compact', 'commons-modal-standard');
        modalEl.classList.add(`commons-modal-${options.size}`);
    }
}
