# Keyboard Peek-Then-Pin Checklist

Plan status: Stages 1-12, Stage 13.0 and the desktop checkpoints for Stages 13.1-13.3 are validated. Stage 13.3 retains the evidence gaps below; Stage 13.4 is in progress. Real-device mobile verification remains open; no support change is authorized. At each stage end, record tests and update `HANDOFF.md`, `NEXT-SESSION.md`, and the root commons pointers.

Latest Stage 13.4 repairs consolidate native TOC/thumbnails and page/zoom
controls into one toolbar row, fix annotation Copy format and TOC reveal,
preserve live/preview colors with contextual dimming, support native rectangle
embed widths, and stabilize rectangle previews and warm/cold arrivals.
Focused unit and disposable app commands pass; user verification and full
gates remain open. See the newest [`HANDOFF.md`](HANDOFF.md).
PDF-file writing remains deferred.

## Planning

- [x] Review standalone provider architecture and stage boundaries.
- [x] Add separate PDF/PDF++ evidence and conditional implementation stages.
- [x] Define tests and exit criteria at the end of every stage.

## Stage 1 — Shared hotkey policy and HTML++ adoption

- [x] Inspect installed Obsidian hotkey-manager shape and existing HTML++ wrapper.
- [x] Add guarded commons internal adapter and app-anchored policy registry.
- [x] Migrate HTML++ zoom ordering and exact `Mod+Enter` preview suppression.
- [x] Add mock, guardrail, arbitration, cleanup, and rebake tests.
- [x] Run commons check, HTML++ focused Obsidian tests, and impact-required consumer checks.

## Stage 2 — Keyboard-peek engine and provider arbitration

- [x] Add app-anchored provider registry and public provider/target contract.
- [x] Add `Mod` hold state machine, per-window listeners, revalidation, priorities, and teardown.
- [x] Test cancellation, stale targets, priorities, multiple commons copies, pop-outs, and unload.
- [x] Run commons check and impact-required consumer checks.

## Stage 3 — Preview sessions and scroll adapter

- [x] Add generic `PreviewSession` and hover-popover pin/focus/dismiss adapter.
- [x] Add generic iframe and Markdown scroll surfaces; route native and Emacs-style keys.
- [x] Add focused DOM/session tests and plugin-class guardrail.
- [x] Run commons check; defer host iframe proof to Stage 4 integration tests.
- [x] USER: focus-loss behavior for pinned previews decided: option A (approved by the user 2026-12-13). See `PLAN.md` Stage 3.

## Stage 4 — HTML++ provider migration

- [x] Replace local hold/pin/scroll logic with commons provider/session.
- [x] Keep HTML annotation provider high priority and Markdown fallback lower priority.
- [x] Run HTML++ build, browser suite, focused real-Obsidian tests, and artifact verification.
- [x] Run impact-required consumer checks.
- [x] Committed and pushed: commons `c79ebce` + `e21526b`, HTML++ `efa25dd` on `commons-adoption`; impact required only the HTML++ check.
- [x] USER (confirmed 2026-12-13): manual test on your HTML++ setup after the automated gate (`PLAN.md` Stage 4), including Enter (replace tab), Mod+Enter (new tab), and clicking the header expand button while pinned.

## Stage 5 — Steady Links Markdown provider

- [x] Register Markdown provider with stable priority and no dependency on `keepLinksSteady`.
- [x] Cover source/Live Preview, link forms, setting on/off, and HTML++ arbitration.
- [x] Run Steady Links full configured checks and impact-required consumer checks.
- [x] USER: keyboard preview is on by default in Steady Links, via a new `keyboardPeek` setting (default `true`, toggle "Keyboard preview of links" in Settings). User confirmed everything works.

## Stage 6 — PDF/PDF++ evidence gate

- [x] Use disposable Obsidian profile and synthetic multi-page PDF.
- [x] Record versions/settings, hover popup vs existing-tab result, focus target, and scroll surface for stock Obsidian and available PDF++ modes.
- [x] Record go/no-go evidence and supported modes in the handoff; no code changes in this stage.
- [x] USER: DECIDED 2026-12-13 — popover modes only (stock popover, PDF++ popover/default; Markdown -> PDF direction). PDF++ open-in-existing-tab with the PDF already open is unsupported and must not be hijacked; PDF -> note (links inside the open PDF viewer) is out of scope. PDF++ was installed from the official GitHub release (0.40.31), so no copy was needed. User verification: Ctrl+hover in a note opens the PDF popover; no keyboard-only method exists today; PDF -> note hover shows no popover (confirmed, out of scope).

## Stage 7 — Conditional PDF/PDF++ provider

