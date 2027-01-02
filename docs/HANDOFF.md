# Current handoff

Keep this file short. Append material current-state entries at the top and move
completed narrative to `docs/history/` when it stops guiding active work.
Detailed history through 2026-11-15 remains in:

- `history/HANDOFF-2026-11-15-and-earlier.md`
- `history/CHECKLIST-2026-11-15-and-earlier.md`
- `history/NEXT-SESSION-2026-11-15-and-earlier.md`

## 2027-01-02 - Match preview text to UI glyph height

- Use the source note's full UI text size and match its lowercase glyph height in HTML and PDF. The shared x-height measurement samples a large glyph before normalizing to avoid pixel rounding on initially small PDF text. Fit limits and zoom controls remain, and a target already at the reference size needs no zoom.
- The new saved-highlight test drives Ctrl+hover in disposable Obsidian and checks each preview against the UI within one CSS pixel. It failed with UI/HTML/PDF glyph heights of 8/7/6 px before matching the UI, with and without Steady Links. The rebuilt HTML++ (`aa69069e`) and Steady Links (`1a643463`) bundles passed all 35 required disposable preview cases; 37 focused commons tests passed. Main verification and the full commons/consumer gates are pending. HTML++ typecheck still reports the unrelated existing errors in `pdf-highlight-actions-parity.spec.ts`.

## 2027-01-02 - Stationary Ctrl at the right edge of a link

- In Main Live Preview the caret was after the closing `]]`, but the shared PDF peek provider still matched it at its 150 ms hold delay. The earlier hover regression put the caret inside a link and did not test the right edge with the pointer parked off-link.
- The Markdown/PDF peek provider excludes the right edge without changing the inclusive link parser used by editing commands. The HTML++ peek provider applies the same exclusive end to cached links. The shared keyboard handler checks the current editor's hovered link even before a `hover-link` event has been recorded.
- In disposable Obsidian the old bundles opened an unwanted PDF popover with the mouse off-link, with and without Steady Links. The rebuilt bundles pass both variants: no preview after the closing brackets off-link; over the other link, one properly outlined HTML/PDF preview with the intended content and no caret preview request. All 8 selected Obsidian tests pass on a two-worker run after one earlier PDF render timeout; 78 focused commons tests pass. Main and the full gates remain pending. HTML++ typecheck reported errors in the already-modified `pdf-highlight-actions-parity.spec.ts`, outside this change.
- The separate Steady Links Edit Link → Enter flow was tested on a synthetic, single-line note in Live Preview with Keep links steady on. Enter stayed in the source and inserted a newline after `]]`; the intermittent navigation was not reproduced, and its handler was not changed.

## HTML/PDF arrival flash parity

- Problem: HTML annotations reached from Markdown showed only a faint outline, not the yellow-fill outline that PDF shows.
- Fix: commons `flashPreviewFocus` (`commons/preview-focus`) is now the one arrival flash. It holds the yellow fill, then fades over `LINK_FLASH_DURATION` (2 s) and removes the focus. PDF `flashPdfTarget` uses it. HTML++ arrival uses it for highlights, quotes, ink and areas, with the same contour outline as previews (`snapshotTargetLines`/`paintSnapshotFocus`). Non-navigation HTML flashes are unchanged.
- Evidence: the new HTML++ `tests/obsidian-app/arrival-flash-parity.spec.ts` failed in all 8 cases before the fix (flash count 0) and passes after it. The cases compare fill, outline, peak/hold/end opacity and duration for each annotation type in both formats. Commons preview-focus tests, the HTML++ unit tests and all 232 default browser tests pass. Full commons and consumer gates have not been run.

## PDF hover versus caret follow-up

- The disposable parity fixture now compares rendered text size for an HTML highlight and a PDF drawing via caret hold and both Ctrl+mouse input orders, with and without Steady Links.
- The shared PDF preview controller no longer accepts an incomplete explicit stroke group. The controller regression produced an outline for the surviving stroke before the fix. The adapters dismiss the enhanced preview and report an unresolved annotation when the controller detects it. The disposable missing-ink fixture did not surface an enhanced preview or the notice, so it did not verify that adapter path.
- Commons typecheck and 100 focused tests passed. Both consumer bundles were rebuilt and fingerprinted; all 29 cases in the three disposable preview specs passed on those bundles. Full commons and consumer validation was not run.
- In the live app, the user also observed the caret link winning over a different hovered link in Live Preview. Fixed below in "Ctrl+hover previews the hovered link".

## 2026-12-31 - Ctrl+hover previews the hovered link, not the caret's

- Cause: a Mod keydown scheduled a caret-link peek regardless of the pointer. Only PDF reading-preview cancelled it, and only while it was still pending; an opened caret peek was never closed. Also, reading-preview attached once to whatever popover `hoverParent.hoverPopover` held at hover time, which could be the caret peek's keyboard-owned popover on the same editor hover parent. `enhance()` refused it, and the hovered link's own popover was never enhanced.
- Fix: `commons/keyboard-peek` listens to trusted `hover-link` events (ignoring its own `keyboard-peek` source). It cancels a pending caret peek and closes an unpinned open one unless the caret is inside the hovered link, and it skips a new caret peek while the pointer rests on a hovered link. `installReadingPdfPreview` keeps polling when `attach` is refused.
- Why the old tests passed: none hovered a *different* link while a caret peek was pending or open. The existing "under the caret" test hovers the caret's own link.
- New regressions: 5 `keyboard-peek.test.ts` cases and 1 `pdf-reading-preview.test.ts` case, each verified to fail before the fix. The disposable HTML++ test "Ctrl+hover previews the hovered drawing link, not the caret's link" covers ctrl-then-hover, ctrl-held-then-hover and hover-then-ctrl, with and without Steady Links. On HEAD commons it failed in both variants (the caret peek won); it passes on the fix. 137 of 146 disposable hover/preview/peek tests passed (1 skipped); the 8 failures included 2 "under the caret" failures, fixed and re-passing. The remaining 6 `pdf-stock-preview-matrix.spec.ts` failures (selection-preview size and inline crop) fail identically with the hover fix reverted, so they pre-date it and remain open.

## 2026-12-31 - Readable initial zoom for PDF drawings

- Follow-up: Steady Links takes ownership of PDF previews when enabled, and its old bundle still maximized drawings. The new disposable HTML/PDF parity test measured 23.5px vs. 208.5px glyph bounds with the old Steady Links build; the HTML++-only case passed. Rebuilt `C:\Users\scott\repos\obsidian-steady-links\main.js` from the same commons source (SHA-256 `d4171537eba0481361735a00dc4028d4ea3fd97e67be9d873514d398cab42626`). Both unchanged parity cases and two preview ownership checks now pass. Real-session review requires reloading Steady Links, not just HTML++.
- PDF drawing previews use the same readable-scale fitter as highlights, using text overlapping the drawing or the page's rendered text when the drawing is beside it. The controller allows the text layer to arrive before falling back to the existing fit for pages with no text. Outline geometry and spotlight behavior are unchanged.
- The controller regression zoomed to 9.25x before the fix for both small and already-readable text; it now uses 1.375x and 1x in the same fixtures. The no-text control retains its original fit. 34 focused commons tests and 31 disposable Obsidian preview/toolbar cases passed against the rebuilt HTML++ artifact; the drawing-specific scale assertions are controller tests, not a real-page acceptance check.

## 2026-12-31 - Solid ink selection contours

- HTML++ opts into solid selection in the existing commons box-union outline. Only enclosed gaps are filled; the rounded exterior, open notches and gaps between disconnected drawings remain. PDF previews and flashes keep their default hole-preserving outlines.
- On the old bundle (`79984496`), real mouse selection in the disposable app left all 49 sampled pixels white inside a synthetic ink loop in both HTML and PDF. The same checks pass on `42bc030c`: all 49 pixels are tinted and the outside corner remains clear. All 12 ink-selection cases, 27 preview cases, 5 focused headless browser cases and 34 commons tests passed; targeted typechecks and runtime-source lint passed. The disposable smoke test matched the checkout hash but failed its separate command-list assertion, which omits commands that predate this fix.
- Verified HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`. Real-session review and full commons and consumer validation remain pending.

## 2026-12-31 - HTML and PDF mouse-drag ink selection

- `InkEditor.selectRectangle` normalizes drag direction and reuses shared lasso coverage/page filtering. The shared pointer controller promotes a blank-space mouse press to selection only after movement, preserving ordinary clicks; HTML and PDF render and apply the same rectangle selection.
- The new pointer regression failed against the old controller because a blank-space mouse drag never reached `selectStart`; it now passes. The disposable mouse test uses a real diagonal marquee (an initially closed path was degenerate for a rectangle). The Obsidian parity matrix passes 12/12 across HTML/PDF, mouse drag/pen lasso, Delete/Backspace, mixed pen/marker strokes and persisted deletion. HTML++ build passes (523 unit tests), its broader browser suite passes 232/232, touch-tool tests pass 25/25, and commons ink tests pass 14/14.
- The broader suite also caught and now covers event-ownership regressions: mouse marquee must not steal Space-pan pointer capture or intercept active text-highlight drags.
- Full commons and consumer gates remain held for user verification. The physical-device experience remains unverified.

## 2026-12-31 - Native PDF outline current heading

- Added `setPdfOutlineCurrent(view, title, occurrence)` (`commons/pdf`, private access in `internals.ts`) so HTML++ can mark the current heading in Obsidian's own PDF outline while scrolling; covered in `tests/pdf-outline.test.ts`. Full commons and consumer gates remain held for user verification.

## 2026-12-30 - Shared annotation presets ready for device review

- HTML++ now uses a compact shared seven-slot preset toolbar for HTML and PDF, with responsive overflow, consistent selected-state handling and a held pen-barrel lasso. New HTML ink converts preset point widths to CSS pixels while existing saved pixel geometry remains unchanged. Highlight backgrounds receive display-only descender padding; the reported page's actual font and cause remain unverified.
- HTML++ production build passes 521 unit tests; its separate headless browser suite passes 232 tests, and 25 selected disposable Obsidian tests pass, including rendered HTML/PDF highlight and marker-width parity, persisted ink, preset controls and simulated pen-barrel input. The verified artifact is `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` (SHA-256 `bcce72afb0ad3740371b821181bce31c7b473a4a6aae3846506238d6d91faf6a`).
- Commons focused ink/PDF, guardrail and bundle tests passed 54 cases with typecheck and changed-source lint. The full commons and required-consumer gates remain held until user verification, per the task gate. The actual saved page, physical pen/touch hardware and focused pop-out still require user review; synthetic CDP input and fixture fonts do not prove them.

## 2026-12-30 - Customizable annotation presets in progress

- Commons ink now supports a purple pen and independently configured marker color, width and multiply blend while retaining the opaque pen state. PDF ink reopening uses the existing shared color matcher, preserving purple pen identity without changing its previous stricter tolerance; PDF appearances persist and restore marker blending through recoloring.
- The new marker, PDF purple-name and PDF blend regressions were verified failing before the corresponding fixes. Focused ink/PDF, guardrail and bundle tests pass 54 cases; commons typecheck and changed-source lint pass. The HTML++ toolbar redesign and its validation are still in progress; the full commons and required-consumer gates remain held for user verification.

## 2026-12-29 - Unified ink actions, notes and drawing links in HTML++

- HTML++ now shares the ordinary annotation action renderer for live/reopened HTML/PDF ink, with pen colors, copy formats, attached notes, conditional distinct Markdown backlinks, stroke refinement, deletion and clear selection. Its two touch rows keep inking and history out of More; desktop retains individual pens.
- Commons adds an explicit validated HTML drawing `strokes` list, preserving single-stroke links and registering the format. HTML++ resolves every listed member and uses the existing commons drawing grouper for both ink surfaces, avoiding another geometry policy.
- `editPdfAnnotationContents` now accepts Ink and changes only Contents, retaining owned/foreign appearance streams. Failing-first persisted-comment/AP and HTML drawing-member tests pass with the existing format and guardrail tests: 26 targeted cases; commons typecheck and changed-source lint pass.
- HTML++ uses native SingleFile note associations and standard PDF primary-stroke Contents. It owns the shared popup, per-surface storage adapters, tablet layout, and paired real-app acceptance tests. Full commons and other-consumer checks remain held for user verification; no dependency changes, release tag, commit or push.
- Final HTML++ validation: production build passed 501 unit tests, subsequent check passed the final test-harness changes, full headless browser suite passed 228/228, and all 46 affected disposable ink/Area/preview/link cases passed without skips. The 26 commons cases, typecheck and changed-source lint above are reused for unchanged library inputs.
- Verified HTML++ root `main.js`: build started `2026-12-30T01:55:23.255Z`, modified `2026-12-30T01:56:09.459Z`, SHA-256 `de7538e77db75b6b6b5bf8169f23d9c9d84a9a5910dc7380ae252e1be0787e68`. Both original checkouts remain on `commons-adoption`; physical tablet/pen and focused pop-out acceptance remain manual.

## 2026-12-29 - Shared annotation touch actions and Marker model

- HTML++'s approved touch workflow uses the same gesture controller, ink model, tool controls and highlight actions in HTML and PDF. Commons adds a broad translucent `marker` tool without changing the remembered opaque Pen, plus explicit per-editor finger-drawing state.
- `HIGHLIGHT_TAP_EVENT` routes completed taps through PDF's existing annotation target/action handler, matching click behavior and retaining listener cleanup. HTML++ supplies the same tap event to its HTML action handler; it owns gesture recognition and compatibility-click suppression rather than duplicating PDF/HTML policies.
- Failing-first Marker and PDF tap regressions, plus guardrails, passed 41 targeted tests; commons typecheck and changed-source lint passed. HTML++ passes 490 unit, 216 browser and 44 disposable app cases (27 preview/link plus 17 ink/gesture/durability/Area), including native CDP input in both formats, saved opacity and Region-to-pen transitions. Initial composite-build timeouts coincided with reported laptop power loss; unchanged check steps were reused and all units passed with the configured VM pool bounded to two workers/128 MB before bundling. Its handoff records the failed runner alternatives rather than claiming an uninterrupted composite pass.
- Verified HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256 `98924125ec9d03487625d33aa5254361797169ef0b98a3f93851fbfe164b49e2`; build start `2026-12-29T23:03:35.441Z`, modification `23:03:37.023Z`, Marker literal verified. No other consumer was rebuilt.
- `inventory.mjs impact` requires Perplexity Saver, Watchword, File Palette, Incremental Search, Steady Links and HTML++; full commons and other-consumer checks remain held until user verification, as required by the stage gate. Only HTML++ is being rebuilt. No dependency changes, tag, commit, push or real-vault changes; legacy saved PDF annotation-ID mismatches remain deferred at the user's request.

## 2026-12-29 - Accepted ink fixes and completed browser/consumer gates

- The user accepted the PDF gesture/erase follow-up and requested fixing the remaining browser failures, then committing and pushing all related changes. The pending shared ink model, PDF incremental ink operations and HTML ink link contract are included; local `file:` adoption remains intentional, with no release tag.
- HTML++ cleanup now ignores transient ink/selection UI instead of trying to map it into saved source. Its HTML ink overlay uses percentage dimensions rather than feeding scroll extents back into itself, restoring fit-width after zoom. Narrow HTML/PDF toolbars move all displaced ink actions into More through one shared menu builder. Browser tests retain their output/geometry assertions, use the accepted body stacking placement, and wait for actual layout, the exact persisted last-note collapse and deferred selected word rather than racing earlier state. No screenshot baselines, assertions or timeouts were weakened.
- Commons' full `npm run check` passes 93 files / 1140 tests, including the registered HTML ink link example. Removed a redundant narrowed-array assertion and two unread private ink fields exposed by the stricter Steady Links compiler. All 12 required consumer commands pass; all originals remain on `commons-adoption`, and the other 11 consumers remain clean.
- HTML++ final `npm run build` passes 45 files / 473 unit tests; its complete headless browser suite passes 212/212. Focused stress runs pass 40 cleanup/deletion, 8 selection and 8 toolbar repetitions. The three isolated ink/PDF specs pass 13/13 against the final bundle. Earlier concurrent-build unit timeouts passed at normal load; an optional direct lint invocation confirmed browser tests are outside the existing ESLint scope, not an additional passing lint gate.
- Verified HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, newer than build start `2026-12-29T19:54:44.864Z`, SHA-256 `412f37a693599b451fc28c135c563d0b47e1a6480fd88378a48fe038506f2fdd`; reload-guard fingerprint verified. Other rebuilt artifact paths are listed in the HTML++ handoff. No personal vault, links or settings changed. Disposable tests still use synthetic documents and do not replace physical-device acceptance.

## 2026-12-29 - HTML++ physical-touch follow-up and erase-time PDF reload

- User confirmed autosave/highlights but rejected the earlier gesture result and reported erase flashes. Passive real-touch observation and read-only allocation inspection exposed a missing test condition: a deeply scrolled, larger PDF; HTML++ held 491 MiB of ink bitmaps, 421 MiB offscreen. The live erase-only buffer provided no transition evidence. Observers were removed; no user content was inspected or written by the diagnostics.
- HTML++-only adapter fixes preserve the PDF point under a moving pinch center (PDF.js can discard same-frame pan using its cached scroll location), bound ink canvases/covers to visible pages, release offscreen bitmap memory, and reuse painted covers during delayed zoom. Failing-first 14-page regressions caught 343 pixels of anchor error, about 150 million offscreen pixels, and 11 background rasters in a short pinch; all now meet their bounds.
- Stronger erase pixel coverage caught white paint plus zoom resetting from 1.8 to 0.7399 on idle save. A disposable stack trace proved Obsidian's filesystem `onModify` was still invoking the public `FileView.onLoadFile` and closing/reopening PDF.js despite our skipped explicit refresh. HTML++ now skips only reloads whose disk bytes match the latest verified own ink publication; registers before rename to cover watcher races, rolls back failed-publication permissions, restores the hook on disposal, and still reloads different/older/external revisions. No global watcher suppression or vault settings changes.
- Final HTML++ build passed lint/community/type/README checks and 472 unit tests; three ink-focused isolated specs passed 13/13, including painted pixels through erase/autosave, stable document/scale and persisted deletion. Wider browser gate remains red: 201/212, the same 11 previously baseline-reproduced HTML toolbar/cleanup/selected-region failures. No assertions/baselines were weakened. Physical touchscreen confirmation is still required after reload; the earlier real-device mismatch must not be called resolved solely from disposable passes.
- Verified HTML++ `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`: SHA-256 `8f5319df75fdc0321b8af27c5848b670819d84dbe50c00fb34344b98cae15d6f`. Both checkouts remain uncommitted on `commons-adoption`. No commons runtime source or other consumer was changed/rebuilt in this follow-up, and the full commons/inventory gate remains held.

## 2026-12-29 - HTML++ PDF gestures, ink durability and disappearing highlights

- The new fixes are in HTML++, not commons runtime source: one shared native-touch owner and precise zoom accumulator for HTML/PDF, PDF.js delayed zoom drawing, and a shared 1.6-second idle ink autosave instead of PDF-only blur/detach buffering. Normal quit also awaits PDF ink flushes. Disk bytes are checked before shutdown and reopened in a fresh disposable process; killing before an idle/in-flight save completes still risks the latest stroke.
- Root cause of disappearing standard highlights: the eraser's `annotationMode: 0` clean cover removed every annotation appearance. HTML++ now uses the existing commons PDF reader/deleter to create an in-memory background with only Ink annotations removed, rendering other annotation appearances normally and invalidating it on document reload. The file on disk retains its ink. Painted-pixel pinch coverage additionally caught fixed-size covers and stale output-scale transforms; covers now follow the native wrapper and actual bitmap/viewport ratio while zoom rasterization is deferred.
- Failing regressions were verified for native touch interference, final pinch loss, absent automatic saves, hidden highlights and zoom-time white page patches. HTML++ final build passes 471 unit tests plus lint/community/type/README checks; ink-focused disposable app specs pass 10/10, preserving immediate eraser, selection, live-ink and opacity behavior. Full browser gate is not green: 200/212 passed; 11 failures reproduced with pre-task HTML adapters, and the remaining Backspace failure passed individually on both versions. Three browser fixtures now use the shared `MockApp` instead of missing required workspace lifecycle methods; no runtime guardrails or assertions were weakened.
- Verified HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256 `d36ae54756d5ce7d86a8e61264a3c16f387e1238e1456bfd20181b42d454cbc1`. Both original checkouts remain on `commons-adoption`, uncommitted; commons runtime changes from earlier work were preserved, not revalidated as a full suite. Real-device/user verification and the full commons/inventory gate remain held. Disposable tests use synthetic documents and hidden-desktop CDP input with background-throttling disabled; they do not prove physical touch behavior in Main.

## 2026-12-28 - Pen ink for PDF and HTML snapshots

- Added `commons/ink` (shared stroke model, pressure outline, canvas/SVG rendering, hit/lasso selection and `InkEditor` gesture history) and `applyPdfInkOps`/`readPdfInkRecords` in `commons/pdf/direct-edit`: standard `/Ink` annotations with `/InkList`, pressure-shaped appearance streams, `NM` matching the annotation reference, private pressure data invalidated by external edits, plus add/move/recolor/delete/restore in one incremental save. `inkStrokeFromPdfAnnotation` shares the InkList clipping path with the existing PDF ink grouping.
- HTML++ uses the same editor, pointer controller, outline and toolbar controls for PDF ink and inline SVG ink in snapshots. PDF ink saves through the serialized direct-edit queue with per-gesture undo; HTML ink saves as script-free inline SVG anchored to a block element (shared anchor ids, scale with anchor width) and adds the `#ink=<id>` annotation link subpath in `commons/links`.
- First live-session fixes: (1) PDF ink saves took ~0.4-1s because every save reopened the PDF view; ink saves now skip the viewer reload, record their saved hash so the still-loaded PDF remains editable (including area/highlight edits), keep new/modified strokes in the overlay using a rendered-state map, cache outlines, and use a 2s idle save; (2) HTML pens drew into a canvas inside the sandboxed snapshot iframe, whose bitmap was not painted, and flushed on an iframe timer that never fired; HTML ink now uses an SVG DOM overlay and outer-window timers, saves without reloading the snapshot frame, and renders 1px-box inline SVG so Chrome paints the overflow-visible paths. Real-Obsidian regression `tests/obsidian-app/ink-regression.spec.ts` covers both.
- Second live-session fixes: real pen input now disables native `touch-action` pan/selection on PDF pages and snapshot roots while an ink tool is armed; palm-sized touch contacts are ignored, fingers still pan/pinch, pointerup/cancel is watched on the outer document for snapshot iframes, lost pointer capture and missed pointerups finish and recover instead of sticking, and HTML lasso/select accepts blank body margins via the document element host. Real-Obsidian `ink-regression.spec.ts` uses CDP pen events, simulates palm contact and lasso, and checks continuing edits after view refresh.
- Third live-session fixes: the in-progress stroke was never included in overlay rendering (it was only added to `editor.strokes` on pointerup), so ink appeared only after lifting the pen; both PDF and HTML overlays now draw the active stroke live on every sample. PDF.js `section.inkAnnotation` elements are now hidden via a host class while the session draws every stroke (including active/selected) in the overlay, and snapshot source SVGs are hidden while the HTML overlay draws all strokes, preventing doubled ink and duplicate-looking paints after reloads. Real-Obsidian regressions now assert live pixels/paths mid-stroke, PDF.js ink sections hidden after refresh, palm rejection, lasso, saves and reopening.
- Fourth live-session fixes: PDF.js paints committed annotation appearances (including `/Ink` highlighter strokes) into the page canvas, so overlay-all duplicated stored ink and ignored `/CA` opacity (translucent highlighter became opaque). Stored ink is now left to PDF.js; the overlay draws only the active stroke, unsaved strokes, and locally modified strokes (with `opacity` carried on `InkStroke`), refreshing the PDF view after non-add edits so baked ink updates. PDF.js document reloads are detected and resync the rendered baseline to avoid duplicate overlays. Added `tests/fixtures/ink-opacity.pdf` and an app regression asserting zero overlay pixels, visible native ink sections, and a pale translucent highlighter pixel.
- Fifth live-session fixes: (1) PDF overlay canvas was positioned with CSS `left/top: clientLeft/clientTop` inside the page padding box, double-counting the page border and shifting ink by ~3–4px; positioning is now `left:0;top:0` in CSS and the app test asserts the live overlay bounding box matches the pen endpoints. (2) Pen additions no longer auto-save after 2s; they stay in the in-memory overlay until leaving the ink tool, copy-link, visibility loss, blur or detach, so `pdf-lib` work and Obsidian's PDF reload no longer freeze writing; the app test waits 2.6s and asserts no disk write before commit. Non-add edits on PDF rendered strokes still save/refresh immediately. (3) Touch pan used the wrong sign (`scrollBy(dx,dy)` instead of `-dx,-dy`), and pinch zoom multiplied from stale PDF.js scale causing large jumps/re-render freezes; pan direction is fixed and pinch accumulates from a gesture base with throttling/clamping. Tests cover PDF/HTML vertical and horizontal pan and pinch zoom without freezing.
- Sixth live-session fix: switching to the pointer tool no longer flushes ink, so tapping a just-drawn stroke selects it immediately in the overlay and shows its selection actions without waiting for a PDF save/reload flash. Buffered ink commits on copy-link, window blur/visibility loss, or view detach/close. The app regression asserts pointer switching keeps the file unwritten, tapping a new stroke selects it immediately, copy-link saves then copies an annotation link, and blur commits a fifth stroke.
- Validation: commons targeted tests (ink, PDF ink, links, direct-edit, annotations) and changed-file typecheck/ESLint pass. HTML++ full build passed (45 files / 466 tests, lint, community-review lint, typecheck, README tests, bundle); real-Obsidian `ink-regression` 4/4 passed with CDP pen/touch input, live alignment assertions, immediate selection/copy-link, deferred-save/no-write checks, two-axis pan and pinch zoom. `main.js` verified at `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` (SHA-256 `b204ec2efbc296f6a291b8ae275dd17398e3947a69f3b7f5781855360b5de28a`) with ink fingerprints. Full commons check, consumer gates, Surface pen, external PDF viewer and Zotero/SingleFile checks remain for user verification.

## 2026-12-28 - Link, mark, preview and edit every PDF annotation type

