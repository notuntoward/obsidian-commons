// Styles for PropertyReviewModal, installed once per document and class prefix.
// Moved from Property Porter's styles.css; every class carries the consumer's prefix.

export function propertyReviewCss(p: string): string {
    return `
/* Property modal frame: header and footer stay put, the body scrolls. */
.${p}-select-properties-modal {
    display: flex;
    flex-direction: column;
    gap: var(--size-4-2);
    max-height: 80vh;
    min-height: 0;
    overflow: hidden;
}

.${p}-clipboard-mode {
    display: inline-block;
    margin-inline-start: var(--size-4-2);
    padding: 1px var(--size-2-3);
    border-radius: var(--radius-s);
    background: var(--background-modifier-hover);
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
    font-weight: var(--font-normal);
    vertical-align: middle;
}

.${p}-select-properties-body {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: var(--size-4-2);
    min-height: 0;
    overflow-y: auto;
    /* Room for the focus ring, which the scroll area would otherwise clip. */
    padding: var(--size-2-2);
}

.${p}-select-properties-body > * {
    flex-shrink: 0;
}

/* Conflict block: accented left border, subtle tint */
.${p}-conflict-section {
    padding: var(--size-4-3);
    border-inline-start: 4px solid var(--interactive-accent);
    background: color-mix(in srgb, var(--interactive-accent) 8%, var(--background-secondary, transparent));
    border-radius: var(--radius-s);
}

.${p}-conflict-section-header {
    display: flex;
    align-items: center;
    gap: var(--size-4-2);
    margin-bottom: var(--size-2-1);
}

.${p}-conflict-section-icon {
    display: inline-flex;
    align-items: center;
    color: var(--text-accent);
}

.${p}-conflict-section-icon .svg-icon {
    width: var(--icon-m);
    height: var(--icon-m);
}

/* Sections are separated by spacing */
.${p}-conflict-section + .${p}-properties-section {
    margin-top: var(--size-4-1);
    padding-top: var(--size-4-3);
    border-top: 1px solid var(--background-modifier-border);
}

.${p}-section-title {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--font-ui-small);
    font-weight: var(--font-semibold);
}

.${p}-conflict-info,
.${p}-properties-info {
    margin: 0 0 var(--size-4-2);
    color: var(--text-faint);
    font-size: var(--font-ui-smaller);
}

.${p}-properties-list {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: var(--size-2-1);
}

/* Rows: flat, as in the Properties panel. */
.${p}-property-card {
    padding: var(--size-4-1) var(--size-4-2);
    border-radius: var(--radius-s);
}

.${p}-property-card:hover {
    background: var(--background-modifier-hover);
}

.${p}-property-header {
    display: flex;
    align-items: center;
    gap: var(--size-4-2);
}

.${p}-property-skip {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    cursor: pointer;
}

.${p}-property-title-group {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: var(--size-4-1);
}

.${p}-property-type,
.${p}-property-warning {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
}

.${p}-property-type {
    color: var(--text-faint);
}

.${p}-property-warning {
    color: var(--text-warning);
}

.${p}-property-type .svg-icon,
.${p}-property-warning .svg-icon {
    width: var(--icon-s);
    height: var(--icon-s);
    stroke-width: var(--icon-s-stroke-width);
}

.${p}-property-name {
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--text-normal);
}

.${p}-property-notice,
.${p}-conflict-notes {
    margin: var(--size-2-1) 0 var(--size-4-1);
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
}

/* The type icon of a new property opens Obsidian's type menu. */
button.${p}-property-type.is-editable {
    height: auto;
    padding: var(--size-2-1);
    border: 0;
    background: transparent;
    box-shadow: none;
    cursor: pointer;
}

button.${p}-property-type.is-editable:hover {
    background: var(--background-modifier-hover);
    color: var(--text-normal);
}

/* Tabs of the notes behind the focused conflict, modelled on Next Tab Group's
 * dedupe markers: inset outline plus a tint, with the active tab's curved
 * shoulders hidden so the outline stays clean. */
body {
    --${p}-conflict-tab-color: var(--interactive-accent);
    --${p}-conflict-tab-tint: 18%;
}

body.theme-dark {
    --${p}-conflict-tab-color: var(--text-accent);
    --${p}-conflict-tab-tint: 35%;
}

.workspace-tab-header.${p}-conflict-tab {
    outline: 3px solid var(--${p}-conflict-tab-color);
    outline-offset: -3px;
    background-color: color-mix(in srgb, var(--${p}-conflict-tab-color) var(--${p}-conflict-tab-tint), var(--background-secondary, transparent));
    border-radius: var(--radius-s);
    position: relative;
    z-index: 2;
}

.workspace-tab-header.is-active.${p}-conflict-tab::before,
.workspace-tab-header.is-active.${p}-conflict-tab::after {
    display: none;
}

/* Conflict choices: radio, value, then the source notes in muted text. */
.${p}-conflict-options {
    display: flex;
    flex-direction: column;
    margin-top: var(--size-2-1);
    padding-inline-start: var(--size-4-6);
}

.${p}-conflict-option {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: var(--size-4-2);
    padding: var(--size-2-1) var(--size-4-2);
    border-radius: var(--radius-s);
    cursor: pointer;
}

.${p}-conflict-option:hover,
.${p}-conflict-option:focus-within {
    background: var(--background-modifier-hover);
}

.${p}-conflict-option:has(:focus-visible) {
    box-shadow: 0 0 0 var(--size-2-1) var(--background-modifier-border-focus);
}

.${p}-conflict-value {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: anywhere;
}

.${p}-conflict-sources {
    flex: 0 1 50%;
    text-align: end;
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
}

.${p}-property-picker-host {
    min-width: 0;
    width: 100%;
}

.${p}-property-picker-hint {
    margin-top: var(--size-4-1);
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
}

/* Compact rows: skip box, icon and name, then the value on one line.
   Conflict rows stay stacked because they hold several options. */
.${p}-property-card.is-compact {
    display: grid;
    grid-template-columns: auto minmax(7rem, 11rem) minmax(0, 1fr);
    align-items: center;
    column-gap: var(--size-4-2);
}

.${p}-property-card.is-compact > .${p}-property-header {
    display: contents;
}

.${p}-property-card.is-compact .${p}-property-notice,
.${p}-property-card.is-compact .${p}-conflict-notes {
    grid-column: 2 / -1;
    margin: var(--size-2-1) 0 0;
}

.${p}-property-card.is-compact .${p}-property-picker-host {
    grid-column: 3;
    grid-row: 1 / span 2;
}

/* Review mode: the badge sits under the name and the details under the value,
   so a tall value never leaves them in a row of their own. */
.${p}-property-card.is-compact .${p}-property-skip,
.${p}-property-card.is-compact .${p}-property-title-group {
    grid-row: 1;
}

.${p}-property-card.is-compact .${p}-property-status {
    grid-column: 2;
    grid-row: 2;
    align-self: start;
    justify-self: start;
    margin-inline-start: 0;
}

.${p}-property-card.is-compact .${p}-property-empty,
.${p}-property-card.is-compact .${p}-property-review {
    grid-column: 3;
}

/* Values: borderless until hover or focus, tags as Obsidian's small pills.
   The picker's own styles come from commons, so only override them here. */
.${p}-select-properties-modal .commons-property-picker {
    min-width: 0;
    padding: 0 var(--size-2-2);
    border-color: transparent;
    background: transparent;
}

.${p}-select-properties-modal .commons-property-picker:hover {
    border-color: var(--background-modifier-border-hover);
}

.${p}-select-properties-modal .commons-property-picker:focus-within {
    border-color: var(--background-modifier-border-focus);
    background: var(--background-primary);
}

.${p}-select-properties-modal .commons-property-picker-chip:not(.is-plain) {
    padding: var(--tag-padding-y) var(--tag-padding-x);
    border-radius: var(--tag-radius);
    font-size: var(--tag-size);
}

.${p}-property-card.is-compact .commons-property-picker-input {
    min-height: 0;
}

/* Skipped: muted, struck-through name. No badge, no dimming of the whole row. */
.${p}-property-card.is-skipped .${p}-property-name {
    color: var(--text-muted);
    text-decoration: line-through;
}

.${p}-property-card.is-skipped .${p}-property-picker-host,
.${p}-property-card.is-skipped .${p}-conflict-options,
.${p}-property-card.is-skipped .commons-property-picker-input {
    color: var(--text-faint);
}

.${p}-property-card.is-skipped .commons-property-picker-chip {
    color: var(--text-faint);
    background: transparent;
}

.${p}-property-card.is-skipped .${p}-property-warning {
    color: var(--text-faint);
}

.${p}-search-container {
    width: 100%;
    margin-bottom: var(--size-4-1);
}

.${p}-search-input {
    width: 100%;
}

.${p}-add-property-row {
    flex-shrink: 0;
    padding: var(--size-4-1) var(--size-4-2);
    border-radius: var(--radius-s);
    cursor: pointer;
}

.${p}-add-property-label {
    color: var(--text-muted);
    font-size: var(--font-ui-small);
}

.${p}-add-property-row:hover .${p}-add-property-label {
    color: var(--text-normal);
}

.${p}-add-property-row .${p}-search-container {
    margin-top: var(--size-4-2);
}

/* Focus: a full-width background whenever the row or anything in it has
   focus, plus the theme's focus ring for keyboard focus. */
.${p}-property-card:focus,
.${p}-property-card:focus-within,
.${p}-add-property-row:focus,
.${p}-add-property-row:focus-within,
.${p}-property-card.is-open,
.${p}-add-property-row.is-open {
    outline: none;
    background: var(--background-modifier-hover);
}

.${p}-property-card:focus-visible,
.${p}-add-property-row:focus-visible {
    box-shadow: 0 0 0 var(--size-2-1) var(--background-modifier-border-focus);
}

/* Footer: status line, key hints, then the buttons. */
.${p}-select-properties-modal .${p}-multi-select-controls {
    position: sticky;
    bottom: 0;
    z-index: 1;
    flex-shrink: 0;
    margin-top: auto;
    padding: var(--size-4-2) 0 var(--size-2-2);
    border-top: 1px solid var(--background-modifier-border);
    background: var(--background-primary);
}

.${p}-multi-select-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: var(--size-4-3);
    row-gap: var(--size-2-1);
}

.${p}-multi-select-hint {
    grid-column: 1;
    grid-row: 1;
    color: var(--text-muted);
    font-size: var(--font-ui-small);
}

.${p}-keyboard-hint {
    grid-column: 1;
    grid-row: 2;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
}

.${p}-hint-line {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--size-4-3);
}

/* Pairs wrap whole, never between a key and its action. */
.${p}-hint {
    white-space: nowrap;
}

.${p}-hint-key {
    color: var(--text-normal);
    font-weight: var(--font-semibold);
}

.${p}-multi-select-buttons {
    display: flex;
    grid-column: 2;
    grid-row: 1 / span 2;
    flex-shrink: 0;
    align-self: center;
    gap: var(--size-4-2);
}

.${p}-skip-all-button:disabled,
.${p}-add-all-button:disabled {
    opacity: var(--icon-opacity, 0.5);
    cursor: not-allowed;
}

@media (max-width: 600px) {
    .${p}-multi-select-controls {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto auto auto;
    }

    .${p}-multi-select-buttons {
        grid-column: 1;
        grid-row: 3;
        justify-content: flex-end;
    }

    .${p}-property-card.is-compact {
        grid-template-columns: auto minmax(0, 1fr);
    }

    .${p}-property-card.is-compact .${p}-property-picker-host {
        grid-column: 2;
        grid-row: 3;
    }

    .${p}-property-card.is-compact .${p}-property-empty,
    .${p}-property-card.is-compact .${p}-property-review {
        grid-column: 2;
    }
}

/* No keyboard on mobile, so the shortcut hints would only take space. */
.is-mobile .${p}-keyboard-hint {
    display: none;
}

/* Clickable conflict note links */
.${p}-note-link {
    color: var(--link-color, var(--text-accent));
    text-decoration: var(--link-decoration, none);
    cursor: pointer;
}

.${p}-note-link:hover {
    color: var(--link-color-hover, var(--text-accent-hover));
    text-decoration: underline;
}

.${p}-property-card.is-skipped .${p}-note-link {
    color: var(--text-faint);
}

.${p}-candidate-warning {
    display: inline-flex;
    align-items: center;
    color: var(--text-warning);
    margin-inline-end: var(--size-2-1);
}

.${p}-candidate-warning .svg-icon {
    width: var(--icon-s);
    height: var(--icon-s);
}

.${p}-candidate-type-icon {
    display: inline-flex;
    align-items: center;
    color: var(--text-muted);
    margin-inline-end: var(--size-2-1);
}

.${p}-candidate-type-icon .svg-icon {
    width: var(--icon-s);
    height: var(--icon-s);
}

.${p}-candidate-coerced {
    display: inline-block;
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
    margin-inline-start: var(--size-4-1);
    font-style: italic;
}

button.${p}-property-type {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: var(--size-2-1);
    border: none;
    background: transparent;
    color: var(--text-faint);
    box-shadow: none;
    cursor: pointer;
    border-radius: var(--radius-s);
    height: auto;
}

button.${p}-property-type:hover {
    color: var(--text-normal);
    background: var(--background-modifier-hover);
}

.${p}-number-input,
.${p}-url-input,
.${p}-text-input {
    width: 100%;
    padding: var(--size-2-1) var(--size-2-2);
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-s);
    color: var(--text-normal);
}

.${p}-number-input:hover,
.${p}-url-input:hover,
.${p}-text-input:hover {
    border-color: var(--background-modifier-border-hover);
}

.${p}-number-input:focus,
.${p}-url-input:focus,
.${p}-text-input:focus {
    border-color: var(--background-modifier-border-focus);
    background: var(--background-primary);
}

.${p}-scalar-picker {
    width: 100%;
}

.${p}-toggle {
    cursor: pointer;
}

.${p}-checkbox-toggle {
    cursor: pointer;
}

.${p}-validation-error {
    grid-column: 2 / -1;
    color: var(--text-warning);
    font-size: var(--font-ui-smaller);
    margin-top: var(--size-2-1);
}

.${p}-property-card.is-invalid .${p}-property-picker-host input,
.${p}-property-card.is-invalid .${p}-property-picker-host textarea {
    border-color: var(--text-warning);
}

.${p}-property-empty {
    margin-left: auto;
    color: var(--text-muted);
    font-size: var(--font-ui-smaller);
}

.${p}-property-empty[hidden] {
    display: none;
}

/* Review mode: how each row changes the note. */
.${p}-property-status {
    margin-inline-start: auto;
    padding: 0 var(--size-2-3);
    border-radius: var(--radius-s);
    font-size: var(--font-ui-smaller);
    color: var(--text-muted);
    background-color: var(--background-modifier-hover);
    white-space: nowrap;
}

.${p}-property-status.is-added,
.${p}-property-status.is-extended {
    color: var(--color-green);
    background-color: rgba(var(--color-green-rgb), 0.12);
}

.${p}-property-status.is-changed {
    color: var(--color-orange);
    background-color: rgba(var(--color-orange-rgb), 0.12);
}

.${p}-property-review {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--size-2-2) var(--size-4-2);
    margin-top: var(--size-2-2);
    padding-inline-start: var(--size-4-2);
    border-inline-start: 2px solid var(--background-modifier-border);
    font-size: var(--font-ui-smaller);
    color: var(--text-muted);
}

.${p}-property-card[data-review-status="added"] .${p}-property-review,
.${p}-property-card[data-review-status="extended"] .${p}-property-review {
    border-inline-start-color: rgba(var(--color-green-rgb), 0.6);
}

.${p}-property-card[data-review-status="changed"] .${p}-property-review {
    border-inline-start-color: rgba(var(--color-orange-rgb), 0.6);
}

.${p}-review-original,
.${p}-review-source {
    flex: 1 1 100%;
    min-width: 0;
    overflow-wrap: anywhere;
}

.${p}-review-original-value {
    text-decoration: line-through;
}

.${p}-review-revert {
    font-size: var(--font-ui-smaller);
}

.${p}-collapsed-section {
    display: flex;
    flex-direction: column;
    gap: var(--size-4-2);
}

.${p}-section-toggle {
    align-self: flex-start;
}

.${p}-readonly-row {
    display: flex;
    gap: var(--size-4-2);
    padding: var(--size-2-2) var(--size-4-2);
    color: var(--text-muted);
}

.${p}-readonly-value {
    min-width: 0;
    overflow-wrap: anywhere;
}
`;
}

/** Add the review modal's styles to `doc` once for `prefix`. */
export function installPropertyReviewStyles(doc: Document, prefix: string): void {
    const attribute = 'data-commons-property-review';
    if (Array.from(doc.querySelectorAll(`style[${attribute}]`)).some((style) => style.getAttribute(attribute) === prefix)) return;
    const style = doc.createElement('style');
    style.setAttribute(attribute, prefix);
    style.textContent = propertyReviewCss(prefix);
    (doc.head ?? doc.documentElement).appendChild(style);
}
