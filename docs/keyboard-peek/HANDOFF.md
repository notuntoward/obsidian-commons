# Keyboard Peek-Then-Pin Handoff

## 2026-12-18 — Duplicate PDF focus refresh and live discrepancy

- The user confirms substantially faster previews, but the blue selection
  disappears after Ctrl+Enter/Enter. A read-only Main screenshot confirms
  the mark is absent; the isolated same-PDF keyboard probe produces a blue
  overlay in both one- and four-tab cases. Main reports Obsidian 1.15.1;
  the disposable instance reports 1.15.0. No live DOM diagnosis was obtained.
- Focus changes used to rescan all PDF tabs; now only the newly active PDF
  refreshes. The four-tab probe observed no lookups in the three inactive
  tabs afterward. Two pre-fix regressions and 8 focused unit tests verify
  this change; no claim that it fixes the missing highlight.
- Latest combined preview/probe run: 24 pass, 1 `Transport destroyed` failure;
  the failing case passes alone. The older PDF.js console failure remains open.
  Full validation and publication remain user-review gated. See
  [`../HANDOFF.md`](../HANDOFF.md) for the latest artifact hash and evidence.

## 2026-12-18 — Actual-PDF profiling supersedes the earlier repair claims

- Unrelated page/sidebar rendering rebuilt all saved highlights despite cached
  discovery. Painting now touches affected pages only and retires canceled
  timer ownership; a deterministic identity-preservation regression failed first.
- The exact supplied PDF reproduced late page-width resize after preview-to-tab
  arrival. Its pages have unequal widths, absent from Stage 11's small fixture.
  Navigation now computes the target page's preset after activation, before
  centering; the flash holds for 1.4 seconds and fades for 0.6 seconds.
- Preview-owned highlighting suppresses the competing native highlight/scroll
  only for the enhanced preview's lifetime, restoring it safely on disposal.
- Exact-PDF arrival/opacity checks pass; isolated selection previews took about
  1.4 seconds. Main's 5-6-second delay and scrolling are not established fixed.
  Commons' 72 targeted tests and 23 required preview cases pass, but the new
  unequal-width app regression still exposes an intermittent PDF.js
  `injectLinkAnnotations` error, reproduced with unified preview disabled too.
- See the newest [`../HANDOFF.md`](../HANDOFF.md) for measurements, artifact
  hashes, control failures and the unavailable live CLI probe. Full gates,
  publication and Stage 13.4 acceptance remain pending user review.

## 2026-12-18 — Real-PDF repaint and preview repair

- PDF preview hold delay is now 150 ms.
- Backlink paint mutations debounce and metadata/vault changes invalidate
  backlink discovery cache.
- PDF target navigation flashes when the first ready target appears rather
  than after repeated identical samples.
- Selection/page/offset previews dim contextual native annotations, and
  selection/annotation painted-pixel regressions pass.
- HTML++ and Steady Links artifacts were rebuilt and reloaded; no full gate or
  publication was run.

## 2026-12-18 — Stage 13.4 feedback repairs

- The PDF toolbar's `Links` and `Link format` rows use native menu labels.
- Saved PDF link highlights were strengthened from 16% to 32% opacity.
- PDF backlink discovery is cached during PDF render mutations.
- PDF preview page startup validates the PDF page count before changing pages.
- HTML++ and Steady Links bundles were rebuilt and reloaded. Targeted unit,
  typecheck and affected disposable app cases pass; full gates remain
  pending user review.

## 2026-12-18 — Stage 13.4 third PDF review repairs

- One native TOC/thumbnails sidebar and one toolbar row replace the duplicate
  panels. Shared annotation controls, native page/zoom controls and a combined
  Links/format menu retain HTML-like operation. Native annotation Copy follows
  that format; TOC row context menus output links through Note/Copy mode.
- TOC reveal, justified contours, persistent live selection colors, late
  rectangle fitting and native image-width syntax have focused regressions.
  Painted pixels verify saved selection/native annotation colors and dimming.
- Cold navigation waits for page creation; hidden-tab rendering waits for a
  positive viewport and resumes PDF.js's paused offscreen task. Rectangle
  visits visibly flash after rendering, with and without Steady Links.
- Commons' 181 and HTML++'s 44 focused unit tests, both typechecks,
  changed-runtime lint profiles, the two-test format suite and 42 disposable
  app cases pass with exit 0.
  The required three preview specs are included. See
  [`../HANDOFF.md`](../HANDOFF.md) for commands, evidence limits and the new
  verified bundle hashes. Prior timeout/stale-artifact caveats do not describe
  these final successful commands.
- Reload HTML++ and Steady Links for real-app review. Full Commons,
  impact-required 12-consumer validation and HTML++ full build/browser gates
  still await that review. No Stage 13.4 publication; PDF writes stay deferred.
- The session-transition checkpoint in [`NEXT-SESSION.md`](NEXT-SESSION.md)
  contains current checkout tips, preserved untracked files, verified bundle
  hashes, code entry points and the immediate review list. Resume there;
  starting a new session does not authorize full gates or the next stage.

## 2026-12-18 — Stage 13.4 second PDF review repairs

- Document-only previews and saved view navigation retain the first partly
  visible page and its top origin, including unchanged zoom. Color tools arm
  before dragging. Pointer selection uses the chosen popup color; the popup
  survives passive layout scrolling while focused, but closes on user wheel
  input or a document switch, including in pop-outs.
- Saved PDF marks now accept right-click as well as double-click to open the
  source note's existing tab and flash its reference. Remove the link in that
  note to remove the derived mark; no direct PDF mutation/deletion was added.
- See the newest [`../HANDOFF.md`](../HANDOFF.md) for focused checks,
  verified HTML++/Steady Links bundles, the 32-case shell-timeout caveat and
  remaining user-review/full-suite gates. No Stage 13.4 publication occurred.

## 2026-12-17 — Stage 13.4 review repairs

- Preview visits share Commons navigation: Enter reuses an open destination
  before the source tab; Mod+Enter requests a new tab. Ordinary PDF and HTML
  links also reuse existing destination tabs. A disposable rectangle-preview
  regression checks the painted flash and its fade with and without Steady
  Links. See the latest [`../HANDOFF.md`](../HANDOFF.md) for results, rebuilt
  artifacts and outstanding user-review and full-gate requirements.
- The PDF outline is nested with separate navigation and link-output actions;
  the expanded toolbar uses the shared HTML controls and keeps PDF-file writes
  deferred. Real-vault visual review, pop-out reuse and broader PDF++
  coexistence remain open; the two PDF++ existing-tab hover-mode cases passed.

## 2026-12-17 — Stage 13.4 focused implementation checkpoint

- The persisted PDF output mode sends every page, view, outline, rectangle and
  text-selection link to exactly one destination: clipboard or insertion at
  the cursor in the last open Markdown note. Note writes are saved; no note is
  created, and PDF-file writes remain deferred. The thumbnail sidebar only
  navigates.
- Commons' focused PDF tests pass (86), its guardrail test passes (9), and
  typecheck and changed-file lint pass. An unintended full Commons check failed
  its bare-global guardrail before a local `document` variable was renamed to
  `pdfDocument`; the full gate has not been rerun and awaits user review.
- HTML++ lint, community-review lint, typecheck and 34 targeted unit tests
  pass. Thirteen focused disposable PDF app tests pass, including note
  persistence, outline behavior, thumbnail navigation and PDF++ rectangle/crop
  parity and the rectangle-mode cursor state. Its rebuilt `main.js`
  fingerprint is verified; see
  [`../HANDOFF.md`](../HANDOFF.md) for the hash and commands.
- User review remains pending before full Commons and required consumer gates,
  HTML++ full build and full browser suite. No Stage 13.4 commit or push was
  made. Virtualization, PDF++ selection coexistence and mobile parity remain
  unverified.

## 2026-12-16 — Stage 13.3 desktop checkpoint accepted; Stage 13.4 next

- The user accepted saved PDF backlink navigation, overlapping-source choice,
  selection interaction and the lighter final highlight. Commons passed 916
  tests; the three affected consumer builds passed, HTML++ browser tests passed
  206, and the final disposable preview/backlink run passed 26.
- Page virtualization, real-device mobile parity and PDF++ selection
  coexistence in the disposable fixture remain unverified. The user reported
  that selection worked in their test, but PDF++'s independent layer blocked
  the disposable fixture even with HTML++ disabled.
- PDF link note output and sidebar navigation were deferred to Stage 13.4;
  PDF-file writes remain separately deferred. Start with
  [`NEXT-SESSION.md`](NEXT-SESSION.md). The user requested that existing Stage
  13.3 changes be committed and pushed before implementation.

## 2026-12-16 — Stage 13.2 validated; Stage 13.3 next

- PDF selection copy and its command-palette repair passed the desktop gate:
  commons 912 tests, three required consumer builds, HTML++ 206 browser tests
  and seven disposable PDF-copy cases including six PDF++ goldens. The user
  reported: "This passes my visual test." See [`../HANDOFF.md`](../HANDOFF.md).
- Stage 13.2 changed both commons and HTML++; inspect current Git status and
  publication state in the new session and preserve any uncommitted work.
- Stage 13.3 is saved-link-backed PDF highlights and source-note navigation;
  use [`NEXT-SESSION.md`](NEXT-SESSION.md). PDF-file writes remain separately
  gated, and real-device mobile verification remains open.

## 2026-12-16 — Stage 13.1 desktop checkpoint validated; Stage 13.2 next

- The user accepted the manual repair batch, explicitly including all of notes
  03 and 05; note 04's ownership/settings combinations were already accepted.
  Rectangle fitting, highlight colors/dimming and flashes, keyboard embeds and
  real Watchword timestamp playback are no longer waiting on that re-check.
- Full gate: commons 909 tests; all 12 impact-required consumer checks pass.
  HTML++ has 301 unit tests and 206 browser tests, Steady Links 1,322 units,
  and Watchword 761 units and 23 browser tests. The final affected disposable
  preview/HTML arrival run passes 26 cases. Broader app results and remaining
  intermittent PDF.js errors are in the root handoff; do not erase them.
- The gate caught stale workspace mocks/old navigation expectations and a
  normal-reader color regression from preview CSS. Fixed the fixtures without
  changing runtime behavior, and restricted canonical stylesheet insertion to
  snapshot previews; existing full-reader saved-color tests remain unchanged
  and pass. All consumer units were rechecked after the shared mock change.
- All original checkouts remain on `commons-adoption`. Only commons, HTML++,
  Steady Links and Watchword have task changes. No tags, release dependency
  flips, manifest/settings migrations or vault relinking are involved.
- Real-device mobile verification is still open; support is not dropped and
  full mobile parity is not claimed. The next ready desktop task is Stage
  13.2, not Stage 14 or direct PDF writing. Use [`NEXT-SESSION.md`](NEXT-SESSION.md)
  as the fresh-session prompt.

## Stage 13.1 — Initial shared ownership checkpoint (historical)

- Steady Links' Markdown and PDF keyboard targets now use distinct providers
  from commons; HTML++ registers a PDF fallback. Shared preview ownership gives
  Steady Links precedence while enabled, including when its PDF keyboard or
  readable-preview setting is disabled; HTML++ controls the fallback otherwise.
  Shared navigation and rectangle embeds remain installed until their last
  consumer unloads, preserving existing crops during owner changes.
- Commons typecheck and 63 focused tests passed; Steady Links typecheck and
  71 focused tests passed; HTML++ typecheck and 47 disposable tests passed.
  The disposable runs used synthetic data, a hidden desktop and disabled
  background throttling; Electron was 43.8.4 and the Obsidian version was not
  captured. One earlier pop-out run hit a PDF.js `injectLinkAnnotations` error;
  two subsequent runs passed, and the cause remains unknown.
- Steady Links and HTML++ production bundles were rebuilt in their original
  checkouts; their hashes are recorded in `../HANDOFF.md`. These do not establish
  a result in the user's vault or on mobile. Full commons and consumer gates
  await user verification; no reload, commit or push was performed.

## 2026-12-15 — Stage 13.0 rendered-target navigation verified

- In HTML++'s disposable test, a page-only control leaves all six targets
  outside a constrained viewport; each PDF++-copied link then brings its
  character-range fragments into view in both PDF++ with Steady Links and stock
  Obsidian with both disabled. The competing repeated phrase stays offscreen.
- `npm run test:obsidian -- pdf-plus-copy-golden` passed (1 test, six cases in
  both paths); HTML++ `npm run typecheck` passed. This does not verify painted
  highlight appearance or the user's vault. Stage 13.1 had not started at this
  historical checkpoint.

## 2026-12-15 — Stage 13.0 rendered-target gate remains open (historical)

- Six real PDF++ copy outputs resolve to the intended visible text-layer nodes
  in combined and stock disposable paths. The test does not establish that the
  viewer actually rendered or scrolled to the precise selection; the user chose
  to keep this gate open. See `../pdf-annotator/PLAN.md` for evidence and next
  steps. Stage 13.1 has not started.

## 2026-12-15 — Stage 13.0 scope decided; golden outputs pending

