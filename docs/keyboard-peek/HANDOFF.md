# Keyboard Peek-Then-Pin Handoff

## Current state — Stage 3 complete in commons, Stage 4 next

### Stage 3 (commons side, 2026-12-13)

- New modules in `src/keyboard-peek/`: `types.ts` (the Stage 2 contract, moved unchanged), `keys.ts` (native and Emacs chords, dismiss chords, exact-chord binding matcher), `surface.ts` (surface discovery and scrolling), `session.ts` (`createHoverPopoverSession`, the `PreviewSession` lifecycle).
- `createHoverPopoverSession({ app, owner, popover, surface?, origin? })` takes a consumer-supplied `HoverPopoverHandle` (`getElement()`, `hide()`). Commons reads no Obsidian popover internals and adds none to `internals.ts`. Stage 4 must map HTML++'s hover-link popover onto this handle.
- Surface discovery: consumer locator first; its result must sit inside the popover, and a result outside is rejected without falling back. Generic fallback prefers a same-origin iframe, otherwise the first element whose computed `overflow-y` is `auto` or `scroll` and that can scroll. No CSS class names are read. Cross-origin or missing frame documents yield no surface.
- Pin: discovers the surface, binds key and focus listeners, makes a plain element temporarily focusable (`tabindex=-1`, removed on close), focuses it, then sets pinned and refreshes the hotkey policy. With no surface it returns false and leaves the session open and unpinned.
- Keys: handled only when the event target is inside the surface, on the surface's own window (owner window for Markdown, frame window for iframes). Handled keys call `preventDefault`, `stopPropagation`, and `stopImmediatePropagation` on the window capture path. Escape and Ctrl+G dismiss, restoring focus to the origin only when the pinned surface held focus. The caret is untouched.
- Design decision: a pinned session closes when focus leaves the surface (focusout to outside, or window blur), without restoring focus. This prevents a leaked pin and leaked suppression. Unpinned sessions ignore focus and pointer events entirely, so pointer hover cannot pin or dismiss.
- A removed popover is detected on the next scroll or dismiss key, which reaches the owner window with focus on `body`. The session then closes and restores focus if it was ours.
- Hotkey suppression, via `commons/keyboard` on the session's own policy: `editor:open-link-in-new-leaf` on Mod+Enter is hidden while the session is open; exact scroll and dismiss chords are hidden only while pinned. Other commands on those keys are untouched. If policy registration fails, `hotkeysSuppressed` is false and scrolling still works.
- Stage 2 fix: a session that closes itself (Escape) no longer blocks future peeks. `registry.active` is reaped when its session reports `closed` (`index.ts` `reapActive`). Covered by the controller integration test.
- Guardrail: `tests/guardrails.test.ts` fails if `src/keyboard-peek/` mentions HTML++ or Steady Links names, `keepLinksSteady`, `hpp:`-style prefixes, or imports from those plugins.
- Verified 2026-12-13: commons `npm run check` green (714 tests; 50 new in `tests/keyboard-peek-session.test.ts` plus one guardrail). `inventory.mjs impact` selected no consumer checks, because only `src/keyboard-peek/` changed. Stage 2 selected 12 only because `package.json` changed. Committed as `bf98f8e` and pushed to `commons-adoption` without tags; no dependency change.

### Not verified (Stage 4 must prove these in real Obsidian)

- Real iframe focus and key delivery. jsdom fires events on frame documents but does not prove host focus handling.
- Obsidian's stored `key` strings for arrows, PageUp/Down, Home/End, and comma/period. Only `Enter` was verified in Stage 1, so matching accepts several spellings (for example `ArrowDown` and `Down`). Confirm against the baked bindings.
- Whether Obsidian dispatches Mod+Enter before the Stage 2 document bubble listener pins. Open-time suppression is intended to stop the new-tab command.
- Whether the Obsidian popover stays open after keyboard pin when the pointer is not over it. The adapter sets no Obsidian flag, so the consumer's `hide()` and keep-open handling decide.
- Pop-out behavior, Emacs mode, and caret preservation in CodeMirror. jsdom proves only that no selection call was made.

### Stage 2 summary (complete 2026-12-13)

