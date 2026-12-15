// Styles for the pinned-peek affordance: a thickened neutral border on the
// popover and a small key-hint pill. Installed once per document on first pin.

const STYLE_ATTRIBUTE = 'data-commons-peek-pin';

export function installPeekPinStyles(doc: Document): void {
    if (doc.querySelector(`style[${STYLE_ATTRIBUTE}]`)) return;
    const style = doc.createElement('style');
    style.setAttribute(STYLE_ATTRIBUTE, '');
    style.textContent = `
.commons-peek-pinned {
  border-color: var(--background-modifier-border-focus) !important;
  box-shadow:
    0 0 0 2px var(--background-modifier-border-focus),
    var(--shadow-s) !important;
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
  pointer-events: auto;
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
  margin-left: auto;
}

.commons-peek-header {
  display: flex;
  align-items: center;
  gap: var(--size-4-2, 8px);
  flex: none;
  padding: var(--size-4-1, 4px) var(--size-4-2, 8px);
  border-bottom: 1px solid var(--background-modifier-border);
}

.commons-peek-header-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-ui-small, 12px);
  color: var(--text-muted);
}

.commons-peek-zoom {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 11;
  font-size: var(--font-ui-smaller);
  font-family: var(--font-interface);
  font-variant-numeric: tabular-nums;
  color: var(--text-normal);
  background: var(--background-secondary);
  border: 1px solid var(--background-modifier-border);
  border-radius: var(--radius-s);
  padding: 2px 6px;
  pointer-events: none;
  animation: commons-peek-zoom-in 120ms ease-out;
}

@keyframes commons-peek-zoom-in {
  from { opacity: 0; transform: translateY(2px); }
  to { opacity: 1; transform: translateY(0); }
}

.commons-peek-pinned > .commons-peek-hint {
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