- Added `strokes=` drawing destinations (`buildPdfAnnotationSubpath`, `pdfSubpathAnnotationIds`) and shared ink geometry in `commons/pdf/ink-groups.ts` + `commons/pdf/annotations.ts`: explicit Zotero ink strokes group geometrically by same pen and `Rect` gaps, stale `InkList` points are clipped to `Rect`, long strokes are chunked/covered, horizontal edges snap into printed-line gaps, and rectilinear outlines preserve enclosed holes. Verified on page 10 of the supplied Runge PDF: geometric groups are 28 strokes (equation), 23 (right note), 13 (PCR-Free sketch), and singles `2075R`/`2068R`.
- `findPdfPreviewTarget`, preview spotlight, `flashPdfTarget`, backlinks paint/matching and `createPreviewFocus` now resolve explicit stroke groups from rendered PDF.js sections, reuse the existing outline/flash style through a page-local outline path, draw one linked mark per drawing at its top-right border, keep text boxes padded in previews with marks on their `Rect`, and hit-test ink only near visible strokes (including thick highlighter bands). Direct-edit now supports multi-annotation group deletion with `/IRT`/`/GroupNesting` cleanup and `editPdfFreeText` (Helvetica appearance regeneration, wrapping, downward growth, `/DA`/`/DS` sync, unencodable-character refusal). HTML++ gained drawing/text-box/generic action toolbars with stroke picking, Shift+click, inline text editing, grouped sidebar rows, and common direct-edit guards; Steady Links picked up the shared preview code through its bundle.
- Follow-up from Main visual check: root cause was Obsidian's `body { contain: strict }`, which makes the body its own stacking context; appending the selection region to `<html>` put its positive z-index above every body-owned popover (including `.popover` at `--layer-popover: 30`). Lowering z-index alone was insufficient until the region was appended to `doc.body` so it shares the popover stacking context below z-index 30. Added Playwright pixel/stacking regression `tests/playwright/selection-region-layering.spec.ts` (confirmed failing before the fix: `regionParent "HTML"` vs `popoverParent "BODY"`; passes after, center pixel stays white), and replaced the drawing action's stroke count with the plain `Select strokes` control (tooltip explains adding/removing strokes).
- Replaced the circled `circle-ellipsis` toolbar overflow icon with Obsidian's horizontal three-dot `more-horizontal` icon (with graceful fallbacks) and removed the extra button outline; added unit coverage in `tests/annotation-toolbar-icon.test.ts`.
- Validation: full inventory gate `node scripts/inventory.mjs check all` passed all 14 projects on 2026-12-28 after fixing the lint/guardrail issues it surfaced. Commons passed lint, community review, typecheck and 91 files / 1123 tests; HTML++ passed lint, community review, typecheck, README tests, 43 files / 454 tests and bundle; the new Playwright selection-region layering test and toolbar overflow icon unit test pass. Real page-10 copy smoke confirmed grouping and FreeText edit/reopen. Final bundles: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` (SHA-256 `557b799a1d67ccb8b212ccba22736aae3badc35f6ddebe1a1cc4d30ffa8b3f9e`) and `C:\Users\scott\repos\obsidian-steady-links\main.js` (SHA-256 `99f72fa974a232e7e658edb8552e51d8b8fba46bb2f27672b76a493e60a75d62`).

## 2026-12-25 - Rebuild the active Steady Links reading preview so live-preview Mod+Enter pins

- Root cause of the Main failure: Steady Links owns the reading PDF preview (priority 0 over HTML++'s 10) but its `main.js` predated the unified hover-session work. Old reading-preview code installed only a document-capture Enter handler on hover; in Live Preview (editor focused), Obsidian's window-capture Mod+Enter binding (`editor:open-link-in-new-leaf`) handled Ctrl+Enter first and stopped propagation, so the preview never pinned and plain Enter stayed ignored while unpinned. Existing tests missed it because the hidden-desktop harness does not fire Obsidian's own hotkey handler and several tests pressed `Control+Enter` while Control was already held (re-pressing Control), and reading-view hover tests do not face the editor hotkey.
- Rebuilt Steady Links from the updated commons via `npm run bundle` (ignored artifact at `C:\Users\scott\repos\obsidian-steady-links\main.js`, SHA-256 `883512905776cfcd738f453a3f0c525d71a6dca5f1a3afe2ef52c0e83feba1c7`; contains `keeping the preview alive failed`, `triggerDocument`, and `extra window cleanup failed`). The active reading preview now creates the hover session immediately on hover, registering the Mod+Enter hotkey suppression and pinning with the shared inline header hint, zoom/Emacs movement keys, and Escape dismissal even while Mod is held. HTML++'s existing `main.js` (`1bb7a11fde90ea0b92e9e6fcda771c75c6f638d59146b20ea7f5664766c3d9ad`) is unchanged and reused.
- Added a disposable app regression in `tests/obsidian-app/pdf-unified-preview.spec.ts` ("live-preview Ctrl+hover suppresses Obsidian's Mod+Enter hotkey and pins the shared preview"): source-mode Ctrl+hover with a window-capture emulator of Obsidian's Mod+Enter hotkey gate asserts the binding is removed during hover, Enter pins, the inline header hint shows, `=` zooms, `Ctrl+N` scrolls, Escape closes, and no PDF tab opens. Confirmed it failed on the stale Steady Links bundle at the suppressed-hotkey assertion, then passed after rebuilding. Added a commons unit regression in `tests/pdf-reading-preview.test.ts` covering immediate hover-session hotkey suppression and Mod+Enter pinning/restoration. Updated the rectangle-peek app test's hover source expectation to the intended `keyboard-peek` label now that Steady Links bundles current commons.
- Validation: commons `tests/pdf-reading-preview.test.ts` 4/4 passed. HTML++ disposable app specs `pdf-unified-preview`, `unified-preview`, and `backlink-hover-parity` passed 23/23 on the rebuilt Steady Links bundle (the rectangle-peek test's stale `source: "preview"` expectation was updated to the intended `keyboard-peek` label first). Full commons/consumer gates remain held for user verification. Steady Links was reloaded in Main; no new errors were captured.

## 2026-12-25 - Resting Ctrl+hover activates HTML/PDF backlink previews

- Fixed the PDF→Markdown and HTML→Markdown Ctrl+hover regression where pointing at a linked highlight and then pressing Ctrl without moving the pointer did nothing. Both viewers only listened for `pointermove` with the modifier already held. Added shared `installModifierHoverActivation` in `commons/links/interaction.ts`: it remembers the last accepted pointer position and synthesises a fresh pointermove with the remembered target/coordinates and Ctrl/Meta state when the modifier key is pressed while resting over the region (also listening on the top-level document so an iframe keeps working when focus is in the main window).
- Wired the shared helper into `installPdfBacklinkHighlights` (PDF backlinks) and HTML snapshot highlight hover, with parity coverage in `backlink-hover-parity.spec.ts` that rests the pointer on the highlight and presses Ctrl with no mouse movement before checking dismissal/reopen/pin/zoom behavior. Confirmed the strengthened test failed on PDF before the fix.
- Also hardened Markdown reference hover state: `openMarkdownReferencePreview` closes on a null hover-popover setter, reports popover appearance for state cleanup, treats detached popovers as stale, and clears a pending hover whose popover never appears (lost/declined hover) instead of blocking later hovers on the same highlight.
- Validation: HTML++ full build passed (40 files / 443 tests, lint, community-review lint, typecheck, README tests, bundle); commons `linked-highlight-interactions`/`preview-focus`/`keyboard-peek-session` 108 tests, typecheck and changed-source ESLint pass; app tests `backlink-hover-parity` 1/1 and `unified-preview` 3/3 passed. Final `main.js` SHA-256 `1bb7a11fde90ea0b92e9e6fcda771c75c6f638d59146b20ea7f5664766c3d9ad`. Full commons/consumer gates remain held for user verification; reload HTML++ to test in Main.

## 2026-12-25 - Markdown reference previews support pin-preview zoom

- Fixed the missing zoom controls in HTML/PDF→Markdown previews (`openMarkdownReferencePreview`): the pinned Markdown reference preview now supplies `PreviewControls` for `+`/`-`/`0` (and Mod variants), applying reflowing CSS zoom to the rendered Markdown view (no fixed width, so text wraps inside the popover instead of clipping horizontally) and repainting a single reference outline after zoom (previous `.commons-target-outline-layer` removed before repaint). Both Ctrl+hover and reverse Ctrl-hold peeks get the zoom keys and the percentage pill; scroll-wheel zoom uses the same controller.
- Extended `backlink-hover-parity.spec.ts` and `unified-preview.spec.ts` to assert the pill, applied zoom style, no horizontal overflow of the preview scroller, exactly one outline layer, and reset (`0`) in the pinned reference preview for PDF and HTML highlights.
- Follow-up outline regression found in the real view: after CSS zoom the reference outline was double-scaled/misplaced and a second overlay could remain. Fixed once in shared `commons/preview-focus`: `createPreviewFocus` now cancels ancestor CSS zoom automatically via computed/inline `zoom` when no explicit `coordinateScale` is supplied, and removes stale `.commons-target-outline-layer` siblings before creating its overlay. HTML++ no longer carries a local stale-layer workaround. Added commons unit tests for single-layer repaint and ancestor-zoom cancellation; added shared app parity helper `tests/obsidian-app/reference-preview.ts` requiring three zoom steps, marker visibility, outline alignment with the marker rect, reflow without horizontal overflow, and one outline layer across PDF and HTML Ctrl+hover plus reverse Ctrl-hold peeks (tests failed with `aligned: false` before the shared fix).
- Validation: HTML++ full build passed (40 files / 443 tests including lint/community-review/typecheck/README/bundle); commons `preview-focus`/`search-outline`/`keyboard-peek-session` 101 tests, typecheck and changed-source ESLint pass; app tests `backlink-hover-parity` 1/1 and `unified-preview` 3/3 passed. Final `main.js` SHA-256 `800b6cc94697aaea83103bb2f124c597f52f687b5141a0e93dad7781d36da3bc`. Full commons/consumer gates remain held for user verification; reload HTML++ to test in Main.

## 2026-12-25 - Unified Ctrl+hover and cursor-hold preview interface

- Unified the four preview directions (HTML↔Markdown, PDF↔Markdown) on one `PreviewSession` interface. `PreviewSessionOptions` now accepts `trigger: 'hover' | 'peek'`, `keepAlive` and `triggerDocument`; hover sessions support Mod+Enter pinning (keeping the native popover focused), Escape/Ctrl+G dismissal even with Mod held, shared inline pin hints inside `.commons-preview-path` headers (default fallback in `session.ts`), focus restoration and the same keyboard scroll/open lifecycle as Ctrl-hold peeks.
- Generalized `openNativeHoverPreview` for any `HoverParent`/`getPopover`/source path, shared trusted event reuse, `owner`, `trigger`, distinct `keyboard-peek` source label and iframe frame helpers; HTML++ markdown-reference previews and HTML annotation hover previews now use it. PDF reading preview (`src/pdf/reading-preview.ts`) creates the session immediately for trusted hover, skips keyboard-peek synthetic events, and suppresses hide during popover ownership transfer. Added `registerKeyboardPeekWindow` for non-workspace windows (snapshot iframes), with pending timers scheduled on the top-level window because sandboxed `about:srcdoc` iframe timers do not fire.
- Added reverse providers in HTML++: `markdownReferenceForElement` resolves focused linked saved highlights and sidebar backlink rows; PDF backlink highlights are focusable (`tabIndex`/role/label, pointerdown/up focus, `pdfBacklinkOccurrenceForElement`) and map to the same Markdown-reference peek. Shared path headers/hints and controls remain in the preview session rather than per-interceptor chrome.
- Validation: commons targeted tests 168/168 passed (session, keyboard-peek engine, native hover, PDF backlinks, PDF reading preview), commons typecheck and changed-file ESLint pass. HTML++ full build passed (40 test files / 443 tests, lint, community-review lint, typecheck, README tests, bundle); disposable app checks passed: unified-preview 3/3, backlink-hover-parity 1/1, hover-preview subset 3/3, PDF unified subset 5+2, keyboard-preview-pin subset 3/3, keyboard-peek-matrix 12/12. The existing hover-preview test "ordinary HTML links reuse the existing snapshot tab" also fails on a clean HEAD build in this environment (confirmed by temporarily stashing source), so it is not caused by this change. Final `main.js` SHA-256 `4fa7123554dd739d2077c5df10f436ca34421dc36729c3da86f6886273b9886e`; `html-backlink:`/`pdf-backlink:`/`commons-preview-path` fingerprints verified. Full commons/consumer gates remain held for user verification; reload HTML++ to exercise the unified interface in Main.

## 2026-12-24 - PDF text blocks split into paragraphs instead of whole columns

- Refined `findPdfTextBlocks` after the first column-aware pass selected whole columns on page 2 of the Yan PDF: justified word gaps inside a column now join only when nearby column text covers the span, and paragraph boundaries follow first-line indents, justified short lines and a 0.6em vertical gap. Page 2 now yields separate paragraph blocks (e.g. the two-line opening paragraph, the Exercise paragraph and the long Although paragraph), while page 1's abstract splits at its headings.
- Added four regressions in `tests/pdf-text-blocks.test.ts` (justified word gaps vs gutter, first-line indent, short justified line, slightly wider paragraph gap), all confirmed failing before the change. Targeted suite passes 19/19; commons typecheck passes. HTML++ was rebuilt and verified in `main.js` (SHA-256 `230dadbdaa68af9f8a2e51868c47a68a887432c0b1a8b9f2427a6a7ce548a992`; bundled new paragraph-gap/count markers `f>3*g` and `>=.75` present). Full commons check, consumer gates and Main verification remain held for user verification per commons rules.

## 2026-12-24 - PDF text blocks follow columns instead of bridging across them

- Fixed `findPdfTextBlocks` turning two-column text into wide cross-page blocks on the supplied Yan knee-osteoarthritis PDF (`Yan25kneeArthritisExerciseMod.pdf`): runs are now clustered by shared vertical extent and horizontal proximity rather than the loose bridge heuristic that could use margin headings to join unrelated columns. Superscript citation runs stay inline with their line instead of becoming stray blocks, and rotated margin watermark text is ignored.
- Added regressions in `tests/pdf-text-blocks.test.ts` (column separation with margin headings and rotated text; inline author superscripts), both confirmed failing before the change. Targeted suite passes 15/15; commons typecheck passes. HTML++ was rebuilt through the `file:` junction and its `main.js` verified with the `leftEdge`/`rightEdge`/`minSize` fingerprint (SHA-256 `39f4e2387e7a566fd52a3d893c7dce5f75920a29b6646a463fbbb912a91ff8bf`). Full commons check, consumer gates and Main verification remain held for user verification per commons rules.

## 2026-12-24 - HTML outline includes the page title outside the content scope

- Fixed `extractHtmlOutline` dropping a page title that sits in a header before `<main>`/`<article>` (DiCorato): when the chosen content scope excludes it, a visible level-1 heading preceding that scope is now included, so the TOC and scrollspy start at the title. Added regression `includes a page title in the header that precedes the main content` in `tests/outline.test.ts`, which failed before the change.
- Validation: `tests/outline.test.ts` and the commons typecheck pass. HTML++ consumes this through its `file:` junction and was rebuilt and verified in its `main.js`. Consumer gates and the full commons sweep are intentionally held for the user's verification per the commons rules; Main verification of the DiCorato TOC remains.

## 2026-12-24 - HTML outline includes the page title outside the content scope

- Fixed `extractHtmlOutline` dropping a page title that sits in a header before `<main>`/`<article>` (DiCorato): when the chosen content scope excludes it, a visible level-1 heading preceding that scope is now included, so the TOC and scrollspy start at the title. Added regression `includes a page title in the header that precedes the main content` in `tests/outline.test.ts`, which failed before the change.
- Validation: `tests/outline.test.ts` and the commons typecheck pass. HTML++ consumes this through its `file:` junction and was rebuilt and verified in its `main.js`. Consumer gates and the full commons sweep are intentionally held for the user's verification per the commons rules; Main verification of the DiCorato TOC remains.

## 2026-12-24 - PDF thumbnail painted tint regression and toolbar right-group implementation

- Fixed invisible PDF selected-thumbnail selection tint and added the missing painted-result regression: the previous tests only asserted computed background/border values on `.thumbnail.selected` and missed that the background blended into the surrounding sidebar. Selection tint is now `color-mix(in srgb, var(--text-normal) 18%, transparent)` (neutral gray in light/dark themes, no border line) and the parity test screenshots the selected thumbnail, decodes PNG pixels, and requires the painted ring to be neutral gray and at least 25 luminance darker than the white page area; this failed before the stronger tint. Marker color assertions still require accent-tinted current indicators (outline rows and HTML thumbnail viewport) to match and have no line.
- Implemented the toolbar suggestions approved by the user (and removed the former expected-failure marker): both toolbars now share the same right-side token order `link-format, linked-marks, zoom-out, fit-width, zoom-in, more`; HTML More no longer contains Thumbnails/Table of contents; PDF gets shared Fit width plus a 3-dot overflow with PDF-only `Fit page`/`Actual size` and its native Display options leaf removed (restored on destroy); PDF has no Edit infobar/Annotations entries in overflow; PDF Copy/output control remains removed; allowed differences are still only PDF page input/count vs HTML cleanup scissors. Toolbar parity spec now passes as a normal test and the browser More-menu expectation was updated.
- Validation: HTML++ full build passed (39 files / 437 tests, lint/community-review/typecheck/README/bundle); outline parity spec 3/3, toolbar parity + copy-mode + native reveal app tests passed; full browser suite 211/211 passed; commons targeted checks passed (40 tests). Final `main.js` SHA-256 `366dc0f3c0d5d5468473516faaaf1fa68f8b6ead03ab6471ffbf763c58ba92f5`; `hpp-pdf-overflow` fingerprint verified (CSS marker vars live in `styles.css`). Changes remain uncommitted on `commons-adoption`; manual app reload/check remains.

## 2026-12-24 - Marker color spec, PDF outline follow, PDF copy control removed, toolbar parity pending

- Unified current/selection marker styling: shared current indicator background is now a single CSS variable (`--hpp-current-indicator-bg`: theme accent 15% tint, no border/outline/shadow) applied to both HTML/PDF outline active rows and the HTML thumbnail viewport; PDF native thumbnail selected pages use `--hpp-selection-indicator-bg` (theme gray hover tint) with transparent border color, no outline/shadow. Regression assertions in the disposable parity spec require matching computed accent backgrounds for PDF/HTML outline and HTML thumbnail markers, transparency/no line for all, and a distinct non-accent gray selection on PDF thumbnails.
- Fixed PDF outline current-heading tracking and scroll-follow: added position-aware `selectPdfOutlineNodeAtPosition` using page geometry and outline destination top offsets, async page-height cache, DOM PDF scroller position with 16px reference line, shared `createOutlineActiveTracker` for active changes/auto-reveal, and a scroll listener filtered to ignore outline-panel scrolling. Verified with a synthetic same-page-heading fixture and the real Yan PDF (S10.3 → S10.4 → S11.1 → back to S10.4); outline reveals the new active row when main view scrolls and does not auto-scroll when only the outline panel scrolls. HTML view also uses the shared tracker to reveal active rows on main scroll.
- Removed the PDF toolbar Copy/output-mode control and its toolbar-only plumbing; settings still control PDF link output mode. Updated unit/app tests and added `toolbar-parity.spec.ts`: one passing test verifies copy removal and the only allowed format differences (PDF page input/count vs HTML cleanup); one expected-fail test (`test.fail()`) encodes the pending toolbar right-group/3-dot-overflow parity requirements and currently fails as requested. No toolbar layout/zoom/overflow code was changed.
- Validation: HTML++ full build passed (39 files / 437 tests, lint/community-review/typecheck/README/bundle); outline parity 3/3 passed; toolbar parity and PDF++ coexistence passed (toolbar parity expected failure recorded); copy-mode and native reveal app tests passed; full browser suite 210 passed with one timing-sensitive highlight test failing only in the full run and passing alone on rerun. Commons targeted checks passed (40 tests). Final `main.js` SHA-256 `691cd68dd2efff1645e785d97e5371cceb9bf530fc241666438699b10bdbd521`; `hpp-current-indicator-bg` fingerprint verified. Changes remain uncommitted on `commons-adoption`; full commons/consumer sweep and manual app check remain.

## 2026-12-23 - Readable TOC panes and PDF-like HTML thumbnail scrolling

- Fixed narrow/deeply-indented TOC readability in shared HTML and repaired-PDF panels: the shared outline pane now defaults to 280px wide capped at 60% of its container (native PDF outline remains unchanged), while thumbnails keep the 140px sidebar width. Shared CSS variables `--hpp-sidebar-width` and `--hpp-thumbnail-width` now define the HTML/PDF sidebar and thumbnail widths; HTML thumbnail JS still uses the matching 114px constant.
- Fixed HTML thumbnail independent scrolling: added an explicit non-passive wheel handler on the thumbnail scroll container that scrolls only the thumbnail strip (with delta-mode normalization, manual-scroll timestamp update and `overscroll-behavior: contain`), and fixed programmatic auto-scroll event classification with a pending-target check so auto-follow is not confused with manual scrollbar/wheel interaction.
- Tests were updated first and confirmed failing: existing parity spec now requires TOC panel width >=240px and every label width >=120px for both PDF and HTML; a new parity test opens a many-page PDF thumbnail sidebar and a tall HTML snapshot, verifies thumbnail wheel scrolling changes only the thumbnail scroll position while the main view stays put, clicking a scrolled thumbnail navigates the main view, the viewport indicator stays visible/updated, and manual scrolling away from the indicator does not move the main view. Both pass after the fixes (native PDF reveal spec also passes).
- Validation: HTML++ full build passed (39 files / 437 tests, lint, community-review lint, typecheck, README tests, bundle); commons targeted checks passed (40 tests). Final `main.js` SHA-256 `9d41bdecf81c3bc6be9f895b6848fac06164d34ecbaf0553f3ce3379bc28b284`; `commons-outline-width` fingerprint verified. Changes remain uncommitted on `commons-adoption`; manual app reload/check remains for the user.

## 2026-12-23 - Hidden HTML headings excluded; shared HTML/PDF sidebar controller

- Fixed hidden headings appearing in the HTML TOC (`Related Content` on DiCorato): `extractHtmlOutline` now checks computed/ancestor visibility (display, visibility, opacity, content-visibility), `checkVisibility` when available, and rendered client rects so clipped 1px screen-reader-only headings are omitted while off-screen headings above/below the viewport remain included. Verified the real DiCorato snapshot now yields only its three visible headings and omits `Related Content`.
- DRY refactor across HTML and PDF views: added `commons/outline` selection helpers (`selectOutlineNode`, `firstOutlineNode`) used by both current-heading resolvers, and added `createOutlineSidebarController` which owns mutually exclusive Thumbnails/TOC state, last-view toggle behavior, menu options/menu creation/opening. HTML view and PDF installer now both use the controller via adapters, removing duplicated toggle/menu/active-view code; `buildHtmlOutline`/`currentHtmlOutlineNode`/`currentPdfOutlineNode` share the same selection primitives.
- Regressions added: commons unit tests for visibility filters (display/visibility/opacity/clipped rects) and sidebar-controller state/menu/selection behavior (40 targeted tests total); disposable app parity fixture now contains a clipped hidden heading that must not appear. Full HTML++ build passed (39 files / 437 tests), app parity spec passed, and DiCorato TOC probe passed. Final `main.js` SHA-256 `cd3e3c8df2bee19ec234b4320c60e1834789069e48209ae9756a1e49bcbd56ad`. Changes remain uncommitted on `commons-adoption`; manual app check remains for the user.

## 2026-12-23 - HTML thumbnail scrollbar and TOC heading separation

- Fixed the HTML thumbnail scrollbar jitter: pointer/drag handlers moved from the scroll container onto the thumbnail stage so native scrollbar interaction is no longer captured/hijacked by click-to-navigate; manual thumbnail scrolling now pauses indicator auto-follow for 500ms via a scroll listener while programmatic scroll updates are flagged separately.
- Matched native PDF outline row spacing in the shared TOC panel: rows now use 4px vertical padding, 2px bottom margin, 14px per-depth indentation, zero extra label padding, and aligned chevron/page badges, giving clearer separation between headings in both HTML and repaired/PDF panels.
- Regressions added to the disposable parity spec: clicking the thumbnail scroll area edge must not move the main snapshot scroll position; shared outline rows must have the native 4px/2px spacing in both PDF and HTML panels. Verified main content wheel scrolling stays monotonic with thumbnails open (probe values 400..2899 stable).
- Validation: HTML++ full build passed (39 files / 437 tests) and passed app parity spec; commons targeted checks passed (35 tests). Final `main.js` SHA-256 `583e8a917435d4d4ff7d69afd47ba8a6c4657d3cfaeb28143338c73b7f00f0a5`. Changes remain uncommitted on `commons-adoption`; manual app check remains for the user.

## 2026-12-23 - Remove themed button bubbles from shared TOC rows

- Fixed the white rounded "bubbles" around shared TOC labels (HTML and repaired PDF panels): Obsidian's themed `button:not(.clickable-icon)` background/border/shadow styles were winning over the single-class label rules. Shared panel CSS now uses panel-qualified button selectors with explicit resets for background/image, border, radius, shadow, margin and appearance, plus matching hover/active resets; toggle and spacer buttons receive the same reset.
- Added optional page badges to the shared outline model and PDF outline builder so repaired/inferred PDF TOCs display muted right-aligned page numbers like the native PDF outline; HTML outlines omit badges.
- Added a computed-style regression to the disposable parity spec requiring panel labels to have transparent background, no border, no box shadow and zero border radius (observed failing before the CSS fix). Full HTML++ build passed (39 files / 437 tests), app parity spec passed, commons targeted checks (typecheck, changed-source lint, 35 tests) passed. Final `main.js` SHA-256 `bf3193bd5de44f138c3bf0251ec5b1ba87275412e5e7d813156ea2e38d0a3623`. Changes remain uncommitted on `commons-adoption`; manual reload/check remains for the user.

## 2026-12-23 - HTML thumbnail clone viewport-unit fix

- Fixed the HTML thumbnail showing images but no text on `vh`-layout pages (DiCorato snapshot): the clone iframe is sized to the full document for a complete stripe, so CSS `vh`/`dvh`/`svh`/`lvh`/`vmin`/`vmax` units were resolving against the full document height instead of the real frame viewport and inflating responsive hero/header blocks. The sanitized clone now rewrites viewport units in cloned style elements and inline styles to the source frame's viewport dimensions, and clone rebuilds include viewport size in the cache key.
- Verified with the supplied DiCorato snapshot in a disposable copy: source document height 3539px vs clone 3586px (previously ~6443px article height), cloned text present throughout, image natural size loaded. Parity fixture now includes a `50vh` hero and asserts clone hero height matches source and clone/source document scroll heights match closely, in addition to text/image loading assertions.
- Validation: HTML++ full build passed (39 files / 437 tests), app parity spec passed, commons targeted checks passed (35 tests). Final `main.js` SHA-256 `3d66c8f88e4194d51f8b695677b01de313e0f6d74dc9a99aef669bc41620c36a`. Changes remain uncommitted on `commons-adoption`; manual app reload/check remains for the user.

## 2026-12-23 - Outline row/header sizing and HTML thumbnail clone fix

- Fixed overlapping/clipped outline rows in both HTML and PDF panels: shared panel CSS now overrides Obsidian's fixed-height button sizing (`height: auto`, `min-height: 0`, `display:block`, visible overflow, auto row height), resets the non-toggle spacer button, narrows indentation slightly, and stacks the panel title/source vertically so `Table of contents` and the source label fit the 140px sidebar. Repaired PDF source label shortened to `From PDF text`.
- Fixed the HTML thumbnail strip for image-heavy SingleFile snapshots: the scaled clone now uses a Blob URL (`allow-same-origin`, scripts still sandbox-blocked) instead of a huge `srcdoc`, is rebuilt only when the source document or its layout dimensions change (breaking the resize/refresh loop that revoked the iframe URL before it could load), and revokes old Blob URLs on rebuild/destroy. Verified with the supplied DiCorato snapshot in a disposable copy: clone styles/images loaded (image naturalWidth 1367), viewport indicator and click navigation work.
- Regression coverage added to the disposable parity spec: every outline label must fit inside its row in both PDF and HTML panels, and the HTML thumbnail clone must load its text and embedded image. Full HTML++ build passed (39 files / 437 tests), full browser suite 211/211, app parity spec passed, commons targeted checks (typecheck, changed-source lint, 35 tests) passed. Final `main.js` SHA-256 `c9af7613a596c35ef8d182d314d01b5e867f4c75cd3625da7d5276d2bc19081f`; `hpp-html-thumbnails` fingerprint verified. Changes remain uncommitted on `commons-adoption`; full commons/consumer sweep and manual app check remain for the user.

## 2026-12-23 - Sidebar control/thumbnail parity correction

- Corrected the shared outline control after review: both formats expose the same `Thumbnails` + combined `Table of contents` menu (no separate Reveal item). Opening Table of contents now also reveals the current entry: native PDF uses `revealPdfOutlinePage`, repaired PDF and HTML use the shared panel's `revealActive`. The shared outline panel width now matches the PDF sidebar (`140px`), and `revealActive` scrolls the panel body reliably.
- Added HTML's sidebar-options and toggle-sidebar controls on the left with the same `layout-list` / `chevron-down` icons, `clickable-icon` class, group styling and labels as the native PDF controls. HTML now has a `Thumbnails` pane: a same-width (`140px` sidebar / `114px` stripe) scaled live sanitized clone of the snapshot with a scroll-synced draggable viewport indicator and click navigation, mutually exclusive with the HTML table of contents. PDF native sidebar controls were moved to the toolbar's left side, and its toggle/navigation behavior was aligned with the HTML pane toggles.
- Tests were updated first and observed failing before the fixes: shared menu parity (exact item/icon/checked state), disposable app parity now checks left-side icons/order/class parity, identical menus, HTML thumbnail width/clone/indicator/navigation, Toggle sidebar behavior, combined TOC-open-reveal on scrolled HTML and repaired PDF, and the existing native PDF reveal test now opens via Table of contents. Full HTML++ build passed (39 files / 437 tests), full browser suite 211/211, disposable parity + native reveal specs passed; commons targeted checks (typecheck, changed-source lint, 35 tests) passed. Final `main.js` SHA-256 `92191bc3fd339138ec30c5eb4c2fcc090b835ac10ef685aac6eb29515965bd30`; fingerprints `hpp-html-thumbnails` and `Sidebar options` verified. Changes remain uncommitted on `commons-adoption`; full commons/consumer sweep and manual app check remain for the user.

## 2026-12-23 - Shared HTML/PDF outline controls; repaired PDF hierarchy

- Added `commons/outline` with the shared `OutlineNode` model, heading-stack builder, rendered-DOM heading extraction, shared collapsible outline panel (active row/reveal/context menu) and the shared sidebar-options menu helper. `commons/pdf` now preserves the bookmark tree (`readPdfOutlineTree`) and can repair incomplete/flat outlines (`buildPdfOutline`): it keeps good hierarchical bookmarks untouched, groups decimal-numbered siblings, and infers missing early document sections from PDF.js text items using generic font signatures, layout, numbering and conservative noise filters. `readPdfOutlineLinks` remains additive-compatible.
- HTML++ now uses the shared panel for snapshot headings and adds a sidebar-options control (visible when the toolbar has room, with the same actions in More at narrow widths). For PDFs, good embedded outlines keep the native TOC sidebar; outlines that need repair open the shared panel with a clear source label. PDF buttons still include Thumbnails, Table of contents and Reveal page; HTML has Table of contents and Reveal section (no Thumbnails because HTML has no pages). PDF context-menu link output is retained for repaired rows.
- Tests first/green: commons targeted changes (typecheck, changed-source lint and 35 unit/guardrail/bundle/parity cases, including HTML/PDF canonical parity and panel behavior) pass. The disposable HTML++ parity app spec passed; the real supplied Yan PDF was inspected in a disposable copy and showed repaired main headings plus grouped `S8`/`S10`/`S11`/`S12` supplement entries, while the Runge-style good outline remains unchanged in the untouched native path. HTML++ full build passed 39 files / 437 tests, community-review lint passed, and the full browser suite passed 211/211.
- Final verified `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` SHA-256 `081d508acf68b9848a9e17565c2220f67e2f2af58b1af55a6a8d96d6229b0953`; `Rehabilitated hierarchy from PDF text` and `Reveal section in table of contents` fingerprints verified. Changes are uncommitted on `commons-adoption` in commons and HTML++; no commits, pushes, tags, vault relinks, settings changes or personal note/PDF writes occurred. Full commons/consumer gates remain held until user verification; manual check of both panels in the user's app remains.

## 2026-12-23 - Preview zoom keeps every linked target centered

- PDF preview zoom now recenters after the zoomed PDF layout renders, waiting for the text layer for selections and searches; the old immediate recenter used stale geometry and left highlights, selections, rects, pages, offsets and searches off-center after `=`/`-`/`0`. Fragmentless page/search previews also recenter after their target page finishes rendering.
- Search links now dispatch PDF.js find and use the selected match highlight as the preview target, so the match is centered through zoom and reset. Initial page/offset anchors no longer race native layout.
- HTML preview zoom now force-centers its measured target after every zoom/reset and translates narrow zoomed-out pages so the centered page (and absolute notes) stay centered. URL note links pass their shadow note panel as an explicit preview target instead of the zero-size host.
- Tests first: the new delayed-layout unit test failed with scroll position 100/250 instead of 145/310; the new `preview-zoom-targets.spec.ts` failed with the PDF highlight moving 185 px off center and the HTML note link lacking a preview target. Existing `preview-zoom.spec.ts` now asserts centered targets through zoom, wheel zoom and reset. Final app evidence: `preview-zoom-targets.spec.ts` 2/2 (six PDF target kinds and HTML highlight/quote/note through zoom in/out, negative zoom and reset), `preview-zoom.spec.ts` 5/5, stock search preview matrix 4/4, PDF preview types 2/2 synthetic cases; real-document cases remain excluded.
- Gates: commons full `npm run check` passed 82 files / 1,057 tests; `inventory check all` passed every required consumer build/check; HTML++ full build passed 38 files / 434 tests and its final browser suite passed 211 tests (an initial animation-threshold flake passed on rerun). Final artifacts: HTML++ `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` SHA-256 `641665ca9b50265453dce635b4930774f19d3930ba88b7db649a7694ea5c3568`; Steady Links `C:\Users\scott\repos\obsidian-steady-links\main.js` SHA-256 `db35911e8d08cffd4580693e6dc78d39a2f1b5be38a18eca0dcabccacfbdce2e`.
- Changes remain uncommitted on `commons-adoption`; no tags, commits, pushes, vault relinks, settings changes or personal note/PDF writes were made. Manual verification in the user's app remains.

## 2026-12-22 - Stage 13.7 integration gates green

- HTML++ full `npm run build` now passes: lint, community-review lint (zero findings), typecheck, README tests, 38 unit-test files / 434 tests and the production bundle. The full browser suite passed 211 tests.
- Commons full `npm run check` passed: 82 files, 1,056 tests. `node scripts/inventory.mjs check all` passed all 14 inventory entries, including Incremental Search's mock update and every required consumer check/build.
- Updated disposable app expectations uncovered at the gate: PDF notes now use the shared autosave card and margin pin (multi-view, PDF++ coexistence and toolbar read-only notices), PDF/HTML crop checks scope the painted Reading-view canvas and close the extra Settings window, the exact upstream PDF.js `injectLinkAnnotations` console race is ignored, and selection-flash samples use 95% of the actual animation duration. `pdf-note-link.spec.ts` now also verifies updated Steady Links and HTML++ loaded in both orders. `openReviewPdf` disables left-group routing to exercise tab reuse; the enabled path stays covered by `highlight-left-group.spec.ts`.
- Validation on the final source/bundle: modified app specs rerun 33/33 (area parity/resize, toolbar review, multiview, PDF++ coexistence); `pdf-note-link.spec.ts` 5/5 including both updated-plugin load orders; selection click-navigation 2/2; other affected note-square-undo, area/rect/highlight and preview specs passed in this gate (real-document selection cases remain excluded by recorded decision). One real PDF area capture and paste was accepted by the user.
- Final verified HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256 `a5de3e903fea9c0c274a053dd970f12c5d326621f92108f40aa85a1f9494d613`; Steady Links artifact `C:\Users\scott\repos\obsidian-steady-links\main.js`, SHA-256 `1942f8dd9344aec4e0aabff34bf1fd7c4b93f32ee3628a49cb7372272fe5f398`. Commons, HTML++, Incremental Search and Steady Links have uncommitted task changes on `commons-adoption`; no tags, commits, pushes, vault relinks, settings changes, or personal note/PDF writes were made.

## 2026-12-22 - Real PDF paste accepted; integration gates

- After a normal restart, the user confirmed that one real PDF area capture and paste worked without freezing. A read-only probe found one rendered crop and zero native PDF page nodes in the active Markdown view; loopback debugger port 9222 was no longer listening. This is one successful real operation, not a guarantee for every document.
- Commons' full `npm run check` passed: 82 files, 1,056 tests. Eleven required consumer builds passed; Incremental Search needed its local Obsidian test mock to provide `MarkdownRenderChild`. Commons also uses compatible DOM iteration and array indexing for consumers with older TypeScript library targets. The successful builds for consumers not importing PDF or links reused checks from before those equivalent compatibility edits.
- HTML++'s full build stopped at community lint with 13 errors and three warnings in existing code. Its separate typecheck passed, while its full unit run passed 432 of 434 tests: the pre-existing pop-out source scanner misidentifies text inside strings, and an annotation-patch test bundle cannot resolve `obsidian`. Full browser discovery is also blocked by that unresolved test-bundle import. Five focused HTML embed browser tests passed.
- After the final compatible shared-code edits, 10 disposable crop/resize cases passed with and without PDF++, including both Markdown modes. The earlier 26 preview cases passed before those equivalent edits. The isolated harness uses a synthetic vault and disables background throttling.
- Final verified HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` SHA-256 `a72b3768f3c1bec54b792540b957ac07f3ac5bf487af21269f3d9c1196268f7d`. The user tested the preceding build, SHA-256 `ff393178d1afd116359bda173a2860211110a1250ca68d1718d8fe7ebeaace82`; the final rebuild adds only equivalent DOM iteration and array-index compatibility changes. Steady Links' rebuilt artifact remains SHA-256 `1942f8dd9344aec4e0aabff34bf1fd7c4b93f32ee3628a49cb7372272fe5f398`.
- Commons, HTML++, and Incremental Search have uncommitted task changes on `commons-adoption`. No tags, commits, pushes, vault relinks, settings changes, or personal note/PDF writes were made by the agent.

