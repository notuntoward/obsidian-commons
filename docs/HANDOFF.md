# Handoff log

Newest entry first. Every session adds one entry before it stops: what was done,
decisions, surprises, the exact next step, and anything the user must do. Start a
new session by reading the top entries.

---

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
