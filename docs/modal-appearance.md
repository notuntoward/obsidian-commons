# Modal appearance

Use `applyModalAppearance` from `commons/modal` for an opt-in, theme-aware
dialog frame. Following Steady Links' simple link editor, it prioritizes readable
text, left-aligned labels, aligned controls and compact spacing over decoration.
It installs one scoped stylesheet in the modal's
own document, including pop-outs; consumers do not copy this CSS.

```ts
this.titleEl.setText('Go to time');
applyModalAppearance(this, { size: 'compact' });
```

Call in `onOpen`. Keep the native title and its accessible name, font size and
weight; the shared frame uses normal text color and start alignment, without an
icon badge. Omit `size` to preserve an existing layout.
`compact` is 440px and `standard` is 640px, constrained by the viewport and
Obsidian's native maximum width. Native theme variables supply colors, spacing,
type and radii; no hardcoded light/dark palette, animation or focus reset.

## Optional content vocabulary

Only explicitly marked elements receive content styling:

- `commons-modal-intro`: readable, normal-sized plain text; supports multiple
  paragraphs. No background tint, side stripe or inset panel padding.
- `commons-modal-field`: a label with visible label text followed by a
  `commons-modal-control` container. Label/control columns align on desktop and
  stack at viewport widths of 480px or less.
- `commons-modal-control`: input and optional `commons-modal-description` below
  it. Descriptions use the readable small UI font and muted, not faint, text.
  Associate format guidance with its input for assistive technology too.
- `commons-modal-input`: full-width monospace input, suited to timestamps.
- `commons-modal-error`: visible validation text; the caller supplies `role="alert"`.
- `commons-modal-actions`: wrapping, end-aligned action row without a divider.
  Keep native `mod-cta` / `mod-warning` classes and existing DOM action order.

Do not add a shortcut footer for the standard Tab/Enter/Esc behavior in a simple
dialog. Complex dialogs can retain `renderKeyHints` and their own hint styling
for non-obvious shortcuts, selection, skipping or navigation. Reserve accent
color for primary actions, selected controls and focus; reserve callouts for
genuine warnings or consequential decisions, not routine instructions.

## Functional styles take precedence

This is not a global modal reset. Do not blanket-restyle native dialogs,
suggestion pickers or every consumer at once. Do not replace intentional
conflict/selection states, page colors, focus indicators, control hit targets,
sticky footers, scrolling regions, native focus traps or keyboard registration.
The helper changes none of those behaviors. Adopt only the needed classes.
Prefer a clearly visible focus ring over decorative minimalism.

Perplexity Saver's time, note-decision and author-format dialogs use the frame
and content vocabulary. Property Porter's three plain-modal surfaces use only
the shared plain title treatment, replacing its earlier accent-title CSS. Its property cards,
conflict tint, skip controls, scroll frame, keyboard hints and buttons are
unchanged. Suggestion pickers and other consumers retain their existing layouts;
future modal work should opt into this standard without erasing functionality.

Validate light/dark and narrow layouts, long messages/actions, validation,
accept/cancel and the owning document. Real Obsidian main/pop-out appearance and
focus still require a manual smoke check; a browser fixture is not the host app.