## 2026-12-22 - Dense PDF figure detection; Main acceptance pending

- The real paste stall was sampled with a loopback-only debugger: repeated stacks showed `findPdfFigureBlocks` in HTML++ PDF note layout, not the crop renderer. One page had 1,807,782 PDF operators and 89,665 candidate vector paths; a hidden viewer was also scanning pages.
- HTML++ now skips zero-sized viewports while keeping its resize observer active, and uses an owner-window-yielding figure detector. Commons retains its synchronous API, groups bucket entries by actual connected components, checks actual path intersections before merging, and safely handles grid coordinates too large to iterate. Visible pages still resume scanning after resize.
- Before the fix, 10,000 dense paths delayed a UI timer by 2,751 ms (750 ms limit), and a hidden viewer incorrectly scanned a page. A separate pathological-coordinate check timed out as expected. Focused commons and HTML++ tests now pass 13 and 12 cases respectively, including 1.8 million synthetic operators, 90,000 paths, pairwise connectivity, and hidden-to-visible resumption; normal changed-file lint and typechecks pass. Commons community lint passes; HTML++ `pdf-notes.ts` community lint has five findings identical to HEAD. A standalone stress run completed in 605 ms with a 40 ms maximum timer gap. It is synthetic, not proof of the real outcome.
- All 26 selected disposable PDF preview/crop cases passed, including PDF++ and both shared-service owners; the harness disables background throttling and uses a separate synthetic vault. Two real-document cases were excluded. Existing SingleFile evidence is unchanged. Full commons and consumer gates remain deferred until user verification or request.
- Rebuilt and verified `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` SHA-256 `ff393178d1afd116359bda173a2860211110a1250ca68d1718d8fe7ebeaace82` and `C:\Users\scott\repos\obsidian-steady-links\main.js` SHA-256 `1942f8dd9344aec4e0aabff34bf1fd7c4b93f32ee3628a49cb7372272fe5f398`. Both need reloading together, preferably by restarting Obsidian normally. The currently running instance has the temporary loopback debugger enabled; a normal restart removes it.
- Next: the user performs one actual PDF area capture and paste after restarting; inspect that result before declaring the freeze fixed. No personal note/PDF writes, vault relinks, settings changes, commits, pushes or tags were made.

## 2026-12-22 - Correct crop, but paste freeze persists

- The user verified that the rectangle now displays correctly, but Obsidian froze again for a time on paste. A read-only Main probe found one crop canvas and zero native page nodes; avoiding the hidden native viewer did not eliminate the reported stall. The visible crop's source is not the earlier named PDF, so do not attribute its behavior to that file's characteristics.
- The previous disposable checks measured time to first painted crop with synthetic clipboard events and simple page content; they did not measure event-loop responsiveness or reproduce this operation. PDF++ 0.40.31 creates a page-and-rectangle link, renders a cropped page into a PNG image and limits concurrent renders; that similarity alone does not establish a cause or fix.
- A temporary, content-free Main paste probe captured the next user reproduction: its crop canvas appeared 320 ms after paste, then a visible-window heartbeat was delayed by 29.2 seconds. It removed its listeners automatically. A Node inspector self-test sampled a named busy loop, but in the actual Obsidian renderer `inspector.Session.connect()` failed because that environment was initialized without a V8 inspector. No long-frame entry was captured before cleanup; no stack or cause was obtained. No note or clipboard contents were logged.
- A separate CDP watchdog and process sampler are prepared in session storage. In an isolated headless Chromium test the watchdog detected a known six-second busy loop, captured its named stack three times, resumed it and cleaned up; the process sampler also ran against Main's process family. Main currently has no debugger port. The next diagnostic requires the user to close Main so it can be reopened with a loopback-only debugger; attach the watchdog before the user's paste. Do not close or terminate the shared environment's other Obsidian profiles.

## 2026-12-22 - PDF area embeds bypass the native viewer; Main acceptance pending

