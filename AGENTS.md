# AGENTS.md - obsidian-commons

Shared library for the Notuntoward Obsidian plugins (package name `commons`).
Source-only: each plugin's esbuild links it into its own `main.js`.
Read this file once per checkout/task. For source/adoption work, read only the
relevant newest `docs/HANDOFF.md` entries and `docs/CHECKLIST.md` items.
Consult `docs/PLAN.md` for decisions/releases, `docs/ARCHITECTURE.md` for design,
`docs/MIGRATING.md` for migration and `docs/PLUGIN-FINDINGS.md` for the affected
plugin's known bugs; these are conditional references, not a recursive reading list.
The global rule "Obsidian shared library
(`commons`)" in `~/.config/kilo/AGENTS.md` describes the cross-repo workflow; this
file adds only what is specific to working inside this repository.

## Task scope and validation

- Docs/instructions-only: review text, links and diff; run declared documentation
  checks if relevant. No application tests/builds, installs or consumer sweeps.
- Publication-only: reuse recorded green checks/artifacts for unchanged source,
  dependencies/build inputs and linked commons code; validate unchecked pending
  source once. Report reuse honestly.
- Source/API changes: iterate with targeted tests only. Do NOT run the full
  `npm run check` or any `inventory.mjs check` / consumer sweep until the user has
  verified the implementation or the bug fixes you produced — not merely because
  the stage looks complete, and never "just to be safe". The user reviews the fix
  first, then asks for the full gate; running it before that just wastes a cycle.
  If you believe commons may be globally broken before the user has verified, say
  so and why and get the user's go-ahead instead of running it unannounced.
  `inventory.mjs impact` is cheap — use it freely. Reuse included lint/type/test/build
  steps; verify the resulting bundle rather than rebundling. Install only for
  changed dependencies or proven missing tools.
- Cache exact instructions and verified checkout identity; restore only missing
  or changed sections after compaction. Batch independent reads/probes, but retain
  fresh branch/identity/message checks before commit/push and final remote verification.
  The source/adoption loops below do not apply to docs/publication-only tasks.

## Evidence-first testing

For PDF changes and bug fixes with an HTML equivalent, run an automated parity
test through the same user action in both views. Compare the rendered or
persisted outcome and prove the regression fails before fixing it. For shared
PDF previews, test HTML++ both alone and with Steady Links enabled, after
verifying the runtime bundle of each owner. If there is no HTML equivalent,
document why and test the PDF-specific outcome directly.

Follow [the shared testing procedure](docs/testing.md) for debugging and real/test
disagreements, including when personal global rules are unavailable. A green
fixture does not prove the user outcome; use bounded evidence to create the
right regression and verify the actual result. Docs-only changes do not run
application builds, tests or consumer sweeps.

Before editing for a regression, trace the actual user action to its existing
owner, check the relevant consumer/shared tests and `git log -p` for the
affected paths, and record what will be reused and why. For each reported
behavior, identify the test and exact visible or persisted assertion; verify
the specific pre-fix failure and post-fix pass. A failing pre-existing test is
not stale merely because it predates the change: show the conflicting contract
and preserve coverage for both behaviors before correcting its setup or
assertion. Unrun or failing checks are not fixed; report them separately.

## Your job here

You own this library. You decide when to change it, you run the checks, you adopt
the change in the consumer plugins, and you tell the user what you did. The user
should not have to run builds or installs. Do not wait for permission to follow
`docs/PLAN.md`; do stop and ask when a decision in the plan's decision table
would have to change in a way the user would care about (for example making the
GitHub repo public, or dropping a supported Obsidian version).

## Commands

- `npm run check` = eslint + `tsc --noEmit` + vitest; final gate for source/API changes.
- `npm test` / `npm run test:watch`, `npm run lint`, `npm run typecheck`.
- `node scripts/inventory.mjs status | impact [name] | use-local <name|all> |
  use-tag <name|all> <tag> | check <name|all> |
  community-review [names...] | bot-prs [names...] | maintain [names...] |
  community-review-sync [names...] |
  release-check [name|all]`.
  `scripts/consumers.mjs` remains a compatibility entry point.
