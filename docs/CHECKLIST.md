# Active checklist

Completed migration detail through 2026-11-15 is archived in
`history/CHECKLIST-2026-11-15-and-earlier.md`. Keep this file limited to current
decisions, incomplete work and verification gates.

## Completed foundations

- [ ] Verify in Main that an HTML or PDF text highlight previews at the source note's UI glyph height when the highlight fits. The disposable test checks each format against the UI, not just against the other format, with both PDF preview owners. Reload both rebuilt plugins; see [`HANDOFF.md`](HANDOFF.md).

- [ ] Verify stationary Ctrl in Main: with the caret immediately after `]]`, blank space opens nothing and a pointer already over another HTML or PDF link previews only that link. Reload both rebuilt plugins. The disposable parity test passes with each PDF preview owner; see [`HANDOFF.md`](HANDOFF.md).

- [ ] Confirm PDF drawing previews open at readable text scale and that incomplete saved stroke groups do not show a partial outline. The shared controller preserves the fit for pages without a text layer; see [`HANDOFF.md`](HANDOFF.md).

- [ ] Confirm selected ink has a solid tint in HTML and PDF after reloading HTML++. Disposable pixel tests now cover enclosed fill and a clear exterior notch; see [`HANDOFF.md`](HANDOFF.md).

- [ ] Review HTML/PDF mouse-drag multi-ink selection and deletion parity. The shared pointer and geometry regressions plus all 12 disposable Obsidian cases pass for mixed pen/marker strokes, pen lasso, Delete and Backspace; run the held full commons/consumer gates after user verification. See [`HANDOFF.md`](HANDOFF.md).

- [ ] Confirm the shared HTML/PDF preset toolbar, pen-button lasso and highlight paint in the user's actual views and on physical hardware, then run the held commons and required-consumer gates. Paired disposable tests cover visible controls, painted and persisted ink widths, and synthetic descender paint; see [`HANDOFF.md`](HANDOFF.md).

- [ ] Accept the shared HTML/PDF touch workflow on physical hardware, including unified live/reopened ink actions, attached drawing notes, exact drawing links and the responsive preset toolbar, then request the final commons/required-consumer gate. Marker/finger state, PDF tap routing and Ink Contents preservation have failing-first regressions; HTML++ shares gesture/tool/action implementations and paired disposable coverage. Physical palm rejection, OS text-selection handles and pop-out interaction remain manual. See [`HANDOFF.md`](HANDOFF.md).

- [x] Re-verify HTML++ PDF physical-screen pan/pinch and erase-time flashes: the user accepted the follow-up fixes. Deep-page anchoring, bounded bitmap/raster work, autosave, painted erase feedback, restart durability and standard highlights pass 13 isolated app tests. Commons passes 1140 tests, HTML++ passes 473 unit tests and all 212 browser tests, and all 12 required consumers pass their configured builds. See [`HANDOFF.md`](HANDOFF.md).

- [ ] Verify that HTML and PDF annotations reached from Markdown flash identically (yellow fill fading over 2 s, shared `flashPreviewFocus`). The 8-case arrival parity spec passes; reload HTML++ and Steady Links and confirm in Main. See [`HANDOFF.md`](HANDOFF.md).
- [ ] Verify links, marks, preview borders/flashes and text editing for PDF ink drawings, text boxes and other annotation types in Main: commons explicit `strokes=` links, geometric pen grouping (page 10 equation 28 / note 23 / sketch 13), stroke-only hit testing, one top-right linked mark per drawing, and HTML++ drawing/text-box toolbars with stroke picking, inline FreeText editing and group deletion are implemented. Targeted tests, typechecks, changed-source lint and consumer bundles pass; reload HTML++/Steady Links and confirm the real page-10 link creation, preview/flash appearance, and FreeText edit in Main. Full commons/consumer gates and Main verification remain. See [`HANDOFF.md`](HANDOFF.md).