- The user's clarification was that the apparent full PDF was a switch back to the PDF tab, not proof that the crop reverted. A later read-only Main inspection found the correct crop but also 14 hidden native page nodes and two native page rasters. This is unnecessary work, but its causal connection to the reported freeze was not established.
- Before the fix, a capture/paste regression failed on the 14 native pages and a factory test failed because the native component was constructed. Stock rectangle embeds now intercept the factory first, load the PDF with Obsidian's PDF.js and vault APIs, render the selected page into a crop-only canvas, and release the PDF.js document after painting. Ordinary PDFs, hover previews and PDF++ keep their existing renderer. File changes refresh the crop; unloading, errors and service reactivation are handled explicitly.
- Double-clicking stock PDF and HTML crops opens the source, including the linked PDF page; PDF++ retains and opens its own crop. A deterministic Reading-view redraw between key-down and key-up previously lost a resize; shared controls now save on key-down, with both formats and duplicate occurrences covered. A separate intermittent PDF++ menu-test failure was traced to a transient first-locator match on the second crop; the test now waits for the intended 200 px crop before the next click.
- Focused commons checks passed: typecheck, changed-source normal/community lint and 170 tests. HTML++ typecheck and two README tests passed. Required preview specs passed 26/26 on the same PDF source before the later resize-key-only change. The final area batch passed 31/32; its PDF++ double-click case hit the previously documented intermittent PDF.js `injectLinkAnnotations` error, then passed three isolated runs. The PDF++ resize/menu case passed five consecutive runs after synchronization; the failing batch is not claimed green.
- The new 14-page capture/paste regression checks visible untinted pixels, timing and no native viewer attachment; a 23 MiB padded synthetic PDF checks the same resource boundary. Neither reproduces the actual PDF's content or native clipboard timing, so the real freeze remains unverified. The unchanged actual SingleFile editor round-trip evidence from the prior entries remains applicable.
- Final artifacts: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` SHA-256 `b3cb81b7575f2834769e61b56d734e6d544ba90a1971772976b73d459da67296`; `C:\Users\scott\repos\obsidian-steady-links\main.js` SHA-256 `1942f8dd9344aec4e0aabff34bf1fd7c4b93f32ee3628a49cb7372272fe5f398`. Both were rebuilt and fingerprinted in their original checkouts.
- Next: when safe for the open views, restart Obsidian so both shared-service owners load the new builds, then repeat one real PDF area paste and inspect the resulting note. A single-plugin reload can retain the other plugin's old shared service. No personal note/PDF writes, vault relinks, settings changes, plugin reloads, installs, commits or pushes were performed. Full commons/consumer gates remain held until user verification or request; impact lists all 12 consumers.

## 2026-12-21 - Shared Markdown area sizing; Main acceptance pending

- Added `src/links/embed-size.ts` and `src/links/embed-resize.ts`, exported through `commons/links`, plus native width parsing/rewriting in `syntax.ts`. HTML++ supplies its own crop selector; a tests-first guard prevents consumer CSS dependencies in shared controls.
- Both formats use native `|350` sizing, responsive/aspect-preserving layout, a native-derived hover grip, drag cancellation, arrow keys (10 px; Shift 50), Home/Fit, Enter/exact width and context presets. `Resize area embed` works with the editor cursor inside an area link. Writes affect only that note occurrence; capture geometry, HTML layout width and SingleFile metadata remain unchanged. Reading-view rerenders retain resize focus; editor writes support undo.
- PDF++ 0.40.31 keeps its crop renderer and receives sizing controls rather than a replacement renderer. Combined rectangle/annotation links remain intact. Shared PDF crops shed the native file frame; HTML++ also removes inherited corner rounding. HTML crop sizing observers follow renderer/editor/plugin disposal; the shared mock now supports Markdown render children.
- Focused evidence: commons changed-source normal/community ESLint and typecheck, 167 unit cases; HTML++ changed-source normal ESLint, area-view community ESLint and typecheck, 38 unit cases; 13 headless browser cases. The 53-case disposable run passed 52 cases, with one PDF preview browser-connection interruption; that exact case passed alone. After the final HTML-only corner fix, all 19 area/parity/sizing cases passed again. The test mock is outside the community lint runtime scope.
- HTML++ main community review retains exactly the same three errors and two warnings as HEAD; no full clean gate is claimed. Full commons/required-consumer checks remain held for user verification/request. The shared testing-mock addition expands impact to all 12 commons consumers, superseding the six-consumer list below; no sweep was run. The real Main freeze and workflows are not established by disposable success.
- This entry supersedes older artifact hashes below. Verified `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` SHA-256: `0c275e8e64031784bc26f92fa84870e58fad28255e466f3906d5ae51904fd9dd`; `C:\Users\scott\repos\obsidian-steady-links\main.js`: `3f55d47c91e6dcd758d1bda8f858cc75e9323c124d8f7a72f4181423ae4c02cb`. No personal PDF/note writes, plugin reloads, vault relinking, dependency installs, tags, commits or pushes. All three checkouts remain on `commons-adoption`; user restart/recheck remains the next acceptance step.

## 2026-12-21 - Rectangle parity repair; Main acceptance pending

- The previous synthetic checks missed the user's real Live Preview failure and HTML/PDF drift. A read-only Main probe found a combined `rect`/annotation link still displaying 14 native pages with no crop canvas. First-installer ownership did not reproduce the defect; do not claim that theory was proved.
- New failing regressions established missing takeover of already indexed embeds, annotation appearance paint in PDF crops, saved-highlight paint in HTML crops, mismatched Area controls/drag styling and palette, overly restrictive HTML capture targets, and stuck actions. Paired checks now cover Reading view and Live Preview at two viewport widths, original crop pixels, available-width geometry, real pointer drags, existing/reused embeds, and synthetic paste with persisted-link read-back. The paste test does not measure native Windows clipboard latency.
- Commons now takes over already indexed rectangle embeds and renders directly into a crop-sized canvas with PDF annotation appearances disabled. HTML++ shares drag styling and PDF color lookup, places Area immediately after Note in both toolbars, accepts empty/generic HTML regions, dismisses area actions on Escape/outside clicks/tool changes, and renders clean HTML crops without a frame, extra button or annotation paint.
- Rectangle border actions still provide copy, recolor, anchor-note editing and confirmed deletion/undo. Legacy annotation-only PDF Squares remain deletable; compatibility for their old embed links is not required. No personal note or PDF was changed.
- SingleFile metadata is unchanged: generated areas already survived actual MV3 1.48.0 editor note/highlight saves at 920 and 460 pixels, and current stock saved fixtures retain coverage. Area IDs remain separate from SingleFile highlight IDs.
- Focused results: commons ESLint/typecheck and 129 unit tests; HTML++ area/view normal and community ESLint, typecheck and 38 unit tests; 19 final disposable area/crop cases; 13 headless toolbar/embed browser cases. Reuse the 29 unaffected PDF Square/preview cases from the earlier app batch, whose separate area-menu failure was subsequently repaired and passed. Session state records commands and artifact identities.
- HTML++ `src/main.ts` community review is not green: the committed baseline and current file have exactly the same three errors and two warnings (unbound methods, unsafe return, unused variables). Area/view community review passed. Do not silently fix unrelated baseline code or claim a clean full gate.
- Verified production artifacts: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256 `e1c58b6f881d9e532d1e924d28e8957315e69984f50a0dc3232248ec869d785f`; `C:\Users\scott\repos\obsidian-steady-links\main.js`, SHA-256 `3664711848212216de26baaa11ee9f46492d880c297557a3f12c1267a0b391a8`. Both were rebuilt because they share the crop service; Steady Links has no tracked changes.
- Next: the user restarts Obsidian (or fully unloads/reloads both plugins) and rechecks the actual Main PDF paste and HTML area workflow. Synthetic success does not prove that the reported real-session freeze is resolved. Full commons/required-consumer gates remain explicitly deferred until user verification or request; impact lists Saver, Watchword, File Palette, Incremental Search, Steady Links and HTML++. No plugin reload, release or publication was performed. All three original checkouts remain on `commons-adoption`.

## 2026-12-21 - Published checkpoint; resume the cold PDF image-copy investigation

- The user paused this incomplete stage and requested commit/push of all related work, followed by a new-session handoff. Both original checkouts remain on `commons-adoption`. Published source checkpoints: commons `a635bd91bca3a453e6fe4fa8d527134a50f766d7`, HTML++ `477198b18531e2322d748902ab284a33fb6e55dc`. Previously unpushed PDF/note commits were also inspected and pushed; neither default branch was changed and no release/tag was made.
- **Pins are accepted:** the user explicitly said the pin behavior all works. Persistent arrows, retained object icons, click navigation/flash, proportional grouping and hard one-third direction caps are done. Do not reopen that work to investigate copying.
- **Still unresolved:** the first copy of a figure from the supplied Runge PDF can freeze input for about 30 seconds after Obsidian starts; subsequent copies work. Existing disposable tests intercept the OS clipboard and do not establish native clipboard responsiveness. Two retained real copies completed in 77/78 ms; a later genuine restart/copy did not freeze. Neither observation establishes a fix.
- The only subsequent runtime change extended HTML++'s temporary renderer watch from five to 60 seconds, with a `watch.end` stage. Latest verified artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256 `642bfeaa5f84f7cd45134400e03b7ba04fa869244d47a28fef1c91098f1a4ab6`. Ten PDF-note unit tests, typecheck, changed-file lint, bundling and fingerprints passed after that edit. Reuse earlier unchanged pin/browser/app evidence below; full build/check/consumer gates are not claimed green.
- Continue from the newest [HTML++ handoff](https://github.com/notuntoward/obsidian-html-plus-plus/blob/commons-adoption/docs/HANDOFF.md), which records the cold/warm timing distinction, interrupted last reproduction, bounded read-only probe, machine-local native-watch evidence and remaining gates. Read existing diagnostics before any restart/reload. The temporary root watchdog source was removed; its source/binary/logs remain outside Git in session storage.
- This entry supersedes older pending pin-acceptance and artifact statuses below. The intermittent PDF.js note-color error and community-review lint findings are still open. No speculative clipboard replacement, Main automation, vault relinking or dependency changes were made during the cold-copy investigation.

## Follow-up: persistent arrows and unresolved Windows clipboard stall

- HTML++ now retains each pin's normal object icon with a separate arrow badge, in both formats. Long-document offscreen groups obey the user's hard one-third-per-direction cap (including group controls), preserve current-view pins, and allocate individual pins proportionally above/below, keeping the nearest anchors individual. Group selection navigates to the chosen anchor. Allocation/icon/browser and real-PDF regressions cover this; no commons runtime source changed.
- Final focused HTML++ evidence: 73 unit + two README tests, 14 browser cases, four selected app cases and the supplied-PDF figure case pass. A CSS hidden-state override found during screenshot review was fixed and is guarded by actual rendered visibility counts. Native group controls are fully visible at 960px; narrow/dark standalone checks use 320px, not a claim about the native host at that width.
- The user clarified arrows must always show for offscreen anchors, not only on hover. HTML++ removes both hover guards and now tests arrows before hover plus click navigation. Ten focused browser cases and both paragraph/highlight app cases pass; the pre-fix missing-arrow failure was verified. No additional commons runtime source changed.
- The user confirms Copy image/Add note work, but a real PDF image copy still stalls Obsidian until recovery. The disposable test intercepts the clipboard and cannot establish native Windows latency. HTML++ now retains bounded, content-free copy stage/event-loop timings for one user reproduction; the freeze remains unresolved.
- HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256 `794daaef63dff5a92bc4dd13c8d138c87854154337d4f57a1cec25910e585448`. User reload/recheck and full acceptance gates remain pending. See the newest HTML++ handoff for diagnostic retrieval and cleanup.

## Note-pin and image-action regression verification

- HTML++ retains the pending figure/column changes and restores hover-only pin arrows. Its real-app regressions now reopen saved paragraph and highlight-linked notes and check the actual arrow SVG/pixels, click navigation and anchor flash in HTML and PDF.
- Three HTML++ clipboard regressions fail with the old wrong-canvas, unbounded-bitmap and unrendered-geometry behavior. Copy image and Add note pass on a disposable copy of the supplied Runge PDF, including decoded image pixels and the saved image anchor.
- This session ran only focused commons checks: 18 text-block/guardrail tests, changed-source lint and typecheck passed. HTML++ passed 63 focused unit tests, 10 HTML hover browser cases, 10 note-parity app cases and 26 preview app cases. An additional note-color app test intermittently reports PDF.js `injectLinkAnnotations` before its menu opens; community-review lint also remains red on documented source findings.
- User acceptance and full commons/consumer gates remain pending. Main was inspected read-only and still had an older loaded plugin; no reload or vault writes were performed. HTML++'s verified `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` has SHA-256 `ecaa2a986cacbb6f53d40195bec62bf3e45b62b1bca814f5b787b05a50c2a02e`.

## PDF figure blocks for vector graphics

- `findPdfFigureBlocks` merges nearby `constructPath` vector graphics with painted images into image blocks (25pt clustering gap, 30x24 minimum), skipping full-page backgrounds and annotation paths. HTML++ PDF page blocks use it so vector/mixed figures get Copy image/Add note targets.
- Covered by `tests/pdf-text-blocks.test.ts`; commons check passes 81 files / 1038 tests.

## PDF text-block geometry for columns and citation superscripts

- `findPdfTextBlocks` uses a 0.9em line-join gap so tight two-column gutters do not merge, and re-joins
  superscript-split line fragments only when a vertically overlapping run sits inside the gap (consuming
  that bridge run into the paragraph). Multi-column pages of the supplied Runge PDF now produce per-column
  blocks instead of page-wide blocks.
- `tests/pdf-text-blocks.test.ts` covers a tight two-column gutter and a superscript citation gap; commons
  check passes (81 files, 1037 tests).

## Stage 13.7 — Left-group links and note drafts on quit

- HTML++ "Open linked PDF and HTML files to the left" (renamed from "Open
  linked highlights to the left") now routes every PDF link and every HTML
  link opened by HTML++, with or without a highlight subpath, through
  `registerHighlightLinkRouting`. The old matcher accepted only highlight
  subpaths, so plain file links ignored the setting.
- HTML++ registers a workspace `quit` handler that adds Obsidian quit tasks
  for every open HTML view and PDF notes controller. A debounced note
  autosave pending at quit is saved instead of left as a startup draft.
- The startup draft notice names the affected files and has a Recover
  button. The user's reported notice came from a real unsaved draft on
  `Runge25LaboratoryMiceEngrafted.pdf` (typed while that PDF was refused),
  not from the HTML file they had just edited.
- The first-attempt HTML note notice could not be reproduced by the user;
  dropped.

## Stage 13.7 — PDF edits allowed for unsigned AcroForm PDFs

- `preflightPdfDirectEdit` no longer refuses every `/AcroForm`. It refuses
  XFA (`forms`), `SigFlags & 3` (`signed`) and a non-dictionary AcroForm
  (`damaged`). The user's `Runge25LaboratoryMiceEngrafted.pdf` has an empty
  form (`/Fields [ ]`) and now passes preflight.
- HTML++ reports the remaining refusal as "XFA form".

## Stage 13.7 — PDF note shortcuts, menus, image anchors and drafts

- Commons `findPdfImageBlocks` reads a page's PDF.js operator list, tracks the
  transform matrix and returns drawn images of 12 pt or more as
  `kind: "image"` blocks. `pdfTextBlockAnchor` stores them as
  `image:l,b,r,t`.
- HTML++ PDF notes now match HTML for:
  - N: starts placement, or adds a note to the paragraph containing the selection.
  - "Add note to this paragraph" in the PDF selection context menu.
  - Image right-click: Copy image (a canvas crop) and Add note.
  - Image placement candidates.
  - Local note drafts, the save-failure recovery dialog and the
    `recover-note-drafts` command. HTML's draft token helper is shared.
- The PDF card's textarea is inside a shadow root, so a document key listener
  sees the card host as the target. The N handler checks
  `composedPath()[0]`; otherwise typing "n" in a note started placement.
- The second test in `note-parity.spec.ts` drives these entry points on HTML
  and PDF and requires equal observations. Before the HTML++ fix it failed on
  the PDF side. Real-app verification is pending.

## Stage 13.7 — PDF notes match HTML notes (margin pins, placement, parity spec)

- Commons adds native PDF note create/read/update/delete with standard
  `/Popup`, `/Rect` and `/Open` fields, so other readers show a sensible
  note, plus `src/pdf/text-blocks.ts` for detecting the paragraphs a note can
  anchor to. Notes anchor to a detected block, or to their highlight when linked.
- HTML++ moves the HTML note chrome (pins, tooltips, menus, card header and
  toolbar tint) into the shared `note-chrome.ts`. `PdfNotesController` reuses
  it for collapsed margin pins, pin hover (anchor outline and tooltip), drag or
  click placement on blocks and highlights, linked-highlight flash, autosave
  and the shared pin and category menus. PDF.js's own note icons are hidden in
  the viewer only.
- Root causes of the flaky note-link flash: `setNotePinIcon` never recorded
  `data-icon`, so every layout rebuilt the SVG and the MutationObserver looped.
  The commons `setIcon` mock sets `data-icon`, which real Obsidian does not,
  so it hid the bug; `tests/note-chrome.test.ts` mocks the real behavior.
  Also, toggling a margin class resized `.pdf-viewer-container`, making
  PDF.js re-fit and re-render mid-navigation. Every PDF leaf now reserves a
  constant 40 px right gutter from first layout, even with no notes.
- `tests/obsidian-app/note-parity.spec.ts` drives the same steps on an HTML
  and a PDF note and requires equal observations: toolbar tint and title,
  placement candidates and label, card color and header, pin placement, color,
  tooltip and hover outline, pin menu (it caught a different category order,
  now shared via `addHighlightCategories`), reopen text and linked-note flash.
  Light theme only.
- The N key, the paragraph context-menu note, image anchors and drafts were
  completed in the entry above. Real-app verification pending.

## Stage 13.7 — PDF note cards, links and viewer refresh

- HTML++ uses shared HTML note styling for standalone PDF note creation and
  editing and for highlight-attached notes. The attached card focuses the
  editor and can flash its highlight. Save and Escape use the revision-guarded
  PDF write; Cancel makes no write. HTML autosave, movable cards and margin
  pins are not implemented for PDF. Disposable Obsidian compared painted
  category and background pixels at narrow/light and normal/dark widths.
- **Copy note link** appears on highlights with note text and follows the PDF
  link output preference. Commons preserves the ordinary annotation fragment
  and adds `&note=<annotation-id>` for note arrival. Clicking copied links
  opened the exact current note, including read-only with direct editing off.
  Ordinary annotation links did not open a card, and a cleared note reported
  that it was gone without losing the highlight destination.
- The copied-link matrix passed with PDF++ off and with PDF++ 0.40.31 on and
  View Sync page following off. With it on (PDF++'s default), repeat runs failed
  about 1 in 6 with `TypeError: Cannot read properties of null (reading 'path')`
  at `plugin:pdf-plus:77:16898`. Cause, in PDF++: its debounced (0.3 s)
  `pagechanging` View Sync callback reads `this.file.path` with no null check,
  but Obsidian's `PdfViewerChild.loadFile` sets `file = null` for the whole
  document load. Any in-place reload of the active PDF clears it; Obsidian's own
  `onModify` reload left it null for ~160 ms in a probe, and in-test timestamps
  placed the throw inside a save refresh about 170 ms after a link-follow page
  change. Impact: one uncaught console error and one skipped View Sync page
  message; saved bytes and views are unaffected. HTML++ cannot guard PDF++'s
  timer, so the test keeps that setting off with this explanation; report
  upstream (`this.file && ...` or cancel the debounce on unload). A
  standalone HTML++-disabled repro did not emit View Sync events in the
  disposable profile, so the trigger without HTML++ is inferred, not shown.
- Before the refresh change, rapid undo/redo reproduced `Worker was terminated`
  and separately `Transport destroyed` before teardown. `openFile` returned
  before the worker loaded, and the next reload overlapped it. Exact disk bytes
  still matched; the original worker load failure and real-user impact were not
  established. The first render-wait attempt also stalled on a hidden tab.
- The serialized refresh now snapshots old PDF.js documents before publishing,
  waits for a new document's current page in visible panes, and does not wait
  for a hidden canvas. Viewer failures do not block a verified PDF write.
  With native timer throttling restored, the disposable history and multiview
  checks passed twice: six consecutive undo/redo pairs per history run matched
  exact disk bytes and reopened the note without logged PDF.js errors. The
  history spec fails on any page error or console error, including
  `Transport destroyed`; the pre-fix bundle failed it. Worker cause resolved:
  `refreshPdfLeaves` returned before the new document rendered.
- The verified HTML++ bundle is `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`
  (SHA-256 `1c7c2930b430e52d69a94e2189c6de2e9fbf377ff2bfec13699404d390d17d9f`).
  Test in Obsidian on a disposable PDF before running the full commons and
  consumer gates. The mixed-version Steady Links-first navigation path and
  manual verification remain open; the PDF++ View Sync error is an upstream
  PDF++ bug documented above. See the
  [Stage 13.7 scope](pdf-annotator/PLAN.md#stage-137--remaining-parity-and-integration).

## Stage 13.8 — deferred Apple, mobile and cloud-sync testing

- The user moved Apple, mobile and cloud-sync testing to a new final integration
  phase, after Stage 13.7. Earlier checkpoints no longer depend on those tests;
  do not claim unverified platform or sync parity. Mobile direct PDF editing
  remains outside the approved scope. Physical power-loss and other
  non-deferred safety gates remain open.

## Stage 13.6 — Linux guest crash testing

- A disposable, network-disabled Alpine 3.25.1 ARM64 guest on ext4 under QEMU
  11.2 TCG reproduced a durability bug: after the original HTML++ save returned
  success, abruptly terminating the guest restored the old PDF and left only an
  unverified temporary stage. Node v26.15.0 ran the real save code against a
  synthetic PDF with an Obsidian adapter stub; this was not an Obsidian app test.
- HTML++ now syncs the containing directory on non-Windows systems after staging
  and after replacement. A post-replacement sync failure is reported, preserves
  the completed recovery stage and clears stale undo history. Two regressions
  failed before the fix. Windows cannot use this Node directory-sync path and
  remains without an explicit directory metadata sync.
- After the fix, a clean save and eight hard-stop checkpoints passed on guest
  reboot, comparing PDF and recovery bytes; the reopened saved PDF contained the
  synthetic note. The post-success interruption passed three times. After a
  successful save, an already deleted recovery stage can
  reappear on reboot; it is a valid duplicate. No real vault or PDF was used.
- A separate Ubuntu 24.04.5 ARM64 guest ran actual Obsidian 1.15.1 under Xvfb
  with networking disabled. The loaded HTML++ artifact matched the hash below.
  A synthetic note survived app restart and guest reboot; a highlight persisted,
  and toolbar undo/redo restored exact PDF bytes. An independent parser verified
  the saved annotations. The first reopen attempt timed out because the test
  targeted a hidden restored pane; the corrected visible-pane check passed.
- The crash test covers guest/kernel interruption, not physical-drive power loss:
  Windows and its storage can still flush virtual-disk writes. The Linux app test
  is a synthetic smoke test, not the full suite. macOS, cloud sync and physical
  power-loss behavior remain unverified. Stage 13.6 remains experimental; the
  intermittent PDF.js worker error remains unresolved and is deferred to
  Stage 13.7; see the investigation above.
- The current Windows build passed 399 unit tests and 209 browser tests; five
  disposable Obsidian save, undo and recovery tests passed. The verified
  HTML++ artifact is
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256
  `acc02452354a76e28df49c6e9291913add7667dcb65d715e27f8438e20aa9ba8`.

## Stage 13.6 — stage-gate validation

- Commons `npm run check` passed with 1,017 tests. After the later test-only
  edits, HTML++ `npm run build` passed with 397 tests; its separate browser
  suite passed 209 tests before those edits. The rebuilt artifact has the same
  fingerprint as in the next entry.
- All 11 other impacted consumer builds passed on `commons-adoption`. Their
  root bundles were rebuilt; the changed routing literal was verified in
  Steady Links, while the other bundles were checked for freshness and hashes.
  Their separate browser suites were not run.
- The disposable PDF editing, recovery, multi-view, PDF++ and parity run
  passed 16 of 17 cases. The remaining multiline case expected selected text
  in PDF comments, contrary to the new separate-field design; its corrected
  test verifies the persisted selected text and empty comment. The complete
  run then passed all 17 cases.
- Commons' preflight tests exercise encrypted and synthetic signature-shaped
  inputs without MuPDF. Four new HTML++ save-boundary cases separately mock
  those refusal results and verify the original, staging directory and undo
  history remain unchanged; the focused save suite passed all 46 tests.
- A later undo run produced the previously observed unhandled PDF.js
  `Worker was terminated` error. Eleven instrumented repetitions passed, so
  its source remains unknown; instrumentation was removed. Do not treat
  these repetitions as proof the intermittent error is fixed.
- Windows has no installed WSL distribution, and Docker's Linux backend is
  unavailable; no remote agent hosts are connected. macOS save testing, Linux,
  cloud-sync and power-loss behavior remain unverified. Stage 13.6 remains
  incomplete and experimental. The user authorized publishing commons with
  these gates still open; the HTML++ checkout remains separate.
- The in-place prototype now distinguishes Windows' open-handle behavior from
  the expected macOS/Linux behavior. Its 13 Windows cases passed again; the
  new platform branch still requires actual macOS and Linux runs.
- Stage 13.7 now records the shared menu seam and the required note-link
  navigation, compatibility and parity regressions.

## Stage 13.6 — zoom popup follow-up

- The user chose to defer direct links to attached PDF notes to Stage 13.7.
  Existing PDF annotation notes and their editor are part of Stage 13.6;
  copying a highlight link does not open its attached note.
- The user verified zoom persistence on one highlight but saw the native
  annotation popup on another. A content-free trace of the failing click
  showed one geometric highlight, zero hit-test candidates and one aria-owns
  reference; it did not identify what that reference pointed to. Commons now
  checks highlight geometry for text-layer clicks, preserving overlap
  ambiguity and native note interactions. The regression failed before the
  fix; 17 targeted commons tests, typecheck, and targeted normal/community
  lint passed. After reloading, the user confirmed the previously failing
  highlight opens the shared toolbar; a read-only app observation also showed
  its selected outline and no native popup.
- The isolated comparison forces text-layer clicks and mismatched aria-owns on
  adjacent synthetic highlights; PDF and HTML controls match with PDF++
  enabled and disabled. All 34 parity and required preview app cases passed
  with native throttling. Temporary tracing was removed.
- Current HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`,
  SHA-256 `ca4f003797805bd156437f05a93098501d672312c465e828905dd4aec02785d2`.
- With PDF++ enabled, its native zoom controls remain outside HTML++'s
  integrated zoom container; their pointer-down dismissed the shared toolbar.
  The dismissal guard now recognizes both layouts. The comparison failed before
  the fix and passes with and without PDF++, including painted PDF outline
  pixels after zoom; four main/pop-out unit cases also cover both layouts.
- Popup suppression now removes only the selected highlight's popup, including
  one recreated during layer rendering, instead of hiding other annotation
  popups. Delayed hover checks pass on the synthetic test annotations, but the
  user's reported text popup on other highlights remains unverified.
- Previous focused validation: 13 unit tests, typecheck, targeted source and
  community lint, and six isolated Obsidian parity/zoom tests passed. The
  isolated app used native throttling and PDF++ 0.40.31 where enabled; it is
  not a substitute for checking the user's visible app. Full gates remain
  deferred until user verification.
- Previous HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`,
  SHA-256 `c96d48b04ffb8ce92bc40040c77a6f99f4258b87aca93b4c6b2ccddb8e3c4592`.
- The user reproduced the copy-only popup while zooming. Installed Obsidian
  1.15.1 creates it on pointer-up before the shared toolbar handles the click;
  it was hidden only until that toolbar closed. HTML++ now removes the matching
  native highlight popup without removing other annotation popups. The user
  confirmed the old popup disappeared, but the shared toolbar still closed.
- The subsequent fix keeps the PDF toolbar selected through zoom and scroll,
  repositions it and the shared outline when the annotation layer rerenders,
  and preserves outside-click dismissal. Focused main-document and pop-out
  stand-in regressions failed before their respective fixes and passed after;
  14 targeted unit tests, typecheck and targeted normal/community lint passed.
- Real-app zoom-time toolbar persistence remains unverified. Reload HTML++
  and verify it before the full gate.

## Stage 13.6 — selected-highlight outline

- HTML and PDF use one selected-highlight region renderer. The disposable
  app compared their controls, outline geometry, styles and painted pixels;
  six parity and zoom cases passed twice, with and without PDF++. The focused
  HTML browser regression and nine targeted unit tests passed, as did
  typecheck and targeted normal/community lint.
- The user confirmed new highlights look normal in PDF-XChange. Earlier
  synthetic annotations and newly created highlights passed after rendering
  settled, but those tests did not check the zoom transition.

## Stage 13.6 — highlight parity follow-up

- HTML and PDF highlights use the HTML action toolbar and menu, including
  with PDF++; text-layer and annotation-layer hit testing share one resolver.
  PDF recoloring is limited to intact HTML++-owned appearances. New highlights
  store selected text separately from optional comments; existing highlights
  are not rewritten.
- Markdown HTML and PDF highlight links use a default-on, per-window left
  tab group, reusing a tab for the same file. PDF++ retains unrelated link
  handling and menus. A cancelled PDF.js render is retried when its target is
  still active and ignored when superseded.
- Focused checks passed: 97 commons tests, 90 HTML++ tests, both typechecks,
  targeted normal/community lint, and Poppler pixel checks for all four
  palette colors. Disposable Obsidian checks compare real toolbar/menu
  controls with and without PDF++, painted yellow/pink pixels against the
  SingleFile stylesheet, left-group reuse, notes, recoloring and undo/redo.
  The PDF note test sets the owner active window because its hidden test app
  does not have normal desktop focus. Full gates remain deferred until user
  verification. After the last source change, the combined disposable parity,
  editing, left-group, PDF++ coexistence and unified-preview run passed 24/24.
- The PDF++ coexistence test passed three consecutive runs after directing
  command-palette keys to its input; earlier intermittent selection and prompt
  failures are not conclusively explained. An attached PDF highlight note
  still lacks HTML's conditional "Copy note link": a highlight link alone
  does not open its note.
- The current HTML++ artifact is
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256
  `03afade23909739a3083dcc0cb3ca3d5a3e03654d2c9d06a0856214c6bad485a`.
- The PDF-XChange flag cause remains unverified there; test newly created
  highlights in that application. The prior intermittent PDF.js worker error
  and wider reader, platform and power-loss limitations remain open.

## Stage 13.6 — experimental writer, undo and recovery

- HTML++ shares toolbar controls with its HTML history and keeps PDF
  incremental undo/redo in memory, bounded to 16 MB across files and keyed by
  file identity. The history follows a rename but not a replacement file, and
  is lost on plugin unload. Square annotations use the chosen palette color.
- A conservative preflight validates classic and compressed cross-references,
  object streams and revision chains; sampled signed, encrypted, form and
  damaged inputs are refused. Hybrid xrefs are unsupported, and the checks
  cannot guarantee refusal of all malformed documents.
- A command recovers a copy of a selected stage without deleting the original
  or a live writer's stage. `.ready` stages were verified; `.tmp` stages can
  be incomplete. Recovery and conflict Save As require hard-link support;
  ordinary saves fall back to unverified stages if hard links are unavailable.
  Foreign appearances remain untouched. The last hash check and rename are
  not atomic against another writer.
- With PDF++ enabled, right-clicking an annotation records it without replacing
  PDF++'s native menu; command-palette actions edit or delete it. The
  disposable coexistence test covers note edit/delete/undo, highlight editing,
  and clearing the target when an empty page area is clicked.
- Focused validation: 27 commons tests, typecheck, targeted normal/community
  lint and Poppler pixel checks; 63 HTML++ tests, typecheck and targeted
  normal/community lint; 32 disposable Obsidian tests covering previews,
  recovery, PDF++ coexistence, multiple views and annotations. A blue square
  regression failed before the palette fix and passed afterward.
- In five additional history repetitions, one emitted PDF.js `Worker was
  terminated` despite correct persisted bytes. Twenty later instrumented
  repetitions and a same-session 20-cycle undo/redo probe passed without
  capturing its origin; temporary diagnostics were removed. The intermittent
  lifecycle issue is not resolved.
- HTML++ artifact: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`,
  SHA-256 `7dc2efcb33a226c7a08a7a85163ea8b892be0370acb996c457dc674ed7fd592f`.
  Full commons/consumer gates await user verification per `AGENTS.md`.
  User verification, macOS/Linux, power-loss, sync-client and broad
  interoperability testing remain open. Use disposable PDFs only.

## 2026-12-18 — Stage 13.6 initial writer implementation

- Added a shared `commons/pdf/direct-edit` Cantoo boundary for incremental
  highlight, square and text-note creation, contents editing and deletion,
  plus an initial, not production-proven preflight.
- HTML++ exposes opt-in desktop direct editing, creates direct highlights,
  rectangles and notes, deletes saved PDF annotations, stages each save,
  hashes the source before rename, retries Windows locks and offers Save As
  after an external conflict.