- Reviewed PDF++ 0.40.31 at tag commit `6a3218b9c506076b405438489e614bc9e22b833b`, its README, settings, link-copy and palette source, plus release/source evidence for 0.40.30 and 0.39.26. The older 0.39.26 link-copy source uses a different text-layer index base from 0.40.30/0.40.31.
- The user selected the initial required scope (link following, Markdown backlink highlights, selection-to-link/copy, colors and rectangle links); search is separate investigation. Markdown-backed annotations are first, direct PDF writes remain separately gated, PDF++ coexists per feature, Steady Links and mobile behavior are preserved through equivalence tests, settings and IDs/names stay unchanged, and Stage 13 precedes HTML++ Phase 16.
- Recorded the decisions and proposed matrix in `../pdf-annotator/PLAN.md`. Current Stage 12 link strings are parser fixtures; disposable app specs exercise PDF++ previews/navigation, not PDF++-generated selection-copy output. Real UI-generated PDF++ goldens for the specified text-layer edge cases remain unverified; Stage 13.1 is still gated on that evidence.
- This checkpoint changed documentation only in obsidian-commons. The inspected Steady Links checkout was clean; HTML++ had pre-existing local edits in `docs/HANDOFF.md` and `docs/RECOVERY_PLAN.md`, which were left untouched. No tests or builds were run.

## 2026-12-16 — Stage 12 complete

- Final user-reported issues reproduced and fixed: PDF++-installed selection previews lost readable zoom because PDF++ text layers lack `textDivs` and their selection indices can address different items. Stock spans stay index-authoritative; PDF++ uses its `.selected` spans (locked by unit tests for both shapes).
- Verified on the final bundle: 70/70 stock PDF app cases (page/selection/annotation/rect/offset previews and navigation from source click, reading click and keyboard peek for Markdown and wiki links, exact page-3/page-4 XYZ alignment, rectangle with an open PDF, three inline-crop paths, five pop-out cases), the previously failing test-sheet spec, and both PDF++ readable-zoom specs.
- Focused units: 114 shared. `npm run check` passed (891 tests). `node scripts/inventory.mjs check all` passed in all 14 projects, including 1,321 Steady Links and 573 Incremental Search tests. Final artifacts: Steady Links `main.js` SHA-256 `403bc886c28034019cd2e2aa7c641f18743717e8f4f43f7bf290af323781ea7d`; HTML++ `main.js` SHA-256 `24301edee75900e01acfef157b25da733373107dc27204e23722c1194f410f64`. Reload both plugins before use; no vault files changed.
- Stage 13 is not started and needs its own user-gated scoping discussion.

## 2026-12-15 — Rectangle embeds use the regular peek controls

- Replaced the synthetic focus-stop test with real Live Preview gestures: keyboard caret navigation onto the embed, Ctrl-hold after using the source toggle, and Ctrl-hover after using the source toggle. On the previous artifact both caret cases showed no popover, and mouse hover showed an unenhanced popover. The mouse and caret paths also competed until trusted rectangle hover cancelled the pending caret peek in its window.
- Inline crops remain in the note, but hover popovers never get a crop canvas. The redundant Open PDF rectangle button is gone; the existing `<>` remains a source editor control. Ctrl-hold, Ctrl+Enter to pin, then Enter opens and outlines the target in the PDF.
- Final artifact: `C:\Users\scott\repos\obsidian-steady-links\main.js`, SHA-256 `781a42bcd30451c72f3ca16973d4e27626f892dee48a7f1132e3df7fd6921543`. Eight disposable rectangle cases and 123 focused unit tests passed; lint and typecheck passed in the three affected repositories. Manual retest and full inventory remain pending.

## 2026-12-15 — Manual feedback reproduced; second candidate

- Synthetic Live Preview table links now use the reported `page=3&offset=56,600,1` and `page=4&offset=56,400,1`. Both exposed the old preview's 199 CSS px discrepancy: it centered the XYZ point while the full viewer aligned it to the top. Both now pass geometry checks in the preview and after pinned Enter. No change was required to native full-view offset handling.
- A stock rectangle keyboard peek failed when its PDF was already open; it now opens a popover without activating that tab. The PDF++ existing-tab redirect guard is unchanged. Rectangle navigation now fits the linked region rather than simply scrolling to it. The regression verifies actual rendered region size on source click, reading click, and pinned Enter.
- Frame sampling reproduced a filename-only `Snapshot.html` box before the HTML iframe loaded. HTML++ now suppresses those frames, reveals when ready, and restores visibility on failure or timeout. The tightened test failed on the old bundle and passed after the fix.
- Focused disposable app tests: 12 PDF and 3 HTML passed. Targeted units: 48 commons and 63 Steady Links passed; lint and typecheck passed in all three checkouts. Manual retest requires reloading both Steady Links and HTML++; no vault files changed. Full inventory remains deferred.

## 2026-12-15 — Manual-test candidate; inventory gate deferred

- The previous listener hypothesis was incorrect: the listener and provider fired, but table cells use nested CodeMirror editors and the outer-document cursor offset could not map to the focused cell. The shared anchor now uses the focused editor's local selection, including in a pop-out.
- Selection previews use PDF.js text-item indices and character-range geometry rather than stale selected spans. The real rendered selection outline was page-height because its line-height came from the text layer; it now uses the text span. Offset previews center the mapped XYZ point; delayed targets wait for their geometry; malformed annotation IDs are safely compared.
- Native viewer discovery precedes the guarded PDF++ bridge; parser and bridge are separate modules. Rectangle navigation handles delayed layout and horizontal visibility; search-only links without PDF++ fall back to page 1. Pinned PDF hints now sit in the header rather than intercepting the open button.
- `obsidian-steady-links/main.js` was bundled in the original checkout: SHA-256 `9118902807a23c17626ec77a0dd3b4557906b8dcb45f81be138c8faf8d43b14a`. No vault links or settings were changed. Reload Steady Links before manual testing.
- The synthetic PDF++-absent preview matrix passed 24/24 on the preceding artifact, with actual keyboard and hover interactions for Markdown and wiki page, selection, rectangle, offset, annotation and search links. On the final artifact, all five pop-out cases passed, including pin/dismiss and the open button; five additional focused app cases passed for selection, XYZ offset, pop-out open and search fallback. Commons focused unit tests: 67 passed; Steady Links focused navigation: 15 passed, 6 skipped. Lint and typecheck passed separately in all three affected checkouts; no full inventory gate was run.
- Manual verification is pending in the user's app. Search matching is unsupported; search-only links fall back to page 1. The prior rectangle-embed canvas is noninteractive and its rotated/cropped-page geometry is unverified; it is pre-existing stage work, not evidence that embeds preserve native interaction. PDF++-installed parity and the entire navigation matrix remain unverified on this artifact. Keep Stage 12 open; run the full inventory only after the user reports manual results.

## 2026-12-15 — Source-mode Markdown PDF peeks still fail; reading-view path isolated

- User reported that no links in `Test PDF Links.md` produce working previews and asked why earlier tests passed. The previous green tests did not establish the exact source-mode path against the actual test note. Some used a simplified synthetic note and/or checked for page DOM presence (all PDF pages may exist in the DOM); one reading-view test used PDF++ enabled. The earlier claim that all link types were verified is superseded by this entry.
- Added `obsidian-html-plus-plus/tests/obsidian-app/pdf-real-markdown-hover.spec.ts`. It opens a disposable stock profile (no PDF++), uses actual mouse hover with Control held first, and checks page, selection, rectangle and offset links whose Markdown URL path has the same `%20` encoding as the user's test note. All four work in reading view: the linked page is centered; selection and rectangle have outlines; offset centers page 3. Command: `npx playwright test --config playwright.obsidian.config.ts tests/obsidian-app/pdf-real-markdown-hover.spec.ts` — passed after a clean Steady Links bundle.
- The stricter geometry exposed a prior assertion bug: `visiblePage` chose page 3 because 85px of it remained visible while page 4 was correctly centered. The test now chooses the page whose center is nearest the viewer center. Do not use first-intersecting-page or DOM-presence as proof of the target landing.
- Added `obsidian-html-plus-plus/tests/obsidian-app/pdf-markdown-link-preview.spec.ts`, which reads the *actual* `pdf-link-smoke/Test PDF Links.md` and `Reliability Review 2026.pdf`, opens the note in source mode, places the caret in its exact `[Page 4](Reliability%20Review%202026.pdf#page=4)` table link and presses Control. This regression still fails: no `.popover.hover-popover` appears.
- Failure preconditions verified in that spec: source mode, focused `.cm-content`, caret at line 13/ch 5 on the link, metadata cache resolves the decoded PDF path, no PDF tab is already open, `keyboardPeek: true`, and one registered provider's `findTarget()` returns the expected Markdown target. Thus link parsing/resolution/provider target detection are not the failing stage.
- Temporary runtime diagnostics (removed before handoff) showed: the browser document receives a native `keydown` with `key=Control` and `ctrlKey=true`; the shared keyboard-peek registry has three providers but no `pending` or `active` session; temporary instrumentation in `attachWindow` did not mark the current page window; manually calling `findTarget({app, window})` on the current page does return the target. Root split `.win`/`.doc.defaultView`, workspace container window, and source leaf window all compare equal to the page's `window`, so why the shared listener is not firing on this document is unresolved. Possible area to investigate: listener setup through `forEachWindow`/`getMainWindow` and startup/layout timing. Do not assume that diagnosis; instrument exactly which window/document receives `attachWindow` and the keydown callback.
- Rebuilt `obsidian-steady-links/main.js` after removing all temporary production diagnostics. The source-mode failing test was rerun against that clean artifact and still failed. No debug properties remain in production source or bundle. Artifact: `C:\\Users\\scott\\repos\\obsidian-steady-links\\main.js` (2026-12-15 18:48 UTC).
- Repro commands from `C:\\Users\\scott\\repos\\obsidian-html-plus-plus`: `npx playwright test --config playwright.obsidian.config.ts tests/obsidian-app/pdf-real-markdown-hover.spec.ts` passes (1 test); `npx playwright test --config playwright.obsidian.config.ts tests/obsidian-app/pdf-markdown-link-preview.spec.ts` fails at the expected missing-popover assertion. Build command: `npm run bundle` in `C:\\Users\\scott\\repos\\obsidian-steady-links`.
- No source fix is complete. Do not mark Stage 12 complete, and do not run commons' gated full `npm run check` / consumer inventory until the user verifies the eventual fix. Current build commands and the test harness use the original checkouts; nothing is committed.

## 2026-12-15 — Previews for every PDF subpath type; selection fallback


- Reported: selection-link previews did not work without PDF++; page/offset links showed a bare viewer in both profiles (the user could not preview them at all).
- Causes and fixes:
  - Page/offset/search links had no preview target: `findPdfPreviewTarget` returned null, `controller.start()` bailed, so the popover stayed stock. It now returns a `page` target for a plain page subpath and a `position` target for offset/search (page = current page, page element spotlighted via `pageEl`); `recenterFirst` centers the page when there are no fragments, and readable zoom is restricted to annotation/selection/rect so page/offset keep their native fit (probe: page 436px, offset 793px, both enhanced).
  - Selection relied only on `.textLayer .selected` spans, which are not guaranteed to exist by the time the preview settles (and depend on the viewer having applied the subpath). If no selected span is found, the four indices now map onto the page's `textLayer > span` list directly.
  - Steady Links prepares the pending state for any PDF subpath, not only annotation/selection/rect.
- Verified: new `pdf-preview-types.spec.ts` covers page, offset, selection and rect in stock and with PDF++ 0.40.31 (all enhanced, header + open button; outline only for selection and rect); a real-document selection link (page 3 body text of the 8-page test PDF) previews with a 397px-wide outline and zoomed page (512px); a Markdown-style page link matching the test sheet (`[Page 4](Reliability%20Review%202026.pdf#page=4)`) previews correctly. Full relevant disposable suite 23/23 green; commons targeted unit tests 28/28; Steady Links lint, typecheck and 1306 unit tests green; `main.js` rebuilt 09:39.
- One unit test was updated to match the new fallback: a rect link whose rectangle cannot be mapped now previews the page instead of returning no target.
- Test sheet gained a selection link (page 4 heading) and notes that all subpath types share the preview chrome.

## 2026-12-15 — Stock previews now zoom and outline (no PDF++)

- Reported from the vault: with PDF++ disabled, keyboard-peek and hover previews showed bare two-page PDFs (no readable zoom, no outline); with PDF++ they were unified. Cause: Steady Links gated its enhancer on `window.pdfPlus.lib` (`hasViewerBridge`), and `resolvePdfViewer(root)` only knew the PDF++ bridge, so no controller was created in stock.
- Obsidian's hover-popover PDF preview is a `PDFViewerChild` created by the same `app.embedRegistry.embedByExtension.pdf` factory (verified in the installed `app.js`: class `du`, `this.containerEl.addClass("pdf-embed")`, `this.viewer` = the viewer component). The factory patch therefore sees hover embeds too.
- Fix: `internals.ts` indexes every PDF embed component by its `containerEl` (`rememberPdfEmbedComponent` / `getPdfEmbedComponentFor`), and `resolvePdfViewer(root)` falls back to that index when PDF++ is absent, resolving the inner PDF.js viewer through `resolvePdfViewerForView(component)`. Steady Links no longer gates the enhancer on PDF++; `unifiedPdfPreview: false` now keeps the preview fully native (early return) instead of half-enhancing it.
- Verified: new stock test in `pdf-unified-preview.spec.ts` (keyboard peek on the annotation link: popover enhanced, header `sample.pdf`, outline path 304x22, page width 523px, i.e. zoomed). Full relevant suite 19/19 green, commons targeted tests 28, Steady Links lint + 1306 unit tests green. Rebuilt `obsidian-steady-links/main.js`.
- The PDF++-present paths still pass (unified preview, opt-out, existing-tab mode).

