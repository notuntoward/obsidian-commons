# commons plan

Living document. Edit it when circumstances change and record the change in
"Decision log" below; do not silently work around it. Progress is tracked in
`CHECKLIST.md`; what the last AI session did and what is next is in `HANDOFF.md`.

## Goal

DRY the window / tab group / tab / OS-focus / modal-chooser / color and
property/tag picker code across the Notuntoward Obsidian plugins into this one
library so that (1) an Obsidian API change is fixed in one place and (2) AI edits
in different plugins cannot drift apart. Plugins that are forks of other
developers' work are out of scope.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | Repo `obsidian-commons`, package name `commons`, private, ESM, source-only | no publish/build step; plugin esbuild links it |
| D2 | Standardize every plugin on Obsidian 1.14: `minAppVersion 1.14.0`, `obsidian ~1.14.4` | one API surface to test against; 1.14.4 is on npm |
| D3 | Local `file:` dependency during migration, flip to git tags at the end | instant edit loop; tags only matter once there are releases |
| D4 | Plain git on main, no required PRs (solo). Local attribution hooks reject prohibited credit before pushing; GitHub also validates every pushed commit. `npm run check` + guardrail tests are the code gate; branches for risky steps | PRs add ceremony without a reviewer; a PR-only required status check cannot gate direct pushes |
| D5 | The AI decides when to change commons, runs checks, adopts it in consumers, and tells the user; the user does not run builds | user instruction |
| D6 | Colors are a separate sub-path (`commons/color`), phase 4 | several plugins are starting to duplicate it; do window/tab first |
| D7 | OS raising is a separate sub-path (`commons/os`), desktop-only | keep Electron/child_process out of plugins that do not need it (community review) |
| D8 | Style: prettier 4 spaces/single quotes in commons (differs from template tabs, because the code being moved is 4-space) | avoid reformat churn |
| D9 | Property metadata and picker controls live in a separate `commons/properties` sub-path | property/tag controls recur across plugins, but settings persistence and feature-specific property policies stay with each consumer |
| D10 | Optional keyboard link activation uses `commons/links` and an owner-document DOM handoff | Steady Links and Saver cooperate without hard dependencies, duplicate keymaps or cross-plugin imports; URL and opening policy stay in consumers |

## How a work session goes (any AI, any IDE)

1. Read, in order: `AGENTS.md`, `docs/HANDOFF.md` (top entries), `docs/CHECKLIST.md`.
   For consumer discovery, read `scripts/consumers.json`. `scripts/consumers.mjs`
   is the operations utility, not the inventory; inspect it when you need to
   understand or modify the behavior of one of its commands.
2. Take the first unchecked item of the earliest incomplete phase, unless the
   user directed otherwise. One focused item per sitting.
3. Work. Keep commons green: `npm run check`. For a consumer, run its full
   check (`node scripts/consumers.mjs check <name>`).
4. Before stopping: tick the checklist, add a `HANDOFF.md` entry (newest first:
   done, decisions, surprises, next step, anything the user must do), and tell
   the user the same thing in your final message.
5. If the plan is wrong, change the plan (here) and say so.