- Validation: Commons `npm run check` passed with 983 tests; HTML++
  `npm run build` passed with 321 unit tests; HTML++ `npm run test:browser`
  passed 209 browser tests. The desktop writer artifact
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` contains the
  `pdfDirectEditing` fingerprint.
- The validation above preceded the undo changes. It does not establish
  direct-edit safety or completion of the stage.

## 2026-12-18 — Stage 13.5 feasibility decision

- **Go for opt-in direct editing on desktop.** The user approved editing the
  PDF in place, as PDF++ does, with Cantoo plus two guards: a staged
  temporary file renamed over the original, and a hash check that refuses
  to save over an external change (Save As instead). Mobile is out of
  scope. Stage 13.6 is approved but not started; no plugin, vault, user PDF
  or dependency manifest changed.
- Cantoo generated new highlight and square
  appearances without WASM; edits retained IDs and paint, and deleted marks
  disappeared. Rotated two-line highlights preserved the text and gap.
  Prior disposable PDF++ navigation retained the existing link. Arbitrary
  appearance regeneration can erase artwork; leave foreign appearances
  untouched.
- The public low-level PDFium binding also passed incremental annotation
  CRUD on xref tables and streams; the high-level save rewrites. The
  comparison is runnable with PDF.js, MuPDF and Poppler. The sampled
  unsupported-document refusals are not a production preflight.
- The 13-case Windows in-place experiment showed a plain overwrite killed
  mid-write truncates the PDF, while the staged save always leaves the old
  or new file, refuses after external changes, and retries Windows `EPERM`
  locks (rename fails while any process holds the PDF open). An external
  write between the final check and the rename is still lost. The earlier
  eight-case copy test backs the Save As path. Power-loss durability,
  macOS and Obsidian integration are untested.
- Both reproducible commands and the full tradeoffs are in
  [WRITER-COMPARISON.md](pdf-annotator/WRITER-COMPARISON.md). Research changes
  are local on `commons-adoption`; no application build or consumer sweep.

## 2026-12-18 — Share HTML++ highlight actions and link formats

- Commons exposes a saved-highlight action target for native PDF annotations
  and painted backlink regions, and reads indexed PDF selection text for copying.
  HTML++ uses a shared action toolbar, context menu, and link-format control
  in HTML and stock PDF views. Pointer and color-swatch modes offer highlight
  actions; Note takes priority over them and reports unsupported PDF writes.
- PDF keeps Page/View/Area links and clipboard/Markdown-note output. HTML
  keeps after-save automation, attached notes, cleanup, and undo. PDF++
  retains ownership of its own toolbar and highlight actions.
- The stock PDF wheel regression still reports zero selection-palette scans.
  In the broader disposable run, three preview cases reached their visual
  assertions but failed on PDF.js's `injectLinkAnnotations` render-order error.
  Main-vault and pop-out confirmation remain pending.
- The user accepted this checkpoint for now. The full Commons check passed
  (981 tests). Each inventory build/check passed across the suite run and
  the targeted Steady Links rerun (1,322 tests) after updating its test
  fixtures for the shared workspace and PDF navigation contracts. HTML++
  passed 321 unit tests, 209 browser tests, and 12 repeated focused disposable
  checks. The inventory wrapper reached the last project's PASS before timing
  out; it did not produce a clean aggregate exit.
- Start Stage 13.5 from [the next-session prompt](NEXT-SESSION.md). Do not
  enable PDF writing in the plugin until the separate Stage 13.6 approval.

## 2026-12-18 — Scale linked marks and share reverse previews

- HTML and PDF pass reader zoom into the same bracket CSS. HTML retains
  inverse coordinate compensation; PDF uses viewer scale during its existing
  deferred paint, with no additional scroll work.
- The reported page-8 PDF link resolves to a native highlight with a second
  yellow HTML++ overlay. Native-highlight backlinks now keep their hit area
  and mark without repainting the fill. Selection links still use their
  configured tint.
- HTML and PDF route Ctrl/Cmd pointer hover to the same native Markdown
  preview, with shared header, focused link, and Escape dismissal. If native
  Page Preview omits the reference from a long note, HTML++ renders the note
  with Obsidian's Markdown renderer and centers the exact occurrence.
- Verified zoom ratios, popup behavior and tint in four focused disposable
  cases; all 26 disposable preview-suite cases passed. Also passed 321
  HTML++ unit tests, 209 browser tests and 64 focused Commons tests.
  Full Commons/consumer gates and confirmation after reloading Main remain
  pending. The earlier broad PDF arrival-flash and PDF++ timeout checks were
  not rerun in this stage.

## 2026-12-18 — Linked-mark visibility and backlink preview

- `commons/links` now shares both the visibility class update and the larger
  two-tone bracket across HTML and PDF. HTML maps measured client geometry
  through reader zoom; the PDF toolbar now exposes the same persisted toggle.
  Existing explicit reveal-key settings are retained; unset settings use Alt.
  No scroll listener was added for marks. Plain PDF page/offset links still
  have no highlight fragment to mark.
- HTML backlink previews keep native Markdown rendering and share the preview
  path header, open button, scoped centering, and target outline primitives.
  The outline is attached next to the marked link so nested scrolling moves
  them together. Native Markdown content is not run through PDF/HTML zoom.
- Verified the HTML++ production bundle, 321 unit tests, 209 headless browser
  tests, and the disposable Ctrl-hover and stock PDF zoom/mark regressions.
  Commons: 29 focused tests, typecheck and changed-source lint passed. The
  combined disposable run had 25 passes; the stock PDF arrival-flash fade
  assertion failed and the PDF++-enabled case timed out. Neither is a green
  integration result. No Main vault changes or reload. The full Commons gate
  and consumer sweep remain deferred pending user review.

## 2026-12-18 — Align HTML/PDF linked-highlight gestures

- `commons/links.resolveLinkedHighlightInteraction` is the pure decision table
  for saved-highlight click, double-click and context-menu gestures.
- HTML++ uses the table for native highlights and backlink ranges. A double-click
  on a saved, unlinked highlight while highlight mode is armed opens its actions
  instead of creating a duplicate. Hidden annotations no longer open their
  linked note on double-click. Placement and cleanup tools retain priority.
- PDF backlink overlays now activate only on double-click; right-click is left
  to the PDF viewer's native menu. Both surfaces use the shared decision table.
- The HTML++ marks toggle moves into the responsive "More" menu when the toolbar
  is narrow, instead of causing horizontal overflow.
- Validation: Commons interaction/PDF tests (17), typecheck and source lint;
  HTML++ build (321 unit tests), headless browser suite (206 tests), and bundle
  fingerprint verification. Commons full check and other consumer checks remain
  pending user review.

## 2026-12-18 — Linked-highlight marks and Ctrl peek

- `commons/links` adds `linkedMarkCss(visibleWhen)` and `createLinkedMark`: a
  5 px hairline corner bracket at the top-right of a linked highlight's final
  fragment, inked as a darker mix of the highlight color. Marks are hidden by
  default; `commons-linked-marks-shown` (persistent) or
  `commons-linked-marks-revealed` (held key) on an ancestor shows them, so
  toggling never repaints.
- PDF overlay backlinks paint one mark per subpath as a sibling of the
  translucent spans (style version 2). HTML++ paints its own marks in a
  `[data-hpp-ui]` shadow layer in document coordinates (no scroll repaint),
  because `::highlight` cannot carry pseudo-elements.
- `commons/keyboard` adds `trackModifierHold`: bare Mod (Ctrl/Cmd) held about
  250 ms reports a hold; any other key, wheel, pointerdown, blur or hidden
  visibility cancels, and `preventDefault` is never called. `Alt` is also
  supported. HTML++ setting `linkedMarkPeekKey` chooses Ctrl/Cmd (default:
  matches Ctrl-hover page previews and avoids Alt-drag), Alt, or off; both keys
  are tracked so changing the setting needs no re-registration.
- No separate reactive backlink-set helper: PDF and HTML already derive linked
  subpaths from `collectLinkOccurrences` and repaint on `metadataCache`
  `changed`/`resolved`; a third subscription layer would duplicate that.
- Toggle scope is the persistent plugin setting (command, toolbar button and
  settings tab), shared by PDF and HTML, not per view.
- Limitation: HTML marks inside internally scrolling snapshot elements are not
  repositioned on that element's scroll. Without `ResizeObserver` (jsdom) the
  layer skips reflow tracking.
- Validation: Commons `npm run check` (975 tests); HTML++ `npm run build`
  (319 tests); Steady Links rebundled. Consumer sweep still pending.
- Tests: `linked-marks`, `pdf-backlink` (Commons); `view/linked-marks`,
  `main` peek-key test (HTML++).

## 2026-12-18 — Undimmed page/offset previews with a landing marker

- Page and offset (`#page=N&offset=…`) PDF previews no longer dim highlights:
  there is no single target highlight, so `applySpotlight` clears the spotlight
  class, inline opacity and context-dim spans. Selection, rect and annotation
  targets still spotlight.
- `findPdfPreviewTarget` now returns `landing`, the linked line as a fraction of
  page height (0 for a plain page link). `paintPdfLandingMarker` draws
  `.commons-pdf-landing-marker` (accent line, tab and short wash) at a
  percentage `top`, so zoom needs no geometry reads. Style version 5.
- Following an offset link now shows the same marker, fading after about 2 s
  (`flashPdfLandingMarker`, safety timer 2.5 s). Following a plain `#page=N`
  link keeps Obsidian's native scroll; once that page is current and rendered,
  the same fading marker appears at the page top (quietly abandoned after
  about 6 s if the page never lands). In-file plain page jumps are marked too.
- HTML++ shares one "open the linking note / choose among several" helper
  (`openOrChooseMarkdownReference`) for PDF activation, HTML double-click (now
  also when highlight mode is armed) and a new HTML highlight context-menu item,
  "Open linking note".
- Tests: `pdf-offset-preview`, `pdf-subpath` (Commons); `navigation`,
  `editor-controls` (HTML++). Pending: user check in Main, full gates.

## 2026-12-18 — Centralize community-plugin lookup

- Added `getCommunityPlugin(app, id)` to `src/internals.ts` so the private
  plugin registry is read in one guarded place. `getFilePageColor` uses it, and
  the new `commons/pdf` export `isPdfPlusLoaded(app)` replaces HTML++'s two
  inline `app.plugins.plugins['pdf-plus']` casts.
- HTML++ `getFullCapturePath` now uses the public `FileSystemAdapter` type
  instead of a structural cast; behavior is unchanged on desktop.
- Kept ordinary-link tab reuse (`registerOpenLinkReuse`) by user decision: it
  prevents a second tab for an already-open HTML snapshot.
- Validation: Commons typecheck, lint and color/guardrails/bundle tests (33);
  HTML++ typecheck, lint, community-review lint and main/capture tests (53).
  HTML++ bundle rebuilt and fingerprinted. Consumer sweep still user-gated.

## 2026-12-18 — One owner for a PDF hover preview

- User confirmed HTML scrolling and note tracking. In Main, holding Ctrl
  with the caret in a Markdown PDF link sometimes showed the path twice and
  felt slower. A disposable repro opens a keyboard peek, then moves the
  pointer onto the same link while Ctrl is held. A trusted hover reaches the
  same popover, which previously gained a second Commons path row.
- The shared PDF enhancer now claims the popover root across plugin bundles.
  A keyboard peek takes precedence; a mouse hover cannot add a second
  controller or title. Ordinary reading hover and pinning still work.
- The disposable regression failed with two visible Commons headers before
  the change and passes after it with and without Steady Links. Nine focused
  disposable preview cases and 54 shared unit tests passed. Rebuilt and
  fingerprinted both consumers' bundles. Main latency remains unmeasured;
  the full stage gates are still pending.
- Prefer the public `HoverParent.hoverPopover` and `HoverPopover.hoverEl`
  fields. Keep PDF.js discovery, native embed/navigation patches and popover
  focus hooks in the compatibility layer; native rendering alone does not
  expose the controls the enhanced preview uses.

## 2026-12-18 — Reduce HTML snapshot scroll work and share backlink enumeration

- The user confirmed the PDF page-1 reversal now feels fast after scoping the
  `::selection` rule away from `:has()`. HTML snapshot note-margin updates now
  coalesce scroll/resize/resize-observer signals into one iframe animation
  frame, skip note work when no margin exists, and avoid refreshing tint,
  tooltips and focus outlines on each scroll. Native note reflow measures all
  anchor/panel rectangles before writing any positions.
- HTML snapshot backlinks and PDF backlinks now share
  `commons/links.collectLinkOccurrences`: cached links/embeds are ordered once,
  resolved once and counted by duplicate occurrence in linear passes instead
  of repeated per-link filters. PDF-specific subpath/status handling remains
  in the PDF module.
- Focused HTML++ tests: 55 passed across main, native notes, annotation embeds,
  hover previews and snapshot gestures; typecheck passed. Focused commons tests:
  20 passed across link occurrences, PDF backlinks and guardrails; typecheck
  and source lint passed. The HTML++ production bundle was rebuilt in its
  original checkout. Full gates and a Main HTML snapshot performance check
  await user review.
- The wheel listener was inspected: ordinary scrolling only takes the fast
  modifier checks and remains uncancelled; a non-passive listener is needed
  for Ctrl-wheel zoom and Shift-wheel panning. A disposable PDF experiment
  confirmed CSS Highlight API paints PDF text-layer ranges, but replacing the
  current PDF spans would alter overlap ordering and activation hit-testing;
  no production switch was made.

## 2026-12-18 — Remove the `:has()` text-layer selection rule (HTML++)

- Remaining symptom: after spinning from page 10 to page 1, scrolling back
  down took about 1 s to start. This was Main-only; the disposable harness
  started moving in 36–77 ms with HTML++ on and off.
- Main Long Animation Frame entries showed stalls of 2.5–3.2 s with no
  script of 5 ms or more. All the time came before `renderStart`. The stalls
  appeared only with HTML++ enabled. Backlink `mix-blend-mode` was ruled out.
- A CPU profile of the user's scroll showed 3.2 s in `getBoundingClientRect`
  called from PDF.js `_appendElement` → `moveElementInDOM` →
  `_compareElementPositions`. That is, PDF.js forces a style/layout for each
  node it places in a text layer.
- Benchmark in Main (append one node to a text layer, then force layout):
  about 110 ms per call with HTML++'s stylesheet, about 9 ms with it
  disabled. Deleting rules one at a time isolated
  `.view-content:has(> .hpp-pdf-toolbar) .textLayer ::selection`; without it,
  the call takes about 4 ms.
- Fix (HTML++): `mountPdfToolbar` adds `hpp-pdf-toolbar-host` to its host and
  removes it on destroy. The rule became
  `.hpp-pdf-toolbar-host .textLayer ::selection`. Main now measures 4–5 ms,
  and the selection colour still resolves.
- Regression: `tests/main.test.ts` checks the host class lifecycle and that
  no `.textLayer` selector in `styles.css` uses `:has()`. Both failed before
  the fix.
- Lesson: do not put `:has()` on an ancestor of PDF.js text layers; use a
  class toggled by the owner.

## 2026-12-18 — Defer PDF backlink painting while scrolling

