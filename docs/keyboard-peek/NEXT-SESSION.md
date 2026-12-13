# Next Session: Stage 5 — Steady Links Markdown provider

## Where to start

- Stage 5 changes Steady Links, a sibling checkout: `C:\Users\scott\repos\obsidian-steady-links` (inventory path `../obsidian-steady-links`, branch `commons-adoption` — verify with `git branch --show-current`). Read and edit its files through the shell, not the workspace file tools, per the global sibling-repository rule.
- Commons changes for Stage 5 are not expected. If the Steady Links work exposes a commons gap, stop and report it before changing commons.
- Stage 4 is committed and pushed: commons `e21526b` ("Open the preview target from pinned peek sessions", on top of `c79ebce`) and HTML++ `efa25dd` ("Open preview targets from keyboard peeks"), both on `commons-adoption`. Clean trees. Stage 5 does not require changing either; leave them alone unless a real gap shows up.
- Start with `git status` and `git log --oneline -3` in the Steady Links checkout. Require `commons-adoption` there.

## Read first

1. `AGENTS.md` (commons) and the Steady Links `AGENTS.md` in its checkout
2. `docs/HANDOFF.md`
3. `docs/CHECKLIST.md`
4. `docs/PLAN.md`, Stage 5 and the shared architecture invariants
5. `docs/keyboard-peek/PLAN.md`, Stage 5 only, and the "Tracking and end-of-stage rules" section
6. `docs/keyboard-peek/CHECKLIST.md`
7. `docs/keyboard-peek/HANDOFF.md`, especially the Stage 4 entry
8. HTML++ `src/view/keyboard-preview.ts` (HTML++'s Markdown fallback provider, priority 10) as the reference consumer of `commons/keyboard-peek`
9. Steady Links link handling (link detection, `keepLinksSteady`, Source and Live Preview handling); find its link-opening entry points first

## Current state

- Stage 4 (HTML++ provider migration) is complete and host-verified on 2026-12-13. HTML++ registers a `-10` HTML-annotation provider and a `10` Markdown fallback; both open peeks through `commons/keyboard-peek` sessions over the existing `hover-link` renderer.
- HTML++'s Markdown fallback must remain usable when Steady Links is not installed. When Steady Links is loaded, its provider must claim Markdown links first (give it priority below 10, e.g. 0).
- Since Stage 4's follow-up (`e21526b`/`efa25dd`), a session can own an open action: `PreviewSessionOptions.openTarget(newLeaf)` plus `session.open(newLeaf)` and `canOpen`. While pinned, plain Enter opens in the current tab and Mod+Enter opens a new tab; the hint pill shows `[up-down] [enter] Esc` as two lucide icons. Steady Links should pass `openTarget` so its pinned Markdown previews get the same Enter/Mod+Enter behavior; do not reimplement it. Focus moving into the popover chrome no longer closes the preview, so a header button is clickable while pinned.

## First action

Re-read the Stage 5 exit criteria in `docs/keyboard-peek/PLAN.md`. Run `node ../obsidian-commons/scripts/inventory.mjs impact` in the Steady Links checkout before any source edit. Write failing unit tests for cursor/link detection before changing source, then implement the provider.

## Exact starting prompt

Implement Stage 5 of `docs/keyboard-peek/PLAN.md` only, reading `C:\Users\scott\repos\obsidian-commons\docs\keyboard-peek\NEXT-SESSION.md` first. Work in the Steady Links checkout at `C:\Users\scott\repos\obsidian-steady-links` on `commons-adoption`, and use commons only as the consumed library. Register an independent Markdown-link provider (wikilinks and Markdown file links, including heading and block subpaths, Source and Live Preview) with priority below HTML++'s Markdown fallback (priority 10) so Steady Links owns Markdown links when both plugins are installed. Keep the provider independent of `keepLinksSteady`; that setting must not be changed and must not gate previews. Exclude embeds and external URLs. Do not claim PDF support. Write failing unit tests first (link detection, alias/heading/block forms, exclusion rules), then implement. Verify with Steady Links' configured check/unit/browser suites, run `node ../obsidian-commons/scripts/inventory.mjs impact` and its required checks, and verify any runtime bundle per the Steady Links AGENTS.md. Use a disposable Obsidian profile with synthetic notes only; test Steady Links alone with Keep Links Steady on and off in Source and Live Preview, and together with HTML++ to confirm exactly one preview opens per target. Do not change commons. Do not commit, push, or tag unless I ask. Reuse commons' `openTarget`/`session.open` for Enter/Mod+Enter rather than adding local key handling. Record the Stage 3 focus-loss decision as still in effect (option A). End with the Stage 5 end-of-stage user step from `PLAN.md`: the decision on whether the keyboard preview is on by default, and the suggested manual test on my Steady Links setup. Leave Stage 6 untouched.