- [x] Implement supported native popover modes; decline PDF++ existing-tab redirect and ambiguous unsafe cases.
- [x] Add focused provider and late-surface regressions; verify selection, early pin, scrolling, opening, existing-tab safety and rectangle preview in disposable Obsidian. Annotation rendering was observed, but unique focus/scroll remains unverified.
- [x] Run Steady Links, commons, and impact-required HTML++ checks; verify both consumer artifacts.
- [x] USER (confirmed 2026-12-13): manual verification in the real Obsidian setup, including a real pop-out. Renderer and loaded artifacts were verified by the user in the real setup.

## Stage 8 — Watchword timestamp provider

- [x] Register timestamp provider using existing commons YouTube parsing and Watchword offline transcript data.
- [x] Keep peek/pin side-effect-free until open: no network during peek, no playback, no writes; peek shows a bounded transcript excerpt (current note only) plus an at-most-one paired screenshot (same block as the link, Watchword screenshot file name with matching seconds).
- [x] Test excerpt boundaries, missing data, no network/write/playback, standalone behavior, and coexistence (34 new unit tests; disposable-profile run of the full flow incl. pin, scroll, dismiss and zero video-domain requests).
- [x] Run Watchword configured checks and impact-required consumer checks (plus HTML++ after the commons change).
- [x] DECIDED (user, 2026-12-13): Enter on the pinned peek opens the video via the same code path as clicking the link (Mod+Enter mirrors Ctrl/Cmd+click). Implemented via `VideoController.openTimestampLink`.
- [x] Screenshot peek (native image preview of a Watchword screenshot embed; Enter opens the paired timestamp) and bare-timestamp peek implemented on commons' native-hover helper; disposable spec `tests/obsidian-app/watchword-peeks.spec.ts` green.
- [x] USER (confirmed 2026-12-13): manual verification in the real vault: hold Mod over a timestamp link, excerpt matches the transcript, screenshot preview and pairing, pin/scroll/dismiss, Enter opens the viewer, and the Network tab stays silent until Enter.

## Stage 9 — Cross-plugin matrix and release readiness

- [x] Test each provider alone, all pairs, all providers, Emacs, and pop-outs (`keyboard-peek-matrix.spec.ts`, 12/12 disposable, Source and Live Preview).
- [x] Supported PDF modes in the matrix: PDF++ 0.40.31 runs in the disposable harness (`pdf-plus-matrix.spec.ts`, 5/5). Page links preview/pin/dismiss in both `hoverPDFLinkToOpen` modes and with the PDF open elsewhere (redirect mode stays unclaimed by design); a rectangle link's cropped embed is proven to be the target page region. Limitation: rectangle embeds emit no `hover-link` (stock and PDF++), so they are native-only and not keyboard-claimable. User required this addition 2026-12-14.
- [x] Test unload/re-enable order, hotkey restoration, native behavior outside preview, and zero duplicate sessions (same spec; registries emptied at the last unload and re-armed on re-enable).
- [x] Run impact-required consumer checks and required artifact verification. Impact required none; the three runtime bundles were rebuilt and fingerprinted, and the peek specs passed 29/29 on them.
- [ ] Run release-check if release is planned: not run; no release is planned or authorized. Do not tag or flip dependencies without the release gate and separate authorization.
- [x] **USER DECISION (2026-12-14):** snapshot-preview console-noise policy — clear the console noise without changing the captured file structure. Implemented as preview-only option (b): scripts and frame sources are dropped from the preview copy; the saved file, the readable view and iframe layout are untouched. Specs: `snapshot-preview-noise.spec.ts`, `sandbox.test.ts`.
- [ ] USER: release decision (separate authorization only) and the cross-plugin matrix on your own vault (`PLAN.md` Stage 9).

## Stage 10 — PDF++ and HTML++ Preview Zoom