- A read-only Main probe found backlink marks concentrated on page 10 (33) and
  page 2 (13), matching where the user feels lag ("starts around page 10, worst
  from page 2 to page 1"). Main's backlinks also include annotation targets on
  pages 3, 6–9, 21 and 23; resolving those measures every text span on the page.
- Commons `installPdfBacklinkHighlights` repainted each page 16 ms after every
  PDF.js render mutation, even mid-scroll, and appended each highlight before
  measuring the next backlink, forcing one synchronous layout per backlink.
  It now waits until the PDF container has been scroll-idle for 150 ms, then
  measures all backlinks on the dirty pages before any DOM write. The overlay
  origin is taken from the page box (with CSS-transform scaling) instead of
  the freshly appended layer.
- New `tests/pdf-backlink.test.ts` cases failed before the change (18 page
  lookups during scrolling; two layout reads after writes) and pass after.
  A disposable geometry probe matched the selection within 0.002 px at default
  and 1.5x/90-degree views. `pdf-backlink-lifecycle` passes; both
  `pdf-backlink-paint` cases fail on the old and new code at the same
  pre-existing glyph-wash and flash-fade assertions.
- Disposable page-20-to-1 wheel runs with Main's backlink subpaths did not
  reproduce Main's stutter in any arm; first-pass long-task totals were stock
  51 ms, old 161 ms, new 51 ms (one run each, weak evidence). HTML++ `main.js`
  SHA-256 `b12d394eceba92b3dbc83a08082ebcaa34a8e7fa0ad70ffcac665c26f1928cc8`.
  Awaiting the user's Main check; if lag remains, take a screenshot-free Main
  Performance trace of the page-20-to-1 return. Full gates still pending.

## 2026-12-18 — Residual stutter on the upward scroll

- In Main the user reports a substantial improvement with the new bundle, but
  a fast return from page 20 starts lagging around page 10 and is worst between
  pages 2 and 1. A read-only probe confirmed the new palette handler is
  loaded, only one PDF tab is open, the native TOC is open, and PDF++ is not
  loaded. Main has Steady Links, 46 enabled community plugins in total and
  29 CSS snippets. It had visible backlink marks on pages 2–10, not page 1.
- A fresh disposable comparison used the supplied PDF, the TOC, a near-Main
  viewport and DPR, a fixed PDF zoom, synthetic marks on the affected pages,
  and Steady Links in both arms. Two runs per arm reached the same scroll
  positions through all three segments. The last wheel move took 66–202 ms
  without HTML++ and 69–79 ms with it. The middle segment varied in both
  directions; the reported page-1 stall did not reproduce. An earlier
  HTML++-only comparison with the selection rule present and removed did not
  show a consistent win from removing that rule.
- No additional source change or Main settings change. Next collect a
  screenshot-free Main Performance trace of the fast return from page 20
  with HTML++ on; examine delayed wheel events and long-task initiator
  stacks before choosing a plugin, stylesheet, or PDF.js control.

## 2026-12-18 — Remove PDF selection cleanup from the idle scroll path

- HTML++ now tracks its selection palette by owning document. Wheel and
  scroll skip cleanup entirely when there is no live or pending selection;
  when there is, cleanup removes the tracked element without a document scan.
  The wheel listener is explicitly passive. PDF.js, the selection stylesheet,
  the native sidebar and backlink rendering are unchanged.
- The disposable wheel regression reached the same scroll distance and found
  six document searches before the change and zero afterward. It also exercised
  opening the selection palette by mouse drag and dismissing it by wheel.
  Cached selection copying passed. The existing pop-out keyboard case failed
  while reopening the palette before the wheel step, on both the old and new
  bundles; it is not a green check.
- On the supplied PDF in fresh disposable Obsidian 1.15.0 profiles (HTML++ as
  the only community plugin, no Main theme or notes), 18 real wheel events
  scrolled 15,300 px in every run. Median time through the final rendered-page
  check was 1.58 s stock and 1.70 s with the new HTML++ bundle (three runs each).
  The longest reported task was 53 ms stock and 73 ms with HTML++; no
  multi-second stall reproduced. One pre-change pair settled in 1.45 s stock
  and 1.92 s with HTML++; the sample is too small to attribute the timing gap
  to the patch. The toolbar mutation observer took under 1 ms of callback
  time per HTML++ run; the shared backlinks observer took 5–9 ms in these
  profiles. These observations cannot rule out costs specific to Main.
- Verified HTML++ `main.js` in its original checkout, SHA-256
  `609dd2ab700aedf95228b7de0c49f68f336c342b21d6cd43101e6680b1dc8615`.
  No plugin was reloaded in Main. If the stutter remains, compare cold
  HTML++-on/off wheel traces in Main with the same starting page and zoom.
  Capture the initiator of the longest timer and the wheel input delay rather
  than inferring causality from a matching CSS selector. Full gates still
  await user review.

## 2026-12-18 — Stage 13.4 consumer checkpoints

- At the user's request to commit everything, HTML++ was committed as
  `7fd928e6e54c` and Steady Links as `0b64e954b54a`, both on
  `commons-adoption`. The Commons source checkpoint is `ab08961`.
- These are local checkpoints, not a claim that scrolling is fixed or the
  full review gates passed. No repository was pushed. See
  [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md) for the
  next investigation and the remaining user-review gate.

## 2026-12-18 — Scrolling still laggy; checkpoint requested

- The user reports that scrolling remains laggy despite the inconclusive
  style-rule comparison below. Do not treat the temporary improvement as a
  fix. The requested checkpoint commit covers this Commons checkout only;
  HTML++ and Steady Links still contain separate uncommitted Stage 13.4 work.
- Resume with [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md):
  it records the exact PDF, the real/test mismatch, results, uncertainties,
  possible next investigations and the review gate. Full validation and
  publication were not authorized by the checkpoint request.

## 2026-12-18 — Duplicate tabs and missing keyboard-arrival highlight

- The user reports preview speed is now much better, but Ctrl+Enter then Enter
  for the supplied blue selection briefly flashes and leaves no visible mark.
  A read-only Main screenshot showed the target unhighlighted while other marks
  were visible. A subsequent live probe and the saved enabled-plugin list
  showed HTML++ was disabled at that time; that explains this observation, but
  does not establish its state during the original report. The user enabled
  HTML++, returned to page 10, and reran the read-only probe: it found one
  matching indexed link and a blue overlay at the target, visible with opacity
  0.32. After restarting Obsidian and repeating Ctrl+Enter then Enter, the user
  confirmed that the blue highlight remains visible. This does not establish
  why it disappeared originally. Main reports Obsidian 1.15.1; the isolated
  harness reports 1.15.0.
- The user reports scrolling is still laggy after restart. Main's DevTools
  showed HTML++ timer handlers taking 482 and 651 ms, forced reflows of 472 and
  635 ms, and wheel events delayed over two seconds by a busy main thread.
  A screenshot-free 80-second Performance recording during user scrolling
  attributed 11.37 seconds of active time to style recalculation; the
  heaviest `getBoundingClientRect` stack ran through PDF.js
  `_compareElementPositions`, `binarySearchFirstItem`, `moveElementInDOM`,
  and `_appendElement`. This is evidence of expensive PDF.js element ordering,
  not proof of which stylesheet or plugin caused the recalculation. In a second
  trace, HTML++'s `.view-content:has(> .hpp-pdf-toolbar) .textLayer ::selection`
  matched 3,516 of 3,587 recorded invalidations; matching an invalidated node
  does not prove that the selector caused the invalidation.
- A headless synthetic DOM comparison showed no consistent timing difference
  between that selector, a sibling selector and no rule. A separate disposable
  real-PDF comparison with the rule present, removed from CSSOM, and HTML++
  disabled reported 98, 100 and 95 ms of style recalculation respectively.
  Each scrolled from page 9 to 18 with the verified HTML++ bundle; this 1.15.0
  hidden harness did not reproduce Main's seconds-long recalculation. These
  controls do not establish the result in Main or justify a speculative fix.
- In Main, the user temporarily disabled that one selection rule through
  CSSOM and reported much faster scrolling; after restoring it and scrolling
  again, they reported scrolling was still fast. Both console outcomes were
  observed and the rule was restored. Warmed pages or other timing differences
  remain possible, so this is not evidence that the rule caused the lag.
  DevTools screenshot capture and selector-stat settings were restored.
- A second disposable comparison also loaded PDF++ 0.40.31 and Steady Links.
  Its initial page-nine wait failed because PDF++ opened page one; a bounded
  probe established that condition. Explicitly selecting page nine allowed the
  two comparisons to scroll to page 11: style recalculation was 143 ms with
  HTML++ enabled versus 122 ms disabled, without console errors. This also did
  not reproduce Main's delay. All disposable runs used synthetic notes and
  isolated profiles; they did not reproduce the user's complete plugin/theme
  environment.
- The final vault audit completed successfully: only the user-authorized
  community-plugin enablement differed from the pre-observation snapshot.
  No new runtime change was made for scrolling. Since the lag persists, compare
  equivalent cold page loads with and without the candidate rule; warmed pages
  cannot distinguish it from the PDF.js/render-cache hypothesis.
- The same keyboard path with the supplied PDF, Steady Links and PDF++ 0.40.31
  in an isolated profile yields a correctly positioned blue backlink after the
  flash with one and four PDF tabs. This establishes DOM geometry/style there,
  not painted pixels or Main's outcome. It is not a fix for the reported loss.
- The user suspected multiple open copies. Instrumented activation of four PDF
  tabs showed one `getPageView` lookup in each of the three inactive copies.
  `active-leaf-change` formerly called `refreshAll`, rebuilding all PDF overlays.
  It now refreshes only the newly activated PDF; `layout-change`, metadata and
  vault invalidations still refresh all, preserving other visible panes. After
  the change, the same probe observed zero lookups in inactive copies. This
  proves the unnecessary work is removed, not that it caused the earlier lag.
  No warning or automatic tab closing was added.
- Two focused regressions were verified failing specifically before the change:
  switching to Markdown must not repaint a PDF, and activating one duplicate
  must not rescan another. `tests/pdf-backlink.test.ts`: 8 passed; Commons
  typecheck and changed-file normal/community lint passed.
- HTML++ fast bundle: `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`,
  SHA-256 `e836159881ee3b0d7b9632637026cac4ade2c2abe4353ad5c8bc11c94c191eb8`.
  Its compiled active-leaf callback was inspected. Steady Links' artifact is
  unchanged. The three required preview specs plus two disposable probes ran:
  24 passed, one failed on `Transport destroyed`; its focused rerun passed,
  but the combined run is not green. The earlier unequal-width arrival case's
  intermittent PDF.js error also remains unresolved. Full gates and publication
  remain explicitly review-gated.

## 2026-12-18 — Measured PDF repaint and arrival repair; review still open

- Used a local copy of the explicitly supplied 101-page PDF in the disposable
  Obsidian 1.15.0 harness, with synthetic notes containing the supplied subpaths.
  The original PDF hash remained unchanged. No personal settings were imported.
  The harness used its normal hidden desktop and anti-throttling flags.
- Backlink discovery caching did not address repeated geometry work: unrelated
  page/sidebar mutations still destroyed every saved-highlight layer. Repaint now
  coalesces affected pages only, retains other pages' layers and avoids retaining
  canceled timer closures. The same three-reference wheel probe fell from 601
  mutation records to 276; sampled plugin Range geometry work fell from 23 CPU
  samples to 2. Frame times varied enough that this is not proof of smooth Main
  scrolling or of eliminating the reported multi-second preview delay.
- Reproduced the two-step written-annotation visit from a reading preview.
  The hidden destination retained its old page-width scale; delayed activation
  resize changed it after centering, removing the flash. This PDF also has
  slightly unequal page widths. Preparation now waits for a visible container,
  loads/selects the target page without scrolling, then recalculates its preset.
  The exact-PDF frame probe retained one centered arrival through the later
  resize. Flash duration is two seconds: 1.4 seconds held, then a 0.6-second fade.
- Enhanced previews temporarily suppress the native annotation highlight and
  its competing delayed scroll. Disposal restores the original method without
  overwriting a later patch. Native behavior outside these previews is unchanged.
- Why Stage 11 did not catch this: its uniform small PDF and source-link/final
  geometry assertions did not cover a hidden, differently sized destination
  opened from a native written-annotation preview, or assert sustained painted
  opacity. The new synthetic three-page regression uses unequal widths, the
  reading-preview Open button and frame-by-frame geometry/opacity. Its geometry
  assertions and the related unit regressions failed before the repairs.
- Final library commands: 72 tests pass across `pdf-backlink`, `pdf-subpath`,
  `pdf-offset-preview` and `guardrails`; Commons typecheck and changed-runtime
  normal/community lint pass. Both consumer typechecks and fast bundles pass.
  All 23 cases in the three required preview specs pass. Do not describe the
  whole focused batch as green: the new arrival case intermittently logs
  PDF.js `injectLinkAnnotations` before render, despite passing its arrival and
  duration assertions. The same error reproduced with unified preview disabled
  (one of three native-preview controls). It remains visible in the test result;
  no console-error filter was added. A speculative native-zoom alternative did
  not fix it and was removed.
- Exact-PDF probes with HTML++ and Steady Links: reading selection preview
  about 1.45 seconds, fresh source-keyboard preview about 1.43 seconds; TOC reveal
  selects a native entry. Thumbnail clicks completed in 460/386 ms, but those
  pages were already partially rendered; this is not a cold-cache comparison.
  The disabled-plugin diagnostic collected scrolling metrics, then failed
  to find its expected sidebar menu. That driver failure leaves the stock
  thumbnail comparison incomplete; it is not evidence of a stock product bug.
  The temporary probe is removed from the checkout, retained in session storage.
  The cleaned permanent arrival regression still fails its console assertion;
  geometry/duration assertions pass. This does not reproduce the user's
  5-6-second Main preview. The attempted read-only `vault=Main` CLI probe could not connect;
  do not infer the live app's artifact, version or configuration from the
  disposable instance. The vault audit reported zero changes; its command
  runner timed out after printing that report.
- Verified artifacts: HTML++ `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`
  SHA-256 `753a5328c18e8bdef5e7fe508bfe67dfeed1c12efc47b77710d97fdc24886221`;
  Steady Links `C:\Users\scott\repos\obsidian-steady-links\main.js`
  SHA-256 `1ac22ec541aa89eecea34ae43cbf05b21f9198bd8e140d355ed6c3d8fffb1598`.
  Both contain the preview-ownership fingerprint. All three original checkouts
  remain on `commons-adoption`, uncommitted; none was published or reloaded in
  Main during this investigation. Full Commons/consumer/build/browser gates and
  publication still require user review. Stage 13.4 is not fully verified.

## 2026-12-18 — Real-PDF feedback: navigation, repaint and contextual dimming

- PDF backlink repaint mutations now debounce with a 16 ms quiet timer instead
  of scheduling every observer delivery; discovery remains cached until metadata
  or vault changes invalidate it.
- PDF/keyboard preview hold time is provider-specific: PDF previews open after
  150 ms rather than the shared 400 ms markdown hold.
- Selection, annotation and rectangle navigation now flashes on the first
  ready target instead of waiting for two identical geometry samples.
- Preview page and offset targets dim contextual native/PDF++ highlights.
  Selection previews dim every contextual annotation and use a page-local
  grayscale/saturation backdrop; annotation previews preserve the target and dim
  neighbors. The painted-pixel app regressions pass.
- The stock synthetic invalid-page assignment was removed; 100 Commons focused
  tests and both plugin typechecks pass. HTML++ and Steady Links bundles were
  rebuilt and reloaded. Full gates remain pending real-vault review.

## 2026-12-18 — Stage 13.4 feedback repairs: menu, contrast and PDF refresh cost

- PDF toolbar headings now use Obsidian label menu items, so `Links` and
  `Link format` render as headings with subordinate actions properly indented.
- Saved PDF backlink highlights use 32% opacity instead of 16%, with a stronger
  selection-preview fill; the PDF++ paint regression passes and keeps text readable.
- Backlink discovery is cached per PDF path between metadata/PDF mutations;
  metadata, layout, vault rename/delete and resolved events invalidate the cache.
- PDF preview setup now starts from the requested page only when that page exists,
  avoiding an invalid page-count jump in synthetic and stock PDF paths.
- Verified targeted gates: Commons PDF backlink tests 7/7, HTML++ unit tests
  44/44, both consumer typechecks, 26 of 29 combined disposable app cases and
  the 3 affected reruns pass. Full Commons/consumer gates and HTML++ full build
  remain pending user review; no commit or publication occurred.

## 2026-12-18 — Stage 13.4 native toolbar, arrival and preview paint repairs

- HTML++ now uses one native thumbnails/TOC sidebar and one toolbar row.
  Shared HTML annotation controls sit beside native sidebar/page controls;
  native magnifying-glass zoom controls remain at the end. Page/View actions
  and format presets share the Links menu. TOC rows navigate normally;
  their context menu outputs an exact destination through Note/Copy mode.
  Reveal chooses and expands the nearest chapter, including before the first
  TOC entry. Native annotation Copy now obeys the selected link format.
- Colored text selections remain visible after output. Justified text uses a
  continuous contour; late preview layout recenters/refits rectangle targets
  unless the user has positioned the preview. Rectangle embeds accept native
  image sizing, for example `![[sample.pdf#page=2&rect=60,180,540,420|240]]`.
  The disposable regression verifies a 240-by-120 crop.
- Saved selection previews use their link color, suppress the stock yellow
  underpaint, and dim contextual native annotations even when the selection
  overlaps no annotation. Screenshot-pixel regressions verify pink rather
  than orange, preserved native target colors, and desaturated neighbors.
  A temporary disposable copy of the supplied PDF/link confirmed this paint
  path; source PDF/note hashes stayed unchanged. Derived context backlinks
  were not reproduced by that diagnostic. Temporary diagnostics were removed.
- Rich-link navigation prepares the target before centering/flashing instead
  of first running native page navigation. Cold views are hooked at creation
  and wait for PDF.js page creation. A trace caught negative viewport sizes
  immediately after reactivating a hidden PDF tab: preparation now waits for
  positive dimensions and resumes paused offscreen rendering. Rectangles wait
  for the resized page to render before flashing. New hidden-layout/paused
  regressions failed as expected before the fix. Warm annotation and cold
  selection scroll regressions exposed intermediate jumps; the position case
  is preservation coverage and also passed without its preparation optimization.
- Final focused validation (exit 0): Commons `vitest run` selected 12 PDF,
  geometry, preview, guardrail and workspace files (181 tests); HTML++
  `vitest run tests/main.test.ts tests/view/hover-preview.test.ts` (44 tests).
  The two-test link-format stewardship suite also passed, including the native
  rectangle-width example. Both typechecks and changed-runtime normal/community lint passed.
  The normal configured lint scope excludes the testing mock; an initial
  explicit ignored-file warning was corrected by selecting runtime files.
  No full build/check or consumer sweep was run.
- Disposable Playwright validation: the five rectangle/one-scroll/cold-open
  cases passed, followed by the remaining 36 cases across
  `pdf-toolbar-review`, `pdf-preview-paint`, `pdf-page-view-copy`,
  `pdf-backlink-paint`, `preview-zoom`, `pdf-annotation-link`, and
  `pdf-unified-preview`. Both commands exited 0; the latter includes all three
  required preview specs. The separate armed-color/pointer-palette regression
  also passed, for 42 final app cases in total. Earlier failed app runs are not passing evidence.
  The harness uses isolated synthetic vaults and disables background
  throttling; this does not establish real-vault or mobile acceptance.
- Verified production bundles (newer than their recorded build starts,
  readiness-error and colored-selection literal fingerprints present):
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, mtime
  `2026-12-18T06:54:16.077Z`, SHA-256
  `794b86dadaac3cdb3f9d78e415dfd200052034941a31c265d7ddcb6b000f2ed7`;
  `C:\Users\scott\repos\obsidian-steady-links\main.js`, mtime
  `2026-12-18T06:54:15.578Z`, SHA-256
  `078f2db38904c82fdfc85f2ecd4cfba33265a3ea3d48841c60d3de18e81116ed`.
- Commons and HTML++ retain uncommitted Stage 13.4 source/tests/docs and new
  source/test files; nothing is staged. Steady Links has no tracked changes,
  only its ignored rebuilt artifact. All remain on `commons-adoption`;
  nothing was committed, pushed or tagged. Reload HTML++ and Steady Links for
  user review before the full Commons, 12 impact-required consumer gates and
  HTML++ full build/browser suite. PDF-file writing remains deferred.
- Session transition: [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md)
  records the immediate user-review checklist, original checkout tips, dirty
  and untracked implementation, code entry points and validation-reuse limits.
  All three branches and both bundle hashes were rechecked for this handoff.
  Only documentation changed; no checks/builds were needlessly rerun, and no
  new publication or full-gate authorization was inferred.

## 2026-12-18 — Stage 13.4 second PDF review repairs

- View capture starts at the first partly visible page, not PDF.js's
  majority-visible current page. Preview and destination navigation restore
  the saved origin even when zoom is unchanged; hidden tabs wait for a viewport.
  Unified previews hide the native PDF sidebar and toolbar.
- HTML++ color buttons arm before selection and preserve the chosen color.
  Pointer mode offers the selection palette. Cached selections belong to a
  specific leaf/file; document switches, outside clicks and wheel scrolling
  dismiss them. A bounded event trace found passive PDF scrolling dismissed
  the focused pop-out palette; keyboard focus now survives that layout event.
  Both themes cover arrows, Enter, passive scroll and actual wheel dismissal.
  Temporary diagnostics were removed.
- Right-click or double-click a saved-link highlight to visit its source
  Markdown note. Existing source tabs are reused and the reference flashes;
  remove the saved link there to remove the derived PDF mark. PDF++ on/off
  app tests assert the original source leaf, visible flash and unchanged PDF.
- Focused Commons tests: 146 across nine files; the 56-test workspace file was
  rerun after correcting a test-only type comparison. HTML++: 44 unit tests.
  Both typechecks and changed-source normal/community lint passed.
  The three required preview specs plus page/view and backlink specs reported
  32 passed and persisted a passing Playwright result; the shell wrapper
  nevertheless timed out, so this is not a successful command-exit gate.
  The eight selected selection/popup app cases then passed with exit 0.
  Commands use `node node_modules/vitest/vitest.mjs run` with the workspace,
  workspace-link-reuse, pdf-view-link, pdf-outline, pdf-subpath, pdf-backlink,
  pdf-reading-preview, pdf-preview and guardrails test files; HTML++ selects
  `tests/main.test.ts` and `tests/view/hover-preview.test.ts`. App commands use
  `node node_modules/@playwright/test/cli.js test --config playwright.obsidian.config.ts`.
- Fast production bundles verified after final runtime edits:
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, built
  `2026-12-18T04:40:50.849Z`, SHA-256
  `cb58d8574c2bb9d4dfed1476a72cad3ded9695dc99838dc1b430b41c3c4b3c57`;
  `C:\Users\scott\repos\obsidian-steady-links\main.js`, built
  `2026-12-18T04:39:25.040Z`, SHA-256
  `d9956b7f279596d17f6ad05b3fa23fc6ff56ad0677a70fcb8ed51aa8176e538b`.
  Newer mtimes and changed toolbar/shared PDF string fingerprints were checked.
- All three original checkouts remain on `commons-adoption`. Commons and
  HTML++ have uncommitted Stage 13.4 source/tests/docs; Steady Links has only
  its ignored rebuilt artifact, no tracked edits. Nothing was committed/pushed.
  Reload HTML++ and Steady Links for real-app review. Full Commons,
  impact-selected 12 consumer gates and HTML++ build/browser suite remain
  gated on user verification. The isolated synthetic harness disables
  background throttling and does not prove the personal-vault outcome.

## 2026-12-17 — Stage 13.4 review repairs

- The Pages pane has a bounded, scrollable thumbnail column. The outline is a
  nested list: titles navigate to their XYZ destinations and separate buttons
  output links using the selected PDF output mode. The toolbar reuses HTML++
  controls and swatches, adds link format and zoom controls, and reports that
  PDF-file writing is required for Add note.
- Commons shares ordinary-link reuse and preview navigation for PDF and HTML:
  an existing target wins over the source leaf; explicit new-tab requests still
  open a new tab. Steady Links uses the same preview-session Enter/Mod+Enter
  policy. Focused disposable tests cover ordinary links, pinned Enter and a
  rectangle preview visit; the latter compares painted pixels before and after
  fading both with and without Steady Links.
- Commons focused tests passed (201 across nine files) and typecheck passed.
  Changed-source lint and community lint passed. HTML++ focused unit tests
  passed (44), as did typecheck and changed-source lint. Six disposable PDF
  cases passed against the rebuilt artifact. Two PDF++ 0.40.31 existing-tab
  hover-mode cases passed, including the deliberately unsupported
  hover-to-open mode. Other PDF++ interactions and pop-out link reuse remain
  unverified. The disposable harness disables background throttling; its
  results do not prove the real-vault outcome.
- Fast bundles were verified at
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` (SHA-256
  `80b4008e30588b8c7d275c928495a9d15d2f1b8f5f5407d4b3ddb52af54b7828`)
  and `C:\Users\scott\repos\obsidian-steady-links\main.js` (SHA-256
  `ea9e4caa6f4321f120e19bc534c1b94d9569deafa04cad52f0c8cff3c720a909`).
  An outline load now rejects a changed PDF; its regression fails without
  that guard.
  User review of the real toolbar and link behavior remains pending before full
  Commons and impact-required consumer gates, HTML++ full build and browser
  suite. No Stage 13.4 commit or push was made.

## 2026-12-17 — Stage 13.4 focused implementation checkpoint

- Commons maps PDF-space rectangle bounds through PDF.js viewport transforms
  and uses the available embed width when `width=` is absent. It also rounds
  captured rectangle coordinates to PDF++ precision, discovers page-only PDF
  backlinks, and resolves PDF outline destinations.
- Focused Commons PDF tests pass (86 across 9 files), the targeted guardrail
  test passes (9), and Commons typecheck plus changed-file lint pass. An
  unintended full Commons build/check ran before review and failed one
  guardrail (927/928 tests): the outline resolver's local `document` name
  matched the bare-global scan. Renaming it to `pdfDocument` fixed the targeted
  guardrail. The full gate was not rerun and is not green evidence.
- HTML++ lint, community-review lint and typecheck pass; `tests/main.test.ts`
  passes 34 tests. The two focused disposable PDF specs pass all 13 tests,
  including durable note insertion, output-mode exclusivity, outline menu,
  navigation-only thumbnails, PDF++ rectangle/crop parity, and rectangle-mode
  crosshair activation/reset.
- The fast HTML++ bundle was rebuilt and verified at
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js` (SHA-256
  `846745e465375cf6c1ba04f54afc70c134fd5a3ebe9c341d031c51c533a12cc2`);
  the fingerprint `PDF link output: write to note` is present.
- Stage 13.4 routes every PDF link action exclusively to clipboard or the
  cursor in the last open Markdown note and awaits the note save. It creates no
  note; PDF-file writes remain deferred. User review is pending before the
  full Commons and impact-required consumer gates, HTML++ full build and full
  browser suite. No Stage 13.4 commit, push or release was made. Virtualization,
  PDF++ selection coexistence and real-device mobile parity remain unverified.

## 2026-12-16 — Stage 13.3 desktop checkpoint accepted

- The user accepted the lighter PDF backlink highlight. The prior full gates
  predated the paint fix; after acceptance, commons `npm run check` passed 916
  tests, and impact-selected builds passed for Incremental Search (575 tests),
  Steady Links (1,322) and HTML++ (302). HTML++ browser tests passed 206; the
  final disposable preview/backlink run passed 26.
- The first parallel full run hit two five-second test timeouts in commons and
  HTML++; both full gates passed when rerun sequentially. The current HTML++
  bundle fingerprint is verified at
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256
  `83b24e23327b03abca7075c151bd6f8e42ef0267a5f9717a0c8f32ff5ff14203`.
  Incremental Search and Steady Links were rebuilt in their original checkouts.
- The accepted desktop checkpoint does not prove page virtualization, mobile
  parity or PDF++ selection coexistence in the disposable fixture. Keep those
  gaps visible when continuing with Stage 13.4. No commit, push or release was
  requested.

## 2026-12-17 — PDF backlink paint acceptance pending

- The user reported that highlighted text still looked washed out. A stronger
  painted-pixel regression reproduced the issue: dark glyphs brightened by
  about 48 luminance levels. The overlay now uses a lighter tint and layer-level
  multiply blending; the regression requires glyph brightening below 12.
- Focused commons PDF tests passed 60 cases, community lint for the changed
  source passed, and typecheck passed. The two backlink and three required
  preview disposable-app specs passed 26 cases with PDF++ on and off.
- The rebuilt HTML++ artifact is
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`, SHA-256
  `83b24e23327b03abca7075c151bd6f8e42ef0267a5f9717a0c8f32ff5ff14203`.
  The full checks recorded below predate this paint change. User verification
  of the same PDF highlight is pending before the full commons and consumer
  gates and Stage 13.3 completion.
- PDF++'s independent layer blocked text selection in the disposable fixture;
  virtualization and mobile parity also remain unverified. The PDF link
  note-output workflow and sidebar were deferred by the user to Stage 13.4;
  PDF-file writes remain separately deferred.

## 2026-12-16 — Stage 13.3 final interaction checks

- The user confirmed the original PDF highlight repairs work, and then
  confirmed both text selection over a highlight and the overlapping-source
  chooser work after the final interaction changes. The user indicated another
  prompt would follow; do not assume its contents or close outstanding feedback.
- Click-through overlays preserve stock PDF text selection. Double-clicking an
  overlapping highlight offers the existing HTML++-style source menu. A
  disposable test verifies both source occurrences, two simultaneous PDF
  views, link edits, source rename/deletion, and painted Incremental Search
  coexistence; zoom/rotation, plugin reload and unchanged PDF bytes are covered
  by the backlink paint test.
- With PDF++ 0.40.31 enabled, its own backlink layer intercepted text selection
  even with HTML++ disabled in the disposable fixture. Its layer was not
  modified; PDF++ selection coexistence remains an explicit limitation.
- Commons `npm run check` passed 916 tests; the three impact-selected consumer
  builds passed: Incremental Search 575, Steady Links 1,322 and HTML++ 302
  tests. HTML++ browser tests passed 206; the disposable preview/backlink suite
  passed 26. The verified HTML++ bundle SHA-256 is
  `59315d522161cdf6603c4aa2e36de3f1ac0819bc9943846c62d378dd8c8742f2`.
- The user chose to defer the PDF link note-output workflow and the PDF
  sidebar to Stage 13.4. PDF-file writes, tags, release and vault-link changes
  remain unauthorized.

## 2026-12-17 — Stage 13.3 PDF backlink rendering follow-up

- The user reported opaque, displaced backlink highlights, a missing arrival
  flash, and non-durable selection links. Double-clicking and duplicate links
  navigated to the correct Markdown occurrence.
- The user clarified that "not durable" means deleting the Markdown link also
  removes the PDF highlight. That is the current backlink-derived storage
  model, and the user confirmed that removing it with the last link is desired.
- Backlink paint is translucent and positioned relative to its actual overlay
  layer. The viewer observer starts before viewer readiness, ignores its own
  mutations, and removes its layer on disposal. Saved selections require indexed
  text geometry instead of guessing from PDF++'s transient `.selected` spans.
- Focused commons PDF tests passed 25 cases and typecheck passed. HTML++'s
  disposable Obsidian suite passed 25 cases, including stock and PDF++ 0.40.31
  checks of painted glyphs, alignment, PDF reopen, plugin reload, unchanged
  fixture bytes and the painted, fading arrival flash. The user's missing flash
  did not reproduce in this fixture; the actual user-session outcome remains
  unverified.
- The HTML++ artifact at `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`
  has SHA-256 `2c8cc8b350c80d0862bf76cf34cd5265d143cb1a7d35ee6c2b0c4c62f71dbdaa`.
  Full commons and consumer gates are deferred until user verification.
  Zoom/rotation, overlap, simultaneous views, selection interaction and
  broader lifecycle/coexistence still need evidence.

## 2026-12-16 — Stage 13.3 PDF backlink discovery foundation

- Commons now exports cached-Markdown backlink discovery and a dedicated PDF
  backlink overlay installer. Discovery preserves duplicate occurrences,
  source locations and unresolved or ambiguous target status; the overlay
  resolves each selection independently without relying on PDF++ transient
  `.selected` markup.
- HTML++ installs the overlay on PDF views and exposes source-note navigation
  for resolved backlinks. The first focused regressions cover duplicate
  occurrences and independent painted glyph coverage; lifecycle, coexistence
  and real-app acceptance remain open.

## 2026-12-16 — Stage 13.2 PDF selection copy workflow validated

- Commons now exports `capturePdfTextSelection` and
  `buildPdfSelectionSubpath`. Capture requires a connected native PDF text-layer
  item, keeps sparse `data-idx` IDs and character offsets, rejects stale or
  cross-page ranges, and emits `#page=&selection=&color=` subpaths.
- HTML++ reuses its existing copy presets and adds `{{page}}` and
  `{{selection}}` variables. Native PDF views without PDF++ get a fallback
  four-color copy palette and keyboard format menu; PDF++ keeps its existing
  palette coexistence. A command copies the active PDF selection. Clipboard
  denial, stale selections and missing/closed Markdown targets show visible
  notices; copying does not write PDF bytes or create an annotation.
- No PDF file writes or backlink rendering were added. Copy success explicitly
  distinguishes a copied link from a durable saved backlink, and existing
  HTML copy/auto-paste behavior is unchanged.
- User found that HTML++'s command-palette action lost the live browser
  selection, although the popup copy control worked. The command now consumes
  the last validated selection snapshot; the disposable regression clears the
  range, invokes the actual command-palette item and verifies the clipboard.
- Final validation passed: commons `npm run check` (70 test files, 912 tests),
  all three required consumer builds (Incremental Search 575 tests, Steady
  Links 1,322, HTML++ 302), HTML++ `npm run test:browser` (206 tests), and the
  seven disposable PDF-copy integration tests. These cover command-palette
  range collapse, clipboard denial, stale selections, closed auto-paste targets,
  light/dark pop-out keyboard use, and all six PDF++ output/navigation goldens.
- HTML++'s built `main.js` fingerprint was verified at
  `C:\Users\scott\repos\obsidian-html-plus-plus\main.js`. The user confirmed
  the command, popup copy, auto-paste and unchanged PDF in their earlier test.
  The agent did not open a real vault for validation. The user subsequently
  reported: "This passes my visual test." The report did not itemize window
  or theme coverage; mobile parity is not claimed.

## 2026-12-16 — Stage 13.1 desktop validation gate passed

- User acceptance: "All tests pass", followed by explicit confirmation that all
  of note 05 also passes; note 03 and note 04's ownership/settings combinations
  are accepted. This is real-session user evidence, including Watchword playback.
- `npm run check`: 909 commons tests plus lint, community-review lint and types.
  All 12 `inventory.mjs impact` consumer checks passed in their original
  `commons-adoption` checkouts. Counts: Next Tab Group 412; Saver 1,083;
  Watchword 761; Property Porter 272; File Palette 196; Incremental Search 575;
  Visible Cursor 166; Page Color 114; Steady Links 1,322; Multi Tab 25;
  template 4; HTML++ 301. HTML++ also runs its two README checks in `check`.
- Initial Steady Links/HTML++ full gates failed on missing workspace mock APIs.
  Added `MockWorkspace.getLeavesOfType`, completed the navigation fixture, and
  updated obsolete PDF++-suppression/search-fallback assertions to the tested
  coexistence/search behavior. The final commons, Steady Links and HTML++ full
  gates pass. Rechecked all ten other consumer unit suites after the mock edit;
  their unchanged lint/type/bundle results are reused, not rerun or invented.
- The HTML++ browser gate caught three real preservation failures: canonical
  highlight CSS inserted outside previews overrode saved reader colors.
  Restricting insertion to `snapshotPreview` fixes all three unchanged tests.
  The final full headless browser suites pass: HTML++ 206, Watchword 23.
  Final disposable preview/HTML arrival checks pass 26 cases, including all
  three mandatory preservation specs and class-only highlight color/fade checks.
  Earlier focused PDF/Watchword app evidence is reused for unchanged behavior.
- Original-checkout root bundle SHA-256: HTML++
  `0b7c5955fdd23328f2d9ff35e6030d5801e717cb0f2fe1be423c61aa95a41125`;
  Steady Links `c94dd52139facd215abf7fc35b907f30f99c37a4817b16ecdd65b10e76cbfa81`;
  Watchword `4b21d6287f062206708e5e9c51a37851ae51bc98d9f7cf85d976b3c85d7dbc0f`.
  The build outputs were verified against build start times. Test instances
  were isolated and cleaned up; no Main reload, settings or vault-link change
  was performed by the agent.
- Validated consumer source commits on `commons-adoption`: HTML++ `c0a1114`,
  Steady Links `a343a48`, Watchword `1d0ff62`. Use Git for the corresponding
  commons tip and current remote publication state.
- This closes the desktop checkpoint and prepares Stage 13.2. Real-device
  mobile coverage and the earlier non-reproducing PDF.js worker/injection
  errors remain explicit limitations, not fixed or silently waived gates.
  Preserve mobile behavior; do not claim parity or require it to block
  independent desktop copy-workflow work. Publication is on `commons-adoption`,
  without tags or dependency pinning. See
  [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md).

## Stage 13 follow-up: rectangle fit, highlight colors and player readiness (historical)

- Manual acceptance, 2026-12-16: the user reports all of notes 03 and 05 pass.
  This accepts rectangle fitting and keyboard embeds, HTML/PDF highlight
  colors/dimming and arrival flashes, and real Watchword timestamp playback.
  Note 04's ownership/settings combinations were already reported working.
  The full automated gate has not been requested or run.
- Rectangle popups now center within the actual client viewport, excluding
  borders and scrollbars. The old outer-box calculation clipped the right
  outline by about 4 px. Rectangle targets also report intersecting text sizes
  to the existing readable-zoom calculation; fitting the complete region still
  takes precedence. The scrollbar-centering and rectangle-font regressions
  failed before their respective repairs.
- Inline `width=300` changes embed magnification, not popup dimensions. Both
  popup variants now pass complete-outline visibility with PDF++ on and off.
  The manual rectangle note explains this distinction.
- HTML++ previews now install SingleFile's canonical highlight stylesheet when
  class-only highlights need it. Previous `<mark>` fixtures received browser
  default fill and concealed the missing stylesheet. The class-only blue
  regression failed first; decoded screenshot pixels now verify retained blue
  fill and visibly paler competing pink highlights. The PDF counterpart checks
  the target and neighboring yellow annotation pixels with PDF++ on and off.
- Annotation-link arrivals now participate in shared PDF navigation flashing,
  alongside selections and rectangles. Both PDF++ and stock click cases pass.
  Stock navigation can replace the source leaf; the test explicitly reopens
  its synthetic note rather than waiting on a nonexistent source editor.
- HTML click and keyboard-preview-to-open arrivals already passed without a
  flash-source change. Strengthened checks now require an enclosing, painted
  border whose pixels fade, not merely an animation object. The first version
  raced the real flash cleanup timer; retaining its animation handle corrected
  the test. The user has now confirmed the real-session cases in note 05 pass.
- Watchword now accepts first `onReady`/`initialDelivery` messages even when
  numerical playback information is unchanged, replaying pending seek/play.
  Two unit regressions failed first; all 25 player tests pass. Timestamp and
  screenshot keyboard journeys now require the synthetic iframe to receive a
  seek to 2:05 and playback, rather than only finding a player leaf. Removing
  just the readiness repair reproduced the screenshot failure at 0:00.
  The read-only live probe established pending seek/play and exhausted
  readiness polling, not which historical messages were delivered. The user's
  subsequent acceptance of note 05 supplies the real-service outcome.
- Updated the synthetic HTML, added a two-highlight PDF, and revised manual
  notes 03/05 with exact phrases, competing-highlight expectations, arrival
  flashing, and screenshot/timestamp pairing. Audit: four approved file changes,
  zero unapproved; note read-back confirms real paragraph breaks.
- Focused validation: 38 commons tests, commons/HTML++/Watchword typechecks and
  targeted runtime lint passed. The affected app run passed 22 non-HTML-arrival
  cases; its two HTML test-timing failures were corrected and both passed with
  all 23 required zoom/annotation/unified-preview preservation cases. No worker
  termination recurred in that run; the earlier intermittent error below is
  still unexplained. No full gates, broad browser suite, commits, pushes, tags,
  or Main plugin reloads were performed.
- Verified original-checkout bundles: HTML++ `dd6bc2086afe`, Steady Links
  `c94dd52139fa`, Watchword `4b21d6287f06` (SHA-256 prefixes). The temporary
  pre-fix Watchword bundle was replaced and its repaired hash restored.
  Disposable passes remain distinct from the user acceptance recorded above.
  Whole-consumer checks still require the explicit full-gate request.

## Stage 13 follow-up: contours, destinations and corrected manual notes

- The user confirmed selection click flashing works, but split-token outlines
  still failed. Earlier assertions checked the contour's bounding box, which
  enclosed the text even when the path crossed through it. New unit and app
  regressions failed before the repair. `previewOutlinePath` now reuses search's
  `mergeLineBoxes` before tracing the joined outline: adjacent mixed-font tokens
  become one visual line, while actual multiline selections stay joined.
  The app matrix now checks each glyph rectangle's corners against the actual
  path interior, alongside the existing painted-edge checks.
- Page-only previews previously centered the whole page, hiding its heading.
  They now start at the page top. XYZ previews now center the destination
  vertically so baseline-anchored text is not clipped; full-viewer XYZ navigation
  remains unchanged. Actual heading/target visibility regressions failed first.
- Search links could populate the find box without running the search.
  Navigation now dispatches PDF.js `find`, preserving explicit link search flags.
  The regression clicks the original link and requires the selected result to
  be visible without Enter, with PDF++ on/off. A corrected native-selected-class
  assertion was separately proved to fail with only the dispatch repair removed.
- Rectangle arrival now uses the same fading outline as selection arrival.
  The new regression first failed for the missing flash; final checks require
  the outline to surround the linked rectangle, paint its border, fade those
  pixels and remove the element. Both PDF++ configurations pass.
- Corrected `Scratch/pdf-html-test/02 - PDF previews.md`: its selection links
  described `HIGHLIGHTED SENTENCE` but used item 2 (another sentence); both now
  use item 4. Page links promise a page heading, not a selected word. Offset
  links expect complete `CROP TARGET` context. Notes 01/03 now distinguish
  search from indexed selections and Reading-view crop inspection from
  Live Preview keyboard peeking. Obsidian file-API writes were read back:
  three approved note changes, zero unapproved changes; PDFs unchanged.
- The user's keyboard-only crop failure is **not reproduced**. Moving down
  from the preceding paragraph and holding Ctrl works without `<>` with
  PDF++ on/off; stock caret/exposed-caret/mouse preservation cases also pass.
  A PDF++ setup selector initially mistook its `pdf-cropped-embed` wrapper
  for a failure; that was a fixture error, not evidence of the reported bug.
  Actual failing mode/key sequence and user verification remain pending.
- Validation: **88 focused commons tests**, typecheck and targeted
  standard/community lint passed. The final **48/48** disposable run covers
  the strengthened 38-case selection matrix, six offset cases, three crop
  gestures and PDF++ copy-output preservation. All **12/12** new reported-case
  tests pass; the two rectangle cases also pass their added painted-fade checks.
  The required three preview-preservation specs ran with those 12 cases:
  **34 passed, one failed** with `Error: Worker was terminated` during ownership
  transfer. That exact test passed three focused reruns; the intermittent error
  remains unexplained, not suppressed or claimed fixed.
- Verified original-checkout `main.js` artifacts (build mtime and fingerprints,
  then unchanged hashes after final tests): HTML++ SHA-256
  `96c206b588c4a564a23a480bce4811ea2e8409bf3315cdbf8827ad16201a5cfe`;
  Steady Links
  `ea523e5c42851007eb5b3a94666e904f874f303ca3d8e174b1cc3624e709e748`.
  Tests use synthetic disposable vaults and the hidden-desktop harness, with
  background throttling disabled and PDF++ 0.40.31 where enabled.
- Restart Obsidian before the user re-check: separately reloading both consumers
  can retain the old reference-counted shared navigation service while one
  consumer stays registered. No vault settings/links or running plugin state
  were changed. Full commons/consumer gates remain user-gated; no commit, push
  or tag. All three original checkouts remain on `commons-adoption`.

## Earlier Stage 13 selection repairs

- Earlier tests missed the user's failures: copy-output tests checked navigation,
  not preview gestures or an arrival flash; the preview assertion required only
  overlap for one phrase. An older fallback test repeated the implementation's
  incorrect dense-span indexing. New regressions failed before the repairs for
  sparse text-item IDs, incomplete multiline geometry, missing editor-hover
  outlines and missing click flashes.
- `src/pdf/index.ts` resolves the actual sparse `data-idx` text items instead of
  DOM-array offsets, and does not substitute partial native `.selected` markup
  for the complete linked range. `reading-preview.ts` now enhances trusted
  editor hover for selection links, while excluding synthetic keyboard events.
- Click navigation now centers and flashes every linked fragment with a filled,
  black outline fading over 1200 ms; cleanup follows animation completion.
  PDF++ reused-tab clicks directly update the viewer and can leave Markdown
  active, bypassing leaf ephemeral state. An adapter in `src/internals.ts`
  observes that direct navigation; the shared navigation service focuses the
  destination and flashes it. Reinstalling on active-leaf changes accounts for
  PDF++ replacing its viewer method after initial loading. Normal tab activation
  installs the observer but does not itself request a flash.
- Final `pdf-selection-preview.spec.ts`: **38/38 passed** (six targets, three
  preview gestures, PDF++ on/off; two click tests exercise all six targets).
  Assertions require full glyph enclosure and visibility, painted black edges,
  and painted flash fading/removal. The sentence selection ends before its
  period; expected glyphs now honor that exact endpoint. Native highlight
  wrappers' padding and empty text nodes are excluded from expected glyph bounds.
- Standard/community lint of the four affected runtime files, typecheck and
  **68 focused unit/guardrail tests passed**. The combined disposable run first
  had 55 passes and seven assertion failures: six sentence expectations included
  the unlinked period, and the fallback test expected the wrong dense-indexed
  phrase. After correcting those test definitions, the complete 38-case matrix
  passed again and the corrected fallback test passed. The other **23 affected
  preservation checks** (preview zoom, annotations, unified previews and PDF++
  copy output) reuse passes from that combined run against unchanged bundles.
- Verified original-checkout artifacts (mtime after build start and literal
  fingerprints): Steady Links `main.js` SHA-256
  `ed0e1f850a82862f58661023d6c1e118a1135bb20e24b3cf71322ae577779704`;
  HTML++ `main.js` SHA-256
  `aa8d32f34846023411ff73dda9fe6c92dc370a483e5dc9c245544640377b5af3`.
  Tests use synthetic vaults, a hidden desktop, disabled background throttling
  and PDF++ 0.40.31, not the user's running app. Temporary diagnostics were
  removed. No real-vault reload, commit, push or tag was performed.
- Next: reload HTML++ and Steady Links and repeat all six cases in
  `01 - Selection links`, including Ctrl-hover, cursor-plus-Ctrl and actual click
  arrival. Real-app/mobile verification and the user-gated full commons/consumer
  checks remain pending; isolated passes do not establish the user's outcome.

## HTML++ and PDF++ integration in progress

- The user reported that the generated Stage 13 test PDFs appeared solid pink.
  Their text inherited the background fill color, so earlier text-layer and
  navigation checks did not prove that the text was painted visibly. The HTML++
  synthetic PDF fixture now restores the graphics state after painting the
  background; a decoded-pixel regression failed before the fix and passed
  afterward. The user's synthetic PDFs were replaced with white versions, and
  notes 01–05 now state the exact target words and purpose of each case. In an
  isolated Obsidian profile, all six selection destinations resolved, both
  rectangle crops showed dark content on white, and the actual yellow highlight
  annotation was painted. The user has not yet verified these corrected files.
- Preview startup measured with Steady Links and HTML++ in the disposable
  profile, using the white preview PDF and its page-2 selection link: two fresh
  runs per PDF++ configuration took 1.4–1.5 s for Ctrl-hold (including the
  default 400 ms hold) and 0.9–1.1 s for Ctrl-hover. Repeated Ctrl-holds in one
  profile took 1.3–1.5 s. Readiness required a visible page-2 canvas with
  painted white pixels and the target outline. These synthetic timings do not
  establish a regression: no comparable Stage 11 baseline was measured.
  One rapid-repeat probe timed out with no popover, but the same-link repeat
  worked with a one-second interval; the cause of the earlier timeout is unknown.
- Stage 13.1's shared PDF providers, preview enhancer, reading hover,
  navigation and rectangle-embed services are implemented. The user chose
  Steady Links' PDF settings while that plugin is enabled; HTML++ supplies the
  fallback when Steady Links is disabled. Preview ownership is prioritized;
  setting-independent navigation and embed services are reference-counted.
  Existing settings remain separate. User verification and the full commons
  and required consumer gates remain pending.
- Focused validation: commons typecheck and 63 tests; Steady Links typecheck
  and 71 tests; HTML++ typecheck and 47 disposable preview, matrix, navigation,
  crop and copy-output tests passed. Targeted standard and community lint passed
  in all three. Disposable runs used synthetic data, a hidden desktop and
  disabled background throttling with Electron 43.8.4; the Obsidian version
  was not captured. A previous pop-out run produced a PDF.js
  `injectLinkAnnotations` error; the same case passed twice afterward, without
  establishing the error's cause.
- After the synthetic fixture fix, the three required disposable preview specs
  and the PDF++ copy-output spec passed (24 tests); the pixel regression and
  synthetic rectangle-crop case passed separately (2 tests).
- Rebuilt artifacts: Steady Links `main.js` SHA-256
  `aadcbbf5c66a4f67359f5c5d34e64dda512c7d355d38fa61dd0216dde5880176`;
  HTML++ `main.js` SHA-256
  `afcefbcfa1f1bfbdcd149d22d9a946862b85eadb0bef9f399df826d5edac047a`.
  No real-vault or mobile verification or plugin reload was performed.

- Stage 12 is complete and user-verified. The new
  [`pdf-annotator/PLAN.md`](pdf-annotator/PLAN.md) is keyboard-peek Stage 13;
  Stage 13.0's inventory, decisions, six actual PDF++ copy outputs and
  constrained-viewport range navigation are recorded. Both disposable paths
  pass; painted highlight appearance and the user's vault were not tested.
  Stage 13.1 is in progress.
- The previous multi-format Stage 13 is now Stage 14. The user decided Stage 13
  precedes HTML++ Phase 16, which remains separately gated for equation/graph
  capture and should be reassessed after Stage 13.

## Stage 12 manual-test candidate (2026-12-15; historical)

- This earlier candidate was superseded by the completed, user-verified Stage 12. See `keyboard-peek/HANDOFF.md` for its final evidence and artifact identity.

## Stage 11 prototype and Stage 12 planned (2026-12-15)

- `commons/pdf` maps PDF++ rectangle subpaths to a page region (outline, fit, center) and
  `commons/preview-focus` gained a shared icon-only open button in the path header. Steady
  Links passes the open action for both entry points, no longer hides stock previews when no
  PDF++ bridge exists, and adds a default-off prototype flag `unifiedPdfPreview` (optional
  setting, not in the settings UI) that previews rectangle links as the native viewer and
  adds the chrome without a bridge.
- Disposable evidence: `pdf-unified-preview.spec.ts` (7) with `preview-zoom.spec.ts` (5) and
  `pdf-annotation-link.spec.ts` (2), 14/14 green on rebuilt bundles; `node scripts/inventory.mjs
  check all` is green (14/14). The user promoted the unified preview to the default on
  2026-12-15 (`unifiedPdfPreview: false` in data.json is the opt-out).
- Stage 12 is defined in `docs/keyboard-peek/PLAN.md`: follow every PDF++ link format
  (`page`, `selection`, `annotation`, `rect`, `offset`; `search` if feasible) without PDF++
  installed, via a native target resolver and one shared open path. Plan and checklist:
  `docs/keyboard-peek/{PLAN,CHECKLIST,NEXT-SESSION}.md`. The default decision is taken and the user
  verified it in their vault. Pop-out coverage moved into Stage 12. Stage 12 begins with a
  user-gated discussion of implementation methods before any work. Nothing in this entry
  authorizes a release.

## Watchword no-flash player overlays (2026-12-14)

- Timestamp seeks recreated YouTube controls after screenshot-only cleanup.
  Added `setFrameStyles` to install/replace a persistent stylesheet in the
  uniquely named iframe through the same owner-window frame resolver used by
  capture. It works before video readiness and in hidden windows, and rejects
  if the stylesheet cannot be applied.
- Watchword keeps each new player hidden until preparation completes, then
  retains the stylesheet across seeks, playback and screenshot cleanup.
  Captions, the initial poster and actionable player errors remain available.
  Preparation failures are surfaced, not shown as an unsuppressed player;
  obsolete completion callbacks cannot reveal reloaded/destroyed players.
- Regressions cover timestamp clicks with immediate/every-frame visibility
  samples and decoded screenshot pixels, initial reveal gating, failure and
  stale lifecycle completions, plus preparation in a second owning document.
  Browser tests use synthetic YouTube UI; a real-app reload/recheck is pending.
  No publication is requested; other dirty library work is left untouched.

## Watchword screenshot overlays (2026-12-14)

- Added optional `CaptureFrameStyles` to `captureElementImage`: locate the named
  iframe by exact URL in the element's owning BrowserWindow, apply scoped CSS,
  wait for two animation frames, capture, and remove CSS in `finally`. Missing,
  ambiguous, hidden, navigating or unready video frames fail rather than saving
  unsuppressed controls. Existing callers without options are unchanged.
- Watchword keeps only video and enabled captions visible during capture; CSS
  covers overlays created after preparation without changing playback or layout.
  Library regressions cover preparation, isolation and failure cleanup; Watchword
  tests decode PNG pixels using the real minified helper and synthetic YouTube UI.
  Electron frame execution and live YouTube still need an app-level check.
- This task changes only `src/os/{capture,index,raise-window}.ts`,
  `tests/capture.test.ts` and these two documentation entries. Other dirty library
  changes predate this task. No release, tag, commit or push is requested.

## Keyboard Peek-Then-Pin (Stage 10 complete; unified PDF preview evaluation next)

- Stage 10 is complete; the user confirmed it on 2026-12-15 after the 2026-12-14 regression fixes and the 2026-12-15 outline, pan and zoom follow-ups. Start Stage 11 from `keyboard-peek/NEXT-SESSION.md`; the detailed record is in `keyboard-peek/HANDOFF.md`.
- The user says PDF++'s PDF-to-Markdown preview is already broken and need not be preserved. Stage 11 may replace that preview surface with one shared HTML-style preview, but do not remove other PDF++ features or switch the default without the user's decision.
- Historical: the 2026-12-14 disposable preview tests and recorded consumer checks predate the 2026-12-15 outline, pan and zoom edits, which have not yet been re-run in disposable Obsidian.
- **Inventory sweep and disposable specs (2026-12-15):** `check all` green on all 14 projects (HTML++ was fixed first by updating two unit tests to the shared path header). The disposable `preview-zoom` and `pdf-annotation-link` specs were also re-run and pass (7 tests); they are now a mandatory stage-exit gate for preview-path changes (see `testing.md`).

## Shared link path rewriting and format stewardship

- `commons/links` exports `replaceLinkPath(original, replacementPath)`, preserving
  the original fragment, label, title and delimiters; unsafe syntax returns
  `undefined`. The replacement is a literal verified vault path.
- `src/links/formats.json` is an executable preservation catalog. The managed
  suite-instruction template directs future format changes there; nine consumer
  instructions, including the plugin template, are synchronized. Saver, Watchword
  and HTML++ remain blocked by dirty checkouts; Companion is deferred while its
  agent is active. `docs/LINK-FORMATS.md` records guard limits and the two existing
  YouTube parser exceptions.

## Keyboard Peek-Then-Pin (Stage 8 complete in code: timestamp, bare-timestamp and screenshot peeks; manual check pending)

- Shared native hover previews moved into commons (`openNativeHoverPreview`, `activeSourceView`, `cursorAnchorElement`); HTML++ and Steady Links dropped their duplicate copies. Watchword's screenshot peek uses them. The Enter-opens disposable regression spec is restored in HTML++ as `tests/obsidian-app/watchword-peeks.spec.ts`. Pinned versions remain unimplemented; the consumer and test backlog is in `AGENTS.md` ("Pinned-version backlog (deferred)"). See `keyboard-peek/HANDOFF.md`.

- Watchword registers a timestamp peek: hold Mod on a timestamp link to hold it open; it shows a bounded window of the current note's transcript (active cue highlighted) plus a same-block, filename-verified screenshot when one exists. No player or network until the user opens it: Enter on the pinned peek opens the video through the same code path as clicking the link (Mod+Enter mirrors Ctrl/Cmd+click; decision of 2026-12-13). Commons gained `createPeekHeader` so peek hints pin to the header's upper-right in every consumer (the `.commons-peek-pinned` CSS no longer requires `.hover-popover`). See `keyboard-peek/HANDOFF.md` for scope and verification; the real-vault Network-tab check remains open.

## Keyboard Peek-Then-Pin (Stage 7 implemented; manual verification pending)

- Stage 7 extends Steady Links' keyboard-only native PDF preview and adds generic late-scroll discovery in commons. Disposable linked-selection, rectangle, early-pin and existing-tab safety checks passed; annotation rendering was observed but unique annotation focus was not established. Both consumers were built and verified; no real vault was tested. See `keyboard-peek/HANDOFF.md` for exact results and limitations.

## Keyboard Peek-Then-Pin (Stage 5 complete in Steady Links)

- Steady Links registers a priority-0 Markdown-link peek provider (wikilinks and Markdown file links, heading/block subpaths, Source and Live Preview; embeds and external URLs excluded; independent of `keepLinksSteady`) behind a new `keyboardPeek` setting, on by default per the Stage 5 user decision. Pinning reuses commons' `openTarget`: Enter replaces the source tab, Mod+Enter opens a new tab. Settings tab gains a "Keyboard preview" group; toggling off suppresses only Steady Links' provider (HTML++'s fallback still claims markdown links). 1289 unit tests, full `check`, browser suite and disposable-Obsidian verification (default-on, toggle on/off, both coexistence scenarios); Steady Links committed in `a41c1d7`; HTML++ untouched. See `keyboard-peek/HANDOFF.md`.

- Open-from-pinned action added same day: while pinned, Enter replaces the source tab with the destination (D1-B, same tab even if the target is open elsewhere — D1b) and Mod+Enter or the header button open a new tab; the hint shows two lucide icons plus `Esc` (D2-C). Focus moving into popover chrome no longer closes the preview, an iframe blur that lands on chrome is ignored, and the engine still swallows Mod+Enter only for pinned sessions that cannot open a target (D3); failures close first and report via Notice (D4). Commons 729 tests, HTML++ 300 unit tests, 15 focused Obsidian specs green.

- HTML++'s local peek state machine is replaced by commons providers: a high-priority (`-10`) HTML-annotation provider reusing the `hover-link` renderer, and a lower-priority (`10`) Markdown-link fallback. Pinning, scroll routing, suppression and focus restore come from `createHoverPopoverSession`; HTML++ keeps only the `setIsFocused` keep-open poll and an iframe surface locator. `main.ts` no longer suppresses `Mod+Enter` itself. `tsconfig.json` gains `DOM.Iterable` for commons `surface.ts`. Committed in `efa25dd`.
- Verified on a disposable profile: `npm run build` (300 unit tests), browser suite 206 passed, focused Obsidian tests green (new pop-out pin test covers Arrow/PageDown scrolling with Emacs enabled), fingerprint `iframe.hpp-html-preview-frame` in `main.js`. `impact` requires only HTML++'s own check. Committed in `efa25dd`.
- Stage 3's "Not verified" list is fully resolved in real Obsidian (iframe focus/keys, baked key spellings, Mod+Enter suppression order, popover keep-open after pin, pop-out + Emacs + caret retention).
- Real-device report after Stage 4: Mod+Enter leaked a newline into the note instead of pinning. Cause: the peek engine listened in the bubble phase, after the editor had handled Ctrl+Enter (stock behavior in this build even with no binding). Fixed in commons (`capture`-phase document listeners; Mod+Enter is swallowed while a peek session is open) and verified in the disposable vault for markdown and HTML previews; 716 commons tests pass. Nothing committed.
- Round 4 same day: a fast Mod+Enter (before the peek hold completes) could both open the destination tab and flash a late preview. Commons now treats Mod+Enter during the hold as the peek gesture: open immediately and swallow the chord; any workspace `layout-change` during a hold cancels the pending peek. Verified with a fast-chord disposable-vault test (one preview, no note edits, no new leaf) plus 721 commons tests and HTML++'s 300; focused pin suite (8) green.
- Round 3 same day: markdown previews had no header, so the hint pill stretched across the flex popover root (icon clipped off the left edge) — HTML previews looked right because their pill lives in a `flex:none` header. Markdown previews now reuse HTML++'s `addPreviewHeader`/`openPreviewTarget`, so path, pill and open button share one code path; the absolute fallback is `width: max-content`. Focused pin tests (9) and both builds green.
- Real-device round-2 fixes same day: the pill uses a lucide `arrow-up-down` icon plus `Esc` (UI-font arrows rendered badly; tests now require the svg); pinned popovers close on `active-leaf-change` when their origin tab deactivates (they had floated over every tab until restart); and short previews now pin by focusing the popover root when nothing can scroll. Commons self-check 720 tests, HTML++ build and focused real-Obsidian tests green; the inventory-wide sweep awaits user approval per `docs/PLAN.md`.
- Pinned affordance added same day: neutral focus-color border ring (via `--background-modifier-border-focus`, 3px effective, no layout shift) plus an aria-hidden `↑↓ · Esc` pill, mounted in HTML++'s preview header and absolutely on native Markdown/PDF popovers. Verified in light and dark with pixel probes; CSS is installed by commons once per document; 719 commons tests pass. Stage 5 is next.
- Stage 6 (PDF/PDF++ capability evidence gate) is done — evidence recorded in [`keyboard-peek/HANDOFF.md`](keyboard-peek/HANDOFF.md); popover modes are go candidates, the PDF++ open-existing-tab mode is unsupported. Stage 7's scope was decided 2026-12-13 (popover modes only). Stages 1-4 detail remains below. Stage 5/6 detail lives in [`keyboard-peek/HANDOFF.md`](keyboard-peek/HANDOFF.md).

## Keyboard Peek-Then-Pin (Stage 2 complete)

- Commons gained `commons/keyboard-peek` (app-anchored provider registry and `registerKeyboardPeekProvider`, shared across bundled copies); it owns the Mod hold/delay state machine, per-window listeners, revalidation, priority arbitration and teardown. Stage 1's `commons/keyboard` policy remains in use by HTML++. Commons check (664 tests) and all 12 impact-required consumer checks pass. No commit/push/tag; commons stays `file:`-linked.
- Stage 3 (PreviewSession, hover-popover adapter, scroll routing) is next; see [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md) and [`keyboard-peek/HANDOFF.md`](keyboard-peek/HANDOFF.md).

## Focus-ring clearance

- The modal guide calls for space around the enlarged button and native ring,
  including wrapped rows and modal edges; existing commons action-row gaps are
  not an automatic guarantee of clearance. No shared runtime code changed.
- Next Tab Group's preset and footer actions have wider gaps and can wrap. A
  headless browser checked real CSS and painted rings in light/dark at 320, 480
  and 800px; its production build passed 394 unit tests. Live light-theme
  geometry after reload showed 9.18px and 11.19px clearance for the reported
  top and footer buttons. Real dark-theme and pop-out checks remain outstanding.

## Compact forms and native button focus

- Commons supplies opt-in compact `Setting` rows and action rows; Steady Links
  adopts them without changing its link editing behavior.
- `buttonFocus` retains the native theme ring and adds slight enlargement;
  Next Tab Group no longer adds a separate outline. No tag was created.
- Commons check passed 607 tests; all nine affected consumer builds passed.
  Steady Links passed 1,244 unit tests and six focused browser checks; Next Tab
  Group passed 394 unit tests. Browser regressions inspect focus-ring pixels.
- In the current light theme the native #bdbdbd ring contrasts 1.88:1 against
  white. It was retained as requested; real Obsidian appearance and pop-outs
  still need a manual check, especially on neutral secondary controls.

## Action buttons in suggestion pickers (focus styling superseded)

- Obsidian's suggestion scope takes Enter before button key handling.
  Next Tab Group opts in to `attachSuggestionEnterAction` on a child scope
  before opening, and uses the shared `buttonFocus` outline separately from
  the selected preset's fill. Existing form modals and native choosers do not
  opt in automatically. See [Modal appearance](modal-appearance.md).

## Compact canonical window numbers

- Navigation snapshots keep pop-out numbers in their existing relative order,
  close gaps when a window disappears, and append newly observed windows.
  Captured indices keep existing picker labels stable across later snapshots.
- Next Tab Group consumes the captured indices and colors the native active-tab
  corner layers to match its deduplication fill. Local adoption; no tag.
- Commons check passed 606 tests; Next Tab Group build passed 392 tests.
  Headless pixel checks used Obsidian 1.15.1 and Page Color CSS in light and
  dark themes. In Obsidian 1.15.1 after reload, the same pop-out showed 2
  and its checked deduplication shading had no white corner squares.
- Seven other consumer builds passed; Saver, Incremental Search, Multi Tab and
  HTML++ passed checks and unit tests without rebuilding their existing
  artifacts, preserving pre-existing local changes.

## Canonical session window identities (superseded)

- `commons/workspace` assigns M to the main window and session-stable pop-out
  numbers starting at 2. `WindowEntry.identity` is distinct from the existing
  recency-ordered `popoutOrdinal`. Each bundled library instance has its own
  registry; this alone does not synchronize numbers across plugins.
- Next Tab Group consumes the shared identities. Local adoption; no tag.
- Commons check passed 606 tests; all 12 required consumer checks passed.

## Next Tab Group - rotated layout lost on restart

- Obsidian 1.15 `Workspace.setLayout` forces the restored main root split to
  vertical (pop-out `WorkspaceWindow` roots are always vertical too). Rotating
  the root to horizontal looked right until restart, then reloaded as columns.
- Added `commons/workspace.normalizeRootSplitDirection(app)` in `internals.ts`:
  it moves a horizontal root's children into a native `WorkspaceSplit`, the same
  vertical-root-over-horizontal-split shape `Workspace.splitLeaf` builds. The
  mock gained a native-shaped `WorkspaceSplit`. Regression verified to fail
  without the adapter. Local adoption; no tag.

## HTML++ - image clipboard writes

- Added `commons/windows.writeClipboardItemsIn(win, items)` for image clipboard
  payloads. Clipboard resolution is shared with the existing text APIs; the
  `writeClipboardIn(win, text)` signature and read/write behavior are unchanged.
  Owner-window writes and permission-error propagation have regression coverage.
- Extending the text writer with a union payload initially broke Watchword's
  typed test mock. The separate additive API avoids changing existing consumers.
- Commons check passed with 603 tests. All 12 required consumer builds passed,
  including their local community-review gates. HTML++ passed 293 unit tests
  and three disposable Obsidian main/pop-out control checks. The user approved
  the revised note controls; refreshed narrow-note baselines and all 181
  browser tests pass. Local adoption; no tag.

## HTML++ - menu disabled and warning mock coverage

- `commons/testing/obsidian-mock` now implements `MenuItem.setDisabled()` and
  `setWarning()`, recording both states for HTML++ menu tests. A focused
  regression covers the new mock behavior.
- Commons check passed with 602 tests. Required consumer checks passed:
  next-tab-group, Perplexity Saver, Watchword, Property Porter, File Palette,
  Visible Cursor, Page Color, Multi Tab, the plugin template, and HTML++ (293
  unit tests and 175 browser tests). Local adoption; no tag.

## HTML++ - note links and Menu/Notice mock coverage

- `commons/links` adds `{ type: 'note', id }`, serialized as `#note=<numeric id>`.
  It is exclusive: mixing `note` with `hl`, `q` or `color` is rejected. Existing
  highlight and quote links parse and build exactly as before.
- `commons/testing/obsidian-mock` adds Obsidian APIs used by HTML++ copy presets:
  `Menu.addSeparator`, `MenuItem.setIsLabel`, `Notice.hide` (plus `hidden` and
  `timeout`) and `PluginSettingTab.update`.
- HTML++ resolves note links to the note host (live shadow root or parsed
  template), opens the note on navigation and copies note links from note menus.
  Local adoption; no tag.

## HTML++ - capture dialog keyboard containment (2026-12-04)

- Added opt-in `registerModalTabNavigation` to `commons/modal`. It registers with
  the modal's existing scope, cycles visible enabled form controls in both
  directions, and queries the current DOM so saved-receipt actions remain usable.
  Other dialogs keep their existing behavior unless they opt in.
- HTML++ uses it for the capture dialog. A disposable Obsidian regression first
  exposed Tab entering the hidden capture webview; excluding that view revealed
  a second escape into the underlying Settings dialog. The regression now checks
  ownership by the exact capture dialog, not just any `.modal`.
- Unit coverage includes main and stand-in pop-out documents, disabled/hidden
  controls, reverse wrapping, and replaced content. Local adoption; no tag.
- Commons check passed 600 tests. HTML++ build passed 248 unit tests, 110 browser
  tests, and three disposable Obsidian capture checks including exact-dialog
  Tab/Shift+Tab containment and main/pop-out save/open behavior.

## HTML++ - spatial arrow navigation (`directionalNeighbor`)

- `commons/geometry` adds `directionalNeighbor(items, rect, current, direction)`: arrow keys move to the nearest item lying in that direction by layout (two-column pages, infoboxes, rows of links) instead of DOM order. HTML++ note placement uses it; other pickers can adopt it.
- Validation: commons check passed 598 tests; required consumers `next-tab-group` and HTML++ passed. Local only; no tag.

## Evidence-first testing promoted (2026-12-03)

- Publication follow-up: the managed stanza begins with a blank separator so
  repository Markdown hooks and inventory synchronization preserve the same
  layout. Companion's hook exposed the previous spacing disagreement.

- The user accepted the HTML++ testing procedure for cross-repository use.
  General policy is in the canonical global rules; [docs/testing.md](testing.md)
  records the reusable procedure and disposable Obsidian safety contract.
- The inventory-owned instruction stanza distributes a standalone summary to
  consumers and the template, including agents without personal global files.
  Thin harness pointers refer to each repository's root AGENTS, not copied rules.
- This is instructions/documentation work, not a shared-runner migration. The
  executable harness remains in HTML++; no app builds or consumer tests are
  required for this promotion. Unrelated pending changes remain untouched.

## HTML++ - test mock `setCssProps`

- `commons/testing/obsidian-mock` now polyfills `HTMLElement.setCssProps` (custom properties through `style.setProperty`). HTML++ sizes its hidden re-render iframe with it, and its browser harness uses the commons polyfills.
- Validation: commons check passed 593 tests. HTML++ build passed (212 unit tests), plus 61 browser and 39 real-Obsidian tests. Local only; no tag.

## HTML++ / Steady Links - shared web URL normalization

- Moved Steady Links' URL normalizer and bare-domain heuristic into `commons/links`. Steady Links retains its existing public export and behavior; HTML++ accepts scheme-free `www.` URLs for capture.
- HTML++ renamed its command and ID to Save web page as HTML / `save-web-page-as-html`. No tag or publication requested.
- Validation: commons check passed 593 tests. Consumer builds passed: Steady Links (1,234 tests), Watchword (713), Property Porter (272), File Palette (196), Page Color (114), Saver (1,031), and HTML++ (173). Saver passed on an isolated rerun after an initial concurrent-run timeout. HTML++ also passed 51 browser tests and five focused real-Obsidian tests. All seven root bundles were rebuilt and verified.

## HTML++ - folder picker reselection

- The shared single-value picker now notifies consumers when the current suggestion is reselected after the input was edited, even if its internal selected value did not change. A regression covers the stale settings value and avoids duplicate notifications when the input was not edited.
- HTML++ uses the picker for both its default capture-folder setting and capture dialog. Local adoption only; no tag or publication requested.
- Validation: commons check passed 592 tests; impact-listed Saver (1,031), Property Porter (272), File Palette (196), Page Color (114), and HTML++ (173) builds passed. HTML++ also passed 51 browser tests and four focused real-Obsidian tests. All five root bundles were rebuilt and verified; no tag or publication requested.

## Incremental Search / HTML++ - shared match geometry

- New `commons/search` match geometry: `matchLineRects` (text-node line rects with ink metrics, half-leading line box and overflow/viewport clipping), `markerBox` (padding clamped to the line box so adjacent-line markers cannot overlap) and `mergedOutlinePath` (one rounded SVG outline for a match wrapped across lines, like Markdown's inline outline).
- Incremental Search's HTML overlay and PDF current outline now use it; PDF join clip-path classes were replaced by the merged outline, and token fills tolerate missing or cut-off tokens. HTML++ find markers dropped their duplicate rect/clip/merge code in favour of the helpers.
- `markerBox` now reports its line box, and the new `matchMarkerBoxes` returns line-aware boxes for a range; `mergedOutlinePath` joins rows whose line boxes touch at any line spacing (falling back to a height-based gap for PDF fragments). Incremental Search uses it for a merged SVG Markdown current-match outline, because CSS outlines cannot join wrapped lines with loose spacing.
- Commons check passed (591 tests); next-tab-group, Watchword and File Palette consumer checks passed; Incremental Search (565 unit, 35 browser) and HTML++ (168 unit, 47 browser, 21 real-Obsidian) builds passed. No release or tag was made.

## HTML++ basic search - Unicode literal offsets

- `findLiteralRanges` maps offsets back to the original string when Unicode lowercasing expands a character. A focused regression covers expansion before and within a match, literals with punctuation, and surrogate pairs.
- HTML++ uses the corrected helper for its independent Find bar. Its core Search current file command works via the view's `showSearch` method without patching the command registry.
- Commons check passed (584 tests). The impact-listed next-tab-group, Watchword, File Palette, Incremental Search, and HTML++ consumer builds passed; HTML++ and Incremental Search browser suites passed 45 and 28 tests respectively. No release or tag was made.

## HTML++ Phase 3 - prefer the preview window

- `openFileInLeaf` and `findLeafForFile` can prefer a caller-supplied window when duplicate file tabs exist; they retain the existing cross-window fallback and default behavior. HTML++ passes the preview's owning window in both directions.
- A regression failed on the previous first-match behavior. Commons check passed (583 tests); all 11 consumers in the impact report passed their configured checks. HTML++ build passed (74 tests), and its browser suite passed 15 tests.
- In real Obsidian, the user confirmed both preview buttons stayed in the pop-out with duplicate tabs also open in the main window. Annotation writes remain disabled. No release or tag was made.

## HTML++ Phase 3 - numeric highlight IDs

- The shared annotation subpath parser and builder accept numeric SingleFile IDs in addition to the existing eight-character base36 IDs. A regression test demonstrated that #hl=1 was rejected before the change.
- Commons check passed (581 tests). HTML++ (62 tests), Watchword (713), File Palette (196), and Steady Links (1,234) consumer builds passed; the latter three do not import the annotation parser. Their root bundles were rebuilt.
- In Obsidian, the numeric link opened the correct snapshot; visual flash and the remaining Phase 3 checks are still being verified. Annotation writes remain disabled.

## 2026-11-29 - HTML++ Stage 5 search adapter

- Commons now exposes normalized document text-to-range indexing and opt-in
  discovery for iframe[data-commons-searchable="html"]. HTML++ sets the marker
  only after a snapshot frame loads; Incremental Search consumes it without a
  direct plugin import. Either plugin remains usable without the other.
- Incremental Search routes its existing directional commands to a marked HTML++
  frame. It tries the frame's native window.find for simple literal queries;
  its matcher and iframe-local CSS Custom Highlights cover richer queries and
  display without editing the HTML.
- Incremental Search npm run build passed (lint, community review, typecheck,
  555 unit tests and bundle); npm run test:browser passed all 28 tests,
  including two new sandboxed-iframe search cases. A Chromium probe confirmed
  native find works in the exact sandbox="allow-same-origin" frame mode.
- Commons npm run check passed (580 tests). The required Watchword consumer
  check passed (713 tests). HTML++ `npm run build` passed with 23 unit tests;
  `npm run test:browser` passed both responsive standalone-Find cases. Root
  `main.js` was rebuilt and verified for the Find status literal.
- HTML++ also has an independent `Find in HTML view` command using the iframe's
  native find. Advanced wildcard search remains optional through Incremental
  Search; neither plugin adds vault-wide HTML indexing.
- Browser tests do not establish behavior in real Obsidian. Manually verify
  search command routing, highlights and cleanup in both a main window and a
  focused pop-out. This adapter does not provide vault-wide HTML indexing.
  Stage 0 fixture gaps still block Stage 3 and SingleFile compatibility claims;
  Stage 6 has not started.

## 2026-11-29 - HTML++ Stage 0 baseline (incomplete)

- `node scripts/consumers.mjs status` found all inventory checkouts on
  `commons-adoption`, with several pre-existing dirty trees. Commons was clean
  at `8a843ed`; Incremental Search and the template had modified `AGENTS.md`.
- `node scripts/consumers.mjs check all` passed all 13 inventory projects.
  Its composite builds include checks and unit tests: commons 567,
  Incremental Search 550 and Saver 1,024 tests passed.
- `npm run test:browser` passed in Incremental Search (26) and Saver (11).
  These browser harnesses are not real Obsidian, SingleFile or Zotero tests.
- Incremental Search `handleCommand` first handles an explicit editor, then
  dispatches `commons:search-navigation`, then `getActiveTarget` selects an
  editor or PDF via focused, recently interacted, active-window and fallback
  leaves. `widget.ts` adapts each backend to `SearchSessionController`; PDF
  production matching stays on its native find path.
- The current suite inventory is `scripts/inventory.json`, not the proposed
  `scripts/consumers.json`.
- Created public `notuntoward/obsidian-html-plus-plus` from the GitHub plugin
  template. Its original checkout is on local `commons-adoption` at `23c9a03`,
  with `main` as the remote default. The template is not yet adapted to HTML++.
  The template's initial main Build workflow passed; Dependabot opened a PR
  and its auto-merge workflow failed. Neither result validates HTML++.
- A user-designated snapshot was inspected locally without copying its content.
  It contains 11 `span[data-singlefile-highlight-id]` elements, including
  nested markup, and a declarative shadow-root template. This is one example,
  not proof of editor round-trip behavior or the full annotation format.
- Pinned SingleFile extension manifest 1.43.0 (package metadata 1.2.4;
  `32572ae1a9af7952bcf9694ed84918b396191cba`) and
  single-file-core 1.20.0 (`89855f1ba8d40ef95e9814b0f14f0166a6e8c97a`).
  A local harness exercised all four highlight and note colors from source:
  highlights use `single-file-highlight` plus a color class and numeric ID;
  notes use `<single-file-note>`, shadow-root templates, textarea text content,
  note refs and W3C CSS-selector `cite` values. Findings are documented in
  HTML++ `docs/singlefile-format.md`; this is not a full editor save/reopen test.
- Template DOM populated with `appendChild` does not behave like parsed
  declarative shadow-root markup. Generate fixtures with SingleFile's serializer
  or test serialized markup through an HTML parser.
- The original feature specification (`Pasted text #1`) is now available. Its
  stages 0 through 7 require Stage 0 evidence before implementation; in
  particular, do not start Stage 3 until the no-op patcher is byte-identical.
- The user chose AGPL-3.0 for HTML++, superseding the template's MIT instruction
  in R1 and its MIT assumption in section 15.2. The project plan records this;
  the template LICENSE and package metadata remain MIT pending release prep.
  Section 15's installed-CLI capture remains the plan; no SingleFile code is to
  be bundled or copied.
- HTML++ template baseline: `npm test` first failed because Vitest was absent;
  `npm ci` then succeeded and reported 12 moderate audit vulnerabilities.
  `npm run build && npm test` passed (2 tests). No HTML++ browser test directory
  exists yet; these template checks do not validate HTML++.
- Obsidian 1.14.4 declarations in HTML++ and commons have identical SHA-256.
  View and history signatures are documented in the HTML++ plan; actual
  subpath, hover and embed behavior remains unverified.
- The released SingleFile Firefox 1.43.0 extension loaded in an isolated
  Playwright profile. Privileged extension pages timed out and a simulated save
  shortcut produced no download; no stock save or round trip was established.
  Playwright Firefox 151 was installed after its executable was found missing.
  A synthetic Example Domain editor was also open in Edge, but desktop
  automation could not verify the page URL and could not safely drive it.
- Two user-supplied synthetic stock saves (unannotated and blue highlight)
  were byte-diffed without copying their content. The highlighted file adds a
  span and an empty root class attribute. A byte-patcher experiment preserved
  seven inputs with no edits, exactly reversed the three insertions, handled a
  Unicode replacement and rejected stale and overlapping edits. Its code is in
  this session database only, not the plugin. Headless Chrome rendered the blue
  highlight offline with JavaScript disabled. jsdom source offsets are UTF-16,
  not UTF-8 bytes. Details and hashes are in the HTML++ format notes.
- Added authored legacy-style sibling-asset, shadow/template and SingleFile-style
  structure fixtures; stylesheet, template and note structure checks passed.
  They are synthetic inputs, not stock or historical Zotero snapshots.
- A synthetic self-extracting archive from SingleFile CLI 2.30.0 passed ZIP
  integrity and displayed in offline headless Chrome only with scripts enabled.
  Its ZIP begins after the HTML wrapper, and UTF-8 decode/re-encode corrupts it.
  It is session-only and contains upstream code, not copied into the repo:
  session f9188240-97e2-4ddd-a07f-f65a5f382a1d,
  `files/singlefile-cli/example-self-extracting.html`. The CLI first failed
  under Node 22 (`CloseEvent` missing); temporary Node 24 worked. The format
  notes record its hash and limits.
- A later user-supplied annotated snapshot was inspected read-only: four
  native highlight colors, three notes (one empty), two paragraph anchors and
  a root anchor, plus the note-restoration script. Offline headless Chrome
  displayed all four native colors. The test-only byte patcher preserved its
  2,905,512 bytes on no-op and exactly reversed an in-memory color-class edit.
  An earlier save of the same page in the supplied Downloads folder had no
  marks or notes. Ten changed line blocks reconstructed the two files exactly
  in both directions using the prototype, but some blocks are very large and
  DOM element counts differ beyond annotations. This is not an operation-by-
  operation stock round trip. Details and hashes are in HTML++
  `docs/singlefile-format.md`; neither page was copied into either repository.
  Extended the authored structure fixture with positioned paragraph-anchored
  notes and an empty note; offline Chrome verified their shadow roots and refs.
  HTML++ `npm run build && npm run test:run` passed again (9 tests).
- The user reopened the annotated snapshot in SingleFile, edited a note and
  supplied the saved result. All four highlights and three note IDs, colors and
  refs survived; the edited textarea changed, other note text did not. Two other
  note panel styles changed, the restoration script changed, and an infobar
  shadow template and style appeared. Offline Chrome rendered the highlights
  and three note roots. A line-block diff reproduced both files exactly in
  memory with the prototype. This is one stock note-edit round trip, not an
  HTML++ or unknown-attribute round trip; see the HTML++ format notes.
- A pinned-serializer-only probe preserved inert HTML++ attributes and nested
  elements with and without compression. Pinned highlight removal leaves
  unknown attributes behind; reconciliation must not mistake them for marks.
  A source-level note/serializer probe covered all four colors and edited text.
  The user opened the session-only synthetic probe in stock SingleFile, added
  a pink highlight, and saved it. The original blue mark retained its inert
  `data-hpp-probe` and nested `data-hpp-probe-element`; Chrome showed both
  highlights, and the prototype exactly reconstructed both saves in memory.
  On the same probe the user then removed the blue highlight and saved, then
  removed a paragraph and saved. The blue native classes and ID disappeared
  while both inert probe elements remained; the pink highlight survived. The
  paragraph was absent with no durable removal marker. Offline Chrome and
  byte-identical no-op/forward/reverse prototype checks passed for both pairs.
  This covers one placement and value, not arbitrary attributes or versions.
  The probe input remains `files/htmlpp-singlefile-attribute-probe.html` in
  session f9188240-97e2-4ddd-a07f-f65a5f382a1d. Desktop automation reported
  the Edge URL missing and fail-closed; do not act on that browser by another
  route.
- A reproducible byte-patcher prototype now lives in HTML++
  `tests/byte-patcher-prototype.test.ts`. `npm run build && npm run test:run`
  passed (9 tests, including 7 prototype cases). It tests authored fixtures
  and synthetic binary data, not vault writes or the missing real fixtures.
  Further stock round trips and the full fixture gate remain outstanding.
- Zotero 9.0.3 linked a separate synthetic HTML file as a standalone attachment
  in Scratch. After two equal-length byte edits, its reader opened and showed
  the changed marker and annotation text; the item-details preview remained
  stale. The linked file is session-only and outside the vault; this does not
  validate the user's linked-file base or an HTML++ vault write. The temporary
  Scratch attachment remains; its file is in session f9188240-97e2-4ddd-a07f-f65a5f382a1d,
  `files/htmlpp-zotero-proof.html`.
  Do not copy private or third-party snapshot content into a repository without
  clearance. Commons is private; public consumer CI's access to a pinned
  commons release remains an unresolved release decision.

## 2026-11-28 - Rank stronger shared search matches first

- commons/search compares match quality before field priority, retaining title
  preference for equal-quality title/subtitle matches. Exact citekey matches
  now outrank weaker title matches.
- File Palette uses the same quality-first policy, with filename as its
  secondary field preference.

## 2026-11-26 - Shared property review editor

- `commons/properties/review-modal` is Property Porter's former
  `SelectPropertiesModal`, moved with its CSS (now injected per document by
  `review-modal-styles.ts`). Classes use `options.classPrefix` (Porter: `pp`,
  Saver: `perplexity-saver-property`); default `commons`.
- Review mode (`original` set) has one bulk toggle, "Keep current values" /
  "Use proposed values", instead of two buttons, and its finish button shows no
  count: the count covered only properties, while the consumer's action (a
  Saver merge) does more. The hint line still gives the property counts.
- Compact review rows place the status badge under the name (grid column 2,
  row 2) and the "Was:/From/Keep original" block under the value (column 3),
  with a status-colored left edge. Before this, a tall value pushed both into
  an orphaned row under the skip box. Verified by a headless render of
  `propertyReviewCss` at desktop and narrow widths; no unit test (pure CSS).
- Passing `original` turns it into a review of a proposed result: per-row
  status badge (`propertyReviewStatus`), "Was:" value with revert (R), "From
  <note>" provenance from `valueSources`, collapsed unchanged rows, and
  `readOnly` rows that are never returned. Skipped or emptied rows are
  omitted from the result, meaning "keep the current value".
- `merge.ts` adds `findPropertyKey`; `unionFrontmatter` matches property
  names case-insensitively and `mergeArrays` dedupes tags case-insensitively,
  keeping the first spelling.
- New pure subpath `commons/properties/value-sources` (Saver's mock cannot
  load the full properties index). The commons Obsidian mock's `createDiv`,
  `createSpan` and `createEl` now accept `cls` arrays.
- Porter: opt-in **Review merged properties** setting previews single-note
  Merge pastes in the editor; reviewed values are written as approved.
- Saver: the duplicate-note merge's property dropdowns were replaced by a final
  review in this editor (aliases and tags included, Zotero fields read-only).

## 2026-11-25 - Shared frontmatter merging

- `commons/properties/merge` (also re-exported from `commons/properties`) owns
  `mergeArrays`, `deepMerge`, `unionFrontmatter` and `findScalarConflicts`,
  moved from Property Porter. Saver's duplicate-note merge uses them to merge
  the other notes' properties; Porter re-exports them from `frontmatter.ts`.
- Two Porter bugs were fixed in the move: merge mode replaced a list with a
  single pasted value (now the value is added), and `#` was stripped from every
  list value instead of only tags.
- `commons/properties/merge` and `commons/properties/catalog` are pure
  subpaths: the full `commons/properties` index loads modal classes that
  consumers' partial Obsidian mocks lack. Add a matching Vitest alias when a
  consumer imports them.

## 2026-11-22 - Split Watchword from Saver

- The moved browser suite still asserted a long-removed transcript close button.
  Its regression now clicks the actual pane-chrome toggle and checks its state;
  production controls were not changed.

- Watchword is the standalone video/transcript consumer, seeded from the plugin
  template. Saver keeps Zotero note creation and caption downloads.
- Optional workspace events in `commons/youtube` carry exact transcript update
  approvals/revocations and note-open notifications across separately bundled
  copies. No shared module singleton or plugin-to-plugin import is required.
- The inventory routes timestamp-link and transcript-search peers to Watchword,
  and declares the optional Saver/Watchword note-update contract.
- Existing note formats and serialized video/transcript IDs remain unchanged.
  Reload updated Saver before enabling Watchword; import video preferences
  explicitly, then reassign hotkeys. Vault links/settings were not changed.

## 2026-11-22 - Fix Windows inventory consumer checks

- Inventory checks now use the Node-based Windows-safe npm helper instead of
  spawning `npm.cmd` directly; failures include the underlying error.
- A fixture test verifies npm scripts execute through the inventory runner.

## 2026-11-22 - Add commons/youtube and commons/litnote (D14)

- Saver's YouTube links, caption download, stored-transcript format and
  literature-note finder now live in commons, ahead of splitting Saver into
  three plugins. Saver keeps Zotero-specific `getYouTubeUrlFromItem` and its
  screenshot/zoom helpers.
- The word-timing hash is a pure-JS SHA-256; a test proves it matches Node
  `crypto`, so existing `saver-word-timing` markers remain valid.
- Commons now depends on `stopword`; run `npm install` in commons after pulling.
- Reload Saver and check a video note's transcript view and a Zotero lit-note
  create/open.

## 2026-11-21 - Keep flash dropdowns compact in narrow settings

- Obsidian's 400px container query forces dropdowns to full width with a more
  specific selector than the shared rule. Flash stylesheet version 7 restores
  intrinsic dropdown widths while keeping them bounded by their container.
- Visible Cursor applies the same narrow behavior to its appearance dropdowns.
- Reload Saver and Visible Cursor and check narrow and wide settings windows.

## 2026-11-21 - Rename the shared flash style control

- Renamed Direction to Flash Style in shared flash settings without changing
  options, behavior, or responsive styling.

## 2026-11-21 - Improve flash lock legibility

- Flash lock icons are larger and thicker and prefer white when its WCAG
  contrast is within 0.5 of black, while light backgrounds still choose black.
- Stylesheet and contrast observer version 6 use a separate icon-color
  property so an older bundled observer cannot overwrite the new choice.
- Validation: commons check 404 tests; Saver build 1,513 tests; Visible Cursor
  build 166 tests and browser suite 27 tests; Page Color build 114 tests; File
  Palette build 196 tests. All rebuilt artifacts were timestamp-verified. A
  Chromium check confirmed the screenshot purple selects an 18px white lock
  with a 2.5px stroke, and light swatches still select black.
- Reload Saver and Visible Cursor; manually check light, dark and pop-out settings.

## 2026-11-21 - Contrast-aware flash preview locks

- Flash previews choose black or white using WCAG contrast against the rendered
  peak-color swatch, including its mix with the current theme background.
  The choice refreshes on theme changes and uses the settings document.
- WCAG luminance and contrast math is shared with Page Color Prop and Visible
  Cursor; the latter retains its independent multi-background outline policy.
- Validation: commons check 404 tests; Saver build 1,513 tests; Visible Cursor
  build 166 tests and browser suite 27 tests; Page Color build 114 tests; File
  Palette build 196 tests. All rebuilt artifacts were timestamp-verified.
  A Chromium check verified dark/light composited swatches and both lock colors.
- The Windows consumer-check wrapper failed before starting npm; the same
  configured builds passed directly in the original consumer checkouts.
- Reload Saver and Visible Cursor to load stylesheet version 5. Manually check
  the locks in light, dark and pop-out settings windows after changing themes.

## 2026-11-21 - Correct peak flash previews

- Both consumers now supply their actual automatic flash color and initial
  opacity to the shared row; the preview composites these over the theme
  background. Visible Cursor uses its real block/bar cursor color calculation,
  while Saver uses the same appearance as its insertion flash renderer.
- Visible Cursor refreshes previews when the cursor style or theme changes.
  Both swatches show the current theme because the inactive theme's actual
  colors cannot be reliably determined without switching themes.
- Stylesheet version 4 keeps the tooltip behavior and supports older version 3
  previews until both consumers are reloaded.
- A headless Chromium check compared the computed swatch color to the exact
  supplied color and opacity over white and confirmed matching 32px controls.
- Validation: commons check 402 tests; Saver build 1,493 tests; Visible Cursor
  build 166 tests. Both root bundles were timestamp- and fingerprint-verified.
  Impact-required builds passed for Incremental Search (530 tests), Steady Links
  (1,234 tests), and Zotero Obsidian Companion (44 tests).
- Manual check: reload both plugins and compare the peak flash with the Auto
  preview in both themes and cursor styles, including tooltips and pop-outs.

## 2026-11-21 - Automatic color previews

- Both shared flash color rows now show an Auto toggle, Light and Dark labels,
  and equal-sized locked previews or editable native color pickers. The existing
  independently persisted custom colors and all tooltip modality handling remain.
- Both locked previews use the current document's live accent; Obsidian does not
  expose a reliable inactive-theme accent, so neither preview claims to predict it.
- Stylesheet version 3 replaces older bundled styles in either plugin load order.
- Validation: commons check 401 tests; Saver build 1,493 tests; Visible Cursor
  build 164 tests. Both root bundles were timestamp- and fingerprint-verified.
- The inventory check wrapper failed before running npm on Windows; both
  configured consumer builds passed when run directly in their checkouts.
- Manual check: reload both plugins, check the layout at wide and narrow sizes,
  change Auto and custom colors, switch themes, and exercise mouse and keyboard
  tooltips in both plugin reload orders and in a pop-out window.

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
