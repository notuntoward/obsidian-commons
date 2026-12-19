# Next session: Stage 13.7

Start with [Stage 13.7](../pdf-annotator/PLAN.md#stage-137--remaining-parity-and-integration)
and the latest [handoff](../HANDOFF.md). Implement attached PDF note links
through the shared HTML/PDF menu, finish the scoped parity matrix, and
investigate the intermittent PDF.js worker termination during rapid undo/redo.
Reproduce the worker failure in a regression and verify saved bytes and reopened
views; do not suppress the error or claim the cause is established.

Stage 13.6 has an experimental desktop implementation, not a fully verified
release. Use disposable PDFs and vaults; real-user verification, malformed-PDF
coverage and physical power-loss durability remain open. Linux has a synthetic
Obsidian smoke test and a separate guest-crash test. Apple, mobile and cloud-sync
testing is deferred to Stage 13.8; mobile direct PDF editing remains out of
scope. Do not alter vault links or settings.

Work in the original checkouts on `commons-adoption`, read their current
instructions, and verify checkout identity. Follow the stage's user-review gate
before full commons or consumer checks. New commits or pushes require their own
authorization.

The Stage 13.4 investigation and action lists below are historical. Reopen
them only if the same symptoms return; do not follow their stale starting,
validation, checkout or publication instructions.

## Fresh feedback review: 2026-12-18

- HTML scrolling and note tracking passed the user's Main check. A follow-up
  reproduced two PDF title rows when mouse hover reached a keyboard peek.
  The shared enhancer now allows a single owner; the disposable regression
  passes. Main confirmation and latency measurement remain pending.
- The user confirmed the page-1 reversal in Main now feels fast after the
  HTML++ text-layer `:has()` rule was replaced with a host class (see the
  newest [`../HANDOFF.md`](../HANDOFF.md) entry).
- A follow-up applied the browser-reflow lessons to HTML snapshots and moved
  shared cached-link occurrence enumeration into commons. The changes and
  focused checks are recorded in the newest handoff entry; full gates and
  real HTML snapshot performance review are pending.
- Latest user feedback: previews are much faster, but Ctrl+Enter then Enter
  left the supplied blue selection unhighlighted in Main. A later screenshot
  showed the mark absent while HTML++ was disabled; its state during the
  original report is unknown. After the user enabled HTML++, a live probe
  found the target's blue overlay at 0.32 opacity. After restarting and repeating
  the keyboard sequence, the user confirmed it remains visible. The isolated
  same-PDF/PDF++ keyboard probe also shows an overlay. Main reports 1.15.1, the
  harness 1.15.0. The cause of the original report is still unknown.
- Focus changes now refresh only the activated PDF, not all duplicate tabs.
  This removes observed redundant lookups but does not prove the multi-tab
  hypothesis caused the prior delay. The latest combined preview run had one
  `Transport destroyed` failure; its focused rerun passed.
- The newest actual-PDF investigation supersedes the earlier assertions that
  the performance/arrival bugs were fixed. Read the recent performance
  entries in [`../HANDOFF.md`](../HANDOFF.md) first.
- Backlink geometry/repaint is now page-local. Hidden-tab preset calculation
  uses the destination page's dimensions; sustained arrival is verified on the
  supplied 101-page PDF in isolation, not in Main. Both plugins were rebuilt;
  HTML++ was subsequently enabled in Main, but its loaded artifact identity has
  not been independently established. Full validation and publication still
  require review.
- The user again reports scrolling is still laggy. DevTools recorded long HTML++
  timers, forced reflows and wheel input delays. A screenshot-free Performance
  trace showed heavy style recalculation while PDF.js ordered elements via
  `_compareElementPositions` and `moveElementInDOM`. This does not yet identify
  the costly stylesheet or establish that HTML++ caused it. A second capture
  showed HTML++'s PDF `::selection` selector matched most invalidated nodes,
  but that does not prove it caused them. A disposable same-PDF comparison
  with that rule present, removed, and HTML++ disabled did not reproduce Main's
  seconds-long style recalculation. In Main the user reported faster scrolling
  with that rule temporarily disabled, but also after it was restored; page
  caching or timing may explain the difference. A PDF++/Steady Links control
  also did not reproduce the delay. Compare equivalent cold page loads rather
  than changing the rule from this inconclusive evidence. The
  read-only CLI could not connect.
  Isolated previews took about 1.4 seconds.
- The unequal-width synthetic arrival case still intermittently logs a PDF.js
  layer-rendering error, also reproduced with unified preview disabled. Do not
  filter it or report the entire focused batch as green.
- Re-check saved green, pink and blue link highlights against the PDF++ native
  annotations. The new saved-link opacity is 32%.
- Affected invalid-page and PDF++ paint reruns pass; full gates remain pending.

## Historical: Stage 13.4 starting point

Review the focused **Stage 13.4** implementation in
[`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md#stage-134--shared-controls-sidebar-and-pdf-specific-link-actions).
Stage 13.3 was committed and pushed in both repositories before this stage.
Stage 13.4 has one toolbar row combining shared annotation tools and native
page/zoom controls, a Links/format menu, and one native TOC/thumbnails sidebar.
TOC clicks navigate; their context menu outputs the exact destination. Rectangle
embeds support native image-width syntax. Its persisted PDF output mode routes
every PDF link action either to the clipboard or into the last open Markdown
note at the cursor; it never does both and does not create a new note. The
focused test results, known failures and verified artifacts are in the recent
[`HANDOFF.md`](../HANDOFF.md) entry. Commons and both consumer changes are
checkpointed locally. Do not repeat accepted work: document-only two-page
views, native TOC reveal, annotation
Copy format, armed/live colors, justified contours, late rectangle layout,
painted preview colors/dimming, and source-note tab reuse/reference flash.
The newest arrival repair is verified in isolation, not accepted in Main.
Right-click or double-click a mark to open its
source link for manual removal. Reload HTML++ and Steady Links for real-app
review; the newest handoff records verified bundle hashes and the latest
focused command results, including the preview test failure.
Do not redo accepted copy, preview or backlink work. Virtualization, PDF++ selection
coexistence and real-device mobile gaps remain open; do not describe them as
proven. After user review, run the full Commons and impact-required consumer
gates plus HTML++'s full build and browser suite; do not treat the unintended
failed Commons check as a passing gate.

Read each affected checkout's exact root and applicable nested `AGENTS.md` or
`AGENT.md`. Use original checkouts under `C:\Users\scott\repos` on
`commons-adoption`; print cwd, Git root and branch before work. Use direct
Git Bash, never PowerShell. The Stage 13.3 commits were published before this
stage; the Stage 13.4 commits are local checkpoints, not authorization to push,
tag or release.

Read the plan's outcome, invariants, decision table and Stage 13.4; then read
the newest [`HANDOFF.md`](HANDOFF.md), [`../HANDOFF.md`](../HANDOFF.md) and
[`../CHECKLIST.md`](../CHECKLIST.md) entries. Consult
[`../testing.md`](../testing.md) for debugging or app-level discrepancies and
[`../LINK-FORMATS.md`](../LINK-FORMATS.md) for link-format changes.

## Immediate next action

The user says scrolling remains laggy. Investigate it before asking for the
Stage 13.4 review; full validation and publication remain unauthorized.
The latest run of the three required preview specs and two probes passed 24
of 25 cases; its `Transport destroyed` failure passed on a focused rerun.
The new sustained-arrival regression also has a known intermittent PDF.js
console failure. Main's scrolling still needs a traced cause and a tested fix;
no full gate is authorized yet.

1. Investigate the explicit PDF
   `C:\Users\scott\obsidian\Main\lit\lit_sources\Yan25kneeArthritisExerciseMod.pdf`
   and source note `C:\Users\scott\obsidian\Main\Untitled.md`. The user reported
   smooth scrolling, thumbnails and TOC reveal with HTML++ off, but lag with it
   on. Preview speed improved substantially. Do not automate the personal vault.
2. Compare equivalent *cold* rendering of the same pages with the plugin/rule
   enabled and disabled; warmed pages invalidated the previous live comparison.
   The trace's PDF.js `_appendElement`/`moveElementInDOM` ordering and forced
   recalculation are a lead, not proof of the invalidation's cause. Inspect
   relevant selector invalidation, DOM size, PDF.js accessibility/text-layer
   lifecycle, other loaded plugins, themes, and 1.15.0/1.15.1 differences;
   distinguish hypotheses with bounded observations before changing code.
   Avoid assuming that the selector which matched invalidated nodes caused them.
3. Use a disposable profile with synthetic notes and the supplied PDF. Compare
   equal page/scroll workloads, actual loaded artifact, runtime and render/cache
   state; account for hidden-window/throttling differences. The earlier
   isolated rule-on/off comparison and PDF++ control did not reproduce the
   seconds-long real-app cost. When needed, request one bounded manual action
   and inspect the resulting live evidence without modifying vault settings.
4. Turn an observed cause into a focused failing regression and preserve
   existing visual/keyboard behavior. Then build and verify affected artifacts;
   explicitly leave the real-app outcome unverified until the user tests it.
5. After the scrolling investigation, review the single-row toolbar/native TOC
   and thumbnails, TOC reveal, annotation Copy in Inline versus Compact quote
   format, and exclusive Note/Copy output routing.
6. Check colored text selections during/after dragging, saved selection and
   native annotation preview colors, and desaturation of other annotations.
   The earlier tests missed stock yellow underpaint; the new tests inspect
   final screenshot pixels rather than just CSS classes.
7. Check rectangle preview centering, native embed width syntax such as
   `![[sample.pdf#page=2&rect=60,180,540,420|240]]`, and visible arrival flashes.
   Check existing destination-tab reuse and cold-open one-motion navigation.
   The saved-position scroll case is preservation coverage, not a demonstrated
   pre-fix failure.
8. For a remaining bug, use one bounded observation and a failing regression
   before changing code. Only after explicit user verification or a request
   for full gates run Commons' full check, the impact-required consumer
   checks/builds and HTML++'s full build/browser suite. Do not advance to
   Stage 13.5 or publish without authorization.

## Preserved checkout state

All three original checkouts were clean on `commons-adoption` after their
Stage 13.4 commits. Verify branch, HEAD, staged and dirty status on first use;
do not discard later work.

| Checkout under `C:\Users\scott\repos` | HEAD checkpoint | Preserved changes |
| --- | --- | --- |
| `obsidian-commons` | `ab08961` plus this handoff update | Stage 13.4 source, tests and docs |
| `obsidian-html-plus-plus` | `7fd928e6e54c` | Stage 13.4 source, styles and tests |
| `obsidian-steady-links` | `0b64e954b54a` | PDF-provider hold delay; ignored rebuilt root `main.js` |

Do not clean/reset the worktrees or switch branches. The temporary real-PDF
performance probe and native-control/phase logs were removed from the checkout;
the diagnostic script is retained only in session storage. No dependencies were
installed or changed.

The two root `main.js` hashes were rechecked during handoff and still match
the newest root [`HANDOFF.md`](../HANDOFF.md):

- HTML++: `e836159881ee3b0d7b9632637026cac4ade2c2abe4353ad5c8bc11c94c191eb8`.
- Steady Links: `1ac22ec541aa89eecea34ae43cbf05b21f9198bd8e140d355ed6c3d8fffb1598`.

Reuse those bundles/checks while their relevant inputs remain unchanged.
This handoff changes documentation only; do not rebuild merely for a new
session. The supplied PDF and note were not modified; do not search for vaults
or automate the real vault to reproduce the disposable tests.

## Where to resume in code

- Commons `src/internals.ts`: native TOC adapters, construction/pending-view
  hooks, positive-layout and paused-render readiness.
- Commons `src/pdf/navigation.ts`: prepared rich destinations and rectangle
  render-before-flash; preserve cancellation and later plugin patches.
- Commons `src/pdf/index.ts` and `src/preview-focus/index.ts`: preview paint,
  late fitting/recentering, native embed sizing and justified contours.
- HTML++ `src/main.ts`, `src/view/pdf-toolbar.ts`, `styles.css`: output routing,
  native toolbar integration, selection tools and native annotation Copy.
- HTML++ `tests/obsidian-app/pdf-toolbar-review.spec.ts`,
  `pdf-preview-paint.spec.ts`, `pdf-page-view-copy.spec.ts` and the final
  regression in `pdf-plus-copy-golden.spec.ts`: latest focused app coverage.

## Scope and boundaries

- The user authorized Markdown note insertion. The toolbar's persisted output
  mode sends every PDF page, view, outline, rectangle, text-selection or annotation link
  either to the clipboard or to the cursor in the last open Markdown note. It
  does not create a note; PDF-file writes remain deferred.
- Extract only proven shared palette, copy and sidebar pieces; preserve
  HTML-specific controls, accepted layouts, focus and keyboard behavior.
- The single-row shared/native toolbar, rectangle embed-copy, page/view actions,
  native hierarchical TOC navigation/context-menu output, note/clipboard routing and navigation-only thumbnails
  are implemented. Rectangle destinations and visible crop pixels have been
  compared with PDF++ across zoom, rotation and crop boxes; disposable tests
  cover outline behavior and durable note output. Real-vault visual review
  remains pending.
- Preserve saved-link-derived PDF highlights and source navigation, unchanged
  PDF bytes, PDF++ coexistence, Steady Links, existing HTML annotations and
  settings precedence. A highlight disappears when its last saved link is
  removed, as the user requested.
- No PDF-file writes, direct annotation engine, plugin renaming, settings or ID
  migration, disabling PDF++, vault relinking, dependency pinning, tag,
  release or Stage 14 work is authorized by this handoff. Preserve mobile
  support without claiming parity.

## Evidence and workflow

1. Run `node scripts/inventory.mjs impact` before and after source or contract
   changes. Read sibling instructions and findings when the report or task
   makes them relevant. Search platform and commons facilities before adding
   shared logic; keep undocumented Obsidian accesses in guarded internals.
2. Use synthetic fixtures and the existing disposable Obsidian harness with an
   isolated profile/vault and loopback automation. Verify the loaded artifact,
   actual user input path, painted result and persisted bytes. Never automate
   against a personal vault.
3. Add focused regressions before behavioral changes and verify the expected
   pre-fix failure. The current targeted tests and fast HTML++ bundle are
   recorded in the handoff. Commons `AGENTS.md` requires user verification
   before its full and impact-selected consumer gates. Build and verify
   affected artifacts in their original checkouts.
4. The earlier, pre-feedback Stage 13.4 focused checkpoint passed: Commons 181 selected tests
   plus the two-test link-format suite, HTML++ 44 selected unit tests, both
   typechecks and changed-runtime normal/community lint. The 42 disposable
   app cases passed across three commands (5 arrival, 36 remaining preview/UI,
   1 live-color case), including all three required preview specs. Exact
   selectors and limitations remain in the earlier root handoff entry. These
   are historical checks, not verification of the latest repairs. A recent
   entry records the latest 8 targeted backlink tests, combined preview run,
   earlier failing arrival console assertion and incomplete stock-thumbnail
   comparison. None is a full Commons/consumer gate or HTML++ full
   build/browser-suite pass.
5. Stage 13.3's disposable tests cover reload, reopen, zoom/rotation,
   overlapping and simultaneous views, stock text selection, source edits,
   rename/deletion and Incremental Search coexistence. PDF++ 0.40.31's own
   layer blocked selection in the disposable fixture even with HTML++
   disabled. The user reported their selection interaction worked, but that
   does not establish the fixture's PDF++-enabled case. Actual page
   virtualization and mobile parity were not verified.
6. Update the checklist and newest-first handoffs. Publication needs separate
   authorization. Continue authorized work rather than pausing at an
   arbitrary checkpoint.
