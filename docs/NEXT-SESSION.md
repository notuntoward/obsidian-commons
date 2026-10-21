# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, all work UNCOMMITTED. `npm run check` green (102 tests). `commons/os` module complete with `raiseWindow`.
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, all later work UNCOMMITTED. Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` → `C:\Users\scott\repos\next-tab-group`; build there, never in a worktree. Last artifact built this session; fingerprint `getBrowserWindowViaOwnContext` present in `main.js`.
- Native-loader-safe Vite/Vitest configs (`import.meta.dirname`, `.mts` where the package is CommonJS) done in 12 repos, all uncommitted. Config-only; no plugin runtime code changed.
- Nothing has been merged, pushed, or tagged. Do not commit, merge, push, or tag unless the user asks.

## Phase 2 progress

- [x] `commons/os` `raiseWindow` — done and manually verified (minimized main window surfaces on Collect tabs).
- [x] NTG passes `raiseWindow` to `focusLeafAndWindow` — done, artifact rebuilt.
- [ ] **Next: perplexity-saver** migration (see Section B.3 and PLUGIN-FINDINGS). Check vault junction before building.

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### A. Phase 1b (done except as noted)

The NTG cleanup (Session 4) is done and verified; nothing in Phase 1b remains except the manual smoke test, `raiseWindow` (Section B), and the items for other plugins (Section C). Re-check any Phase 1b item against source before relying on it.

### B. Phase 2 (needs a stronger model; do not delegate to a small one)

Items 1 and 2 are done (see Phase 2 progress above).

3. **perplexity-saver** (next item): adopt commons, per `docs/MIGRATING.md` and `docs/PLUGIN-FINDINGS.md`. Branch `commons-adoption` in that repo. Check vault junction first (`C:\Users\scott\obsidian\Main\.obsidian\plugins\perplexity-saver` per PLUGIN-FINDINGS). Fixes to land: delete the copied `getWindowForLeaf`/`focusLeafAndWindow`, wire `raiseWindow` into its `focusLeafAndWindow` call, fix `restorePreviousLeaf` to focus its window, safe `setSelectedItem` in `jump.ts`, owner-window timers/clipboard, 1.14 settings pin. Do these all in one sitting.
4. property-porter: next sitting after perplexity-saver. Note: property-porter's vault plugin folder is a real folder, not a junction; ask the user which checkout is live before building.

### C. Cross-cutting items still open for the other plugins

Tracked in `CHECKLIST.md`. Pins: `minAppVersion` 1.14.0 and `obsidian ~1.14.4`. Dead per-control `onChange` in incremental-search and visible-cursor (1.14 removed it; use `setControlValue`). Recency in perplexity-saver and the rest. Do these inside each plugin's own migration, not as a drive-by.

## Rules that bit before

- Never use bare `document`, `window`, `navigator` for focus, `activeElement`, timers, frames, listeners, or clipboard. Derive from an element, event, leaf, or parameter.
- `commons` is the only place that reads undocumented Obsidian fields. If commons lacks something, change commons (test first, `npm run check`, then the consumer's full check).
- Use `npm install`, never `npm ci`, locally (EPERM on Windows).
- Vitest and tests in jsdom do not track focus in a second document; stub `activeElement`, `activeWindow`, `activeDocument`.
- Verify the runtime artifact: build in the vault-linked checkout, check a unique string literal in `main.js` (not identifier names; minified), and state the full path.
- Commit messages: message file plus `git commit -F`, one physical line per paragraph and bullet, never `--no-verify`.
- Before stopping: tick the checklist, add a `HANDOFF.md` entry (newest first), and tell the user what they must do.

## Model guidance

Section A needs no more code. Section B and each plugin migration should use a frontier model.
