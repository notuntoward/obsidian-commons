# HTML++ and PDF++ annotation integration

Status: Stage 13.0 scope decisions, copy-output evidence and disposable
rendered-target verification are recorded. Stage 13.1's desktop checkpoint is
validated. Stage 13.2 implementation and automated desktop validation are
complete, and the user reports that its visual test passes. Stage 13.3's
desktop checkpoint and latest highlight appearance were accepted and its
affected full gates passed; virtualization, PDF++ selection coexistence in
the disposable fixture and real-device mobile verification remain open.
Apple, mobile and cloud-sync testing is deferred to the final Stage 13.8.
This is Stage 13 of the
[keyboard-peek plan](../keyboard-peek/PLAN.md#stage-13--html-and-pdf-annotation-integration-in-progress),
after its completed Stage 12 and before its deferred multi-format Stage 14.
The [HTML++ recovery plan](../../../obsidian-html-plus-plus/docs/RECOVERY_PLAN.md#pdf-annotation-integration)
retains its own Phase 16 equation and graph capture gate.

## Outcome and boundaries

Extend HTML++ into an HTML and PDF reader/annotator with PDF++-compatible
links, annotations and note workflows, while preserving HTML++ and Steady
Links' existing navigation, embeds and enhanced previews. Inventory all
annotation and note-creation features in PDF++ 0.40.31 and relevant earlier
maintained versions before deciding parity; do not silently exclude direct PDF
editing or other requested features. The user decides any exclusions.

Working recommendations, not decisions:

- Start with Obsidian's native PDF viewer, an annotation overlay driven by
  links saved in Markdown, and no PDF-file writes. Compare a replacement
  viewer only if evidence shows the native adapter cannot meet a requirement.
- Share palette, copy formatting, sidebar and backlink discovery only where
  the two real formats fit. Keep HTML snapshot edits, Markdown backlinks and
  PDF-file annotations as distinct storage and undo models.
- Preserve Steady Links' independent behavior during migration; transfer PDF
  link reading/rendering to the combined plugin only after the standalone,
  mobile and coexistence behavior is decided and the handoff is proven.
- Consider native PDF annotation writing separately; do not choose MuPDF,
  PDFium or another writer until the required behavior is tested.

Existing link forms and user data remain usable. No change of plugin ID,
settings, installed plugins, vault links, release, tag or dependency flip is
authorized by this planning document.

## Checkpoints and continuity

Each numbered stage is a visible checkpoint, not an automatic stop or a
requirement for a new session. At each exit, update its checkboxes and record a
short progress report: delivered behavior, evidence and limitations, changed
repositories, remaining work and any specific action needed from the user.
Give the user concise progress updates at meaningful phase changes; they can
review or redirect the work at any checkpoint without being asked to say
"continue". Keep a dated, newest-first entry in `docs/keyboard-peek/HANDOFF.md`
and update its `NEXT-SESSION.md` when work stops or changes stage.

Continue to the next authorized ready task in the same turn if no user action,
decision, verification or other real blocker is required. Do not pause merely
because a stage ended, a report was written, or the AI wants a review. Never
infer approval for an explicitly gated choice or verification from silence.
When a decision or required verification is pending, explain exactly what the
user must decide or do, perform independent authorized work that does not
bypass that gate, and stop only when no such work remains. For commons
source/API changes, its `AGENTS.md` requires user verification before the full
commons/consumer gate; focused iteration tests and independent planning may
continue without running that gate early.

## Cross-stage invariants

- Preserve Stage 12's `page`, `selection`, `annotation`, `rect` and `offset`
  behavior, rectangle embeds, PDF++-present behavior and improved previews.
  Stage 13.1 added separately tested `search=` dispatch: following a search
  link must run PDF.js find and reveal its result without a second Enter.
- Test actual source-mode and reading-view inputs, keyboard peek, pin, open,
  zoom, pan, dismiss and focus restoration; test main and pop-out windows.
  Assert the target and painted result, not just a popover or element.
- Commons' peek registry arbitrates only its providers. Reading-hover handlers,
  leaf-state and embed-factory wrappers need their own single-owner lifecycle.
  Preserve Watchword timestamp/screenshot peeks and Markdown-only fallback.
- Use `commons/pdf`, `commons/links`, `commons/color`, `commons/search` and
  existing window/focus helpers where applicable. Keep undocumented Obsidian
  access in commons' guarded internals. Do not copy Incremental Search's
  PDF.js search controller or treat its cleanup module as a general annotation
  layer. New shared contracts must have real consumers and focused tests.
- Preserve PDF++ link spelling, unknown parameters and custom color names where
  applicable. Add executable examples to `commons/src/links/formats.json`
  for new or changed link formats. Never use a transient PDF++ `.selected`
  span as the identity of every backlink.
- Use disposable Obsidian profiles and synthetic PDFs/notes for automation,
  never a personal vault. Verify the loaded consumer artifact and record
  runtime versions, external inputs, skipped tests and limitations. Do not
  claim real-app acceptance from fixtures alone.
- For source/API edits, use targeted regression tests during iteration; follow
  commons `AGENTS.md`'s user-verification gate before its full check and
  impact-selected consumer checks. Preview changes also run the applicable
  disposable checks in [`../testing.md`](../testing.md). Build and verify each
  affected consumer's artifact once after its final relevant edits; record
  checks, test counts, browser/app status and manual gaps independently.

## Stage 13.0 — Scope and evidence before implementation

- [x] Inventory PDF++ 0.40.31 and relevant earlier maintained releases against
  source, documentation and settings. Record feature, version, user workflow,
  input/output format, platform, dependency and evidence; distinguish link
  following, backlink highlights, direct PDF annotations, note creation,
  copy templates, embeds, navigation and other viewer features. Include
  existing HTML++ and Steady Links behavior and mark unverified claims.
- [x] Build a feature/parity matrix: required, explicitly deferred, excluded
  only by user decision, or needing investigation. Include `search=`, custom
  colors, PDF notes, outline/thumbnails, rectangle links and direct editing.
- [x] Record decisions on PDF storage modes and editing safety; PDF++ present
  coexistence per feature; Steady Links-only behavior; mobile support;
  settings migration/conflicts; plugin name versus ID; and ordering relative
  to HTML++ Phase 16. Identify any user decision that gates a later stage.
- [x] Pin PDF++ 0.40.31 as the initial compatibility reference and define the
  fixture cases for both directions: PDF++-copied links must be consumed by
  the integrated reader, and integrated-plugin links must reopen in PDF++ and
  stock Obsidian where supported.
- [x] Capture actual PDF++ outputs and verify source-to-copy behavior for
  different PDF.js text layers, repeated text, ligatures, multi-line and
  rotated selections.
- [x] Reopen every captured output through standalone and combined paths and
  assert its rendered selection target with a page-only control and constrained
  viewport.
- [x] Present the proposed scope, open decisions and acceptance matrix to the
  user.
- [x] Record the user's decisions before starting any gated implementation.

**Exit:** a reviewed feature matrix and recorded decisions sufficient for the
next stage; unresolved later decisions remain visible, not assumed.

### Stage 13.0 evidence and proposed matrix (2026-12-15)

This is a proposal, not a feature-scope decision. No PDF annotation integration
or settings migration has started.

**Compatibility references**

- Pin the initial comparison to [PDF++ 0.40.31](https://github.com/RyotaUshio/obsidian-pdf-plus/releases/tag/0.40.31),
  tag commit `6a3218b9c506076b405438489e614bc9e22b833b` (released 2025-08-30).
  Its [README](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/README.md),
  [settings](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/settings.ts),
  [link-copy code](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/lib/copy-link.ts)
  and [color palette](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/color-palette.ts)
  were reviewed. PDF++ complements Obsidian's native viewer, but relies on
  private APIs and explicitly warns that updates may break it.
- Relevant earlier references: [0.40.30](https://github.com/RyotaUshio/obsidian-pdf-plus/releases/tag/0.40.30)
  has the same Obsidian 1.9 selection workaround; [0.40.29](https://github.com/RyotaUshio/obsidian-pdf-plus/releases/tag/0.40.29)
  records maintenance and settings changes; [0.40.0](https://github.com/RyotaUshio/obsidian-pdf-plus/releases/tag/0.40.0)
  rewrote Vim mode; [0.39.26](https://github.com/RyotaUshio/obsidian-pdf-plus/releases/tag/0.39.26)
  reports no functional change in that patch release. The reviewed
  [0.39.26 settings](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/0.39.26/src/settings.ts)
  and [selection-link source](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/0.39.26/src/lib/copy-link.ts)
  provide the earlier comparison; the [0.40.30 selection-link source](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/0.40.30/src/lib/copy-link.ts)
  confirms when its text-layer index adjustment appeared. The 0.39.26 and
  0.40.31 settings both default `enablePDFEdit`, `defaultWriteFileToggle` and
  `autoPaste` to false, and enable backlink highlighting. Their selection
  link source is not equivalent: 0.39.26 uses the raw text-layer index,
  while 0.40.30/0.40.31 subtract `textDivFirstIdx`. Compatibility with older
  links therefore needs real round-trip evidence, not just matching parameter
  names.
- The disposable HTML++ app suite pins the official 0.40.31 release. Existing
  Stage 12 app specs verify opening, previews, navigation and rectangle
  embeds, but use hand-authored links. Existing commons parser fixtures cover
  representative PDF++-style strings; neither set proves that the current
  PDF++ UI generated those exact strings for the required selection cases.

**Feature inventory**

| PDF++ capability and workflow | Evidence / current local behavior | Recorded initial classification |
|---|---|---|
| Follow page, text-selection, annotation-ID and offset links | PDF++ README/source and Stage 12 disposable matrix. Stock Obsidian natively follows these forms; Steady Links retains preview/navigation behavior. | Required: preserve existing behavior and verify links both ways. |
| `rect=` links, rectangle annotations and cropped embeds | PDF++ documents `rect=x1,y1,x2,y2` in PDF user-space units, optional `width=`, and PDF++-specific cropped-image embeds. Stage 12 added rectangle navigation/crop support without PDF++. | Required: preserve both link navigation and existing crop behavior; compare geometry to real PDF++ outputs. |
| `search=` links | PDF++ has search settings for match options. Steady Links currently parses search-only links but falls back to page 1; full search matching is not implemented. | Investigate separately; no search-parity requirement yet, and retain the current fallback. |
| Markdown backlink highlights and custom colors | PDF++ draws a viewer overlay from vault backlinks; its default enables highlights, with named colors, a default color and optional `color=` link parameter. These overlays do not write PDF bytes. Steady Links currently enhances previews/navigation, not this annotation workflow. | Required: durable Markdown links as the source of overlay highlights and color support. Investigate unknown colors and fallback behavior. |
| Copy selection/annotation/page links; palette, display formats and templates | PDF++ copies Obsidian links, supports color-specific actions and customizable JavaScript templates; its source maps selected PDF.js text-layer indices and character offsets. Mobile has a separate copy-action setting. | Required: compatible selection-to-link/copy workflow. Template-variable parity and mobile interaction need investigation. |
| Markdown notes / note workflows | PDF++'s primary annotation model is Markdown backlinks, with quote/callout/embed templates and optional auto-paste into a configured Markdown target. The user authorized Stage 13.4 insertion at the cursor of the last open Markdown note, selected by one persisted toolbar/settings mode for every PDF link action. It never also copies and does not create a new note. | Implemented for page, view, outline, rectangle and text-selection links. Direct PDF-file writes remain deferred. |
| Direct PDF annotations and annotation-content editing/deletion | PDF++ describes direct file editing as experimental; `enablePDFEdit` and the default write-file toggle are false. PDF++ also warns about limitations and viewer reloads; its [write-file module](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/lib/highlights/write-file/pdf-lib.ts) uses a PDF library for writes. | Defer implementation; assess feasibility in 13.5. Any PDF-file write remains gated by a separate explicit approval before 13.6. |
| Outline, thumbnail, page-label and page-composer actions | PDF++ can copy/link outline entries and thumbnails; it also edits outlines/labels and can insert, remove or extract pages with vault-link updates. | Deferred from the initial scope, not excluded. |
| Internal/external PDF links, tab/focus/history behavior, embeds and viewer options | PDF++ adds internal-link previews/history, link copying, tab/focus policies, embed controls and desktop external-app integration. Stage 12 has its own narrower, verified preview/navigation contract. | Preserve current local behavior; coexist per feature and do not auto-disable, uninstall or override PDF++. |
| Vim, bibliography popovers and other viewer enhancements | Documented in PDF++ README/settings; not required for PDF link/annotation storage itself. | Deferred from the initial scope, not excluded. Revisit only if the user requires them. |

**Existing local contracts and decisions**

- [HTML++](../../../obsidian-html-plus-plus/README.md) is a SingleFile-compatible
  HTML snapshot reader/annotator. Highlights and notes are written into the
  HTML snapshot with its own patch-based undo/recovery model. Its existing
  `#q=` quote links and persisted `#hl=` highlight links remain distinct from
  PDF links. Its current plugin ID/name are `html-plus-plus` / `HTML++`.
- At the 13.0 baseline, [Steady Links](../../../obsidian-steady-links/src/main.ts)
  kept PDF link detection, keyboard and reading-view previews, readable zoom,
  and rectangle navigation/crop integration. It preserves stock
  `page`/`selection`/`annotation`/`offset` behavior, handles `rect` when
  PDF++ is absent, and leaves PDF++'s rectangle handling to PDF++ when present.
  `search=` is only a page-1 fallback. Its `keyboardPeek`,
  `readablePreviewZoom` and `unifiedPdfPreview` values are independent settings;
  defaults are enabled. Its plugin ID/name are `steady-links` / `Steady Links`.
  Stage 13.1 moved those implementations into [commons/pdf](../../src/pdf/index.ts);
  shared navigation now coexists with PDF++ and dispatches `search=` through
  PDF.js find rather than the historical page-1 fallback.
- Prior decision: the PDF++ PDF-to-Markdown preview is reported broken and need
  not be preserved. This does not authorize removing other PDF++ features,
  changing the unified-preview default, disabling PDF++, or changing either
  plugin ID. The Stage 12 report also found that PDF++ 0.40.31 lacks expected
  `textDivs` in one preview path and that selection indices may address
  different items; PDF++ uses selected spans for readable zoom there. The
  current app tests do not establish copied-link correctness for those cases.
- HTML++ Recovery Plan Phase 16 remains equation/graph image capture. Its
  sequencing relative to PDF rectangle links is explicitly undecided; the
  outputs and safety gates are distinct.

**Decisions recorded (2026-12-15)**

| Decision | Current proposal | Status / later gate |
|---|---|---|
| Core parity | Compatible link following, Markdown backlink highlights, selection-to-link/copy workflow, colors and rectangle links are required; investigate search separately. | Recorded; gates 13.1 scope. |
| PDF storage and editing safety | Opt-in desktop direct editing with Cantoo (the PDF++ library): staged save, atomic rename and a conflict check; Save As on conflict. Markdown-backed links/overlays remain. | User approved 2026-12-18; mobile out of scope. Stage 13.6 is experimental; disposable PDFs only until its gates pass. |
| PDF++ coexistence | Coexist per feature; do not auto-disable, uninstall or override PDF++. | Recorded; gates 13.1 ownership matrix. |
| Steady Links alone | Preserve current behavior until equivalence is proven, then decide long-term ownership. | Recorded; gates settings/provider migration. |
| Mobile | Preserve current mobile behavior; claim full parity only after platform tests in Stage 13.8. | Deferred to the final platform-testing stage; direct PDF editing remains desktop-only. |
| Settings migration/conflicts | Keep current settings independent during transition; migrate only with an explicit mapping and precedence. While Steady Links is enabled, its PDF preview settings take precedence; HTML++ provides the fallback when it is disabled. | Precedence implemented in 13.1; no settings migration. |
| Plugin name versus ID | Keep both IDs and display names unchanged for now. | Recorded; gates manifest/settings migration. |
| Order versus HTML++ Phase 16 | Do Stage 13 first; keep Phase 16 separately gated and reassess afterward. | Recorded; Phase 16 capture approval remains separate. |
| Golden-fixture directions | Capture actual PDF++ UI copy output for the integrated reader; also verify integrated-plugin output opens in PDF++ and stock Obsidian where supported. | Recorded; gates fixture acceptance. |

**Actual copy-output evidence (2026-12-16)**

The disposable HTML++ app test
[`pdf-plus-copy-golden.spec.ts`](../../../obsidian-html-plus-plus/tests/obsidian-app/pdf-plus-copy-golden.spec.ts)
captures PDF++ 0.40.31's yellow-palette clipboard writes after real mouse
selections. It verifies the selected text before copying and asserts these
exact outputs:

- Baseline: `[[sample.pdf#page=2&selection=2,0,2,46&color=yellow|sample, p.2]]`
- Repeated text (second occurrence): `[[sample.pdf#page=2&selection=8,0,8,15&color=yellow|sample, p.2]]`
- ToUnicode `fi` ligature: `[[sample.pdf#page=2&selection=10,0,10,6&color=yellow|sample, p.2]]`
- Split text-layer items: `[[sample.pdf#page=2&selection=11,0,13,6&color=yellow|sample, p.2]]`
- Multi-line: `[[sample.pdf#page=2&selection=14,0,15,14&color=yellow|sample, p.2]]`
- Rotated text: `[[sample.pdf#page=2&selection=16,0,16,12&color=yellow|sample, p.2]]`

The app used Obsidian 1.15.1 and the pinned PDF++ 0.40.31 release. Steady
Links' original-checkout `main.js` was verified in the disposable vault by
SHA-256 (`403bc886c28034019cd2e2aa7c641f18743717e8f4f43f7bf290af323781ea7d`).
The baseline copied link was reopened by clicking its Markdown link in both
the combined PDF++ + Steady Links path and the stock PDF-viewer path (with
PDF++ and Steady Links disabled). Both reached `sample.pdf`, page 2, with the
baseline text visible; the acceptance test reported no app errors. Clipboard
interception was restored after each write, and the system clipboard was not
written.

The earlier focused acceptance test
[`pdf-plus-copy-golden.spec.ts`](../../../obsidian-html-plus-plus/tests/obsidian-app/pdf-plus-copy-golden.spec.ts)
reopens all six captured outputs in separate disposable Obsidian launches:
combined PDF++ + Steady Links, and stock Obsidian with both plugins disabled.
For each link it checks the parsed page/range, independently resolves it against
`.textLayerNode[data-idx]`, applies the character offsets, compares the
resulting text to the actual copied selection and verifies every selected text
node intersects the PDF viewport. This does not establish that the viewer
actually highlighted or scrolled to that exact range. The six indices/ranges are
baseline `2`, repeated phrase `8` (the second occurrence), ligature `10`,
split items `11–13`, multi-line `14–15` and rotated text `16`. The exact
character offsets are taken from the captured golden strings, which the same
test asserts byte-for-byte.

A first diagnostic compared ranges with top-level text-layer child positions
and falsely suggested mismatches. PDF.js inserts children whose positions are
not the range indices; the correct mapping is `data-idx`. This matches the
pinned PDF++ implementation (`highlightText` indexes `textDivs` by the range)
and was verified in both runtime paths. The combined-path test also avoids
using `activeLeaf` as a proxy: Obsidian can leave the Markdown leaf active while
the target PDF view already contains the new subpath.

The baseline/repeated diagnostics found no native `window.getSelection()`
text selection or separate selection overlay, so the rendered-target gate
remained open at that point. Backlink highlight rendering remains a separate
Stage 13.3 requirement. Reciprocal links generated
by the integrated copy workflow are
deferred to Stage 13.2, where that workflow is introduced. Rapidly detaching
and reopening PDF leaves while PDF++ remained enabled did produce
`pdfViewer` null errors; those errors were not suppressed, and the final
separate-launch test does not trigger that lifecycle churn.

**Validation:** `npm run test:obsidian -- tests/obsidian-app/pdf-plus-copy-golden.spec.ts`
passed (1 test; six independently resolved ranges in both paths; zero app
errors); it does not establish the rendered-target gate. The focused
existing stock-selection case also passed:
`npm run test:obsidian -- tests/obsidian-app/pdf-stock-navigation-matrix.spec.ts -g "stock PDF navigation: wiki reading click selection"`.

**Rendered-target follow-up (2026-12-15):** the updated disposable test uses a
120-pixel viewer and a taller synthetic PDF. A page-only link first proves all
six text ranges are outside the viewport. The test then clicks each PDF++-copied
selection link, starting with a simple selection and adding repeated text,
ligatures, split text, multiline text and rotation. In both PDF++ with Steady
Links and stock Obsidian with both disabled, it checks the actual character-range
fragment geometry intersects the viewport; for repeated text, the other
occurrence is outside it. This establishes navigation in the synthetic setup,
not the presence of a painted highlight or behavior in a user's vault. The
hidden desktop and disabled background-throttling flags are test limitations.

The user later reported that the manually supplied synthetic PDFs showed no
text: their text had been painted the same color as the background. The
geometry assertions did not catch that. The fixture and supplied PDFs were
corrected; decoded-pixel checks of the saved PDFs and all six selection targets
now pass in an isolated Obsidian profile. User verification remains pending.

`npm run test:obsidian -- pdf-plus-copy-golden` passed (1 test, all six cases
in both paths, no app errors); `npm run typecheck` passed in HTML++. The runtime
version was not recorded in this run. No PDF annotation runtime, settings,
plugin ID, release or vault link was changed. Stage 13.0's rendered-target
check is complete; Stage 13.1 had not started at this historical checkpoint.

## Stage 13.1 — Preview ownership and safe migration

Desktop checkpoint validated on 2026-12-16: user acceptance, the full commons
gate, all 12 required consumer checks and the applicable browser/app checks are
recorded in [`../HANDOFF.md`](../HANDOFF.md). No supported platform is dropped;
real-device mobile coverage remains an explicit follow-up, not a parity claim.
Stage 13.2 can begin with the existing ownership/settings behavior preserved.

- [x] Split PDF target detection from Steady Links' Markdown provider without
  changing either behavior; retain its HTML++ Markdown fallback arbitration.
  Share or move the existing PDF preview enhancer and reading-hover path
  without duplicating implementation.
- [x] Design and test per-feature ownership for PDF peeks, reading hovers,
  leaf-state navigation and rectangle-embed factory hooks. Handle both plugin
  load/unload orders, active sessions and PDF++ present/absent. Suppress
  duplicate handlers without suppressing a legitimate fallback.
- [x] Preserve settings under the 13.0 decision without migrating stored values:
  retain independent
  `keyboardPeek`, `readablePreviewZoom` and `unifiedPdfPreview` semantics,
  including conflicting pre-existing values and absent settings.
- [x] Verify the desktop Steady Links-only, combined-plugin-only, load-order,
  Watchword and PDF++ on/off combinations. Preserve Steady Links-only and
  mobile behavior; no retirement or platform change is authorized.
- [ ] Run real-device mobile ownership/navigation/selection smoke tests before
  claiming mobile parity. Deferred to Stage 13.8; desktop fixtures and browser
  emulation are not that evidence.
- [x] Extend the existing keyboard-peek matrix and PDF preview/navigation/
  embed disposable tests. Assert exact targets, visual outlines, zoom, focus,
  crop pixels, cleanup and restoration, not merely registration. Update
  `testing.md` paths if ownership or test locations change.

**Exit:** before/after behavior is equivalent for all retained configurations;
exactly one owner handles each operation and existing HTML/Markdown/Watchword
previews are unchanged. No new annotation features in this stage.

## Stage 13.2 — PDF++-compatible selection links and copy workflow

- [x] Add PDF selection-to-link creation on the native PDF view, using actual
  PDF++ golden outputs and verifying reciprocal navigation with PDF++ enabled
  and absent. Preserve page, index/offset, color, encoding and template
  semantics; handle unsupported or ambiguous selections visibly.
- [x] Reuse HTML++ copy-preset formatting where compatible; add PDF-specific
  fields without changing existing HTML templates or copy/auto-paste behavior.
  Verify clipboard denial and stale or missing target editors.
- [x] Offer the agreed palette and copy controls without mutating PDFs. Make
  clear that a copied link becomes a durable backlink highlight only when
  saved in a note. Verify multiple windows, dark/light themes and keyboard use.

**Exit:** copied links reopen the correct text and render the expected output
in both implementations; existing HTML workflows remain unchanged.

## Stage 13.3 — Backlink highlights and note navigation

- [x] Extract the reusable portion of HTML++ backlink discovery: use resolved
  destinations to find source notes, then inspect cached links and embeds for
  their subpaths and source positions. Preserve duplicate occurrences, source
  location, rename/delete updates and unresolved links.
- [ ] Render independent PDF backlink highlights in a dedicated layer.
  Resolve each target separately; handle page virtualization, text-layer
  recreation, zoom/rotation and multiple simultaneous PDF views. Show
  unresolved/ambiguous targets rather than highlighting the wrong text.
- [x] Support the agreed colors, opening source notes and overlapping backlinks.
  Test cached-index refresh after link edits, renames, deletions and
  copy-without-paste; keep source notes and PDF bytes unchanged. The PDF link
  note-output workflow and sidebar navigation were deferred to Stage 13.4;
  direct PDF-file writes remain deferred.
- [ ] Exercise visible overlaps with Incremental Search's native PDF find,
  PDF++ when enabled, and existing HTML++ annotations. Neither plugin may
  remove the other's visual layers or break selection/search.

**Exit:** saved note links paint the correct selections, point back to the
correct source occurrence and survive reload; no PDF bytes change.

## Stage 13.4 — Shared controls, sidebar and PDF-specific link actions

- [x] Add a persisted PDF link output mode, toggled from the PDF toolbar.
  Every PDF link action writes exclusively to the clipboard or inserts at the
  cursor in the last open Markdown note; note writes are saved, no new note is
  created, and PDF-file writes remain deferred.
- [x] Reuse the native PDF TOC/page-thumbnail sidebar. Selecting a thumbnail only
  navigates to that page; it does not copy a link or create a note.
- [x] Extract shared toolbar root/button primitives used by both HTML and PDF;
  combine shared annotation controls and native page/zoom controls in one row.
  Page/View actions share the Links/format menu; keep PDF actions separate from
  HTML history, state and target representations.
- [x] Reuse the palette, highlight actions, and link-format control where
  behavior is shared. Keep native PDF page/zoom navigation and HTML snapshot
  editing distinct. The user accepted this checkpoint for now (2026-12-18).
- [x] Add PDF rectangle selection that copies a colorized Markdown embed link,
  plus page/view link actions. The disposable test verifies the dragged
  rectangle against the rendered PDF viewport transform and confirms unchanged
  PDF bytes and note contents; no image attachment or PDF write occurs.
- [x] Reuse native hierarchical TOC navigation and reveal. Its context menu
  outputs links through the shared outline resolver and Note/Copy preference.
- [x] Apply link format to native annotation Copy; preserve live selection color,
  preview target color and contextual dimming, and continuous justified contours.
- [x] Stabilize late rectangle preview fitting, support native embed width syntax,
  and prepare warm/cold destinations before centering and visible arrival flash.
- [x] Compare rectangle links and displayed crop pixels with PDF++ fixtures
  across zoom, rotation and crop boxes.
- [ ] Revisit HTML++ Phase 16 only according to the recorded sequencing
  decision: image capture and PDF coordinate links have distinct output and
  safety gates, even if a gesture or control is shared.

**Exit:** wide and narrow toolbar/sidebar states and actual PDF/HTML actions
work in their supported modes; no accepted HTML behavior regresses.

The shared controls passed the focused disposable checks. Three broader PDF
preview cases reported a PDF.js annotation-layer render-order error. Carry
that limitation forward; it is not a passing preview gate.

## Stage 13.5 — Direct PDF annotation feasibility and engine choice

**Assessment concluded: go for opt-in direct editing on desktop.** The user
approved the design on 2026-12-18 and excluded mobile. Tests stay on
disposable PDFs until Stage 13.6 passes its gates.

- [x] Compare the existing PDF++/pdf-lib approach, MuPDF.js, PDFium/EmbedPDF
  and any suitable maintained TypeScript alternative against the required
  operations. Record exact versions, licenses/obligations, bundle and memory
  costs, offline packaging, worker feasibility, API coverage and platform
  limits; verify Obsidian distribution constraints rather than assuming WASM
  must be embedded in `main.js`.

- [x] On disposable PDFs, exercise create/read/contents-edit/delete,
  rotated/multiline quads, explicit and custom appearance streams, and classic
  and compressed cross-references. Inspect persisted IDs and paint in
  independent readers, and follow an existing PDF++/Obsidian link after Cantoo
  saves. These are bounded tests, not universal interoperability.
- [x] Test incremental versus full saves, unsupported-document signals,
  external edits, interruption and recovery. Plain in-place overwrite can
  truncate the PDF and lose external edits; a staged save with a conflict
  check and atomic rename passed 13 Windows cases, leaving only a
  milliseconds-wide window between the final check and the rename. Incremental
  append can invalidate whole-file signature coverage, and appearance
  regeneration can erase visible artwork.
- [x] Record the recommendation and limits in
  [WRITER-COMPARISON.md](WRITER-COMPARISON.md): edit in place with the
  PDF++-compatible Cantoo fork behind the staged save; keep foreign
  appearances untouched. PDFium's public low-level binding works
  incrementally but is not needed for the tested new shapes.

**Exit:** Reproducible comparison and an approved direct-editing design.
Obsidian integration of the staged save, production preflight, cloud-sync
clients and power-loss durability were not verified at this checkpoint.
Apple-platform and cloud-sync testing are deferred to Stage 13.8.

## Stage 13.6 — Direct PDF editing on desktop

Experimental and incomplete. Scope and save protocol are in
[WRITER-COMPARISON.md](WRITER-COMPARISON.md#recommendation-and-gates);
mobile is out of scope.

- Current implementation covers note, highlight and square creation, content
  edits and confirmed deletion, revision-bound writes and bounded in-memory
  undo/redo. Synthetic PDF++ coexistence, native copy and PDF note undo/redo
  passed. Poppler independently painted the generated shapes correctly. A
  conservative cross-reference check rejects sampled damaged files and
  unsupported hybrid xrefs, but cannot prove every damaged PDF is refused.
  Manual recovery copies staged files without deleting live stages; unverified
  stages can be incomplete. Save As and recovery require hard-link support.
  PDF++ keeps its menu; selecting an annotation there enables separate
  command-palette edit/delete actions. Rapid history actions reproduced an
  intermittent PDF.js worker error before teardown; Stage 13.7 traced it to the
  refresh returning before the new document loaded and fixed it. See
  [HANDOFF.md](../HANDOFF.md#stage-137--pdf-note-cards-links-and-viewer-refresh).
- [ ] Implement the approved operations behind a narrow writer boundary;
  preserve existing annotations and links, refuse unsupported files visibly,
  and save through the staged file, conflict check and rename, with Save As
  after a conflict. Verify Obsidian notices the change, ignores the
  temporary file and refreshes open PDF views, including PDF++'s.
- [ ] Finish binary-safe undo and bounded memory separately from HTML
  history. Never restore stale bytes over an external change. Test
  interruption, save failure, locked files, external modification, reload and
  multiple views in a disposable vault.
- [ ] Verify written bytes, object references, appearance and reopened behavior
  in the available desktop reader matrix. Test signed/encrypted refusal without
  the research-only MuPDF check. macOS testing is deferred to Stage 13.8 and
  must not be claimed before it is performed.

**Exit:** approved direct-edit workflows pass the non-deferred interoperability
and recovery gates; anything unsupported is visible and documented. The worker
issue was fixed in Stage 13.7; Apple, mobile and cloud-sync testing remain
open in Stage 13.8. If writes are declined, record that decision and leave this
stage unimplemented, not falsely complete.

## Stage 13.7 — Remaining parity and integration

- [ ] Verify the HTML-style PDF notes in the user's app. PDF now shares the
  HTML note chrome: collapsed margin pins, pin hover outline and tooltip,
  toolbar drag/click placement on detected blocks or highlights, linked
  highlight flash, autosave and shared menus. Notes are written with standard
  `/Popup`, `/Rect` and `/Open` fields for other readers. The disposable
  `note-parity.spec.ts` requires equal HTML and PDF observations, including
  the N key, the paragraph context-menu note, image anchors with Copy image,
  local drafts and the recovery dialog. Automated parity and full stage gates
  pass (2026-12-22); the Main-session check remains.
- [x] Implement a link that opens an attached PDF annotation note, including
  HTML's conditional "Copy note link" action. The user deferred this parity
  work from Stage 13.6; a highlight link alone does not open the note.
  Reuse the shared `HighlightActions.copyNote` menu path rather than adding a
  PDF-only menu. Define and test a distinguishable note target that preserves
  ordinary PDF annotation links and PDF++ compatibility; route it to the
  attached note, not just the highlight. Cover notes present, absent, removed,
  and edited, plus HTML/PDF menu parity and actual link navigation in the
  disposable app with PDF++ enabled and disabled. The PDF++ run disables its
  page-following View Sync callback in the disposable profile; see below.
- [x] Investigate and resolve the intermittent PDF.js worker termination during
  rapid undo/redo. Cause: the refresh returned from `openFile` before the new
  document loaded, so the next reload overlapped it. The refresh now waits for
  the new document's current page; the disposable history spec fails on any
  logged error and passes six rapid undo/redo pairs with exact bytes. See
  [HANDOFF.md](../HANDOFF.md#stage-137--pdf-note-cards-links-and-viewer-refresh).
- [x] Complete the approved 13.0 parity matrix, including PDF-to-note workflows
  and viewer actions not already delivered. Apple, mobile and cloud-sync testing
  is deferred to Stage 13.8. Track each deferred or excluded feature with its
  decision and evidence; do not declare full parity otherwise. Approved desktop
  surfaces, compatibility limits and unapproved/deferred features are tracked in
  the desktop parity table below; updated Steady Links and HTML++ now pass in
  both plugin load orders, while old mixed-version Steady Links builds remain a
  documented compatibility limit.
- [x] Run affected unit, browser and disposable app regressions at the
  appropriate user-approved stage gate; validate the real visible behavior and
  artifacts, report manual checks and refresh documentation/settings guidance.
  2026-12-22: commons passed 82 files / 1,056 tests; all 14 inventory checks
  passed; HTML++ full build passed (including 38 files / 434 unit tests and
  zero lint/community-review findings) and its 211-test browser suite passed.
  Affected disposable app specs passed, including updated Steady Links in both
  load orders; real-document cases remain excluded by the recorded decision.
- [x] Keep [Stage 14](../keyboard-peek/PLAN.md#stage-14--multi-format-annotation-providers-and-upstream-sync-not-started)
  deferred. The HTML/PDF work already covers local annotation and backlink
  workflows; a new provider adds value only for an actual external format the
  user chooses. Keep upstream-watch automation separately scoped and unstarted.

### Desktop parity status

| Surface | Evidence and remaining gate |
| --- | --- |
| Link consumers, backlink highlights, colors, search and rectangles | Stages 13.1-13.4 supply the shared paths. Their existing compatibility limitations still apply. Do not infer other readers or mixed plugin versions pass from the HTML++ note-link test. |
| PDF-to-Markdown output and viewer actions | Page, view, outline, rectangle, selection, annotation and attached-note links share the PDF output mode. Stage 13.4 covers native thumbnails, TOC reveal and page/view actions. The separate PDF++ PDF-to-Markdown preview was already excluded by decision; no new note creation or PDF rewrite is implied by link output. |
| Native PDF annotations and notes | Desktop saves, inline note cards and ordinary vs. note link arrivals have disposable coverage. Attached-note destinations are `#page=<page>&annotation=<ref>&note=<ref>`; both references must match. Native PDF annotation links remain fallbacks for readers that do not open the card. |
| Rapid history and multiple views | The old bundle reproduced the worker errors; the refresh now waits for the new document's current page (not hidden canvases). Repeat runs restore exact bytes and the rendered note with native throttling and no logged errors. Real-user impact is unverified. |
| PDF++ and Steady Links coexistence | PDF++ 0.40.31 passes note arrival with View Sync page following off. With it on (default), PDF++'s debounced callback reads `child.file.path` while any in-place reload has cleared it, logging one TypeError; this is an upstream PDF++ bug (see HANDOFF). Older Steady Links builds that install shared navigation first do not carry the note-arrival dispatch; test updated artifacts in both load orders at the consumer gate. |
| Additional viewer enhancements | Page-label and outline editing, page composition, Vim, bibliography popovers, template-variable equivalence and external-app integration remain unapproved for implementation in this checkpoint. Existing behaviors must not be disabled to approximate parity. |
| Platform and durable storage | Stage 13.8 owns Apple, mobile and cloud-sync checks. Physical power-loss evidence is still open. Windows evidence is from disposable Obsidian; keep direct edits experimental. |

**Exit:** accepted scoped feature matrix, no unacknowledged preview or HTML
regressions, documented compatibility limits and explicit remaining work.
Status (2026-12-22): automated integration gates are green and the matrix and
compatibility limits are documented; the manual user checks recorded above
remain open.

## Stage 13.8 — Apple, mobile and cloud-sync testing

This is the final Stage 13 phase, after Stage 13.7. Apple, mobile and cloud-sync
testing does not block earlier stage checkpoints, but remains required before
claiming the corresponding platform or sync support or full Stage 13 parity.

- [ ] On an available Apple-hosted macOS environment, exercise the supported
  desktop HTML/PDF workflows, including direct PDF annotation saving,
  reopening, undo/redo, recovery and PDF++ coexistence. Use disposable files
  and record versions, persisted results and any untested configurations.
- [ ] On real iOS/iPadOS and Android devices, test the existing supported
  mobile HTML/PDF navigation, selection, links, previews and coexistence
  behavior. Record device and app versions, actual outcomes and gaps; desktop
  emulation alone does not establish mobile parity.
- [ ] Verify mobile direct PDF editing remains unavailable and fails safely.
  Enabling or implementing it requires a separate user decision; this testing
  phase does not change the existing desktop-only editing scope.
- [ ] With an available cloud-sync client and isolated synthetic files, test
  synced annotation edits, overlapping external changes, offline/reconnection
  and interrupted sync. Verify persisted bytes, conflict/recovery behavior and
  temporary-stage propagation on each endpoint. Record client versions and
  configurations; do not use a personal vault or account without authorization
  or generalize results to untested services.
- [ ] Resolve or explicitly document platform-specific failures and rerun the
  affected checks. Do not equate an app test, a single sync client or a VM
  crash with universal sync or physical power-loss durability.

**Exit:** Apple, mobile and cloud-sync results are recorded for the tested
configurations, remaining gaps and unsupported features are explicit, and no
platform or sync parity claim exceeds the evidence.
