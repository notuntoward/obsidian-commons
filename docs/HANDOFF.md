# Handoff log

Newest entry first. Every session adds one entry before it stops: what was done,
decisions, surprises, the exact next step, and anything the user must do. Start a
new session by reading the top entries.

---

## 2026-10-20 - Session 5: Phase 2 – commons/os raiseWindow + NTG wired (frontier)

**Done** (commons `main` UNCOMMITTED; next-tab-group `commons-adoption` UNCOMMITTED)

- `commons/os`: new module `src/os/raise-window.ts` + `index.ts`. Exports `raiseWindow(win)`. Bugs from the original fixed: window title restored in `finally`; Python/ctypes dependency eliminated (BrowserWindow.focus() via @electron/remote goes to the Electron main process, which holds the Windows foreground token — no OS shell-out needed); per-window BrowserWindow lookup raises the correct pop-out; `Buffer` type not used. `package.json` exports `./os`; `typesVersions` updated. `tests/bundle.test.ts` gets a desktop-only bundle assertion.
- Fix (same session): minimized-window raise was broken. Title-marker probe fails for throttled Chromium renderers; bounds fail at (-32000,-32000). Primary strategy is now `win.__electronRemote.getCurrentWindow()` / `win.require('@electron/remote').getCurrentWindow()` on the target window's own properties — returns that window's BrowserWindow regardless of minimized state. Title-marker scan kept as fallback for windows with no own require. 15 tests, all green. Commons `npm run check` green: 102 tests.
- NTG `main.ts`: imports `raiseWindow` from `commons/os`; `focusLeafAndWindow` wrapper passes `{ raiseWindow }`. NTG full build green: lint, 386 tests, tsc, esbuild. Artifact `C:\Users\scott\repos\next-tab-group\main.js` rebuilt (fingerprints `getBrowserWindowViaOwnContext` and `__commons_foc_` present).

**Decisions**
- No Python / no shell-out: `BrowserWindow.focus()` from the main process is the cross-platform equivalent of the Win32 foreground-lock bypass.
- `Buffer` type replaced with an inline structural type so `commons/os` stays compatible with tsconfig configs that don't include `@types/node`.
- Own-context lookup (`win.require`) is the primary strategy because it works for minimized windows; the title-marker scan is a fallback.

**Manually verified**: minimized main window surfaces on Collect tabs. No further manual check needed for this item.

**Next step**: Phase 2 item 3 — perplexity-saver adoption (branch `commons-adoption` in that repo; check the vault junction first per PLUGIN-FINDINGS). One plugin per sitting.


## 2026-10-20 - Session 4: next-tab-group residual cleanup (Phase 1b), awaiting manual check

**Done** (next-tab-group `commons-adoption`, UNCOMMITTED; commons unchanged)

- Main-window comparisons now use the model's `isMainWindow` or a passed-in window; bare timers/frames and DOM/focus globals in `main.ts`, `collect-tabs-modal.ts`, and `diagnostics.ts` use the owning window; `getMainWindow` returns `Window | undefined` with safe callers (no `{} as Window`); the `focusLeafAndWindow` doc no longer claims OS-level focus.
- NTG `eslint.config.mjs` bans bare `document`/`window`/`navigator`/`localStorage` and bare window timers/frames in `main.ts` and `src/**`; `tests/architecture-guardrails.test.ts` has a static guard (no exceptions) proven to fail on a mutant. Diagnostics heartbeat deliberately uses the explicitly resolved main window and logs `Diagnostics unavailable: main window could not be resolved` when none exists.
- Verified: NTG `npm run build` (lint, 386 tests, tsc, esbuild) and `npm run test:typecheck`. Artifact `C:\Users\scott\repos\next-tab-group\main.js` (built 15:58, identical SHA-256 through the vault junction, fingerprint present). +8 tests; six failed before the fixes.

**Still open**: manual Obsidian smoke test (also: modal focus and timers with the main window hidden, diagnostics visibility); `raiseWindow` from `commons/os` (Phase 2); other plugins' pins, recency, and settings checks; NTG `main.ts` extraction only if a second plugin needs it. Instructions for the next session: `docs/NEXT-SESSION.md`.
## 2026-10-20 - Session 3: native-compatible Vite/Vitest configs