## 2026-12-15 — Rect embeds without PDF++

- Stock Obsidian renders `![[file.pdf#page=N&rect=…&width=…]]` as a full page and ignores both parameters (probed: identical scroll and size for all three forms).
- Clipping PDF.js's own viewer was abandoned after failing twice: the toolbar sizes the embed after load, PDF.js re-applies page transforms on scroll/render, and its renderer produced blank canvases in this environment (stock and plugin canvases both had zero non-background glyph pixels for the fixture).
- Final design: `applyPdfRectEmbed` (commons `src/pdf`) reaches the embed's PDF document through the embed component (`viewer.child.pdfViewer.pdfDocument`), renders the page offscreen with `page.render(..., annotationMode: 1)`, copies the `rect` region into a plugin-owned canvas sized by `rect` (or `width=`), hides the stock viewer, and sets the embed size through a `steady-links-pdf-rect` class plus CSS variables (Steady Links `styles.css`) so it wins over Obsidian's inline height. `patchPdfEmbedFactory` (in `internals.ts`) hooks `app.embedRegistry.embedByExtension.pdf`. It does nothing without `rect=` and nothing when PDF++ is present.
- Embeds are snapshots: no text selection or link clicks inside the crop. Plain links still open the live viewer.
- Harness: Steady Links is now linked with `styles.css` (it was missing, so plugin CSS had never been exercised).
- Verified: `pdf-rect-embed.spec.ts` on the real 8-page test PDF (chart crop 500x238, `width=300` gives 300x143, orange/blue bars and text pixels present, toolbar hidden, embed 270px tall, full-page embed unchanged); `pdf-native-subpath.spec.ts` (3 tests) still green; 11 commons unit tests green.
- Test sheet in `pdf-link-smoke` gained section E with live embeds.
- Not done: PDF++-present embed check; source/reading-view parity beyond the reading-view open; `npm run check` in commons/consumers and `inventory.mjs check all`; commit/push.


## 2026-12-15 — Stage 12 implementation: probe results and first build
- Pop-out rect link: strengthened the disposable spec to assert the rectangle's client-rect lands within 40px of the viewer top (+8px margin) inside the pop-out window; passes with the fix. The stock-profile rect test was confirmed to fail without the Steady Links changes (baseline run with the two new source files stashed: react state stayed at the page-2 baseline). The pop-out variant uses the same code path and the same metric.
- PDF++-present check (pinned 0.40.31): opening `page=2&rect=...` lands on page 3 via PDF++'s own handling (it interprets rect itself); Steady Links correctly stays out of the way. The PDF++ plugin logs an onload `TypeError ... reading 'eventBus'` in the disposable profile; it occurs identically without our changes and is treated as unrelated noise.
- Artifacts: `obsidian-steady-links/main.js` rebuilt (22:50) for the disposable runs. `main.js` is not tracked.
- Checks: commons unit tests `tests/pdf-subpath.test.ts` (9) + `tests/pdf-preview.test.ts` + `tests/guardrails.test.ts` green; Steady Links lint, typecheck and 1306 unit tests green; 14 disposable preview specs green; `pdf-native-subpath.spec.ts` (3 tests) green. `npm run check` in commons/consumers and `node scripts/inventory.mjs check all` NOT run (await user verification). Nothing committed or pushed.

- **The subpath is not observable after open.** `getEphemeralState()` reads `{}` immediately after `openFile`, even inside `file-open`. The subpath is delivered exactly once, via `leaf.setEphemeralState({ subpath })` during open (and as the `eState` argument of `setViewState`). Any subpath handling must hook that call; a post-hoc `file-open` handler cannot see it.
- **Obsidian natively honors `page`, `annotation`, `selection`, `offset` and `search`** (v1.3.7+ deep linking). Probe evidence (stock profile, `pdf-native-subpath-probe.spec.ts`): `annotation=7R`/`8R` scrolled the annotation to the top of the viewer; `offset=0,300,1` scrolled; `search=the` landed on page 3. Only `rect=` (a PDF++ extension) is ignored natively, staying at the `page=` position.
- CORRECTION (2026-12-15): the earlier claim that Obsidian natively handles `search=` was not established. The probe only showed the viewed page changing (2 to 3) for `search=the`; no match or highlight was checked. Treat `search=` as unverified and unimplemented; commons parses it and does nothing with it.
- Implementation: commons gains `parsePdfSubpath` support for `offset`/`search`, `PDF_PLUS_COMPAT_VERSION`, `scrollToPdfRect`, `schedulePdfRectScroll` (per-window timers, bounded retries) and `patchLeafSetEphemeralState` (in `internals.ts`, restores the original method on dispose). Steady Links installs the rect scroll on leaf-open via `src/pdfSubpathNavigation.ts`; it is gated on PDF++ being absent and on the subpath containing `rect`. Page/selection/annotation/offset/search need no intervention.
- The patch covers pop-out windows (same prototype) and every open path (clicks, peek, open button), because all of them pass through `setEphemeralState`.
- Verified so far: new unit tests (parser, rect scroll math, retry scheduling, patch install/restore) and `pdf-native-subpath.spec.ts` (stock profile): rect link lands on the rect (region within 40px of the container top), page/offset/search are native, pop-out window included, no console errors. Steady Links unit tests green (1306). The 14 existing disposable preview specs re-ran green against the rebuilt bundle. Pop-out keyboard-peek assertions from Stage 11 remain open.
- `rect=` embed queries (`rect` without `page`) still resolve to page via `parsed.page ?? 1` fallback; unconfirmed PDF++ semantics for a missing page — left as-is.
- Remaining: `npm run check` in commons and consumers plus `inventory.mjs check all` after the user verifies the behavior; the pop-out peek spec; PDF++-present regression run on a machine with the plugin (the spec suite pins 0.40.31); docs for `search=` in user-facing material; commit/push.

## 2026-12-15 — Stage 12 — agreed implementation method

- User choices: method **Hybrid** (viewer state where the native view supports it, bounded DOM scroll otherwise, one shared path for clicks, keyboard peek and the open button); `search=` **native find where reachable and stable, otherwise declared unsupported** with a page-1 fallback; resolver in **`commons/pdf`** with no PDF++ references; pop-outs resolved **per owner window**, with the pop-out spec included in this stage.
- Still gated by the plan: no edit or code change to the PDF++-present path, and every step is verified in the disposable harness before it is claimed.

- Still gated by the plan: no edit or code change to the PDF++-present path, and every step is verified in the disposable harness before it is claimed.

## 2026-12-15 — Stage 12 native subpath probe (stock profile, source mode, read-only)

- Harness: `obsidian-html-plus-plus/tests/obsidian-app/pdf-native-subpath-probe.spec.ts` (untracked, no PDF++, synthetic `sample.pdf`). It opens the PDF with `eState: { subpath: "#<subpath>" }` and records leaf state, current page, scroll position and each annotation's top relative to the viewer. Run: `npx playwright test --config playwright.obsidian.config.ts tests/obsidian-app/pdf-native-subpath-probe.spec.ts`.
- `page=2`: honored. Current page 2, scrollTop 895.
- `annotation=7R` and `annotation=8R`: honored natively. Scroll 1282 and 1039; the target annotation's top lands 62px below the viewer top. An unknown ID (`ANN`) falls back to the page-2 position.
- `rect=60,180,540,420`: not honored. Position identical to `page=2` (scrollTop 895).
- `selection=0,0,0,5`: effectively ignored (scroll changed by 12px; no target position).
- `offset=0,300,1`: scrolls to 1854.5 with page still 2. The position matches no annotation or page origin, so this result is unexplained.
- `search=x`: ignored.
- `eState` reads back as `{}` after open, so the subpath is not visible in the leaf's ephemeral state.
- Not yet probed: painted highlight visibility, reading view, pop-outs, and load timing. This is one run with a 2.5s settle and needs a repeat before a design depends on it.
- Effect on the plan: `annotation=` needs no emulated scroll in stock Obsidian. Stage 12 work narrows to `rect=`, `selection=`, `offset=`, and `search=` (declared unsupported unless native find can be driven).

## 2026-12-15 — External review split into Stage 12 goals and Stage 13

- The user has one external reviewer (Perplexity). Its suggestions were split as follows. Each item is recorded in `PLAN.md`.
- Added to Stage 12 (low risk): native-first viewer resolution, with `window.pdfPlus` as an optional fast path and native traversal in `src/internals.ts`; separation of standard PDF reading from PDF++ link parsing, with a `PDF_PLUS_COMPAT_VERSION` constant; golden fixtures for real PDF++ link strings. Verified in `commons/src/pdf/index.ts`: `resolvePdfViewer` returns null without PDF++, and `resolvePdfViewerForView` tries PDF++ before its native fallback.
- Moved to Stage 13 (new subsystems or infrastructure): the `AnnotationProvider` interface and normalized model (deferred until a second format exists), a second format, the backlink index, a `watch` hook, the shared highlight layer from incremental-search, the `text-anchor` target, the upstream-watch GitHub Action, and the choice between a new plugin and Steady Links.
- Not adopted: reading PDF++'s `data.json` for colors; a `WeakMap` of viewers registered on mount, which has no documented hook; new spotlight and hover-preview features.
- The Stage 12 implementation method and the pending decisions (`search=`, resolver location, pop-out handling) are still open. No Stage 12 probe, edit or test has run.

## 2026-12-15 — Stage 11 closed; Stage 12 opens with a method discussion

- Stage 11 is closed. The user promoted the unified preview to the default and manually verified it in their vault on 2026-12-15. Pop-out coverage was moved to Stage 12 (see the Stage 12 checklist), not dropped.
- Stage 12 starts with a user-gated discussion of implementation methods. Nothing in Stage 12 has been probed, edited or tested. The first action of the next session is to present the candidates in `PLAN.md` ("Start: agree the implementation method"), recommend one, and record the user's choice in a new entry titled "Stage 12 — agreed implementation method".
- Uncommitted at the time of this entry: documentation-only edits to `docs/keyboard-peek/{PLAN,CHECKLIST,NEXT-SESSION,HANDOFF}.md` and `docs/HANDOFF.md` (Stage 11 closure and the Stage 12 start gate). No code changed and no inventory check was needed for documentation-only work.

## 2026-12-15 — Stage 11 prototype: unified PDF preview chrome and rectangle targets

- Producer trace (temporary probe, deleted afterwards): both entry points emit `hover-link` with source `preview`. Keyboard peek: commons `openNativeHoverPreview`, target `span.cm-hmd-internal-link`, `hoverParent` = the source Markdown view. Reading view: Obsidian's page preview, target `a.internal-link`, `hoverParent` = a plain object. A rectangle link's keyboard peek produced PDF++'s cropped image (`div.pdf-cropped-embed` with a data-URL `img`), not a viewer, so no controller could attach; a page link produced `.pdf-embed` with the native viewer plus the shared path header.
- Commons `commons/pdf`: `parsePdfSubpath` parses `rect=`; `findPdfPreviewTarget` maps a rectangle through the page view's `viewport.convertToViewportRectangle`, scales it to the rendered page element and returns a `kind: 'rect'` target with `pageEl`. The controller prepares, fits (viewer width and height) and outlines that region like an annotation. No viewport mapping, or a throwing mapping, returns null and keeps native behavior.
- Commons `commons/preview-focus`: `createPreviewPathHeader(content, path, { open, onError })` adds an icon-only `button.commons-preview-open` (`aria-label="Open link"`). The header's text stays the path, so existing chrome assertions are unaffected.
- Steady Links: the enhancer passes `open`/`onOpenError` (opens the PDF link in a new leaf; `Notice` on failure) for both entry points, and no longer hides the native preview when no PDF++ bridge exists (stock previews were hidden for about 2.4 s waiting for a controller that cannot exist). Prototype flag `unifiedPdfPreview` (optional setting, not shown in the settings UI, default off): a rectangle link is previewed as the native viewer at its page (`pdfHoverLinktext` strips `rect`), and the chrome is added even without a bridge.
- Disposable evidence, `tests/obsidian-app/pdf-unified-preview.spec.ts` (7 tests, green on the rebuilt bundles; the pre-fix run failed on the missing outline and open button):
  - rectangle keyboard peek outlines the region within about 4 px of the fixture's page 2 Square annotation, the region is inside the viewer, and pin, zoom, scroll, dismiss and focus return work with no PDF tab opened;
  - the default rectangle peek is unchanged (PDF++ cropped embed, no commons chrome);
  - the reading-view annotation hover gets the same chrome as the keyboard peek;
  - a rectangle embed in reading view emits no `hover-link` and opens no second preview;
  - PDF++ existing-tab mode is not hijacked;
  - stock Obsidian (no PDF++) keeps the native preview visible, with chrome only when the flag is on.
