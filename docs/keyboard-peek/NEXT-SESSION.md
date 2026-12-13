# Next Session: Stage 9 — Cross-plugin matrix and release readiness

Stages 1-8 are complete in code and verified. Stage 8's manual checks (HTML++ Stage 4 checks, Stage 7 real-app pop-out check, Stage 8 real-vault check) are confirmed by the user and checked off in `CHECKLIST.md`. Start Stage 9 from `PLAN.md` ("Stage 9"); read `HANDOFF.md` ("Current state" entries, newest first) for the evidence and limitations.

## Published state (2026-12-13, branch `commons-adoption` in every repo)

- obsidian-commons: `38b9d3f` (pre-existing design doc), `381fe85` link syntax, `7c95d5d` native hover and editor helpers, plus the docs commit that added this file.
- obsidian-watchword: `e70d30a` keyboard peeks for timestamps and screenshots.
- obsidian-html-plus-plus: `6d5012c` commons native hover previews for peeks.
- obsidian-steady-links: `b9131fb` commons link syntax and native hover previews.

Use original checkouts in `C:\Users\scott\repos`. Authorization to commit and push was given for this stage's changes only; for any later change, commit and push only when asked.

## What Stage 9 must do

- Run the focused combination matrix from `PLAN.md` Stage 9 in disposable profiles: each consumer alone, each pair, all three together, supported PDF modes, Emacs, main and pop-out windows, Source and Live Preview, unload/reload order, hotkey-policy registration, and native behavior outside an active preview. Use the existing harness in `obsidian-html-plus-plus/tests/obsidian-app/` (`launchObsidian` options: `steadyLinksRepo`, `watchwordRepo`, `emacsTextEditorRepo`, and others). Do not use the real vault.
- Confirm no cross-plugin imports, duplicate provider ownership, stale listeners or wrappers, or leaked pins.
- Run `node scripts/inventory.mjs impact` and the required consumer checks; rebuild and fingerprint each changed runtime artifact. Do not run `check all` or `release-check` unless the user asks.

## Decisions the user must make (do not decide these for them)

- Snapshot-preview console noise in HTML++ (options (a)-(d) in `PLAN.md` Stage 9). Verify on a disposable profile first: CSS animations in snapshots, the `element.animate` flashes in `html-view.ts`, the find outline in `find-markers.ts`, and embedded-iframe layout.
- Release: tagging, flipping `file:` dependencies, or publishing needs separate authorization under the root release gate. The pinned-version backlog in `AGENTS.md` lists the consumers and tests that will need pinning.

## Known gaps and cautions carried forward

- Watchword's own `README.md` does not yet document the new Mod-hold peeks for timestamps and screenshots. Offer that update; do not make it without a request.
- `findFromDOM` remains in Watchword's note-insertion, transcript-protection and timeline code, and in HTML++'s mouse-hover path (`hover-preview.ts`). These are not peek anchors. A shared `editorViewOf(element)` helper in commons would cover them; it is a separate change.
- The commons lockfile was updated with `npm install`, not `npm ci`, per commons `AGENTS.md`. Do not run `npm ci` locally on Windows (EPERM risk with esbuild).
- The disposable specs hard-code sibling checkout paths (`C:/Users/scott/repos/...`), like the existing Steady Links and Emacs paths. They are local-only by design.
- Reading-view peeks are unsupported by every provider. Bare timestamps are covered by the timestamp provider in Source and Live Preview only.

## Stage 10 (after Stage 9)

Stage 10 starts from `PLAN.md` "Stage 10" and the Stage 10 starting points in `HANDOFF.md`. It now includes variable zoom of the PDF view around the linked highlight, using the zoom and focus techniques in `obsidian-incremental-search` and HTML++'s preview zoom, without changing PDF++ settings or saved view state. Keep the native mouse and keyboard previews as the default until the user decides.