- `npm run lint:community-review` is the leaf Obsidian community-rule gate.
  The inventory `community-review` command runs only that local leaf command in
  each selected repository. A local check/build must never traverse consumers.
- `community-review-sync` plans canonical config/script/dependency drift and,
  with `--apply`, updates it without changing lint rules to hide findings.
- `community-review --update-rules` checks npm once, implicitly includes commons,
  and plans or updates the selected repositories to the latest
  `eslint-plugin-obsidianmd`. Mutation requires `--apply`.
- `bot-prs` independently plans or, with `--apply`, approves and merges eligible
  Dependabot and Sourcery PRs. It never bypasses failed checks or branch rules.
- `maintain` composes bot PR handling, the latest-rules update and leaf community
  review. Any selected Obsidian review target implicitly adds commons for both
  bot PR and canonical-rule handling. All maintenance commands are manual,
  default to dry-run for mutation, accept positional project names and support
  `--json`. See `docs/MAINTENANCE.md` for the operator examples.
- Use `npm install` (never `npm ci`) locally; `npm ci` can fail with EPERM on Windows
  when antivirus holds `esbuild.exe`. CI uses `npm ci`.
- Line endings: LF everywhere (`.gitattributes`, `core.autocrlf=input` set locally).
  Git normalizes per policy; replacement warnings are informational, not failures.

## Required working branch

During commons adoption, `commons-adoption` is the integration and working branch
for this library AND every repository in `scripts/inventory.json`. This overrides
older guidance to use `main` or a short-lived feature branch.

- On first use of each checkout/task, print its cwd, Git root and branch. Cache
  that identity until a context/checkout change; recheck before commit/push. Require
  `commons-adoption`; never infer the branch from a clean tree, the workspace
  name, the vault link or a previous session.
- If another branch is checked out, inspect its status and compare both local
  and fetched refs from every configured remote against `commons-adoption`.
  Do not assume the remote is named `origin` (Page Color uses `upstream`).
  Do not carry dirty work
  across a switch or silently start a new topic branch. Preserve the work and
  resolve the branch choice before editing. If adoption is missing, ask before
  creating it from an explicitly identified base.
- Work directly on `commons-adoption` unless the user explicitly authorizes a
  topic branch. Before declaring authorized topic work complete, merge it into
  `commons-adoption`, run the checks for changed inputs there, and leave
  the original vault-linked checkout on `commons-adoption`. A successful build
  on a topic branch is not integration.
- Before committing and again before pushing, recheck the branch. Push the
  explicit destination `HEAD:refs/heads/commons-adoption` with tags disabled;
  when first publishing, set its upstream to the configured publishing remote's
  `commons-adoption` (usually `origin`, but `upstream` for Page Color).
  Commit/push only when authorized by the task.
- Never delete `main` or `master`. Reconcile newer non-automation work from
  those branches into adoption, retaining both refs; exclude CI/CD and
  dependency-bot work unless requested. Inspect unique commits and changed
  paths, not just tip dates or branch-name heuristics. Never merge unrelated
  histories automatically.
- Delete a topic branch only when authorized, after its exact tip is an
  ancestor of adoption, validation has passed, and the integration tip is
  published if the source is remote. Check other worktrees and the remote
  source tip again before deletion; never force-delete or remove worktrees.
- Completion reports identify each repository's current branch, integrated
  source/tip, validation and push status. Do not mark adoption work complete
  while its commits remain only on a topic branch.

## Project discovery and impact

`scripts/inventory.json` is the generic suite inventory. It declares projects,
shared-package dependencies, release artifacts and explicit cross-project
relationships. Read it once for inventory work; do not discover related
repositories by scanning sibling folders.

When an inventory operation or its required checks reveals local uncommitted
changes, promptly tell the user which repositories and branches are affected.
For each, summarize the changed areas (such as source, tests, docs or a tracked
build artifact) and identify staged and untracked files when present. Distinguish
changes made in the current task from pre-existing changes when known; otherwise
do not guess their origin or call them work in progress. Describe uncommitted
changes separately from unpushed commits. Do not scan unrelated repositories solely
to produce this summary, and never commit or overwrite changes without authorization.