- [ ] Verify in Main that Ctrl+mouse hover previews the hovered link, not the caret's link, in every Ctrl/hover order; that Ctrl over the caret's own link keeps one preview; and that a deleted ink annotation dismisses the preview. Reload HTML++ and Steady Links. Open: 6 pre-existing `pdf-stock-preview-matrix.spec.ts` failures. See [`HANDOFF.md`](HANDOFF.md).

- [ ] Verify the unified preview interface in Main: Ctrl+hover now opens the same session chrome and keyboard behavior as cursor-hold for HTML↔Markdown and PDF↔Markdown (shared header/hint, Mod+Enter pin, Escape/Ctrl+G dismiss, keyboard scroll/open, zoom keys including Markdown reference previews), with focusable HTML/PDF linked highlights driving reverse peeks. Steady Links was rebuilt from the same commons so the active Main reading preview suppresses Obsidian's live-preview Mod+Enter hotkey and pins; reload Steady Links to verify. Full commons/consumer gates and Main verification remain. See [`HANDOFF.md`](HANDOFF.md).

- [ ] Verify the DiCorato HTML TOC in Main: the page title now appears as the first row and tracks the reading position (commons `extractHtmlOutline` leading-title fix, see [`HANDOFF.md`](HANDOFF.md)). Consumer gates and the full commons sweep are held for user verification.

- [ ] Verify shared HTML/PDF sidebar, thumbnail and table-of-contents controls in Main: matching left-side sidebar controls and identical Thumbnails/combined Table of contents menus; HTML has a scaled-document Thumbnails pane and shared outline panel; good PDF bookmarks keep the native TOC, while repaired PDF outlines open the shared panel. Commons targeted tests, HTML++ build, full browser suite and disposable HTML/PDF parity checks pass; Main verification remains. See [`HANDOFF.md`](HANDOFF.md).

- [ ] Verify shared area-embed resizing in Main: native width aliases, native-derived hover grips, keyboard/exact-width controls, presets/Fit, independent duplicate occurrences and PDF++ 0.40.31 compatibility now have paired disposable coverage. The user confirmed one real PDF area capture and paste; the shared size controls and HTML area actions still need a Main check. Full gates now pass; see [`HANDOFF.md`](HANDOFF.md).

- [x] Verify the reported large-PDF paste freeze in Main. Sampled stacks identified dense figure clustering and hidden-page scans; after the fix the user confirmed one real capture and paste worked without freezing.

- [ ] Complete PDF and HTML region links and actions, including SingleFile annotator-editor round-trip compatibility. The reported parity/crop regressions now have tests-first repairs, paired Reading/Live Preview crop-pixel checks and paste-event coverage; stock-editor round trips retain coverage. Full commons/consumer gates and HTML++ build/browser checks now pass; Main-session verification of region links and size controls remains. See [`HANDOFF.md`](HANDOFF.md).
- [x] PDF figure regions cluster painted images and vector graphics while skipping page backgrounds and annotations.
- [x] HTML++ functional regressions check reopened HTML/PDF pin arrows without hover and click navigation, safe PDF image crops, and Copy image/Add note on a disposable copy of the supplied Runge PDF.
- [x] HTML/PDF pins retain their object icon with an offscreen arrow badge; long-document groups enforce one-third direction caps, preserve current-view pins, allocate individual pins proportionally, and navigate from group choices.
- [x] User verified the persistent HTML/PDF pin arrows, object icons, grouping and navigation in Main.
- [ ] Diagnose the first PDF image-copy freeze after Obsidian startup. Fast retained copy timings and one non-freezing cold attempt do not establish a fix; the latest reproduction was interrupted. Full gates passed on 2026-12-22; the cold PDF image-copy outcome remains unverified (see the newest handoff).
- [x] PDF text blocks follow columns and split paragraphs by first-line indent, justified short lines
  and vertical gaps; superscript citations stay inline, rotated margin text is ignored, and
  `tests/pdf-text-blocks.test.ts` covers them.

