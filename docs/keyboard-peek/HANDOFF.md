# Keyboard Peek-Then-Pin Handoff

## Current state — Stage 1 complete, Stage 2 next

- Stage 1 (shared hotkey policy and HTML++ adoption) is implemented and verified. Commons gained `commons/keyboard` (`registerHotkeyPolicy`, `normalizeHotkey`, `isModEnterBinding`) backed by a new guarded adapter in `src/internals.ts` (`getInternalHotkeyManager`, `readBakedBindings`, `writeBakedBindings`, `rebakeHotkeys`, `getHotkeyBake`, `setHotkeyBake`).
- One wrapper per app, shared across independently bundled commons copies via `Symbol.for('notuntoward.commons.hotkeyPolicy.v1')` on the app object. Policies declare `suppress` and/or `priority` (lower sorts first, stable ties); both evaluate at bake time so user hotkey changes flow through. Last `unregister()` restores the previous bake only when ours is still on top; a wrapper installed by someone else is never clobbered.
- HTML++ `src/main.ts` now registers one policy: suppress `editor:open-link-in-new-leaf` (exact command, Mod+Enter only) while a keyboard peek is open, and float the two zoom commands first while an HTML++ leaf is focused. The old hand-rolled wrapper and `isModEnterHotkey` are gone. On an unrecognized hotkey manager the plugin shows the same notice as before and binds nothing.
- Guardrails now forbid `.bake`/`.baked`/`.bakedIds`/`.bakedHotkeys` outside `internals.ts`. `package.json` exports `./keyboard`. `tests/keyboard-policy.test.ts` covers exact command/binding filtering, string and array modifier shapes, stable zoom ordering, rebake after register/unregister, user hotkey edits, FIFO/LIFO removal, foreign wrappers installed before/after ours, multi-copy sharing, and policy exceptions.
- Verified on 2026-12-12: commons `npm run check` green (625 tests); HTML++ `npm run build` green, `main.js` fingerprint `notuntoward.commons.hotkeyPolicy.v1` verified; focused Obsidian Playwright `keyboard-preview-pin.spec.ts` passes (now also asserts an unrelated Mod+Enter binding on `editor:open-search` survives the peek); all 12 impact-required consumer checks PASS (via `inventory.mjs impact`).
- Installed-Obsidian evidence: baked hotkeys store `modifiers` as a comma-joined **string** (e.g. `"Ctrl"`), not an array; `Mod` is normalised to Ctrl/Meta at bake time; `setHotkeys` does not rebake synchronously — call `bake()` (or rely on Obsidian's own rebake) to see the change. `bake()` must be forced (`baked = false`) to rebuild.
- Not done: no commit/push/tag; commons remains `file:`-linked in consumers; HTML++ zoom priority still only affects dispatch order of baked bindings, not the dispatcher itself.
- Stage 2 (keyboard-peek engine and provider arbitration) is untouched; see `NEXT-SESSION.md`.

## Open user decision (carry to final stage)

- Snapshot-preview console noise (blocked GTM iframe, sandboxed `about:srcdoc` script blocks) is expected and harmless. The user will decide the policy when the last stage completes. Options and the animation/layout checks needed first are in `PLAN.md` Stage 9 and `CHECKLIST.md`.

## First stage

Stage 2 is next: commons keyboard-peek engine and provider arbitration. Use `NEXT-SESSION.md` for the exact prompt.
