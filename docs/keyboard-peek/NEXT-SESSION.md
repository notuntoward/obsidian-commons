# Next Session: Stage 3 — Preview sessions, hover-popover adapter, and scroll routing

## Read first

1. `AGENTS.md`
2. `docs/HANDOFF.md`
3. `docs/CHECKLIST.md`
4. `docs/PLAN.md` — Stage 3 and shared architecture invariants
5. `docs/keyboard-peek/PLAN.md` — Stage 3 only
6. `docs/keyboard-peek/CHECKLIST.md`
7. `docs/keyboard-peek/HANDOFF.md`
8. `src/keyboard-peek/index.ts` (Stage 2) — the public contract you build on: `KeyboardPeekProvider`, `KeyboardPeekTarget`, `KeyboardPeekSession`, `registerKeyboardPeekProvider`, `KeyboardPeekContext`
9. `commons/windows` (`src/windows/`) and `commons/keyboard` (`src/keyboard/`) — reuse their patterns for the session's window/timer handling and for any hotkey-policy wiring

## Current state

- Stage 2 complete: `commons/keyboard-peek` registers providers against the app-anchored registry (`Symbol.for('notuntoward.commons.keyboardPeek.v1')`). The controller owns the Mod hold/delay state machine, per-window listeners, arbitration (priority, registration order tie-break), revalidation at trigger time, and teardown. Pinning is only a `session.pin()` call from the controller; the session implementation does not exist yet.
- Start in the original commons checkout, on `commons-adoption`; recheck all checkout roots, branches, and dirty states before edits.
- HTML++'s local peek engine remains untouched until Stage 4.

## First action

Re-read the Stage 3 exit criteria in `docs/keyboard-peek/PLAN.md`. Run `node scripts/inventory.mjs impact` before source edits, and write failing tests first for the session lifecycle and the hover-popover adapter (scroll-surface discovery, focus/pin/dismiss, native and Emacs key mapping, ownership checks, no-surface fallbacks, caret-preserving focus restoration, conflicting-hotkey suppression).

## Exact starting prompt

Implement Stage 3 of `docs/keyboard-peek/PLAN.md` only. Work directly in the original commons checkout on `commons-adoption`; do not create a worktree, commit, push, tag, or change dependency pins. Implement the generic `PreviewSession` and the hover-popover adapter: same-origin sandboxed HTML iframe and generic scrollable Markdown surface, without relying on consumer CSS classes; optional consumer-supplied surface locator. Pinning must focus the scroll surface, keep the popover open, and restore focus to the originating editor on dismissal. Route native and Emacs-style scroll keys through the owner window and the iframe window as appropriate. Do not implement PDF-specific surfaces (Stage 6 gates those). Add focused DOM/session tests and a guardrail test that commons references no HTML++/Steady Links selectors or imports. Verify normal pointer-driven hover previews are not pinned or dismissed by the keyboard session. Run commons `npm run check` and the impact-selected consumer checks; leave the real-iframe host behavior to Stage 4's real-Obsidian tests rather than treating jsdom as proof. Leave Stage 4 untouched.
