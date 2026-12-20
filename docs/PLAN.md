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
| D3 | Local `file:` dependency during migration, immutable tag/commit for source release (pinned versions not implemented yet; see the Releasing status and `AGENTS.md` "Pinned-version backlog") | fast edit loop and a bundled `main.js` locally; pinned source is required for clean-clone reproducibility |
| D4 | Plain git on `commons-adoption` in commons and every inventoried consumer during adoption, no required PRs (solo). Topic branches require explicit user authorization and integration before completion. Preserve main/master; local attribution hooks and GitHub validate outgoing commits. Required checks for changed source/build inputs run once on the integration branch; docs/publication-only work reuses unchanged evidence | One persistent integration branch prevents validated fixes being stranded on topics; PRs add ceremony without a reviewer |
| D5 | The AI decides when to change commons, runs checks, adopts it in consumers, and tells the user; the user does not run builds | user instruction |
| D6 | Colors are a separate sub-path (`commons/color`), phase 4 | several plugins are starting to duplicate it; do window/tab first |
| D7 | OS raising is a separate sub-path (`commons/os`), desktop-only | keep Electron/child_process out of plugins that do not need it (community review) |
| D8 | Style: prettier 4 spaces/single quotes in commons (differs from template tabs, because the code being moved is 4-space) | avoid reformat churn |
| D9 | Property metadata and picker controls live in a separate `commons/properties` sub-path | property/tag controls recur across plugins, but settings persistence and feature-specific property policies stay with each consumer |
| D10 | Optional keyboard link activation uses `commons/links` and an owner-document DOM handoff | Steady Links and Saver cooperate without hard dependencies, duplicate keymaps or cross-plugin imports; URL and opening policy stay in consumers |
| D11 | Cache exact instructions and validation per unchanged inputs; load detailed guides conditionally. Docs-only work uses text checks, publication reuses valid evidence, and source/API work checks affected consumers once | Avoid recursive document loading and repeated validation/builds while preserving behavioral and publication safeguards |
| D12 | `obsidian-commons` is the suite control plane as well as the Obsidian library; project/relationship inventory is generic rather than consumer-specific | one current repository already contains the cross-plugin map, without adding another home repo or mixing Zotero/Chrome runtime code into commons |
| D13 | Bot-PR and Obsidian community-rule maintenance is a manual, dry-run-safe inventory operation composed from independent `bot-prs`, `community-review` and `maintain` commands | GitHub detection is free and deterministic; local LLM repair is invoked only for selected failures, with no hosted-agent cost or recursive CI |
| D14 | Saver's YouTube links/captions, stored-transcript format and literature-note finder move to `commons/youtube` and `commons/litnote` before Saver splits into Dialog Saver, Zotero Literature Notes and Watchword | the future plugins read and write the same notes; one copy keeps formats and hashes identical. Only code used by at least two of them, with no plugin settings or UI state, moves |
| D15 | Shared keyboard peek/pin/scroll mechanics are a separate multi-consumer initiative in `docs/keyboard-peek/`; commons owns provider arbitration and generic sessions, while consumers own target detection and rendering | HTML++, Steady Links, and Watchword can use the same bundled service without cross-plugin imports; PDF/PDF++ support is gated on observed behavior |
| D16 | Plan HTML++/PDF++ integration as keyboard-peek Stage 13 in `docs/pdf-annotator/`; retain the prior multi-format work as Stage 14 | coordinate preview ownership, annotation compatibility and independent HTML++ Phase 16 gates without assuming an engine or feature exclusions |

## How a work session goes (any AI, any IDE)

1. Read `AGENTS.md` once. For source/adoption work, read relevant top
   `docs/HANDOFF.md` entries and `docs/CHECKLIST.md` items; other guides are conditional.
   For project discovery, read `scripts/inventory.json`. Run
   `scripts/inventory.mjs status` and `impact`; inspect only projects returned
   as required checks or relevant peers.
2. Take the first unchecked item of the earliest incomplete phase, unless the
   user directed otherwise. One focused item per sitting.
   Before changes in commons or any consumer, verify the original Git root,
   clean/dirty status and current branch. Verify runtime artifacts in that
   checkout; never search for a vault or change its link.
   Follow `AGENTS.md` "Required working branch": work on `commons-adoption`,
   compare local/remote unique commits when another branch is active, and
   never treat a topic-branch build as completed integration.
3. Work. For changed source/API, run `npm run check` and impact-selected consumers'
   configured checks once after the last relevant edit. A consumer composite
   build already covers its included checks/bundle. Docs/instructions-only work
   needs text/link validation, not plugin tests/builds; publication reuses
   recorded results when relevant inputs, including linked commons, are unchanged.
4. Before stopping on material commons/adoption work: tick the checklist and add
   a `HANDOFF.md` entry (newest first:
   done, decisions, surprises, next step, anything the user must do), and tell
   the user the same thing in your final message. Include the branch and
   integrated source tip for every affected repository; verify that its
   original checkout is left on `commons-adoption`.
5. If the plan is wrong, change the plan (here) and say so.

