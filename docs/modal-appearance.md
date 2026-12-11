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

## Keyboard controls and focus

As in Steady Links' Edit Link modal, **Tab / Shift+Tab move focus without
changing a value**. **Enter** activates a focused action button or runs the
default action from the form or filter. **Space** changes a focused toggle
or a checkable picker row; native buttons may still respond to Space, but
it must not be the only way to activate an action. Keep selection, hover
and keyboard focus visually distinct. A selected preset can use an accent
fill; keyboard focus gets its own visible accent outline, even on a
selected preset or primary button.

Pass `{ buttonFocus: true }` to `applyModalAppearance` to opt in to the
theme-colored `:focus-visible` button outline without changing the button's
fill or layout. If a compact icon button's container clips an outside
outline, set `--commons-modal-button-focus-offset: -2px` on the button.

In a `SuggestModal` with action buttons, the native chooser's Enter binding
would otherwise intercept the key before a focused button receives it. Call
`attachSuggestionEnterAction(modal, action)` before `open()` to leave Enter
on a focused native button to the browser and run the picker action elsewhere.
Don't add a second Enter listener or opt in when the native chooser should
accept the highlighted suggestion.

Opening a modal must leave focus where Enter performs the default action:
the filter of a picker or the primary field of a form. Obsidian focuses the
first focusable element after `onOpen`, so a picker that inserts preset or
other buttons before its filter must refocus the filter after `super.open()`.
Otherwise Enter on open activates that button instead of the default action.

## Search and result hierarchy

For suggestion pickers, keep the primary result recognizable and align its
secondary lines with the start of its text, not with the outer edge of a row
that also contains a checkbox or badge. Follow File Palette's compact hierarchy:
normal primary text, smaller readable muted details and Obsidian's native
`suggestion-highlight` emphasis for matched fragments. Use a field name when it
identifies the matching property; where a hidden tab title explains a result,
use a short `Match:` label. Do not use an unexplained symbol such as `?`.

Show a matching secondary title when it explains why a result appeared, but do
not add unrelated titles or match lines with an empty filter. Align counts and
other contextual details with the same content column. Preserve action details
such as tabs to close or keep as distinct, readable information; do not make
derived counts searchable merely because they are displayed. Long titles and
details should truncate or wrap without overlapping controls, and full text
should remain available to assistive technology or through a tooltip.

The highlight style for matches inside a document may need a stronger fill or
outline to distinguish the active match; it need not be copied into a compact
picker. Preserve native selection, focus and match affordances in either case.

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
