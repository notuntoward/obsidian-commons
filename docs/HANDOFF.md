# Current handoff

Keep this file short. Append material current-state entries at the top and move
completed narrative to `docs/history/` when it stops guiding active work.
Detailed history through 2026-11-15 remains in:

- `history/HANDOFF-2026-11-15-and-earlier.md`
- `history/CHECKLIST-2026-11-15-and-earlier.md`
- `history/NEXT-SESSION-2026-11-15-and-earlier.md`

## 2026-11-20 - Compact and align shared line flashes

### Done

- Added a shared `commons/flash` visual profile and compact Direction / Duration
  / Width settings group with hover-or-focus descriptions and responsive
  stacking.
- Saver uses that profile and combines its theme toggle plus light/dark flash
  colors into one native row. Existing saved flash settings remain unchanged;
  fresh installs now start centered like Visible Cursor.
- Both consumers use the same one-line theme/light/dark color row. Custom
  swatches remain visible but explicitly dimmed and disabled while theme colors
  are active, following Obsidian's distinction between disabled and hidden
  controls.
- Direction dropdowns now use their intrinsic content width; duration and width
  sliders are compact, and every control starts from the same left edge rather
  than being right-justified across the row.
- Compact setting descriptions use delegated pointer/keyboard modality tracking,
  so clicking any native control does not pin its help text after the pointer
  leaves; keyboard focus remains supported explicitly.
- The shared settings stylesheet is versioned. Whichever plugin reloads first
  replaces an older flash stylesheet left by the other plugin, so the tooltip
  fix is not dependent on plugin reload order.
- Visible Cursor's row remains in the shared Flash Effect group and continues
  to control the cursor itself. Neither plugin reads the other plugin's settings
  or requires it at runtime.

### Validation

- Commons `npm run check`: 400 tests passed.
- Perplexity Saver `npm run build`: 1,493 tests passed; fresh root `main.js`
  contains the `Insertion flash` and compact color-row fingerprints.
- Visible Cursor `npm run build`: 164 tests passed; fresh root `main.js`
  contains the shared compact-settings fingerprint.

### Manual verification

- Reload both plugins and inspect the Flash Effect / Insertion flash groups at
  wide and narrow settings widths.
- Confirm Saver's theme toggle immediately disables/enables its two color
  swatches, the inactive swatches remain visibly muted, and Direction = Off
  disables the compact dependent controls.
- Confirm Visible Cursor uses the same one-line color row inside Flash Effect
  and that its custom colors still refresh both cursor and line flash.
- Compare both plugins at wide and narrow settings widths; direction, duration,
  width and theme controls should share a left edge without oversized controls.
- Click Direction, either slider, and Colors in turn, then move the pointer away
  without clicking elsewhere; each description should disappear. Keyboard focus
  should still expose the same descriptions.
- Reload Saver and Visible Cursor one at a time in both orders after upgrading
  from an older bundle; every shared flash description should behave the same.

## 2026-11-20 - Ignore stale leaves during pop-out moves

### Done

- `commons/workspace` now excludes a registered leaf as soon as its known
  parent tab group no longer lists it, while retaining parentless discovery for
  hosts that do not expose group metadata.
- Perplexity Saver's note-header video controls now synchronize from the
  canonical editor-leaf locations, so a moved tab removes the old control pair
  before Obsidian reuses its header DOM.
- Added regressions in commons and Saver; Multi Tab's workspace mock now records
  parent membership when it adds a leaf.

### Validation

- Commons `npm run check`: 396 tests passed.
- All nine impacted consumers built successfully: Next Tab Group (390 tests),
  Property Porter (290), File Palette (196), Incremental Search (530), Visible
  Cursor (163), Page Color Prop (114), Steady Links (1,234), Multi Tab (25), and
  Perplexity Saver (1,493).
- Saver's fresh root `main.js` passed its bundle fingerprint check.

### Manual verification

- Reload Perplexity Saver and repeatedly run `workspace:move-to-new-window` on
  a video-linked note; expect exactly one native view-mode control and one
  Saver video-action pair in the moved tab.

## 2026-11-19 - Keep unresolved page-color paths non-destructive

### Done

- Stopped `commons/color` from fabricating `TFile` objects for unresolved
  path strings. Obsidian 1.15 requires the internal constructor's vault and
  path arguments; the invalid object aborted File Palette's first external
  suggestion render and left only the parent row plus one file visible.
- File Palette now avoids page-color lookup entirely for external rows and
  sets their path metadata directly.
- Added commons and consumer regressions plus a guardrail against constructing
  Obsidian file or folder objects in library source.

### Validation

- Commons `npm run check`: 395 tests passed.
- File Palette `npm run build`: 196 tests passed; root `main.js` rebuilt
  with the unresolved-path resolver and taller native prompt layout.
- Page Color Prop `npm run build`: 114 tests passed; Steady Links
  `npm run build`: 1,234 tests passed.
- Perplexity Saver remains blocked by its unrelated blank-tab leaf-restoration
  assertion (1,465 tests passed, 1 failed); the color change reached no test
  failure there and its build did not reach bundling.

### Manual verification

- Reload File Palette and confirm the external-folder list expands to the
  prompt height and displays all rows without clipping.

## 2026-11-19 - Share external-file link generation

### Done

- Added external-file path classification and absolute Markdown `file://`
  generation to `commons/links`, including fragments, UNC paths and URI-safe
  path encoding.