Run `node scripts/inventory.mjs impact` before and after a source or contract
change. It returns only the required checks, explicit contract peers and
same-surface symmetry candidates for the changed files. Read a sibling
repository's instructions only when that report makes it relevant. Use
`release-check` before publication: a `file:` dependency can be bundled into a
valid `main.js`, but its source dependency is not clean-clone reproducible.

## Hard rules

1. `src/internals.ts` is the only place that reads undocumented Obsidian fields
   (`leaf.id`, `leaf.detached`, `container.win`, `rootSplit/leftSplit/rightSplit/
   floatingSplit`, `tabHeaderEl`, `parent.children`, `loadIfDeferred`). Everything
   else goes through it. Each access is wrapped in `try`/`catch` with a fallback.
2. Never use bare `document`, `window`, `navigator`, `localStorage` in `src/`
   (outside `src/testing/`). They are the MAIN window; pop-outs have their own. Derive
   the window from an element, event, leaf, or parameter. The one exception is the
   documented last-resort fallback in `getMainWindow`.
3. Only `.detach()` a `WorkspaceLeaf`; never a container/`WorkspaceParent`. Never call
   `getLayout`, `setLayout`, `requestSaveLayout`, or touch `workspace.json`.
4. Before closing a window: it has no editor leaf, it is not already `closed`, and it
   shows no `.modal-container`. `closePopoutWindowIfEmpty` is the only implementation.
5. Call an Obsidian internal method only with arguments that match the installed
   version's real signature (`chooser.setSelectedItem(index, event?)`, not a boolean)
   and inside `try`/`catch`. When fixing one such call, grep for the same method
   everywhere; the mistake has been copy-pasted three times.
6. One registration path per keyboard shortcut. Keep one owned field as ground truth
   for modal cursor state; never trust `chooser.selectedItem` alone.
7. A tab group is identified by `(window, WorkspaceParent)`. Derive window/group/tab
   facts from `buildNavigationModel`; do not add another `iterateAllLeaves` scan.
8. Commons never imports from a plugin and never knows a plugin's CSS classes (take a
   prefix parameter). Browser-only code stays out of `commons/os`'s siblings, and
   `commons/os` stays desktop-only and isolated (`tests/bundle.test.ts`).
9. Every behavior fix ships with a test that fails without it (`FakeWorkspace`). If
   you discover a new footgun class, extend `tests/guardrails.test.ts`; never weaken
   it to make a change pass.
10. Public API is what `src/<module>/index.ts` exports. Prefer additive changes;
    a removal or signature change is a major version and needs every consumer adapted
    in the same sitting.
11. Link and embed syntax (Markdown links and embeds, wikilinks and wiki embeds,
    destinations, angle brackets, titles, subpaths) is parsed only in
    `src/links/syntax.ts`. Consumers call `findLinks`, `detectLinkAtCursor`,
    `detectMarkdownLinkAtCursor`, `detectWikiLinkAtCursor` and
    `parseLinkDestination`. A consumer that defines its own link regex or
    destination helper is drift; move it here first. Register link format changes
    in `src/links/formats.json` and follow `docs/LINK-FORMATS.md`.
12. Editor DOM access goes through commons: `editorViewOf` in `src/editor/index.ts`
    (`commons/editor`) for any CodeMirror view lookup, and `sourceEditorView` and
    `cursorAnchorElement` in `src/keyboard-peek/native-hover.ts` for peek anchors.
    Consumers must not call `EditorView.findFromDOM` themselves. `@codemirror/view` is
    a commons peer dependency and must stay external in every consumer bundle.

## Changing the library (the loop)

For source/API changes, not documentation or publication alone:

1. Write or update the test first (it must fail), then the code.
2. `npm run check` once after the last relevant source edit — at the stage gate, i.e. after the user has verified the change (or asked for it), not mid-iteration.
3. Run `node scripts/inventory.mjs impact` (cheap, any time). Run each required
   consumer check only after the user has verified the change, or when they ask —
   never during iteration, and not merely because the stage looks done.
   Consumers in local mode see the change through their junction; no reinstall.
