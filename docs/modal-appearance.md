## Modal appearance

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
- `commons-modal-compact-setting`: add to an Obsidian `Setting` row in the
  modal content for a compact, divider-free label/control row. Labels use a
  120px column on desktop; rows stack at viewport widths of 480px or less.
- `commons-modal-compact-actions`: add to a `Setting` action row for a compact,
  divider-free, end-aligned footer. These classes do not style unmarked rows.
  Let inputs fill their control column where appropriate.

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
fill; keyboard focus must remain visible even on a selected preset or primary
button.

Pass `{ buttonFocus: true }` to `applyModalAppearance` to opt in to the
slight enlargement of a keyboard-focused button. Commons preserves Obsidian's
native focus ring, including its theme-selected color; it does not add a
separate outline. Reserve space for both the ring and the enlarged button on
every side: increase row and column gaps and container padding as needed, and
allow action groups to wrap at narrow widths. A gap that looks adequate without
focus may leave the ring touching a neighboring control, especially for wide
buttons. Aim for at least 4 CSS pixels of clear space around the painted ring;
test each action focused, including wrapped rows and modal edges. The default
`commons-modal-actions` gap is not a guarantee of focus clearance. Verify the
ring remains distinguishable in light and dark themes. Native focus colors can
have low contrast against neutral backgrounds; assess the actual theme and
both primary and secondary controls instead of assuming a pass.

In a `SuggestModal` with action buttons, the native chooser's Enter binding
would otherwise intercept the key before a focused button receives it. Call
`attachSuggestionEnterAction(modal, action)` before `open()` to leave Enter
on a focused native button to the browser and run the picker action elsewhere.
Don't add a second Enter listener or opt in when the native chooser should
accept the highlighted suggestion.

Opening a modal must leave focus where Enter performs the default action:
the filter of a picker or the primary field of a form. If there is no filter,
choose a meaningful, safe initial control and never activate it merely by
opening the modal. Obsidian focuses the first focusable element after `onOpen`,
so a picker that inserts preset or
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
For `Setting` rows include the host's modal row selectors in the fixture; verify
the actual painted focus ring as well as computed focus and layout properties.