- [x] Record the kickoff decisions (auto-zoom setting/default, computed readable size, line-fragment fit, spotlit target with a thin solid outline, bare and Mod zoom keys, pan keys, per-preview state) in `PLAN.md` before editing.
- [x] Implement shared zoom keys, wheel handling, pan, transient percentage and hint tooltip in `commons/keyboard-peek`; add the outline overlay and centering helpers.
- [x] Implement PDF preview zoom/outline through the PDF++ viewer bridge in `commons/pdf`, adopted by Steady Links; keep native behavior when PDF++ is absent.
- [x] Implement HTML++ snapshot-preview zoom on the extracted snapshot zoom recipe, with the shared outline overlay and per-preview state.
- [x] Consolidate incremental-search PDF viewer resolution and centering math into commons and keep its suites green.
- [x] Verify the original synthetic PDF and HTML previews in the disposable profile; run affected specs, consumer checks, bundles and artifact fingerprints. These earlier checks did not cover all user-reported paths below.
- [x] Reproduce and fix the reported PDF++ annotation-hover routing/zoom-controls issue and the HTML++ intermittent zoom, joined-outline and leading-character alignment issues. Add regressions for the exact triggers and assert the painted result. (2026-12-14 fixes; 2026-12-15 follow-ups: halo-and-ink outline with a backdrop light/dark probe, underline removed, padded outline, 40 px horizontal pan, x-height perceived-size zoom, 16 ms PDF controller retry.)
- [x] Run `node scripts/inventory.mjs check all` (requested by the user 2026-12-15): all projects pass. HTML++ initially failed on 2 pre-existing stale unit tests, fixed by updating the tests to the shared path header (no product code change); `inventory.mjs check obsidian-html-plus-plus` then passed (301 tests). The sweep covers the 2026-12-15 commons, Steady Links and HTML++ edits.
- [x] USER (confirmed 2026-12-15): Stage 10 complete.

## Stage 11 — Unified HTML-style PDF previews

- [x] Evaluate native/PDF++ hover and prototype a shared HTML-style PDF preview for mouse and keyboard in disposable profiles with synthetic PDFs. Done (committed 2026-12-15): producer trace for both entry points; commons rectangle targets and a shared open button; `unifiedPdfPreview` prototype promoted to default; disposable spec `pdf-unified-preview.spec.ts` covers rectangle, annotation and page targets, defaults, existing-tab mode and stock Obsidian. Not covered and moved to Stage 12: pop-out windows, and a reading-view mouse preview for rectangle links (embeds emit no `hover-link`).
- [x] Preserve supported page, selection, annotation and rectangle targets, navigation, focus and ordinary link clicks; the user says PDF++'s broken PDF-to-Markdown preview surface need not be preserved, but other PDF++ features remain in scope. Retain Stage 10 Preview Zoom behavior if required; document unsupported modes and safe fallbacks. Defaults are unchanged and guarded by disposable tests; Stage 10 zoom/pan/pin specs still pass (14/14 with the new spec).
- [x] Verify actual painted highlights and interaction parity in disposable profiles, including stock/PDF++ and existing-tab mode. Painted region, page/scroll state, pin, zoom, scroll, dismiss and focus return are asserted for the rectangle target. Pop-outs moved to Stage 12.
- [x] USER (decided 2026-12-15): the unified preview is promoted to the default. A rectangle PDF link now previews as the native viewer with the region outlined, and the shared chrome (path header with the open button) appears even without a PDF++ bridge. `unifiedPdfPreview: false` in data.json restores the previous behavior; there is no settings UI for it.
- [x] USER (confirmed 2026-12-15): manual verification of the promoted default in the user's own vault.

## Stage 12 — Follow PDF++ link formats without PDF++ installed

Complete 2026-12-16; user verified the final fixes. Evidence: newest `HANDOFF.md` entry, `PLAN.md` Stage 12 decisions, 70/70 stock PDF app cases, 114 focused shared units (891 in the full commons suite), and `check all` green in all 14 projects.

