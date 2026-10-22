# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, clean tests (138 tests passing, 9 test files, lint clean, bundle/guardrails clean, committed at `9a2be64`).
- obsidian-file-palette: branch `commons-adoption`, COMMITTED at `147868e`. Full build green (lint, 131 tests across 2 test files, tsc clean, esbuild production minified). Adopted `commons/search` (`tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `mergeRanges`, `findLiteralRanges`, `MatchQuality`). Scoped `copySelectedLink` to ownerWindow and `writeClipboardIn`. Scoped file explorer leaf selection to active window (excluding detached leaves) and focused via `focusLeafAndWindow`. Replaced bare navigation timers with `setTimeoutIn` and cancellation on close. Hardened `window-close` listener to check document and window equality. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` via vault junction (matching SHA-256 `fc006aae6d0f2f0ffa69ca7eea71efdc20395e768433343c4c5e8c4a89f4b9fd`).
- obsidian-steady-links: branch `commons-adoption`, COMMITTED & PUSHED (`bb3bdb5`). Full build green (lint, 1228 tests across 26 test files, tsc clean, esbuild minified). Adopted `commons/workspace` `getEditorLeafLocations`, `commons/windows` `setTimeoutIn`, `requestFrameIn`, `readClipboardIn`, `writeClipboardIn`, `ownerWindow`. Scoped `FileSuggest.ts` and `suggestionLogic.ts` suggestion queries and `EditLinkModal.ts` activeElement/clipboard to ownerDocument/ownerWindow. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links\main.js` via vault symlink (matching SHA-256).
- page-color-prop: branch `commons-adoption`, COMMITTED & PUSHED (`2f5f71c`). Full build green (lint, 87 tests passing across 4 test files, tsc clean, esbuild minified). Adopted `commons/internals` `getTabHeaderEl`, `commons/windows` `forEachWindow`, `requestFrameIn`, `ownerWindow`, `commons/workspace` `getOpenWindows`. Fixed `computeColorFromThemeVarsForTheme` and `readThemeCssVar` theme class restoration with `try...finally`, `openColorPickerAtElement` style restore in `finally` and owner-window animation frames, `ColorMath.hexToRgb` input validation (3/4/6/8-digit and functional rgb), multi-window style cleanup across all open windows, declarative settings `getControlValue`/`setControlValue` on `PageColorPropSettingTab`, and fixed deferred metadata cache poisoning + `metadataCache.on('resolved')` re-indexing for file navigator and tab headers. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Distribution artifacts copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop` (matching SHA-256).
- visible-cursor: branch `commons-adoption`, UNCOMMITTED. Full build green (lint, 148 tests passing across 11 test files, tsc clean, esbuild minified). Adopted `forEachWindow` for click fence on all windows with cleanup on close/unload, `ownerWindow(view.dom)?.getSelection()`, `FlashScheduler` owner-window timers, `commons/workspace` `getActiveLeafInFocusedWindow`, and expanded hex/rgb parser. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Vault link `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor` verified with matching SHA-256.
- property-porter: branch `commons-adoption`, COMMITTED & PUSHED (`e010f0d`). Adopted `FileSuggestModal` and `commons` workspace/modal utilities. Full build green (lint, 144 tests, tsc, esbuild). Distribution artifacts copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter`.
- perplexity-saver: branch `commons-adoption`, COMMITTED and PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver` points directly to the repo; artifact verified with user and functional on desktop.
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, working tree clean. Full build green (lint, 386 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` → `C:\Users\scott\repos\next-tab-group`.

## Phase 3 progress

- [x] obsidian-visible-cursor: adoption complete on branch `commons-adoption`. Full build green (lint, 148 tests, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js`.
- [x] page-color-prop: adoption complete on branch `commons-adoption`. Full build green (lint, 84 tests, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop\main.js`.
- [x] obsidian-steady-links: adoption complete on branch `commons-adoption`. Full build green (lint, 1228 tests across 26 test files, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links\main.js`.
- [x] obsidian-file-palette: adoption complete on branch `commons-adoption`. Full build green (lint, 131 tests across 2 test files, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`.
- [ ] obsidian-incremental-search
- [ ] obsidian-multi-tab
- [ ] link-hover-highlight

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### 1. ACTIVE IMMEDIATE TARGET: Phase 3 – obsidian-incremental-search adoption

Adopt commons per `docs/MIGRATING.md` and `docs/PLUGIN-FINDINGS.md`.
- Work in `C:\Users\scott\repos\obsidian-incremental-search` on branch `commons-adoption`.
- Vault link: check if `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-incremental-search` is a junction/symlink or folder.
- Key tasks:
  1. Wire `commons` as `file:` dependency, tsconfig `paths`, vitest aliases (`node scripts/consumers.mjs use-local obsidian-incremental-search`).
  2. Pin `minAppVersion` 1.14.0 and `obsidian ~1.14.4` in `manifest.json` and `package.json`.
  3. Replace bare `document` queries and listeners (`session.ts`, `modal.ts`, `adaptive-highlight.ts`, `colors.ts`, `pdf-match-controller.ts`) with owner-window/owner-document equivalents and `commons/windows` `forEachWindow` / `onEachDocument`.
  4. Guard remembered interacted leaf against detachment and ensure proper owning-window focus (`commons/workspace` `isLeafDetached`, `getWindowForLeaf`, `focusLeafAndWindow`).
  5. Check Obsidian 1.14 declarative settings for dead per-control `onChange` handlers (use `setControlValue`).
  6. Add shared library stanza to `AGENTS.md`.
  7. Run full check (`node scripts/consumers.mjs check obsidian-incremental-search` and `npm test`).
2. **obsidian-multi-tab**
3. **link-hover-highlight**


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
