# Next Session: Stage 2 — Commons keyboard-peek engine and provider arbitration

## Read first

1. `AGENTS.md`
2. `docs/HANDOFF.md`
3. `docs/CHECKLIST.md`
4. `docs/PLAN.md` — Stage 2 and shared architecture invariants
5. `docs/keyboard-peek/PLAN.md` — Stage 2 only
6. `docs/keyboard-peek/CHECKLIST.md`
7. `docs/keyboard-peek/HANDOFF.md`
8. `commons/keyboard` (`src/keyboard/index.ts`, Stage 1) — reuse its app-anchored registry pattern for the peek registry (`Symbol.for('notuntoward.commons.keyboardPeek.v1')`)

## Current state

- Stage 1 complete: `commons/keyboard` hotkey policy is in place and HTML++ consumes it. Stage 2 starts from that, not from the old HTML++ wrapper.
- Start in the original commons checkout, on `commons-adoption`; recheck all checkout roots, branches, and dirty states before edits.
- HTML++'s local peek engine (`src/view/keyboard-preview.ts`) remains untouched until Stage 4; Stage 2 builds the commons engine in parallel.

## First action

Re-read the Stage 2 exit criteria in `docs/keyboard-peek/PLAN.md`. Run `node scripts/inventory.mjs impact` before source edits, and write failing fake-timer/arbitration tests for the new registry before any source changes. Reuse `src/keyboard/index.ts` as the reference for app-anchored multi-copy registries and `src/windows` for per-window listener lifecycle.

## Exact starting prompt

Implement Stage 2 of `docs/keyboard-peek/PLAN.md` only. Work directly in the original commons checkout on `commons-adoption`; do not create a worktree, commit, push, tag, or change dependency pins. Add the app-anchored keyboard-peek registry and `registerKeyboardPeekProvider` API: `Mod` hold/delay state machine, per-window listeners via `commons/windows`, target revalidation at trigger time, priority arbitration (registration order as tie-break), and cancellation/teardown. Define the public target/provider/session types but do not touch hover-popover DOM (Stage 3). Multi-copy commons instances must share one registry; providers get disposers and detaching one must not disturb others. Add fake-timer tests first, run the checks required by `inventory.mjs impact`, update the stage checklist and handoff, and leave Stage 3 untouched.