- [x] USER-GATED START: before any edit or probe, discuss the implementation methods (see `PLAN.md` "Stage 12 — Start: agree the implementation method") with the user and record the agreed method in `HANDOFF.md`. Do not start the probe or the resolver until that record exists.
- [x] Pop-out coverage for the unified PDF preview (carried over from Stage 11): a disposable spec that opens the note in a pop-out and re-runs the rectangle and annotation peek assertions, plus the reading-view hover, checking that the PDF++-independent resolver and the open button resolve the pop-out's own `window`/`document`, with no duplicate popovers.
- [x] In the disposable stock profile, probe how the native PDF view receives the subpath (open state, ephemeral state, load timing, pop-outs) and record the exact shapes and DOM anchors. Done for source-mode stock open (2026-12-15, `HANDOFF.md` "Stage 12 native subpath probe"): `page` and `annotation` are native; `rect`, `selection`, `offset`, `search` are not. Still open: repeat run, painted result, reading view, pop-outs, load timing.
- [x] Commons: native target resolver for `page`, `selection`, `annotation`, `rect`, `offset` (and `search` parse-through); `color`/`width` ignored; no PDF++ references; never throws. `page`/`selection`/`annotation`/`offset` are handled natively by Obsidian (probe evidence: scroll/page positions). `search` is UNVERIFIED and not implemented. Commons implements the `rect` scroll only.
- [x] Steady Links: `src/pdfSubpathNavigation.ts` applies the rect resolver on PDF leaf open when PDF++ is absent, via a `setEphemeralState` patch shared by clicks, peek open and the preview open button. Pop-out windows covered (same prototype).
- [x] Disposable stock-Obsidian spec `pdf-native-subpath.spec.ts`: rect landing in main window and pop-out (region-top assertion), native page/offset/search, no console errors, plus a PDF++-present case (PDF++ owns `rect`; we stay out). This covers link opening, not the preview entry path.
- [x] Actual reading-view hover regression without PDF++ (`obsidian-html-plus-plus/tests/obsidian-app/pdf-real-markdown-hover.spec.ts`): Control held before moving to the real Markdown anchor; page, selection, rectangle and offset previews are enhanced and target the centered page/outline. Passed in the disposable harness.
- [x] Exact test-sheet source-mode keyboard peek (`pdf-markdown-link-preview.spec.ts`): fixed 2026-12-15; the cause was the outer-document caret offset applied to a nested table editor, not the listener. The spec now passes.
- [x] Decide pop-out behavior and record it; run `npm run check` in commons and consumers, `node scripts/inventory.mjs check all`, rebuild and verify artifacts. Decided and recorded 2026-12-16; gates run at stage end.
- [x] Rect embeds without PDF++: `![[file.pdf#page=N&rect=…&width=…]]` renders the region in place (offscreen PDF.js render copied into a plugin canvas; stock viewer hidden; embed sized via class and CSS variables). Verified in `pdf-rect-embed.spec.ts` on the real test PDF; embeds are snapshots (no selection or link clicks inside them).
- [x] USER (2026-12-15/16): tested representative links with PDF++ absent across source mode, reading view and the keyboard peek. Reported offset alignment, rectangle peek/embed behavior and an HTML filename flash; each was reproduced and fixed, and the user confirmed the final behavior.
- [x] Native-first viewer resolution: the resolver tries Obsidian's native view and PDF.js objects before `window.pdfPlus.lib`; native traversal of undocumented fields lives in `src/internals.ts` with `try`/`catch` and fallbacks (Hard Rule 1). Confirm each path in the probe.
- [x] Layer separation: standard PDF reading imports nothing PDF++-specific; PDF++ link-format parsing sits in one module with a `PDF_PLUS_COMPAT_VERSION` constant. File location follows the pending resolver-location decision.
- [x] Golden fixtures: real PDF++ link strings (`selection`, `rect`, `annotation` with `42R`, `color`) plus malformed, unknown-key and `search=` inputs as unit fixtures.

## Stage 13 — HTML and PDF annotation integration

- [x] Stage 13.0 scope, decisions, six PDF++ copy goldens and disposable rendered-target navigation are recorded. See [`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md) for limitations before Stage 13.1.
- [x] Validate Stage 13.1's desktop shared PDF ownership and settings precedence: user acceptance, commons full gate, all 12 required consumers and browser/app preservation checks passed on 2026-12-16.
- [ ] Complete real-device mobile verification in final Stage 13.8 before claiming mobile parity; preserve existing mobile behavior meanwhile.
- [x] Implement and validate Stage 13.2's PDF++-compatible selection-to-link/copy workflow, including six golden edge cases and user-reported visual acceptance.
- [ ] Close Stage 13.3's remaining virtualization and PDF++ selection coexistence evidence gaps; its desktop checkpoint is accepted. See [`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md#stage-133--backlink-highlights-and-note-navigation).
- [x] Implement the shared HTML++/PDF toolbar with PDF page/view, outline browse/copy and rectangle embed-copy actions; focused unit and disposable PDF tests pass.
- [x] Add a persisted PDF link output mode and toolbar toggle; route page,
  view, outline, rectangle, text-selection and annotation links exclusively to the
  clipboard or the cursor in the last open Markdown note. Do not create a new
  note; PDF-file writes remain deferred.
- [x] Compare PDF++ rectangle links and crop pixels across zoom, rotation and
  crop boxes; validate native TOC/context-menu and thumbnail navigation in the disposable
  app suite.
- [x] Consolidate native PDF controls and verify TOC reveal, annotation Copy
  format, painted preview colors/dimming, image-width embeds, late rectangle
  fitting, justified contours and warm/cold target arrival regressions.
- [ ] Obtain user review before the full Commons and required consumer gates.
  Virtualization and PDF++ selection coexistence remain open; real-device
  mobile parity is deferred to Stage 13.8. See [`NEXT-SESSION.md`](NEXT-SESSION.md).
- [ ] Re-check the real-vault feedback batch: preview latency/scroll and zoom,
  indented PDF menu headings, and stronger saved-link highlight contrast.

## Stage 14 — Multi-format annotation providers and upstream sync

- [ ] Former Stage 13, deferred until Stage 13 is evaluated. Reassess overlap and scope with the user; see `PLAN.md` "Stage 14".