**Done**

- Replaced config-level `__dirname` with `import.meta.dirname`. CommonJS-package configs now use explicit `.mts` extensions; already-ESM commons and multi-properties retain `.ts`. Fixed the template, file-palette, incremental-search, multi-properties, perplexity-saver, property-porter, steady-links, visible-cursor (both Vite and Vitest), and page-color-prop. Commons and next-tab-group include the earlier fixes; next-tab-group's tsconfig filename references are now corrected too.
- Updated direct filename references and retained config typechecking after renames. No dependency, plugin-runtime, vault-link, or production-artifact changes; existing unrelated work remains untouched. All changes remain uncommitted.
- Verified native config loading and aliases (multi-properties uses native Node import because its installed Vite is older). Lint and typechecks passed in the affected repositories; multi-properties has no lint script, so its edited config was linted directly. Unit tests passed: commons 86, file-palette 73, incremental-search 344, multi-properties 31 (1 skipped), perplexity-saver 617, property-porter 142, steady-links 1222, visible-cursor 139, page-color-prop 76. Next-tab-group's earlier build passed 378 tests; lint and test typecheck passed again after its filename-reference updates. The template's unchanged test glob matches no files, so `test:run` exits 1 for no tests; its native loader, lint, and typecheck pass. No native-loader warnings appeared in those runs.

**Not run**: browser/E2E checks and production builds (test/build-config-only edits do not change the runtime bundle). Phase 1's real-Obsidian smoke test remains pending; this config fix does not satisfy it.

**Next step**: review/commit only when requested; continue the Phase 1 manual gate below. No Obsidian reload is required for these config changes.

## 2026-10-20 - Session 2: next-tab-group Phase 1 code complete, awaiting manual check (Kilo, kilo-auto/frontier)

**Done** (next-tab-group `commons-adoption`, after checkpoint `a4ef814`; UNCOMMITTED)

- `TabGroupInfo`/`TabInfo`/`WindowInfo` built from `buildTabGroups`/`buildTabEntries`/`buildWindowEntries` (plugin keeps labels and recency-then-label sorting); `LeafRecency` replaces `leafLastActive`/`pruneLeafLastActive`/`compareRecency`; `TabGroup.direction` replaces `relativePosition`/`getTabGroupRect`; active-tab colors use `forEachWindow` (main, existing and later pop-outs, close, unload).
- `main.ts` has no `iterateAllLeaves`/`iterateRootLeaves`/`getContainer()`/`.detached` code (two doc comments mention the names). 28 NTG tests that duplicated commons coverage were removed after equivalent commons tests were added; delegation guardrails kept. Plugin AGENTS rule 12 rewritten.
- Commons additions (record): `getWindowContainerEl(leaf)` in `internals.ts`; type-only generics `TabEntry<G>`/`WindowEntry<G>`/`NavigationModel<G>` and builder return types preserving a decorated group type; `MockPlugin.onunload()`/`unload()` in the test kit; guardrail now forbids `.getContainer` outside `internals.ts`; +15 commons tests.
- Verified: commons `npm run check` (86 tests), NTG `npm run build` (lint, 378 tests, tsc, esbuild). Artifact `C:\Users\scott\repos\next-tab-group\main.js` (built 15:00, identical SHA-256 through the vault junction, fingerprint `commons/forEachWindow: setup failed` present).

**Decisions / surprises**

- commons marks every window holding a main-area leaf as main, where NTG marked only the first; one dedupe test fixture needed `rootSplit` set.
- Red/green: against the old code the new tests failed 56; some characterization tests were green before.

**Not yet routed to commons (outside the Phase 1 exit; candidates for follow-up)**: bare `window`/`document` in NTG `main.ts` (`startDiagnostics`, `getMainWindow` fallback, `getWindowLabel`, `renderGridRow`, `buildWindowLabels`, dedupe `winInfo.window === window`), the same in `collect-tabs-modal.ts`, `window.setTimeout` and `(this as any).chooser` in `NavigationSuggestModal`, `rotateTabGroups` split-tree walk, `group.containerEl` highlight reads. The doc comment above `relativeDirection` in `src/geometry/geometry.ts` has corrupted `\t`/`\r` characters.