- Re-run with the mandatory specs in the same run: `preview-zoom.spec.ts` (5) and `pdf-annotation-link.spec.ts` (2), 14/14 green.
- Other checks: commons `tests/pdf-preview.test.ts` + `tests/preview-focus.test.ts` 18 pass (the new cases failed against the pre-fix source), `tsc --noEmit` and eslint on the changed files clean; Steady Links `tsc --noEmit` clean and `tests/keyboardPeek.test.ts` 49 pass (4 new `pdfHoverLinktext` cases). Full `npm run check` and the inventory sweep were not run; they stay deferred until the user verifies.
- Not covered: pop-out windows; a reading-view mouse preview for rectangle links (embeds emit no `hover-link`, so it stays native); zoom and outline without the PDF++ bridge (stock Obsidian has no viewer bridge).
- Stage 11 is committed and pushed: commons (`Unify preview chrome around a rectangle target`), Steady Links and HTML++ on `commons-adoption` as of 2026-12-15. The pre-existing `obsidian-incremental-search` and `obsidian-perplexity-saver` changes were committed and pushed in the same pass (`Capture focus-event call stacks in search focus diagnostics`, `Recognize the Perplexity Session actions menu button`). `docs/modal-appearance.md` carried a one-character heading change that was not part of this work and was committed as-is.
- `node scripts/inventory.mjs check all` was run on explicit user request and passed: all 14 projects green (commons 412 tests; totals per project in the run log).
- User decision (2026-12-15): the unified preview is promoted to the default. `unifiedPdfPreview` now defaults to `true` (in `DEFAULT_SETTINGS` and the test factory) and reads as "on unless explicitly `false`"; a rectangle link previews as the native viewer with the region outlined, and the chrome is added without a PDF++ bridge. The disposable spec covers the new default and the opt-out. The user manually verified the promoted default in their own vault on 2026-12-15. Pop-out coverage remains open.

## 2026-12-15 — Disposable preview specs re-run; sweep rule documented

- Both disposable HTML++ specs were re-run against the 2026-12-15 outline/pan/zoom changes on the current bundles: `preview-zoom.spec.ts` and `pdf-annotation-link.spec.ts`, 7 passed (about 1.2 min). Two `preview-zoom.spec.ts` assertions kept a stale 2 px tolerance for the outline edge; they now use 4 px, matching the new 2.5 px outline padding plus half the 1.6 px ink stroke. The pdf-annotation-link 3-4 px tolerances from earlier passed unchanged. This supersedes the "not re-run" notes below; those entries are historical.
- The rule that these specs are part of the stage exit criteria for any change to the shared preview presentation path (commons `preview-focus`, `search/outline-overlay`, `pdf`, or the HTML++ preview pane code) now lives in `docs/testing.md` ("Required disposable runs for preview changes") with the exact command. `docs/keyboard-peek/PLAN.md` points to it in the end-of-stage rules.
- The HTML++ inventory failure recorded earlier today was fixed by correcting two unit tests to the shared path header (tests only); `inventory.mjs check all` is green across all 14 projects as of this date, with HTML++ rebuilt after the test fix.

## 2026-12-15 — Stage 10 closed by the user; Stage 11 handoff

- The user confirmed Stage 10 complete. The 2026-12-15 entries below record the follow-ups after the 2026-12-14 regression fixes: halo-and-ink outline with a backdrop light/dark probe, underline removed, padded outline, 40 px horizontal pan, x-height perceived-size zoom, and a 16 ms PDF controller retry.
- Nothing is committed. Dirty state to preserve: `obsidian-commons` (`commons-adoption`) has 10 modified and 4 untracked files listed in `NEXT-SESSION.md`; `obsidian-steady-links` has `src/pdfPreview.ts`; `obsidian-html-plus-plus` has `src/view/hover-preview.ts`, `src/view/preview-zoom.ts`, `tests/obsidian-app/preview-zoom.spec.ts` and `tests/obsidian-app/pdf-annotation-link.spec.ts`. The temporary timing spec was deleted and HTML++ `test-results/` was removed.
- Validation at close: five targeted commons test files pass (100 tests) and `tsc --noEmit` is clean. Inventory sweep run 2026-12-15 at the user's request: `node scripts/inventory.mjs check all`. 13 projects passed; `obsidian-html-plus-plus` failed on 2 pre-existing unit tests (stale mocks vs. the shared path header). Fixed by updating the two tests to the shared-header contract plus a small `tests/view/test-dom.ts` helper that gives jsdom elements Obsidian's `createEl`/`createSpan`; `inventory.mjs check obsidian-html-plus-plus` then passed (301 tests, bundle rebuilt). No product code changed for the fix.
- Stage 11 starts from the measured baselines and open items in `NEXT-SESSION.md`. Its first step is the disposable re-run of the two preview specs above.
## 2026-12-15 — Pan step, PDF reveal latency, and perceived text size

- Horizontal pan (Ctrl+B/F and Left/Right) now moves 40 px, the same as the vertical line step (Ctrl+N/P, Up/Down). The old step was half the viewport width. `panPreviewHorizontally` takes a step with `PAN_STEP_PX = 40`.
- PDF reveal: the controller retry that waits for PDF++ to associate the viewer now runs every 16 ms (was 100 ms, up to 25 tries). Target polling is 25 ms with a 2-sample stability threshold (was 40 ms / 3). Measured in the disposable harness, Ctrl-down to reveal went from about 1476 ms to about 1380 ms. The rest is PDF++ mounting the viewer (about 350 ms) and PDF.js first paint (about 240 ms), which HTML srcdoc previews do not pay.
- Perceived text size: `preview-focus/xheight.ts` measures the x-height ratio of the note font and of the PDF/HTML target font with a canvas probe. The target font size is scaled by target ratio / note ratio before the readable-zoom calculation. Measured ratios: Times/Latin Modern/Computer Modern about 0.45, Calibri 0.46, Segoe UI 0.50, Arial 0.52. A Times-set PDF therefore gets about 12% more zoom. The sans-serif synthetic fixture is neutral.
- Not yet verified: the disposable HTML and PDF specs have not been re-run against these changes, and no HTML reveal baseline was captured (the HTML++ iframe did not mount in the timing probe). Full commons/inventory gates remain deferred.

## 2026-12-15 — Neutral halo outline replaces the accent-stroke target ring