- [x] Optional `commons/os` frame styles suppress dynamic iframe overlays during
  composited capture, resolve only the uniquely named frame in its owning window,
  require a decoded video frame when requested, and restore styles on failure.
  Watchword covers clean/cropped PNG pixels and captions in headless Chromium;
  real Obsidian/YouTube capture remains a manual verification gate.
- [x] `setFrameStyles` reuses that frame resolver for persistent pre-reveal
  styling, including hidden/unready players. Watchword retains suppression
  across timestamp seeks; first-frame browser samples and pixels verify that
  newly created controls do not flash before disappearing.

- [x] Link path rewriting and executable format examples are centralized in
  `commons/links`; documented guardrails identify their coverage and gaps.
- [ ] Page/offset PDF previews keep highlights undimmed and mark the linked line;
  followed offset links show a fading landing marker. Preview zoom now recenters
  PDF annotations, selections, rects, pages, offsets and searches after the
  zoomed layout renders, and HTML highlight/quote/note targets stay centered
  through zoom and reset. Unit and disposable app tests pass; awaiting a user
  check in Main.

- [x] Obsidian-owned window/tab/focus/OS/modal/search/property/color/test helpers
  extracted and covered by guardrails.
- [x] Opt-in `registerModalTabNavigation` keeps form-modal Tab/Shift+Tab traversal
  inside enabled, visible controls, including dynamically replaced receipt actions.
- [x] Action-button suggestion pickers can preserve native Enter activation and
  use the native theme focus ring independently of selection, with opt-in focus
  enlargement. Compact native `Setting` rows can opt in to the shared layout.
- [x] Compact rows and native button focus have rendered browser regressions.
- [x] Search suggestion ranking compares match quality before field priority,
  so exact citekeys outrank weaker title matches while equal-quality title
  matches retain title priority.
- [x] Line-flash consumers share a centered visual profile and compact
  declarative settings layout with a Flash Style control, retaining independent
  triggers, colors and storage, with consumer-supplied peak-flash previews,
  larger contrast-aware lock icons, and native color pickers.
- [x] Annotation subpaths include an additive `#note=<id>` target for SingleFile notes;
  `#hl=` and `#q=` parsing is unchanged.
- [x] Web URL normalization and the bare-domain heuristic are shared by Steady Links and HTML++.
- [x] External-file link classification and Markdown `file://` generation are
  shared by File Palette and Steady Links with consumer-controlled opt-ins.
- [x] Shared page-color lookup returns no color for unresolved paths instead of
  constructing Obsidian file objects; consumers may safely render external rows.
- [x] The navigation model drops a leaf once its known tab group no longer lists
  it, preventing stale-leaf decorators during pop-out moves while preserving
  parentless discovery on hosts that do not expose group metadata.
- [x] Canonical window entries expose a snapshot-stable identity: M for main;
  open pop-out numbers start at 2 and compact when a window disappears.
- [x] File opening can prefer an existing tab in the caller's window while retaining cross-window fallback.
- [x] `normalizeRootSplitDirection` rebuilds a horizontal main root split as a
  vertical root holding one horizontal split, because Obsidian restores the root
  as vertical on load; Next Tab Group rotation persists across restarts.
- [x] Current Obsidian consumers adopted `commons`; the Zotero companion is
  tracked as a protocol peer.
- [x] `file:` junctions provide the fast local adoption loop.
- [x] Each consumer keeps its own release artifact and host-specific policy.
- [x] Detailed session history moved out of the default instruction path.
- [x] Linked-highlight corner marks (`commons/links`) and bare-Mod/Alt hold-to-peek
  (`commons/keyboard` `trackModifierHold`) are shared by PDF and HTML highlights.
- [x] HTML and PDF linked-highlight click/double-click/context-menu decisions
  use the shared `commons/links` interaction policy.