4. Update `docs/CHECKLIST.md` and add a `docs/HANDOFF.md` entry (newest first).
5. Commit following the global commit-message rule (message file, `git commit -F`,
   no hook bypass). Tag only per `docs/PLAN.md` "Releasing".
6. Tell the user in plain words: what changed in the library, which plugins were
   rebuilt (with artifact path), and what they must do (usually reload Obsidian).

For suite-wide validation of the Obsidian community profile, run
`node scripts/inventory.mjs community-review all` after each target's local
community gate is clean. This is an explicit suite operation, never an
automatic part of a consumer build.

## Pinned-version backlog (deferred)

Status: pinned versions are not implemented. Commons plugins are far from release, so every consumer stays on its `file:` junction and `inventory.mjs use-tag` and `release-check` are not release gates yet. `docs/PLAN.md` "Releasing" describes the future flip. Until then:

- Never delete a test to make pinning or a release gate pass. A test that needs changing when pinning starts stays in place and is listed below with the action it needs. Renaming or moving a test keeps its assertions.
- When a tag is cut, work through this list, then remove each row only after its action is verified.

Consumers that will need `use-tag` pinning (every project in `scripts/inventory.json` whose `sharedDependencies` include `commons`):

| Consumer | Action at pinning time |
| --- | --- |
| next-tab-group | `use-tag`, full check, `release-check` |
| obsidian-perplexity-saver | `use-tag`, full check, `release-check`; disposable specs keep linking built artifacts |
| obsidian-watchword | `use-tag`, full check, `release-check`; `tests/playwright/video-layout.spec.ts` bundles against commons sources and must keep passing |
| obsidian-property-porter | `use-tag`, full check, `release-check` |
| obsidian-file-palette | `use-tag`, full check, `release-check` |
| obsidian-incremental-search | `use-tag`, full check, `release-check` |
| obsidian-visible-cursor | `use-tag`, full check, `release-check` |
| page-color-prop | `use-tag`, full check, `release-check` |
| obsidian-steady-links | `use-tag`, full check, `release-check`; `keyboardPeek.ts` uses `openNativeHoverPreview` |
| obsidian-multi-tab | `use-tag`, full check, `release-check` |
| obsidian-plugin-template | `use-tag`, full check, `release-check` |
| obsidian-html-plus-plus | `use-tag`, full check, `release-check`; `keyboard-preview.ts` uses `openNativeHoverPreview` |

Tests that encode the release model:

| Test | Why it matters for pinning | Action at pinning time |
| --- | --- | --- |
| `tests/inventory.test.ts` "distinguishes a bundled local build from a reproducible release source" | Requires `file:` to block release and a tagged dependency to pass | Keep as the release gate; do not weaken it |
| `tests/inventory.test.ts` "runs npm-based project checks through the Windows-safe npm entry point" | Exercises the check runner used by `use-tag` and `release-check` | Keep; rerun when the runner changes |
| `obsidian-html-plus-plus/tests/obsidian-app/keyboard-preview-pin.spec.ts` | Loads Steady Links and Emacs from sibling checkouts through the disposable harness | Keep; after tagging, verify the loaded artifacts still match the checkouts |
| `obsidian-html-plus-plus/tests/obsidian-app/watchword-peeks.spec.ts` | Loads Watchword from its sibling checkout through the disposable harness | Keep; same artifact verification |

## Adapting

For modal appearance work, follow `docs/modal-appearance.md`: use the opt-in
`commons/modal` frame instead of copying its CSS, and preserve consumer-owned
conflict/selection states, scrolling, focus indicators, control layouts and
keyboard behavior. Do not blanket-restyle suggestion pickers or native dialogs.
Prefer plain, readable, left-aligned forms over tinted instruction panels,
decorative title icons and standard Tab/Enter/Esc hint footers.

This configuration is meant to change. If a rule or the plan stops fitting reality,
change it (here, in `docs/PLAN.md`, in the global rule via the chezmoi procedure),
log it in the plan's decision log, and tell the user.
