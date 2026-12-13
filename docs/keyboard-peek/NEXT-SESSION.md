# Next Session: Stage 4 — HTML++ provider migration

## Where to start

- Stage 4 changes HTML++, which is a sibling checkout: `C:\Users\scott\repos\obsidian-html-plus-plus` (inventory path `../obsidian-html-plus-plus`, branch `commons-adoption`). Read and edit its files through the shell, not the workspace file tools, per the global sibling-repository rule.
- Commons changes for Stage 4 are not expected. If the HTML++ work exposes a commons gap, stop and report it before changing commons.
- Start with `git status` and `git log --oneline -3` in both checkouts. Commons is on `commons-adoption`. Stage 1 is `0ca8f13`, Stage 2 is `a6f647c`, Stage 3 is `bf98f8e`, and a docs-only plan commit follows Stage 3.

## Read first

1. `AGENTS.md` (commons) and the HTML++ `AGENTS.md` in its checkout
2. `docs/HANDOFF.md`
3. `docs/CHECKLIST.md`
4. `docs/PLAN.md`, Stage 4 and shared architecture invariants
5. `docs/keyboard-peek/PLAN.md`, Stage 4 only, and its "End-of-stage user step" rule in "Tracking and end-of-stage rules"
6. `docs/keyboard-peek/CHECKLIST.md`
7. `docs/keyboard-peek/HANDOFF.md`, especially "Stage 3" and "Not verified"
8. `src/keyboard-peek/` (commons, Stages 2 and 3): `registerKeyboardPeekProvider`, `createHoverPopoverSession`, `findScrollSurface`, `scrollActionFor`
9. HTML++ `src/view/keyboard-preview.ts` (local peek engine) and its `hover-link` renderer

## Current state

- Stages 1 to 3 are complete in commons and pushed to `origin/commons-adoption`. Stage 3 is `bf98f8e`.
- Commons provides the engine, the hover-popover session adapter, and scroll routing. All of it is verified with jsdom only.
- HTML++ still runs its local peek engine. Stage 4 replaces it.
- Open USER decision (Stage 3): what happens when focus leaves a pinned preview. A is built and is the default; Stage 4 proceeds with A unless the user chooses B. See `PLAN.md` Stage 3.

## First action

Re-read the Stage 4 exit criteria in `docs/keyboard-peek/PLAN.md`. Run `node scripts/inventory.mjs impact` in commons and in HTML++ before any source edit. Verify each open item in the Stage 3 "Not verified" list against a disposable Obsidian profile with synthetic data, and write failing HTML++ tests before changing source.

## Exact starting prompt

Implement Stage 4 of `docs/keyboard-peek/PLAN.md` only, reading `C:\Users\scott\repos\obsidian-commons\docs\keyboard-peek\NEXT-SESSION.md` first. Work in the HTML++ checkout at `C:\Users\scott\repos\obsidian-html-plus-plus` on `commons-adoption`, and use commons only as the consumed library. Replace HTML++'s local keyboard state machine, pin state, and scroll routing with the commons engine and session. Register a high-priority provider for HTML annotation links that reuses HTML++'s existing `hover-link` renderer, and keep a lower-priority Markdown-link fallback for standalone compatibility. Use a disposable Obsidian profile and synthetic data only. Verify with HTML++ `npm run build`, `npm run test:browser`, and the focused `playwright.obsidian.config.ts` tests; verify the built root `main.js` fingerprint; run the checks selected by `node scripts/inventory.mjs impact`. Change commons behavior only if a real-Obsidian observation contradicts Stage 3, and record any change. Do not commit, push, or tag unless I ask. Report each "Not verified" item in the commons Stage 3 handoff as verified or still open. End with the Stage 4 end-of-stage user step from `PLAN.md`: the suggested manual test on my HTML++ setup. Leave Stage 5 untouched.