- [x] HTML and stock PDF linked marks use the same visibility classes and
  two-tone corner. Pixel checks cover HTML at 75%, 100%, and 200% and PDF
  before and after native zoom. Both toolbars expose the same saved toggle.
- [x] Marks scale with the document, native PDF annotation backlinks do not
  add a second tint, and HTML and PDF use the same Ctrl-hover note preview
  with Escape dismissal and an outline centered on the referring link.
- [ ] Confirm Main vault's reported Ctrl fill loss and missing PDF marks.
  Disposable Obsidian preserves the HTML fill while Ctrl opens the marked
  Markdown backlink preview, and paints stock PDF selection backlink marks.

## Suite efficiency and release source

- [x] Generic project/relationship inventory in `scripts/inventory.json`.
- [x] `scripts/inventory.mjs impact` reports direct shared-library impact,
  explicit contracts and same-surface symmetry candidates.
- [x] `scripts/inventory.mjs release-check` distinguishes bundled runtime
  readiness from clean-clone/reproducible source readiness.
- [x] `scripts/consumers.mjs` remains as a compatibility command.
- [x] Inventory consumer checks use the Windows-safe npm entry point and
  report command failures.
- [x] Propagate the short suite-impact instruction to the clean eligible
  Obsidian consumers, the template and Zotero companion.
- [x] Centralize the Obsidian community-review config in commons, provision
  local leaf scripts through the inventory, and prevent recursive suite checks.
- [x] Complete and validate the first suite-wide community-review baseline for
  commons, every Obsidian consumer and the template.
- [x] Add dry-run-safe positional `bot-prs` and `maintain` inventory commands
  alongside independent community-rule updates.
- [ ] After Saver's current dirty `master` work is reconciled, add the same
  instruction without overwriting its existing `AGENTS.md` changes.
- [x] Validate the full inventory against the new schema and commands: commons
  check passes with 383 tests; status/impact/release compatibility smoke tests
  pass, and all safe instruction-only consumer diffs select no application build.

## Remaining library work

- [x] Stage 13.5 assessment: five-engine comparison and approved opt-in
  desktop direct editing with Cantoo (the PDF++ fork) behind a staged save,
  conflict check and atomic rename. See
  [`pdf-annotator/WRITER-COMPARISON.md`](pdf-annotator/WRITER-COMPARISON.md)
  for scripts, reader results and the Windows save experiments.
- [ ] Stage 13.6 direct editing on desktop: experimental writer and in-memory
  PDF undo/redo exist, but the stage is not complete. Use disposable PDFs only.
  Preflight checks classic and stream cross-references but cannot guarantee
  refusal of every damaged file. Manual recovery copies staged candidates
  without deleting them; Save As and recovery require hard-link support.
  A focused Poppler pixel regression covers generated appearances, not general
  reader interoperability. Disposable PDF++ coexistence and multiple-view
  tests pass; rapid history actions reproduced an intermittent PDF.js worker
  error before teardown; Stage 13.7 found and fixed its cause; see
  [`HANDOFF.md`](HANDOFF.md). An Alpine ext4 guest crash test covers the save
  code; a separate Ubuntu Obsidian smoke test covers note/highlight persistence
  and undo/redo.
  Real-user verification and physical power-loss gates remain open. macOS,
  mobile and cloud-sync testing are deferred to Stage 13.8; direct PDF editing
  remains desktop-only.
- [ ] Stage 13.7: verify PDF margin pins, placement, hover and menus match HTML
  in the user's Obsidian. Disposable `note-parity.spec.ts` compares HTML and
  PDF observations directly (light theme), including the N key, the paragraph
  context-menu note, image anchors and menu, drafts and the recovery dialog.
- [x] Stage 13.7: allow direct edits of unsigned, non-XFA AcroForm PDFs.
- [x] Stage 13.7: open every PDF and HTML link in the left group when the setting is on.
- [x] Stage 13.7: save pending note edits on quit; name files in the draft notice.
- [ ] Stage 13.7: first-attempt HTML note notice (not reproducible; dropped unless it recurs).
- [x] Stage 13.7: add `findPdfImageBlocks` image anchors (`image:l,b,r,t`)
  for PDF notes.
