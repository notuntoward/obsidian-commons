# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, COMMITTED and PUSHED. `npm run check` green (111 tests). `commons/os` module complete with `raiseWindow`; `commons/workspace` expanded with `findLeafForFile` and `openFileInLeaf`.
- perplexity-saver: branch `commons-adoption`, COMMITTED and PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver` points directly to the repo; artifact verified with user and functional on desktop.
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, working tree clean. Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` → `C:\Users\scott\repos\next-tab-group`.
- Native-loader-safe Vite/Vitest configs (`import.meta.dirname`, `.mts` where the package is CommonJS) done in 12 repos.
- Post-migration roadmap item added: eliminate Python runtime from `commons/os` / `perplexity-saver` before Community Plugin submission (see `docs/CHECKLIST.md` under "Post-migration tasks").

## Phase 2 progress

- [x] `commons/os` `raiseWindow` — done and manually verified (minimized main window surfaces on Collect tabs; background Zotero trigger raises and unminimizes Obsidian).
- [x] NTG passes `raiseWindow` to `focusLeafAndWindow` — done, artifact rebuilt.
- [x] perplexity-saver: migration complete on branch `commons-adoption`, COMMITTED & PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Artifact `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` rebuilt and confirmed working by user.
- [ ] **Next: property-porter** migration (see Section B.4 and PLUGIN-FINDINGS). Note: property-porter's vault plugin folder is a real folder, not a junction; ask the user which checkout is live before building.

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### A. Phase 1b (done except as noted)

The NTG cleanup (Session 4) is done and verified; nothing in Phase 1b remains except the manual smoke test, `raiseWindow` (Section B), and the items for other plugins (Section C). Re-check any Phase 1b item against source before relying on it.

### B. Phase 2 (needs a stronger model; do not delegate to a small one)

Items 1, 2, and 3 are done (see Phase 2 progress above).

4. **property-porter** (ACTIVE TARGET for next session): adopt commons per `docs/MIGRATING.md` and `docs/PLUGIN-FINDINGS.md`.
   - Work in `C:\Users\scott\repos\obsidian-property-porter` on branch `commons-adoption`.
   - **Important vault check**: `C:\Users\scott\obsidian\Main\.obsidian\plugins\property-porter` is a REAL FOLDER, not a junction. Verify with the user which checkout is live before building/installing.
   - Specific tasks:
     1. Wire `commons` as `file:` dependency, add tsconfig `paths` and vitest aliases.
     2. Delete stripped copy of `getEditorLeafLocations` (`src/main.ts:314`), use `commons/workspace` navigation model (`buildNavigationModel` / `getEditorLeafLocations`).
     3. Replace `src/utils/modal.ts:146,163` with `commons/modal` (`getChooser`, `setSelectedItemSafely`), fixing the `setSelectedItem(i, true)` bug.
     4. Address bare delayed modal focus (`main.ts:695`) with owner-window timers (`setTimeoutIn`).
     5. Pin `minAppVersion` 1.14.0 and `obsidian ~1.14.4` in `manifest.json` and `package.json`.
     6. Adapt settings to Obsidian 1.14 declarative settings / `setControlValue` if applicable.
     7. Run full check (`node scripts/consumers.mjs check obsidian-property-porter` and `npm test`).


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