Parallel AIs: one consumer per AI at a time; commons itself is edited by one AI
at a time. Say which in `HANDOFF.md` when you start ("working on X, expect
commons changes in module Y").

## Phases

### Phase 0 - bootstrap (DONE 2026-10-20)

Repo, tooling, workspace/windows/modal/search/geometry/testing modules extracted
from next-tab-group, `internals.ts`, guardrails + bundle tests, docs, global
rule, and the generic inventory/consumer compatibility commands.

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

Page-color lookup/application is already implemented (`getFilePageColor`,
`applyFilePageColor`, `clearFilePageColor`). The general color work below remains
planned.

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

- Evidence-first testing is accepted for cross-repository use; follow
  [docs/testing.md](testing.md). The existing real-Obsidian harness uses a
  disposable profile/vault, never a personal vault, so `FakeWorkspace` stays
  honest as Obsidian updates. Shared runner packaging/pop-out coverage is a
  separate implementation step, not completed merely by adopting the procedure.
- The GitHub repo exists (private, created 2026-10-20). Decide with the user
  whether to make it public or give consumer CI a token. Cut the next approved
  semver tag, run `inventory.mjs use-tag all <tag>`, pass each project's check
  and `release-check`, then update plugin release metadata as needed.
- Decide on Renovate/Dependabot for tag bumps (only if there are many consumers).

## Releasing and "making it available" (AI does this)

Status (2026-12-13): pinned versions are not implemented. Commons plugins are far from being released, so every consumer stays on its `file:` junction and the steps below are the future flip, not current practice. The consumers and tests that will need pinning are listed in `AGENTS.md` under "Pinned-version backlog (deferred)"; tests are never deleted to make a release step pass.

- Local mode: nothing to publish. After `npm run check` passes in commons, the
  consumer sees the change through its junction. Run the consumer's full check.
- A local dependency is valid build input for an Obsidian bundle because esbuild
  incorporates commons into `main.js`. It is not a reproducible release source:
  a clean checkout has no sibling dependency unless the inventory mode is pinned.
- A tag is cut only when: commons check is green; at least one consumer's full
  check passes against it; `CHANGELOG`-style note added to `HANDOFF.md`; the
  commit follows the global commit-message rule. Semver: patch fix, minor new
  API, major breaking.
- After tagging, pin consumers with `inventory.mjs use-tag <name> <tag>`, run
  each one's full check, and require `inventory.mjs release-check <name>`.
- The artifact Obsidian loads is the plugin's `main.js` in its vault-linked
  checkout (global rule). Build there, verify a fingerprint, state the path.

## Adapting the plan

Surprises are expected. If a decision stops making sense (for example `file:`
links break an IDE, or a plugin cannot move to 1.14), write the new decision in
the log, update `CHECKLIST.md`, `AGENTS.md`, and the global rule if affected, and
tell the user. Never leave the docs describing a workflow nobody follows.

## Decision log

- 2026-12-19: Direct PDF editing now accepts an unsigned AcroForm without
  XFA. Many ordinary PDFs carry an empty `/AcroForm` (`/Fields []`), and the
  blanket refusal blocked the user's own library. XFA, `SigFlags` signatures,
  a non-dictionary AcroForm, encryption and repair-needed files remain
  refused. Note writes are incremental and never change fields or widgets.

- 2026-12-19: Defer Apple, mobile and cloud-sync testing to the final HTML++/
  PDF++ integration Stage 13.8. Earlier checkpoints do not require those tests,
  but cannot claim unverified platform or sync parity. Mobile direct PDF
  editing remains outside the approved scope.

- HTML++/PDF++ integration is inserted after completed keyboard-peek Stage 12. The previous Stage 13 becomes Stage 14; the integration plan records checkpoints, open decisions and the unchanged HTML++ Phase 16 gate (D16).

- 2026-11-22: Split Watchword (video/transcript UI) from Saver using the plugin template, with a private repository and `main` baseline plus `commons-adoption`. Preserve serialized panes and note formats, import preferences explicitly, and use public workspace events for cross-bundle transcript overwrite approvals and note-open folding. Shared-format tests now live with commons.

- 2026-12-13: Validation budget for staged keyboard-peek fixes (D15): run commons' own `npm run check` and the affected consumer's own check/tests, but do not run the long inventory-wide consumer sweep. Ask the user to approve the full inventory run before starting it. This keeps iterative real-device fixes fast; the inventory sweep remains the end-of-stage gate.
- 2026-11-22: D14. Moved Saver's YouTube URL/time helpers, caption download/formatting, stored-transcript parsing, sentence, paragraph, language, timing-storage and alignment helpers to `commons/youtube`, and the literature-note finder (plus `litNotePath`) to `commons/litnote`. The word-timing hash is now a pure-JS SHA-256 (verified against Node `crypto`) so the module passes the community review gate and bundles without Node built-ins. `stopword` is a commons dependency. The guardrail's private `.children` pattern now allows public `TFolder.children` read as `folder.children`.
- 2026-11-18: Use a generic project/relationship inventory and targeted impact
  reports. Keep `obsidian-commons` as the suite control plane, archive historical
  working state instead of loading it by default, and describe `file:` as a
  local bundle mode rather than a runtime dependency or reproducible source
  dependency.
- 2026-11-10: Require `commons-adoption` for commons and all inventoried consumers, superseding D4's main/risk-branch workflow. Reflogs show Visible Cursor's adaptive-outline work and Property Porter's conflict UI were committed on topics and never integrated, although runtime builds and handoff records were complete. Root/vault checks did not verify branch identity; completion had no ancestry gate. Require branch checks before work/commit/push, explicit integration and validation before topic completion, and safe retirement only after ancestry/publication verification. Preserve main/master and leave excluded CI/dependency automation untouched.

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
- 2026-10-24: Consumer discovery starts from the suite inventory; the operations
  script remains separate from declarative project/relationship data.