Parallel AIs: one consumer per AI at a time; commons itself is edited by one AI
at a time. Say which in `HANDOFF.md` when you start ("working on X, expect
commons changes in module Y").

## Phases

### Phase 0 - bootstrap (DONE 2026-10-20)

Repo, tooling, workspace/windows/modal/search/geometry/testing modules extracted
from next-tab-group, `internals.ts`, guardrails + bundle tests, docs, global
rule, `scripts/consumers.mjs`.

### Phase 1 - next-tab-group is the reference consumer

Finish moving next-tab-group onto commons, behavior-preserving (its 370+ tests
are the safety net). Steps are in `CHECKLIST.md`. In short: adopt the internals
(done on branch `commons-adoption`), then the model (groups/tabs/windows build,
leaving only labels in the plugin), recency, `forEachWindow` for the active-tab
colors, the shared mock, and move its guardrails that now live in commons.
Exit: `main.ts` has no `iterateAllLeaves`, no `getContainer()`, no `(x as any).detached`.

### Phase 2 - the plugins that already copied it, and the OS module

- `obsidian-perplexity-saver`: replace the copied `getWindowForLeaf` /
  `focusLeafAndWindow`; port its OS raise to `commons/os` (fix its bugs while
  porting, see PLUGIN-FINDINGS.md); give next-tab-group the real raise through
  `focusLeafAndWindow(..., { raiseWindow })`.
- `obsidian-property-porter`: replace its stripped copy of the model and its
  `modal.ts` (which still has the `setSelectedItem(i, true)` bug).

### Phase 3 - remaining plugins (any order; one at a time)

`obsidian-visible-cursor`, `obsidian-incremental-search`, `obsidian-multi-tab`,
`obsidian-file-palette`, `obsidian-steady-links`, `page-color-prop` (link-hover-highlight
was deleted and removed). Mostly: `forEachWindow`, owner-window timers/clipboard,
model for leaf lookups, bare-global fixes. Per-plugin bug lists are in
`PLUGIN-FINDINGS.md`. Each plugin migration also fixes the bugs listed there plus
any found during the work (record those in the file).

### Phase 4 - `commons/color`

Unify parse/format (short hex, alpha, rgb/hsl, oklab/oklch), WCAG contrast,
light/dark pair + theme detection, CSS-variable resolution, the native-picker
trick. Sources: incremental-search `utils/colors.ts` + `adaptive-highlight.ts`
(parser, contrast), page-color-prop `color-optimizer.ts` (OKLab/OKLCH search),
visible-cursor `colorProvider.ts`/`utils.ts` (replace its weaker parser). Tests
first; then migrate the four plugins and the next-tab-group active-tab colors.

### Phase 4b - `commons/properties`

Add public-API-only helpers to discover frontmatter property names, observed
value kinds, scalar/list value suggestions, and vault tags; provide a compact
single/multi-value picker so consumers no longer hand-edit comma-separated
lists. Migrate `obsidian-file-palette`, `page-color-prop`,
`obsidian-property-porter`, and `obsidian-multi-tab` first. Evaluate the simpler
AI-generated tag setting in `obsidian-perplexity-saver` as a follow-on. The
commons implementation is complete; consumer migrations remain pending.

### Phase 5 - release and guard

- Real-Obsidian smoke test (Playwright from the template drives a real vault
  with popouts) so `FakeWorkspace` stays honest as Obsidian updates.
- The GitHub repo exists (private, created 2026-10-20). Decide with the user
  whether to make it public or give consumer CI a token. Tag `v0.1.0`, run
  `consumers.mjs use-tag all v0.1.0` and each plugin's full check; update plugin
  READMEs/manifests as needed.
- Decide on Renovate/Dependabot for tag bumps (only if there are many consumers).

## Releasing and "making it available" (AI does this)

- Local mode: nothing to publish. After `npm run check` passes in commons, the
  consumer sees the change through its junction. Run the consumer's full check.
- A tag is cut only when: commons check is green; at least one consumer's full
  check passes against it; `CHANGELOG`-style note added to `HANDOFF.md`; the
  commit follows the global commit-message rule. Semver: patch fix, minor new
  API, major breaking.
- After tagging, bump consumers with `consumers.mjs use-tag <name> <tag>` and
  run each one's full check before pushing it. A consumer still on `file:` is not
  releasable (`consumers.mjs status` shows LOCAL).
- The artifact Obsidian loads is the plugin's `main.js` in its vault-linked
  checkout (global rule). Build there, verify a fingerprint, state the path.

## Adapting the plan

Surprises are expected. If a decision stops making sense (for example `file:`
links break an IDE, or a plugin cannot move to 1.14), write the new decision in
the log, update `CHECKLIST.md`, `AGENTS.md`, and the global rule if affected, and
tell the user. Never leave the docs describing a workflow nobody follows.

## Decision log

- 2026-11-06: Add the user-approved Steady Links / Saver keyboard activation handshake (D10). Saver reversibly adapts the installed native follow-link command so it also works alone; Steady Links offers eligible plain Enter before native fallback. No changes to plain Enter without Steady Links or to unrelated link destinations.
- 2026-10-20: D1-D8 recorded. Dependency mode `file:` verified working with
  next-tab-group (esbuild bundles TS through the junction; needs the
  `obsidian` `paths` mapping in the plugin tsconfig).
- 2026-10-20: `getMainWindow` falls back to the script's own `window` (plugin
  code runs in the main window); next-tab-group's `{} as Window` fallback dropped.
- 2026-10-20: `vitest ^5` / `@types/node ^22` in commons (vitest 4 + coverage
  hit an npm peer-resolution crash).
- 2026-10-22: `link-hover-highlight` deleted and removed from commons consumers list.
- 2026-10-22: Added `commons/properties` after an audit found repeated property/tag settings and command inputs. Keep the catalog and picker generic; each plugin owns persistence, allowed value kinds, and feature-specific controls. Use only Obsidian's public vault/metadata APIs; do not depend on the core Properties view's undocumented UI implementation.
- 2026-10-23: `ValuePicker` requires explicit confirmation before creating any entry outside existing suggestions; consumers supply property/value catalogs and plugin-specific modal CSS prefixes. Page Color Prop refreshes suggestions when Obsidian resolves vault metadata.
- 2026-10-24: Consumer discovery starts from `scripts/consumers.json`; `scripts/consumers.mjs` implements operational commands and should be inspected when their behavior matters.
