# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, clean tests (138 tests passing, 9 test files, lint clean, bundle/guardrails clean).
- visible-cursor: branch `commons-adoption`, UNCOMMITTED. Full build green (lint, 148 tests passing across 11 test files, tsc clean, esbuild minified). Adopted `forEachWindow` for click fence on all windows with cleanup on close/unload, `ownerWindow(view.dom)?.getSelection()`, `FlashScheduler` owner-window timers, `commons/workspace` `getActiveLeafInFocusedWindow`, and expanded hex/rgb parser. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Vault link `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor` verified with matching SHA-256.
- property-porter: branch `commons-adoption`, COMMITTED & PUSHED (`e010f0d`). Adopted `FileSuggestModal` and `commons` workspace/modal utilities. Full build green (lint, 144 tests, tsc, esbuild). Distribution artifacts copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter`.
- perplexity-saver: branch `commons-adoption`, COMMITTED and PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver` points directly to the repo; artifact verified with user and functional on desktop.
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, working tree clean. Full build green (lint, 386 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` → `C:\Users\scott\repos\next-tab-group`.

## Phase 3 progress

- [x] obsidian-visible-cursor: adoption complete on branch `commons-adoption`. Full build green (lint, 148 tests, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js`.
- [ ] page-color-prop
- [ ] obsidian-steady-links
- [ ] obsidian-file-palette
- [ ] obsidian-incremental-search
- [ ] obsidian-multi-tab
- [ ] link-hover-highlight

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### 1. ACTIVE IMMEDIATE TARGET: Phase 3 – page-color-prop adoption

Adopt commons per `docs/MIGRATING.md` and `docs/PLUGIN-FINDINGS.md`.
- Work in `C:\Users\scott\repos\page-color-prop` on branch `commons-adoption`.
- Vault link: check if `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop` is a junction/symlink or folder.
- Key tasks:
  1. Wire `commons` as `file:` dependency, tsconfig `paths`, vitest aliases (`node scripts/consumers.mjs use-local page-color-prop`).
  2. Pin `minAppVersion` 1.14.0 and `obsidian ~1.14.4` in `manifest.json` and `package.json`.
  3. Fix theme-class switching on `body` without `finally` (`settings.ts:1236-1254`, `link-color-service.ts:135`).
  4. Fix `openColorPickerAtElement` (`settings.ts:1261-1307`): restore element styles in `finally` if `showPicker()` throws; use owner-window frame/timer instead of main-window globals.
  5. Replace main-document observers with `forEachWindow` / `onEachDocument` so pop-out windows get styled (`main.ts:330-355, 620-627`, `link-decorator.ts:362-401`).
  6. Use `getTabHeaderEl` from `commons/internals` or workspace helper for tab-header styling.
  7. Validate hex/rgb input in `color-optimizer.ts`.
  8. Check declarative settings for dead `onChange` vs `setControlValue`.
  9. Add shared library stanza to `AGENTS.md`.
  10. Run full check (`node scripts/consumers.mjs check page-color-prop` and `npm test`).
2. **obsidian-steady-links** (will adopt commons file/heading/block suggest logic)
3. **obsidian-file-palette** (will adopt commons search engine)
4. **obsidian-incremental-search**
5. **obsidian-multi-tab**
6. **link-hover-highlight**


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