- The linked-target outline is now two stacked paths in the shared overlay: a 3.4px translucent halo under a 1.6px near-neutral ink stroke (was a single 1.5px stroke in `--interactive-accent` at 62% opacity, which fell back to hard-coded violet #7c6cf0 inside the HTML preview iframe). The outline path is padded 2.5px/1.5px beyond the measured glyph boxes; `previewUnderlinePath` and the `underline` paint option were removed (it drew on the outline's bottom edge).
- Ink/halo colors resolve per preview: PDF passes `scheme: 'light'` (page canvas is always light). HTML previews probe the nearest opaque ancestor background of the target/body and pick a light or dark ink/halo pair; transparent chains fall back to the root `color-scheme`, then light. Probing lives in `preview-focus/backdrop.ts` and is unit-tested; both surfaces share the one `commons-target-outline` / `commons-target-outline-halo` stylesheet from `installOutlineStyles`.
- Disposable-spec assertions were updated for the new geometry (pad + halo): `preview-zoom.spec.ts` (stroke assertion, single-subpath outline) and `pdf-annotation-link.spec.ts` (2px -> 3-4px tolerance). The disposable specs have NOT been re-run yet; full Commons/inventory gates remain deferred per the user's instruction. Targeted commons tests pass (18 across preview-focus/preview-backdrop/search-outline). HTML++ and Steady Links bundles were rebuilt with the commons change.

## 2026-12-15 — Pinned shortcuts, horizontal gestures, and PDF responsiveness

- Unhandled Ctrl/Command letter chords stay inside pinned preview sessions. Shared horizontal keyboard panning uses viewport width; HTML snapshots allow native horizontal scrolling. PDF annotations use more of the available width when fit-limited; shorter readiness sampling and immediate user-zoom recentering remove avoidable waits. Superseded zoom completions no longer repaint.
- Focused validation: 93 Commons unit tests, seven disposable preview tests, and the strengthened HTML disposable case exercising Ctrl+A and a horizontal wheel gesture. Physical touch, perceived PDF latency, and visual zoom parity remain live-session checks. Full Commons and inventory checks remain deferred.

## 2026-12-14 — Preview header layout, first paint, and spotlight

- The shared path header now stacks above the viewer; the disposable PDF layout assertion failed before the fix and now passes for keyboard and reading-view entry. The PDF viewer is hidden as soon as the enhancer attaches, before bridge readiness; the disposable keyboard test sampled no visible canvas frames before the fitted view.
- HTML++ outlines saved highlight fragments directly and reduces initial zoom for oversized text. HTML context highlights use less of their original tint instead of a gray overlay. PDF context highlights use the same strength to desaturate canvas paint in the annotation region without changing the linked highlight.
- A disposable screenshot comparison using the supplied Molmen PDF measured reduced saturation on the four visible context regions and effectively unchanged saturation on the target. The probe was temporary and did not touch the real vault. Seven targeted Obsidian tests and 17 focused Commons unit tests passed. Full checks and verification in the user’s Obsidian session remain pending.

## 2026-12-14 — PDF annotation bounds, initial framing, and shared path header

- PDF highlights use their rendered annotation quads (or single highlight rectangle), rather than whole intersecting text spans. The spans still supply font size. PDF fit accounts for the entire fixed-layout target width and, for non-text regions, the viewport height. Opening waits for stable measurements before showing the enhanced viewer. HTML++ and Steady Links use the same path header component.
- A focused regression reproduced the whole-span error before the fix. A disposable probe of the supplied Rosenbaum and Yan PDFs confirmed multi-quad markup. Yan’s Fig 4 link resolves to a small caption highlight, not a chart region; automatic chart framing from that link is still open.
- Final targeted verification: 18 Commons unit tests and 7 disposable Obsidian tests passed, including repeat-open scale and framing on the annotation fixture. Both bundles fingerprinted. Full Commons and inventory checks remain deferred pending user verification; the reported intermittent flash was not verified in the user's app.

## 2026-12-14 — Stage 10 preview regression fixes (awaiting user verification)

- **HTML++ `npm run test:browser` was unblocked** (`tests/playwright/obsidian-editor-mock.ts` now re-exports `Platform` from `commons/testing/obsidian-mock`). Suite runs: 204 passed, 2 stale assertions about the old `::highlight(hpp-hover-target)` paint were rewritten against the spotlight/outline mechanism; one pre-existing timing-flaky flash test observed (passes on re-run).
- **Root causes fixed in commons:** (1) `createPreviewFocus.paint` built the outline path in client coordinates inside an overlay anchored at the target rect, offsetting the outline (the reported 22 px case and likely the clipped first character); paths are now built in overlay-local coordinates. (2) `createOutlineOverlay` deleted a "height mismatch" correction that dragged the outline hundreds of pixels below the target (root-caused with in-app geometry logging). (3) One joined outline is now drawn via shared `joinedOutlinePath` in `commons/search/match-geometry` (shared with the restored `mergedOutlinePath`; per-box stacking is gone). (4) Auto-zoom no longer latches "no zoom" when the popover has not laid out yet; it re-measures (8 retries, 250 ms) and applies once the layout settles — PDF preview zoomed deterministically to the readable fit afterwards (0.55 -> 0.82 at the disposable fixture).
- **Painted annotation fallback (scanned PDFs):** the outline is now drawn with the shared focus overlay around the painted fragments instead of recoloring the annotation section (keeps the annotation's own colors, per the plan).
- **Spec updates:** `preview-zoom.spec.ts` now asserts one joined outline plus underline (2 subpaths), outline glyph alignment within 2 px of the wrapped `<mark>` (failing pre-fix), and `path.commons-target-outline` is back to the shared class (translucent 1.5 px stroke). `selection-link.spec.ts` asserts `commons-preview-target-highlight` + outline presence. New disposable `pdf-annotation-link.spec.ts` covers the `annotation=<id>` keyboard peek (auto-zoom, outline, pin, zoom keys) and the reading-view mouse-hover path (auto-zoom, pin via Mod+Enter). Fixture gained a text-line annotation.
- **Results:** targeted disposable specs 7/7 pass (`pdf-annotation-link`, `preview-zoom`). Commons targeted unit tests pass (`preview-focus`, `search-outline`, `pdf-preview`, `match-geometry`); full commons suite last run at 823 passing. `npm run check` for the final source state passes. The 12-consumer `inventory.mjs check` sweep was run mid-task before the user re-deferred it (all PASS, including incremental-search after restoring the `mergedOutlinePath` export that Stage 10 had dropped). Per the user's standing instruction the full gate is NOT to be re-run until they verify the stage.
- **Still open:** user verification of the annotation-link and HTML preview fixes; the delayed-flash investigation; PDF hover performance instrumentation; Stage 10 exit criteria (user-facing check); `tests/playwright/selection-link.spec.ts` "flash" test is timing-flaky (1 of 4 runs), unmodified.
- **Working notes:** `AGENTS.md` now pins the rule that the full/global checks run only after user verification, never mid-stage; mirrored in `docs/keyboard-peek/NEXT-SESSION.md`.

## Current state — Stage 10 regression review; next session (2026-12-14)

- **Stage 10 is not accepted as complete.** The earlier disposable results below are historical implementation checks, not proof that the user's reported outcomes work.
- **Open reports:** a Markdown link to a PDF++ highlight can still show the tiny native preview without zoom controls; HTML++ previews can use the wrong zoom intermittently, show a stack of per-line rectangles instead of the requested joined outline, or clip the first character of the target highlight.
- **Why prior tests missed these cases:** the PDF preview spec exercised synthetic `selection=` links, not the user's `annotation=<id>` highlight path and exact native-hover owner. The HTML spec used a simple synthetic `<mark>` and originally asserted one subpath per line, which encoded the undesired stack of rectangles. Those tests did not assert the painted outline against the first and last selected glyphs.
- **One bounded HTML probe:** in a disposable wrapped-highlight fixture, the target's three range rects began at y=95, 121 and 147 CSS px, while the overlay path began at y=73.38 px in the same frame: a measured 22 px mismatch. This exposes a failing visual boundary; it does not establish the cause. Recreate it as a committed regression before changing the geometry again.
- **Validation blocker found during diagnostic cleanup:** HTML++ `npm run build` passed (301 unit tests and bundle), and `main.js` was rebuilt with the temporary `debugSettle` marker removed. `npm run test:browser` currently fails before launching tests: `tests/playwright/obsidian-editor-mock.ts` has no runtime export for `Platform`, which the bundled commons keyboard modules import. Fix/verify the shared mock before relying on that browser gate.
- **User scope clarification:** the user reports PDF++'s PDF-to-Markdown preview is already broken and does not need to be preserved. Stage 11 may prototype a unified HTML-style PDF preview for Markdown-to-PDF mouse and keyboard previews. This does not authorize removing other PDF++ functionality or silently changing the default.
- **Validation gate:** the user explicitly deferred `node scripts/inventory.mjs check all` until the queued preview bugs are fixed and they request the full run. Use targeted checks only until then.
- **Next session:** inspect and preserve all existing dirty worktrees; trace the exact PDF and HTML hover producers; add failing regressions for the user's PDF annotation-link path, HTML zoom timing, one joined outline, and its leading/trailing glyph alignment; then fix shared commons behavior and retest the same entry paths. The experimental `commons/preview-focus` consolidation is not accepted until each consumer demonstrably calls it and both surfaces pass those regressions. See the preview-specific rules in `../testing.md`.

## Prior Stage 10 implementation record — limited disposable validation (2026-12-14)

- **Shared surface and keys.** `commons/keyboard-peek` matches bare and Mod (Ctrl, Cmd on macOS) `+`/`-`/`0`, with shifted and numpad forms, plus ArrowLeft/ArrowRight and Ctrl+B/F pan. Pinned sessions route them to optional consumer zoom controls, intercept Ctrl/Cmd+wheel, show a brief percentage pill, and put every chord in the hint's tooltip. The pill and tooltip are covered by unit tests; per-preview state is held by each consumer controller.
- **Shared geometry.** `commons/geometry` gained pure axis/centering deltas and `centerScrollRect`; `commons/search` gained `createOutlineOverlay`, which paints a thin solid translucent accent stroke around every line fragment (each wrapped line is its own rounded outline; an approximate joined notch could sit several pixels from the real text edge and imply the highlight starts mid-phrase) and compensates for CSS zoom. Incremental search delegates its axis-centering formula to commons.
- **PDF path.** `commons/pdf` resolves the PDF.js viewer from a popover through PDF++ 0.40.31's `getPDFViewerChildAssociatedWithNode`, parses `page`/`selection`/`annotation` subpaths, measures rendered text spans, caps fit to the widest line fragment, and re-centers after `textlayerrendered`/`pagerendered`. It outlines the linked spans, or the painted annotation paths when there is no text layer, keeps the existing highlight color, and skips cleanly when PDF++ is absent. Steady Links adds a default-on `readablePreviewZoom` setting. A single `createPdfPreviewEnhancer`/`openPdfLink` pair is shared by the keyboard peek and the reading-view native hover: reading views attach zoom/outline to PDF++/Page preview's popover and wrap it in the same pin session on Mod+Enter, so the two entry points cannot drift.
- **HTML path.** The snapshot zoom recipe moved to `src/view/snapshot-zoom.ts` and is shared by the readable view and the preview. The preview controller captures a width-stable layout, computes the target font size from the note's `--font-text-size`, caps by the widest line, and paints the same outline overlay. Its zoom state is private to each preview and never changes the readable view. The HTML++ setting is default on.
- **Incremental search.** Its PDF adapter now calls `resolvePdfViewerForView` from commons and keeps only its find-controller-specific behavior; its centering helper delegates to commons. Build, lint, typecheck, 571 unit tests and bundle passed.
- **Validation.** Commons `npm run check` green (811 tests); Steady Links check + 1302 tests + bundle green; HTML++ check + 301 unit tests + bundle green; incsearch build green. New disposable `preview-zoom.spec.ts` passes 5/5 (synthetic PDF selection and HTML snapshots plus a reading-view PDF hover): readable zoom, outline style and spotlight, a below-the-fold target centering, one outline per wrapped line, reading-view auto-zoom and Mod+Enter pinning, pinned bare-key zoom/reset, Ctrl+wheel and horizontal pan. The affected disposable set (preview zoom, hover preview, keyboard pin, PDF++ matrix, snapshot noise) passed 23/23 with one documented skip. A full disposable run stopped at an unrelated existing pop-out note-pin test (`IPC method called after context was released`); it passes 2/2 when rerun alone, so it is recorded as flaky rather than a Stage 10 regression.
- **Artifacts.** Built and fingerprinted: `obsidian-html-plus-plus/main.js` (readable-preview setting and outline class), `obsidian-steady-links/main.js` (PDF bridge, outline class and setting), and `obsidian-incremental-search/main.js`. No release, tag or dependency flip was made.
- **Remaining user step:** manually confirm the new previews on the real vault. PDF zoom depends on PDF++'s viewer bridge; previews without PDF++ keep native behavior and no outline. Rectangle/cropped embeds remain native and are not part of this stage.

## Stage 9 evidence record — PDF++ matrix and snapshot noise (2026-12-14)

- PDF++ is now in the disposable harness. `launchObsidian({ pdfPlus: { release, hoverPDFLinkToOpen } })` copies the official release assets (`manifest.json`, `main.js`, `styles.css`) for the pinned version 0.40.31 into a temp folder, verifies the manifest version, and links them into the throwaway vault; `run.releases.pdfPlusRelease.version` records what loaded. No real vault or profile is used.
- `tests/obsidian-app/pdf-plus-matrix.spec.ts` (5 tests, all passing) uses synthetic PDFs from `tests/obsidian-app/fixtures/build-synthetic-pdf.ts` (a real text layer plus a tinted page body, no committed binaries):
  - No open PDF tab, `hoverPDFLinkToOpen` false and true: a `[[sample.pdf#page=2]]` wikilink and a `[md](sample.pdf#page=2)` link each produce a popover embedding the native PDF viewer; pin takes focus, PageDown scrolls, Ctrl+G dismisses, and no PDF tab opens or is left behind. With `hoverPDFLinkToOpen: true`, the keyboard peek still shows the viewer rather than activating a tab.
  - PDF open elsewhere, `false`: the peek still previews through the viewer.
  - PDF open elsewhere, `true` (documented unsupported redirect mode): no preview is claimed, the note keeps focus, and the PDF tab count is unchanged; PDF++'s own hover behaviour is untouched.
  - Rectangle link (`#page=2&rect=...`): PDF++ renders its cropped embed in reading view and the crop is proven to be the synthetic page 2 region by pixel colour. The embed is fully native.
- Limits recorded honestly at the Stage 9 checkpoint: rectangle links are not keyboard-claimable because neither stock Obsidian nor PDF++ emits `hover-link` for an embed, so there is no native preview to shadow (comparison run against stock without PDF++). `pdf-cropped-embed.ts` draws annotations into a separate layer, so a crop shows the page body but not yellow Square annotations. At that checkpoint, reading-view PDF links were native-only; Stage 10 later added a reading-view enhancer, which is under regression review above.
- Suite result on the current bundles: 35 passed, 1 skipped across snapshot noise, PDF++ matrix, keyboard-peek matrix, keyboard preview pin and Watchword peek specs. HTML++ lint and the 301-test unit suite pass.
- Cross-provider matrix: `keyboard-peek-matrix.spec.ts` covers seven consumer combinations, Source and Live Preview, a pinned pop-out, unload/reload order, hotkey restoration, and native behavior; it passed 12/12. The three preview specs passed 29/29 on rebuilt consumer bundles. No consumer imports another.

## Stage 9 follow-up: snapshot-noise decision and PDF++ matrix (2026-12-14)

- User decision: clear snapshot-preview console noise without changing the captured file structure. HTML++ `createSandboxedDocumentHtml` gained an opt-in `{ snapshotPreview: true }` mode that drops `<script>` elements and iframe `src`/`srcdoc` from the preview copy only (including inside `<template>`s). The saved file, the readable HTML view's `createSandboxedDocumentHtml` call and all other markup are unchanged. Measured: the stock fixture drops from 2 blocked-script messages to 0, and a synthetic noscript-GTM/YouTube/noisy-script page from 8 messages to 0. CSS animations keep running, iframe layout boxes are unchanged, and stock/noisy screenshots differ only inside the pulsing info-button animation.
- The pre-fix regression was verified as an expected failure: with the preview flag disabled, the spec reported noise instead of zero.
- The readable HTML view still reports CSP framing messages for remote frames; it keeps scripts enabled by design. Its noisy-fixture test is a documented `fixme` until a separate decision includes that view.
- HTML++ implementation, sandbox test, snapshot-noise spec, and Stage 9 documentation were committed and pushed (`3fc17c9`, `feb058c`). The rebuilt `main.js` contains `snapshotPreview:!0`.
- Stage 9 PDF++ matrix and full-suite results are historical; Stage 10 was later implemented and is now under regression review above. See `NEXT-SESSION.md` for the current work sequence and validation gate.

## Current state — Stage 8 complete; all editor lookups and the Watchword README (2026-12-13, fifth pass)

- `commons/editor` (`src/editor/index.ts`, export subpath `./editor`) adds `editorViewOf(element)`, the single place that calls `EditorView.findFromDOM`. `sourceEditorView` in keyboard-peek now uses it. Watchword's note insertion, timestamp click path, insertion marker and transcript protection, and HTML++'s mouse-hover reference flash, all call `editorViewOf`; no consumer source calls `findFromDOM`. Hard rule 12 in `AGENTS.md` covers every editor lookup, not only peek anchors.
- Behavior note: `editorViewOf` keeps `findFromDOM` semantics, including resolving a view whose editor was removed from the document; callers that need a live editor keep checking `view.dom.isConnected`.
- HTML++ `tests/view/hover-preview.test.ts` now mocks `commons/editor` instead of spying on its own `EditorView` copy; assertions are unchanged.
- Watchword `README.md` documents the Mod-hold previews for timestamps, bare timestamp URLs and screenshots, pinning, scrolling keys, and Enter opening through the click path.
- Validation: commons `npm run check` 761 tests; Watchword check, 755 unit tests, bundle fingerprinted, browser 20/20; Steady Links build 1302 tests, browser 15/15; HTML++ build 300 tests, browser 206/206; disposable `watchword-peeks.spec.ts` and `keyboard-preview-pin.spec.ts` 17/17.

## Current state — Stage 8 earlier pass (superseded): DRY consolidation and screenshot-peek layout fix (2026-12-13, fourth pass)

- Link and embed syntax moved to commons (`src/links/syntax.ts`: `findLinks`, `findMarkdownLinks`, `findWikiLinks`, `detectLinkAtCursor`, `detectMarkdownLinkAtCursor`, `detectWikiLinkAtCursor`, `parseLinkDestination`). Steady Links dropped its detector and helpers; Watchword's embed detection uses it. Steady's suite (1302) is unchanged in assertions; only import paths and one test stub changed.
- CodeMirror: commons declares `@codemirror/view` as a peer (`^6.43.13`) with `@codemirror/state` and `@codemirror/view` as dev dependencies (6.7.6 / 6.43.13, matching consumers). `sourceEditorView(view)` and `cursorAnchorElement(view)` take only the Markdown view; the consumer-side `EditorView.findFromDOM` wrappers are gone from HTML++, Steady Links and Watchword's peeks. Consumers' esbuild configs already keep `@codemirror/view` external, so Obsidian supplies one instance.
- Watchword timestamp peek with a paired screenshot: the active cue was not visible after the image loaded, because the cue was centred before the image had height and offsets were measured against the popover. Fixed by measuring inside the transcript (`centerActiveCue`) and re-centring on the image `load` event. New disposable assertion (active cue inside the transcript's visible box) failed on the previous bundle and passes now.
- Steady Links `test-results/`: Playwright output, regenerated every run. Deleted and ignored (`.gitignore`). The only tracked file was `test-results/.last-run.json`, now a tracked deletion until committed.
- Not migrated (not peek anchors): Watchword's `findFromDOM` calls for note insertion, transcript protection and the video timeline, and HTML++'s mouse-hover path in `hover-preview.ts`. A commons `editorViewOf(element)` would cover them; it is a separate change with its own verification.

Validation: commons `npm run check` 758 tests; Watchword check, 755 unit tests, bundle fingerprinted, browser 20/20; Steady Links build 1302 tests, browser 15/15; HTML++ build 300 tests, browser 206/206; disposable `watchword-peeks.spec.ts` plus `keyboard-preview-pin.spec.ts` 17/17.

## Current state — Stage 8 earlier pass (superseded): timestamp, bare-timestamp and screenshot peeks; disposable-verified; real-app check pending

2026-12-13 (third pass). Shared native hover previews now live in commons, so the native-popover mechanism exists once:

- `commons/keyboard-peek/native-hover.ts` adds `openNativeHoverPreview` (triggers Obsidian's `hover-link`, polls the source view for the popover, keeps it focused while pinned, wraps it in `createHoverPopoverSession`; consumers pass `onPopover` and `hintHost` for chrome), `activeSourceView` (source-mode view whose editor holds focus in the peek window) and `cursorAnchorElement` (anchor under the caret; consumers pass `(content) => EditorView.findFromDOM(content)` so commons carries no CodeMirror dependency). HTML++ `keyboard-preview.ts` and Steady Links `keyboardPeek.ts` lost their duplicate copies (about 120 lines removed between them). Commons tests: `tests/keyboard-peek-native-hover.test.ts`.
- Watchword gained a screenshot peek (`src/peek/screenshotPeek.ts`): holding Mod on a Watchword screenshot embed (`![[... @2m05s.png]]`) shows Obsidian's native image preview; Enter opens the video at the screenshot's time when the same list item or paragraph holds a YouTube timestamp for that time (`pairedVideoId`); without a pair the peek is still shown and Enter does nothing. Pure detection lives in `src/peek/screenshotLink.ts` (`imageEmbeds`, `screenshotAtCursor`, `pairedVideoId`; `findYouTubeLinks` from commons also covers bare timestamp URLs). `src/peek/register.ts` registers both Watchword providers through one helper.
- Bare timestamps: a plain `https://youtu.be/ID?t=N` (no Markdown brackets) is previewed by the timestamp provider, verified in disposable Obsidian.
- Disposable spec restored and extended: `obsidian-html-plus-plus/tests/obsidian-app/watchword-peeks.spec.ts` (the Enter-opens regression, screenshot preview, bare timestamp). The HTML++ harness regained a permanent `watchwordRepo` option. It runs against the sibling Watchword checkout; the path is hard-coded like the Steady Links and Emacs paths.
- A race was found and fixed in the spec: a layout change during a Ctrl hold cancels the peek by design, and opening a note fires one, so the spec waits for the layout to settle before holding Ctrl.
- Watchword browser suite failure fixed: the side-marker test's esbuild bundle now stubs the `obsidian` module (`commons/internals.ts` imports `WorkspaceSplit` at runtime). Watchword browser suite 20/20.
- Steady Links' markdown peek is now also exercised in disposable Obsidian (`keyboard-preview-pin.spec.ts`, Steady-loaded variant of the markdown test; asserts the popover-root hint because Steady's preview has no HTML++ header).

Validation: commons `npm run check` 744 tests; HTML++ `npm run build` 300 unit tests, browser suite 206, `keyboard-preview-pin.spec.ts` 16 green including the Steady variant; Steady Links `npm run build` 1302 tests and browser 15; Watchword `npm run check` clean, 755 unit tests, browser 20; `main.js` rebuilt and fingerprinted (`watchword-peek-cue`, `screenshot:`). Disposable: `watchword-peeks.spec.ts` 3/3.

Remaining: the real-vault check (Network tab silent until Enter; excerpt, screenshot preview and bare-timestamp peek behave as in the disposable run). Not done: reading-view peeks (none of the providers support them); a DRY candidate noted for later is Steady Links' `detectLinkAtCursor`, which overlaps Watchword's embed detection and could move to commons once a second consumer needs the same parser.

## Current state — Stage 8 implemented in Watchword; disposable-profile verified; earlier pass (superseded)

2026-12-13 (amended same day): Watchword registers a timestamp-link peek provider (`src/peek/timestampPeek.ts`) via commons `registerKeyboardPeekProvider` (priority 0, independent of the click-action setting). Scope is deliberately below the original Stage 8 brief, per the agreed recommendation: **the peek never mounts a player during peek/pin and never touches the network until the user opens it.** A peek shows a bounded transcript excerpt from the *current note only* — `findTranscriptRange` + `parseStoredTranscript` + `storedLinesToCues`, cues filtered to the link's videoId (unparseable legacy cues tolerated; a parsed foreign cue makes the excerpt fall back to a "transcript is for a different video" note), a window of 6 cues before and 10 after the active one, the active cue (last with `start <= t`) highlighted and centred. A paired screenshot is shown only when an embed sits in the same block as the link (same list item or paragraph) **and** its file name matches Watchword's screenshot pattern (`... @[h]hmhmms.png`) with seconds equal to the link's `t`; otherwise the pane is simply omitted. No note writes, no requests until Enter. Pin keeps the commons behavior: focus the transcript container, scroll via commons chords, Escape/Ctrl+G dismisses and restores the caret.

2026-12-13 update 2: Enter on the pinned peek opens the video via the same code path as clicking the link (`VideoController.openTimestampLink` → `openTimestamp`, with the configured `timestampClickAction` matrix: Enter ≡ plain click, Mod+Enter ≡ Ctrl/Cmd+click, so the browser path uses `window.open`); network traffic happens only then. Commons gained `createPeekHeader` (shared `.commons-peek-header` row; returns `title`, `header` and a session-ready `hintHost`), and the pinned-peek CSS no longer requires the popover root to carry `.hover-popover`, so the hint renders upper-right in every consumer; watchword uses the shared header. Common pin hint for pinned sessions with an open target is now accurate (Enter opens).

- New files: `src/peek/transcriptExcerpt.ts`, `src/peek/screenshotLink.ts` (pure, unit-tested), `src/peek/timestampPeek.ts`; tests in `tests/peek/` (34 tests). `src/main.ts` registers the provider with the configured transcript heading and the click-path open callback. `styles.css` gains `.watchword-peek*` (the header row is now commons' `.commons-peek-header`; watchword no longer styles its own); `tsconfig.json` gains `DOM.Iterable` (commons surface.ts iteration). Commons changed: new `commons/keyboard-peek/header.ts` (`createPeekHeader`, exported from `commons/keyboard-peek`), `pin-styles.ts` selectors dropped the `.hover-popover` qualifier and `.commons-peek-header{,-title}` styles added; commons suite 737 tests.
- Validation: watchword `npm run check` (lint + community review + tsc) clean; full suite 747 passed; `npm run bundle` rebuilt `main.js` (fingerprint `watchword-peek-cue` verified, build fresh). Disposable Obsidian (hidden-desktop harness from the HTML++ repo, temporary watchword option and spec, both reverted afterwards; HTML++ disabled so Watchword ran alone): hold-Mod peek shows the active cue (`cue at 120 seconds` for `t=125`), the paired screenshot renders, Mod+Enter pins, Ctrl+N/Ctrl+P scroll the transcript, Escape dismisses, **zero** youtube/youtu.be/googlevideo requests before Enter. Second disposable run after the Enter wiring: pinned hint renders inside the header row (upper right), Enter closes the peek and opens the video leaf, still zero video requests before Enter. `inventory.mjs impact` (from both repos) required `obsidian-perplexity-saver`, `obsidian-watchword`, `obsidian-incremental-search`, `obsidian-steady-links`, and then `obsidian-html-plus-plus` after the commons change; all configured builds pass. HTML++ additionally passed its own `npm run build` (300 tests).
- Caveats: screenshot pairing only recognises Watchword-named screenshots in the link's own block (rename a screenshot and it disappears from the peek; different videoId cue detection needs parseable cue URLs); Live Preview and source mode are both supported, reading mode is not (consistent with the other providers); the peek is pinned-only aesthetic — there is no mouse hover. The cue window (6/10) was chosen so the pane is genuinely scrollable.
- Open-at-timestamp: resolved by the user on 2026-12-13 — Enter on the pinned peek opens the video through the same code path as clicking the link (Mod+Enter mirrors Ctrl/Cmd+click). Remaining USER item: the manual real-vault check (Network tab silent during peek; excerpt matches the transcript near the timestamp).
- Nothing committed, pushed, tagged or released.

## Current state — Stage 7 implementation verified in a disposable profile; manual check pending

2026-12-13: Steady Links claims local PDF links for keyboard-triggered native previews, forwarding the decoded resolved link path and complete fragment with the same source path. PDF++ existing-tab redirect is not claimed; mouse behavior is unchanged. If PDF++ state is unavailable, an already-open target is also declined; unknown-size or at-most-300-byte PDFs are declined to avoid PDF++ URL-dummy previews. Markdown destinations containing unescaped `(` are declined for PDF previews because the existing parser truncates them. Pinned PDF previews use the existing navigation and PDF scroller; the initial popover poll is cancelled on close, and PDF new-tab navigation does not reuse an existing leaf. Commons rediscovers a late-arriving scroll surface after an early pin.

Disposable Obsidian 1.15.1 with PDF++ 0.40.31 and synthetic PDFs: keyboard-linked selection matched mouse-hover paint in the screenshot region, early pin and PageUp worked, and pinned Enter opened the selected text. An existing PDF++ tab remained inactive in redirect mode; a percent-encoded filename collision targeted the decoded file. Rectangle preview displayed its cropped image and could be pinned and dismissed. A synthetic highlight annotation was rendered on page 2 with yellow pixels; unique annotation focus/scroll was not established. Some fixture attempts timed out before editor initialization; later runs passed. No real vault was used.

Validation: commons `npm run check` (734 tests); Steady Links `npm run build` (1302 tests, both lints, typecheck and bundle) and browser suite (15); HTML++ impact check/build (300 tests) and browser suite (206). Verified artifacts: `C:\Users\scott\repos\obsidian-steady-links\main.js` and `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`. Temporary Obsidian test fixtures were removed. No commit, push or tag had been made at the time of validation; check Git for current publication status.

Limitations: manual verification in the user's Obsidian and a real pop-out remain pending. PDF++ 0.40.31 can alter encoded fragment values when stripping `height=`; this also affects native mouse previews. The size guard cannot guarantee no network request if a background sync replaces a PDF with a URL dummy between the check and PDF++'s asynchronous load. A late-arriving iframe remains bound to the original owner-window key listener after focus enters its document; the PDF viewer tested here is same-document, not an iframe.

## Stage 11 — implementation starting points

Read the Stage 7 results and limitations below before designing option 3. The following are starting hypotheses, not decisions or verified implementations:

- **Try a frame around the native viewer first.** Commons already separates provider detection from the preview-session lifecycle (`src/keyboard-peek/types.ts`, `src/keyboard-peek/session.ts`). Prototype HTML-style chrome around the native PDF viewer before building a new renderer: retaining the native viewer may preserve PDF++ selection and annotation behavior. Inspect HTML++'s real preview implementation and compare the prototype before choosing; visual consistency alone is not proof of functional parity.
- **Do not treat PDF links as one rendering path.** Text-selection links use PDF text-layer offsets, while PDF++ rectangle links produce a cropped image rather than a scrollable PDF viewer. Annotation links have their own targeting behavior. An image crop is not a substitute for selectable text or annotation interaction. See PDF++'s [link construction](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/lib/copy-link.ts), [cropped embed](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/pdf-cropped-embed.ts), and [subpath handling](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/patchers/pdf-internals.ts). Compare both the painted region and interactions; Stage 7 did not establish unique annotation focus or scroll.
- **Prove mouse-hover ownership before replacing it.** PDF++ wraps Page Preview's `onLinkHover`, may activate an existing PDF tab first, and otherwise delegates to the original handler ([PDF++ hover patch](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/patchers/page-preview.ts)). A second `hover-link` listener is not necessarily exclusive and is not evidence that native behavior was cancelled. Prototype trigger ordering, duplicate suppression, and fallback in a disposable profile, including PDF++ existing-tab mode. Do not silently override the user's PDF++ setting.
- **Do not turn every mouse hover into a keyboard session.** The commons controller is keyboard-specific, and creating its preview session suppresses conflicting `Mod+Enter` bindings. Preserve ordinary mouse behavior and begin keyboard ownership only when appropriate; reuse the focus and session machinery where it fits, without sharing hotkey state indiscriminately.
- **Keep the rendering and lifecycle boundaries explicit.** An early-pinned popover can acquire its scroller later; commons rediscovers the scroll destination, but its fallback does not rebind focus or event listeners to a late iframe. A consumer-supplied scroll locator must return an element inside the popover. Exercise early pin, late render, teardown, and each owner window; do not assume iframe events cross documents.
- **Fail safely and retain the real caveats.** Stage 7's small-file guard is not an absolute no-network guarantee if a background sync replaces a PDF before PDF++ asynchronously loads it. Unknown plugin state, target, version or unsafe local-file conditions need an explicit fallback, not a redirect-capable speculative hover. Preserve the current experience when ownership or compatibility is uncertain; retain the encoded-fragment and real-pop-out limitations below until specifically verified.

## Stage 6 complete; user decided Stage 7 scope (popover modes only)

Stage 6 (2026-12-13): evidence gathered in a disposable, hidden-desktop Obsidian profile (temp `--user-data-dir`, temp vault, Playwright over loopback CDP; harness pattern from the HTML++ repo; probe script deleted afterwards, no repo changes). Synthetic 3-page PDF (`SYNTHETIC PAGE 1..3`, `pypdf`-verified), vault notes `Note.md` with `[[sample.pdf#page=2]]`, `[md pdf link](sample.pdf#page=2)`, `[[sample.pdf]]`, plus a `Second.md` control. Obsidian 1.15.1 (user's `obsidian-1.15.1.asar`). PDF++ **0.40.31** (official GitHub release assets `main.js`/`manifest.json`/`styles.css`, minAppVersion 1.5.8). Page Preview core plugin enabled. No commons, plugin, or vault source was touched; no commits.

**Results (hover = mouse hover; source mode requires Ctrl, see below):**

| Setup | Reading mode hover | Live Preview (source) hover |
|---|---|---|
| Stock Obsidian 1.15.1, no PDF++ | popover with embedded PDF; `#page=2` honored | plain hover: nothing; Ctrl+hover: same popover |
| PDF++ 0.40.31, defaults (`hoverPDFLinkToOpen: false`) | popover, same viewer, page 2 | Ctrl+hover: popover; plain hover: nothing |
| PDF++ with `hoverPDFLinkToOpen: true`, PDF **not** open elsewhere | popover (unchanged) | popover on Ctrl+hover (unchanged) |
| PDF++ with `hoverPDFLinkToOpen: true`, PDF **already open in a tab** | hover activates the open PDF tab; **no popover** | Ctrl+hover activates the open PDF tab; **no popover** |

PDF popover anatomy (both stock and PDF++, identical viewer): `.popover.hover-popover` → canvases + `.pdf-viewer-container` scroller (`overflow-y:auto`, `scrollHeight≈1730` vs `clientHeight≈398`, starts at `scrollTop=574` i.e. page 2, `scrollTop` is writable), `.pdf-page-input` shows `2`, three `.textLayer` divs with `tabindex="0"`, no iframe, no embed/webview. `.pdf-viewer-container` has no `tabindex` but is focusable via script (`activeElement` becomes it); `PageDown`/`ArrowDown` scroll it once focused (574→901→941 in both reading-mode stock test and source+Ctrl PDF++ test after Ctrl release). Markdown `[md link](file.pdf#page=2)` behaves identically to `[[...]]` wikilinks. Note link hover (control) shows a normal note popover; plain hover in source mode shows nothing even for notes (editor hover popovers need the modifier here).

Key caveats and quirks observed:

- In Live Preview, hover popovers (any link) only appear with **Ctrl held** (this Obsidian build); reading mode needs no modifier. Keyboard peek is Ctrl/Mod-based anyway, so the popover path is directly exercisable.
- `hoverPDFLinkToOpen` ("Open PDF link instead of showing popover preview when target PDF is already opened", default false) is the "existing-tab-vs-popover" option. With it on and the target PDF already open, hovering the link switches to that tab and **no peek surface exists**; nothing is left for a pinned peek to scroll. It is *not* a context for navigation to override.
- Popovers survive modifier release; `#page=N` is honored in every popover case; scrolling/paging inside the popover works after the container has focus. The scroller has no `tabindex` of its own — a keyboard-peek implementation must focus it (or a `textLayer`) explicitly.
- Hidden-desktop + Playwright quirks: editor leaf can end up `display:none`/`0×0` after certain synthetic hover sequences (debugger-confirmed empty view); JS-resolved coordinates and `:visible` filtering were used to work around it. `iterateAllLeaves` did not list the PDF leaf while hidden; `getLeavesOfType("pdf")` did. These are test-harness artifacts, not app behavior.
- Evidence is from a disposable profile with a synthetic PDF; no real vault data was used. No settings were changed beyond the PDF++ toggle above; stock runs used zero community plugins.

**User verification (2026-12-13):** the user reports that in their setup PDF popovers appear only via Ctrl+mouse-hover from a note — there is no keyboard-only method, which is the exact gap Stage 7 fills. "Markdown -> PDF works; PDF -> note doesn't": (a) hovering a PDF link in a note opens the PDF popover, but (b) hovering a link inside the open PDF viewer (PDF -> note) shows no popover. Both confirmed; they are separate directions, and only Markdown -> PDF is in scope. The user also asked whether PDF is easier than HTML++ because Obsidian ships a PDF popover; answer and decision recorded in the Stage 7 user step. Test-harness note: in the disposable profile the stock/PDF++ viewer mounts Canvas + `.textLayer` (PDF.js renderer) and no iframe; the same viewer yields a `.pdf-viewer-container` scroller, so the surface is renderer-independent for peek purposes, but confirm in the user's vault before implementing (see Stage 7 `USER` line).

**Go/no-go recommendation for Stage 7 (user decides):** POPOVER modes are candidates — stock popover and PDF++ default/popover mode behave identically and expose a focusable, keyboard-scrollable surface (stock reading mode, and Live Preview with Mod-hover, with or without PDF++). The PDF++ `hoverPDFLinkToOpen: true` case is **unsupported** when the target PDF is already open (hover = tab activation, no popover) and stays unsupported; it only produces a popover when the PDF is not yet open, which is the same as the default mode, so nothing extra is gained. Concretely: implement Stage 7 only against the popover surface (`.pdf-viewer-container` / generic scrollable fallback), do not special-case or suppress the tab-activation path.

## Current state — Stage 5 complete in Steady Links (disposable-Obsidian verified)

Stage 5 (2026-12-13): Steady Links registers a Markdown-link peek provider. No commons source changes; commons is consumed as-is.

- Setting added after the user decision: new `keyboardPeek` setting (default `true`, live-read gate in the provider; "Keyboard preview" group with a "Keyboard preview of links" toggle in settings; `factories.ts` default updated; SettingTab test updated). Verified in a fresh disposable profile: default-on, off disables only Steady Links' provider (HTML++ fallback then claims markdown links), re-enabling restores it.
- New `src/keyboardPeek.ts` in obsidian-steady-links: detection reuses `detectLinkAtCursor` (Source and Live Preview share the line text); resolves through `metadataCache.getFirstLinkpathDest` (empty path = current file); claims only links resolving to `.md` files. Excludes embeds, external URLs (scheme regex + `isUrl`, Windows drive letters excepted), unresolved links, and non-Markdown targets. Explicitly independent of `keepLinksSteady`.
- Provider: priority `0` (HTML++ HTML provider is -10, HTML++ Markdown fallback is 10), registered in `onload` via `registerKeyboardPeekProvider`; `openTarget` is passed so pinned peeks get Enter (replace source tab) and Mod+Enter (new tab) via commons. `Enter` on a pinned preview opens the target in the current tab via `commons/workspace openFileInLeaf` with `preferredLeaf` + `reuseExisting:false`, `eState.subpath` for `#heading`/`#^block`.
- One real bug found and fixed during disposable-Obsidian verification: the candidate carried the *source* file instead of the resolved target, so Enter reopened the current note. Regression test asserts the target payload carries the resolved path. Note: unit tests were written alongside/after implementation this stage, not strictly failing-first.
- Verified: Steady Links `npm run check` (incl. community-review lint), 1288 unit tests green; `npm run bundle` rebuilt (`main.js` is gitignored); browser suite 15/15; `inventory.mjs impact` requires `obsidian-watchword` (passed) and `obsidian-steady-links` (passed).
- Disposable Obsidian (hidden-desktop harness from the HTML++ repo, temp spec removed afterwards): Steady Links alone (HTML++ disabled) with Keep Links Steady on (Source mode) and off (Live Preview) — hold-Mod peek opens, pin works, Ctrl+N scrolls, caret and note text unchanged, Ctrl+G dismisses, focus returns to the editor. With both plugins enabled, a wikilink opens via Steady Links (no `.hpp-preview-title` header) and an HTML annotation link opens via HTML++ (`.hpp-html-preview`), exactly one popover each. Plain Enter while pinned opens the target in the same tab.
- Steady Links commit `a41c1d7` ("Add keyboard preview for Markdown links") on `commons-adoption`: `src/keyboardPeek.ts`, `src/main.ts`, `src/types.ts`, `src/SettingTab.ts`, `tsconfig.json` (+`DOM.Iterable` for commons surface.ts), `README.md`, `tests/keyboardPeek.test.ts`, `tests/SettingTab.test.ts`, `tests/factories.ts`. `test-results/.last-run.json` restored after accidental deletion. HTML++ repo is clean; its peek specs were not added (temporary verification spec removed).
- Test-first caveat and verification caveats recorded; no tag; commons stays `file:`-linked.

### Stage 5 end-of-stage user step (open)

- DECIDED 2026-12-13: keyboard preview is on by default. Implemented as a new `keyboardPeek` setting (default `true`, independent of `keepLinksSteady`) with a "Keyboard preview of links" toggle under a new "Keyboard preview" group in settings; `registerKeyboardPreview` gates on the setting read live. Toggling off in the disposable vault disabled the Steady Links peek (HTML++'s fallback then claims markdown links; with HTML++ also disabled no preview opens); toggling back on restored it. Default-on verified on a fresh profile (setting absent in `data.json` resolves to enabled).
- Manual test suggested: with Keep Links Steady on and off, in Source and Live Preview, hold Mod over `[[note#Heading]]` and `[label](note.md)`, pin with Mod+Enter, scroll with arrows/Ctrl+N, press Escape; links should not expand/edit, the caret should not move, and plain Enter should still follow the link. (User reported "everything works" on 2026-12-13.)

## Stage 4 complete in HTML++ (host-verified)

### Open-from-pinned keyboard action (2026-12-13, decisions D1-B, D1b, D2-C, D3, D4)

- Commons `PreviewSessionOptions.openTarget?: (newLeaf: boolean) => void | Promise<void>` adds `session.open(newLeaf)` and `readonly canOpen`. While pinned, plain Enter and Mod+Enter are claimed (preventDefault + stopImmediatePropagation) and call `openTarget(false|true)`; `repeat` is consumed but never opens; Shift/Alt/other-modifier Enter is left alone; a session without `openTarget` leaves Enter to the host. The session closes first (`shutdown(false)`, no focus restore) and then opens, so a failure surfaces only as the consumer's Notice.
- Focus guards: `focusout` and an iframe `blur` (deferred a tick and resolved against the popover's activeElement) keep the preview when focus lands in the popover chrome, so header buttons are clickable while pinned. The engine adds a bare `Escape` fallback that closes a pinned session when the key originates outside the surface (chrome focus).
- Engine Mod+Enter: a pinned session with `canOpen === true` leaves Mod+Enter to the surface handler (new tab); otherwise the chord stays swallowed. Unit tests cover both gates plus the Escape fallback.
- Hint pill is now `[arrow-up-down] [corner-down-left] Esc` (`D2-C`): two lucide icons, no font-dependent glyph. Session tests assert both `data-icon` values.
- HTML++: `openPreviewTarget` gained `{ newLeaf?, sourceLeaf? }` (`reuseExisting:false` + preferred leaf for same-tab); the keyboard peek passes `openTarget` so Enter replaces the source tab and Mod+Enter / the header button open a new tab. Keyboard-opened Markdown headers route the button through the session when one exists; normal mouse-hover headers keep their current new-tab behavior.
- Verified: commons `npm run check` 729 tests. HTML++ build (300 unit tests, lint, community review) green, bundle fingerprint `corner-down-left`; all 15 focused Obsidian pin/repro/hover specs pass, including new tests for plain Enter replacing the source tab, Mod+Enter opening a new tab, repeat Enter never opening, the header button working while pinned over both an iframe and a markdown embed, and Escape from popover chrome.

### Stage 4 fixes, real-device round 2 (2026-12-13)
- Fast Mod+Enter race (round 4): pressing the chord before the 400 ms hold opened the link in a tab (in consumers whose binding fires) while the hold timer kept running, so a preview also appeared and vanished. Mod+Enter over a peekable link is now one deterministic gesture in commons: during the hold it cancels the timer, opens the peek immediately, and swallows the chord (preventDefault + stopImmediatePropagation); a workspace `layout-change` during any hold also cancels the pending peek, so a leaf opened by another handler can never leave a late preview behind. Unit tests cover the immediate open/swallow and layout cancellation; a disposable-vault test presses Control+Enter 50 ms apart and asserts exactly one preview, unchanged note text and cursor, no new leaf, and close-on-release.
- Why the glyphs still differed (round 3): markdown previews had no header, so the pill was absolutely positioned at the popover root, which is `display:flex` — its `right:8px` plus auto width resolved to ~450px and pushed the icon off the left edge. HTML++ previews were fine because the pill sat in `flex:none` header content. Fix: markdown previews now get the same header (path + pill + open button via the existing `addPreviewHeader`/`openPreviewTarget` from `hover-preview.ts`), so HTML and Markdown use one mount path; the absolute fallback also gained `width: max-content; max-width: calc(100% - 16px); left: auto` for consumers without a header. The markdown pin test now asserts the header shows the target path, the pill holds an svg icon, and the pill is narrower than 160px.

- Hint glyphs: the `↑↓ · Esc` text was replaced by a lucide `arrow-up-down` icon plus `Esc` (`.commons-peek-hint-icon`) because UI-font fallback rendered the arrows badly. The disposable pin tests now assert the hint contains an `svg.svg-icon` and the text `Esc`, so a text-only or blank-icon hint fails.
- Stuck popover: previews kept focused with `setIsFocused(true)` opt out of Obsidian's hide-on-view-switch, so a pinned preview floated over every tab until restart. `createHoverPopoverSession` now closes itself on `active-leaf-change` when the origin element's leaf no longer has `mod-active`; regression test switches tabs while pinned and asserts the popover and hint disappear.
- Short previews: generic surface discovery now falls back to the popover root when nothing can scroll, so pinning engages and scroll keys are consumed as no-ops instead of Enter falling through (or pin failing silently). Unit test updated; new disposable test pins a one-line note and checks PageDown/ArrowDown leave the caret alone.
- Validation budget recorded in `docs/PLAN.md` (2026-12-13): commons' own check plus the affected consumer, no inventory-wide sweep without user approval.
- Verified: commons `npm run check` 720 tests; HTML++ build (300 unit) green; 7 keyboard-preview pin specs, repro and pop-out hover specs pass in the disposable profile; `main.js` rebuilt with the `commons-peek-hint-icon` fingerprint. The full inventory sweep was intentionally not run, per the user's instruction.

### Stage 4 (HTML++ provider migration, 2026-12-13)
- Pinned-state affordance (same day): `createHoverPopoverSession` adds `.commons-peek-pinned` to the popover root and mounts an aria-hidden `↑↓ · Esc` pill (`.commons-peek-hint`) on pin, removing both on shutdown; a new `pin-styles.ts` installs the CSS once per document (neutral `--background-modifier-border-focus` border-color plus a 2px outer ring via box-shadow, so the edge reads ~3px with zero layout shift at 452×395 before/after). Consumers can pass `hintHost` to mount the pill inside their own header (HTML++ mounts it before its expand button; Markdown/PDF/Watchword fall back to absolute placement on the popover root). Unit tests cover class/hint lifecycle, host insertion, invalid-host fallback, and unpinned stillness (719 commons tests). Real-Obsidian pixel probes in light and dark confirmed the ring and pill; element screenshots cannot show an outer ring, so border checks need an outside-edge clip.
- Fix, same day (real-device report: Mod+Enter leaked a newline into the note and did not pin): the engine attached its listeners on the document in the bubble phase, so the editor processed Ctrl+Enter before the pin ran. In this build stock Ctrl+Enter appends a newline at EOF even with no binding (verified with the plugin disabled). Commons now registers keydown/keyup/mousedown on the document in the capture phase, and swallows Mod+Enter (preventDefault + stopImmediatePropagation) whenever a peek session is open. `npm test` 716 passed; HTML++ rebuilt; new Dispoable-vault regression tests in `keyboard-preview-pin.spec.ts` confirm the note is unmodified and the cursor does not move when Mod+Enter pins, for both markdown and HTML previews.

- `src/view/keyboard-preview.ts` rewritten as two commons providers registered via `registerKeyboardPeekProvider`: high-priority (`-10`) HTML-annotation provider (unchanged `hover-link` renderer via `registerHtmlHoverPreviews`) and a lower-priority (`10`) Markdown-link fallback. The local hold/pin/scroll state machine, pin polling, and `scrollActionFor` copy are gone; pinning, scrolling, dismissal, suppression and focus restore come from `createHoverPopoverSession`.
- The HTML annotation provider claims links/embeds whose destination is an HTML file with a parseable annotation subpath; the Markdown fallback claims `md` destinations from links only. Both share one `findLink`/`openPeek` implementation; the annotation provider passes an iframe `.hpp-html-preview-frame` locator to the session, the Markdown fallback uses generic surface discovery.
- Keep-open: the old `setIsFocused(true)` poll on `view.hoverPopover` is retained; the handle's `hide()` clears it and hides the popover. Peek suppression of `editor:open-link-in-new-leaf` moved entirely into the commons session policy; HTML++'s own policy now only orders zoom bindings. `main.ts` no longer tracks `keyboardPeekOpen`.
- `tsconfig.json` gained `DOM.Iterable` (commons `surface.ts` iterates `NodeListOf`); without it, typecheck of the commons sources fails under the consumer's `lib`.
- Verified on disposable profile (synthetic vault): `npm run build` green (300 unit tests), `npm run test:browser` 206 passed, `npm run test:browser` unchanged; focused Obsidian tests `keyboard-preview-pin.spec.ts` (3 tests, incl. new pop-out pin test exercising ArrowDown/PageDown inside the iframe with the Emacs plugin loaded), `keyboard-preview-repro.spec.ts`, `hover-preview.spec.ts` all pass. Fingerprint `iframe.hpp-html-preview-frame` verified in `main.js` (built 2026-12-12, after the last source edit). `inventory.mjs impact` requires only the obsidian-html-plus-plus check, which passed. Nothing committed or pushed.
- Stage 3 "Not verified" items, now all verified in the disposable profile: (1) iframe focus/key delivery — `document.activeElement === IFRAME` after pin, Arrow/PageDown/Ctrl+N/P scroll the frame; (2) baked arrow/page keys are stored verbatim (`PageDown`, `PageUp`, `,` store as-is; Home/End/arrows unbound by default; `Enter` stored as `Enter`); commons matcher accepts both `ArrowDown` and `Down` spellings; (3) Mod+Enter is dispatched/suppressed as expected — baked `editor:open-link-in-new-leaf` binding disappears while the peek is open and returns after dismiss, unrelated `Mod+Enter` bindings survive, no new tab opens; (4) the popover stays open after keyboard pin with the pointer elsewhere (checked 1.5 s after Mod release); (5) pop-out window pin works (new test), Emacs enabled, caret/selection unchanged after dismiss (offset compared before/after).
- HTML++ still has uncommitted changes (src/main.ts, src/view/keyboard-preview.ts, tsconfig.json, tests/obsidian-app/keyboard-preview-pin.spec.ts). Not committed per user instruction.

## Current state — Stage 3 complete in commons, Stage 4 next

### Stage 3 (commons side, 2026-12-13)

- New modules in `src/keyboard-peek/`: `types.ts` (the Stage 2 contract, moved unchanged), `keys.ts` (native and Emacs chords, dismiss chords, exact-chord binding matcher), `surface.ts` (surface discovery and scrolling), `session.ts` (`createHoverPopoverSession`, the `PreviewSession` lifecycle).
- `createHoverPopoverSession({ app, owner, popover, surface?, origin? })` takes a consumer-supplied `HoverPopoverHandle` (`getElement()`, `hide()`). Commons reads no Obsidian popover internals and adds none to `internals.ts`. Stage 4 must map HTML++'s hover-link popover onto this handle.
- Surface discovery: consumer locator first; its result must sit inside the popover, and a result outside is rejected without falling back. Generic fallback prefers a same-origin iframe, otherwise the first element whose computed `overflow-y` is `auto` or `scroll` and that can scroll. No CSS class names are read. Cross-origin or missing frame documents yield no surface.
- Pin: discovers the surface, binds key and focus listeners, makes a plain element temporarily focusable (`tabindex=-1`, removed on close), focuses it, then sets pinned and refreshes the hotkey policy. With no surface it returns false and leaves the session open and unpinned.
- Keys: handled only when the event target is inside the surface, on the surface's own window (owner window for Markdown, frame window for iframes). Handled keys call `preventDefault`, `stopPropagation`, and `stopImmediatePropagation` on the window capture path. Escape and Ctrl+G dismiss, restoring focus to the origin only when the pinned surface held focus. The caret is untouched.
- Design decision: a pinned session closes when focus leaves the surface (focusout to outside, or window blur), without restoring focus. This prevents a leaked pin and leaked suppression. Unpinned sessions ignore focus and pointer events entirely, so pointer hover cannot pin or dismiss.
- A removed popover is detected on the next scroll or dismiss key, which reaches the owner window with focus on `body`. The session then closes and restores focus if it was ours.
- Hotkey suppression, via `commons/keyboard` on the session's own policy: `editor:open-link-in-new-leaf` on Mod+Enter is hidden while the session is open; exact scroll and dismiss chords are hidden only while pinned. Other commands on those keys are untouched. If policy registration fails, `hotkeysSuppressed` is false and scrolling still works.
- Stage 2 fix: a session that closes itself (Escape) no longer blocks future peeks. `registry.active` is reaped when its session reports `closed` (`index.ts` `reapActive`). Covered by the controller integration test.
- Guardrail: `tests/guardrails.test.ts` fails if `src/keyboard-peek/` mentions HTML++ or Steady Links names, `keepLinksSteady`, `hpp:`-style prefixes, or imports from those plugins.
- Verified 2026-12-13: commons `npm run check` green (714 tests; 50 new in `tests/keyboard-peek-session.test.ts` plus one guardrail). `inventory.mjs impact` selected no consumer checks, because only `src/keyboard-peek/` changed. Stage 2 selected 12 only because `package.json` changed. Committed as `bf98f8e` and pushed to `commons-adoption` without tags; no dependency change.

### Not verified in Stage 3 — all resolved in Stage 4 (see Stage 4 entry above)

(Formerly:)


- Real iframe focus and key delivery. jsdom fires events on frame documents but does not prove host focus handling.
- Obsidian's stored `key` strings for arrows, PageUp/Down, Home/End, and comma/period. Only `Enter` was verified in Stage 1, so matching accepts several spellings (for example `ArrowDown` and `Down`). Confirm against the baked bindings.
- Whether Obsidian dispatches Mod+Enter before the Stage 2 document bubble listener pins. Open-time suppression is intended to stop the new-tab command.
- Whether the Obsidian popover stays open after keyboard pin when the pointer is not over it. The adapter sets no Obsidian flag, so the consumer's `hide()` and keep-open handling decide.
- Pop-out behavior, Emacs mode, and caret preservation in CodeMirror. jsdom proves only that no selection call was made.

### Stage 2 summary (complete 2026-12-13)

- Stage 2 (commons keyboard-peek engine and provider arbitration) is implemented and verified. Commons gained `commons/keyboard-peek` (`registerKeyboardPeekProvider`) in `src/keyboard-peek/index.ts`: app-anchored registry via `Symbol.for('notuntoward.commons.keyboardPeek.v1')`, shared across independently bundled commons copies (verified by a duplicate-module test). `package.json` exports `./keyboard-peek`.
- Public contract: `KeyboardPeekProvider` (`priority`, side-effect-free `findTarget`, optional `revalidate`, `open`), `KeyboardPeekTarget` (`{ key, data }`, a stable string key, not object identity), `KeyboardPeekContext` (`{ app, window }`), `KeyboardPeekSession` (`close()` idempotent, optional `pin()`), `KeyboardPeekRegistration.unregister()`. Default hold delay 400 ms, overridable per registration via `options.delayMs`.
- Controller owns the Mod hold state machine (pending, then open), per-window listeners via `commons/windows` (`forEachWindow` and `setTimeoutIn`) covering the main window, existing pop-outs, and `window-open` and `window-close` events. Arbitration is ascending priority with registration order breaking ties. Cancellation covers chord, repeat, mousedown, window blur, target or view change, and provider removal. At trigger time the pending candidate is re-arbitrated, and the target key (or `revalidate()`) must still match. `Mod+Enter` pins an open session, and releasing `Mod` closes an unpinned one. Provider removal cancels only that provider's pending and active work. Shared listeners tear down only when the last provider unregisters, and re-registering re-arms them.
- Verified 2026-12-13 at that time: commons `npm run check` green (664 tests, 39 in `tests/keyboard-peek.test.ts`); `inventory.mjs impact` reported all 12 consumer checks PASS; no commit, push, or tag at that stage.


## Stage 1 summary (complete 2026-12-12)

- Stage 1 (shared hotkey policy and HTML++ adoption) is implemented and verified. Commons gained `commons/keyboard` (`registerHotkeyPolicy`, `normalizeHotkey`, `isModEnterBinding`) backed by a new guarded adapter in `src/internals.ts` (`getInternalHotkeyManager`, `readBakedBindings`, `writeBakedBindings`, `rebakeHotkeys`, `getHotkeyBake`, `setHotkeyBake`).
- One wrapper per app, shared across independently bundled commons copies via `Symbol.for('notuntoward.commons.hotkeyPolicy.v1')` on the app object. Policies declare `suppress` and/or `priority` (lower sorts first, stable ties); both evaluate at bake time so user hotkey changes flow through. Last `unregister()` restores the previous bake only when ours is still on top; a wrapper installed by someone else is never clobbered.
- HTML++ `src/main.ts` now registers one policy: suppress `editor:open-link-in-new-leaf` (exact command, Mod+Enter only) while a keyboard peek is open, and float the two zoom commands first while an HTML++ leaf is focused. The old hand-rolled wrapper and `isModEnterHotkey` are gone. On an unrecognized hotkey manager the plugin shows the same notice as before and binds nothing.
- Guardrails now forbid `.bake`/`.baked`/`.bakedIds`/`.bakedHotkeys` outside `internals.ts`. `package.json` exports `./keyboard`. `tests/keyboard-policy.test.ts` covers exact command/binding filtering, string and array modifier shapes, stable zoom ordering, rebake after register/unregister, user hotkey edits, FIFO/LIFO removal, foreign wrappers installed before/after ours, multi-copy sharing, and policy exceptions.
- Verified on 2026-12-12: commons `npm run check` green (625 tests); HTML++ `npm run build` green, `main.js` fingerprint `notuntoward.commons.hotkeyPolicy.v1` verified; focused Obsidian Playwright `keyboard-preview-pin.spec.ts` passes (now also asserts an unrelated Mod+Enter binding on `editor:open-search` survives the peek); all 12 impact-required consumer checks PASS (via `inventory.mjs impact`).
- Installed-Obsidian evidence: baked hotkeys store `modifiers` as a comma-joined **string** (e.g. `"Ctrl"`), not an array; `Mod` is normalised to Ctrl/Meta at bake time; `setHotkeys` does not rebake synchronously — call `bake()` (or rely on Obsidian's own rebake) to see the change. `bake()` must be forced (`baked = false`) to rebuild.
- Not done: no commit/push/tag; commons remains `file:`-linked in consumers; HTML++ zoom priority still only affects dispatch order of baked bindings, not the dispatcher itself.

## Open Stage 9 release item and carried-forward decisions

- Stage 9 snapshot-preview console-noise decision is resolved and implemented (see `PLAN.md` and `CHECKLIST.md`).
- Stage 9 release decision remains open; tagging, flipping `file:` dependencies, or publishing requires separate authorization under the root release gate.
- Focus loss while a preview is pinned (Stage 3): decided option A, approved by the user on 2026-12-13. A is built: the preview closes, suppressed bindings return, and focus stays where the user put it. Option B is not built and is not planned unless the user reopens it.

## Historical stage boundary — before Stage 10 regressions were reported

Stage 9 was complete in code and disposable-profile verification. Stage 10's implementation followed the user's kickoff decisions; the current regression-review status is at the top of this handoff. Stage 11 remains the unified HTML-style PDF preview evaluation. See `NEXT-SESSION.md` for the current sequence.
