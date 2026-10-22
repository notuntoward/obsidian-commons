# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, COMMITTED & PUSHED (`2e5146a`). Clean tests (138 tests passing, 9 test files, lint clean, bundle/guardrails clean). Added headless search engine (`searchItems`/`searchFiles`, `tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `pruneShortRuns`) and `FileSuggestModal` / `ItemSuggestModal` in `commons/modal`.
- property-porter: branch `commons-adoption`, COMMITTED & PUSHED (`e010f0d`). Adopted `FileSuggestModal` and `commons` workspace/modal utilities. Full build green (lint, 144 tests, tsc, esbuild). Distribution artifacts (`main.js`, `manifest.json`, `styles.css`) copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter`.
- perplexity-saver: branch `commons-adoption`, COMMITTED and PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver` points directly to the repo; artifact verified with user and functional on desktop.
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, working tree clean. Full build green (lint, 386 tests, tsc, esbuild). Vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` → `C:\Users\scott\repos\next-tab-group`.

## Phase 2 progress

- [x] `commons/os` `raiseWindow` — done and manually verified (minimized main window surfaces on Collect tabs; background Zotero trigger raises and unminimizes Obsidian).
- [x] NTG passes `raiseWindow` to `focusLeafAndWindow` — done, artifact rebuilt.
- [x] perplexity-saver: migration complete on branch `commons-adoption`, COMMITTED & PUSHED. Full build green (lint, 611 tests, tsc, esbuild). Artifact `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` rebuilt and confirmed working by user.
- [x] property-porter: migration complete on branch `commons-adoption`. Adopted `commons/workspace`, `commons/modal` (`FileSuggestModal`), and `commons/windows`. Full build green (lint, 144 tests, tsc, esbuild). Renamed clear command to `Clear properties clipboard`. Artifacts (`main.js`, `manifest.json`, `styles.css`) copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter`.
- [x] Commons file/item suggester & property-porter adoption complete.

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### 1. ACTIVE IMMEDIATE TARGET: Phase 3 – obsidian-visible-cursor adoption

Adopt commons per `docs/MIGRATING.md` and `docs/PLUGIN-FINDINGS.md`.
- Work in `C:\Users\scott\repos\obsidian-visible-cursor` on branch `commons-adoption`.
- Vault link: `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor` is a symbolic link to `C:\Users\scott\repos\obsidian-visible-cursor`.
- Key tasks:
  1. Wire `commons` as `file:` dependency, tsconfig `paths`, vitest aliases (`node scripts/consumers.mjs use-local obsidian-visible-cursor`).
  2. Fix bare `window.getSelection()` (`main.ts:124`), click-fence listeners and frames in popouts via `forEachWindow` / `window-open` (`main.ts:1186-1392`, `2884`), and `flashScheduler.ts` owner-window timers.
  3. Replace hex/rgb parser in `utils.ts:47-96` with `commons/color` (or clean up until Phase 4).
  4. Replace `getActiveLeafInFocusedWindow` fallback (`main.ts:2395-2459`) with `commons/workspace` `getActiveLeafInFocusedWindow`.
  5. Pin `minAppVersion` 1.14.0 and `obsidian ~1.14.4` in `manifest.json` and `package.json`.
  6. Check for dead per-control `onChange` in declarative settings.
  7. Run full check (`node scripts/consumers.mjs check obsidian-visible-cursor` and `npm test`).
2. **page-color-prop**
3. **obsidian-steady-links** (will adopt commons file/heading/block suggest logic)
4. **obsidian-file-palette** (will adopt commons search engine)
5. **obsidian-incremental-search**
6. **obsidian-multi-tab**
7. **link-hover-highlight**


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