- Stage 2 (commons keyboard-peek engine and provider arbitration) is implemented and verified. Commons gained `commons/keyboard-peek` (`registerKeyboardPeekProvider`) in `src/keyboard-peek/index.ts`: app-anchored registry via `Symbol.for('notuntoward.commons.keyboardPeek.v1')`, shared across independently bundled commons copies (verified by a duplicate-module test). `package.json` exports `./keyboard-peek`.
- Public contract: `KeyboardPeekProvider` (`priority`, side-effect-free `findTarget`, optional `revalidate`, `open`), `KeyboardPeekTarget` (`{ key, data }`, a stable string key, not object identity), `KeyboardPeekContext` (`{ app, window }`), `KeyboardPeekSession` (`close()` idempotent, optional `pin()`), `KeyboardPeekRegistration.unregister()`. Default hold delay 400 ms, overridable per registration via `options.delayMs`.
- Controller owns the Mod hold state machine (pending, then open), per-window listeners via `commons/windows` (`forEachWindow` and `setTimeoutIn`) covering the main window, existing pop-outs, and `window-open` and `window-close` events. Arbitration is ascending priority with registration order breaking ties. Cancellation covers chord, repeat, mousedown, window blur, target or view change, and provider removal. At trigger time the pending candidate is re-arbitrated, and the target key (or `revalidate()`) must still match. `Mod+Enter` pins an open session, and releasing `Mod` closes an unpinned one. Provider removal cancels only that provider's pending and active work. Shared listeners tear down only when the last provider unregisters, and re-registering re-arms them.
- Verified 2026-12-13 at that time: commons `npm run check` green (664 tests, 39 in `tests/keyboard-peek.test.ts`); `inventory.mjs impact` reported all 12 consumer checks PASS; no commit, push, or tag at that stage.


## Stage 1 summary (complete 2026-12-12)

- Stage 1 (shared hotkey policy and HTML++ adoption) is implemented and verified. Commons gained `commons/keyboard` (`registerHotkeyPolicy`, `normalizeHotkey`, `isModEnterBinding`) backed by a new guarded adapter in `src/internals.ts` (`getInternalHotkeyManager`, `readBakedBindings`, `writeBakedBindings`, `rebakeHotkeys`, `getHotkeyBake`, `setHotkeyBake`).
- One wrapper per app, shared across independently bundled commons copies via `Symbol.for('notuntoward.commons.hotkeyPolicy.v1')` on the app object. Policies declare `suppress` and/or `priority` (lower sorts first, stable ties); both evaluate at bake time so user hotkey changes flow through. Last `unregister()` restores the previous bake only when ours is still on top; a wrapper installed by someone else is never clobbered.
- HTML++ `src/main.ts` now registers one policy: suppress `editor:open-link-in-new-leaf` (exact command, Mod+Enter only) while a keyboard peek is open, and float the two zoom commands first while an HTML++ leaf is focused. The old hand-rolled wrapper and `isModEnterHotkey` are gone. On an unrecognized hotkey manager the plugin shows the same notice as before and binds nothing.
- Guardrails now forbid `.bake`/`.baked`/`.bakedIds`/`.bakedHotkeys` outside `internals.ts`. `package.json` exports `./keyboard`. `tests/keyboard-policy.test.ts` covers exact command/binding filtering, string and array modifier shapes, stable zoom ordering, rebake after register/unregister, user hotkey edits, FIFO/LIFO removal, foreign wrappers installed before/after ours, multi-copy sharing, and policy exceptions.
- Verified on 2026-12-12: commons `npm run check` green (625 tests); HTML++ `npm run build` green, `main.js` fingerprint `notuntoward.commons.hotkeyPolicy.v1` verified; focused Obsidian Playwright `keyboard-preview-pin.spec.ts` passes (now also asserts an unrelated Mod+Enter binding on `editor:open-search` survives the peek); all 12 impact-required consumer checks PASS (via `inventory.mjs impact`).
- Installed-Obsidian evidence: baked hotkeys store `modifiers` as a comma-joined **string** (e.g. `"Ctrl"`), not an array; `Mod` is normalised to Ctrl/Meta at bake time; `setHotkeys` does not rebake synchronously — call `bake()` (or rely on Obsidian's own rebake) to see the change. `bake()` must be forced (`baked = false`) to rebuild.
- Not done: no commit/push/tag; commons remains `file:`-linked in consumers; HTML++ zoom priority still only affects dispatch order of baked bindings, not the dispatcher itself.

## Open user decision (carry to final stage)

- Snapshot-preview console noise (blocked GTM iframe, sandboxed `about:srcdoc` script blocks) is expected and harmless. The user will decide the policy when the last stage completes. Options and the animation/layout checks needed first are in `PLAN.md` Stage 9 and `CHECKLIST.md`.
- Focus loss while a preview is pinned (Stage 3, open, default applied): option A is built (the preview closes, suppressed bindings return, focus stays where the user put it); option B (stay pinned while focus is in the note) is not built. Stage 4 uses A unless the user chooses B. Recorded on the Stage 3 `USER` line in `CHECKLIST.md`.

## Next stage

Stage 4 is next: HTML++ provider migration. Use `NEXT-SESSION.md` for the exact prompt.