- Adopted the shared helpers in File Palette and Steady Links; both now detect
  `TExternalFile` instead of sending it through vault-link generation.
- Added independently persisted, disabled-by-default external-link settings
  with explicit notices in both consumers.

### Validation

- Commons `npm run check`: 394 tests passed.
- Steady Links `npm run build`: 1,234 tests passed and the fresh root bundle
  contains the external-link setting and warning fingerprints.
- File Palette `npm run build`: 191 tests passed and the fresh root bundle
  contains the external-link setting and warning fingerprints.
- Perplexity Saver's required peer build reached all tests but one unrelated
  leaf-restoration test fails; lint, community review and typecheck pass.

## 2026-11-19 - Add manual bot and community maintenance commands

### Done

- Added positional multi-project support for `community-review`.
- Added independent `bot-prs` handling for Dependabot and Sourcery PRs.
- Added `community-review --update-rules`, which checks npm once and includes
  commons whenever a selected consumer's canonical lint dependency is updated.
- Added `maintain` as a dry-run-safe composition of bot PR handling, rule
  updates and leaf community validation.

### Decisions

- Mutating maintenance requires explicit `--apply`; dry-run is the default.
- Bot PRs are approved and merged only after checks, conflicts and review state
  are safe; branch-rule bypasses are never used.
- No local LLM invocation, scheduled workflow or hosted agent is embedded in the
  command. It reports work and is intended to be run by a local maintainer.

### Next

- Use `bot-prs --bot dependabot|sourcery <projects...>` for focused PR
  handling and `maintain <projects...>` for the unified pass.

## 2026-11-19 - Add a suite-wide Obsidian community-review gate

### Done

- Added a canonical `eslint.community-review.config.mjs` in commons with the
  Obsidian runtime profile and explicit userscript/test-kit exclusions.
- Added inventory `community-review` and `community-review-sync` commands.
  Consumer local checks include only their own leaf lint script; they never
  invoke inventory traversal.
- Provisioned the config, local script, dependency and managed suite instruction
  across commons, Obsidian consumers and the plugin template.
- Updated the global Obsidian commons rule and rendered all managed copies.

### Decisions

- Cross-repository review is orchestrated only by commons.
- The Zotero companion is excluded because it is not an Obsidian runtime.
- Standalone browser userscripts remain under normal repository linting rather
  than Obsidian-specific plugin rules.

### Next

- Keep `node scripts/inventory.mjs community-review all` green as the explicit
  whole-suite gate.

### Validation

- `community-review all`: passed for commons, nine Obsidian consumers and the
  plugin template.
- Commons `npm run check`: 32 files, 387 tests passed.
- The previously blocked File Palette, Visible Cursor and Steady Links builds
  passed after commons cleanup and generated-directory ignores were added.

## 2026-11-18 - Reduce suite context and make releases reproducible

### Done

- Added a host-neutral `scripts/inventory.json` project/relationship inventory.
- Kept `scripts/consumers.mjs` as a compatibility entry point over
  `scripts/inventory.mjs`.
- Added targeted impact analysis for shared-library surfaces, same-surface
  symmetry and explicit cross-project contracts.
- Added release checks that separate valid bundled runtime artifacts from
  reproducible source resolution. A `file:` dependency is valid for local
  adoption and bundling, but it is not clean-clone reproducible.
- Moved session/checklist/next-session history out of the default context into
  `docs/history/`; active files now contain current state and unresolved work.
- Propagated the suite-impact stanza to all ten safe consumer/peer checkouts and
  the plugin template while preserving each repository's specific instructions.
- Published global agent rules that keep sibling reads/searches on direct-shell
  tools and prefer an authenticated admin bypass for explicitly authorized
  default-branch publication instead of a status-only PR.

### Decisions

- `obsidian-commons` remains the suite control plane; no second home repository
  is needed while this is primarily one Obsidian product family.
- The inventory is generic by project/host/artifact/relationship, so another
  suite can use the structure without pretending notebooks or other hosts are
  Obsidian consumers.
- Keep local `file:` dependencies during adoption. Before a source release,
  switch the relevant project to an immutable commons tag/commit and pass the
  release check.

### Current blocker

`obsidian-perplexity-saver` is dirty and on `master`, so its project
instructions have not been edited. Do not carry or merge that work across a
branch switch. All other configured checkouts were clean on their adoption
branch when this change began.

### Next

1. Reconcile Saver's existing `master` work, then add the one remaining impact
   stanza without overwriting those edits.
2. Complete the release decision for the commons repository (public or explicit
   CI access), then use the release gate for the first pinned tag.

### User action

`obsidian-perplexity-saver` is still dirty on `master`; reconcile that work
before the suite instruction can be applied there. No runtime source changed, so
Obsidian reload is not required.

### Validation

- Commons `npm run check`: 32 files, 383 tests, lint and typecheck passed.
- Inventory unit coverage: 7 focused cases pass.
- All ten edited sibling instruction files are the only changed path in their
  checkout, remain on `commons-adoption`, pass `git diff --check`, and select
  zero application checks for the instruction-only change.
- `release-check` reports the existing `file:` commons link as a clean-clone
  reproducibility blocker while confirming that `main.js` and `manifest.json`
  are present.
- These commons/consumer instruction changes are uncommitted; the global
  dotfiles rule and ruleset configuration are already published.
