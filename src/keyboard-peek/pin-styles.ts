// Styles for the pinned-peek affordance: a thickened neutral border on the
// popover and a small key-hint pill. Installed once per document on first pin.

const STYLE_ATTRIBUTE = 'data-commons-peek-pin';

export function installPeekPinStyles(doc: Document): void {
    if (doc.querySelector(`style[${STYLE_ATTRIBUTE}]`)) return;
    const style = doc.createElement('style');
    style.setAttribute(STYLE_ATTRIBUTE, '');
    style.textContent = `
.hover-popover.commons-peek-pinned {
  border-color: var(--background-modifier-border-focus);
  box-shadow:
    0 0 0 2px var(--background-modifier-border-focus),
    var(--shadow-s);
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.commons-peek-hint {
  font-size: var(--font-ui-smaller);
  line-height: 1.2;
  font-family: var(--font-interface);
  color: var(--text-muted);
  background: var(--background-secondary);
  border: 1px solid var(--background-modifier-border);
  border-radius: var(--radius-s);
  padding: 2px 6px;
  user-select: none;
  pointer-events: none;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.commons-peek-hint-icon {
  display: inline-flex;
  align-items: center;
}

.commons-peek-hint-icon .svg-icon {
  width: var(--icon-xs);
  height: var(--icon-xs);
}

.commons-peek-hint-inline {
  margin-right: 6px;
}

.hover-popover.commons-peek-pinned > .commons-peek-hint {
  position: absolute;
  top: 6px;
  right: 8px;
  left: auto;
  /* Popover roots are flex containers; never let the pill stretch to fill them. */
  width: max-content;
  max-width: calc(100% - 16px);
  z-index: 10;
}
`;
    (doc.head ?? doc.documentElement).appendChild(style);
}