- [ ] Stage 13.7: verify PDF note cards and copied links in the user's Obsidian.
  Disposable tests cover the shared note appearance, note-specific and ordinary
  links, read-only arrival, edits and cleared notes. The PDF.js worker error
  during rapid undo/redo is fixed (refresh now waits for the new document) and
  covered by the history spec. The PDF++ View Sync TypeError is an upstream
  PDF++ null-check bug, documented in the handoff. Updated Steady Links and
  HTML++ pass in both load orders and the full stage gates pass; real-user
  verification and old mixed-version Steady Links builds remain open.
  See [`pdf-annotator/PLAN.md`](pdf-annotator/PLAN.md#stage-137--remaining-parity-and-integration).
- [ ] Stage 13.8 final platform and sync testing: verify desktop workflows on
  macOS, existing mobile behavior on real iOS/iPadOS and Android devices, and
  cloud-sync conflicts and recovery with isolated files. Keep mobile direct PDF
  editing disabled unless separately approved; do not claim untested platform
  or sync parity. See [`pdf-annotator/PLAN.md`](pdf-annotator/PLAN.md#stage-138--apple-mobile-and-cloud-sync-testing).
- [ ] Verify the latest HTML/PDF highlight parity in the user's apps: newly
  created PDF highlights keep selected text separate from comments, use the
  HTML palette, and share HTML++'s toolbar and menu. Markdown highlight links
  use a default-on, reusable left group. Check PDF-XChange's flags and existing
  highlights separately; foreign or externally changed appearances cannot be
  recolored safely. Verify the zoom popup fix and HTML/PDF toolbar persistence
  in the real app; the PDF++ native-toolbar regression now passes in the
  isolated comparison. The user verified the text-layer hit-test fix on one
  highlight that previously showed a native text popup. The Stage 13.7
  attached-note link has disposable coverage; see above. Commons and HTML++
  full local checks passed on 2026-12-22; see the handoff for consumer results
  and remaining real-app and cross-platform gates.
- [ ] Resolve remaining Stage 13.3 evidence gaps: the desktop checkpoint and
  latest paint were accepted and the affected full gates passed. Disposable
  tests cover reopening, reload, zoom/rotation, overlap, simultaneous views and
  stock selection interaction. Virtualization and selection coexistence with
  PDF++ remain unverified; mobile parity is deferred to Stage 13.8.
  PDF-file writes remain deferred;
  Stage 13.4 implements Markdown note output and sidebar navigation.

- [ ] Obtain user review of Stage 13.4 before its full gates. The persisted PDF
  output mode routes page, view, outline, rectangle, text-selection and annotation links
  exclusively to the clipboard or the cursor in the last open Markdown note;
  it does not create notes, and PDF-file writes remain deferred. Review the
  native hierarchical TOC/thumbnails sidebar, single-row HTML-style toolbar,
  combined Links/format menu, annotation Copy format, and existing-tab reuse
  for PDF and HTML. Latest repairs cover TOC reveal, one-motion warm/cold
  arrivals, justified contours, live color retention, late rectangle preview
  fitting, native embed width syntax and final painted preview colors/dimming.
  Earlier repairs retain document-only two-page views, pop-out palette lifetime
  and saved-highlight source-tab reuse/flash.
  Right-click or double-click the mark to edit its saved link in that note.
  Exact-PDF profiling additionally repaired cross-page backlink repaint and
  hidden-tab/unequal-page-width arrival. Commons' 72 targeted tests and all
  23 required preview cases pass; the new sustained-arrival case still
  intermittently reports a PDF.js layer-rendering error, also observed with
  unified preview disabled. The user confirmed the page-1 reversal now starts
  fast after the HTML++ `:has()` selection-rule fix. After a missing blue
  highlight was reported following Ctrl+Enter/Enter, a later screenshot showed
  no mark while HTML++ was disabled. With HTML++ subsequently enabled, a live
  probe found a blue overlay at the target. After restart and repeating the
  keyboard sequence, the user confirmed it remains visible. Screenshot-free
  live traces identify costly PDF.js style recalculation but not its cause. The disposable
  1.15.0 app creates a matching overlay; Main is 1.15.1. Duplicate PDF tabs no
  longer all refresh on a focus change; focused
  tests pass, but the latest combined preview run has one transport failure.
  The user confirmed on 2026-12-18 that the page-1 reversal now feels fast
  after the HTML++ `:has()` selection-rule fix, and confirmed the later HTML
  scrolling and note tracking. The duplicate PDF preview title now has a
  passing disposable regression; verify the overlap case in Main. Do not call the
  focused batch or Stage 13.4 complete.
  Full Commons/consumer gates and HTML++ full build/browser suite remain
  review-gated. See [`HANDOFF.md`](HANDOFF.md).

- [x] Accept numeric SingleFile highlight IDs as well as existing eight-character IDs in HTML++ annotation subpaths.
- [x] Add Obsidian mock coverage for `MenuItem.setDisabled()` and `setWarning()` used by HTML++ menus.
- [x] Add owner-window `writeClipboardItemsIn` for image clipboard writes, preserving the existing text clipboard API and permission-error propagation.

- [x] Split standalone Watchword video/transcript UI from Saver, with optional
  cross-bundle update approvals and external note-open folding notifications.

- [x] D14: move Saver's shared YouTube/transcript and literature-note finder
  code to `commons/youtube` and `commons/litnote` (Saver adopted; 466 commons tests).
- [x] Add opt-in searchable iframe discovery and normalized text-to-range
  indexing for HTML documents; consumers share the marker but own search UI.
- [x] Preserve original text offsets when case folding expands Unicode characters
  during shared literal search.
- [x] Share search-match geometry (`matchLineRects`, `markerBox`,
  `matchMarkerBoxes`, `mergedOutlinePath`): line-clamped marker boxes and one
  merged rounded outline for wrapped matches at any line spacing, used by
  Incremental Search Markdown/HTML/PDF and HTML++ find.
- [x] Share spatial arrow-key navigation (`directionalNeighbor`): the nearest
  item in a direction by layout, not DOM order; used by HTML++ note placement.
- [x] Move shared caption/download, transcript-section and YouTube-link tests
  into commons; Saver keeps Zotero payload tests and Watchword keeps UI tests.
- [x] Share WCAG luminance and contrast calculations with Page Color and Visible
  Cursor, including contrasting black/white selection for flash previews.
- [ ] Finish the planned general color API: parse/format, light/dark
  pairs, CSS-variable resolution and native picker behavior.
- [x] Share frontmatter merging (`commons/properties/merge`: list union,
  merge-mode values, scalar-conflict gathering) between Property Porter and
  Saver's note merge; `#` is normalized only for tags.
- [x] Share Porter's property editor as `commons/properties/review-modal`
  (prefixed classes, injected styles) with a review mode: added/extended/
  changed/unchanged badges, original value with revert, value provenance,
  collapsed unchanged rows and read-only rows. Porter's clipboard editor and
  merge-paste preview and Saver's merge property review use it. Property keys
  and tags merge case-insensitively.
- [x] Notify single-value picker consumers when a suggestion is reselected after editing its input.
- [ ] Finish the remaining `commons/properties` adoptions in Multi Tab and,
  if worthwhile, Saver.
- [ ] Add a real-Obsidian pop-out smoke test so the fake workspace remains
  honest.

- [x] **DECIDED 2026-12-14:** snapshot-preview console-noise policy: clear console noise without changing the captured file structure (preview-only option b). See `keyboard-peek/CHECKLIST.md` Stage 9.
- [x] Complete Stage 13.0's rendered-target check: six PDF++ copy-output goldens navigate to their rendered character ranges in both disposable paths. See [`pdf-annotator/PLAN.md`](pdf-annotator/PLAN.md) for limitations before Stage 13.1. The former multi-format Stage 13 is now Stage 14. Stage tracking is in [`keyboard-peek/CHECKLIST.md`](keyboard-peek/CHECKLIST.md).
- [x] Reproduce selection failures before repairing sparse text-item IDs, complete-range preview outlines, trusted editor hover and click arrival flashes (including PDF++ reused tabs). All 38 strengthened disposable selection cases and 68 focused commons tests pass; preservation evidence is recorded in [`HANDOFF.md`](HANDOFF.md).
- [x] Reproduce and repair split-token contour seams, clipped page/XYZ previews, search links requiring Enter and missing rectangle arrival flashes. Correct the manual selection-link item IDs; final focused app coverage and the intermittent ownership-transfer worker error are recorded in [`HANDOFF.md`](HANDOFF.md).
- [x] Repair scrollbar-aware rectangle fitting, class-only HTML highlight colors, PDF annotation arrival flashing and Watchword's unchanged-info readiness handling. Add painted competing-highlight/arrival checks and actual iframe seek/play assertions; see [`HANDOFF.md`](HANDOFF.md).
- [x] User verified all of notes 03 and 05 on 2026-12-16: rectangle readability/all four outline edges and keyboard embeds, HTML/PDF highlight colors/dimming and flashes, and real Watchword timestamp playback.
- [x] Record the user's manual repair-batch acceptance ("All tests pass", with notes 03 and 05 explicitly confirmed; note 04's combinations were already accepted). This is user-reported evidence, not an itemized automated re-run of notes 01/02.
- [x] Run Stage 13.1's authorized validation gate: commons 909 tests and all 12 required consumer checks passed; HTML++ 206 browser tests, Watchword 23 browser tests and the final 26 preview/HTML arrival cases passed. See [`HANDOFF.md`](HANDOFF.md) for reused checks and corrected failures.
- [x] Stage 13.2 desktop automated gate passed: the seven disposable PDF-copy cases, all six PDF++ output/navigation goldens, commons `npm run check`, all three required consumer builds and HTML++'s 206 browser tests. Coverage includes command-palette range collapse, clipboard denial, stale selections, closed auto-paste targets and light/dark pop-out keyboard use; see [`HANDOFF.md`](HANDOFF.md).
- [x] Record user-reported visual acceptance: "This passes my visual test." The report did not itemize window or theme coverage; main/pop-out and light/dark behavior was also exercised in the disposable app.
- [ ] Carry real-device mobile verification forward; preserve existing support and do not claim mobile parity from desktop tests.

## Release gate

- [x] Add shared pen ink (`commons/ink`, PDF `/Ink` writer/reader and HTML inline SVG) with parity tests; see `HANDOFF.md` for the implementation and remaining real-device checks.
- [ ] Decide whether `obsidian-commons` becomes public or consumer CI gets
  explicit read access.
- [ ] Tag the approved commons source.
- [ ] For each release candidate, run `inventory.mjs use-tag <project> <tag>`,
  run that project's full check, and pass `inventory.mjs release-check`.
- [ ] Keep any project on `file:` only while its release is in local/adoption
  mode. A built `main.js` can run from local commons; the source tree is not yet
  clean-clone reproducible.

## Manual verification

- [ ] After runtime changes, reload affected Obsidian plugins and smoke-test
  main-window and focused-pop-out behavior.
- [ ] Manually verify shared property settings and the new-entry flow.
- [ ] Manually verify linked-highlight marks (toggle, Ctrl and Alt peek, dark theme) in
  PDF and HTML views, including a focused snapshot frame.
- [ ] Manually verify HTML and stock PDF tool-state gestures: pointer and
  swatch click actions, right-click menus, Note placement precedence, and
  double-click note opening in the main window and a pop-out.
