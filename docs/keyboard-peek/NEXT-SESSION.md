# Next Session: Stage 4 — HTML++ provider migration

## Read first

1. `AGENTS.md`
2. `docs/HANDOFF.md`
3. `docs/CHECKLIST.md`
4. `docs/PLAN.md`, Stage 4 and shared architecture invariants
5. `docs/keyboard-peek/PLAN.md`, Stage 4 only
6. `docs/keyboard-peek/CHECKLIST.md`
7. `docs/keyboard-peek/HANDOFF.md`, especially "Stage 3" and "Not verified"
8. `src/keyboard-peek/` (Stages 2 and 3): `registerKeyboardPeekProvider`, `createHoverPopoverSession`, `findScrollSurface`, `scrollActionFor`
9. HTML++ sources for its local peek engine (`src/view/keyboard-preview.ts`) and its `hover-link` renderer. Read them only in the HTML++ checkout, as an impact-listed consumer.

## Current state

- Stages 1 to 3 are complete in commons. Check `git status` and `git log` first, because Stage 3 may still be uncommitted.
- Commons provides the engine, the generic hover-popover session adapter, and scroll routing. All of it is verified with jsdom only.
- HTML++ still runs its local peek engine. Stage 4 replaces it.

## First action

Re-read the Stage 4 exit criteria in `docs/keyboard-peek/PLAN.md`. Run `node scripts/inventory.mjs impact` in commons and in the HTML++ checkout before any source edits. Verify each open item in the Stage 3 "Not verified" list against a disposable Obsidian profile with synthetic data, and write failing HTML++ tests before changing source.

## Exact starting prompt

Implement Stage 4 of `docs/keyboard-peek/PLAN.md` only. Replace HTML++'s local keyboard state machine, pin state, and scroll routing with the commons engine and session. Register a high-priority provider for HTML annotation links that reuses HTML++'s existing `hover-link` preview renderer, and keep a lower-priority Markdown-link fallback for standalone compatibility. Use a disposable Obsidian profile and synthetic data only. Verify with HTML++ `npm run build`, `npm run test:browser`, and the focused `playwright.obsidian.config.ts` tests; verify the built root `main.js` fingerprint; run the checks selected by `node scripts/inventory.mjs impact`. Change Stage 3 commons behavior only if a real-Obsidian observation contradicts it, and record any change. Report each "Not verified" item in the Stage 3 handoff as verified or still open. Leave Stage 5 untouched.