**Next step**: user manual check, then commit commons and NTG changes and merge `commons-adoption` into `master` (plain git) only when asked.

**User must do**: reload Obsidian and check: active-tab color on the main window, a pop-out opened later, and a pop-out restored at startup; close a pop-out; disable the plugin and confirm colors clear everywhere; popout focus; collect tabs; switch window (labels and pop-out numbering); dedupe confirmation direction text in a real split layout. Commons and NTG changes are uncommitted.
## 2026-10-20 - Session 1: bootstrap + next-tab-group adoption started (Kilo, kilo-auto/frontier)

**Done**

- Created `obsidian-commons` (this repo) from the template's tooling; package `commons`; LF policy.
- Extracted from next-tab-group into commons: navigation model, window resolution, recency, focus, popout closing, tab-strip neighbor (`commons/workspace`); modal chooser helpers and fuzzy highlight (`commons/modal`); picker search (`commons/search`); ring/geometry (`commons/geometry`); mock + `FakeWorkspace` (`commons/testing`). New: `forEachWindow`/owner-window timers/clipboard (`commons/windows`, pattern from incremental-search's `hookDocument`), `src/internals.ts`.
- Bug fixes baked in: `isSidebarLeaf` no longer true when root and split are both undefined; `getMainWindow` never returns `{}`; leaves with no window are never bucketed under `undefined`; `closePopoutWindowIfEmpty` returns whether it closed; CSS prefix parameterized (commons has no `ntg-` strings); stray `\n` in a comment of `modal.ts` removed.
- 71 commons tests (model, windows, recency, modal, geometry, guardrails, bundle) all green; lint and tsc clean.
- next-tab-group, branch `commons-adoption` (NOT committed, NOT merged): `file:` dependency, tsconfig `paths`, pure helpers and 13 internals delegated, modal/search shims, 3 guardrail tests adjusted. Full check green (lint, 372 tests, tsc, esbuild).
- Global rule added (`Rule: Obsidian shared library (commons)`), applied with chezmoi to Kilo/Delta/Gemini copies.
- Docs, IDE pointer files, `.kilo/command/commons-session.md`, workspace file, `scripts/consumers.mjs`.

**Decisions / surprises**

- `file:` mode works (junction; esbuild bundles commons TS) but requires the `obsidian` `paths` mapping in the plugin tsconfig, otherwise duplicate `obsidian` types break compilation. Written into MIGRATING and the global rule.
- npm crashed (`Cannot read properties of null (reading 'edgesOut')`) with vitest 4 + `@vitest/coverage-v8` + `@types/node ^20`; fixed with vitest 5 and `@types/node ^22`.
- `link-hover-highlight` locally is not a git repo.
- next-tab-group IS the vault-linked checkout (junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` -> `C:\Users\scott\repos\next-tab-group`), so the rebuilt `C:\Users\scott\repos\next-tab-group\main.js` (13:43) is what Obsidian loads on next reload, from the uncommitted `commons-adoption` branch.
- Pinning `obsidian ~1.14.4` exposed a real bug: 1.14 removed per-control `onChange` in declarative settings, so NTG's active-tab color settings no longer re-applied; fixed with `setControlValue` + test, and the check added to PLUGIN-FINDINGS for the other plugins.

**Next step (Phase 1, in order)**: see CHECKLIST "Phase 1": resolve vault-linked checkout and manual popout check; build groups/tabs/windows from commons builders; adopt `LeafRecency`; `forEachWindow` for active-tab colors; shared mock; AGENTS stanza; 1.14 settings; merge.

**User must do**: reload Obsidian and try next-tab-group: popout focus, collect tabs, switch window, and changing the active-tab colors in settings. The GitHub repo was created private at the user's choice; revisit public vs private when consumer CI needs it (Phase 5). commons is committed and pushed (private repo https://github.com/notuntoward/obsidian-commons, branch `main`). next-tab-group changes are still UNCOMMITTED on branch `commons-adoption`; commit them only when the user asks.
