# Keyboard Peek-Then-Pin Handoff

## Current state — Stage 2 complete, Stage 3 next

- Stage 2 (commons keyboard-peek engine and provider arbitration) is implemented and verified. Commons gained `commons/keyboard-peek` (`registerKeyboardPeekProvider`) in `src/keyboard-peek/index.ts`: app-anchored registry via `Symbol.for('notuntoward.commons.keyboardPeek.v1')`, shared across independently bundled commons copies (verified by a duplicate-module test). `package.json` exports `./keyboard-peek`.
- Public contract: `KeyboardPeekProvider` (`priority`, side-effect-free `findTarget`, optional `revalidate`, `open`), `KeyboardPeekTarget` (`{ key, data }` — stable string key, not object identity), `KeyboardPeekContext` (`{ app, window }`), `KeyboardPeekSession` (`close()` idempotent, optional `pin()`), `KeyboardPeekRegistration.unregister()`. Default hold delay 400 ms, overridable per registration via `options.delayMs`.
- Controller owns: the Mod hold state machine (pending → open), per-window listeners via `commons/windows` (`forEachWindow` + `setTimeoutIn`) covering main window, existing pop-outs and `window-open`/`window-close` events, priority arbitration (ascending priority, registration order breaks ties), and cancellation (chord/repeat key, mousedown, window blur, target/view change, provider removal). At trigger time the pending candidate is re-arbitrated and the target key (or `revalidate()`) must still match; otherwise the peek is not opened. `Mod+Enter` pins an open session; `Mod` release closes an unpinned session. Provider removal cancels only that provider's pending/active work; the shared listeners tear down only when the last provider unregisters, and re-registering re-arms them.
- No hover-popover DOM, no scroll routing, no pin internals — those are Stage 3. `pin()` on the session is all the controller knows about pinning.
- Verified on 2026-12-13: commons `npm run check` green (664 tests, 39 new in `tests/keyboard-peek.test.ts`, including multi-bundle registry sharing, pop-out listener lifecycle and teardown order); `inventory.mjs impact` reported runtime-inputs with all 12 consumer checks PASS; ESLint community-review gate clean; no commit/push/tag; commons remains `file:`-linked.
- Implementation notes: the shared registry is hosted on the app object; the per-window listener host is torn down through a small internal `Plugin`-shaped object passed to `forEachWindow`, so no plugin instance is required from consumers. Stage 2 tests dispatch real `KeyboardEvent`s on distinct documents (jsdom `createHTMLDocument`) to simulate pop-outs.
- Stage 1 behaviour is unchanged: HTML++ still owns its local peek engine until Stage 4.
- Stage 3 (PreviewSession + hover-popover adapter + scroll routing) is next; see `NEXT-SESSION.md`.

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

## Next stage

Stage 3 is next: PreviewSession, the generic hover-popover adapter and scroll routing. Use `NEXT-SESSION.md` for the exact prompt.
