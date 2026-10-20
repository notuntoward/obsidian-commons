# Next session: instructions for the AI

Start in `C:\Users\scott\repos\obsidian-commons`. Paste this to the new session: "Read `docs/NEXT-SESSION.md` and follow it."

## Read first, in order

1. `AGENTS.md` (this repo) and the global rule "Obsidian shared library (`commons`)".
2. `docs/HANDOFF.md` (newest entries first).
3. `docs/CHECKLIST.md`: Phase 1b first, then Phase 2.
4. `docs/PLAN.md`, `docs/MIGRATING.md`, `docs/PLUGIN-FINDINGS.md`.
5. Each target repo's own `AGENTS.md` before editing it.

## State at handoff

- commons: `main`, Phase 1 library changes and the Vite config fix are UNCOMMITTED. `npm run check` is green (86 tests).
- next-tab-group (NTG): branch `commons-adoption`, checkpoint commit `a4ef814`, later work UNCOMMITTED. The vault junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` points at `C:\Users\scott\repos\next-tab-group`; build there, never in a worktree.
- Native-loader-safe Vite/Vitest configs (`import.meta.dirname`, `.mts` where the package is CommonJS) are done in 12 repos, all uncommitted. They are config-only; no plugin runtime code changed.
- Nothing has been merged, pushed, or tagged. Do not commit, merge, push, or tag unless the user asks.

## What the user has not done

The manual Obsidian smoke test (checklist Phase 1). Do not tick it. Ask the user to reload Obsidian and check: active-tab colors on the main window, a pop-out opened later, and a pop-out restored at startup; closing a pop-out; disabling the plugin clears the colors; pop-out focus; Collect tabs; Switch window labels and numbering; the dedupe confirmation direction text in a real split.

## Work, in order

Take one item per sitting unless told otherwise. Tests first (they must fail), then the code. Normalize edited files to the repo's line-ending policy (commons and NTG: LF).

### A. Phase 1b (done except as noted)

The NTG cleanup (Session 4) is done and verified; nothing in Phase 1b remains except the manual smoke test, `raiseWindow` (Section B), and the items for other plugins (Section C). Re-check any Phase 1b item against source before relying on it.

### B. Phase 2 (needs a stronger model; do not delegate to a small one)

1. `commons/os`: port `focusObsidianWindow` from perplexity-saver (`src/litNote/litNoteServer.ts:457-696`) as `raiseWindow(win)`. Fix while porting: restore the window title in `finally`; Win32 `argtypes`/`restype` for 64-bit handles; raise the target pop-out, not the whole app, on macOS/Linux; avoid the Python dependency if a native route exists. Desktop-only, its own sub-path export `commons/os`, isolated by `tests/bundle.test.ts`, tested with stubbed Electron. Windows foreground-lock behavior cannot be proven by unit tests: say so and ask the user for a manual check.
2. NTG passes `raiseWindow` to `focusLeafAndWindow(app, leaf, { raiseWindow })`.
3. perplexity-saver then property-porter, per `docs/MIGRATING.md` and `docs/PLUGIN-FINDINGS.md`. One plugin per sitting, on its own branch, in its vault-linked checkout (check the junction first). Note: property-porter's vault plugin folder is a real folder, not this repo; ask the user which checkout is live before building.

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
