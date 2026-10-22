# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, clean tests (146 tests passing across 10 test files, lint clean, bundle/guardrails clean, committed & pushed at `4363609`).
- obsidian-incremental-search: branch `commons-adoption`. Full build green (lint clean, 357 tests across 15 test files, tsc clean, esbuild production bundle clean). Adopted `commons/windows` (`forEachWindow`, `ownerWindow`, `setTimeoutIn`, `requestFrameIn`) and `commons/workspace` (`isLeafDetached`, `focusLeafAndWindow`). Scoped callouts, tables, suggestions, colors, and PDF controller to ownerDocument/ownerWindow. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-incremental-search\main.js` via vault symlink (matching SHA-256 `396ee05c0691276f7e65d7f49b11984da9a115ef4a962f4d4bb8b86a504974c1`).
- obsidian-file-palette: branch `commons-adoption`, COMMITTED & PUSHED at `aee699f`. Full build green (lint clean, 132 tests across 2 test files, tsc clean, esbuild production bundle clean). Adopted `commons/search` and `commons/color` (`applyFilePageColor`). Scoped link copy actions to ownerWindow, targeted active window file explorer leaf, and replaced bare navigation timers with `setTimeoutIn`. Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` via vault junction.
- page-color-prop: branch `commons-adoption`, COMMITTED & PUSHED at `39d2110`. Full build green (lint clean, 89 tests passing across 4 test files, tsc clean, esbuild clean). Exposed public `getFileColor` and `applyFileColor` methods, and added `.file-palette-suggestion-name` and `.has-page-color` to container selectors and styles. Distribution artifacts copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop\main.js` and `styles.css`.
- obsidian-steady-links: branch `commons-adoption`, COMMITTED & PUSHED (`bb3bdb5`). Full build green (lint, 1228 tests across 26 test files, tsc clean, esbuild minified). Adopted `commons/workspace` `getEditorLeafLocations`, `commons/windows` `setTimeoutIn`, `requestFrameIn`, `readClipboardIn`, `writeClipboardIn`, `ownerWindow`. Scoped `FileSuggest.ts` and `suggestionLogic.ts` suggestion queries and `EditLinkModal.ts` activeElement/clipboard to ownerDocument/ownerWindow. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links\main.js` via vault symlink (matching SHA-256).
- visible-cursor: branch `commons-adoption`, COMMITTED & PUSHED (`ea3b5b3`). Full build green (lint, 148 tests passing across 11 test files, tsc clean, esbuild minified). Adopted `forEachWindow` for click fence on all windows with cleanup on close/unload, `ownerWindow(view.dom)?.getSelection()`, `FlashScheduler` owner-window timers, `commons/workspace` `getActiveLeafInFocusedWindow`, and expanded hex/rgb parser. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Vault link `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor` verified with matching SHA-256.
- property-porter: branch `commons-adoption`, COMMITTED & PUSHED (`e010f0d`). Adopted `FileSuggestModal` and `commons` workspace/modal utilities. Full build green (lint, 144 tests, tsc, esbuild). Distribution artifacts copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter`.
- perplexity-saver: branch `commons-adoption`, COMMITTED and PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver` points directly to the repo; artifact verified with user and functional on desktop.
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, working tree clean. Full build green (lint, 386 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` → `C:\Users\scott\repos\next-tab-group`.

## Phase 3 progress

- [x] obsidian-visible-cursor: adoption complete on branch `commons-adoption`. Full build green (lint, 148 tests, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js`.
- [x] page-color-prop: adoption complete on branch `commons-adoption`. Full build green (lint, 89 tests, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop\main.js`.
- [x] obsidian-steady-links: adoption complete on branch `commons-adoption`. Full build green (lint, 1228 tests across 26 test files, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links\main.js`.
- [x] obsidian-file-palette: adoption complete on branch `commons-adoption`. Full build green (lint, 132 tests across 2 test files, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`.
- [x] obsidian-incremental-search: adoption complete on branch `commons-adoption`. Full build green (lint, 357 tests across 15 test files, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-incremental-search\main.js`.
- [x] obsidian-multi-tab: adoption complete on branch `commons-adoption`. Full build green (24 tests across 6 test files, tsc clean, esbuild production bundle clean). Runtime artifact verified at `C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab\main.js`.
- [x] ~~link-hover-highlight~~: folder deleted; no longer a consumer of commons. All Phase 3 consumer plugin migrations are complete!
- [x] obsidian-plugin-template: wired commons via `node scripts/consumers.mjs use-local obsidian-plugin-template`. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Configured tsconfig `moduleResolution: bundler` with `paths: { "obsidian": ["./node_modules/obsidian"] }`. Converted Vitest config to `.mts` native ESM with `environment: 'jsdom'`, aliasing `obsidian` to `tests/__mocks__/obsidian.ts` which re-exports `commons/testing/obsidian-mock`. Added constructible `App`, `TFolder`, and `getSettingDefinitions` stubs to commons mock. Implemented Obsidian 1.14 declarative settings example in `src/main.ts` (`TemplateSettingTab` with `getSettingDefinitions` and `setControlValue`). Added regression unit tests in `tests/main.test.ts`. Full check green (`node scripts/consumers.mjs check obsidian-plugin-template` PASS). Committed on `main` (`e9043ff`).

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### 1. ACTIVE IMMEDIATE TARGET: Phase 4 – commons/color

- Inventory the color implementations side by side (page-color-prop, obsidian-visible-cursor, obsidian-incremental-search, next-tab-group active-tab colors).
- Design and implement unified `commons/color` API (parse, format, contrast, light/dark pair, theme detection, CSS var resolution, native picker).
- Tests first (short hex, alpha, rgb with %, hsl, oklab/oklch, malformed input).
- Migrate consumer plugins to use unified `commons/color`.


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
