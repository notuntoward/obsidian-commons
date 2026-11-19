# Handoff log

Newest entry first. Material commons/adoption work adds one entry: what was done,
decisions, surprises, the exact next step, and anything the user must do. Start a
source/adoption session by reading only relevant top entries.

## 2026-11-15 - Simplify modal appearance after visual feedback

- Supersedes the decorated prototype below. The user preferred Steady Links' simple link editor: remove routine instruction tint/side stripes, colored title icons, action dividers and standard Tab/Enter/Esc hint footers. Retain native heading size/weight with normal text color and start alignment, readable message text and compact spacing. The uncommitted appearance API no longer adds icons or edits title contents.
- Saver's Go to time now has a left-hand Timestamp label with the input and accessible format guidance in the control column; stack labels/controls at viewport widths of 480px or less. Note-decision and author-format messages are plain text. Preserve existing choices, warning actions, serialization, focus, validation and playback checks. Property Porter inherits plain headings only; its intentional conflict/selection/scroll/focus/keyboard styles remain untouched. Steady Links was inspected as a reference and not modified or rebuilt.
- Updated the standard, contributor guidance and Saver README. Browser regressions first failed against the decorated version, then passed, checking normal heading color/native size, absence of icons/hints/intro panel in the time form, desktop/narrow alignment, readable accessible format guidance, no action divider, unchanged native headings, Tab order, visible focus, errors and Enter submission. A message specimen verifies transparent background, no side border/padding and normal 16px fixture text. Visually inspected the simplified light/dark fixtures; actual Obsidian main/pop-out appearance/focus remains manual.
- Final validation: commons `npm run check` (376 tests), both configured consumer production builds, Saver `npm run test:run` (1,421 tests), Property Porter `npm run test:run` (286 tests), and the two targeted light/dark Chromium modal tests at 1024px/320px all passed.
- Verified `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` (build start 1794803098334 ms; mtime `2026-11-16T04:25:16.331Z`) and `C:\Users\scott\repos\obsidian-property-porter\main.js` (build start 1794803098273 ms; mtime `2026-11-16T04:25:11.037Z`). Both contain `commons-modal-control` and the two-column grid fingerprint and no longer contain `data-commons-modal-icon`. All three changed original repositories remain on `commons-adoption`, uncommitted/unpushed. No tags, releases, installs, vault-link/settings changes or note writes.
- Next: reload Saver and Property Porter and smoke-test the simplified dialogs, including a focused pop-out. Other consumers are unchanged and can adopt the documented standard during their own modal work.

## 2026-11-15 - Establish a shared, opt-in modal appearance

- Add `applyModalAppearance` to `commons/modal`: Property Porter's existing accent title typography, optional decorative icon badge and viewport-constrained compact/standard widths. Shared optional content classes provide tinted message panels, labeled timestamp fields, visible validation, wrapping action rows and shortcut hints. Styles install once in the modal's owning document, including pop-outs.
- Adopt the frame in Saver's time, note-decision and author-format dialogs. Go to time is compact with a full-width labeled field and Enter/Esc hints. Existing validation, playback-session checks, choices, warning/primary button classes, action order and serialized prompts remain intact.
- Property Porter's three plain-modal surfaces use only the shared title styling, replacing identical local declarations. Preserve every conflict-card, selection/focus, scroll-frame, footer, control and keyboard rule. No blanket reset or other-consumer migration; `docs/modal-appearance.md`, the architecture index and AGENTS document the standard and preservation boundary.
- New shared-helper tests failed before implementation, then passed, covering content/handler/focus preservation, repeated application and isolated per-document styling. Saver's real-DOM prompt tests cover multiline messages, warning actions, serialization/dismissal, conditional author corrections, validation and simulated pop-outs.
- Validation: commons `npm run check` passed (376 tests); both configured consumer production builds passed; Saver `npm run test:run` passed (1,421 tests), Property Porter `npm run test:run` passed (286 tests); targeted Chromium modal tests passed in light/dark themes at 1024px/320px, checking geometry, unchanged native headings, visible focus, errors and Enter submission. Visually inspected both browser-fixture screenshots; actual Obsidian main/pop-out appearance and focus still need manual confirmation. The browser test initially needed the existing Node-only `crypto` import externalized, consistent with Saver's other browser fixtures.
- Verified `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` (build start 1794801683270 ms; mtime `2026-11-16T04:01:39.340Z`) and `C:\Users\scott\repos\obsidian-property-porter\main.js` (build start 1794801683465 ms; mtime `2026-11-16T04:01:40.159Z`), both with `data-commons-modal` and `commons-modal-actions`. All three original repositories remain on `commons-adoption`, uncommitted/unpushed. No tags, releases, installs, vault-link/settings changes or note writes.
- Next: reload Saver and Property Porter and check their dialogs in the main window and a focused pop-out. Other consumers can opt into this standard during their own modal work without losing intentional styling.

## 2026-11-15 - Align page-color fallback matching

- The settings fallback now chooses the lowest matching rule, includes normalized inline and frontmatter tags, and respects Page Color Prop's disabled UI-label setting. A matching rule without a stored color does not allow an earlier rule to win. Existing live-color resolution and enabled direct-frontmatter fallback remain in place.
- Move the existing tag preparation unchanged into `commons/color`; Page Color Prop calls the same helper. File Palette search and Property Porter's copy/merge logic are unchanged. New priority, tags, and disabled-label regressions failed before the fix; direct-frontmatter fallback is covered too.
- Validation: commons `npm run check` passed (374 tests); configured consumer production builds and unit tests passed for Page Color Prop (114), File Palette (186), Property Porter (286), and Perplexity Saver (1,392). The tests predate only a source-comment edit. Each root `main.js` is newer than the final 2026-11-15T20:58:54Z build start; the first contains the shared tag helper and the other three contain the disabled-label and reverse-rule-scan fingerprints.
- Verified artifacts: `C:\Users\scott\repos\page-color-prop\main.js`, `C:\Users\scott\repos\obsidian-file-palette\main.js`, `C:\Users\scott\repos\obsidian-property-porter\main.js`, and `C:\Users\scott\repos\obsidian-perplexity-saver\main.js`. All checkouts are on `commons-adoption`. No tags, releases, installs, vault-link changes or note writes.
- Next: reload the rebuilt plugins and manually verify colored file suggestions, overlapping rules, inline tags, and disabled UI-label coloring in Obsidian.

## 2026-11-15 - Match multiple page-color list values

- Page Color Prop now allows multiple selected values for list properties. Contains matches any selected entry; Exact matches the entire list independent of order. Existing string-valued rules remain valid, and multi-value rules persist as arrays. Switching a multi-value rule to a scalar property preserves the values and warns that scalar Exact requires one value.
- Move the shared rule-value comparison into `commons/color` so the plugin and its settings fallback use the same list and numeric matching. Fix empty Contains matching every scalar and numeric Exact failing on equivalent representations such as `1` and `1.0`. The fallback's older priority and inline-tag differences remain unchanged.
- Align Property, Match type and Value inputs on a shared grid row, including when ten chips wrap; stack fields at narrow widths. Metadata resolution can upgrade a picker to list mode while preserving an in-progress draft and focus in its owner document. A Chromium layout simulation checked zero, one and ten chips, status text and narrow stacking; actual Obsidian and focused pop-out checks remain manual.
- Validation: commons `npm run check` passed (lint, typecheck, 370 tests); Page Color Prop `npm test` passed (114 tests), and its configured consumer production build passed. File Palette (186 unit tests), Property Porter and Perplexity Saver (1,392 unit tests) also passed their configured production builds. Each built `main.js` is newer than its build start and contains the changed matcher fingerprint.
- Verified artifacts: `C:\Users\scott\repos\page-color-prop\main.js` (build start 2026-11-15T20:26:05Z; mtime 2026-11-15T20:26:14.948Z), `C:\Users\scott\repos\obsidian-file-palette\main.js`, `C:\Users\scott\repos\obsidian-property-porter\main.js`, and `C:\Users\scott\repos\obsidian-perplexity-saver\main.js`. All checkouts remain on `commons-adoption`. No tags, releases, installs, vault-link changes or note writes; push was not requested.
- Next: reload Page Color Prop and check the rule editor and list matching in Obsidian, including a focused pop-out. Reload the other rebuilt plugins when their updated shared color fallback is needed.

## 2026-11-15 - Centralize File Palette's file-type registry adapter

- Move the undocumented `app.viewRegistry.getTypeByExtension(extension)` access out of File Palette into `src/internals.ts`, exported as `getRegisteredViewType` through `commons/workspace`. Normalize extension case, retain the native receiver, query the live registry on every call, and guard missing/throwing/malformed APIs. Return `undefined` only for an unregistered extension; return `null` with an error log for unavailable/incompatible registry access.
- File Palette now imports the adapter and retains its explicit user-visible unavailable-registry error rather than misclassifying files as unsupported. Its listing, hidden-path ribbon, read-only view, text decoding, settings and file-opening policy remain plugin-owned. No dependency or public-API removals, new module, tags or releases.
- Seven commons registry cases failed before implementation, then passed. Extend the private-structure guardrail to forbid `.viewRegistry` outside `internals.ts`. The consumer adoption test verifies delegation and that an unavailable registry does not open a new leaf.
- Validation: `npm run check` passed in the original commons checkout (lint/typecheck/368 tests); File Palette `npm run test:run` passed (186 tests); `node scripts/consumers.mjs check obsidian-file-palette` passed its production lint/typecheck/bundle. Verified `C:\Users\scott\repos\obsidian-file-palette\main.js`, build start `1794770814840` ms, mtime `1794770826278.321` ms, containing `commons/workspace: could not read file type registry`.
- Both original checkouts remain on `commons-adoption`; the user authorized committing and pushing the companion commons/consumer changes, including File Palette's earlier unpushed viewer/startup commit `948b58f`. No other consumer was rebuilt because this is an additive adapter used only by File Palette. Next: reload File Palette and smoke-test normal Markdown and read-only CSS/JSON opening in Obsidian; no behavior change is intended.

## 2026-11-15 - Make the instruction hierarchy task-scoped

- Compact chezmoi's canonical global workflow; cache exact instruction text and validation for unchanged inputs, scope referenced guides, and eliminate duplicate composite checks/rebundles.
- Give commons, every inventoried local consumer and both plugin templates a docs/publication-only fast path. Retain branch/identity/message/hooks, remote verification, source regressions and affected-consumer checks. Dependency-free junction edits need no install.
- Move Next Tab Group, Incremental Search, Visible Cursor and Steady Links' detailed regression sections into conditionally read guides, retaining short always-loaded safety indexes. Preserve the detailed behavior rules; replace Next Tab Group's unconditional ten-patch history read with a bounded lookup only when current code/tests leave a question unanswered. Keep templates usable without personal rules.
- Validation for this instruction-only task is diff/text/link/guide-preservation checking, existing changed-Markdown formatting and chezmoi render parity. No application checks, browser suites, package installs or consumer rebuilds are warranted; runtime code/artifacts are unchanged.
- Publication is authorized for all affected original repositories on their existing branches; no tags, releases, checkout/vault-link changes or history rewrites. New Kilo/Delta/Gemini/Copilot sessions are required to load rendered global rules.

## 2026-11-14 - Complete insertion safety, shared flash and publication documentation

- Completes the two insertion phases below: Saver's timestamp/image placement uses safe local boundaries and the initial notes area, ordinary notes require no literature metadata, commands/buttons share selection resolution, and screenshots use the captured frame's playback clock. No global document-end fallback or automatic time sorting.
- New Saver CodeMirror target marker shows the resolver's adjusted location while unfocused, using mapped pending-capture anchors. It changes no text/cursor position and does not scroll or unfold the note. A default-on declarative **Show insertion target** control toggles it; owner-window focus/blur refresh covers pop-outs.
- Explicit clipboard fallback handles missing, closed, Reading, read-only or ambiguous note editors and lost capture targets. Screenshot saving retains captured video/path/time through asynchronous work, preserves the PNG for copied embeds, and rejects a changed video during pixel capture. Clipboard failures are visible; errors after a document-changing insertion never copy a possible duplicate. Each insert still makes one document-changing transaction.
- `commons/flash` is the only shared renderer: left/right/centered, duration 200-1500 ms (default 1000), width 4-30 characters (default 15), CSS-color gradients, per-document styles and owner-window cleanup. Visible Cursor's local renderer/tests/CSS are removed; movement triggers and character decoration stay local. Saver's marker/placement/clipboard policies remain consumer-owned.
- Reconciled all three READMEs, active architecture/migration/plan instructions and plugin findings. Document live `commons/os` raise/capture and `commons/color` page-color exports accurately; general color parsing/contrast remains planned. Active migration/publication uses original `commons-adoption` checkouts and root-artifact verification, not vault discovery, new topic branches or ordinary pushes to main.
- Final validation passed: commons lint/typecheck/361 tests; both configured consumer production builds; Saver lint/typecheck/1,350 units in 68 files and the targeted Chromium actual-marker/focus/narrow-toolbar test; Visible Cursor lint/typecheck/163 units plus all 27 browser tests. Saver's Playwright config has one unnamed Chromium project, so the targeted command omits `--project=chromium`. No dependencies were installed or changed; the commons manifest adds only its flash export/type mapping.
- Verified `C:\Users\scott\repos\obsidian-perplexity-saver\main.js`, build start `2026-11-15T01:06:16.527Z`, mtime `2026-11-15T01:06:17.772Z`, with **Next insert below**, **copied to clipboard instead.**, **The video changed while capturing the frame.** and **commons-flash-line**. Verified `C:\Users\scott\repos\obsidian-visible-cursor\main.js`, build start `2026-11-15T01:06:16.545Z`, mtime `2026-11-15T01:06:16.785Z`, with **commons-flash-line**.
- The user requested committing and pushing all three repositories. Their companion commits include the complete renderer migration, Saver behavior/regressions and these tracking docs on `commons-adoption`, retaining existing Git identities/hooks and publishing explicit adoption refs without tags. No releases, vault-link/settings/note edits or old-worktree cleanup.
- Next: reload Saver and Visible Cursor, then check quote/top-of-note and ordinary-note placement, command/button parity, screenshot frame-time links, unfocused markers and clipboard feedback in real Obsidian, including focused pop-outs. Browser simulation does not verify native Obsidian/window focus; the reported runtime screenshot discrepancy was not reproduced, but capture identity/time is now frozen explicitly.

## 2026-11-14 - Correct Saver local fallbacks and insertion action consistency

- User's screenshots showed the prior global document-end fallback placed timestamps under a later heading and treated a startup cursor above source material as safe. Saver now continues an adjacent list after an unsafe block, or inserts immediately below the block; properties/transcript/opening positions use the initial notes area. Lists keep their children and numbering, empty final items are reused, and malformed blocks crossing the transcript boundary produce a clear error.
- Video use/insertion supports any associated Markdown note. Reuse `hasLiteratureNoteCategory` against Obsidian's metadata cache: only explicit `category: literaturenote` (string or array, case-insensitive) enables generated info/bibliography/Zotero-note preamble handling. Folder/filename/callout presence is not an identity test; missing cache/category uses ordinary-note rules, not a rejection.
- Timestamp commands, video button and transcript buttons resolve a valid explicit selection in visible associated transcript panels, otherwise playback, independent of focus. Reject conflicting selections; ignore other notes/videos and invalidate selection on video/timing changes. Video button shows the chosen time. Added **Video: insert current playback timestamp** for an intentional playback-only insertion.
- Screenshot commands, camera insert action and explicit menus were already routed through the same capture method. Regression tests now prove command/button destination parity, local list placement for both whole pictures and snips, unchanged clipboard, and frame-time rather than selected-transcript-time timestamps. Both timestamp/image placement use the same resolver and the existing `commons/flash`.
- Saver lint/typecheck and all 1,319 unit tests pass; targeted Chromium actual-toolbar test passes at 240/320/700px with **Insert 2:12:34**. Verified `C:\Users\scott\repos\obsidian-perplexity-saver\main.js`, mtime `2026-11-15T00:10:24.486Z`, for **in the initial notes area**, **Conflicting transcript selections** and **Video: insert current playback timestamp**. Commons API/source unchanged; no library or other consumer rebuild required for this follow-up. Original Saver/commons checkouts remain on `commons-adoption`, uncommitted/unpushed; old worktrees and vault links remain untouched.
- Next: reload Saver and confirm the user's quote/top-of-note cases, ordinary-note insertion and command/button parity in real Obsidian, including focused pop-outs. Browser simulation does not verify native Obsidian focus.

## 2026-11-14 - Shared line flash; safe Saver note insertion

- New `commons/flash`: `flashEditorLine(editor, coords, options)` plus shared `LINE_FLASH_MODE_LABELS`, `LINE_FLASH_DURATION`, `LINE_FLASH_SIZE` and formatters. It injects its keyframes once per document (pop-out safe), replaces an existing flash in the same editor, and uses one class (`commons-flash-line`), so Visible Cursor's and Saver's flashes replace rather than stack. Colors are any CSS color, mixed with `color-mix`.
- Visible Cursor migrated: `src/services/flashRenderer.ts`, its test and the flash CSS are deleted; settings use the shared vocabulary (its local "Off" option stays). Full build and 163 tests pass; root `main.js` contains `commons-flash-line`.
- Saver: `blockInsertion` now resolves a safe position with `@lezer/markdown` (GFM) instead of splitting text at the cursor, and reports `moved` text for a notice. The early transcript refusal is gone; a transcript cursor redirects to the end of the notes. `focusNoteInsertionTarget` flashes the cursor line via `requestMeasure`; settings **Highlight inserted line** plus duration/width are declarative. Check, 1,290 tests and fingerprints pass.
- Surprise: a top-level tab/4-space-indented line parses as an indented code block, so sibling tests need a parent `- ` line.
- Next: user reloads both plugins and tries inserts in Obsidian (including a pop-out); commit when asked. Possible follow-ups: a visible insertion-target marker and a clipboard fallback.

## 2026-11-14 - Restore Saver timestamp workspaces and remembered pane geometry

- User chose restoration of the last pane combination and geometry over the current default. Saver timestamp mouse/keyboard activation now initializes a missing session with the saved note/video configuration, using the existing default only on first use or a changed video. Existing associated media keep their current arrangement; transcript-row and explicit single-panel commands retain their existing intent.
- Added commons `capturePaneArrangement`/`restorePaneArrangement`, validated serializable pane trees, public split/pop-out creation, nested orientation/proportion restoration, sidebar width and separate pop-out bounds. Only `internals.ts` reads the native split tree or calls `setDimension(percent)`/`setSize(pixels)`; signatures were checked in installed Obsidian 1.15 application code. No whole-layout/persistence APIs, unrelated file state or vault scanning. Preserve unrelated sibling space; failed view initialization cleans up only new leaves/empty pop-outs. The existing open literature note anchors restoration.
- Saver saves configurations separately from playback progress, records rearrangements/resizes, migrates note-path rename/delete keys, retains the last full configuration through individual/all-media closure, and rejects invalid saved records with visible feedback. The picker is now **Video: reopen or change workspace...**, with **Reopen last workspace / Open initial workspace** labels. Settings are **Initial video workspace**, **Initial video viewer location** and **Initial transcript panel location**. IDs/stored preferences/hotkeys stay intact; README and commons architecture document the precedence and first-use limitation.
- The audit also found a fresh transcript-only session could retarget another note's player. It now keeps its requested panes, pausing other playing video in that window before starting background audio; paused-player updates no longer kill that audio, while starting the player still stops it. Existing session-retargeting behavior is preserved. Timestamp clicks play at the clicked time, not saved progress; ordinary picker reopening retains the paused Resume/Start choice.
- Failing-first timestamp regression, all three initial combinations, saved geometry/reload precedence, changed-video behavior, teardown retention, unavailable-layout errors and playback-isolation tests pass. Commons tests assert nested 60/40 and 62.5/37.5 proportions, unchanged unrelated sibling space, sidebar 380px width, negative-monitor pop-out bounds, validation and cleanup. Final Saver production lint/typecheck/bundle and **1,257 tests**, commons full lint/typecheck/**356 tests**, and diff whitespace checks pass. The consumer check utility also passed during integration.
- Verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T18:03:36.917Z`, with **Initial video workspace** and **Reopen last workspace** fingerprints. Both original checkouts remain on `commons-adoption`: Saver is committed and pushed as `4a9627b6172ccc8c4f2163388243882cb7d8c299`; commons source base is `94f52826811a0b306294d92902578c08dcc70468`, with the targeted geometry API and tracking changes included in this companion commit under the user's explicit commit/push request. The unchanged artifact was rechecked after committing and remains newer than all Saver source files. Existing identities/hooks are preserved; no releases/tags, installs/dependency changes, other consumer rebuilds, notes/settings/vault-link edits or helper processes.
- Next: reload Saver and confirm real Obsidian split/pop-out geometry and playback. The debugging port was unavailable, so actual application/native-window behavior was not exercised; browser tests were not run. Configurations already closed before this update cannot be recovered: open/arrange the desired workspace once to seed its geometry.

## 2026-11-14 - Commit one-action media cleanup

- At the user's request, committed Saver's validated direct-close command, both More-menu entries, closed-note preservation, regressions and documentation as `eba6ac4d6c29cdc2d8eb0cdfdc45891766553766` on the original `commons-adoption` checkout. Saver's tree is clean; this supersedes the uncommitted status below. No push was requested or performed.
- Source remains unchanged from the completed production build, 1,246 Saver unit tests, Chromium narrow-toolbar check and commons full check/350 tests. The verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` remains the build at `2026-11-14T17:15:59.430Z`; no rebuild was needed for committing. Existing identities and hooks were preserved.
- Commons contains only the tracking updates and this commit checkpoint following `2ade54e`, committed under the same authorization. Both original checkouts remain on `commons-adoption`; no tags, releases, dependencies, user-data or vault-link changes. Reload Saver for actual Obsidian/pop-out confirmation.

## 2026-11-14 - Close Saver's player and transcript together without reopening a closed note

- Added **Video: close player and transcript** (`video-close-media`) to Saver's command palette/hotkey settings and **Close player and transcript** to both existing More menus. No new toolbar buttons or shortcuts assigned. Menu actions capture their own note path instead of using whichever pane becomes active. The existing transcript X still closes only that pane; independent note closure remains unchanged.
- Reuse Saver's existing Note-only workspace cleanup, including commons leaf/window helpers, stopping background playback, preserving bookmarks, closing associated media across windows and focusing an open note. The user explicitly chose to leave an already-closed note closed: only the new close action suppresses note reopening; the workspace picker's existing behavior is unchanged. Other notes' media and the default workspace layout are untouched. Commons source/API is unchanged.
- Failing-first tests cover command registration, invocation from note/video/transcript, preserving note/progress/unrelated player/defaults, both More menus in main/second-document stand-ins and cleanup with no open note. Saver production lint/typecheck/bundle and all **1,246 unit tests**, commons full check/**350 tests**, and the existing actual-view Chromium 240/320/700px toolbar check pass. Diff checks pass.
- Verified fresh root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T17:15:59.430Z`, after build start `2026-11-14T17:15:27.126Z`, containing **Close player and transcript**. Saver changes follow published `cf0c121`; commons tracking changes follow published `2ade54e`. Both original checkouts remain on `commons-adoption`, with this new task uncommitted/unpushed. No dependency installs, other consumer rebuilds, tags, releases, settings/note writes or vault-link changes.
- Next: reload Saver and use either More menu or assign the new command a hotkey; real Obsidian/focused-pop-out closure remains manual. No helper processes remain.

## 2026-11-14 - Commit and publish transcript repair and explicit video resumption

- At the user's request, committed all pending Saver changes as `cf0c121439aa0f17eb87befc06dfc5b9a9cdc19e` directly on the original checkout's `commons-adoption`, then pushed the explicit branch to `origin/commons-adoption`. Remote verification matches that exact tip and Saver's tree is clean. This supersedes the uncommitted/unpushed status in the three entries below.
- Source is unchanged from the completed validation: Saver production lint/typecheck/bundle, 1,240 unit tests, the actual-view Chromium 240/320/700px toolbar check and commons full check/350 tests passed. The verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` remains the build at `2026-11-14T09:23:20.338Z`; no new build was necessary for committing. Existing Git identities and hooks were preserved; no tags, releases, dependency installs, note/settings writes or vault-link changes.
- Commons has only the pending tracking updates and this publication checkpoint, following `42bf76f`; they are being committed and published under the same authorization. Both original checkouts remain on `commons-adoption`. The user's follow-up about closing media is answered by the existing **Video: choose workspace... / Note only** action, which closes both media panes while keeping the note and saved position; no additional closing behavior was changed.
- Next: reload Saver and confirm transcript repair and both playback choices in real Obsidian, including a focused pop-out. Actual application interaction remains manual; no helper processes remain.

## 2026-11-14 - Make video resumption explicit without adding toolbar controls

- Implemented the user's preferred resume/restart behavior in Saver's existing `VideoView` and opening/retargeting paths. A reopened video with saved progress loads paused at zero; its existing Play button temporarily says **Play...** and opens a native **Resume at … / Start from beginning** menu. Neither selection is automatic. The picture, Space/K and an attached transcript's Play use the same path; reusing another note's visible player from transcript Play also asks. After choosing, the normal icon-only Play/Pause returns. No new toolbar buttons, settings or recurring modal.
- Pending resume time is separate from actual playback time and serialized with the view. Manual closure and workspace bookkeeping preserve an unchosen bookmark. Explicit transcript timestamps, timeline navigation and skip/Home/End resolve the choice; stale menus cannot seek a changed player or undo later timestamp navigation. Live background-audio-to-video handoffs retain position, rate and playing state. Transcript-only background audio otherwise retains its existing behavior.
- Failing-first regressions cover paused reopening, both choices in main/second-document stand-ins, pending-state restoration/closure, workspace bookmark preservation, timestamp precedence and transcript Play retargeting. Saver's full **1,240 unit tests**, production lint/typecheck/bundle, commons full check/**350 tests**, and the actual-view Chromium narrow-toolbar check pass. **Play...** fits at 240/320/700px without overflowing or splitting its transport group. Fixed a test's missing `VideoView` type narrowing after the first production typecheck rejected it; the final build passes.
- Verified fresh root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T09:23:20.338Z`, after build start `2026-11-14T09:23:09.975Z`, containing **Start from beginning**. Both original repositories remain on `commons-adoption` (Saver base `d3f1181`, commons base `42bf76f`); the preceding transcript fixes and this change remain uncommitted/unpushed. Commons source/API is unchanged; only these tracking docs changed here. No dependency installs, other consumer builds, tags, merges, note/settings writes or vault-link changes.
- Next: reload Saver and confirm reopening the video offers the two Play choices, while a transcript timestamp goes directly to that time. Actual Obsidian/real focused-pop-out interaction remains manual; the browser fixture verifies layout, not a real YouTube session. No helper processes remain.

## 2026-11-14 - Warn on opening untimed transcripts and offer native redownload

- Follow-up to the creation-path fix below: the user reported no opening popup and no repair control, then explicitly clarified that the desired UX is a warning popup with a redownload choice, not a new button. Added Saver's `registerCaptionTimingRepair` in the existing caption-timing module and registered it during plugin load. File-open, active-leaf-change, metadata-ready and layout-ready cover ordinary, late-indexed and restored active notes. A source-scoped session guard prevents repeated declined prompts; stale reads, background notes and unloaded sessions cannot open one. Healthy compact/native and legacy acoustic timings stay quiet.
- The popup now says **Transcript timing needs repair**, warns that sentence times may repeat or be inaccurate, and offers **Redownload transcript / Cancel**. Nothing is downloaded or written before acceptance. Redownload saves the fetched native per-caption format, not just word offsets onto the old lossy blocks; changed wording/usable bounds still require the existing explicit replacement confirmation. Cancellation, download failure, concurrent edits and verification retain their safety gates. Malformed saved timings log an explicit warning and can be repaired after consent.
- Removed the obsolete Caption word timing opt-in and discard its saved off preference on load, so it cannot suppress the opening prompt or existing command/More repair action. No added toolbar button or permanent missing-timing banner remains; the temporary button, CSS and browser-test changes were removed at the user's correction. Main/simulated-pop-out tests cover the existing More action, and the source-global scan now includes caption timing.
- Failing-first regressions establish the missing opening popup, hidden command/action and lossy redownload. Final Saver production lint/typecheck/bundle and all **1,232 unit tests**, plus commons full check/**350 tests**, pass. Verified fresh root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T09:03:04.902Z`, after build start `2026-11-14T09:02:49.308Z`, with both popup title and **Redownload transcript** fingerprints. A Chromium check passed during the temporary button iteration; it is not claimed as popup validation. Actual Obsidian/Zotero and real pop-out confirmation after reload remain manual.
- Both original checkouts remain on `commons-adoption` (Saver base `d3f1181`, commons base `42bf76f`), with this follow-up and the creation fix uncommitted/unpushed. Commons source/API is unchanged; only tracking docs changed here. No notes, vault links or runtime settings were edited, no dependencies installed, no tags/releases/merges, and no helper processes remain. Next: reload Saver, open the bad note and choose **Redownload transcript** in the automatic warning; the good note should not prompt.

## 2026-11-14 - Stop legacy block preferences discarding timings in new Zotero notes

- Fixed Saver's new-note creation path on the original `commons-adoption` checkout, following `d3f1181`. The JSON3 implementation was present, but `transcriptFormat: "blocks"` still selected a lossy formatter after fetching, dropping native word offsets and exact caption bounds. Removed that download branch, the obsolete settings dropdown/type and server/writer plumbing. New downloads always use the existing native formatter; Paragraphs/Sentences/Captions remain presentation choices. Existing notes and their legacy parsers are untouched.
- Read only the two note paths explicitly supplied by the user. The newly created failing note has 120 five-caption blocks and no timing cache; the known-good note has 596 captions and compact word offsets. Downloaded the public video's actual JSON3 through its iOS player response and replayed the production parser/storage/view pipeline: legacy formatting exactly reproduces the reported duplicate timestamps and 186 approximate starts; the fixed downloader, even with obsolete block options supplied, matches all 209/209 sentence texts/times/precision flags in the good note, with zero approximate starts. No note content was uploaded or modified. Removed the temporary replay test and diagnostic script; permanent synthetic regressions fail on the original writer/downloader and pass after the fix.
- Kept the existing consent-based Get timings flow and explicit Cancel/Replace transcript popup unchanged; its tests pass, including wording/bounds mismatch, cancellation and safe replacement. Documented recovery for already-created bad transcripts in Saver README. Users must reload Saver to activate the rebuilt code; existing notes are not silently rewritten. Get timings remains gated by the existing Caption word timing preference.
- Final validation: Saver production lint/typecheck/bundle through `node scripts/consumers.mjs check obsidian-perplexity-saver`, all **1,221 unit tests**, commons full check/**350 tests**, and bundle verification pass. Verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T08:46:23.506Z`, after build start `2026-11-14T08:46:08.042Z`, containing **New transcripts always retain native YouTube word timings.** No visual/player interaction changed; browser tests and actual Zotero/Obsidian creation after reload were not run.
- Both original repositories remain on `commons-adoption`: Saver base `d3f1181`, commons base `42bf76f`, with this task uncommitted/unpushed. Commons source/API is unchanged; only tracking documents changed here. No tags, merges, dependency changes/installs, other consumer rebuilds, settings/vault-link changes, user-note writes or helper processes. Next: reload Saver and create a fresh video note; use More -> Get timings with its confirmation for an already-created block transcript.

## 2026-11-13 - Commit Saver's reading and video-control revisions

- At the user's request, committed both approved UI passes as Saver `7ef59fb788c85a63adbfcc72f48e2e2b74cc2f19` directly on the original checkout's `commons-adoption`, advancing `5ad832c` without a branch switch or merge. Saver's tree is clean. This supersedes the uncommitted status in the two implementation entries below.
- Source was unchanged since the completed validation: Saver lint/typecheck/production build, 1,188 unit tests, 17 Chromium checks and commons full check/350 tests passed. The verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` remains the build at `2026-11-14T04:13:38.547Z`; no rebuild or test rerun was needed for committing. Existing Git identities and hooks were preserved, and the complete structured commit message was inspected.
- Commons changes are tracking documents only, following `e748659`. Both original repositories remain on `commons-adoption`; no push, tag, release, dependency/install, other consumer rebuild or user-data change. Next: reload Saver and confirm real Obsidian/pop-out behavior; the unrelated Properties freeze remains unresolved.

## 2026-11-13 - Saver quiet reading, stable sentence capture and persistent video help

- Implemented the user's refined quiet-reading recommendations in the original Saver checkout on `commons-adoption`, preserving the preceding approved UI work. Video transport now explicitly says **-10s / Play / +10s**, with up/down sentence/caption navigation, direct **Insert time / Copy** actions, quiet time/duration beside the timeline, and a direct question-mark button. Persistent, owner-document keyboard help shows actual assigned cross-pane shortcuts first and distinctly labels player-only aliases; no command IDs, bindings or note-typing behavior changed. The existing capture preference now applies only to the camera, with its saved values and alternatives preserved.
- Paragraphs render plain prose without inline timestamps or moving sentence shading; only a subtle gutter marker tracks the playing paragraph. Explicit click/keyboard selection stays stable while playback advances and offers insert/copy of that sentence's own timestamp, retaining approximate-start markers. Insertion reuses tracked note anchors and existing list/focus utilities, pauses associated playback without seeking, preserves note text and releases the anchor on failure. Sentence/caption views retain their timestamps and playback shading. Counts and timing share **More / Transcript details**.
- **Follow video** defaults on while respecting an existing explicit global off preference. Manual pointer/wheel/touch, keyboard page scrolling, search and row browsing visibly suspend it without timeout resumption. Turning it on reveals and tracks playback; **Show playing passage** reveals once without enabling follow, seeking, starting playback or replacing selection. Programmatic opening/revealing no longer counts as manual selection. Placement controls name their destination (**Beside video** when below; **Below video** otherwise), and moves retain selection/follow state.
- Fixed search routing from native pane chrome or the active pane's blank background, without requiring row selection, through existing commons search/focused-leaf APIs. Focused controls in other panes are not claimed. Final review caught a guard accidentally inside the pane loop; a failing-first multiple-transcript regression now prevents stopping at an unfocused earlier pane. Language/caption-fallback warnings use a plugin-session shared set, preventing repeated toasts when orientation replaces the view.
- Failing-first main/simulated-pop-out regressions cover quiet selection, insertion, warning lifetime, pane/background search and keyboard scrolling. Actual-source Chromium checks verify 240/320/700px toolbars, stable selection, transparent playing prose, gutter markers and persistent help. Strengthening the test beyond mere visibility exposed an 18px collapsed help panel: non-shrinking bounded help fixes it. Also corrected the browser fixture to model loaded-video empty-state/callback behavior instead of leaving the empty hint visible. Help now has at least 60px readable height at the tested widths, with no horizontal or vertical video-pane overflow.
- Final validation: Saver lint/typecheck, all **1,188 unit tests**, all **17 Chromium checks**, commons full check/**350 tests**, and `node scripts/consumers.mjs check obsidian-perplexity-saver` production build pass. Verified fresh root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T04:13:38.547Z`, after build start, containing **Show playing passage**, **While the player is focused** and **Insert selected timestamp into note**. Updated Saver README and settings wording.
- Saver remains on `commons-adoption` at base `5ad832c`; commons remains on `commons-adoption` at base `e748659`, with tracking documents only and no library source/API change. This task and the preceding UI work remain uncommitted/unpushed. No tags, other consumer rebuilds, dependency changes/installs, user-note writes, vault-link/settings changes or helper processes. Next: reload Saver and confirm the experience in real Obsidian and a real focused pop-out; stand-in documents/browser fixtures cannot fully verify those. The unrelated Properties freeze remains unresolved.

## 2026-11-13 - Simplify Saver's transcript and video reading controls

- Implemented the approved interface changes directly on Saver's original `commons-adoption`, following `5ad832c`. The transcript offers only **Paragraphs** (default), **Sentences** and **Captions**, automatically reusing matching saved timing even when optional caption fetching is disabled. Legacy original-paragraph and aligned-sentence states restore into their replacements without dropping filter/pin preferences. Removed Compare and permanent successful-timing status; conditional fetching, offline compaction, cancellation, timing details and keyboard help live in native More menus.
- Replaced the transcript Layout menu with direct pane-chrome and below/beside icons, using the existing commons-backed orientation calculation. Quiet title/counts, conditional custom close and transcript-only **Previous / Play / Next**, followed by timestamp insertion, reduce clutter without removing native top-window/stacked controls. Manual scrolling, search and row navigation suspend automatic following until **Resume following**; resuming follows current playback without seeking or starting it. Existing source-position preservation, search policies and hotkeys remain.
- Video controls now form transport, transcript-navigation, capture and view groups. Adjacent previous/next buttons name their current sentence/caption unit; timestamp and screenshot stay together, transcript uses a document icon, speed always displays including 1x, and zoom/browser/help move to More. Owner-document menus, capture alternatives and keyboard controls remain intact. README documents the new interface.
- Failing-first main/simulated-pop-out regressions established the missing behavior. Updated dependent command fixtures to select captions explicitly instead of assuming the former default, and supplied the missing native DOM shim. Browser testing found a real hidden-playback CSS regression (inline-flex overrode `hidden`), now fixed. The new actual-view browser harness models native icon replacement and calls Obsidian's resize hook; stale mock stage geometry was not a production layout bug.
- Final validation: all 1,178 Saver unit tests, 17 Chromium transcript/video checks, commons full check/350 tests and configured consumer production build pass. Actual rendered controls fit 240/320/700px panes, including hours-long durations and 1.75x speed, with whole task groups intact and conditional close behavior verified. Verified fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T02:58:15.771Z`, newer than build start and containing **Resume following playback**.
- Commons source/API is unchanged; only tracking documents changed here after `e748659`. Both original checkouts remain on `commons-adoption`, with this task uncommitted and unpushed. No tags, merges, dependency changes/installs, other consumer rebuilds, user-note writes or vault-link/settings changes. No helper process was left running. Next: reload Saver and confirm appearance/playback in real Obsidian and a real focused pop-out; automated stand-in documents cannot fully verify those. The unrelated hard Properties freeze remains unresolved.

## 2026-11-13 - Archive acoustic experiments and integrate native JSON3 transcripts

- Preserved and published Saver's complete WhisperX implementation as `archive/whisperx-sentence-alignment` at `5872f9c5911891c240ada1f908e766e8aace702d`. Renamed the old local Jev experiment to `archive/jev-sentence-alignment` at `4cb0849dad804331c67425c6ed89a66bc9baf8f0` and published it; no old remote Jev branch existed. Verified both exact remote archive tips. Main/master, unrelated experiments and worktrees were untouched.
- Implemented the user's JSON3-only recommendation on authorized Saver topic `feature/json3-transcripts`, committed as `5ad832cf78ba46d69d216a454d447fdf2588c998`, then fast-forwarded the original checkout's `commons-adoption` to that exact tip. Direct TypeScript fetching/parsing now supplies captions, punctuation, native word starts and language to sentence/paragraph views. Default per-caption downloads save compact timings immediately; optional legacy block storage remains lossy. Missing native starts remain explicitly approximate, never trigger audio or inference, and unspaced later-caption anchors are retained. Removed tracked Python helpers, requirements and subprocess orchestration. No dependency changes or installs; the ignored existing `.venv-whisperx` was intentionally left untouched.
- Preserved existing opt-in preferences, hotkey IDs, untimed notes, compact caches and offline version-2 acoustic cache migration. Native refresh still asks before network access and requires explicit Cancel/Replace when wording or usable cue bounds differ. It reuses the fetched captions, verifies the compact body copy before removing the old timing property, rejects concurrent body edits and competing jobs, and respects cancellation. Actual output language replaces the previous helper's English assumption. No user note, runtime settings or vault link was changed.
- Failing-first JSON3/parser and unspaced-anchor regressions demonstrated the missing behavior. A temporary real-network Wolfers check passed through the actual TypeScript downloader, compact round trip, sentence timing and grouping: 596 captions, 3,158 words, English, all 209/209 sentence starts natively timed, all sentences preserved in 24 readable paragraphs. No Python, audio, model or note writes; removed the temporary smoke test before the full suite. Full validation initially exposed an XML-era note-creation fixture, updated to JSON3 with timing/language assertions. One search timeout under simultaneous build/browser load passed independently and in both subsequent full unit runs; no search code or timeout limit changed.
- Validation repeated after integration: all 1,169 Saver unit tests, seven Chromium transcript checks, commons full check/350 tests and `node scripts/consumers.mjs check obsidian-perplexity-saver` passed. Verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T01:20:40.685Z`, newer than build start and containing **Native YouTube sentence timings saved. No audio or model downloads.** Actual Obsidian/listening and a real focused pop-out remain manual; the unrelated hard Properties freeze remains unresolved.
- Both original checkouts are left on `commons-adoption`; Saver's topic tip is integrated and its tree is clean. Commons source/API is unchanged; this tracking update follows `bd77752`. Only the two archives were pushed as requested; the new Saver integration and commons tracking commits are local, with no tag/release or other consumer rebuild. Next: reload Saver and use **Word-timed sentences** or **Readable paragraphs**; publish the integration branches when requested.

## 2026-11-13 - Commit Saver multilingual paragraph fallback

- At the user's request to commit, saved the multilingual fallback, selected/output-language metadata, unspaced sentence mapping and approximate timing fix as Saver `5872f9c` on the original checkout's `commons-adoption`, advancing `f0bc037` without a merge or branch switch. Saver's working tree is clean. No push was requested or performed.
- Retained the preceding validation results for unchanged source: production lint/typecheck/bundle, 1,162 Saver unit tests, seven Chromium transcript checks and commons full check/350 tests. The verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` remains the build at `2026-11-14T00:47:11.821Z`. Existing Git identities and enabled hooks were preserved, and the literal structured message was inspected before committing.
- Commons changes are tracking documents only. Both original repositories stay on `commons-adoption`; no tags, releases, other consumer rebuilds or user-note writes. Next: reload Saver and select **Readable paragraphs**. Actual Obsidian/real pop-out appearance and the unrelated hard Properties freeze remain outstanding.

## 2026-11-13 - Saver adds safe multilingual readable-paragraph fallback

- New caption downloads retain the actual selected track's canonical language in a hidden transcript-section comment; a translated URL's `tlang` output language takes precedence. An English request cannot mislabel a fallback French track. Fresh validated English timing results add English metadata; offline timing reuse does not invent it. Missing, invalid, undetermined or conflicting language metadata remains unknown. Comments are excluded from transcript text and timing fingerprints. Existing notes are not rewritten automatically; README documents explicit English annotations for older notes.
- Only confirmed English uses the existing topic/cohesion and discourse heuristics. Other/unknown languages use length-balanced complete sentences without those heuristics, targeting 120 words/capping at 160. Chinese/Japanese and unknown text containing their scripts use non-whitespace grapheme lengths, targeting 300/capping at 400; indivisible longer sentences remain whole. With no observed sentence boundaries or final sentence-ending punctuation, multiple intact caption cues become the grouping units instead. The panel identifies caption units and gives a deduplicated explanatory fallback toast. No new dependency, model, download or acoustic call is needed for grouping.
- Fixed the reproducible unspaced Chinese/Japanese sentence crash by deriving native sentence/caption mapping from character offsets, not whitespace-token indices. Existing compact timing tokens can contain several such sentences: starts inside a token are explicitly approximate, never falsely precise. Text, source offsets, cue anchors, playback/search/navigation and English regional variants retain focused main/simulated-pop-out coverage. Commons source/API is unchanged.
- Regressions failed before implementation, including the Chinese crash and false precise timing. Strengthened the character-length fixture after discovering a dictionary-word fixture accidentally fit both methods: a read-only in-memory comparison of committed/current code now produces twenty 150-character paragraphs before versus ten 300-character paragraphs after, preserving all 60 sentence objects. Saver full 1,162-unit suite, production lint/typecheck/bundle, seven Chromium transcript checks and commons full check/350 tests pass; the strengthened grouping suite also passes independently (26 tests). Verified fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-14T00:47:11.821Z`, after build start and containing the unknown-caption-language fallback notice. No Python source changed; Python and live YouTube/audio checks were not rerun.
- Both original checkouts remain on `commons-adoption`: Saver base `f0bc037`, commons base `3eeef26`, with current source/tests/docs uncommitted and unpushed. No tags, merges, other consumer rebuilds, user-note writes, vault-link/settings changes or remaining helper processes. Next: reload Saver and select **Readable paragraphs**; older transcripts without metadata intentionally use the unknown-language fallback. Actual Obsidian/real focused pop-out appearance remains manual; the unrelated hard Properties freeze remains unresolved.

## 2026-11-13 - Commit Saver sentence-start timing and readable paragraphs

- At the user's request to commit, saved all pending Saver sentence-start prechecks, truthful inference feedback, automatic result-mode selection and optional readable paragraphs as `f0bc037` on the original checkout's `commons-adoption`. This advances the prior published base `6eb472a` without a merge or branch switch. Saver's working tree is clean. No push was requested or performed.
- Retained the preceding validation results for the unchanged source: production lint/typecheck/bundle, 1,144 Saver unit tests, seven Chromium transcript checks and commons full check/350 tests. The verified root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` remains the build at `2026-11-13T21:54:44.368Z`. Commit used the existing identity and hooks, with a pre-inspected structured message; no dependencies, note contents or runtime artifacts changed during committing.
- Commons changes remain tracking documents only, recording this and the three preceding implementation checkpoints. Both original repositories stay on `commons-adoption`; no tags, releases, other consumer rebuilds or background processes. Next: reload Saver and try **Readable paragraphs**. Real Obsidian/pop-out visual confirmation and the unrelated hard Properties freeze remain outstanding.

## 2026-11-13 - Saver adds optional local readable paragraphs

- Added **Readable paragraphs** to Saver's transcript format selector, available even with **Caption word timing** disabled. Existing captions, original cue-based paragraphs, timing comparison and successful-timing selection of **Word-timed sentences** remain available. This is display-only: no note rewrite, network request, Python, model execution or additional dependency/download. Commons source/API is unchanged.
- Saver's existing `src/litNote/transcriptParagraphs.ts` now groups complete punctuation-derived sentences using native English word segmentation, the existing stopword library, three-sentence TF-IDF cohesion windows, local cohesion valleys and modest discourse-cue adjustments. Dynamic programming balances readable lengths near 120 words with a 160-word cap, except for an indivisible longer sentence. It never interprets sentence-start spacing or caption display duration as acoustic silence. Boundaries remain heuristic; sponsor transitions and other topic shifts are not guaranteed to become perfect paragraph breaks.
- Paragraph wrappers contain individually focusable inline sentence spans and their timestamp links, preserving sentence search/filtering, keyboard playback and playback highlighting. Empty filtered paragraphs disappear. Reuse matching saved timings offline when timing is enabled; otherwise starts inside a caption are explicitly approximate. All local modes now retain source offsets so format switching can preserve an interior sentence position without seeking. Ordinary reloads preserve the selected mode. README and native-dropdown browser fixtures updated; no settings, vault links or default format changed.
- Read-only evaluation of the explicitly authorized saved Wolfers note: 596 captions, all 209 sentences preserved, all saved sentence starts still precise, 24 paragraphs of 104-154 words using native word segmentation, grouping in about 16 ms. Inspected opening/closing sentences to assess real boundaries, not only lengths. Verified note bytes stayed unchanged and removed the temporary smoke test. No fresh YouTube/audio/model work or user-note writes.
- New grouping, main/simulated-pop-out interface and Chromium layout regressions failed before implementation. Final Saver production lint/typecheck/bundle, all 1,144 unit tests, seven Chromium transcript checks and commons full check/350 tests pass. Verified fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-13T21:54:44.368Z`, after build start and containing **Readable paragraphs**. Actual Obsidian appearance/listening and a real focused pop-out remain manual.
- Both original checkouts remain on `commons-adoption`, Saver base `6eb472a` and commons base `a82d00d`, with this and earlier work uncommitted/unpushed. No commits, tags, merges, other consumer rebuilds or background processes. Next: reload Saver and select **Readable paragraphs** in the transcript's format dropdown. The separately reported hard Properties freeze remains unresolved.

## 2026-11-13 - Saver selects completed sentence timings and identifies actual inference

- Successful fresh timing, offline reuse and compact migration now switch matching open transcript panels to **Word-timed sentences**. The plugin passes success explicitly to the panel reload, which validates the saved cache before reusing the existing source-position-aware mode switch. Ordinary metadata reloads keep the user's mode; cancelled/failed runs, invalid/missing timing data and unrelated note panels do not switch. No playback seek/start or new pane is introduced.
- Found the unconditional **Starting local WhisperX alignment...** notice before the helper had even checked native offsets. Replaced it with **Checking YouTube sentence-start timestamps...**. The validated result now explicitly says either **YouTube timestamps only; no audio download or WhisperX inference.** or **WhisperX acoustic fallback ran for missing sentence starts.** Python/yt-dlp caption fetching is still required, but calling that helper does not mean the acoustic model ran.
- Wolfers's previously verified 209/209 native sentence starts need no acoustic fallback under the sentence-start policy. The user's particular recent run cannot be confirmed from the old generic notice alone; a bounded read-only probe of the existing local debugger endpoint timed out, so no loaded-runtime inspection was possible. No new YouTube request, note write, vault search or app change was made. Do not claim the model definitely did or did not run in that past attempt.
- New regressions failed before the fix and pass now: real panel mode/timestamps in main and simulated pop-out documents, no seek, explicit success/cancel/failure orchestration, unrelated panel isolation, and native-only versus acoustic result messages. Saver production lint/typecheck/bundle, 1,136 unit tests, ten Python tests and six Chromium transcript checks passed; commons full check passed with 350 tests. Verified `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-13T21:29:24.497Z`, after build start and containing **YouTube timestamps only; no audio download or WhisperX inference.**
- Both original checkouts remain on `commons-adoption` (Saver base `6eb472a`, commons base `a82d00d`), with this and the preceding sentence-start work uncommitted/unpushed. No tags, merges, commons source/API changes or other consumer rebuilds. Next: reload Saver; completed timing now selects its mode automatically, and the final notice distinguishes actual acoustic fallback from native caption work. Actual Obsidian/listening and real pop-out confirmation remain manual; the unrelated hard Properties freeze remains unresolved.

## 2026-11-13 - Saver checks native sentence starts before acoustic alignment

- Implemented the user's sentence-start-only timing criterion in the original Saver checkout. The existing punctuation segmenter supplies exact first-word indices to the Python helper, including starts inside captions; accepted replacement captions get fresh indices. Malformed/missing indices fail explicitly before network access. Only captions containing a missing sentence start can trigger WhisperX/audio; missing internal words remain unmatched without inference. Caption bounds, native anchors, compact storage, cache compatibility and safe atomic replacement are unchanged. Commons source/API is unchanged.
- Sentence uncertainty now depends on the first word, not every internal word. Status, saved-results notice, tooltip, consent, settings help and README describe sentence-start coverage. Existing matching notes immediately use the corrected offline interpretation; no migration or recomputation is needed. Native-only caption retrieval still uses Python/yt-dlp, but does not load WhisperX/PyTorch or invoke FFmpeg.
- Replayed the explicitly supplied Wolfers note read-only: 596 captions, 3,158 words, 58 missing native internal offsets, and all 209 punctuation-derived sentence starts natively timed. Reconstructed JSON3 from its validated saved native provenance, removing acoustic timings, then ran the actual Python parser/helper with model loading, FFmpeg and audio downloads blocked. The native-only result passed TypeScript validation and compact-storage round trip; all 209 rows retained their exact native starts without approximate markers. Note bytes stayed unchanged. Removed the temporary replay test/helper; no fresh YouTube request was needed after the earlier HTTP 429.
- Regressions failed against the old implementation and pass now: native starts with missing internal words skip inference, only required captions share the single-download fallback, replacement recomputes indices, and offline main/simulated-pop-out rows stay precise. Saver production lint/typecheck/bundle, 1,131 unit tests, ten Python tests and six Chromium transcript checks passed; commons full check passed with 350 tests. Verified `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, mtime `2026-11-13T21:04:27.689Z`, after build start and containing **Missing internal word timings do not require alignment.**
- Both original checkouts remain on `commons-adoption` (Saver base `6eb472a`, commons base `a82d00d`), with uncommitted changes; nothing committed, pushed, tagged or merged in this task. No other consumer rebuilds or user-note writes. Next: reload Saver and select **Word-timed sentences** on Wolfers; its existing cache should show 209/209 starts timed without recomputation. Actual Obsidian/listening and real pop-out confirmation remain manual. The separately reported hard Properties freeze remains unresolved.

## 2026-11-13 - Publish compact transcript timing and integrate the Saver experiment

- At the user's request to commit and push, committed Saver's compact timing storage, safe latest-caption replacement, native boundary ties and one-download/local-decoding fix as `6eb472a`. Fast-forwarded the original Saver checkout's `commons-adoption` from `372b654` through Jev removal `19e90d9` to `6eb472a`, then pushed that exact tip to `origin/commons-adoption` with tags disabled. Retained `experiment/transcript-properties-freeze` at the same tip; no branch was deleted or force-pushed.
- Re-ran validation on the integrated branch: production lint/typecheck/bundle, 1,129 Saver unit tests, nine Python tests and six Chromium transcript tests passed. Commons full check passed with 350 tests. Verified repository-root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`, rebuilt at `2026-11-13T20:33:15.385Z`, for **This avoids separate remote FFmpeg downloads for every caption.** The previous real-video acoustic smoke and sample-exact local decode probe remain applicable; no source changed while committing/integrating.
- Both original checkouts are now on `commons-adoption`. Commons has tracking-document changes only, following `c7e3c53`; this requested tracking update targets `origin/commons-adoption` too. All outgoing commit messages and existing author/committer identities were inspected, hooks stayed enabled, and no new tags, releases, library API/source changes, other consumer rebuilds or user-note edits were made.
- Integration/publication is not a claim that the hard Properties freeze is fixed. It remains unresolved, and actual Obsidian replacement/persistence and real pop-out confirmation remain manual. Next: reload Saver if needed and retry Time words / Replace transcript; preserve the old note unless timing and validation succeed. Check the final publication report for the commons tracking commit and confirmed remote tips.

## 2026-11-13 - Saver intermittent HTTP 403 during caption audio downloads

- The user's confirmed replacement failed at the second of 55 missing-offset captions. FFmpeg exit `3436169992` is signed AVERROR `-858797304`, the HTTP 403 Forbidden tag. The exact 70.200-72.500 interval downloaded successfully when retried: an intermittent remote download rejection, not a caption-boundary or forced-alignment error. The old implementation re-extracted the video and invoked remote FFmpeg independently for every affected caption.
- Replaced those remote range downloads with one normal yt-dlp audio download, followed by local FFmpeg seeks/decoding inside the same strict caption bounds. Only one caption waveform is decoded into memory at a time; original/native anchors, acoustic acceptance thresholds and uncertainty remain unchanged. The downloaded audio is hashed incrementally and removed with the job's temporary directory. Identity/duration changes, decoding failures and empty clips explicitly fail before any note replacement. Native-only and mismatch/cancel paths still download no audio or models. Consent and Saver README now explicitly disclose the full-audio download when offsets are missing.
- New regressions failed against the old implementation and now pass: two missing-offset captions share one download, FFmpeg receives local paths and exact intervals, model inputs remain bounded, anchors stay fixed, temporary audio is cleaned, and decoder failures/empty output surface errors. All nine Python tests pass. A real FFmpeg synthetic-waveform probe reproduced the exact absolute 1.250-3.500 interval at sample precision (36,000 samples).
- A temporary end-to-end smoke ran the reported video's latest captions through the actual audio download, local decoding, WhisperX fallback, TypeScript timing validator and compact-storage round trip in 95.86 seconds. All caption first-word anchors remained exact and accepted acoustic timings were produced. This is actual acoustic execution, unlike the preceding native-only smoke; no note was opened or modified. Removed the temporary smoke test afterward.
- Validation passed: Saver full 1,129-unit suite, configured production lint/typecheck/bundle and commons full check (350 tests). Fresh repository-root `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` mtime `2026-11-13T20:08:14.935Z` verified for **This avoids separate remote FFmpeg downloads for every caption.** Runtime Python helper contains the one-download/local-decoding implementation. Actual Obsidian overwrite/persistence still needs user confirmation after reloading; the unrelated hard freeze remains unresolved.
- Saver remains on authorized `experiment/transcript-properties-freeze`, HEAD `19e90d9`, with uncommitted changes; adoption remains `372b654`. Commons remains on `commons-adoption`, HEAD `c7e3c53`, with tracking docs only. Nothing committed, merged, pushed or tagged; no library source/API changes or other consumer rebuilds. Next: reload Saver and retry Time words / Replace transcript. The old transcript remains intact unless timing and validation succeed.

## 2026-11-13 - Saver native boundary ties and explicit transcript replacement

- Investigated the user's Time words failure on another old-style note. Current JSON3 captions for video `DWVme3QX0S8` contain seven native word starts exactly equal to the next caption's start, not beyond it. Python parsing and both TypeScript timing readers incorrectly treated the upper bound as exclusive. Native starts can now tie the bound; actual overruns and acoustic spans beyond it remain rejected. Add caption/offset milliseconds before converting to seconds, avoiding floating-point drift at those boundaries. Focused Python and TypeScript regressions failed before the fix and pass afterward.
- The stored transcript also differs from current YouTube wording: 3,142 stored words versus 3,158 current words. Do not silently map timestamps across changed words. At the user's request, the helper returns an explicit validated discrepancy response before loading models or downloading audio. The popup explains format/wording differences and word counts, including same-count wording changes, and offers **Cancel** or **Replace transcript**. For an unrecognized format the stored count is unavailable, not zero; recovery needs the existing transcript heading and a valid note YouTube `url`.
- Cancel/dismissal changes nothing. Replacement requires separate explicit confirmation, formats current captions with existing helpers, obtains timings for that exact new word sequence, then atomically writes only the transcript section with compact offsets. Timing failure, a second caption mismatch or concurrent body edits leave the old transcript intact; other sections and properties survive. Existing cached/offline migration behavior remains intact. No user note was modified during this investigation or implementation.
- Read-only real-data smoke: supplied note's discrepancy passed the Python response and TypeScript replacement validators. All 596 current captions / 3,158 words passed both timing and compact-storage validation; 3,100 native starts, 58 missing starts, seven boundary ties, 209 reconstructed punctuation sentences. This was native-data validation only, not a fresh acoustic run for those 58 missing words. Verified note bytes stayed unchanged. Removed the temporary smoke test, caption snapshot and diagnostic scripts afterward.
- Validation passed: Saver production lint/typecheck/bundle, 1,129 unit tests, seven Python tests, six Chromium transcript tests, and commons full check (350 tests). Verified the repository-root `main.js` for **Transcript differs from YouTube captions** and the runtime Python source for the native-tie fix. Actual Obsidian popup interaction, confirmed replacement and acoustic fallback on this note remain manual after reload; the unrelated hard freeze is still unresolved.
- Saver remains on authorized `experiment/transcript-properties-freeze`, HEAD `19e90d9`, with uncommitted source/tests/docs; adoption remains `372b654`. Commons remains on `commons-adoption`, HEAD `c7e3c53`, with tracking docs only. Nothing committed, pushed, tagged or merged, and no library API/source changes. Next: reload Saver, click Time words on the supplied note, confirm the normal network prompt, then choose Cancel to keep it or Replace transcript to refresh only its transcript and save timings.

## 2026-11-13 - Saver compact word timings in transcript links (experimental)

- Implemented the user's requested replacement for large timing frontmatter in the original Saver checkout. Existing timestamp link titles now optionally append `; w=...`: native word-start offsets in milliseconds, `?` for unmatched words, and rare `aSTART:END:SCORE` acoustic tuples. One short version/source-SHA-256 comment sits under the transcript heading. Original text, cue times, links, wrapping, blank lines, source order and unrelated sections remain intact; older grouped/arrow formats are supported. Standard untimed captions still work.
- New helper results are validated with the existing caption-anchor/provenance checks, then stored directly in the transcript body using native `vault.process`. Compact results reopen offline and drive the same punctuation sentences, comparison, source-position preservation and playback. Compact storage retains usable starts, acoustic ends/scores and uncertainty, not the bulky original-caption interval arrays, model configuration or download hashes. Caption/native starts share the native representation; their distinction is unnecessary for offline comparison.
- Existing matching version-2 YAML results remain readable. The explicit **Compact saved timings** button, or the existing timing command, migrates them without network, Python or inference. Save and reread/validate the compact copy before removing only `whisperx_transcript` with native frontmatter mutation. Failed writes preserve the old property; failed cleanup leaves two usable copies and can be retried. Body edits block writes; unrelated frontmatter edits survive, and changes to the old property block deletion. Old Jev note data is not automatically removed. No vault notes were migrated during implementation.
- Regression findings: legacy block timestamps are floored, so the next block start is not an exact caption bound; accepted offsets may be negative relative to an approximate old timestamp. Decimal reconstruction is rounded to microseconds so floating-point addition cannot put a valid acoustic end just beyond its caption bound. The 11,328-word/1,902-line native fixture adds one comment line and less than eight bytes per word, with preserved word starts. The reported hard Properties freeze remains unproven; this is a storage/Source-mode usability improvement, not a demonstrated freeze fix.
- Validation: configured Saver production build/lint/typecheck, all 1,121 unit tests, six Chromium transcript tests, and commons `npm run check` (350 tests) passed. Coverage includes legacy migration, failed/incomplete writes, cleanup retry, unrelated content, stale/corrupt data, decimal/boundary cases, lecture-sized storage, and offline comparison/playback in main and simulated pop-out documents. Fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` mtime `2026-11-13T18:36:35.491Z` is after the build start and contains **Compact saved timings**. Actual Obsidian note migration, Source/Reading/Live Preview rendering and real pop-out confirmation remain manual.
- Branch/publication status: Saver stays on the user-authorized `experiment/transcript-properties-freeze`, HEAD `19e90d9`, with these changes uncommitted; its adoption tip remains `372b654`. Commons stays on `commons-adoption`, HEAD `c7e3c53`, with tracking-doc changes only; no library source/API changes or other consumer rebuilds. Nothing was committed, pushed, tagged or merged in this storage task. Topic integration and the freeze investigation remain incomplete.
- Next: reload Saver, retain **Caption word timing**, open the usual transcript panel and click **Compact saved timings** for an old cache. Verify the large timing property disappears only after the numbers appear in timestamp titles; select **Word-timed sentences** and **Compare** as before. New timing runs use compact storage automatically. Do not remove workspace state or claim the unresolved freeze is fixed.

## 2026-11-13 - Jev-free freeze investigation: reproduction still pending

- Published the preserved snapshot before cleanup as requested: Saver `372b654`, commons `b1c95d1`, both to `origin/commons-adoption`, without tags. The prior Jev implementation and user verdict remain in that published history. Created Saver's explicitly authorized `experiment/transcript-properties-freeze` branch from `372b654`.
- Removed Jev classifier/API/persistence modules, settings, secret controls, commands, cancellation and sentence/paragraph comparison modes. Moved the unchanged word preparation and punctuation sentence logic into `src/litNote/transcriptSentences.ts`. Existing Jev note data and credentials are not automatically deleted. Kept caption timing and its playback/comparison UI; ported the scrolling comparison regression to punctuation sentences.
- Do not claim a root cause or a fix for the freezes. A disposable Obsidian 1.15.1 profile with no community plugins displayed generated lecture-sized nested caches in in-note Properties and both Properties sidebars without hanging. Native UI showed unsupported/invalid nested-property data in that fixture, but this alone did not reproduce a freeze. Large frontmatter remains a storage concern, not a proven explanation.
- A tested out-of-process debugger watcher was attached before the user's real reproduction attempts. Its initial protocol-only responsiveness check missed a synthetic busy loop because V8 can service debugger evaluations while the event loop is blocked; corrected it to observe an actual owner-window interval heartbeat. Three debugger pause/resume samples then identified the bounded synthetic `intentionalLoop`. Watcher logs synchronously, attaches to existing/new pages, ignores hidden-window timer throttling, captures stack/source excerpts, and clears its temporary timer on exit.
- Real Jev-free tests remained responsive with the existing note and both caches visible, then after a fresh caption-timing run with both cache properties initially removed. The user corrected that second setup, so a separate fresh run retained the original `jev_transcript` while removing only `whisperx_transcript`; computation, saving and displaying Properties again all succeeded. No real freeze stack was captured. The watcher was stopped cleanly; no background watcher or temporary in-app timer remains. The user's Obsidian still has the explicitly enabled debugging port until restarted normally.
- Validation: Saver production build/lint/typecheck, 1,107 unit tests and six Chromium transcript tests passed; verified `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` contains **Word-timed sentences** and no source Jev references remain. Commons source/API is unchanged; its 350-test full check passed before the snapshot publication. At the user's request, cleanup is committed as `19e90d9` on the experimental branch, not yet integrated or published; the freeze investigation is incomplete, so do not mark topic integration or a freeze fix complete.
- Next: capture a naturally recurring freeze with the debugger pre-attached and trace the captured top frames before changing storage or blaming another plugin. Tested temporary watcher and diagnostic log are in the current session's `files` directory. Do not delete workspace state, search for a vault, remove old note data automatically, or merge the still-unproven experiment merely to label the investigation complete.

## 2026-11-13 - Preserve experiments before Properties freeze investigation

- User verdict: Jev sentence segmentation was awful; latest native-first caption-anchored timing works very well, with no significant observed alignment errors. This is not an endorsement of the superseded broad-window WhisperX method.
- User reports three hard Obsidian freezes, requiring workspace-state removal to restart, with recurrence immediately on showing Properties. Cause is not yet established. Do not delete or change workspace state; preserve the current implementation in Git first.
- User authorized committing and pushing this snapshot, then a new experimental branch to remove all Jev functionality before debugging. Preserve original caption text and successful word timing. No vault discovery or modification is authorized.

## 2026-11-13 - Saver native-first, caption-anchored word timing

- Supersedes the broad-window WhisperX approach below, which the user found inaccurate. Original caption first words are trusted anchors: never move them, and never permit internal word timing beyond the next caption's start or the caption's declared end. Commons source/API and other consumers are unchanged.
- Live inspection of the user's GARCH lecture (`https://www.youtube.com/watch?v=7QK7uYWjY3s`) found JSON3 sub-caption offsets for 11,327 of 11,328 words across 1,902 original captions. The saved note's earlier XML parser had discarded these offsets. Saver's helper now fetches matching original English JSON3 captions before loading any acoustic model or downloading audio. Match words strictly, allowing only case/punctuation differences, including notes with older five-caption blocks; do not rewrite their text.
- Only missing internal word starts use WhisperX, independently inside each affected caption's short audio clip. Preserve native internal offsets too; reject low-score, reversed or cross-anchor results rather than clipping or interpolating. No broad search or greedy retranscription remains. Full-lecture smoke took 44.31 seconds and requested only the 92.840-94.680 second caption interval. All 1,902 first-word anchors remained exact, with zero caption-boundary violations. The one missing word, "of", had no accepted acoustic timing and stays explicitly unmatched; native coverage is not a manually measured acoustic accuracy score.
- Version-2 note-owned `whisperx_transcript` caches contain original caption intervals, per-word timing/provenance and source/video/caption/audio fingerprints. Native word ends and scores are null, not invented. Version-1 broad-window results become stale automatically; replacement requires a successful confirmed run. Matching caches reopen offline without Python, models or network; body edits prevent saving, and failures/cancellation clean up temporary audio without replacing results.
- Renamed setting **Caption word timing**, action **Time words**, and mode **Word-timed sentences**, retaining existing setting/command identifiers. **Compare** toggles the same punctuation-derived text between old cue timing and word timing without seeking or losing source position. Jev remains separate and unchanged. Existing x64 Python environment and acoustic model are already installed; no user installation is needed here.
- Validation passed: Saver configured production build (lint/typecheck/bundle), all 1,121 unit tests, five caption-specific Python regressions, six Chromium transcript tests, and commons `npm run check` (350 tests). Actual full-lecture helper output passed the TypeScript cache validator, producing 578 monotonically timed punctuation sentence rows. Fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` verified for **Word-timed sentences**; Python helper remains alongside it. Main/simulated pop-out comparison is tested; actual Obsidian, audible alignment quality and live note persistence still need user confirmation.
- Both original repositories remain on `commons-adoption`, with uncommitted changes and no new commits, pushes or tags. Next: reload Saver, enable/retain **Caption word timing**, open the lecture transcript, click **Time words** and confirm, then select **Word-timed sentences** and use **Compare** against **Punctuation sentences**. Old caches need no manual deletion. No vault links or plugin data were changed.

## 2026-11-13 - Saver local WhisperX acoustic alignment experiment (superseded)

- Implemented in the original Saver checkout on `commons-adoption`, independently of the Jev toggle. Keep punctuation-derived sentences and original caption text; add **Align audio**, confirmed YouTube audio download, **Audio-aligned sentences**, source-position-preserving **Compare**, progress and cancellation. The user reports Jev sentence quality is poor; it remains optional and unchanged. No commons source/API changes or other consumer rebuilds.
- Local Python helper: pinned WhisperX 3.8.6, MIT-licensed English torchaudio `WAV2VEC2_ASR_BASE_960H`, yt-dlp. This Windows ARM machine needed isolated x64 Python 3.12; installed `.venv-whisperx` in Saver with uv and downloaded the acoustic model. Existing ARM Python, vault links and plugin settings were untouched. Native Obsidian frontmatter I/O persists `whisperx_transcript`: source/video/audio identity, configuration and indexed word timing/score tuples, with null unmatched words. Matching caches reopen without Python, downloads or model inference.
- Important finding: simple forced alignment inside a padded window is insufficient when the window contains unrelated leading speech. A live lecture sample aligned the first target word to 1.58 s instead of roughly 40.88 s. Added preliminary greedy CTC acoustic localization with standard sequence matching, then tight-window WhisperX forced alignment. Cache overlapping 30-second acoustic decodes; search margins are 40 seconds and work windows bounded. No decoded text replaces the transcript.
- Live benchmark on user-provided `https://www.youtube.com/watch?v=7QK7uYWjY3s` (TSA Lecture 24: The GARCH Process): 180-second audio sample, 242 words over four alignment windows, deliberately shifted caption anchors 25 seconds early. Final helper aligned 238 words and flagged four; first aligned onset 41.048 s versus original caption onset 40.88 s. Thresholds required recovery within two seconds and at least 80% matched words; passed in 121.14 seconds on CPU. This is not a manually annotated word-accuracy evaluation or a full-lecture run.
- Reliability: explicit download permission; no transcript upload/API bill; no shell interpolation; one alignment job at a time; cancellable child and owned temporary-audio cleanup; bounded output and three-hour timeout. Missing/low acoustic scores, numeric spellings and non-monotonic words are unmatched. Sentences with any unmatched words visibly show approximate timing. Insufficient acoustic anchors, corrupt output and concurrent note body edits surface errors rather than saving success-shaped results. Failed/cancelled runs restart rather than resume.
- Validation passed: Saver configured production build (lint/typecheck/bundle), all 1,120 unit tests, six Python regressions, six focused Chromium transcript/layout tests, and commons `npm run check` (350 tests). Fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` verified for the audio-aligned UI fingerprint. Main/simulated pop-out comparison and real child cancellation tested; actual Obsidian UI and the full lecture's alignment/cache persistence remain manual checks after reload.
- Both repositories remain on `commons-adoption`; changes are uncommitted and nothing was pushed/tagged. Next: reload Saver, enable **Local WhisperX alignment**, leave its Python path blank, open the lecture transcript, click **Align audio** and confirm, then compare **Punctuation sentences** with **Audio-aligned sentences**. Long CPU runs may take an hour or more; no installation is needed on this machine. README documents setup elsewhere, limitations, cache invalidation and deletion/recomputation.

## 2026-11-13 - Saver opt-in Jev transcript experiment

- Implemented in Saver only, on the user-authorized `experiment/jev-transcript-boundaries` branch, then fast-forwarded into `commons-adoption` as `4cb0849`, followed by viewport-anchor correction `590f7e3`. The experimental branch is retained as a reference; nothing was pushed or tagged. Both original checkouts are on `commons-adoption`; commons source/API and other consumers were untouched.
- Classify every inter-word position with two Jev Noul questions (sentence and paragraph), in batches of 32 positions with bounded context/request size. Native Obsidian secrets hold the API key. Only explicit, confirmed commands send transcript words and real stored caption gaps; no audio or other note content is sent.
- Save versioned probabilities, source SHA-256 fingerprint, pinned model/prompt version and cumulative input tokens in the note's `jev_transcript` frontmatter property after each successful batch. Completed caches reopen offline; failures resume remaining batches. Edited source data invalidates the cache, and body edits during classification stop saving against the edited note.
- The usual panel has opt-in captions, punctuation sentences, Jev sentences, original paragraphs and Jev paragraphs, with a one-click Compare button. Source-text offsets preserve reading position through coarser grouping; search, filtering, focus and playback controls remain shared. Sentence/paragraph thresholds are adjustable offline; paragraph breaks require accepted sentence ends, with a soft 100-word target. Source words, punctuation and caption timestamps are not synthesized or replaced.
- Validation on integration passed: Saver configured consumer production build, full suite (1,109 tests), six focused Chromium transcript/layout tests, and commons `npm run check` (350 tests). Verified both UI and API endpoint fingerprints in the fresh `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`. Final review found that toolbar comparisons used the list origin after scrolling; a failing regression now covers the correction through the existing viewport helper.
- No live Jev request was made and accuracy/calibration are unmeasured. Main/simulated pop-out behavior is tested; actual Obsidian/pop-out UI still needs user confirmation. Reload Saver, enable the experiment under YouTube transcripts, select a TypeSafe secret, classify a real transcript, and compare sentence quality before paragraph quality. The README explains setup, cache recovery and limitations.
- Quick abandonment: disable the experiment to restore the original interface and stop remaining batches, while keeping saved results. The user can record their verdict and thresholds in a separate `jev_transcript_review` note property. An already-issued HTTP request cannot be recalled. Next: run a small real-transcript trial; do not infer model quality from the passing plumbing tests.

## 2026-11-13 - Commit shared suggestion navigation and consumers

- Committed the commons suggestion paging, focus-trap preservation, and native-key consolidation changes on `commons-adoption`, along with four consumer updates: Next Tab Group `21058d1`, Saver `17f1b5f`, Property Porter `7cf2f2b`, and Multi Tab `6dfd8ca`. File Palette was committed separately as `9df7b4c`.
- Validation passed: commons `npm run check` (350 tests), all ten configured consumer checks, Saver's full suite (1,074 tests) and bundle fingerprint verification, and Property Porter's full suite (286 tests). The verified Saver artifact is `C:/Users/scott/repos/obsidian-perplexity-saver/main.js`.
- Nothing was pushed or tagged. All consumers remain in local commons mode and are not releasable until switched to a tagged commons dependency.

## 2026-11-12 - Navigation consolidation integration verified

- Committed the pre-refactor snapshots as requested: File Palette `ba7a7fc`, commons `fd28730`, and Page Color Prop `032d501`. At this handoff checkpoint the navigation refactor was still uncommitted on `commons-adoption`; see the 2026-11-13 entry for its later commits. Nothing was pushed or tagged.
- Shared suggestion paging is opt-in and installed before open. Only PageUp/PageDown are overridden; native Home/End, arrows, Enter, and Ctrl+N/P remain inherited. The shared Emacs helper retains Ctrl+A/E/B/F and neighbor navigation; its redundant Ctrl+N/P registrations are gone. Next Tab Group and Property Porter regression expectations were updated without removing their required helper calls.
- Saver removed its Ctrl+Home/End scope bindings and header interception. Plain Home/End focuses the first/last filtered timestamp without seeking or starting playback. Modified edge keys and IME composition are left alone. Video playback keys and editor navigation were not changed.
- Final validation passed: commons check (350 tests); File Palette (175 tests); Saver (1,074 unit tests and 5 focused browser tests); Next Tab Group (387 tests and test typecheck); Property Porter (286 tests). `node scripts/consumers.mjs check all` passed for all ten consumers after the final shared-code change.
- Live isolated Obsidian/CDP checks passed in the main window and an actual pop-out using 1,100 generated notes with mixed-height property rows plus the parent row. One PageDown moves 0 to 7 (386.6 px in a 395 px viewport), instead of the old correction moving 0 to 18. Repeated paging reaches index 1,100 in 184 presses with a fixed 68,001 px scroll range; instrumenting the inherited native page handler recorded zero calls. Native edge keys, arrows, Ctrl+N/P wrapping, nested F2 cancellation, and scope restoration also passed.
- The child scope retains the exact parent focus-container reference. Programmatic outside-focus containment passed in the main window. In the pop-out it matched the native Quick Switcher, which also does not trap this programmatic focus attempt; no additional workaround was introduced. The CDP harness explicitly delivered the owner-window focus notification before opening a modal because selecting a DevTools target alone did not update Obsidian's active window.
- Saver live main-window and pop-out checks used a programmatically prepared filtered transcript fixture and trusted keyboard events. Home/End focused the two matching rows; Ctrl+Home/End kept focus in search and moved its caret to 0/6. No media calls occurred.
- SHA-256 comparison confirmed the live-tested File Palette and Saver bundles match the final repository artifacts. Other affected bundles were checked for retained Ctrl+A/E/B/F registrations and absent duplicate Ctrl+N/P registrations. All runtime artifacts below were freshly rebuilt.

| Consumer | Verified repository artifact |
|---|---|
| Next Tab Group | `C:/Users/scott/repos/next-tab-group/main.js` |
| Perplexity Saver | `C:/Users/scott/repos/obsidian-perplexity-saver/main.js` |
| Property Porter | `C:/Users/scott/repos/obsidian-property-porter/main.js` |
| File Palette | `C:/Users/scott/repos/obsidian-file-palette/main.js` |
| Incremental Search | `C:/Users/scott/repos/obsidian-incremental-search/main.js` |
| Visible Cursor | `C:/Users/scott/repos/obsidian-visible-cursor/main.js` |
| Page Color Prop | `C:/Users/scott/repos/page-color-prop/main.js` |
| Steady Links | `C:/Users/scott/repos/obsidian-steady-links/main.js` |
| Multi Tab | `C:/Users/scott/repos/obsidian-multi-tab/main.js` |
| Plugin Template | `C:/Users/scott/repos/obsidian-plugin-template/main.js` |

- The isolated Obsidian process was stopped, its debug port closed, and its generated vault, profile, launcher, and harnesses removed. The user's running Obsidian instance, vault links, settings, and plugin data were not changed. Next: reload affected plugins to load their rebuilt bundles; review and commit the navigation changes when requested.

## 2026-11-12 - Preserve native picker focus containment

- The opt-in suggestion paging child scope now inherits the parent modal scope's exact native tab-focus container through a guarded adapter in `src/internals.ts`. This preserves Obsidian's focus trap because its keymap checks the current scope rather than walking parents; unsupported native shapes are ignored without throwing.
- Regression tests failed on the previous child scope in both main and simulated pop-out documents, then passed with the adapter. Coverage includes missing/throwing native APIs, scope lifecycle and the boundary guardrail. Real Obsidian and pop-out validation remain coordinated separately.
- Validation: commons `npm run check` passed (350 tests); File Palette `npm run build` and `npm run test:run` passed (175 tests). The updated focus-container fingerprint was verified in `C:/Users/scott/repos/obsidian-file-palette/main.js`.

## 2026-11-12 - Stable full-list picker paging

- File Palette renders the complete directory with `limit = 0`; there is no incremental batching, so its scrollbar and End key cover the full list. The incremental attempt described below is superseded.
- `attachSuggestionPaging` opts a suggestion modal into geometric PageUp/PageDown using a child scope installed before open. It reads the selected row and cumulative row positions, and prevents the native page handler from running first. Plain Home/End, arrows, Enter and Ctrl+N/P remain native; unrelated Emacs caret and neighbor bindings remain available.
- Removed redundant Ctrl+N/P registrations from `registerEmacsMotionKeys` while retaining its API and other bindings. Mixed-height, scrolling, inherited-key and simulated second-document regressions cover paging. Real Obsidian and real pop-out confirmation remain separate checks.
- Validation: `npm run check` in commons passed (347 tests); File Palette `npm run build` and `npm run test:run` passed (174 tests). The geometry and PageUp/PageDown scope registrations were verified in the freshly rebuilt `C:/Users/scott/repos/obsidian-file-palette/main.js`. Full consumer checks and real Obsidian verification are being coordinated separately.
- Commons and File Palette remain on `commons-adoption`; changes are uncommitted. No vault links, settings, commits, tags or pushes changed.

## 2026-11-12 - File Palette incremental suggestions beyond the first 100 (superseded)

- User reports PageDown/Home stop below a file in `lit\lit_notes`. The folder has
  1011 entries; with the parent row, sorted entry 98 (`Bogage25houseBillDeficit`)
  is suggestion 99 of `limit = 100`. The palette was capped, not frozen.
- Obsidian's `SuggestModal` chooser already binds PageUp/PageDown/Home/End on the
  modal scope; its key listener runs in window capture and stops propagation, so
  the plugin's input listener never received those keys. Removed the duplicate
  paging handler; Obsidian's plain Home/End is the platform behavior.
- File Palette now renders the first `limit` entries and keeps the remainder for
  incremental loading. Near the end of the selection or after scrolling near the
  bottom, the next batch appends through the chooser's undocumented
  `addSuggestion`, now declared as optional `ChooserLike.addSuggestion` here.
  Appended rows use the existing `renderSuggestion`, so footer actions and
  `entryBySuggestion` keep working. A new query replaces the pending batch.
- Native PageDown was still sticking inside a 100-row batch with variable-height
  rows: its page size divides the viewport by the selected row's height. File
  Palette now adds a window-capture keydown listener in `onOpen` that runs after
  Obsidian's same-window listener (Obsidian stops propagation but not same-target
  listeners) and re-applies PageUp/PageDown/Home/End from the selection recorded
  before the key, using visible row rects. It therefore neither double-advances
  when Obsidian already moved nor stalls when it does not. The listener is
  removed on close and only acts while the palette input owns focus, so the
  rename modal and other windows are unaffected.
- Commons `npm run check` passes (345 tests). `consumers.mjs check
  obsidian-file-palette` passes; plugin suite is 172 tests, lint/typecheck/build
  clean, and `main.js` contains `lastObservedSelection`.
- Live verification in a real Obsidian 1.15.1: launched an isolated instance
  (`--remote-debugging-port=9333 --user-data-dir=<temp profile>`) on a temp vault
  holding a copy of the reported `lit_notes` (1009 files), drove it over CDP with
  Playwright and trusted `keyboard.press`. With the plugin listener active,
  PageDown advanced 25-27 rows per press to the final item (index 1009 of 1010)
  in 48 presses; one End press appended all pending rows and selected the true
  last item in 124 ms; Home returned to index 0 in 38 ms. Blocking only the new
  window listener (monkey-patched `addEventListener`) reproduced the reported
  stall: native pages of 12-14 rows, then one row per press from index 68.
  Plugin enable took 10 ms and the palette opened in 20-42 ms, so onload is not
  the cause of slow Obsidian startup.
- The isolated instance was stopped and its temp vault/profile removed after the
  run. Next: reload or toggle File Palette in the user's Main vault so the new
  `main.js` is loaded; the previous bundle still contains native paging only.
  No commits, tags, pushes, dependency changes, or vault-link changes.

## 2026-11-10 - Consolidate consumer work onto commons-adoption

- Audit all ten entries in scripts/consumers.json plus commons, fetching configured remotes
  and inspecting local/remote refs, unique commits, changed paths and worktrees.
  User confirms main/master must never be deleted, newer non-automation work
  there should be integrated, and CI/CD/dependency automation is excluded.
- Fast-forward Property Porter's commons-adoption from 2b4dace to b5ffefa:
  conflict-ui held 12 newer commits. Its local adoption branch also had one
  unpublished commit, so the push integrates 13 commits relative to origin.
  Fast-forward Visible Cursor from 4f970ed to f9f0e75: the adaptive outline
  topic held two commits. No merge conflicts or history rewriting.
- Publish both adoption branches, verify exact remote source and integration
  tips, confirm source ancestry and no checked-out source worktree, then delete
  conflict-ui and adaptive-block-cursor-outline locally and on origin.
- Commons had only main; create commons-adoption at a0fb1ab before the policy
  documentation commit. Template also lacked adoption; create and publish it
  at local main 0c4e2e8. Template's newer origin/main contains only the excluded
  attribution-policy workflow. Preserve every main/master ref and all older
  unrelated topics/worktrees; do not merge unrelated Property Porter histories.

| Repository | Audit outcome |
|---|---|
| obsidian-commons | Create adoption from main; commit branch policy here |
| next-tab-group | No newer non-automation work; newer master/hook branches are CI policy |
| obsidian-perplexity-saver | Adoption current; remaining feature branches older |
| obsidian-property-porter | Integrate conflict-ui; newer remote master is CI policy on unrelated history |
| obsidian-file-palette | Newer remote main is CI policy/dependency automation; excluded |
| obsidian-incremental-search | No newer eligible work |
| obsidian-visible-cursor | Integrate adaptive outline; newer remote master is CI policy |
| page-color-prop | No newer eligible work on local/upstream refs; existing adoption is two commits ahead of upstream, left unchanged |
| obsidian-steady-links | No newer eligible work |
| obsidian-multi-tab | Newer remote master is CI policy only; excluded |
| obsidian-plugin-template | Create adoption from local main; exclude newer remote CI policy |

- Cause: Visible Cursor reflog records topic creation from HEAD on Nov 9 and
  both adaptive commits there; Property Porter records conflict-ui creation on
  Oct 25 followed by the UI commits. PLAN D4 explicitly allowed main/risk
  branches, global guidance allowed main or a short branch, and AGENTS had no
  required integration branch or merge-back completion gate. Vault links resolve
  directories, not branches: runtime builds and handoff checks could succeed
  while adoption remained behind. This establishes the workflow failure, not
  which tool or person originally chose each branch.
- Replace D4 and add AGENTS "Required working branch": commons and every
  inventoried consumer work on commons-adoption; inspect branch before edits/
  tests/builds/commits/pushes; topics need user authorization and integration
  before completion; push explicit adoption destination; verify ancestry,
  publication and worktree safety before authorized deletion. Keep main/master.
  This is an instruction gate, not a claim that Git now rejects every wrong-
  branch commit; existing Git hooks were not changed.
- Property Porter build/lint/typecheck and 290 units pass. Visible Cursor
  build/lint/typecheck, 175 units and all 27 Chromium tests pass. Commons full
  check passes (345 tests). Rebuild and verify unique literals in
  C:\Users\scott\repos\obsidian-property-porter\main.js and
  C:\Users\scott\repos\obsidian-visible-cursor\main.js through unchanged Main
  vault links. Other consumers and template have no source changes, so no
  rebuilds; real Obsidian behavior remains a manual check.
- Publish policy commit 3968265 on the new commons adoption branch. Final
  remote audit also checks Page Color's upstream (not origin); no additional
  eligible branches. Its two pre-existing unpublished adoption commits are
  outside branch consolidation and remain local. Record this remote-name
  exception in the branch preflight rather than assuming origin.
- Next: keep all original checkouts on adoption. No dependencies, user settings, vault links, default branches
  or global instructions changed. Reload the two rebuilt plugins if needed.

## 2026-11-10 - Restore playback commands in Saver's transcript-only workspace

- Transcript-only previously detached the video leaf that every playback command
  required. User explicitly chose background audio with only note/transcript
  visible. Add a transcript-owned YouTubeEmbed transport, not a hidden workspace
  tab or fake VideoView. Reuse the existing iframe transport, commons clipboard/
  window plumbing, note timestamp insertion and note-marker extraction.
- Play/pause, skip, speed, note-marker jumps, timestamp copy/insertion and
  open-in-browser now work from the associated note or transcript without opening
  or focusing a video pane. Transcript row actions and note timestamp clicks use
  the same session; highlighting/following and visible-only cycling use its time.
  Zoom/capture remain unavailable without a video pane.
- Transfer current position, speed and playing/paused intent between visible
  player and audio, destroying the old transport before starting the replacement.
  Note-only, transcript closure and unload stop audio and save position; reopened
  sessions remain paused. Transcript placement replacement transfers its audio;
  file changes/deletion clean up, renames keep association. Guard concurrent
  creation and transcript closure during metadata loading; unrelated media stays
  untouched. Audio lives in the transcript's owner document, clipped and excluded
  from keyboard/pointer focus with no pane geometry changes.
- Initial transcript-only regression fails before implementation. Saver lint/
  typecheck, all 973 units, nine Chromium layout/focus checks, consumer production
  build and commons check (345 tests) pass. Verify the fresh
  `perplexity-saver-background-playback` fingerprint in
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js`
  (2026-11-11T02:59:26.716Z) through the unchanged Main vault plugin junction.
- Next: reload Saver and confirm audible YouTube playback and hotkeys with
  note + transcript, then switch to video/both and note-only, including a real
  pop-out. Actual Obsidian/YouTube audio and the unrelated full browser suite were
  not exercised; tests establish transport/routing/lifecycle/geometry, not sound.
  No commons source/API, dependencies, vault links or user data changed.
  No new commits or pushes; earlier local focus-fix commits remain.

## 2026-11-10 - Add Saver's remembered video workspace picker

- Implement the agreed combined `Video workspace...` command and note file/
  more-options menu entry. With no visible media, preferred layout is first
  (`Open preferred: ...`); Enter opens it. With media visible, current layout
  is first and marked; offer note-only, video, transcript or both.
- Save a preferred media layout in plugin data, initially note + video.
  Note-only closes associated media without changing that preference. Save
  playback per note with its video ID on workspace changes, player closure
  and plugin unload; rename/delete keep the stored paths consistent. Reopening
  starts paused at the saved position only when the video ID still matches.
- Retain both cycle command IDs/hotkeys but rename them to cycle visible
  literature-note panes. Skip hidden/background tabs and collapsed sidebars,
  never open a missing part. Note-only stays in the note; both directions and
  note/transcript/player combinations work across windows.
- Reuse commons ItemSuggestModal, file-key/window/sidebar helpers and navigation
  model; no commons source/API changes. New workspace openings do not repurpose
  unrelated media. Transcript-only bypasses the old implicit-player placement
  path; workspace transcript association is pinned and restored in view state.
  Split same-group media tabs only when necessary to show the chosen panes
  simultaneously, preserving player time/play state and transcript preferences.
- Missing content is reported before closing existing media; failed new-player
  initialization detaches its new leaf. Layout application returns focus to the
  note. Existing placement/captions/following defaults and explicit go-to/
  transcript-toggle actions remain; README and preferred-layout setting explain
  the two-command common workflow.
- Initial cycle/layout tests fail against the previous implementation. Final
  Saver lint/typecheck, 955 units, eight Chromium layout/focus checks, consumer
  production build and commons check (345 tests) pass. Verify the fresh bundle
  fingerprints at `C:\Users\scott\repos\obsidian-perplexity-saver\main.js`
  through the unchanged Main vault plugin junction.
- Next: reload Saver/Obsidian and try the picker plus Enter, all four layouts,
  both cycle directions and real pop-outs. Actual Obsidian/native picker and
  the unrelated full browser suite were not exercised. Per user request, no
  new commits or pushes; earlier local focus-fix commits remain. No dependency,
  vault link or user data changes.

## 2026-11-10 - Scope Saver's focus line to video note-taking

- Saver marked every focused Markdown pane. Limit note eligibility to the
  file associated with a visible player or transcript, across windows.
  Keep the existing single indicator on the focused note, player or transcript;
  unrelated notes and notes with only hidden/background media stay unmarked.
- Reuse commons file-key and collapsed-sidebar helpers plus native
  `getLeavesOfType` and `isShown`; no commons source/API changes. Refresh on
  layout and active-leaf changes so closing/hiding media removes stale marks.
  Preserve the setting, CSS geometry, iframe focus and per-window cleanup.
- All six added unit cases fail against the original implementation. Coverage
  includes unrelated notes, absent/hidden/closed media, both media types, layout/
  tab changes and the associated literature note in a second document.
  Saver lint/typecheck, 930 units, eight Chromium layout/focus tests, consumer
  production build and commons check (345 tests) pass.
- Verify the fresh fingerprint in
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` through the unchanged
  Main vault plugin junction. README and setting description explain the scope.
- Next: reload Saver/Obsidian and confirm the three-pane workflow, including a
  real pop-out. Actual Obsidian interaction and the unrelated full browser suite
  were not run. No dependencies, settings, vault links, commits or tags changed.

## 2026-11-10 - Fix transparent footnote destination emphasis

- User sees no destination emphasis. A bounded read-only runtime probe confirms
  the stylesheet and decoration are loaded, but computed background is fully
  transparent; the inset accent edge is present. The initial isolated browser
  fixture supplied an opaque highlight variable and missed this theme case.
- Saver CSS now mixes 24% theme accent into the primary background, independent
  of `--text-highlight-bg`. A narrowly scoped important declaration prevents
  editor/theme line backgrounds from hiding this transient navigation cue.
  Keep the existing two-second cleanup and accent edge; no note/source changes.
- Light/dark Chromium fixtures with transparent highlight variables and a
  competing editor background fail before the CSS fix and pass afterward.
  Check no geometry shift, adjacent-line isolation and reduced-motion behavior.
  Saver production build, all 924 units and commons check (345 tests) pass.
  Fresh vault-linked main.js fingerprint and loaded stylesheet are verified.
- Next: reload Saver/Obsidian and confirm the visible tinted source line.
  Real Obsidian visual confirmation and the unrelated full browser suite were
  not run. No dependencies, userscript, vault links/settings, commits or tags.

## 2026-11-10 - Emphasize the reached footnote source

- User confirms Ctrl-click navigation works, but adjacent sources make the
  destination unclear. Saver now decorates the reached source line with a
  theme-highlight background and inset accent edge for two seconds. No
  animation or layout shift; reduced-motion users get the same visible cue.
- Reuse CodeMirror line decorations, not DOM mutation or undocumented
  Obsidian methods. An editor view plugin restarts cleanup on repeated jumps,
  clears emphasis on edits and cancels its owner-window timer on destruction.
  Commons `setTimeoutIn` keeps timer creation/cancellation in the right window.
  No commons API/source change is needed.
- Destination assertion fails against the previous navigation implementation.
  Main/second-document timer regressions cover expiry, repeat jumps, edits,
  destruction and unchanged note text. Chromium checks exact background/accent,
  unchanged geometry, adjacent-line isolation and reduced-motion behavior.
- Saver production build via consumer check, all 924 units, targeted Chromium
  test and commons check (345 tests) pass. Verify the fresh fingerprint in
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` and the existing
  Main vault link; stylesheet remains loaded from that same checkout.
- Next: reload Saver/Obsidian and confirm the two-second source emphasis in
  the real main window and pop-outs. Real Obsidian visual confirmation and
  the unrelated full browser suite were not run. Existing note contents,
  userscript, dependencies, vault links/settings, commits and tags unchanged.

## 2026-11-10 - Navigate Saver footnote markers to definitions

- The existing note already contains valid native footnotes: Obsidian reports
  55 definitions and 45 references. The reported "preview" is Live Preview
  (`mode: source`); Ctrl-hover shows the definition's link, but Ctrl-clicking
  the marker does not jump. User-provided DOM confirms `.cm-footref` spans.
  Earlier class-based console probes missed these spans; the debug endpoint
  is unavailable, so real Obsidian clicks cannot be automated here.
- Add Saver's `src/normalize/footnoteNavigation.ts`, registered on load:
  Ctrl/Cmd-click resolves the clicked editor's native metadata reference and
  scrolls/focuses its definition, never its URL. Plain Live Preview clicks
  also navigate outside the editing line. Keep raw editing, native Reading
  view and hover previews unchanged. Reject stale cache coordinates.
  Commons `onEachDocument` owns registration across main and pop-out windows.
- Direct userscript 8.15 unwraps confirmed bracketed labels immediately beside
  native footnotes after export verification. Preserve label text, punctuation,
  IDs, definitions, ordinary links and code. Three cleanup regressions fail
  against 8.14; navigation regressions cover native metadata, URL/literature/
  Zotero definitions, stale/missing targets, editing behavior and a second
  document with deliberately main-window globals.
- Saver production build via the consumer check, all 921 unit tests, script
  syntax, and commons check (345 tests) pass. Verify `.cm-footref` in the fresh
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` through the unchanged
  Main vault plugin link. README documents both changes.
- Next: reload Saver/Obsidian and confirm Ctrl-clicking a marker jumps to
  `# Sources`, including in a real pop-out. Install Direct 8.15 and reload
  Perplexity for future label cleanup. No existing note, commons source/API,
  dependencies, vault links/settings, commits or tags changed. Browser suite
  and real Tampermonkey export were not run for this change.

## 2026-11-09 - Repair native citation labels mis-exported as display math

- User reports dead footnotes; Reading/PDF view shows a math error swallowing
  subsequent Markdown. The saved note and earlier captured export contain
  `$$` around a multiline ITEP title inside a table. Read-only bounded live
  inspection confirms the structured answer instead has a bracketed named
  reference. This corruption originates in Perplexity's native Markdown, not
  source-link rendering or clipboard delivery.
- Direct userscript 8.14 restores that exact multiline dollar-block pattern
  only when followed by a native footnote and its bracketed label exists in
  the structured response. Preserve blocks already present in the original
  response; do not strip arbitrary math. Existing source/answer checks remain.
- Two regressions cover the damaged table/continued headings/imported source URL
  and preservation of real math/code. The table regression fails before the
  fix. Saver lint/typecheck, 911 tests and script syntax check pass.
- Repair just the malformed table row in the user's attached
  `Politics\Seattle\ai-searches\WA shift to income tax speed.md` note. Preserve
  all four turns, 55 definitions and the already relinked literature-note
  citation. No user note content is copied into repository fixtures.
- Fresh live export with clipboard stub captures four turns and 18/16/6/15
  sources, a single-line corrected table row, no spurious dollar blocks and
  cleared busy state. Actual Obsidian Reading/PDF link interaction remains a
  manual check; its debugging endpoint is unavailable.
- Next: update Tampermonkey Direct to 8.14 and reload Perplexity for future
  captures. Existing note is already repaired; no reimport needed. No commons
  source/API, plugin bundle, dependency, vault-link/settings, commit/tag changes.

## 2026-11-09 - Fix Saver Direct export error and stuck busy state

- User reports "Could not process export" and a busy cursor in 8.12. Root cause:
  `blobRegistry` is referenced by URL interception, export processing and
  cleanup but was never declared. Processing throws, then cleanup throws again
  before `finishExport`. Initialize a private Map before installing the hooks;
  bump the standalone userscript to 8.13.
- Earlier helper tests injected their own registry, masking missing script
  initialization. Add a complete-script regression without that injected state:
  execute startup, create an object URL, intercept the anchor, verify session
  clipboard output, native fallback on a read failure, unlocked control and
  successful retry. Confirm the pre-fix run raises the missing-registry error.
- Saver lint/typecheck and 909 unit tests pass; script syntax check passes.
  Clean-page live test confirms no ambient registry, two successful exports,
  all four current dialog turns captured and aria-busy=false afterward.
  Clipboard is stubbed; actual Tampermonkey clipboard delivery remains manual.
- README flags the broken 8.12 version. No commons source/API, plugin bundle,
  dependencies, vault links/settings, commits or release tags changed.
  Next: replace the Tampermonkey Direct script with 8.13, save, reload Perplexity
  (clearing old hooks), then retry the floating button.

## 2026-11-09 - Restore the Saver export button without Complexity

- Direct userscript 8.12 ports the legacy circular Obsidian icon, purple hover,
  theme-aware glass button/toasts and composer-relative positioning. Wide pages
  place the button beside the composer; narrow pages put it above. DOM, theme
  and resize updates are frame-coalesced; removed buttons are reinjected once.
- One click opens Perplexity's native session menu and selects Markdown.
  Keep manual native-menu capture, the verified session assembly from 8.11 and
  existing search processing. Do not copy Complexity selectors or clipboard
  read polling: Direct writes its own verified result.
- Pending state prevents duplicate clicks; menu failures, failed reads,
  navigation and a 60-second timeout unlock the control. Check navigation again
  before clipboard writing. Failed content verification retains native download.
- Thirteen control/lifecycle regressions cover menu polling/reuse, errors,
  timeout, duplicate prevention, cleanup, responsive placement, safe themed
  status text, cancellation and coalesced reinjection. Saver production build
  and all 908 units pass; commons check and 345 tests pass. No commons source/API
  or dependency changes.
- Live session tests with a stubbed clipboard bridge exercise repeated one-click
  and manual-menu exports: all three full prompts/responses and 18/16/6 sources.
  Wide/narrow positioning and light/dark styling verified. Surprise: computed
  theme colors must be sampled after the 200ms transition, not just two frames.
  Thread-options fallback is fixture-tested, not live-tested on `/search/`.
  Final userscript SHA-256 matches the live-tested copy. Saver's fresh
  `main.js` is rebuilt through the unchanged Main vault link, but this browser
  interface is delivered only in the userscript, not the plugin bundle.
- Next: replace the Tampermonkey Direct script with 8.12, disable the old
  via-Complexity exporter, reload Perplexity and click the floating Obsidian
  icon. Real Tampermonkey clipboard delivery and manual Obsidian import remain
  user checks. No vault link/settings changes, commits or release tags.

## 2026-11-09 - Restore omitted Saver prompts in native session Markdown exports

- Direct userscript 8.11 adds a verified `/session/` path; no Complexity
  dependency or commons API/source changes. Preserve the legacy `/search/`
  processing and retain the optional older Complexity script.
- Live inspection confirms collapsed prompt text is already present in its
  bubble, but earlier turns can be unmounted. A bounded parent-only React
  lookup reads the known `placeholderResults` prop, including full queries,
  quoted context, completed answers and source URLs; no recursive hook/global
  search or forced expansion/scrolling in the exporter.
- Native Markdown omits the first and third prompts in the reported case.
  Reinsert queries from structured data; retain native response Markdown and
  footnotes. Verify response text ignoring formatting/citation syntax, source
  number/URL mapping and complete turn ordering. Reject incomplete/unsupported
  data or mismatches before clipboard writes; preserve the native download.
- Surprise: native export resolves named publisher references into additional
  footnotes even when raw answer text has no corresponding numeric marker.
  Require raw numbered citations to survive, allow extra native references
  only to verified source definitions. Do not require identical citation sets.
- Failing-first regressions cover missing prompts, quoted context, code/rule
  boundaries, uncited answers, non-ASCII text, source/citation corruption,
  partial/extra turns, bounded/cyclic React ancestry, clipboard failure routing
  literal comparison expressions and Obsidian parser compatibility. Full Saver
  build/check and 895 units pass;
  commons check and 345 tests pass. README documents behavior and limitations.
- Final live native-export test starts with only one mounted prompt, yet
  retrieves three complete prompts (549/390/612 characters), three answers and
  18/16/6 source URLs. Clipboard bridge is stubbed for this test; the real
  Tampermonkey bridge and manual Obsidian import remain user checks.
- Saver production bundle rebuilt in the unchanged Main vault-linked original
  checkout. Browser userscript is a separate artifact, not part of `main.js`.
  Next: replace the Tampermonkey Direct script with 8.11, disable the older
  via-Complexity exporter, reload Perplexity and use native Export as Markdown.
  No dependency installs, vault link/settings changes, commits or release tags.

## 2026-11-09 - Make the Visible Cursor outline adaptive

- Replace the always-on edge with a 1px external black/white outline only when
  local contrast falls below a plain-editor-calibrated threshold. Keep settings,
  glyph contrast and cursor geometry unchanged. Pure parser/compositing/contrast/
  decision tests live in the consumer; no commons source/API changes.
- User approves correcting hysteresis to scale above contrast 1: the proposed
  T*0.9 boundary is 0.99 at T=1.1 and can never trigger. Plain background resets
  the outline; three samples select minimum visibility and maximum worst-case
  black/white edge contrast. Baseline/local fills composite independently.
- Hook CustomCursorViewPlugin.buildMeasureReq.write into coalesced owner-window
  frame/CM6 measurement. Sample the computed fill after positioning, reconstruct
  element backgrounds including transparent and pointer-events:none inline
  highlights, and observe editor/ancestor style mutations without polling or
  observing the cursor's own writes. css-change invalidates the background cache.
- Opt-in debugAdaptiveOutline property logs ratios, sampled colors and layer
  tags/classes without note text; README documents activation and limitations:
  images/gradients, pseudo-elements, ancestor opacity and blending are heuristic.
- Consumer production build (lint, 175 unit tests, typecheck), 27 Chromium tests
  and commons check (345) pass. Browser coverage includes light/dark, transparent
  fill/layers, inline highlights, theme invalidation, no polling, style switches,
  unchanged geometry and a second-document owner-window root.
- Verify fresh artifact through unchanged Main link to original consumer root:
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js,
  built 2026-11-09 15:59 local, with adaptive diagnostic/error fingerprints.
  Work is on adaptive-block-cursor-outline, branched from commons-adoption.
  No dependency installs, settings/link changes or release tags.
- Next: reload Visible Cursor, visually check the original purple highlight and
  real pop-out window. The fixture uses cm-highlight, not a confirmed live
  Obsidian highlight class; real-note diagnostics can identify additional cases.

## 2026-11-09 - Outline the Visible Cursor block over colored highlights (superseded above)

- User chooses the simple outline, not background-adaptive cursor colors.
  Add a 1px solid outline using --text-normal with -1px offset in the block
  renderer. Preserve fill, character color, geometry and navigation; clear the
  outline when switching to bar/thinbar. Document behavior in the plugin README.
- Light/dark Chromium regressions fail on the missing outline before the fix,
  then pass across seven simulated highlight backgrounds including lavender.
  Check unchanged bounds/fill and add unit coverage for both bar transitions.
  Consumer configured production build (lint, 149 units, typecheck), browser
  suite (21) and commons full check (345) pass.
- Verify fresh main.js contains the outline literal through existing link:
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js,
  built 2026-11-09 15:00 local; target matches original Git root
  C:\Users\scott\repos\obsidian-visible-cursor. No dependency, settings or link
  changes; no commons source/API changes, installs, commits, tags or pushes.
- Next: reload Visible Cursor and visually confirm the outlined block on the
  real Obsidian highlight in main/pop-out windows; not live-tested here.

## 2026-11-07 - Commit Saver toolbar and caption controls

- User requests README review, commit and push. README already documents
  current copy/insert menus, Shift-click destination, caption startup retries
  and the remaining paused-overlay limitation; no further README edit needed.
- Saver commit 40ff72d contains toolbar destinations, explicit caption control,
  regression coverage and README updates. Prior validation and live caption
  startup/resume confirmation stand; no source changes since those checks.
- Both upstreams were current before committing. Saver Git reports a permission
  warning pruning unrelated review-worktree metadata but operations succeed;
  leave that metadata untouched. No generated bundle, settings or links staged.
- Include these session handoff/checklist entries in the commons documentation
  commit. Real pop-out check and frozen-frame implementation remain outstanding.

## 2026-11-07 - Correct late-loading Saver captions despite Off preference

- User reports visible captions with Off. Live probe shows setting=false,
  requested=false, ready=true, retryUsed=true, playing; direct unloadModule
  works. Previous single API-event retry was exhausted before captions loaded,
  and unchanged-value setCaptions skipped reapplying Off.
- Reapply explicit caption requests even when the requested value is unchanged.
  Track reported playback state separately from optimistic local state, so
  actual starts/resumes reapply Off. Retry at 250/1000/3000ms after readiness,
  actual playback starts and explicit requests; not indefinitely or on each
  time update. Cancel startup timers on setting change/reload/destroy.
  Existing bounded API-event correction remains; all callbacks use current
  preference, so switching On cannot be undone by stale Off retries.
- Regression simulates captions becoming visible after readiness and the first
  API retry, verifying actual simulated visibility, not only posted commands.
  That and unchanged-Off/resume regressions fail before fix. Full Saver units
  pass (875), configured build/lint/typecheck and commons check (345) pass.
  Browser suite not rerun for this player-protocol-only change.
- Verify [250,1e3,3e3] fingerprint in fresh Main vault-linked artifact
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver\main.js,
  built 23:21 local through unchanged original-checkout link.
  User reloads and confirms captions stay off on startup and after resume.
- Saver README updated. No commons source/API, installs, vault settings/link
  edits, commits or releases. Real pop-out confirmation still not performed.
  Frozen-frame pause/screenshot behavior remains unimplemented.

## 2026-11-07 - Explicit Saver on-picture YouTube caption setting

- User confirms live iframe unloadModule/loadModule captions requests hide and
  restore captions during playback. Add Show YouTube captions, default off,
  in both Saver settings UIs; new/restored viewers inherit it and open viewers
  update when settings save without seek, playback or transcript-panel changes.
- Apply at readiness and once after a late onApiChange module event; cap that
  correction at one per iframe load to prevent load/unload event loops.
  Timer belongs to the iframe's owner window and cancels on reload/destroy.
  Document the undocumented on/off protocol and caption-track dependency;
  burned-in text and YouTube paused overlays are not removed by this change.
- Earlier pre-pause capture console experiment visibly froze a clean picture
  except captions. No persistent freeze/screenshot change made: exact frame/
  pause timing remains unmeasured. This step only implements caption control.
- User reports non-passive touchstart warning in YouTube captions.js and a
  separate 52ms Next Tab Group interval warning; neither was a failed request.
  No changes to those scripts/plugins or to screenshot/pause behavior.
- Default/readiness/change/reload/API-event tests fail before implementation;
  full Saver units pass (871), browser regressions pass (12), configured
  production build/lint/typecheck and commons full check (345) pass.
  Verify Show YouTube captions and unloadModule fingerprints in fresh artifact:
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver\main.js,
  built 23:13 local through unchanged link to the original Saver checkout.
- No commons source/API changes, installs, vault-link/settings edits, commits,
  tags or pushes. Existing toolbar-setting work remains. User next step: reload
  Saver and confirm saved caption toggle on the real video in main/pop-out
  windows; live module probes succeeded, but final setting UI is not live-tested.

## 2026-11-07 - Saver toolbar capture destination setting and right-click menus

- User chooses Insert into note as the default for both timestamp and camera
  toolbar clicks, including installations without an explicit saved choice.
  Add Copy to clipboard alternative in both settings UIs; refresh open viewer
  labels when saving. Explicit copy/insert commands keep their behavior.
- Reuse existing tracked-note insertion paths, including pause, sibling bullet
  formatting, attachment saving and note focus. Missing editable targets show
  the existing notice, never silently copy. Insertion leaves clipboard intact.
- Shift-click changes only camera capture area: whole picture, same configured
  destination. Right-click timestamp offers both destinations; camera offers
  both destinations for selected area and whole picture. Menus use the button's
  owner document, not the main document. No additional toolbar controls.
- Update Saver README for the setting, menus, insertion prerequisites, actual
  copy/capture playback behavior and current transcript layout/toggle controls.
- New default/routing/menu/label/pop-out regressions fail on pre-change code.
  Full Saver units pass (862), Chromium suite passes (12), lint/typecheck and
  configured production build pass; commons full check passes (345). Verify
  setting and whole-picture menu literals in the unchanged Main vault link:
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver\main.js,
  built 22:41 local from C:\Users\scott\repos\obsidian-perplexity-saver.
- No commons source/API changes, dependency installs, vault settings/link edits,
  releases, tags, commits or pushes. User next step: reload Saver and confirm
  clicks/right-click menus in Obsidian, including a real pop-out; automated
  browser fixtures are not live Obsidian verification.

## 2026-11-07 - Reduce Saver Layout menu to two explicit controls

- User chooses only Show pane tabs and navigation and Toggle transcript below /
  beside video; name the transcript explicitly. Remove all three explicit
  placement entries and the unnecessary separator. Keep sidebar default and
  already-bound legacy placement shortcuts unchanged; update Saver README.
- Exact two-item menu assertion fails before the fix; retain chrome restoration
  and shared orientation dispatch coverage. Saver full unit tests (852), lint,
  typecheck, configured production build and commons full check (345) pass.
- Verify the new toggle literal in the vault-linked artifact:
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver\main.js,
  built 21:30 local via unchanged link to the original Saver checkout.
  No commons source/API or CSS changes, installs, settings/link edits or commits.
- User next step: reload Saver. Browser suite not rerun for menu-only change;
  live Obsidian menu confirmation remains manual.

## 2026-11-07 - Audit Saver commands and fix sidebar placement and video notch

- User approves preserving already-bound compatibility commands while removing
  unbound duplicates. Keep the original show-transcript ID, rename it Toggle
  YouTube transcript panel and route it through the viewer/C visibility toggle.
  The same note's visible transcript is controlled across windows, including an
  explicit main-sidebar placement from a pop-out; unrelated notes are untouched.
- One Transcript: toggle below / beside video command replaces the unbound
  explicit placement commands. Read the current layout through commons'
  navigation model, falling back to session/default placement for absent or
  unmeasurable panes. Keep a labeled Layout button beside Paragraphs with the
  same toggle, three explicit placements and the existing chrome-restore option.
- Remove unbound Open YouTube video viewer in favor of Go to YouTube video
  viewer. Bound old open, viewer-transcript and three move IDs remain as legacy
  shortcuts; no hotkey/settings writes. Correct the old open command's note
  resolution and reveal an existing viewer rather than reopening/resetting it.
  Distinct playback/seek/rate/capture, search and focus/cycle commands stay.
  Hide unavailable empty-viewer/mobile-capture commands and report execution
  failures. Audit other registered import/sync/link/cleanup commands: distinct
  note operations, not layout duplicates; leave them unchanged.
- Sidebar root cause confirmed in installed Obsidian: ensureSideLeaf reuses the
  first transcript anywhere, not necessarily in the requested sidebar. Replace
  it with right-sidebar-only reuse or native getRightLeaf(false) creation,
  initialize before detaching the old pane, preserve session/search state and
  retain collapse-on-close tracking. Missing sidebars reject with a clear error.
  Commons isSidebarLeaf gains an optional left/right argument; all old callers
  retain their behavior. Add side-specific FakeWorkspace assertions and update
  the migration API table.
- User's read-only main-window DOM probe identifies titlebar-button.mod-close
  above the upper-right video corner. Enabled shorter_tabs snippet shrinks the
  tab row below native window-button height. Saver adds a scoped minimum native
  header height only to a top-right-control group containing video, outside
  fullscreen. No vault snippet/settings/link edits and no video cropping.
- Regressions fail before fixes: right-sidebar placement/unavailability,
  command consolidation/check-only behavior, cross-window visibility, labeled
  layout control, restored orientation and measured native-button overlap.
  Full command registration tests cover bound/unbound aliases and applicability.
  Saver full units pass (852), browser suite passes (12), lint/typecheck and
  configured consumer production build pass; commons full check passes (345).
- Fresh C:\Users\scott\repos\obsidian-perplexity-saver\main.js built 21:20 local;
  verify Toggle YouTube transcript panel, Toggle below / beside video and Right
  sidebar is unavailable literals plus deployed corner CSS through the unchanged
  Main vault plugin symlink to that original checkout. Commons dependency is
  still local; only Saver needs rebuilding for this additive helper adoption.
- No dependency install/change, tag, release, commit or push. Existing earlier
  changes remain. User next step: reload Saver and confirm sidebar movement,
  Layout toggle and corner appearance in the main window and a real pop-out.
  Browser fixtures are not live Obsidian verification.

## 2026-11-07 - Hide the lower video navigation row

- User requests removing only the redundant native Video navigation row beneath
  the top tab strip. Saver CSS targets the header of a leaf containing its video
  view; top tabs, closing/dragging/window controls and other view headers remain.
- Move the video focus indicator from the hidden header to a non-interactive
  2px overlay at the pane's top boundary, sharing existing overlay styling.
  Preserve transcript and note indicators and the existing indicator toggle.
  No source/API, workspace, settings or vault-link changes; update Saver README.
- New Chromium regression fails before the CSS change and verifies the picture
  starts immediately beneath the 30px tab strip instead of beneath another 40px
  row. Checks include visible note navigation, top tabs, zero geometry cost for
  focus accent and toggle removal; real iframe-focus fixture asserts the new
  video overlay instead of its old hidden-header underline.
- Saver full browser suite passes (11), unit suite passes (841), configured
  production build/lint/typecheck passes and commons full check passes (345).
  Verify deployed header/overlay CSS through unchanged Main vault link to
  C:\Users\scott\repos\obsidian-perplexity-saver; fresh bundle is
  C:\Users\scott\repos\obsidian-perplexity-saver\main.js (20:52 local).
- No install, release, tag, commit or push. Earlier session work is preserved.
  User next step: reload Saver. Live Obsidian/theme/pop-out appearance remains
  a manual confirmation; browser fixtures are not live Obsidian.

## 2026-11-07 - Remove redundant transcript chrome and video-control whitespace

- User approves least-disruptive native-pane approach. Saver CSS hides the
  tab strip and duplicate native Transcript navigation header only in a
  non-top, non-stacked group whose sole leaf is the transcript. A second tab
  automatically restores both. Keep native divider, pane lifecycle, restoration
  and top-window/sidebar/window controls; no workspace mutations or private reads.
- Layout menu adds Show pane tabs and navigation for the pane's lifetime,
  restoring native dragging/pane menus. Toolbar X closes the transcript through
  existing visibility/sidebar-collapse plumbing and focuses its associated
  viewer, including when that viewer is in another window. Keep the focus
  accent at the compact pane's top boundary; normal-pane/sidebar anchors remain.
- Read installed Obsidian 1.15.0 app.js/app.css from its existing asar read-only
  to verify native tab DOM and identify the whitespace root cause:
  `.workspace-leaf-content .view-content` overrides Saver's old low-specificity
  padding and reserves 32px below controls. Increase only the viewer selector's
  specificity; use 4px vertical padding/gaps and 4px seek-bar padding (12px hit
  height). No smaller buttons; timeline/control flex items must not shrink.
- Failing-first browser tests show native bottom padding at 32px and picture/
  control spacing at 36px; new values are 4px and 20px, respectively. In a
  700x260 fixture the whole 16:9 picture is 202px tall with the full 30px controls
  in bounds. Test 200/260/420/720px heights, 240/320px transcript toolbar widths,
  single/multi-tab restoration, stacked/top groups, explicit restore and divider
  visibility. A new exact-height assertion exposed empty controls shrinking
  during sizing; fix flex shrink and assert controls stay 30px high.
- Saver full unit tests pass (841), browser tests pass (10), production build/
  lint/typecheck passes, and commons full check passes (345). Verify fresh
  restore/close labels in C:\Users\scott\repos\obsidian-perplexity-saver\main.js
  (built 20:44 local) plus deployed singleton/spacing CSS through the unchanged
  C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver link.
- No commons source/API change, dependencies/install, release/tag, commit or
  push. Existing earlier session changes, vault links and saved settings remain.
  Update Saver README and this checklist/handoff.
- User next step: reload Saver and confirm space reclaimed in the live theme,
  including a real pop-out. Native Obsidian appearance/dragging is still a manual
  smoke check; browser regression fixtures are not a live Obsidian session.

## 2026-11-07 - Compact Saver transcript and changeable laptop layouts

- User chooses sidebar, below-video and beside-video placement controls plus
  a compact toolbar, on-demand search/help and a height-fitting video.
- Saver's saved setting is now Default transcript panel location. Three move
  commands and the transcript's layout menu change the current note's placement
  for the plugin session without saving a new default. Below/beside also work
  in pop-outs; the sidebar default still maps to beside a pop-out viewer, while
  an explicit sidebar move uses the main sidebar.
- Native split/recreation initializes the replacement before detaching the old
  leaf; retain formatting/filter preference and search recall, clean up failed
  split initialization, and preserve the old panel on failure. No workspace
  layout serialization, private-field reads, vault link or saved-data changes.
- Combine title/count/formatting/icons into one wrapping toolbar. Search is
  hidden until invoked by button, Ctrl/Cmd+F, search commands or row Escape;
  accept/cancel hides it. Leaving the transcript cancels without refocusing,
  preserving last-query recall; internal controls/filtered browsing keep it open.
  Owner-document focus and window-blur listeners clean up on rerender/close.
  Keyboard help is opt-in via the question-mark button, not automatic row hints.
- Native VideoView.onResize fits the whole 16:9 stage within pane height minus
  actual timeline/toolbar/padding/gaps. Controls remain below; zoomed pan scales
  with the picture. Tall panes retain width-based framing. Users can drag the
  native horizontal divider upward instead of losing controls below the video.
- Failing-first search/placement regressions and a Chromium measurement show
  pre-fix controls overflowing a 260px viewer to 428.75px; post-fix 200/260/420/
  720px panes retain 16:9 with controls in bounds. A 700x210px transcript fixture
  reserves at most 56px overhead, leaving at least 154px of transcript; 240/320px
  toolbar widths avoid horizontal overflow. Include second-document dismissal,
  pan sizing, recall, rerender cleanup, failure recovery and existing focus tests.
- Saver full unit suite passes (839), browser suite passes (9), configured
  production build/check passes, and commons full check passes (345). Verify
  fresh placement/help/video-sizing literals in
  C:\Users\scott\repos\obsidian-perplexity-saver\main.js (built 20:29 local) and
  hidden-search/help/compact-title CSS through the unchanged Main vault link.
- No commons source/API changes, dependency changes, install, release, tag,
  commit or push. Update Saver README and this checklist/handoff.
- User next step: reload Saver, try its transcript layout menu, and drag the
  divider to choose comfortable video/transcript heights. Real Obsidian/theme
  and focused pop-out smoke checks remain manual; Chromium is not live Obsidian.

## 2026-11-07 - Align transcript focus accent with note/video headers

- User confirms note/video accent visibility, but screenshots show the
  transcript accent below its controls/hints instead of the shared baseline.
  Replace that underline with a non-interactive 2px overlay anchored to the
  transcript leaf content at `var(--header-height) - 2px`. It spans the pane
  width, independent of search/row hint height or transcript scrolling.
- Keep the labeled Format as paragraphs button: shrinking it is unnecessary
  for alignment. No control moves, extra header, focus changes or settings
  changes. Native note/video underlines and default-on toggle are preserved.
  No commons source/API changes; update Saver README.
- New Chromium regression fails before the CSS fix and measures equal accent
  Y coordinates at 1152x768 for 32/40/48px theme header heights, sidebar and
  normal panes, search/row focus, scrolling, no layout changes and disabled
  indicator. Real iframe-focus and prior geometry tests remain green.
- Saver full browser suite passes (7), full unit suite passes (828), production
  build/check and fresh bundle verification pass; commons full check passes
  (345). Verify CSS selector/position through unchanged Main-vault link to
  C:\Users\scott\repos\obsidian-perplexity-saver\styles.css; fresh bundle is
  C:\Users\scott\repos\obsidian-perplexity-saver\main.js.
- User next step: reload Saver and confirm alignment in the real fullscreen
  layout/pop-out. Live Obsidian geometry remains a manual check. No install,
  release, tag, commit or push; existing dirty work/links/settings preserved.

## 2026-11-07 - Correct focus header visibility and transcript Emacs recall

- User sees a focus line only in the transcript. Confirm installed Obsidian's
  native header is inside `.workspace-leaf-content`, not directly under the
  leaf; correct Saver's selector. Keep the existing default-on Video note
  focus indicator setting and 2px accent style.
- A real Chromium probe also finds iframe entry emits parent-window blur with
  `document.hasFocus()` still true. Refresh from the owner document on blur
  instead of clearing unconditionally; actual app/window blur still clears.
  Unit and real embedded-player click regressions fail before that fix.
- Ctrl+Home/End focus the first/last visible transcript timestamp from rows,
  search or toolbar controls, without playback/seek. The native view scope
  reserves them and deduplicates DOM handling. Filters remain respected;
  modified selection shortcuts and existing unmodified Home/End are retained.
- Add public `searchRepeatAction` in commons/search and adopt it in Saver and
  Incremental Search's Markdown/PDF repeat branches. Saver remembers its last
  non-empty accepted/cancelled query for the panel lifetime. A fresh search
  starts empty; the next directional command recalls and selects the next/
  previous row from the new origin, wrapping. Typed text is not replaced and
  Saver's Obsidian-style behavior is unchanged. Query storage/matching stay
  consumer-owned; no dependency or settings schema changes.
- Regression coverage includes accept/Tab/ESC/Ctrl+G, native Saver/shared
  command paths, both directions, check-only calls, empty cancellation,
  rerender, wraparound, main/second documents and owner-window source scans.
- Full commons check passes (345 tests), Saver unit/browser suites pass
  (828/6), Incremental Search unit/browser suites pass (530/24), and both
  configured consumer production builds pass. Verify fresh shared recall
  fingerprint in both bundles and the first/last timestamp hint in Saver:
  C:\Users\scott\repos\obsidian-perplexity-saver\main.js and
  C:\Users\scott\repos\obsidian-incremental-search\main.js.
- Existing Main vault links still resolve to those exact original checkouts;
  their commons junctions resolve to this repository. Existing dirty changes,
  links and saved settings are preserved. No install, release, tag or push.
- User next step: reload both plugins and confirm header visibility at their
  fullscreen scale plus Ctrl+Home/End and repeat Emacs searches in Obsidian,
  including a real pop-out. Native Obsidian/YouTube and physical fullscreen
  visibility remain manual checks; Chromium is not a live Obsidian test.

## 2026-11-07 - Saver video framing, list insertion and optional focus headers

- After reviewing the user's fullscreen screenshot, they chose a proportionate
  16:9 picture area and a 2px theme-accent header line. No added control strip.
- Saver's capture stage no longer fills tall panes; controls sit directly
  beneath it. Whole-picture captures exclude unused pane space. Genuine video
  black backgrounds/letterboxing remain; unusual aspect ratios can still have
  bars inside the YouTube iframe.
- Timestamp and both screenshot insertions create sibling bullets immediately
  below an end-of-bullet cursor, preserving indentation/list markers. Empty
  bullets are reused; embeds remain indented inside the new item. Six list
  regressions failed before the shared insertion formatting fix.
- Remove only the playback chunk's inset left stripe; keep shading and the
  separate search-selection outline.
- Default-on Video note focus indicator setting controls a single header
  underline across note/player/transcript, including controls and Reading view.
  Saver reuses commons/windows forEachWindow; focus/blur and cleanup use the
  owning document, with second-document and stale focusout regressions.
  No commons source/API changes; existing vault links/settings remain intact.
- Saver production build/check, 820 unit tests and all five Chromium checks
  pass. Chromium measures 16:9 stage/frame geometry, control placement, 2px
  header accents without layout shifts, and shaded playback without a stripe.
  Commons full check passes (339 tests). Verified fresh focus-setting
  fingerprint in C:\Users\scott\repos\obsidian-perplexity-saver\main.js through
  the unchanged Main vault plugin link. No install, release, commit or push.
- User next step: reload Saver and check live capture pixels, sibling placement
  and header visibility at their actual fullscreen scale, including a pop-out.
  Native Obsidian/YouTube capture and real pop-out focus remain manual checks.

## 2026-11-07 - Unify Saver transcript activation and extend shared focus navigation

- User reports viewer transcript button/toggle do not activate row/search keys,
  go-to misses the paused/live position, and cycling never opens closed parts.
  Earlier key-handler regressions were insufficient: show intentionally used
  active:false, go-to never queried the player, and cycle skipped closed parts.
- Add commons/workspace revealAndFocusLeaf and RevealFocusOptions: load/reveal,
  native activation/OS raising, then owner-window control focus. Later requests,
  active-leaf changes, detached leaves and closed windows cancel stale callbacks.
  Snapshot native activeLeaf after activation rather than requiring it to equal
  a sidebar: native sidebar focus can retain the editor-valued activeLeaf.
- Add opt-in includeSidebars to getActiveLeafInFocusedWindow, preferring DOM
  focus even when native activeLeaf still names an editor. Existing editor-only
  callers/defaults are unchanged. Only commons scans leaves for this focus
  resolution; Saver uses shared file-key, open-file and reveal/focus helpers.
  Tests use FakeWorkspace; guardrails enforce delayed focus ownership checks.
- Saver show, toggle, go-to, search and cycle reuse one activation path. Read
  VideoView.getPlaybackSeconds after activation; focusPlayback clears search
  and browses/centers the current chunk without seeking or starting playback.
  Explicit activation works with following off and with paused/restored time.
  Cycling follows all three parts in either direction, opening missing ones.
- Fix wrong-note/window targeting: show uses the caller's viewer; search uses
  the current note's panel, not the first panel globally. Hide returns keyboard
  focus to the viewer and closes only matching-note panels in its window.
  Unlinked viewers and missing transcripts notify instead of closing an
  unrelated panel. New reveal failures are logged/notified at UI boundaries.
  Reset stale playback/search state when the panel changes notes.
- Regressions fail before the fixes for toggle activation, missing-part cycle,
  current-position selection, sidebar lookup and stale native activeLeaf.
  Expanded tests cover main/second documents, pop-out panels, hidden/reused/
  absent panels, unrelated viewers/notes, follow-off and error outcomes.
  Commons architecture and Saver README document the changed cycle policy.
- Final checks: commons full check passes (339 tests); Saver full tests pass
  (796 tests) and configured consumer production build passes. Verify shared
  helper fingerprint in C:\Users\scott\repos\obsidian-perplexity-saver\main.js.
  Original Main vault symlink and commons junction remain unchanged. No install,
  release, tag or push; changes are uncommitted.
- User next step: reload Saver and confirm viewer-button, toggle, go-to and
  forward/backward cycles in live Obsidian, including a paused video and a
  pop-out. These native focus/scroll interactions are not fully reproduced by
  jsdom; no live Obsidian or browser-layout check was run.

## 2026-11-06 - Fix transcript folding after Zotero creation and background-tab restoration

- User confirms a fresh Zotero open of an existing note works, but creating a
  note and revisiting a restored background tab do not. The initial tests did
  not simulate those lifecycle sequences; previous completion was insufficient.
- Inspect installed Obsidian 1.15: `editor-change` fires for any document
  change, including programmatic loads, while `file-open` fires only when the
  active file differs. Commons `openFileInLeaf` applies ephemeral state and
  runs final cursor placement after loading/activation. The original pending
  fold could be cancelled by load events or undone by that late positioning.
- Saver now initializes unvisited Markdown views on active-leaf/layout changes
  (including deferred restored tabs), without re-folding completed views on
  ordinary layout/focus events. Pending folds read current loaded content and
  retry programmatic editor changes; actual input/paste/cut/pointer/key events
  cancel pending work. All listeners/timers are scoped to the view's own
  document and cleaned up when pending work ends or the plugin unloads.
- Add a post-open callback to every Zotero note opening path, including creation,
  overwrite, existing opens and missing-note creation in the prompted blank tab.
  It schedules folding after final cursor/ephemeral placement, even when the
  target note was already active. No shared API changes or dependencies.
- New restored main/pop-out activation, programmatic loading and post-Zotero
  completion regressions fail against the previous implementation. Deferred
  restored-view initialization also failed before its fix. Server tests assert
  the callback runs after cursor placement for create and missing-note open.
  README/checklist updated; original vault link and settings remain untouched.
- Final checks pass: commons lint/types and 331 tests; Saver lint/types,
  776 tests and configured production consumer build. Fingerprint `beforeinput`
  verifies the new pending-input lifecycle in the vault-linked artifact
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` (23:41 local).
  No dependency install, release or tag. Live Obsidian confirmation of the two
  reported sequences is still needed; no unrelated browser-layout tests run.

## 2026-11-06 - Default-on transcript heading folding when opening notes

- Saver adds Collapse transcript on open under YouTube transcripts in both
  settings interfaces. Defaults on for existing/new installations; explicit off
  is retained. Folds the configured transcript heading (legacy Transcript
  fallback), including nested content, without changing Markdown or other folds.
  Clicking the arrow expands normally; metadata/layout updates do not re-fold
  a completed opening, and edits cancel pending work. Search/navigation may
  subsequently unfold a section, intentionally preserving native behavior.
- Add `foldHeadingInView`/`FoldHeadingResult` to `commons/workspace`. All native
  `getFoldInfo`/`applyFoldInfo` and foldHeading configuration access stays in
  `internals.ts`, guarded and logged; guardrails cover these new private reads.
  Inspect installed Obsidian 1.15 source: editor and preview both use zero-based
  inclusive fold lines and `{ folds, lines }`. Preserve existing native folds;
  wait for matching line counts. If heading arrows are disabled or native APIs
  unavailable, do not hide content; Saver shows one explanatory Notice.
- Open-time owner-window scheduling handles active startup notes, fresh opens,
  delayed metadata (including stale pre-write caches) and native rendering.
  Pending timers are cancelled on unload; detached views are dropped. No new
  window scan, private-field access in Saver, dependency or saved-data change.
- Regression tests fail before implementation (missing shared export/module and
  setting default). Final commons check passes: 331 tests; Saver full suite
  passes: 768 tests; configured consumer production check passes. README and
  shared architecture/checklist updated. No dependency install needed, no tag.
- Rebuilt and fingerprint-verified
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` (23:17 local).
  Main vault plugin symlink still targets the original Saver Git root; its
  node_modules commons junction still targets this original library root.
  No vault links, settings, hotkeys or note content edited.
- Saved locally as commons `1b529fb` and Saver `d14e46d`, without pushing.
  Both commits succeeded with hooks enabled. Saver's hook also reported a
  permission-denied cleanup of `.git/worktrees/obsidian-perplexity-saver-review`;
  leave that unrelated review-worktree metadata untouched.
- User action: reload Saver, reopen a transcript note, expand it and confirm it
  stays open until the next opening. Live Obsidian/main/pop-out verification is
  still manual; no unrelated browser-layout suite run.

## 2026-11-06 - Optional Steady Links / Saver keyboard timestamp handshake

- Add `commons/links` exports: owner-document `commons:link-activation` DOM
  dispatch/claiming, per-window receiver lifecycle, and reversible native
  `editor:follow-link` adaptation. No singleton registry or cross-plugin imports.
  Native command lookup is exclusively in `internals.ts`; guardrails now reject
  undocumented command registry access elsewhere in commons.
- Inspect the installed Obsidian native command definition before adapting it:
  `checkCallback(checking)` uses the editor's clickable-token check, otherwise
  dispatches `open-link` on the active element. The adapter preserves callback
  context, checking results, native fallback and existing/rebound shortcuts.
  No new keymap. Native token checks keep code/plain-text URLs unclaimed.
  Unload restores the original callback only if still owned; otherwise the old
  wrapper becomes inert, preserving a later plugin's wrapper.
- Saver registers receivers through commons window plumbing and claims only
  timestamped YouTube links when its Timestamp link click setting is viewer.
  Editor activation reads CM6 selection/line rather than mouse DOM coordinates,
  with single-empty-selection/composition guards; reading anchors also work.
  The existing source-note and autoplay-opening path is reused. Failed setup
  shows a Notice, and failed viewer opening logs/shows an error.
- Steady Links offers eligible Live Preview plain Enter from `contentDOM`
  before its native command. Existing enabled/suggestion/composition/selection/
  boundary gates and corrective cursor dispatches are untouched. Declined or
  absent receivers fall back normally. Saver alone adapts native Alt/Option+Enter;
  it does not take over plain Enter. Modified-Enter commands stay native except
  the specific follow-link command intentionally adapted by Saver.
- Document the handshake in both consumer READMEs and commons architecture/
  plan (D10). New export is additive; existing local junctions expose it directly,
  with no dependency-version changes, release/tag or other consumer adoption.
- Tests failed before wiring: missing shared module, Saver keyboard resolution
  and Steady Links handoff. Final gates: 325 commons tests/check, 757 Saver
  tests, 1,231 Steady Links tests, both configured production checks pass.
  Coverage includes separate commons copies, main/second documents, native
  checks/fallback/context/restoration, later wrappers, excluded native tokens,
  cursor-vs-hit-test routing and single Enter claiming. No guardrail weakened;
  active-document resolution lives in commons rather than the video consumer.
- Rebuilt and fingerprint-verified original vault-linked artifacts:
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` (21:38 local) and
  `C:\Users\scott\repos\obsidian-steady-links\main.js` (21:39 local).
  Both existing Main vault junctions still target those original Git roots.
  No saved settings or hotkeys edited; no browser-layout tests rerun.
- User reloaded both and confirmed "All three checks work": plain Enter
  opens/plays timestamp once with Steady Links, ordinary wikilinks still work;
  with Steady Links disabled native Alt+Enter opens/plays the viewer and plain
  Enter remains a newline; browser setting restores browser activation.
  Live pop-out confirmation was not reported; automated second-document tests
  pass. No further user action needed for the verified main-window sequence.

## 2026-11-06 - Paused video opening and timestamp copy formats

- Saver's viewer continues opening paused from its open/switch/transcript
  commands and restored workspace state. YouTube embeds explicitly disable
  autoplay, enforce the requested initial state on readiness, and follow a
  paused seek with pauseVideo because seeking a cued video can start it.
  Explicit play/pause before readiness is retained. Timestamp-link clicks
  explicitly request playback; accepting transcript matches still does not.
- Add Copied timestamp format to both Saver settings UIs. The viewer's copy
  button and command default to `- <timestamp link>: ` (trailing space intact),
  with the previous link-only output available. Existing installations without
  an explicit choice use the new default; saved link-only choices survive.
  The native editor's paste/insertion leaves the cursor after the separator,
  outside the Markdown link. Transcript-row and screenshot copies are unchanged.
- These are YouTube-specific consumer changes, not shared window/search
  primitives, so no commons API or other consumer source changes are needed.
  Existing commons clipboard/owner-window helpers remain in use.
- Regressions failed before the implementation. Final Saver gates: 754 tests,
  lint, typecheck and production build pass; commons check passes with 315
  tests. Coverage includes paused seeks/delayed readiness, explicit playback,
  exact clipboard output, failure notices, live format changes, setting
  persistence and native CodeMirror insertion/cursor placement.
- Rebuilt and fingerprint-verified
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` at 21:09 local time.
  Existing Main vault plugin junction still targets that original Git root;
  no links or saved settings were edited. No Chromium layout changes/tests.
- User reloaded Saver and confirmed "All behaviors work" for paused initial
  command opening, timestamp-click playback, default paste/cursor/description,
  and switching to the previous link-only format. Pop-out live checking was
  not requested or performed; the existing owner-window paths are preserved.

## 2026-11-06 - Start transcript search with directional commands

- Runtime feedback clarified the missing behavior: Ctrl+S/Ctrl+R must initially
  focus transcript search from a row, not only navigate an already-focused input.
  The earlier tests exercised command callbacks only after focusing search.
- Saver's commons navigation receiver now lives on the transcript content
  container. From a row or toolbar control it focuses search without advancing;
  from the input it advances/reverses. Saver's standalone commands dispatch from
  the focused element anywhere in that panel. Availability checks do not move
  focus. Other panels remain unclaimed, and receiver cleanup is unchanged.
- Incremental Search's existing routing now reaches that same receiver from
  transcript rows. No Incremental Search source changes or rebuild were needed.
  Saver's hints prefer its own bindings and fall back to Incremental Search's
  optional bindings; keep the keys assigned to one command owner, not both.
- Six failing-before-fix cases cover initial focus, restarting after acceptance,
  main/pop-out documents and optional binding hints. Final gates: all 743 Saver
  tests, its lint/typecheck/production build and all 315 commons tests/checks
  pass. No layout changes; Chromium layout tests were not rerun.
- Rebuilt and fingerprint-verified
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` at 20:23 local time.
  Main vault's existing plugin link still resolves to the original Saver Git
  root. No saved settings, dependency manifests or hotkey assignments changed.
- User reloaded Saver and confirmed "All steps work": start from a transcript
  row with Ctrl+S, type a query, advance/reverse, accept with Tab, restart search,
  and display the existing Incremental Search bindings. Real pop-out checking
  remains manual; automated second-document regressions pass.
- Follow-up README request: add an explicit setup guide linking the optional
  Incremental Search repository. Bind Saver commands when used alone/when
  Incremental Search is disabled; otherwise reuse Incremental Search commands
  and leave Saver commands unassigned for those same keys. Different
  transcript-only keys remain optional. Reassign to Saver after uninstalling.

## 2026-11-06 - Remove transcript navigation's plugin dependency

- Correction to the preceding entry: Incremental Search cannot be assumed
  installed. Saver now registers its own native commands, Transcript search:
  Forward Emacs / Reverse Emacs (`perplexity-saver:transcript-search-forward`
  and `perplexity-saver:transcript-search-backward`). Emacs hints and arrow
  tooltips use these Saver command bindings exclusively.
- Commands are enabled when a transcript search input has focus, with target
  lookup using each panel's own document (including pop-outs). Both directions
  use the existing commons navigation dispatch/receiver; no duplicate search
  implementation or hardcoded Ctrl+S/R handlers. Commands have no default
  hotkeys to avoid conflicts; bind them in Settings > Hotkeys.
- Incremental Search's prior command routing remains an optional alias only,
  not a runtime dependency. Saver does not inspect or require its installation.
  No Incremental Search source/artifact changes in this correction.
- Tests first: standalone command tests failed in main/pop-out stand-ins,
  and hints failed when only Saver's own shortcuts were present. Final gates:
  740 Saver tests, 315 commons tests, three Chromium layout checks, Saver
  lint/typecheck and configured production build pass. Native shortcut
  dispatch/rebinding coverage now invokes Saver's actual command callbacks.
- Rebuilt and fingerprint-verified
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` from the original
  Git root. Main vault's existing plugin link remains unchanged. No dependency
  manifests, saved settings or hotkey assignments changed.
- User action: reload Perplexity Saver and assign its two transcript commands
  shortcuts (e.g. Ctrl+S/Ctrl+R). No need to install or reload Incremental Search.
  Actual Obsidian/pop-out smoke verification remains manual.

## 2026-11-06 - Native directional commands for transcript search

- User feedback: transcript Emacs acceptance worked, but Incremental Search's
  existing Forward Emacs / Reverse Emacs shortcuts did not advance transcript
  matches, and the transcript hints omitted directional command bindings.
- Add `commons/search` `dispatchSearchNavigation` / `onSearchNavigation`.
  A cancelable owner-document DOM event carries direction and availability
  checking between independently bundled plugin copies, with no shared module
  registry, imports between consumers or another shortcut/keymap registration.
  A receiver returns true to claim; checking does not advance. Cleanup removes
  the input's receiver when the transcript rerenders or closes.
- Incremental Search offers its unchanged forward/backward native commands to
  the focused search control before editor/PDF target resolution. Saver's
  transcript input handles them in either keyboard mode, preserving query,
  input focus, counter and playback state. With focus outside that input,
  Incremental Search's existing note/PDF behavior remains unchanged.
- Emacs transcript hints and arrow tooltips show current bindings for
  `incremental-search:forward` / `incremental-search:backward`, refreshed on
  focus and navigation, or dimmed Unassigned hints. No hardcoded Ctrl+S/R
  handlers. Existing F3 aliases remain; Enter accepts, Escape cancels, Tab
  accepts and Ctrl/Cmd+Enter plays as before. Incremental Search must be
  enabled to use its commands; documented in both consumer READMEs/settings.
- Validation: new failing-before-implementation navigation/hint tests,
  full commons check (315 tests), Saver 738 tests, Incremental Search 530
  tests, all 27 consumer Chromium tests and both configured production builds
  pass. Regressions cover native command callbacks/checking, bidirectional
  routing, no editor fallback, rebinding, no duplicate key dispatch, pop-out
  owner documents and receiver teardown.
- Rebuilt original runtime artifacts:
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` and
  `C:\Users\scott\repos\obsidian-incremental-search\main.js`. Existing Main
  vault links still target those original Git roots. No dependency manifests,
  settings files, shortcut assignments, links or release tags changed.
- Next/user action: reload both plugins. With transcript search focused, use
  the existing assigned Forward Emacs / Reverse Emacs shortcuts (the user's
  example is Ctrl+S / Ctrl+R). Live Obsidian/pop-out smoke testing remains manual.

## 2026-11-06 - Accept transcript matches and share search behavior

- Perplexity Saver now has an explicit checkmark accept action. Tab always
  accepts the selected match without playing: clears the search, reveals the
  full transcript despite the saved filter preference, and focuses the matched
  row so arrows traverse surrounding nonmatches. Ctrl/Cmd+Enter still plays.
- Transcript panel settings offer Emacs/Obsidian keyboard behavior, all-words
  or literal-phrase matching, and Always/On demand/Off secondary highlighting.
  Obsidian remains the default: Enter/Shift+Enter navigate, Escape accepts.
  Emacs Enter accepts and Escape cancels; Ctrl/Cmd+G cancels both modes,
  restoring the original row and scroll position. A highlighter button handles
  demand visibility without taking the playback shortcut. Hints update with
  preferences; narrow toolbar controls wrap instead of squeezing the input.
- Ctrl/Cmd+G is also reserved in the search view's scope so a global binding
  cannot consume it first. Scope/input/list processing deduplicates the same
  keyboard event in either order; two additional failing-before-fix tests caught
  duplicate playback and the missing scope-level cancellation registration.
- New `commons/search` `searchExitAction`, `shouldShowAllMatches` and their
  types are used by both Saver and Incremental Search. Incremental Search
  re-exports the highlight helper/types for compatibility, with no intended
  behavior change. Matching reuses existing commons literal range/all-word
  helpers; no Markdown/PDF engine or plugin-specific link options copied.
- Tests first: nine Saver behavior regressions failed before the fix; shared
  policy tests failed before extraction. Final checks: commons 311 tests,
  Saver 731 tests, Incremental Search 528 tests, 3 Saver layout Chromium tests
  (240/320/760px) and all 24 Incremental Search Chromium tests pass, as do both
  configured production builds. Existing pop-out source guard remains green;
  behavior includes an owning-document stand-in and cancellation scroll checks.
- Browser harness needed a pure search-policy alias, like its existing
  hint-renderer alias, to avoid bringing unrelated Obsidian picker API imports
  into the small browser mock. Required Playwright Chromium revision was
  absent and installed after the initial missing-executable failure.
- Built and fingerprint-verified original runtime artifacts:
  `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` and
  `C:\Users\scott\repos\obsidian-incremental-search\main.js`. Main vault's
  existing `obsidian-perplexity-saver` and `obsidian-incremental-search` links
  still resolve to those original Git roots. No dependency manifests, settings
  files, links or release tags changed.
- Commits: commons `818298e`, Saver `067e1e7`, Incremental Search `90cd7ee`;
  not pushed. Saver emitted a permission warning cleaning stale review-worktree
  metadata, but the commit completed and the original checkout is clean; no
  worktree or vault link was changed. Incremental Search's commit hook required
  two bullets for its three changed files; the message was corrected and the
  commit retried normally, without bypassing hooks.
- Next/user action: reload both plugins, then try Tab/checkmark acceptance
  with filtering enabled and both keyboard modes in Obsidian, including a real
  pop-out. Live Obsidian behavior remains a manual smoke check.

## 2026-11-06 - Word search for the Perplexity Saver transcript panel

- New `commons/search` `matchAllWords(text, query)`: every whitespace-separated
  query word must occur (literal, case-insensitive, any order); returns all
  occurrences as merged `[start, end)` ranges ready for
  `commons/modal` `renderHighlightedText`, or null. Chosen over the fuzzy
  matchers because transcript search wants exact words, not subsequences.
- Commons check 297 tests green; all 10 consumers pass.
- Next: nothing pending in commons for this feature.

## 2026-11-06 - Element screenshots for the Perplexity Saver video viewer

- New `commons/os` `captureElementImage(el)`: resolves the element's own
  BrowserWindow (`resolveBrowserWindow`, now also used by `raiseWindow`:
  own-context remote, then title-marker/bounds lookup, then `getCurrentWindow`),
  captures the element's rect with `webContents.capturePage` and returns PNG
  bytes, or null on any failure. Client rects are CSS pixels, so the rect is
  scaled by `webContents.getZoomFactor()`; `capturePage` includes cross-origin
  iframe pixels (the YouTube embed), which DOM canvas copies cannot.
- 6 new tests; commons check 289 tests green; `obsidian-perplexity-saver`
  consumer check passes. No other consumer imports `commons/os`.
- Also added `commons/workspace` `isInCollapsedSidebar(app, leaf)` (reads
  `leftSplit`/`rightSplit.collapsed` in `internals.ts`) so the viewer's
  transcript button can tell whether the panel is really on screen. The mock
  workspace's `leftSplit`/`rightSplit` are now `{ collapsed: false }` objects
  instead of Symbols (identity semantics unchanged).
- Follow-up: `captureElementImage(el, region?)` takes an optional `CaptureRegion`
  (CSS px relative to the element, clipped to it; null when empty) for the
  viewer's drag-to-snip screenshot. `isSidebarCollapsed(app, side)` and
  `setSidebarCollapsed(app, side, collapsed)` (dock `collapse()`/`expand()` in
  `internals.ts`) let the transcript button collapse a sidebar it expanded.
  Commons check 293 tests green; all consumers pass.
- Untested live: capture in a pop-out window and at non-100% Obsidian zoom.

## 2026-10-31 - Preserve the clicked cursor when leaving Incremental Search

- The consumer's blur handler already passed `refocus=false` when focus moved
  into the editor, but `commitMatch` still replaced the clicked selection with
  the pending match's end. That path now reuses `closeSession`, preserving
  selection and focus while saving the query and clearing search UI/highlights.
  Keyboard acceptance and cancellation remain unchanged; README clarified.
- Eight end-to-end widget/controller/state regressions cover both interfaces,
  both keyboard modes and a second-document pop-out stand-in. All failed before
  the fix, moving the cursor from position 3 to 42 in the reported example.
  Updated the older session regression that explicitly expected that wrong move.
- Consumer: 528 unit tests, 24 Chromium tests and configured production
  lint/typecheck/build pass. Commons lint/typecheck and 283 tests pass.
  No commons API/source, dependencies or vault links changed.
- Rebuilt the existing Main vault-linked checkout. Reload Incremental Search
  and check clicking in the editor; actual Obsidian/pop-out testing remains manual.

## 2026-10-31 - Rename Incremental Search directional commands

- Consumer command display names are now Forward Emacs and Reverse Emacs,
  as requested. Existing forward/backward IDs, hotkeys and availability in both
  keyboard modes remain unchanged. Updated README command references and clarified
  that the names do not restrict the commands to Emacs mode.
- All 35 command/lifecycle tests and the configured production build pass.
  Rebuilt in the unchanged Main vault-linked original checkout; reload the plugin.
  No new commons source/API changes; its full check already passed this session.

## 2026-10-31 - Command-bound Incremental Search navigation and hints

- Removed the consumer's independent Ctrl/Cmd+S/R handlers. Obsidian's native
  command dispatcher owns configured shortcuts both outside and inside the
  search interfaces; no parallel registrations or stored keymap.
- Emacs bar hints show each command's first current shortcut, or Unassigned.
  Obsidian hints show Enter/Shift+Enter. F3/Shift+F3 remain common navigation
  aliases in both modes but are absent from hints and shortcut documentation.
- Added `getCommandHotkeyLabel` to commons/modal. The native formatter is
  isolated in internals.ts, verified against installed Obsidian 1.14.5;
  empty/unavailable labels have the documented empty-string fallback.
  Guardrails now keep hotkeyManager access in internals.ts.
- New hint, unassigned-key and library regressions failed before the fix.
  Consumer tests cover registered-command dispatch once, live rebinding,
  preserved focus/counters, shared F3 aliases and narrow/wide rendered hints.
  All 501 consumer unit tests, 24 Chromium tests, production build and configured
  consumer check pass. Commons lint/typecheck and 283 tests pass.
- Updated consumer README and commons architecture docs. No dependencies or tags
  changed. Built in the existing Main vault-linked checkout; reload Incremental
  Search. Actual Obsidian/pop-out shortcut smoke testing remains manual.

## 2026-10-31 - Remove Incremental Search's popup interface

- Removed the consumer's search modal, modal-only match-index setter, result
  styling, popup hint branch and exclusive tests/mock behavior. Retained
  shared hint rendering and all inline Markdown/PDF search behavior.
- Settings now offer only Compact and Obsidian-style bar. Legacy popup
  preferences migrate to Compact on load, preserving keyboard behavior,
  highlight mode and query memory; the obsolete boolean is removed on save.
  Updated the consumer README, including keyboard-mode quick-start guidance.
- Migration/persistence and two-option regressions failed before the change.
  Consumer: 493 unit tests, 24 Chromium tests and production lint/typecheck/build
  pass. Commons: 281 tests and lint/typecheck pass. No library source/API or
  dependency changes.
- Built in the existing Main vault-linked original checkout. Reload Incremental
  Search; live Obsidian/pop-out smoke testing remains manual.

## 2026-10-31 - Restore ordinary main pushes with attribution checks

- The October 27 PR-only required status rule blocked direct main pushes,
  contrary to decision D4. GitHub rejected native commit-message rules here,
  even with a minimal pattern, so that is not an available replacement.
- Retain the installed commit-msg/pre-push attribution hooks and the existing
  PR workflow. Add a push workflow using the same pinned shared policy,
  including its 24 regression tests and validation of every introduced commit,
  not just the tip. Manual dispatch validates the selected tip.
- Replace the incompatible status prerequisite with a no-force-push main rule,
  with no bypass actors. Local hooks reject attribution before upload; GitHub's
  push check detects it after acceptance, not at server-side pre-receive.
  Pushes from machines without the hooks therefore lack pre-upload rejection.
- Validation: commons lint/typecheck and 281 tests pass; pinned policy's
  24 tests pass, including negative attribution and legitimate human credit.
  Pending commit messages pass the same policy.
- No library source/API, dependencies, vault links or plugin artifacts changed.
  No consumer rebuild needed. Use normal `git push` on main.

## 2026-10-31 - Compact Incremental Search settings layout

- Added a scoped class through Obsidian's public setting-group API. Rows now
  place labels and controls together with full-width descriptions beneath;
  controls stack on panels below 420px. Reduced row padding and preview margins.
- Shortened dropdown options and repetitive descriptions, retaining keyboard
  semantics, persisted keys/values, conditional controls and native groups.
  No global settings CSS or commons API change.
- Added failing-before-fix definition/layout regressions. Browser checks measure
  full content-width descriptions, row-height caps, narrow stacking and no
  overflow at 320/500/680px, including custom-color text controls.
- Consumer: 506 unit tests, 24 Chromium tests (installed Obsidian CSS),
  production lint/typecheck/build and configured consumer check pass.
  Commons check passes (281 tests). Rebuilt in the unchanged Main vault-linked
  original checkout; temporary native CSS removed.
- Next: reopen settings after reloading Incremental Search to confirm the
  compact layout in the live app. No tags, commits or dependency changes.

## 2026-10-31 - Give Incremental Search placeholder room beside its icon

- Added a theme-sized inline-end margin to the bar's scan-search icon, increasing
  its text separation from 4px to 8px under default styling. Other row gaps,
  Compact and Popup remain unchanged.
- Browser regressions measure the actual icon-right to input-text-start gap
  for both populated and empty inputs. The first test failed with 4px before
  the fix. All 21 Chromium tests pass against installed Obsidian CSS, including
  narrow panes; consumer production check and commons check (281 tests) pass.
- Rebuilt in the unchanged vault-linked original checkout. Temporary native
  CSS removed. Reload Incremental Search to check the live spacing; no commits,
  tags, dependency changes or commons API changes.

## 2026-10-31 - Match Incremental Search hint typography to File Palette

- Compared File Palette's footer CSS and matched the search bar to its
  theme-small font, muted action text, normal-colored medium-weight keys and
  theme spacing. Replaced the heavier semibold shortcut labels; retained
  right alignment and narrow-pane wrapping.
- Browser comparison checks computed font size, colors and key weight against
  File Palette's reference rules across both modes, themes, sizes and content
  types. The initial comparison failed before the change. All 21 native-CSS
  Chromium tests, production consumer check and commons check (281 tests) pass.
  Reference rules are an inline test fixture so CI needs no File Palette checkout.
- No source/API/dependency changes or File Palette edits. Rebuilt in the
  unchanged vault-linked checkout; reload Incremental Search to view the lighter
  hints. Live appearance remains a manual check.

## 2026-10-31 - Remove duplicate search icon from Incremental Search bar

- The screenshot's second icon was Obsidian's
  `.search-input-container::before` magnifying glass, not another DOM icon.
  Suppressed its generated content only inside the consumer's Obsidian-style
  bar; the scan-search icon and native find bars remain unchanged.
- Added a browser regression for populated and empty inputs (placeholder
  visible), plus a native-reference assertion. Proved it failed before the
  CSS fix. All 21 Chromium tests pass against installed Obsidian 1.14.5 CSS;
  consumer lint/typecheck/production build and commons check (281 tests) pass.
- Rebuilt in the unchanged Main-vault-linked original checkout. Verify the
  loaded `styles.css` contains the scoped `content: none` rule. Temporary
  extracted native CSS removed. No commons API changes, tags or commits.
- Next: reload Incremental Search and visually confirm the single scan-search
  icon. Live Obsidian/pop-out appearance remains a manual smoke check.

## 2026-10-31 - Incremental Search 3b bar and uniform keyboard modes

**Done**

- Implemented the selected 3b appearance in the consumer: rounded search row,
  muted scan-search icon, no colored stripe, and wrapping shortcut hints below.
  Compact stays visually simple; Popup uses Obsidian's instruction footer.
- Renamed Search exit behavior to Search keyboard behavior without changing
  its persisted key. In Obsidian-style mode, Enter always searches forward,
  Shift+Enter backward and Escape accepts. Emacs-style retains Enter/Shift+Enter
  accepting and Escape cancelling. Both modes retain Ctrl/Cmd+G cancellation.
- Popup now honors the selected mode and supports Ctrl/Cmd+S/R and F3/Shift+F3.
  Session-owned cursor state drives navigation; commons chooser helpers
  synchronize the native list. Removed duplicate highlight key registration.
- Reused commons `renderKeyHints`, `getChooser` and `setSelectedItemSafely`;
  no library API/source or dependency changes. Hints use platform modifiers,
  and show the highlight shortcut only in On demand mode.
- Native stylesheet testing exposed fixed input padding overlapping buttons
  in narrow panes. Put the count in the flex row, explicitly override native
  nonempty-input padding and reduce icon/button spacing for narrow bars.
  Added a direct input/count non-overlap assertion.

**Validation**

- Consumer: 506 unit tests, 21 Chromium tests (both keyboard modes,
  Markdown/PDF, light/dark, 280px/760px). Browser checks also run against the
  installed Obsidian 1.14.5 stylesheet; temporary extracted CSS is removed.
  Lint, typecheck, production build and configured consumer check pass.
  Commons full check passes (281 tests).
- Verified unchanged Main vault link to
  `C:\Users\scott\repos\obsidian-incremental-search` and its rebuilt `main.js`
  at `2026-10-31T02:57:07.416Z`. Fingerprints include `scan-search`,
  `Search keyboard behavior`, `Shift+Enter` and `Cancel & restore`.
- Popup regressions cover chooser synchronization, modifier aliases, F3,
  composition, scoped events, one highlight toggle per key and zero matches.
  Earlier seven interface/mode regressions failed before implementation.

**Next**

Reload Incremental Search and smoke-test both keyboard modes in the bar and
Popup, including a focused pop-out. Automated checks cannot establish live
Obsidian focus/shortcut dispatch. Changes remain uncommitted; no tags or pushes.

## 2026-10-30 - Uniform Incremental Search Ctrl+G cancellation

**Done**

- Moved the consumer bar's Ctrl/Cmd+G handling from widget bubbling to its
  owning window's capture listener, before document-level host shortcuts.
  Removed the old bubbling handler so cancellation has one path.
- Added the same capture handling to Popup, closing without choosing a
  result so its existing teardown restores the original position.
  Compact, Obsidian-style and Popup now cancel regardless of exit mode;
  Markdown/PDF controllers retain their existing cancellation behavior.
- Scoped cancellation to events originating within the search UI. Owner
  document fallback supports detached test documents without using the
  main window for pop-out listeners. Closing removes the listener.
- Added nine regressions: Ctrl/Cmd, both exit modes, intercepted host events,
  origin selection restoration, PDF delegation, main/pop-out isolation,
  plain G, outside events and post-close cleanup. The initial four
  interception/Popup cases failed before implementation.
- Corrected the consumer README's claim that Ctrl+G was unbound.
  No commons API/source change, dependency install, vault-link/settings change,
  tag or release.

**Validation**

- Consumer: 496 unit tests and 13 Chromium tests pass. Lint, typecheck,
  production build and configured consumer check pass.
  Commons full check passes (281 tests).
- Verified unchanged Main vault plugin link targets
  `C:\Users\scott\repos\obsidian-incremental-search`; rebuilt `main.js`
  there at `2026-10-31T01:11:35.710Z`, with fingerprint
  `Ctrl/Cmd+G: cancelling incremental search`.

**Next**

Reload Incremental Search and confirm Ctrl+G cancels in the live Obsidian
window. Automated tests reproduce document-shortcut interception, not an
actual Obsidian key dispatch. A manual focused-pop-out check remains needed.

## 2026-10-30 - Incremental Search visible-link regression

**Done**

- Confirmed the root cause in the installed Obsidian cache parser: external
  Markdown URLs are not recorded as cached links. Previous tests fabricated
  those entries, hiding a real production gap. Cache displayText is optional,
  and cached positions can lag unsaved edits.
- Replaced the consumer engine's cache-based link filtering with current-text
  CommonMark source positions from `mdast-util-from-markdown`, plus a small
  micromark extension for Obsidian wikilinks. Bare wikilinks remain searchable;
  aliases exclude targets, including empty aliases. Markdown destinations,
  titles, reference definitions and image/embed syntax are excluded.
  Literal code examples and visibly written URLs remain searchable.
- Match visible text before mapping highlights back to original source offsets,
  so a hidden URL cannot steal a wildcard token. Cache parsed link ranges by
  immutable CodeMirror document identity, invalidating naturally on edits.
  All three Markdown interfaces share this engine; PDF search is unchanged.
- Added 110 tests covering the exact GitHub example, no/empty/stale caches,
  optional displayText, Markdown/reference/wiki links, escapes, nested labels,
  multiline destinations, code, Unicode offsets, tables, smart-case,
  whole words, wildcard gaps, filtering disabled, unsaved edits, generated
  inputs and forward/backward navigation. The initial matrix failed 57 cases
  before implementation. Corrected an old unresolved reference-link fixture
  to include its definition.
- The first parser evaluated, Lezer Markdown, incorrectly treated an undefined
  nested label as a shortcut reference, so it was replaced with the full
  CommonMark parser rather than weakening the nested-label test.
  Updated the consumer README and dependency lockfile. No commons source/API
  change, release/tag, vault-link or settings change.

**Validation**

- Consumer: all 487 unit tests and 13 Chromium tests pass; lint, typecheck,
  production build and configured consumer check pass. Commons full check
  passes (281 tests).
- Verified the unchanged Main vault plugin link resolves to
  `C:\Users\scott\repos\obsidian-incremental-search`; its rebuilt `main.js`
  contains `incrementalSearchWikiLink`, timestamp
  `2026-10-30T22:40:36.297Z`.
- Used `npm install` per local instructions, not `npm ci`. npm reports 15
  dependency advisories; no unrelated dependency upgrades were attempted.

**Next**

Reload Incremental Search in Obsidian. The example now has one automated
`theory` match in its label, not its URL; a live Obsidian smoke check remains
manual. The earlier native-bar theme/pop-out smoke checks also remain manual.

## 2026-10-30 - Correct native search-bar layout after screenshot feedback

**Done**

- The first implementation put controls directly in Obsidian's outer
  `document-search-container`, whose native CSS uses a column. The browser
  fixture omitted that rule, so it missed stacked controls and a narrow input.
- Updated the consumer renderer to use the native inner `document-search`,
  `document-search-input`, `document-search-buttons` and count structure.
  Native CSS now controls spacing, input width/height, borders and icons;
  Compact-only rules no longer override the Obsidian-style bar.
- Added a small muted `IS` marker beside the counter, with an Incremental
  Search plugin tooltip/accessibility label. Search behavior is unchanged.
- Added reference-bar geometry/style assertions and a realistic native-layout
  fixture; all eight layout regressions failed before the correction.
  Browser tests optionally load local installed CSS via `OBSIDIAN_APP_CSS`.
  No commons source/API change or dependency installation was needed.

**Validation**

- Consumer: 377 unit tests, 13 browser tests, lint, typecheck and production
  build pass. Commons full check passes (281 tests); configured consumer check
  passes. Both the self-contained fixture and installed Obsidian 1.14.5 CSS
  pass width/height, input border/font/background and horizontal alignment
  comparisons at 280px/760px in light/dark, for Markdown/PDF containers.
- Verified the unchanged Main vault link resolves to
  `C:\Users\scott\repos\obsidian-incremental-search`. Rebuilt `main.js` there,
  timestamp `2026-10-30T22:21:03.452Z`, with marker/label/button-group
  fingerprints; verified the vault-loaded stylesheet's compact isolation.
  Removed the temporary extracted app CSS after validation.

**Next**

Reload Incremental Search (including its stylesheet) and inspect the bar in
Obsidian. Native CSS was tested in Chromium, not a live Obsidian window;
actual theme and focused-pop-out smoke checks remain manual.

## 2026-10-30 - Incremental Search optional Obsidian-style bar

**Done**

- Read the commons design/migration documentation before choosing the approach.
  This is consumer-specific UI/settings work; no commons source/API change.
- Incremental Search now offers Compact / Obsidian-style bar / Popup in one
  selector, migrating the former popup preference. The new bar retains the
  plugin's Markdown/PDF search controllers and keyboard/exit settings.
- Up/down invoke backward/forward search; the highlight button persists
  Always / On demand without restarting search or changing the selected match;
  X cancels and restores the original position. Ctrl/Cmd+Enter remains the
  temporary On-demand toggle. Selecting the bar converts Off to On demand
  and removes Off from that interface's dropdown (confirmed with the user).
- Native settings groups organize Interface, Matching, Navigation & exit,
  Match highlighting, and Troubleshooting. Secondary appearance rows hide
  when Off; custom colors show only for Custom; the ineffective legibility
  option hides for Underline/Theme. Hidden values remain saved.
- The bar reserves document space and cleans up its layout class on close or
  unload. Button focus/navigation and cross-pane dismissal use the owning
  document. Updated the consumer README and owner-document DOM test mock.

**Validation**

- New control/migration regressions failed before implementation. Incremental
  Search's 377 unit tests and 13 Chromium tests pass. Browser tests use the
  actual renderer with a mocked Obsidian host: Markdown/PDF layouts at
  280px/760px in light/dark, no overlap/overflow, controls, keyboard access,
  and cross-pane focus hand-off. Second-document tests and the existing
  bare-global source scan pass.
- Commons check passes: lint, typecheck, 281 tests. Configured consumer check
  passes: lint, typecheck, production build. An initial parallel lint/browser
  run raced Playwright's removal of test-results; rerunning the build after
  browser completion passed. No dependency installation was needed.
- Verified `C:\Users\scott\repos\obsidian-incremental-search\main.js` through
  the unchanged Main vault plugin link, modification time
  `2026-10-30T22:02:13.881Z`, with Obsidian-style bar, CSS-class, cancellation
  tooltip and save-failure fingerprints. Existing links/settings are untouched.

**Next**

Reload Incremental Search and choose Settings > Incremental Search > Interface >
Search interface > Obsidian-style bar. Check the actual Obsidian theme and a
focused pop-out; browser fixtures cannot verify the real application's layout
or focused-pop-out behavior. No release/tag was made.

## 2026-10-27 - File Palette filename match highlighting

**Done**

- Fixed File Palette's consumer-specific renderer: search already matched file
  names, but only property ranges were retained and highlighted. Filename
  ranges now travel with each suggestion and use Obsidian `renderMatches`.
- Reused commons alignment/range merging without changing library source or
  search/ranking. Shared suggestion titles and Steady Links filenames already
  use highlighting; this did not require a shared API fix.
- File/folder names highlight independently of property visibility. Basenames,
  folder slashes, extension badges, path navigation and page colors remain.
- Added regressions for the screenshot's `ActionLab26beePolarisSkyNav`, fuzzy,
  multi-term/overlapping matches, mixed filename/property hits, property-only
  hits, empty queries, folders and explicit query paths. Updated the README.

**Validation**

- Ten new highlight assertions failed before the fix (two negative controls
  passed). Commons full check passes: lint, typecheck, 281 tests.
- File Palette: all 150 tests pass; production build (lint/typecheck/bundle)
  passes. The existing property-only assertion was scoped to property rows,
  with an added assertion for the newly highlighted filename.
- Verified `C:\Users\scott\repos\obsidian-file-palette\main.js` through the
  unchanged Main vault link: three `nameMatches` fingerprint references,
  modification time `2026-10-27T20:44:36.878Z`.
- Existing Main vault junction and commons dependency junction are unchanged.

**Next**

Reload File Palette and search `lab`: filename hits should now be bold like
property hits. Actual theme rendering in Obsidian still needs a manual check.
No release/tag or commons source change is needed.

## 2026-10-27 - Property Porter modal form paging

**Done**

- Added opt-in `attachModalPaging(root, scrollEl)` in `commons/modal`.
  Unmodified Page Up/Down scroll the explicit main body by 90% of its visible
  height, clamped at both ends, without changing focus or values.
- Open suggestions, native paging controls/multiline editors, nested scroll
  areas (even at their boundaries), composing/modified events and previously
  handled keys are left alone. All document/style lookups use the owner realm.
- Property Porter's shared property editor/conflict dialog opts in, removes
  the listener on close, and shows a PgUp/PgDn footer hint. Updated both READMEs.
  File Palette and other consumers retain their existing behavior.
- No dependency install was needed: the consumer's existing commons junction
  resolves to this checkout. The vault plugin link and settings were unchanged.

**Validation**

- Commons full check passes: lint, typecheck and 281 tests, including ten new
  paging tests, a second document, a separate iframe realm, and the existing
  bare-global guardrail scan.
- Property Porter: all 290 tests pass. The new integration regression failed
  before adoption and now covers the exact 90% page distance, footer buttons,
  unchanged focus/value/submit state, the hint and listener cleanup.
- Configured consumer check passes (lint, typecheck and production build).
  Verified `C:\Users\scott\repos\obsidian-property-porter\main.js` through the
  existing Main vault link: PgUp/PgDn fingerprint present, modification time
  `2026-10-27T18:08:21.323Z`. The link still resolves to that original checkout.

**Next**

Reload Property Porter and try a tall property editor/conflict dialog in
Obsidian, including a pop-out and an open suggestion list. Automated checks
are green; actual focused-pop-out behavior still needs a manual smoke test.
Suggestion-selection paging for File Palette is deliberately deferred.

## 2026-10-26 - Native-style property-name lists in settings

**Done**

- Added opt-in `selectedLayout: 'rows'` to `ValuePicker`. Plain selections stack
  as compact rows with aligned muted icons, wrapping names, subtle separators,
  and right-aligned remove controls; default inline/tag-value behavior remains.
- Property Porter's include/exclude settings now use shared property-name
  presentation instead of tag pills. File Palette Search properties uses the
  same vertical layout. Both allocate full width below the description through
  one shared host class, replacing File Palette's private layout CSS.
- Page Color Prop retains the compact property/operator/value condition from
  the prior change; a single rule is not rendered as a multi-property list.
- No changes to conflict resolution, tag-value pills, filter overlap checks,
  search semantics, rule matching, or persisted settings.

**Validation**

- Commons check: 271 tests, lint/typecheck pass. New row-layout regression failed
  before implementation and now verifies removal, icons, layout updates, and
  unchanged tag defaults.
- Property Porter: 288 tests; File Palette: 138; Page Color Prop: 103 with
  coverage thresholds. All three production builds pass and were rebuilt.
- Chromium layout fixture at 360px/680px verifies stacked rows, aligned
  names/remove controls, long-name wrapping without overflow, and removal.
  It uses the actual picker with a mocked Obsidian host, not the live app.

**Next**

Reload Property Porter and File Palette to inspect the unified settings lists
in the actual Obsidian theme. Existing uncommitted changes were preserved.

## 2026-10-26 - Compact, usable palette and color-rule editors

**Done**

- Added opt-in `ValuePicker` appearance `property`, based on Property Porter's
  borderless rows: hover/focus framing, native-looking inputs, and theme-sized
  tag chips. Default bordered controls remain available. Input width rules now
  override fixed settings-theme widths; selected labels can wrap.
- File Palette puts Search properties below its description at full width,
  rather than squeezing selected names and the input into a narrow column.
- Page Color Prop groups Property, Match type, and Value in one condition row,
  with one shared confirmation hint instead of two large descriptions. The
  layout stacks below a 480px card width. Independent selections, typed editors,
  live updates, confirmation, and settings keyboard navigation are preserved.
- Preserved the related uncommitted edits already present in the three consumers,
  including the shared presentation/navigation adoption.

**Validation**

- Commons check: 270 tests, lint and types pass.
- File Palette: 138 tests and production build pass.
- Property Porter: 288 tests and production build pass.
- Page Color Prop: full suite and production build pass (103 tests, coverage
  above configured thresholds); compact condition tests also exercise operator
  changes without losing the selected value.
- Chromium fixture uses the actual bundled picker and consumer styles.
  At 680px and 360px it verifies full-width palette controls, no picker overflow,
  inline/stacked rule fields, and selection removal; light/dark renders inspected.
  This is layout validation with a mocked Obsidian host, not a live-app smoke test.

**Next**

Reload File Palette and Page Color Prop (and Property Porter if testing the rebuilt
shared defaults). Verify the actual Obsidian theme and settings pop-out. No user
settings or note properties were changed by this work.

## 2026-10-26 - Property Porter conventions in color and palette settings

**Done**

- Extracted Property Porter's type choices, labels, and icons into
  `commons/properties/presentation.ts`; Property Porter now delegates to them.
- Added shared property-name picker options with type icons on selected names
  and suggestions, plain property selections, and the existing explicit
  new-entry confirmation. Adopted in Page Color Prop and File Palette.
- Page Color Prop uses shared single-match value options: tag styling,
  checkbox choices, and native number/date/time inputs for exact matches.
  Contains rules stay text-based. Changing the property or match mode updates
  the existing input without clearing the rule or writing note metadata.
- Reused Property Porter's `RowNavigator` for settings, retaining native Tab
  traversal and leaving unrelated controls alone. Click/Enter opens editors;
  row arrows/Ctrl+N/P and editor Alt+arrows move between rows. Modal defaults
  and conflict-specific actions remain unchanged.
- Fixed main-realm element checks in row navigation, including SVG icon clicks
  and stale open-row styling when focus leaves the containing settings card.
  Regression tests cover both a second document and a genuinely separate
  iframe realm; the latter failed against the old implementation.

**Validation**

- Commons `npm run check`: 269 tests, lint and typecheck pass.
- Configured consumer checks for Page Color Prop, File Palette, and Property
  Porter all pass (`npm run build`, including lint/typecheck).
- Full suites pass: Page Color Prop 103 (with coverage), File Palette 138,
  Property Porter 288. File Palette reports jsdom's existing window-focus
  not-implemented warnings; no test failures.
- Rebuilt and fingerprint-verified the vault-loaded artifacts:
  `C:\Users\scott\repos\page-color-prop\main.js`,
  `C:\Users\scott\repos\obsidian-file-palette\main.js`, and
  `C:\Users\scott\repos\obsidian-property-porter\main.js`.
  All Main-vault junctions still target these original Git roots.
- No dependency changes, release tags, vault-link changes, or settings changes.

**Next / manual gate**

Reload the three plugins and check the settings controls in Obsidian, including
main/pop-out focus and Escape precedence in the host settings modal. No live
debugger endpoint was available, so these native-window interactions are not
verified by the automated checks.

## 2026-10-26 - Cross-consumer DRY and dead-code audit

**Shared-library and primary-consumer fixes**

- Added pure `formatRawValue`/`isEmptyPropertyValue` helpers, exported both from
  `commons/properties` and the UI-independent `commons/properties/values` entry.
  Property Porter delegates its frontmatter helpers to that pure entry; importing
  the UI barrel from its parser exposed a mock/Modal initialization cycle, which
  is covered by the plugin tests and the pure-entry bundle test.
- Unified sum/maximum provenance merges behind one private merge implementation;
  added input-immutability checks and browser-bundle coverage for properties.
- Removed unused shared test helpers/imports; retained the public fuzzy-match
  helper signature while marking its compatibility parameter unused.
- Next Tab Group now imports `TargetHighlighter` directly from commons instead
  of maintaining a second implementation. Removed its dead window-label
  computation and adjusted tests to verify the actual badges and MAIN indicators.
- Property Porter removed the unused `PropertyNameSuggest`, tests its actual
  shared picker instead, shares text/URL editor plumbing and initial-value
  normalization, and has one Alt+Enter registration path (the modal Scope).
  Delayed focus is canceled on modal teardown, with a regression test.
- The earlier readiness-check design below is superseded: valid properties have
  no marker; empty/invalid/skipped feedback follows the plugin README.

**Validation**

- Commons: `npm run check` passes (254 tests), including new-property callback ordering.
- Property Porter: full suite passes (288 tests), lint/typecheck/production build.
- Next Tab Group: `npm run build` passes (387 tests); an earlier concurrent
  cold run timed out in the existing ESLint mutation test, but full reruns pass.
- Both primary plugin runtime links resolve to their original repositories;
  their `main.js` artifacts were rebuilt there.
- The other seven changed consumers also have rebuilt artifacts at their
  verified vault-linked checkouts (Multi Tab in Test; the others in Main).
  Updated the stale Property Porter/Page Color Prop link inventory.

**Other consumer fixes**

- File Palette delegates footer key-hint rendering to `renderKeyHints`.
- Perplexity Saver delegates its literature-note picker search/rendering to
  `ItemSuggestModal`, preserving citekey display, engagement ordering, and
  disabled alias search.
- Steady Links delegates highlight span rendering to `renderHighlightedText`,
  preserving its first-match behavior.
- Multi Tab shares five frontmatter-processing loops through one private helper.
- Page Color Prop removes the dead `LinkColorWidget` and uses owner-window
  timers/theme DOM access.
- Incremental Search resolves CSS and PDF traversal against the owner document;
  its tests no longer leak a mocked `defaultView`.
- Visible Cursor shares gradient scaffolding and owner-window cleanup timers.
  Its pre-existing staged README change was not part of this audit.
- Plugin Template was inspected without changing intentional sample code.
- Remaining color-parser/contrast overlap has different fallback semantics;
  it was not collapsed blindly. A complete color-engine migration needs a
  separate behavior contract, not cosmetic deduplication.

**Consumer test totals reported by the audits**: File Palette 138; Perplexity
Saver 611; Steady Links 1,228; Multi Tab 24; Page Color Prop 101; Incremental
Search 359; Visible Cursor 148. Their production checks passed individually.
Plugin Template's two tests also pass without source changes.

**Final integration**: `npm run check` and
`node scripts/consumers.mjs check all` pass for commons and all ten consumers.
No release tag is being cut. Main/pop-out visual smoke tests still need a
reload in real Obsidian; jsdom cannot reproduce focused native windows.

## 2026-10-26 (evening) - Type chooser for new properties; Property Porter value check

**Done**

- Commons: `ConfirmNewEntryModal` takes optional `typeChoices` (`kind: 'property'` only).
  A "Type: X" chip (click, or press T) opens an Obsidian `Menu`; `create` results carry
  `typeId`. `ValuePicker` forwards `typeChoices` and reports the choice through
  `onNewEntryType(value, typeId)` just before `onChange`. Added `MockMenu` to the mock.
  Tests in `tests/new-entry-modal.test.ts`. `npm run check` green.
- Property Porter (uncommitted, original checkout): the Add property control passes its
  type menu and applies the chosen widget when the card is created; Alt+Enter on a
  focused conflict option opens its (first) note; each card shows a check
  (`.pp-property-ready`) while it holds a valid value; the footer names added properties
  that are still empty; newly added properties smoothly scroll into view and automatically
  focus their value editor (Number, Text, Checkbox toggle, or Picker); editable type
  controls render strictly as icon buttons with no text label, matching standard property icons.
  Tests added; `npm run build` and vitest green.

**Surprises**

- Typing into a new property already updated the count; only an empty added property
  is not counted (it is not written), so the footer now says so.
- The agent's file tools cannot write the plugin repo; edits went through PowerShell.

**Next**: user reloads Obsidian and tries Add property -> Create, Alt+Enter on a conflict.


## 2026-10-26 (Phase 1) - Property Porter typed candidates coerce module

**Done**

- Commons: Added `src/properties/coerce.ts` exporting `ValueType`, `CoerceResult`,
  `jsTypeOf`, `candidateKey`, and `coerceToType`. Exported via `commons/properties`.
- Handles strict coercion rules: Number accepts numbers and numeric strings, Checkbox
  accepts booleans and "true"/"false", Date validates YYYY-MM-DD, Datetime validates
  YYYY-MM-DDTHH:mm, Text stringifies scalars, List wraps or normalizes arrays.
- Added comprehensive unit tests in `tests/properties-coerce.test.ts` (16 tests).
- All 245 tests in commons passing cleanly (`npm run check` green).


## 2026-10-26 (later) - Clickable conflict note links in Property Porter

**Done**

- Commons: `RowNavigator` now leaves Enter events on focused `HTMLAnchorElement` links inside open rows to the link itself rather than closing the row. Full check passing (229 tests).
- Property Porter: Note names displayed in conflict cards ("Notes with this conflict: ...") and candidate choice sources are now clickable internal links (`.pp-note-link.internal-link`).
- Clicking a note link opens the note via `openFileInLeaf` (reusing existing tab if already open, or opening a new tab; respecting modifier clicks via `Keymap.isModEvent`), supports hover previews via `workspace.trigger('hover-link')`, and stops event propagation on candidate choice options so clicking a note link does not toggle the option's radio button.
- Conflict notes are automatically derived from `valueSources` if `conflictNotes` is not explicitly passed (e.g. during clipboard editing).
- Added unit tests covering link rendering, click opening, stopPropagation on radio rows, and valueSources derivation (89 modal tests, 267 total). Built runtime artifact `C:\Users\scott\repos\obsidian-property-porter\main.js`.

**Next**: Reload Obsidian and verify clicking conflict note links in copy, paste, and clipboard-edit conflict modals.

## 2026-10-26 - Ctrl+N/P, tab highlighter, property-type setter

**Done** (all additive)

- `RowNavigator.stepFrom(target, delta)`: ArrowDown/Up from a row, callable from a
  modal `Scope` handler (Property Porter binds Ctrl+N / Ctrl+P to it).
- `src/workspace/highlight.ts`: `TargetHighlighter` (diffing class marker, same
  contract as Next Tab Group's private copy) and `getTabHeadersForFiles(app, paths)`.
  Ships no CSS; the plugin styles its own class. Next Tab Group was not changed and
  can adopt it later.
- `setDeclaredPropertyWidget(app, name, widget)` in `internals.ts`, exported from
  `commons/properties`; wraps the undocumented `metadataTypeManager.setType`.
- Property Porter: type menu for new properties, note names and tab outline on
  conflict cards.

**Unverified**: `metadataTypeManager.setType` is assumed from Obsidian's internals;
if absent the call returns false and the property stays Automatic.

## 2026-10-25 (later) - Flat property modal and `renderKeyHints`

**Done**

- Commons (additive): `renderKeyHints(container, groups, prefix)` in `src/modal`,
  plus a test and a starter stylesheet `docs/key-hints.css`. Each group is its own
  line, so File Palette's separate open/create line can be kept when it adopts it;
  pairs wrap whole. Commons still ships no CSS.
- Property Porter: flat rows, one "Conflicts" explanation, warning icon per
  conflicted row, type icons (Lucide) instead of type text, skip checkbox first, no
  "Skipped" badge, footer hint via `renderKeyHints`, hidden on mobile. The
  `commons-property-picker` look (shared with File Palette settings) is overridden
  only inside `.pp-select-properties-modal`.
- File Palette and Next Tab Group checks pass; neither looks different.

**Next**: File Palette may adopt `renderKeyHints` (two groups) when desired.

## 2026-10-25 - Skip checkboxes in Property Porter's property modal

**Done** (Property Porter only; commons unchanged)

- Conflict rows too: skipping a duplicate-key conflict only leaves it out of the
  copy; the source note is never edited (no more "remove" resolution). Rows show
  a bare checkbox (no "Skip" text) and a faint type label under the name using
  Obsidian's names (Text, List, Number, Checkbox, Date, Date & time, Tags).
- All rows in `SelectPropertiesModal` swap the X button for a native
  skip checkbox (pending state; skipped rows keep values and are dropped on
  Continue). Space on the focused row toggles; Alt+X and Ctrl/Cmd+Backspace
  removed. "Clear all" is now "Skip all" plus "Add all". Footer status, hint
  and "Continue (N)" follow the spec; N = 0 submits `{}` (clears the clipboard).
- Nothing moved into commons: only Property Porter uses `RowNavigator`, and the
  skip logic is specific to its modal. If a second plugin needs it, extract then.

**Next**: optionally extract shared status/hint/Continue logic into commons.
Tab-group copy/paste now includes tabs not yet loaded after startup (file taken
from view state via `getLeafFileKey`). Overwrite/Skip pastes list each note's
changed properties (old to new value) and ask first, via two new Property Porter
settings ("Confirm before overwriting/skipping", default on, hidden unless the
matching paste mode is selected); off shows a 7 s notice instead.
Duplicate-key conflicts now show a "Duplicate property: … Pick one or skip it."
warning and never block Continue; an unresolved "Other value…" is left out of
the copy. Deleted the dead tags modal (`MultiSelectSuggestModal`,
`selectTagsToPaste`, `getKnownTagsForPicking`, `getClipboardTags`,
`NOTICE_CLEARED_COPIED_TAGS`) with its tests and CSS.

## 2026-10-24 - Fix date and date-time property handling

**Done**

- `collectVaultMetadata` now records the types the user assigned in Obsidian
  (`metadataTypeManager.getAllProperties()`, read only in `src/internals.ts`) in
  `catalog.declaredTypes`; `getPropertyType`/`isListProperty` prefer them over
  value inference, so `created_date` set to Date & time is a date-time even when
  empty or non-ISO. Mixed date and date-time values now infer `datetime`.
- `formatDateTimeInput` turns date-only values into `T00:00` for date-time inputs.
- `ValuePicker` native date inputs ignore partial years (<1000) on `change`
  until blur or a full year, so typing a year no longer commits `0002-...` and
  re-renders the control; the `input` listener no longer runs for native dates.
- Property Porter badges show "Date" / "Date & time" instead of "Scalar".
- `ValuePicker` sets `max` on date inputs (year field stops at 4 digits) and has
  `suggestOnEmpty` (false: no full suggestion list on focus/Enter; tags/lists use it).
- `commons/modal` exports `isSuggestionListOpen`; `RowNavigator` uses it by default
  so Esc only yields to a suggestion list that has items.
- Property Porter: add-property row above the list (never clipped), `initialFocus`
  option, compact non-conflict cards (one line, "✕" exclude), clipboard-editor
  values keep a source label, and only one selection modal is open at a time
  (a new one cancels the old one).

**Next**: user reloads Obsidian. Not committed or tagged.

## 2026-10-24 - Obsidian-properties-style rows in Property Porter modals

**Done**

- New commons `RowNavigator` (`commons/modal`, additive, opt-in): rows are Tab
  stops; Tab/Shift+Tab loop through rows then buttons; Enter opens a row;
  Esc leaves an open row (`leaveOpenRow`, wired through the modal's own
  `Scope` because Obsidian's stock modal scope closes on Esc first); Enter in
  an empty open control returns to the row; Enter with nothing focused
  accepts. Defers to an open suggestion list.
- Property Porter `SelectPropertiesModal` (clipboard editor and conflict
  resolver) uses it: opens with tags (or the first conflict) highlighted,
  `+ Add property` is a row after the properties, ring/open styling. Removed
  Alt+N (redundant now) and the `focusFirstProperty` option. Badge now reads
  "Tag copy" / "Property copy" with an explanatory tooltip.
- Other consumers (next-tab-group, file-palette, perplexity-saver) are
  unchanged: nothing they use was altered. `ConfirmNewEntryModal` already has
  list/button keys (arrows, 1-5, Enter, Esc, Ctrl+Enter), so it was left as is.

**Checks**: commons `npm run check` PASS (213 tests); Property Porter 245 tests
and build PASS; next-tab-group, file-palette, perplexity-saver builds PASS.

**Next step**: reload Property Porter; try the editor with the keyboard only.
If it feels right, adopt `RowNavigator` elsewhere on request.

## 2026-10-24 - Improve keyboard and mouse access in Property Porter modals

**Done** (Property Porter local consumer checkout)

- Added **Alt+N** in the shared property-selection modal to open and focus the
  Add new property search. This applies to both the clipboard editor and
  property-conflict modal.
- Reworked the modal footer into a wrapping grid so the mouse accept button
  remains visible alongside keyboard guidance.
- Updated README keyboard guidance and added regressions for keyboard property
  creation and mouse submission in both modal uses.

**Checks**: Property Porter full suite PASS (238 tests); configured consumer
build, lint, and typecheck PASS; `git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\repos\obsidian-property-porter\main.js`.

**Next step**: Reload Property Porter and verify **Alt+N** and the visible
accept button in the clipboard editor and a property-conflict modal.

## 2026-10-24 - Preserve added properties in Property Porter tag-copy mode

**Done** (Property Porter local consumer checkout)

- A clipboard from a tags-only copy now keeps editor-added properties when
  pasted. The `tags` key always unions with destination tags, while every
  other clipboard key follows the configured paste mode.
- Non-tag scalar collisions in **Merge** mode still use the normal conflict
  flow, including tab-group resolution. Overwrite and Skip existing continue
  to apply their respective behavior to the non-tag keys.
- Clarified the **Paste mode** setting description and README to explain the
  per-key behavior. Added active-note and tab-group regressions covering tag
  union, added-property mode handling, and Merge conflict resolution.

**Checks**: Property Porter full suite PASS (234 tests); configured consumer
build, lint, and typecheck PASS; `git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\repos\obsidian-property-porter\main.js`.

**Next step**: Reload Property Porter and verify mixed tag-copy pastes retain
tag union while added properties follow the selected paste mode.

## 2026-10-24 - Make Property Porter clipboard type indicator compact

**Done** (Property Porter local consumer checkout)

- Moved the clipboard type from a full-width body row into a small muted badge
  beside the modal title, with concise **Tags only**/**Properties** text.
- Added styling and a regression asserting the indicator stays in the title
  row and does not take up a separate body line.

**Checks**: Property Porter tests and configured consumer build PASS;
`git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\repos\obsidian-property-porter\main.js`.

**Next step**: Reload Property Porter and confirm the type badge is legible but
visually secondary in the clipboard editor.

## 2026-10-24 - Route Property Porter tag paste through the property commands

**Done** (Property Porter local consumer checkout)

- Removed the separate tag-paste commands. The active-note and active-tab-group
  property paste commands now detect whether the clipboard came from a
  tags-only copy and, in that case, paste only tags using unconditional
  list-union behavior regardless of **Paste mode**.
- The clipboard records whether the last copy was properties or tags only.
  Clear resets this marker; editing values preserves it and displays the type
  in the clipboard status and editor. The existing **Copy tags**/**Paste tags**
  file-menu actions remain available for Markdown files.
- Updated README command, terminology, and paste-mode documentation; added
  regressions for clipboard type, editor preservation, mode-independent tag
  unions, duplicate collapse, and selected Markdown menu behavior.

**Checks**: Property Porter full suite PASS (231 tests); configured consumer
build, lint, and typecheck PASS; `git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\repos\obsidian-property-porter\main.js`.

**Next step**: Reload Property Porter in Obsidian and use the new tag commands
or file-menu actions.

## 2026-10-24 - Explain blocked parent navigation at vault root

**Done** (File Palette local consumer)

- When external browsing is disabled at the vault root, searching for `..`
  now presents the parent action so selecting it can explain that
  **Browse outside vault** is blocking the navigation. Empty-search Backspace
  at the same boundary shows the same notice.
- Neither action navigates outside the vault; both notices use the existing
  setting-specific text and 8-second duration.
- Added a regression for both attempts.

**Checks**: File Palette tests PASS (138); configured build check and
`git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`
(SHA-256 `2D364534CB1E2467A1F7E6B23175E185D832C0460B6FFC0D173FA247E9DAFDA6`).

**Next step**: Reload File Palette and try `..` and empty-search Backspace at
the vault root with outside browsing disabled.

## 2026-10-24 - Name the setting behind each outside-vault notice

**Done** (File Palette local consumer)

- Updated both 8-second notices to state that the named setting is the reason
  the action is blocked: **Browse outside vault** for external navigation and
  actions, and **Allow creating files outside vault** for external creation.
- Updated regression assertions for the setting-specific explanations.

**Checks**: File Palette tests and configured build check PASS; `git diff
--check` PASS. Rebuilt artifact:
`C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`.

**Next step**: Reload File Palette in Obsidian and verify both messages.

## 2026-10-24 - Make outside-vault notices readable

**Done** (File Palette local consumer)

- Shortened the other outside-vault notice to “Outside-vault browsing is
  disabled. Enable it in File Palette settings.” and set its duration to 8
  seconds, matching the external-creation denial notice.
- Extended the test mock to record Notice durations and assert the outside
  action notices remain visible long enough to read.

**Checks**: File Palette tests PASS (137); configured build check and
`git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`
(SHA-256 `37523E9586CAC2F352FD45991B07F26E905A00327EF5D4EB03BC5B2FB044865B`).

**Next step**: Reload File Palette in Obsidian and verify the concise notice
for disabled outside-vault actions.

## 2026-10-24 - Make external-creation notice easier to read

**Done** (File Palette local consumer)

- Shortened the notice shown when external file creation is disabled to
  “File creation outside the vault is disabled. Enable Allow creating files
  outside vault in File Palette settings.”
- Set its explicit duration to 8 seconds. Added regression assertions for both
  the text and duration. No commons API or behavior changed.

**Checks**: File Palette tests and configured build check PASS; `git diff
--check` PASS. Rebuilt artifact: `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`.
(SHA-256 `15BFDFE537F0824C1CAA390D95CFBC2D4191FA84EC21B4EB0B4C3DA901A7DAFD`).

**Next step**: Reload File Palette in Obsidian and verify the notice remains
readable when external creation is disabled.

## 2026-10-24 - Enforce File Palette external-access settings

**Done** (File Palette local consumer; no commons API changes)

- **Browse outside vault** now keeps palette initialization, path queries,
  `~`/`~/`, parent traversal, and direct navigation inside the vault. The
  location model returns no external listings, links, or create capability
  when browsing is disabled.
- External file opens, link copying, and `?`/`*` system actions are also
  blocked at their action handlers, including stale/direct external entries.
  Attempts to use the home shortcut or external actions explain which setting
  to enable.
- **Allow creating files outside vault** remains an additional, independent
  gate for external creation. Shift+Enter's notice now identifies that setting.
- Updated File Palette README and added regression coverage for disabled
  navigation, stale external entries, blocked external actions, and location
  capabilities.

**Checks**: File Palette tests PASS (137); `node scripts/consumers.mjs check
obsidian-file-palette` PASS; `git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`
(SHA-256 `70156EF53F7EE647CD7A8315B299612939ABBD873F05D8BA3B402A211B52391F`).

**Next step**: Reload File Palette in Obsidian and verify external navigation
is blocked with browsing disabled and works after enabling it; verify external
creation separately with its setting enabled.

## 2026-10-24 - Explain how to enable File Palette's disabled shortcut

**Done** (File Palette local consumer)

- When Shift+Enter is pressed for a new file outside the vault while the action
  is disabled, the notice now tells the user to enable **Browse outside vault**
  and **Allow creating files outside vault** under **Settings → Community
  plugins → File Palette → Outside the vault**.
- Added a regression asserting the full actionable notice. No commons API or
  behavior changed.

**Checks**: File Palette tests PASS (134); `node scripts/consumers.mjs check
obsidian-file-palette` PASS; `git diff --check` PASS. Rebuilt artifact:
`C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`
(SHA-256 `3230B35A6238DCBEC90DCF277FD370B0F6382C9D888BD3774FBB8EE994CFC403`).

**Next step**: Reload File Palette in Obsidian and verify the notice appears
when Shift+Enter is used to create a file outside the vault with creation
disabled.

## 2026-10-24 - Harden new-entry modal keyboard behavior

**Done** (commons `0.6.1`; local consumers)

- Enter on a focused Back or Create button now returns control for native button
  activation instead of resolving the modal directly. The Use button remains
  handled by the Enter scope shortcut.
- Made Use the primary action when candidates exist and Create primary
  otherwise; double-clicking a candidate selects it. The candidate listbox is
  focusable, digit shortcuts are limited to available candidates, and modifier
  combinations no longer trigger Escape/arrow navigation.
- Added regressions for Tab-to-Back/Create activation, the 150 ms opening guard,
  double-click selection, button priority, listbox focus, digit bounds, and
  modified navigation. Bumped commons and its lockfile to `0.6.1`.

**Checks**: commons `npm run check` PASS (198 tests); Property Porter,
File Palette, and Page Color Prop consumer builds PASS; `git diff --check`
PASS. Rebuilt consumer bundles:

- `C:\Users\scott\repos\obsidian-property-porter\main.js`
- `C:\Users\scott\repos\obsidian-file-palette\main.js`
- `C:\Users\scott\repos\page-color-prop\main.js`

**Next step**: Reload the affected plugins and manually verify candidate
double-click, button Tab/Enter behavior, and navigation with modified keys.

## 2026-10-24 - Improve Property Porter keyboard accessibility

**Done** (Property Porter local consumer checkout)

- Moved Mod+Enter submission into the modal scope, left Escape to the native
  suggester/modal handling, and prevented plain Enter from submitting while a
  suggestion dropdown is open.
- Added Alt+ArrowUp/Down card navigation, Alt+X exclusion with a notice and
  focus recovery, Mod+Backspace clearing when allowed, conflict number/O
  shortcuts, accessible card labels, and focus-sensitive live keyboard hints.
- Grouped source-repair actions with arrow-key focus navigation and clarified
  that Escape copies without repairing. Documented the editor shortcuts in the
  Property Porter README.

**Checks**: commons `npm run check` PASS (194 tests); Property Porter full test
suite PASS (221 tests); `node scripts/consumers.mjs check
obsidian-property-porter` PASS; `git diff --check` PASS in both repositories.
The rebuilt bundle
`C:\Users\scott\repos\obsidian-property-porter\main.js` matches the Main vault
plugin artifact
`C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter\main.js`
(SHA-256 `5608E93621CD3AB4D9055D4FD403A21594086F1579D60EF7B4BDAF2892445BA6`).

**Next step**: Reload Property Porter in Obsidian and verify modal shortcuts,
suggestion dismissal, conflict selection, focus recovery, and source-repair
keyboard navigation.

## 2026-10-24 - Extract Property Porter value and datetime helpers

**Done** (commons `0.6.0`; Property Porter local consumer checkout)

- Moved `collectValueSources`, `mergeValueSources`,
  `mergeValueSourcesByMaximumCount`, and `FrontmatterValueSources` into
  `commons/properties`; moved their provenance tests with them.
- Added shared datetime offset and native picker helpers. Property Porter now
  imports both APIs from `commons/properties`, and its scalar, conflict-other,
  and list `ValuePicker` options are built in one helper.
- Preserved candidate-specific datetime offsets while editing custom values,
  including after switching to a conflict candidate with a different offset.

**Checks**: commons `npm run check` PASS (194 tests); Property Porter full test
suite PASS (212 tests); `node scripts/consumers.mjs check
obsidian-property-porter` PASS; `git diff --check` PASS in both repositories.
The rebuilt bundle
`C:\Users\scott\repos\obsidian-property-porter\main.js` matches the Main vault
plugin artifact
`C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter\main.js`
(SHA-256 `C791F0A899CBA588A536120FCE54837B6F5503619FA1D57E4070F6435A460D7C`).

**Next step**: Reload Property Porter in Obsidian and verify custom datetime
editing keeps the selected candidate's timezone offset.

## 2026-10-24 - Speed up repeated file-picker searches

**Done** (commons; Property Porter local consumer checkout)

- Added reusable `SearchIndex` snapshots so suggest modals tokenize titles,
  paths, and aliases once per item-list snapshot instead of rebuilding searchable
  fields on each keystroke.
- `ItemSuggestModal` refreshes that snapshot when the ordered item list changes.
  `FileSuggestModal` supports opt-in literal substring matching; Property
  Porter uses it with a 20-result cap, avoiding fuzzy scoring on every
  keystroke while preserving name, path, and alias searches. Stable item arrays
  are not rescanned to detect changes per key.
- Added a regression proving file aliases are read once across successive
  queries and that fast mode rejects fuzzy-only matches. Property Porter’s
  README no longer contains developer/install/release instructions or badges,
  and documents its fast name/path/alias picker.

**Checks**: commons `npm run check` PASS (189 tests); Property Porter full suite
PASS (212 tests); `node scripts/consumers.mjs check obsidian-property-porter`
PASS; `git diff --check` PASS in both repositories. The rebuilt bundle
`C:\Users\scott\repos\obsidian-property-porter\main.js` matches the Main vault
plugin artifact
`C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter\main.js`
(SHA-256 `AC338A1BBD743DDBAA6D4E2481609A35CEF69A074A7545CB6D03C93591D082E0`).

**Next step**: Reload Property Porter and try typing into **Copy properties
from another note**; confirm the picker stays responsive in a large vault.

## 2026-10-24 - Clarify resolver conflict choices

**Done** (Property Porter local consumer checkout)

- Removed source-note names from the orange conflict warning; each candidate
  continues to show its own source notes on its radio row.
- Made the required conflict section visually prominent and labeled its action
  as required. The separate optional section now explains that non-conflicting
  properties are only shown for reference and need no action.
- Updated Property Porter regression tests and README guidance.

**Checks**: commons `npm run check` PASS (188 tests); Property Porter full
suite PASS (202 tests); `node scripts/consumers.mjs check obsidian-property-porter`
PASS; `git diff --check` PASS. The rebuilt artifact
`C:\Users\scott\repos\obsidian-property-porter\main.js` matches the Main vault
plugin artifact at
`C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter\main.js`
(SHA-256 `90BE01FCCA2BC626A20947ECF9149E536679BEEC4C391FFD64F96210B3C92696`).

**Next step**: Reload Property Porter and confirm the conflict section reads as
the required action, source names appear beside only their corresponding
candidate values, and other properties are clearly optional.

---

## 2026-10-24 - Simplify list editing and conflict modal actions

**Done** (commons `0.5.0`; Property Porter local consumer checkout)

- Extended `ValuePicker` with reusable `selectedValueStyle` and
  `focusInputAfterRemove` options. Plain style renders list values without tag
  bubbles; removing an item can close suggestions without focusing the entry
  input. Existing consumers keep tag-bubble and focus defaults.
- Removed the redundant list-candidate buttons and Select all/Clear controls
  from Property Porter's conflict/clipboard editor. The selected-value picker
  is now the only list display. Tags retain bubbles; other list values use
  plain text with remove controls.
- Made the editor body scroll independently of a persistent action bar.
  Escape cancels, Ctrl/⌘+Enter accepts, and both acceptance paths reject
  unresolved conflicts. Renamed the ambiguous property action to **Exclude**.
- Centralized the conflict validation and selected-value reads so button state
  and submission apply the same rule. Updated Property Porter docs and tests.
- Bumped commons to `0.5.0` and refreshed Property Porter's local lockfile. The
  previous uncommitted date-picker and provenance changes remain in the
  worktree.

**Checks**: commons `npm run check` PASS (188 tests); Property Porter
`node scripts/consumers.mjs check obsidian-property-porter` PASS and full suite
PASS (194 tests); `git diff --check` PASS in both repositories. The rebuilt
artifact `C:\Users\scott\repos\obsidian-property-porter\main.js` matches the
Main vault plugin at
`C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter\main.js`
(SHA-256 `40DE3B9152A81A7B55050AB4DA9FE974C7DA6C913D94B811C2D79525181A0A84`).

**Next step**: Reload Property Porter in Obsidian and manually check tag/list
rendering, deleting without opening/focusing suggestions, sticky actions,
Escape cancel, and acceptance after resolving conflicts.

---

## 2026-10-24 - Keep custom conflict dates visible while editing

**Done** (commons `0.4.0`; Property Porter local consumer checkout)

- Added `ValuePickerOptions.formatInputValue` so native date/time controls can
  display a formatted version of their stored selection without changing the
  stored value.
- Property Porter's custom date conflict editor now keeps the selected date in
  the native input. Datetime values omit their timezone suffix for display and
  preserve the selected candidate's offset when edited. A hint clarifies that
  editing replaces the one property value; it does not add a second date.
- Added commons and Property Porter regressions proving the input stays
  populated, edits replace the scalar selection, and the modal submits exactly
  one selected value. Updated the picker API docs and Property Porter README.
- Bumped commons to `0.4.0` and refreshed Property Porter's local dependency
  lockfile. The earlier uncommitted source-in-destination provenance fix is
  preserved in Property Porter.

**Checks**: commons `npm run check` PASS (lint, typecheck, 186 tests);
Property Porter consumer build PASS and full test suite PASS (191 tests);
`git diff --check` PASS in both repositories. Rebuilt
`C:\Users\scott\repos\obsidian-property-porter\main.js`; it matches the Main
vault plugin artifact at
`C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter\main.js`
(SHA-256 `E78DD464625F2D05553565B844622B10640D13852041B7EBB892249B7EE3F89E`).

**Next step**: Reload Property Porter in Obsidian and confirm date and datetime
conflict editing in the real modal.

---

## 2026-10-24 - Unify clipboard editing and date conflict resolution

**Done** (commons `main` `0.3.0`; Property Porter local consumer checkout)

- Added native `date`/`datetime-local` input support and a stored-value parser
  callback to `ValuePicker`; candidate values can also inform `getPropertyType`
  when the catalog does not contain them. Bumped the package and lockfile to
  `0.3.0`.
- Reworked Property Porter's clipboard editor into one **Edit property
  clipboard** command. Copy and paste conflicts now show all selected clipboard
  properties alongside a dedicated conflict section; date candidates are sorted
  newest-first, Enter accepts the default, and custom datetime edits preserve
  the chosen timestamp offset.
- Switched property-name search/creation to commons `ValuePicker`, made source
  repair the focused primary action with singular wording for one note, improved
  paste-count notices, and recovered the active tab group from the active file
  when `workspace.activeLeaf` is missing or stale.
- Updated Property Porter documentation and added regression coverage for the
  unified editor, date handling, duplicate selections, notices, and active-group
  fallback.

**Checks**: commons `npm run check` PASS (185 tests); Property Porter
`node scripts/consumers.mjs check obsidian-property-porter` PASS, `npm run
test:run` PASS (189 tests), and `git diff --check` PASS in both repositories.
The rebuilt artifact is `C:\Users\scott\repos\obsidian-property-porter\main.js`;
the Main vault plugin link resolves to that exact checkout (SHA-256
`AC9BA62D1D09E3015545A6792CDC2986BFC2FEBD1BB808ECAD953271A41D0CEF`).

**Next step**: Reload Property Porter in Obsidian and manually verify the
combined conflict editor, native datetime picker, and tab-group paste.

---

## 2026-10-24 - Suppress false new-value badges for Property Porter

**Done** (commons `main`, commit `ed98eff`; Property Porter `commons-adoption`, uncommitted alongside earlier work)

- Added `knownValues` and `suppressNewBadge` to `ValuePicker`. Existing candidates
  from clipboard/paste state are no longer mislabeled as new. Suppression hides
  the badge and status only; confirmation remains the default for typed values.
- Added `getPropertyType(catalog, name)` to infer date/datetime from consistently
  observed ISO values. Property Porter suppresses badges for those types and
  accepts typed dates without the create-confirmation modal.
- Passed candidate values through every `SelectPropertiesModal` picker and added
  commons/catalog and Property Porter integration tests.
- Bumped commons to `0.2.0` and refreshed Property Porter's local-file dependency
  lock entry; its manifest remains on `file:../obsidian-commons` per local mode.

**Checks**: commons `npm run check` PASS (184 tests); Property Porter
`npm run build` PASS, `npm run test:run` PASS (182 tests), and
`git diff --check` PASS in both repositories. The consumer build refreshed
`C:\Users\scott\repos\obsidian-property-porter\main.js`.

**Next step**: Commit the Property Porter adoption after separating it from the
earlier uncommitted picker work. Reload Property Porter in Obsidian to load the
rebuilt bundle.

---

## 2026-10-24 - Clarify consumer inventory and operations utility

**Done** (commons documentation)

- Made `scripts/consumers.json` the explicit first stop and source of truth for
  consumer discovery in `AGENTS.md`, `docs/PLAN.md`, and `docs/MIGRATING.md`.
- Reviewed `scripts/consumers.mjs`: it provides `status` (live state),
  `use-local` / `use-tag` (dependency switching plus `npm install`), and `check`
  (run configured consumer checks). It is useful and should not be deleted.
- Clarified that the script is not the inventory or the starting point for
  consumer discovery, but should be inspected when a task relies on or changes
  one of its command behaviors. `status` checks live state, not the consumer list.
- Documented the distinction in `AGENTS.md`, `docs/PLAN.md`, `docs/MIGRATING.md`,
  and `docs/ARCHITECTURE.md`; recorded it in `docs/CHECKLIST.md`.

**Next step**: Continue with the requested Property Porter audit/refactor; use
`scripts/consumers.json` to identify its configured repository and check.

---

## 2026-10-23 - Session 28: Save WIP progress across commons and consumer plugins

**Done** (commons `main` and consumers committed and pushed as WIP)

- Extended `MockModal` with `modalEl` and `containerEl` and `MockSetting` with `addButton`, `addText`, and `addDropdown` in `commons/testing/obsidian-mock.ts` so all consumer test suites pass against the updated mock.
- Verified test suite and build across commons and all 10 consumers: `npm run check` PASS (179 tests in commons), `node scripts/consumers.mjs check all` PASS (all 10 consumer plugins pass build and tests).
- Committed and pushed WIP progress across `obsidian-commons` and associated dirty consumer plugins (`obsidian-property-porter`, `obsidian-file-palette`, `obsidian-visible-cursor`, `obsidian-perplexity-saver`, `obsidian-steady-links`, `obsidian-incremental-search`, `next-tab-group`, `obsidian-multi-tab`).

**Checks**:
- commons: `npm run check` PASS (lint, typecheck, 179 tests).
- all 10 consumers: `node scripts/consumers.mjs check all` PASS.

**Next step**: Continue the remaining property/tag picker audit with `obsidian-multi-tab`.

---

## 2026-10-23 - Session 27: Extend Property Porter for all properties and align with Obsidian property types

**Done** (commons `main`; `obsidian-property-porter` `commons-adoption`)

- Replaced "categorical" terminology in `commons/properties` with stock Obsidian property models: List & Tags (multi-value) versus scalar properties (Text, Number, Checkbox, Date, Date & time). Added `isListProperty(catalog, propertyName)` to `commons/properties` and removed `isCategoricalProperty`.
- Documented `isListProperty` and property type distinctions in `docs/ARCHITECTURE.md`, `docs/CHECKLIST.md`, and `docs/PLUGIN-FINDINGS.md`.
- Implemented `SelectPropertiesModal` and the `select-properties-to-paste` command in Property Porter (`obsidian-property-porter`), extending the previous tag-only picker to all frontmatter properties:
  - When notes with more than one possible value are merged (list properties or multiple values), the interface provides "Select all", "Clear", and candidate toggle pills to easily select one, several, or all values, backed by `commons/properties` `ValuePicker`.
  - When notes with a scalar property are merged and have conflicting values, the user is presented with the options (candidate pills and conflict notice) and must select exactly one.
  - Users can search and add any property from the vault catalog or remove unwanted properties before committing.
  - Updated `unionFrontmatter` with an optional `{ gatherConflicts: boolean }` so headless tab group union retains its first-scalar behavior by default while merge workflows gather conflicting candidate options for interactive resolution.
- Added 10 new unit and end-to-end tests covering `SelectPropertiesModal` and `selectPropertiesToPaste` (total 132 tests in property-porter, all passing).

**Checks**:
- commons: `npm run check` PASS (lint, typecheck, 179 tests).
- obsidian-property-porter: `npm run build` PASS (lint, tsc, esbuild production bundle), `npx vitest run` PASS (132 tests).
- obsidian-file-palette: `npm run build` PASS.
- page-color-prop: `npm run build` PASS.

**Next step**: Continue the remaining property/tag picker audit with `obsidian-multi-tab`.

---

## 2026-10-23 - Session 26: Confirm new property entries and adopt Page Color Prop

**Done** (commons `main` UNCOMMITTED; `page-color-prop` `commons-adoption` UNCOMMITTED; `obsidian-file-palette` `commons-adoption` UNCOMMITTED; no commits or pushes)

- Added `ConfirmNewEntryModal` and ranked candidate suggestions to `commons/properties`. The shared picker now sends typed non-matches through an explicit Create row and a keyboard-first modal; the user can use a close existing candidate, create the exact input, or go back without changing the setting. New entries have a distinct chip and explanatory status. The old `allowCustom` option remains as a deprecated source-compatibility alias; it is not shown to users.
- Adopted the shared pickers in Page Color Prop's property and value fields. Suggestions come from refreshed vault metadata (including the tag catalog for the `tags` property); each configurable mapping rule keeps its independent controls and existing persisted schema.
- Built Page Color Prop from `C:\Users\scott\repos\page-color-prop`, the existing Main vault junction target, and bumped the linked manifest to `1.2.6`. Rebuilt File Palette from `C:\Users\scott\repos\obsidian-file-palette`. No vault junctions were changed.

**Checks**: commons `npm run check` PASS (lint, typecheck, 179 tests); `node scripts/consumers.mjs check page-color-prop` PASS; `node scripts/consumers.mjs check obsidian-file-palette` PASS; Page Color Prop `npm test` PASS (93 tests) and `npm run build` PASS; File Palette `npm run test:run` PASS (134 tests) and `npm run build` PASS; `git diff --check` PASS in all three repos. Main vault junctions still point to the existing checkouts. Repo and vault `main.js` SHA-256 match: Page Color Prop `6643A008F537058ACCD72D234CD908B56E1ABB697832DCCBC0131F209A0A0A6E`; File Palette `487D8EA7D66A553F39A842D77BF8D82283E904D7DD5A47D3206E6E1BDB685BAC`.

**Manual Obsidian check still needed**: I did not interact with the running Obsidian UI. After reloading Page Color Prop `1.2.6` in Main, verify existing property/value completions (including typing `politi` for the `politics` tag), the new-entry `New` treatment and explanation, and independent pickers in multiple/blank rules. Exercise Enter to open the modal, immediate double-Enter protection, number/arrow/click candidate selection, Escape returning focus with exact input intact, Ctrl+Enter on Windows and ⌘+Enter on macOS to create, repeated-key and IME handling, and screen-reader announcements of the title, candidates, and active item.

**Next step**: Perform that live smoke test, then continue the remaining property/tag picker audit with `obsidian-property-porter` and `obsidian-multi-tab`. Keep using their existing repository checkouts and vault links.

**User must do**: Reload or disable/enable Page Color Prop in Main so Obsidian loads manifest version `1.2.6` and its rebuilt `main.js`.

---
## 2026-10-23 - Session 25: Refresh property suggestions and confirm new entries

**Done** (commons `main` UNCOMMITTED; `page-color-prop` `commons-adoption` UNCOMMITTED; `obsidian-file-palette` `commons-adoption` UNCOMMITTED)

- Added a default confirmation modal to `commons/properties` `ValuePicker` for every typed entry that is not among the suggestions. Choosing an existing completion accepts it directly, while creating a new entry requires explicit confirmation. Cancel and modal dismissal leave the setting unchanged.
- Updated Page Color Prop’s settings to query the metadata catalog dynamically and refresh it on metadata-cache `resolved`. Property-name suggestions now come from observed frontmatter properties, and value suggestions use the selected property’s scalar/list values or the vault tag catalog for `tags`.
- Updated File Palette’s setting description and tests to exercise the explicit Create-confirmation path for new search-property names.
- Bumped Page Color Prop to `1.2.5` and rebuilt from `C:\Users\scott\repos\page-color-prop`, which is the Main vault junction target. Rebuilt File Palette from its linked checkout as well; no vault junctions were changed.

**Checks**: commons `npm run check` PASS (lint, typecheck, 166 tests); `node scripts/consumers.mjs check page-color-prop` PASS; page-color-prop `npm test` PASS (91 tests); `node scripts/consumers.mjs check obsidian-file-palette` PASS; file-palette `npm run test:run` PASS (134 tests). Verified both Main vault junction targets contain the freshly built `main.js`; SHA-256 is `83B6BD008D8D7F9987833BE18547639773C141745590D36C70C902FEF7CDD0A0` for Page Color Prop and `01F9E879406E262F16E2E0C5C722C2EB0C5F23A851C4D43A6E62A0D41BFDABF2` for File Palette. Page Color Prop’s linked manifest reports `1.2.5`.

**Decision**: Keep new entries available, but require a deliberate confirmation when typed text does not match an existing completion. This allows intentional new properties/tags without silently persisting typos.

**Next step**: Reload Page Color Prop in the Main vault and test an existing property-name completion and the `politics` tag completion by typing `politi`. Also choose the `Create new …` item and verify Back (or Escape) leaves the rule unchanged while Create adds the entry. Continue the remaining picker audit in `obsidian-property-porter` after this live check.

**User must do**: Reload or disable/enable Page Color Prop in the Main vault to load version `1.2.5`. No Python runtime or installation is involved.

---
## 2026-10-23 - Session 24: Make Page Color Props pickers visibly selectable

**Done** (commons `main` UNCOMMITTED; `page-color-prop` `commons-adoption` UNCOMMITTED)

- Responded to the settings screenshot: the first integration used the shared autocomplete, but single-value mode rendered the selected item inside a plain text input, making the new control look unchanged.
- Added an additive `showSingleValueChip` option to `commons/properties` `ValuePicker`. In opt-in single mode, the chosen value is a compact removable chip and the adjacent input stays available for fuzzy suggestions and explicit new-entry prompts. Existing single-input behavior remains the default for compatibility.
- Enabled this mode for Page Color Props' property and value fields. Rules still store exactly one property name and one string value; chips are only the editing UI.
- Added red-first tests in commons and page-color-prop for single-chip selection, removal, and metadata-backed rule suggestions.

**Checks**: commons `npm run check` PASS (164 tests); `node scripts/consumers.mjs check page-color-prop` PASS; page-color-prop `npm test` PASS (90 tests). `git diff --check` PASS in both repos. Confirmed the production bundle contains the chip picker and the Main plugin junction target has matching SHA-256 `8137f106a199d0cdf487efdc5ebccf5306a32f70c7d48345502ce65b0f9b707c`.

**Decision**: Keep the visible single-value chip mode opt-in so existing consumers that use single mode retain their current input semantics and appearance unless they choose the new affordance.

**Next step**: Reload Page Color Props in the Main vault and confirm the property and value now appear as removable chips with suggestion inputs. Then continue the remaining property/tag picker audit with `obsidian-property-porter`.

**User must do**: Reload the Main vault (or disable/enable Page Color Props) to load the rebuilt `main.js`; the existing junction was not changed.

---

## 2026-10-22 - Session 23: Fix property picker chip styling in Obsidian settings

**Done** (commons `main`; rebuilt `obsidian-file-palette`)

- Fixed the remove button styles in `commons/properties` so Obsidian's generic
  Settings button rules no longer inflate each chip or paint a white bar behind
  its ×. The shared control now resets button dimensions, padding, background,
  and appearance while retaining a visible keyboard-focus outline.
- Added a regression test that reproduces the Settings button selector and checks
  computed remove-button sizing/background. Confirmed it failed before the style
  change and passes afterward.
- Rebuilt file-palette in its existing repo checkout, which remains the target of
  the Main vault plugin junction. No vault links changed.

**Checks**: commons `npm run check` PASS (163 tests); file-palette
`npm run build` PASS; `npm run test:run` PASS (134 tests);
`node scripts/consumers.mjs check obsidian-file-palette` PASS. Confirmed the
built bundle includes `commons-property-picker` and matches the junction target's
SHA-256. `git diff --check` PASS.

**Next step**: Reload the Main vault and confirm the chips are compact and each
remove × has no opaque background. Continue with `page-color-prop` only after
confirming which existing checkout is its live build source.

**User must do**: Reload the Main vault to see the refreshed file-palette bundle.

---
## 2026-10-22 - Session 22: Adopt commons property picker in file palette

**Done** (commons `main`; `obsidian-file-palette` `commons-adoption`)

- Replaced file palette's comma-separated search-property textbox with
  `commons/properties` `ValuePicker`; selections remain persisted as `string[]`.
- Property suggestions come from a vault metadata snapshot when settings render,
  are limited to observed string/string-list properties, and allow confirmed new names.
- The shared picker uses Obsidian's public `AbstractInputSuggest` for its native
  suggestion behavior; plugin settings continue to own persistence and policy.
- Updated file-palette tests to exercise chips, observed suggestions, new
  entries, and existing property-search behavior.
- Updated the architecture guide, adoption checklist, and consumer findings.

**Checks**: `obsidian-file-palette` `npm run build` PASS; `npm run test:run` PASS
(134 tests). `obsidian-commons` `npm run check` PASS (lint, typecheck, 162 tests).
Built from the existing repo checkout that is the Main vault plugin junction's
target; the vault link itself was not changed. Manual Obsidian smoke testing is
still pending.

**Decisions**

- Keep the picker generic and use only Obsidian's public suggestion API rather
  than coupling commons to private Properties-view UI internals.
- Keep file palette's existing string-array setting schema and restrict only
  catalog suggestions; typed new property names require confirmation.

**Next step**: Ask which `page-color-prop` checkout is live before building there,
then consider its property/value mapping controls. Do not change any vault links.

**User must do**: Reload the Main vault to smoke-test search-property selection,
new property entry, and persistence in the Search settings group.

---
## 2026-10-22 - Session 21: Add commons/properties metadata catalog and picker

**Done** (commons only; consumer repositories were audited read-only)

- Added `commons/properties` with:
  - A vault metadata catalog of frontmatter property names, observed value
    kinds, scalar/list value suggestions, and normalized vault tags.
  - Helpers for property-value suggestions and tag normalization.
  - A compact, theme-aware `ValuePicker` for single values or multi-value chips,
    including fuzzy suggestions, keyboard support, confirmed new entries, and
    caller-supplied normalization.
- Exported the sub-path in `package.json` and added coverage for catalog
  aggregation, mixed property kinds, file-scoped scans, tags, and picker behavior.
- Audited property/tag UI consumers and recorded the findings in
  `PLUGIN-FINDINGS.md`: first adopters should be `obsidian-file-palette`,
  `page-color-prop`, `obsidian-property-porter`, and `obsidian-multi-tab`;
  `obsidian-perplexity-saver` is a smaller optional follow-up.
- No consumer repository was edited or checked because only commons is attached
  as a Delta worktree.

**Decisions**

- Keep the catalog and picker generic: consumers continue to own persistence,
  allowed property kinds, and feature-specific match/command behavior.
- Use Obsidian's public vault and metadata-cache APIs rather than reproducing or
  depending on the core Properties view's UI implementation.
- The catalog is a snapshot and can accept a narrower file list; callers should
  collect on opening the relevant settings view or command, not per keystroke.

**Checks**: `npm run check` PASS (lint, typecheck, 162 tests). A Prettier check
was also attempted; the new module/tests were formatted, but the broad check
still reports pre-existing formatting differences in package/docs/mock files.

**Next step**: Attach the first consumer repositories as Delta worktrees and
adopt `commons/properties`, starting with the file-palette comma-separated
property setting and page-color-prop mapping rules.

**User must do**: Nothing to use the commons library itself. Attach the consumer
repositories when ready to migrate their plugin UIs.

---

## 2026-10-22 - Session 20: Fix File Palette Native File Explorer Navigation (:) and add commons/workspace revealInFileExplorer

**Done** (commons `main`; obsidian-file-palette `commons-adoption`)

- Fixed the file palette native file explorer reveal bug where typing `:` on a vault file or folder yielded the error toast `"The obsidian file navigator is not available"`:
  1. Root cause identified: In real Obsidian, `fileExplorerLeaf.view.revealInFolder` is `undefined` when the leaf view is unrevealed, deferred, or collapsed. The actual native reveal mechanism used by Obsidian's own commands (`file-explorer:reveal-active-file`) is `app.internalPlugins.getPluginById('file-explorer').instance.revealInFolder(target)`. In `file-palette`, a synchronous check on `fileExplorerView?.revealInFolder` aborted immediately with an error toast before any reveal could happen.
  2. Implemented `revealInFileExplorer` and internal plugin helper `getFileExplorerPlugin` in `obsidian-commons`:
     - Added `getFileExplorerPlugin(app)` in `src/internals.ts` under private field access rules, safely resolving `app.internalPlugins.getPluginById('file-explorer')`.
     - Added `revealInFileExplorer(app, target, options)` in `src/workspace/actions.ts`: prefers `getFileExplorerPlugin(app).instance.revealInFolder` with fallback to `leaf.view.revealInFolder`, focuses the leaf and its window, and triggers `workspace.revealLeaf`.
     - Hardened `focusLeafAndWindow` to defensively check `typeof app?.workspace?.setActiveLeaf === 'function'` with try/catch, upholding its contract to never throw.
     - Added `/\.internalPlugins\b/` to the forbidden patterns in `tests/guardrails.test.ts`.
     - Added 4 unit tests in `tests/workspace.test.ts` covering internal plugin reveal when view method is missing, view fallback, window/leaf focus, and invalid target handling.
  3. Adopted `revealInFileExplorer` in `obsidian-file-palette` (`src/main.ts`):
     - Updated operator `:` handling to call `revealInFileExplorer(this.app, target, { preferredLeaf: fileExplorerLeaf })`.
     - Added a regression unit test in `tests/commonsAdoption.test.ts` testing the exact failure scenario: `leaf.view.revealInFolder` is undefined, but `internalPlugins` is present; verified that the regression test failed against the unpatched code and passes cleanly now.
  4. Verified full checks across both repositories:
     - `obsidian-commons`: `npm run check` PASS (lint 0 warnings, tsc clean, 154 tests passing across 11 test files).
     - `obsidian-file-palette`: `node scripts/consumers.mjs check obsidian-file-palette` PASS (lint 0 warnings, tsc clean, production bundle clean), `npm test` PASS (134 tests passing across 2 test files).
     - Verified runtime artifact at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` via vault junction (matching SHA-256 `45b63799d71ec050a17865986020a81f58f133dd4d8c4acef518c2a3dad21fec`).
     - Verified `obsidian-steady-links`: `node scripts/consumers.mjs check obsidian-steady-links` PASS.

**Decisions**
- Kept `revealInFileExplorer` synchronous-first so it can be called seamlessly from keyboard event handlers and unit test harnesses while dispatching Obsidian's native async reveal.
- Retained leaf view `revealInFolder` fallback so existing unit test mocks that do not stub `internalPlugins` remain fully supported without churn.
- Added `focusLeafAndWindow` and `revealLeaf` ahead of `revealInFileExplorer` in `file-palette` to preserve multi-window focus transfer when the file palette is opened in a pop-out window.

**Next step**: Phase 4 — `commons/color` (continue color migration).

**User must do**: Reload Obsidian (`Ctrl+R` or restart) to load the updated `file-palette` plugin. Typing `:` in File palette on any vault file or folder will now smoothly open and highlight the item in Obsidian's native file explorer sidebar.

---

## 2026-10-22 - Session 19: commons/os – Eliminate Python runtime dependency

**Done** (commons `main`)

- Eliminated the external Python runtime dependency in `commons/os` (`src/os/raise-window.ts`):
  1. Replaced the Win32 Python ctypes shell-out with a layered, zero-external-dependency architecture:
     - **Layer 1 (In-process Electron)**: `bw.restore()` (if minimized), `bw.setAlwaysOnTop(true)` held for 300ms via `setTimeoutIn` before clearing to immediately place Obsidian visually on top of background callers (like Zotero), `bw.show()`, `bw.focus()`.
     - **Layer 2 (Windows-native PowerShell P/Invoke)**: Spawns built-in `powershell.exe` via `child_process.execFile` (with fallback to `exec`) with `-NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand <UTF16LE-Base64>`. Throttled per `Window` to 500ms to eliminate process storms on multi-step leaf opens. Executes inline C# P/Invoke on a dedicated worker thread attached to `OpenDesktop("Default")` via `SetThreadDesktop` (avoiding Win32 error 170). Attaches input thread (`AttachThreadInput`) to the foreground window, uses `ShowWindow(SW_RESTORE)` (9) or `SW_SHOW` (5), toggles topmost/not-topmost with a settling pause (`SetWindowPos`), asserts `HWND_TOP`, simulates Alt key press and release (`keybd_event(0x12)`) to bypass Windows Foreground Lock, and calls `SetForegroundWindow` / `SwitchToThisWindow`. Fast window lookup filters directly on `Process.GetProcessesByName("Obsidian")`, and `WinRaise` polls up to 300ms for DWM settling so exit codes are reliable.
     - **Layer 3 (Shell protocol fallback)**: Retains `cmd.exe /c start "" "obsidian://open?vault=..."` fallback if PowerShell execution fails.
  2. Maintained desktop-only isolation: probes `child_process.execFile` / `exec` dynamically at runtime without static top-level requires, passing `tests/bundle.test.ts`.
  3. Added cross-platform `execFile` support with safe array argument passing on Windows and macOS.
  4. Updated test suite in `tests/os.test.ts`: verified PowerShell execution, UTF-16LE base64 encoding, argument structure, Win32 P/Invoke markers, and fallback behavior (19 tests passing).
  5. Updated `docs/CHECKLIST.md` and `docs/PLUGIN-FINDINGS.md` to reflect that the Python runtime blocker is eliminated.
  6. Verified full suite: `npm run check` PASS (eslint 0 warnings, tsc clean, vitest 150 tests passing across 11 test files).
  7. Verified all consumers: `node scripts/consumers.mjs check all` PASS (all 10 consumers green).

**Decisions**
- Used `execFile` over `exec` as the primary launcher for `powershell.exe` with array arguments to prevent shell escaping and injection risks.
- Attached to the `Default` desktop on a separate worker `Thread` in the C# helper before invoking user32 APIs, resolving the Win32 error 170 (`ERROR_BUSY`) that occurs when .NET has already initialized GUI/message pump state on the main thread.
- Used `AttachThreadInput` combined with Alt-key event simulation (`keybd_event(0x12)`) and `SetWindowPos(h, HWND_TOP, ...)` in PowerShell to reliably promote Obsidian over active calling windows (such as Zotero) in the desktop Z-order.
- Paired in-process Electron `setAlwaysOnTop(true)` with a 300ms timer via `setTimeoutIn` before releasing topmost, giving the user an immediate 0ms visual pop in front of background callers without sticking as a permanently topmost window.
- Added a 500ms call throttle per `Window` on the OS elevation path to prevent process storms when leaf activation triggers multiple rapid `raiseWindow` calls.

**Next step**: Phase 4 — `commons/color` (inventory color implementations across `page-color-prop`, `obsidian-visible-cursor`, `obsidian-incremental-search`, and `next-tab-group` active-tab colors; design unified parse/format/contrast API).

**User must do**: Nothing required. Consumers in local mode already link directly to `obsidian-commons`. Windows machines without Python will now reliably raise and unminimize Obsidian on external triggers (such as Zotero lit note creation/opening).

---

## 2026-10-22 - Session 18: Phase 3 – obsidian-plugin-template wiring onto commons

**Done** (obsidian-plugin-template `main`; commons `main`)

- Wired `obsidian-plugin-template` onto `commons`:
  1. Added `obsidian-plugin-template` to `scripts/consumers.json` with check command `npm run build && npm test`.
  2. Wired `commons` locally via `node scripts/consumers.mjs use-local obsidian-plugin-template` (added `"commons": "file:../obsidian-commons"` to `devDependencies` and ran `npm install`).
  3. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Updated test scripts to `"test": "vitest run"` and `"test:watch": "vitest"`.
  4. Configured `tsconfig.json` with `moduleResolution: "bundler"` and `paths: { "obsidian": ["./node_modules/obsidian"] }`.
  5. Converted Vitest config to `.mts` native ESM (`vitest.config.mts`) with `environment: 'jsdom'`, aliasing `obsidian` to `tests/__mocks__/obsidian.ts` which re-exports `commons/testing/obsidian-mock`.
  6. Hardened `commons/testing/obsidian-mock`:
     - Added constructible `App` class export alias (`export const App = MockApp`).
     - Added `MockTFolder` class and export aliases (`export const TFolder = MockTFolder`, `export type TFolder = MockTFolder`).
     - Added `getSettingDefinitions(): any[] { return []; }` stub to `MockPluginSettingTab` for Obsidian 1.14 declarative settings compatibility.
     - Added optional `manifest` parameter to `MockPlugin` constructor matching Obsidian Plugin class signature.
     - Added unit tests in `tests/testing.test.ts` (149 commons tests all passing).
  7. Implemented Obsidian 1.14 declarative settings example in `obsidian-plugin-template/src/main.ts` (`TemplateSettingTab` subclassing `PluginSettingTab` with `getSettingDefinitions(): SettingDefinitionItem[]` and `setControlValue`).
  8. Added unit tests in `tests/main.test.ts` verifying template plugin initialization, setting loading, and declarative settings definition items & control values.
  9. Updated `AGENTS.md` in `obsidian-plugin-template` with the shared library commons instruction stanza and baseline settings.
  10. Full check clean: `npm run build` PASS (eslint 0 warnings, tsc clean, esbuild production bundle clean with fingerprint `General settings` and `getSettingDefinitions` verified in `main.js`), `npm test` PASS (2 unit tests passing). Verified via `node scripts/consumers.mjs check obsidian-plugin-template` PASS.
  11. Committed on `obsidian-plugin-template` `main` (`e9043ff`).

**Decisions**
- Kept `obsidian-plugin-template` tracked in `scripts/consumers.json` so `node scripts/consumers.mjs status` and `check all` include the template and maintain its dependency link automatically.
- Re-exported `commons/testing/obsidian-mock` from `tests/__mocks__/obsidian.ts` rather than pointing Vitest alias directly at commons internals so new plugins created from the template can easily augment the mock with plugin-specific test stubs if needed.

**Next step**: Phase 4 — `commons/color` (inventory color implementations across `page-color-prop`, `obsidian-visible-cursor`, `obsidian-incremental-search`, and `next-tab-group` active-tab colors; design unified parse/format/contrast API).

**User must do**: Nothing required for `obsidian-plugin-template` (it is the template repo for new plugins; all existing plugins remain green).

---

## 2026-10-22 - Session 17: Phase 3 – obsidian-multi-tab adoption onto commons

**Done** (obsidian-multi-tab branch `commons-adoption`; commons `main`)

- Migrated `obsidian-multi-tab` onto `commons`:
  1. Clarified and documented vault linkage: `C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab` is a `SymbolicLink` pointing directly to `C:\Users\scott\repos\obsidian-multi-tab`.
  2. Pruned obsolete test vault scripts on `master`: removed `initialize-test-vault.mjs`, `install-plugin-test.mjs`, `install-plugin-personal.mjs`, `open-personal-vault.mjs`, `scripts/run-tests.js`, `tests/scripts.test.ts`, and `error.txt`, removing the `OBSIDIAN_TEST_VAULT_PATH` environment variable requirement.
  3. Ported test suite from Jest to Vitest: created `vitest.config.mts` (`environment: 'jsdom'`, `globals: true`, alias `obsidian` -> `tests/obsidian-mocks.ts`), migrated modal tests to `vi.fn()`, updated `package.json` (`"test": "vitest run"`). Untracked stale `node_modules` from git index. Pushed to `master` (`e10c0b9`).
  4. Created branch `commons-adoption` and wired `commons` via `node scripts/consumers.mjs use-local obsidian-multi-tab`. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Configured `tsconfig.json` (`paths: { "obsidian": [...], "commons/*": [...] }`).
  5. Adopted `commons/windows` and `commons/workspace`:
     - Replaced bare `document` listeners with `forEachWindow` for mouse, drag, and drop events across main and popout windows with automatic listener teardown on window close and plugin unload.
     - Fixed broken tab header lookup (`leaf.view.containerEl.closest('.workspace-tab-header')` always evaluated to `null` because the view container is inside `.workspace-tab-container`, not `.workspace-tab-header`); replaced with `getTabHeaderEl(leaf)` from `commons/workspace`.
     - Retained styling classes `is-selected` and `draggable` on tab headers for selection indicators and drag-and-drop support.
     - Fixed tab selection modifier check to support Meta (Cmd) for macOS alongside Ctrl (`Keymap.isModifier(evt, 'Mod') || evt.ctrlKey || evt.metaKey`).
     - Fixed shift-select across sibling tabs using `getGroupChildren(parent)` from `commons/workspace` instead of undocumented `leaf.parent.children`.
     - Scoped "All Tabs in Window" commands using `buildNavigationModel(this.app, activeLeaf)` and `getTabsInWindow(model, win)` via `getActiveLeafInFocusedWindow` and `getWindowForLeaf`, replacing naive global `getLeavesOfType('markdown')`.
     - Fixed drop handler: guarded against invalid/empty JSON, and opened dropped files sequentially in tabs rather than repeatedly overwriting a single leaf.
  6. Added `AGENTS.md` to `obsidian-multi-tab` with the shared library stanza and Test vault junction workflow.
  7. Added regression tests in `tests/main.test.ts` for tab header marking/unmarking, Mac Meta modifier selection, shift-selection across siblings, drop handling of invalid JSON and multiple files, and window tab resolution.
  8. Full check clean: 24 Vitest unit tests passing across 6 test files, tsc clean, production bundle clean (`node scripts/consumers.mjs check obsidian-multi-tab` PASS).
  9. Runtime artifact verified: `main.js` built directly into the vault-symlinked repository at `C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab\main.js`.
  10. Committed on `commons-adoption` (`dbe64ad`) and pushed to `origin/commons-adoption`.

**Decisions**
- Kept the 15 original command IDs intact (`add-property-to-selected-tabs`, etc.) rather than modifying identifiers to maintain backward compatibility with existing user hotkeys.
- Retained `selectTab` and `deselectTab` method names on `MultiTabPlugin` to keep plugin API backwards compatibility.

**Next step**: All Phase 3 consumer plugins are adopted (`next-tab-group`, `obsidian-perplexity-saver`, `obsidian-property-porter`, `obsidian-visible-cursor`, `obsidian-incremental-search`, `obsidian-file-palette`, `obsidian-steady-links`, `page-color-prop`, `obsidian-multi-tab`). `link-hover-highlight` was deleted and removed as a consumer. Next targets: wire commons in `obsidian-plugin-template` and proceed to Phase 4 `commons/color`.

**User must do**: Reload Obsidian in the `Test` vault (`Ctrl+R` or restart) to load the updated `obsidian-multi-tab` plugin.

---

## 2026-10-22 - Session 16: Phase 3 – obsidian-incremental-search adoption onto commons

**Done** (obsidian-incremental-search branch `commons-adoption`; commons `main`)

- Migrated `obsidian-incremental-search` onto `commons`:
  1. Verified vault link: `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-incremental-search` is a `SymbolicLink` pointing directly to `C:\Users\scott\repos\obsidian-incremental-search`.
  2. Created branch `commons-adoption` from clean `main` (baseline: 348 tests passing across 14 test files, lint clean, esbuild clean).
  3. Wired `commons` locally via `node scripts/consumers.mjs use-local obsidian-incremental-search`.
  4. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Configured `tsconfig.json` (`paths: { "obsidian": [...], "commons/*": [...] }`), replaced `vitest.config.ts` with `vitest.config.mts` (`commons/*` aliases and vite clean loader), added `.gitattributes` (`* text=auto eol=lf`). Added shared library stanza to `AGENTS.md`.
  5. Hardened `obsidian-commons`:
     - Added defensive check in `src/workspace/model.ts` `getEditorLeafLocations`: `typeof app?.workspace?.iterateAllLeaves !== 'function'` returns an empty array, avoiding crashes in minimal plugin mock harnesses. Added unit test in `tests/workspace.test.ts`. All 147 commons tests passing.
  6. Migrated `obsidian-incremental-search` source files away from bare `document` and `window` globals:
     - `src/session.ts`: Scoped callout and table match highlights to owner document (`doc.createDocumentFragment`, `doc.createTextNode`, `doc.createElement`), and live preview highlights to owner-window `requestFrameIn` and `setTimeoutIn`.
     - `src/modal.ts`: Scoped suggestion rendering to `el.ownerDocument.createTextNode`, and modal keydown listeners and dismiss timers to `ownerWindow(this.containerEl)`.
     - `src/widget.ts`: Scoped blur handling across windows via `isAnotherWindowActive` to avoid stealing editor focus back to an unfocused window.
     - `src/utils/colors.ts`: Scoped outline resolution, theme contrast, and PDF secondary highlight variables to target document (`containerEl.ownerDocument`).
     - `src/utils/adaptive-highlight.ts`: Scoped `applySecondaryStyle` to accept optional `target?: Document | HTMLElement | null` and guarded against null/missing `getComputedStyle`.
     - `src/pdf/pdf-view-adapter.ts`: Scoped scroll container detection, fallback body, and PDF++ lookup to owner window and owner document.
     - `src/pdf/pdf-match-controller.ts`: Derived `ownerWin = ownerWindow(this.adapter.containerEl)`; attached scroll, wheel, pointerdown, and touchmove listeners to `ownerWin`; scheduled all timers and animation frames on `ownerWin`.
     - `src/main.ts`: Adopted `forEachWindow` for interaction listeners, guarded `lastInteractedLeaf` with `!isLeafDetached`, and ensured window raising/focus via `focusLeafAndWindow`.
  7. Expanded `tests/popout-safety.test.ts` to statically scan all 8 source files; all 8 pass with zero violations. Added 8 unit tests in `tests/commonsAdoption.test.ts`.
  8. Full check clean: `npm test` PASS (357 tests across 15 test files), `node scripts/consumers.mjs check obsidian-incremental-search` PASS (lint 0 warnings, tsc clean, esbuild production bundle clean).
  9. Runtime artifact verified: `main.js` built and identical between repo and vault symlink (SHA-256 `396ee05c0691276f7e65d7f49b11984da9a115ef4a962f4d4bb8b86a504974c1`).

**Decisions**
- `isAnotherWindowActive`: In jsdom, `doc.hasFocus()` returns `false` unconditionally. To avoid spurious refocussing when users switch windows in multi-window Obsidian without breaking single-window jsdom unit tests, `widget.ts` checks whether active window/document is defined and differs from the widget's owning window/document.
- Declarative settings: Verified that `IncrementalSearchSettingTab` already implements Obsidian 1.14 declarative settings (`getSettingDefinitions`, `getControlValue`, `setControlValue`) and has no dead per-control `onChange` handlers.
- Window listeners: Used `forEachWindow` while retaining a `WeakSet<Document>` guard so test mocks that simulate multiple `window-open` events with distinct wrapper objects for the same document do not register duplicate DOM event handlers.

**Next step**: Phase 3 Plugin 6 — `obsidian-multi-tab` (linked via symlink in Test vault `C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab`; see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).

**User must do**: Reload Obsidian (`Ctrl+R` or restart) to load the updated `obsidian-incremental-search` plugin. The plugin now correctly operates across popout windows and multi-window workspaces.

---

## 2026-10-22 - Session 15: File page color resolution and styling across commons, file-palette, and page-color-prop

**Done** (commons `main` UNCOMMITTED; obsidian-file-palette `commons-adoption` UNCOMMITTED; page-color-prop `commons-adoption` UNCOMMITTED)

- Implemented `commons/color` module in `obsidian-commons`:
  1. Created `src/color/page-color.ts` and `src/color/index.ts` exporting `getFilePageColor`, `applyFilePageColor`, and `clearFilePageColor`.
  2. Resolves file color through:
     - Live `page-color-prop` plugin instance (`pcp.getFileColor(file)` or `pcp.linkDecorator.getMatchingMappingForFile(file)` + `getResolvedLinkColor`).
     - Live `page-color-prop` settings color mappings against file frontmatter (theme-aware).
     - Direct frontmatter color properties (`color`, `page-color`, `pageColor`).
  3. `applyFilePageColor` sets `--page-color`, `--page-color-prop-link-color`, inline `color`, classes `has-page-color` and `page-color-prop-link`, and attribute `data-path`.
  4. Added export `./color` to `package.json` (`exports` and `typesVersions`). Added `color` entry to `tests/bundle.test.ts`. Re-exported `commons/color` in `src/modal/index.ts`.
  5. Added 6 unit tests in `tests/color.test.ts`.
- Integrated file page coloring in `commons/modal`:
  1. Updated `FileSuggestModal.renderSuggestion` and `ItemSuggestModal.renderSuggestion` to automatically invoke `applyFilePageColor` on title elements and set `data-path` on the container row when the item represents a `TFile` or file path.
  2. Added unit tests in `tests/modal.test.ts`.
  3. Commons checks 100% green: 146 tests passing across 10 test files, 0 lint warnings, clean typecheck.
- Adopted file page coloring in `obsidian-file-palette`:
  1. Configured alias for `commons/color` in `vitest.config.mts`.
  2. Updated `VaultPathSuggestModal.renderSuggestion`: calls `applyFilePageColor(this.app, nameEl, entry.file ?? entry.absPath)` and sets `element.setAttribute('data-path', ...)` on non-folder suggestions.
  3. Added unit tests in `tests/commonsAdoption.test.ts`.
  4. Full check passed: `node scripts/consumers.mjs check obsidian-file-palette` PASS (lint clean, tsc clean, production bundle built), `npm test` PASS (132 tests passing across 2 suites).
  5. Verified runtime artifact `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` via vault junction (bundled with color custom properties).
- Enhanced `page-color-prop`:
  1. Added public methods to `PageColorPropPlugin`: `getFileColor(file: TFile | string): string | null` and `applyFileColor(el: HTMLElement, file: TFile | string): string | null`.
  2. Added `.file-palette-suggestion-name` and `.has-page-color` to `DEFAULT_CONTAINER_SELECTORS` in `link-decorator.ts` and `styles.css`.
  3. Added regression tests in `tests/commonsAdoption.test.ts` (89 tests passing with coverage).
  4. Full check passed: `node scripts/consumers.mjs check page-color-prop` PASS (lint 0 warnings, tsc clean, esbuild clean).
  5. Copied updated distribution artifacts (`main.js` and `styles.css`) to vault directory `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop\`.

**Decisions**
- `applyFilePageColor` sets both `--page-color` and `--page-color-prop-link-color` as well as direct `element.style.color`, ensuring immediate styling regardless of whether CSS sheets or custom theme variables take precedence.
- The suggestion row container element is given `data-path`, allowing DOM mutation observers in `page-color-prop` to walk up the DOM and re-decorate if rules change dynamically.

**Next step**: Phase 3 Plugin 5 — `obsidian-incremental-search` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).

**User must do**: Reload Obsidian (`Ctrl+R` or restart) to load the updated `file-palette` and `page-color-prop` plugins. Files in file palette and modals will now display their page color according to `page-color-prop` rules or frontmatter.

---

## 2026-10-21 - Session 14: Phase 3 – obsidian-file-palette adoption onto commons

**Done** (obsidian-file-palette `commons-adoption` committed at `147868e`; commons `main` committed at `9a2be64`)

- Migrated `obsidian-file-palette` onto `commons`:
  1. Verified vault link: `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette` is an NTFS junction to `C:\Users\scott\repos\obsidian-file-palette`.
  2. Created branch `commons-adoption` from clean `main` (baseline: 125 tests passing, lint 0 warnings, build clean).
  3. Wired `commons` via `node scripts/consumers.mjs use-local obsidian-file-palette` (local mode, `file:../obsidian-commons`).
  4. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Configured `tsconfig.json` (`paths: { "obsidian": [...], "commons/*": [...] }`) and replaced `vitest.config.ts` with `vitest.config.mts` (aliases for `commons/*` and removal of Vite native-loader warning). Created `.gitattributes` (`* text=auto eol=lf`).
  5. Hardened `obsidian-commons`:
     - Made `ownerWindow(el)` and `eventWindow(evt)` null-safe for `null` and `undefined` arguments without throwing. Added tests in `tests/workspace.test.ts`.
     - Made `writeClipboardIn` and `readClipboardIn` fall back to `globalThis.navigator.clipboard` when available in test runners.
     - Changed `writeClipboardIn` to allow write rejections to propagate to the caller so specific error notices can be surfaced.
     - Typed `mergeRanges` explicitly to return `[number, number][]`, making it assignable to Obsidian's `SearchResult.matches` (`SearchMatches`).
     - Commons checks 100% green: 138 tests passing across 9 test files, 0 lint warnings, clean typecheck. Committed at `9a2be64`.
  6. Wrote unit tests in `tests/commonsAdoption.test.ts` covering search delegation (`tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `mergeRanges`), multi-window file-explorer leaf targeting (ignoring detached leaves and preferring the modal's owner window), clipboard writing via `writeClipboardIn` on the modal's window, and timer cancellation via `setTimeoutIn`.
  7. Migrated `src/main.ts`:
     - Delegated search functions (`tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `mergeRanges`, `findLiteralRanges`, `MatchQuality`) to `commons/search`, keeping re-exports for backwards compatibility with existing test suites.
     - Scoped `copySelectedLink` to derive `win = ownerWindow(...) ?? window` and execute `writeClipboardIn(win, link)` with appropriate notices for success or permission denial.
     - Scoped file navigator operator (`:`) to select a non-detached `file-explorer` leaf within the modal's owner window and raise window/leaf focus via `focusLeafAndWindow(this.app, fileExplorerLeaf)`.
     - Replaced bare window timer in `navigateToLocation` with `cancelPendingNavigation = setTimeoutIn(win, ...)` and ensured cancellation in `closeActiveModal`.
     - Hardened `window-close` listener to check both document equality (`doc === closedDoc`) and window equality (`modalWindow === closedWindow`).
  8. Added shared library stanza to `AGENTS.md`.
  9. Verified LF line endings across all files.
  10. Full checks passed: `node scripts/consumers.mjs check obsidian-file-palette` PASS (lint 0 errors/0 warnings, tsc clean, esbuild production bundle clean), `npm test` PASS (131 tests passing across 2 test files).
  11. Verified runtime artifact `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` via vault junction (identical SHA-256 `fc006aae6d0f2f0ffa69ca7eea71efdc20395e768433343c4c5e8c4a89f4b9fd`, fingerprint string literals verified).
  12. Updated `docs/CHECKLIST.md` and `docs/PLUGIN-FINDINGS.md`.

**Decisions**
- `mergeRanges` in `commons/search` explicitly returns `[number, number][]` to match Obsidian's `SearchMatches` type.
- `ownerWindow` on `VaultPathSuggestModal` defensively falls back across `this.containerEl ?? this.modalEl ?? this.contentEl ?? this.inputEl` because Obsidian modal mock harnesses in unit tests don't always instantiate `containerEl`.

**Next step**: Phase 3 Plugin 5 — `obsidian-incremental-search` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).

**User must do**: Reload Obsidian to load the updated `file-palette` plugin with multi-window file navigation and owner-window clipboard support.

---

## 2026-10-21 - Session 13: Phase 3 – obsidian-steady-links adoption onto commons

**Done** (obsidian-steady-links `commons-adoption` committed & pushed at `bb3bdb5`; commons `main` clean)

- Migrated `obsidian-steady-links` onto `commons`:
  1. Fast-forwarded local `master` with upstream Dependabot configuration updates and branched `commons-adoption`.
  2. Verified vault link: `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links` is a symbolic link pointing directly to `C:\Users\scott\repos\obsidian-steady-links`.
  3. Wired `commons` via `node scripts/consumers.mjs use-local obsidian-steady-links` (local mode, `file:../obsidian-commons`).
  4. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Configured `tsconfig.json` (`paths: { "obsidian": [...], "commons/*": [...] }`) and `vitest.config.mts` (aliases for `commons/*`). Created `.gitattributes` (`* text=auto eol=lf`).
  5. Wrote 6 unit tests in `tests/commonsAdoption.test.ts` covering scoped `selectCurrentSuggestion` in owner document, scoped `findVisibleSuggestionContainer` in secondary document, modal clipboard reading via `readClipboardIn` on owner window, `applySyntaxHiderSetting` delegating to `getEditorLeafLocations` without `iterateAllLeaves`, `writeLinkToClipboard` delegating to `writeClipboardIn`, and `restoreCursorAfterModalClose` dispatches via owner-window `setTimeoutIn`. Confirmed red phase (all 6 tests failed against unmigrated code).
  6. Fixed `FileSuggest.ts` and `suggestionLogic.ts`: scoped suggestion selection and container lookup to `inputEl.ownerDocument` and optional `doc?: Document` parameter, eliminating bare `document.querySelector` and `document.querySelectorAll` searches across the main window.
  7. Hardened `EditLinkModal.ts`: scoped Tab key `activeElement` checks to `contentEl.ownerDocument` and replaced bare `navigator.clipboard.readText()` with `readClipboardIn(ownerWindow(this.contentEl) ?? window)`.
  8. Replaced bare timers and animation frames in `main.ts` (`restoreCursorAfterModalClose` using `setTimeoutIn` and `requestFrameIn` on the editor's window, `writeLinkToClipboard` and `handleNewLinkCreation` using owner-window `writeClipboardIn` and `readClipboardIn`).
  9. Replaced uncontained `this.app.workspace.iterateAllLeaves` in `main.ts:applySyntaxHiderSetting` with `commons/workspace` `getEditorLeafLocations(this.app)`.
  10. Hardened `linkSyntaxHider.ts`: scoped `BodyClassPlugin` class toggling to `view.dom.ownerDocument.body` (and clean removal on destroy), and replaced bare `window.setTimeout` in `SyntaxHiderModePlugin` and cursor-correction dispatch with owner-window `setTimeoutIn`.
  11. Verified declarative settings: `SteadyLinksSettingTab` already implements Obsidian 1.14 declarative settings with `getSettingDefinitions(): SettingDefinitionItem[]` and `getControlValue`/`setControlValue` without dead `onChange` handlers.
  12. Added `AGENTS.md` commons stanza to `obsidian-steady-links/AGENTS.md`.
  13. Verified line endings are LF across all modified and new files.
  14. Full checks passed: `node scripts/consumers.mjs check obsidian-steady-links` PASS (eslint 0 errors/0 warnings, tsc clean, esbuild clean), `npm test` PASS (1228 tests passing across 26 test files).
  15. Verified runtime artifact `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links\main.js` (identical SHA-256 `25e0076b588d16ae0b4445dce163760c5ec266d5217b32c793ae330129092d9f`, fingerprint strings present).
  16. Regression check: `npm run check` in `obsidian-commons` passes (138 tests passing, clean lint, clean typecheck).
  17. Updated `docs/PLUGIN-FINDINGS.md` and `docs/CHECKLIST.md`.

**Decisions**
- `findVisibleSuggestionContainer` accepts an optional `doc?: Document` parameter defaulting to global `document` for backwards compatibility, allowing `FileSuggest` to pass `this.inputEl.ownerDocument` when checking popout window modals.
- `flashSuggestContainer` accepts an optional `win?: Window` parameter and dispatches through owner-window `setTimeoutIn`.

**Next step**: Phase 3 Plugin 4 — `obsidian-file-palette` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).

**User must do**: Reload Obsidian to load the updated `obsidian-steady-links` plugin with popout window and multi-window editor support.

---

## 2026-10-21 - Session 12: Fix page-color-prop deferred metadata resolution and file explorer coloring

**Done** (page-color-prop `commons-adoption` committed at `2f5f71c`; commons `main` clean)

- Diagnosed and fixed file explorer coloring delay where notes tagged `ai-generated` (in `Seattle/ai-searches`) were not colored until clicked:
  1. **Root cause 1 (False-negative match cache poisoning in `link-decorator.ts:getMatchingMappingForFile`)**: When Obsidian starts up or lazily renders the file explorer, `this.app.metadataCache.getFileCache(file)` returns `null` because vault metadata indexing runs asynchronously in background workers. Previously, `if (!frontmatter)` treated a missing `fileCache` as a negative match and executed `this.matchCache.set(file.path, { index: null, version: this.linkStyleVersion })`. Once cached, subsequent sweeps immediately returned `null` from cache without re-checking `metadataCache`.
  2. **Root cause 2 (Missing `metadataCache.on('resolved')` listener in `main.ts`)**: `PageColorPropPlugin` previously only listened to `changed`, `layout-change`, and `file-open`. It never subscribed to `metadataCache.on('resolved')`, which Obsidian emits when background indexing finishes.
  3. **Root cause 3 (Premature sweep in `main.ts:onMetadataChanged`)**: `updateFileExplorerColors()` and `updateAllTabHeaderColors()` were executed *before* `this.linkDecorator.invalidateCaches()`, causing sweeps to consult stale cached matches.
  4. **Root cause 4 (Single-window DOM query in `installFileExplorerObserver`)**: Used `document.querySelector('.nav-files-container')` and was never re-attached on `layout-change`.
- **Changes applied**:
  - `link-decorator.ts`: In `getMatchingMappingForFile(file)`, if `!fileCache`, return `null` immediately without recording a negative match in `this.matchCache`. Only cache negative matches (`index: null`) when `fileCache` exists and is confirmed to have parsed without matching frontmatter.
  - `main.ts`:
    - Registered `this.registerEvent(this.app.metadataCache.on('resolved', ...))` to invalidate caches and trigger immediate color sweeps across file explorer items, tab headers, and open leaves once background indexing resolves.
    - Updated `onMetadataChanged` to invalidate caches *before* triggering leaf, explorer, and tab header color updates.
    - Added retry handling to `updateFileExplorerColors(retriesLeft = 3)` if any visible file item has uncached metadata (`!this.app.metadataCache.getFileCache(abstractFile)`).
    - Hardened `installFileExplorerObserver` to track an array of observers across all open windows (`getOpenWindows(this.app)`), re-register on `layout-change`, and cleanly disconnect in `onunload`.
- **Tests & Verification**:
  - Added 3 regression tests in `tests/commonsAdoption.test.ts` verifying non-poisoned matchCache when `getFileCache` is initially `null`, negative match caching when `fileCache` exists without matching frontmatter, and `metadataCache.on('resolved')` invalidation & re-decoration.
  - Updated `tests/main.test.ts` expectations for the new `metadataCache.on('resolved')` registration (87 total tests passing across all 4 suites).
  - Built production bundle (`node scripts/consumers.mjs check page-color-prop`).
  - Copied built `main.js` to runtime vault at `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop\main.js` and verified SHA-256 hash match (`243693a1f63b134fd6c4c6a12a19c67ccfe211d0019e47ca13570c25b76403dc`).
  - Ran `npm run check` in `obsidian-commons` (138 tests passing, 0 lint warnings, clean typecheck).

**Next step**: Phase 3 Plugin 3 — `obsidian-steady-links` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).

**User must do**: Reload Obsidian (`Ctrl+R` or restart Obsidian) to load the updated `page-color-prop` build. The notes in `Seattle/ai-searches` will now color automatically upon startup and metadata resolution without requiring manual clicks.

---

## 2026-10-21 - Session 11: Phase 3 – page-color-prop adoption onto commons

**Done** (page-color-prop `commons-adoption` UNCOMMITTED; commons `main` clean)

- Migrated `page-color-prop` onto `commons`:
  1. Switched `page-color-prop` to branch `commons-adoption` (fast-forwarded from upstream CI updates).
  2. Wired `commons` via `node scripts/consumers.mjs use-local page-color-prop` (local mode, `file:../obsidian-commons`).
  3. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Configured `tsconfig.json` (`moduleResolution: bundler`, `paths: { "obsidian": [...], "commons/*": [...] }`) and `vitest.config.mts` (added aliases for `commons/*` and fixed `./main` / `../main` regex). Created `.gitattributes` (`* text=auto eol=lf`).
  4. Wrote 8 unit tests in `tests/commonsAdoption.test.ts` covering 3/4/6/8-digit and functional rgb parsing, rejection of invalid color inputs, theme class restoration in `finally` on throw, `openColorPickerAtElement` error style restoration, `getTabHeaderEl` safe extraction, declarative settings `getControlValue`/`setControlValue`, and multi-window style cleanup. Confirmed red phase (5 tests failed against unmigrated code).
  5. Hardened `ColorMath.hexToRgb` in `color-optimizer.ts`: supports 3/4-digit, 6/8-digit, and decimal/percentage functional rgb notation (`rgb(...)`, `rgba(...)`), and throws informative error on invalid input instead of returning bitwise NaN garbage.
  6. Fixed `computeColorFromThemeVarsForTheme` in `settings.ts` to wrap `readThemeCssVar` in `try...finally`, guaranteeing `document.body` theme class is restored even if CSS measurement throws.
  7. Hardened `readThemeCssVar` in `link-color-service.ts`: removes measurement element in a `finally` block.
  8. Fixed `openColorPickerAtElement` in `settings.ts`: element style overrides are restored immediately in `finally` if `showPicker()` or `click()` throws, and next-frame restoration is dispatched through owner-window `requestFrameIn(ownerWindow(input) ?? window)` instead of `window.requestAnimationFrame`.
  9. Replaced undocumented `(leaf as any).tabHeaderEl` in `main.ts` (`getLeafTabEl` and `updateAllTabHeaderColors`) with `commons/internals` `getTabHeaderEl(leaf)`.
  10. Replaced single-window queries in `removeStaleStyles`, `installViewObservers`, and `link-decorator.ts` (`refreshAllVisible`, `dispose`) with `getOpenWindows(this.app)` and `forEachWindow(this, (win) => ...)` so pop-out windows get styled, observed, and cleaned up properly.
  11. Updated declarative settings: imported standard `SettingDefinitionItem` from `obsidian`, removed broken custom duplicate interfaces, and implemented `getControlValue` and `setControlValue` on `PageColorPropSettingTab` to persist `notifyOnMultipleMatches`.
  12. Added `AGENTS.md` with the shared library stanza and hard rules.
  13. Verified line endings are LF across all modified and new files.
  14. Full checks passed: `node scripts/consumers.mjs check page-color-prop` PASS (eslint 0 errors/0 warnings, tsc clean, esbuild clean), `npm test` PASS (84 tests passing across 4 test files with coverage meeting thresholds).
  15. Verified and copied runtime artifacts (`main.js`, `manifest.json`, `styles.css`) to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop` (matching SHA-256 `03d5b863966232a991dc11a335f32835a04130e11132225d4420ca7d9caa4a85`, verified fingerprints `commons/forEachWindow: setup failed`, `getTabHeaderEl`, `setControlValue`).
  16. Regression check: all migrated consumers green (`next-tab-group`, `obsidian-perplexity-saver`, `obsidian-property-porter`, `obsidian-visible-cursor`, `obsidian-steady-links`, `obsidian-commons`).
  17. Updated `docs/PLUGIN-FINDINGS.md` and `docs/CHECKLIST.md`.

**Decisions**
- `PageColorPropSettingTab` overrides `getControlValue(key)` and `setControlValue(key, value)` to read/write `this.plugin.settings` and persist via `saveSettings()`, which is required for Obsidian 1.14 declarative settings.
- Used `getOpenWindows(this.app)` to iterate all currently open windows during `removeStaleStyles` and `refreshAllVisible`, and `forEachWindow` for dynamic window attachment and teardown.

**Next step**: Phase 3 Plugin 3 — `obsidian-steady-links` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).
- Work in `C:\Users\scott\repos\obsidian-steady-links` on branch `commons-adoption`.
- Wire `commons`, pin 1.14, fix `FileSuggest.ts` main-doc querying by adopting `commons/search`/`commons/modal`, fix `EditLinkModal.ts` bare activeElement/clipboard, and eliminate bare timers.

**User must do**: Reload Obsidian to load the updated `page-color-prop` plugin with popout window support. Start the next session with: `Read docs/NEXT-SESSION.md and follow it.`

---

## 2026-10-21 - Session 10: Phase 3 – obsidian-visible-cursor adoption onto commons

**Done** (obsidian-visible-cursor `commons-adoption` UNCOMMITTED; commons `main` clean)

- Migrated `obsidian-visible-cursor` onto `commons`:
  1. Switched `obsidian-visible-cursor` to branch `commons-adoption`.
  2. Wired `commons` via `node scripts/consumers.mjs use-local obsidian-visible-cursor` (local mode, `file:../obsidian-commons`).
  3. Pinned `minAppVersion: 1.14.0` in `manifest.json` and `obsidian: ~1.14.4` in `package.json`. Configured `tsconfig.json` (`moduleResolution: bundler`, `paths: { "obsidian": [...], "commons/*": [...] }`) and `vitest.config.mts` (added aliases for `commons/*`).
  4. Wrote 9 test cases in `tests/commonsAdoption.test.ts` covering popout click fence registration and teardown, owner-window timers in FlashScheduler, `getActiveLeafInFocusedWindow` delegation, multi-window selection derivation, and hex/rgb parser coverage. Confirmed red phase (all 9 tests failed against unmigrated code).
  5. Fixed `hexToRgb` in `src/utils.ts` to support 3/4-digit hex, 6/8-digit hex, and decimal/percentage rgb functional notation (`rgb(100%, 50%, 0%)`, `rgb(100.2, 200.8, 50)`). Updated `tests/utils.test.ts`.
  6. Updated `FlashScheduler` (`scheduleCallback` and `scheduleReset` in `src/services/flashScheduler.ts`) to accept `win?: Window` and dispatch through owner-window timers. Updated `FlashRenderer.render` in `src/services/flashRenderer.ts` to clear animation timeouts via owner-window timer (`parent.ownerDocument?.defaultView ?? activeWindow ?? window`).
  7. Exported `getPreciseCursorCoords` and eliminated bare `window.getSelection()`, deriving selection from `(view?.dom ? ownerWindow(view.dom) : null)?.getSelection() ?? view?.dom?.ownerDocument?.getSelection()`.
  8. Replaced main-window-only click fence in `VisibleCursorPlugin.onload()` (`main.ts`) with `forEachWindow(this, (win) => { ... })` and automatic per-window cleanup on window close and plugin unload, ensuring click fence listeners (`mousedown`, `pointerdown`, `dragstart`, `wheel`, `scroll`) run on all popout windows.
  9. Replaced custom `getActiveLeafInFocusedWindow()` fallback in `main.ts` with delegation to `commons/workspace` `getActiveLeafInFocusedWindow(this.app)`.
  10. Replaced bare timers and animation frames with owner-window helpers (`ownerWindow(view.dom)`, `getWindowForLeaf(leaf)`, `requestFrameIn`, `setTimeoutIn`).
  11. Verified declarative settings in `settings.ts` already use 1.14 `getSettingDefinitions(): SettingDefinitionItem[]` and `setControlValue` with no dead `onChange` handlers.
  12. Added `AGENTS.md` commons stanza to `obsidian-visible-cursor/AGENTS.md`.
  13. Normalized all modified files in `obsidian-visible-cursor` to LF line endings (`.gitattributes`).
  14. Full check passed: `node scripts/consumers.mjs check obsidian-visible-cursor` PASS (eslint 0 errors/0 warnings, 148 tests passing across 11 test files, tsc clean, esbuild clean).
  15. Verified runtime artifact `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js` (identical SHA-256 `7e393108b4ba3000aa2944977b538c01a67a42e101e04529e6e6a1fb41f5d8dc`, commons fingerprint `commons/forEachWindow: setup failed` present).
  16. Regression check: all other consumers green (`next-tab-group`, `obsidian-property-porter`, `obsidian-perplexity-saver`, `obsidian-commons`).
  17. Updated `docs/PLUGIN-FINDINGS.md` marking visible-cursor findings fixed.

**Decisions**
- Guarded `ownerWindow(view.dom)` with `(view?.dom ? ownerWindow(view.dom) : null) ?? window` because unit test mocks for `EditorView` (`tests/freezeRecovery.test.ts`, `tests/minWidthFallback.test.ts`) do not set a `dom` property.
- `FlashScheduler` stores and accepts `Window` objects to dispatch owner-window timeouts, while falling back to `activeWindow ?? window` in headless unit test contexts.

**Next step**: Phase 3 Plugin 2 — `page-color-prop` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).
- Work in `C:\Users\scott\repos\page-color-prop` on branch `commons-adoption`.
- Wire `commons`, pin 1.14, fix theme-class switching without `finally`, fix `openColorPickerAtElement` style restoration on error, replace main-document observers with `forEachWindow`/`onEachDocument`, and use `getTabHeaderEl`.

**User must do**: Reload Obsidian to load the updated `visible-cursor` plugin with popout window support. Start the next session with: `Read docs/NEXT-SESSION.md and follow it.`

---

## 2026-10-21 - Session 9: Phase 2 – Common File/Item Suggester Implementation & Property Porter Adoption

**Done** (obsidian-property-porter `commons-adoption` COMMITTED & PUSHED; commons `main` COMMITTED & PUSHED)

- Implemented headless item & file matching engine in `obsidian-commons` (`src/search/search.ts`):
  1. Promoted `tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `findLiteralRanges`, `pruneShortRuns`, `compareWordMatches`, `searchItems`, and `searchFiles` from `obsidian-file-palette` and `obsidian-perplexity-saver`.
  2. Multi-token word matching: splits query into words (`query.split(/\s+/)`), requiring every word to match some field of the candidate item.
  3. Priority weighting: `title` / `basename` (WholeWord > WordPrefix > Substring > Fuzzy) > `aliases` > `subtitle` / `path`.
  4. Noise reduction: `minHighlightRun` option prunes 1-character fuzzy highlights when query word length >= 2.
  5. Custom sort hook: `sort?: (a, b) => number` allowing engagement, recency, or custom rank tie-breaking.
  6. Added 21 vitest unit tests in `tests/search.test.ts` verifying tokenization, literal classification, fuzzy range alignment, run pruning, multi-token matching, field weighting, and file search.
- Implemented `ItemSuggestModal` and `FileSuggestModal` in `obsidian-commons` (`src/modal/suggest.ts`, exported via `src/modal/index.ts`):
  1. Extends `SuggestModal<SearchResultItem<T>>` (not `FuzzySuggestModal`).
  2. Pre-wired with `registerEmacsMotionKeys`, `getChooser`, and `setSelectedItemSafely`.
  3. Standard 2-line rendering: prominent title with highlight spans, muted subtitle with highlight spans, alias highlight slot, and optional badge/flair slot (`getBadge`).
  4. Pluggable custom render hook: `renderItem?: (match, el) => void`.
  5. Added comprehensive tests in `tests/modal.test.ts` (138 tests passing across commons, guardrail and bundle tests clean).
- Adopted `FileSuggestModal` in `obsidian-property-porter`:
  1. Replaced naive `SuggestFilesModal` in `src/main.ts` with `FileSuggestModal` from `commons/modal` (exported as `FileSuggestModal` and aliased to `SuggestFilesModal`).
  2. Re-exported `FileSuggestModal` and `ItemSuggestModal` from `src/utils/modal.ts`.
  3. Updated `tests/main.test.ts` with `FileSuggestModal` tests, verifying file search, basename-over-folder prioritization, and Emacs motion key registration. Added `prepareFuzzySearch` mock to `tests/__mocks__/obsidian.ts`. Full test suite green (3 test files, 144 tests passing).
  4. Built production bundle `npm run build` (eslint 0 warnings, tsc clean, esbuild minified).
  5. Verified and copied runtime artifacts (`main.js`, `manifest.json`, `styles.css`) to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter` (matching SHA-256).

**Decisions**
- `FileSuggestModal` and `ItemSuggestModal` reside in `src/modal/suggest.ts` and import directly from `src/modal/modal.ts` to maintain a strict acyclic dependency DAG with `src/search/search.ts`.
- `onChooseItem` only passes `evt` when defined, ensuring exact 1-argument compatibility with callbacks expecting `(item) => void`.

**Next step**: Phase 3 Plugin 1 — `obsidian-visible-cursor` (see `docs/NEXT-SESSION.md` and `docs/PLUGIN-FINDINGS.md`).
- Work in `C:\Users\scott\repos\obsidian-visible-cursor` on branch `commons-adoption`.
- Wire `commons`, fix bare `window.getSelection()`, popout listeners via `forEachWindow`, `flashScheduler.ts` owner-window timers, `getActiveLeafInFocusedWindow`, and 1.14 settings.

**User must do**: Reload Obsidian to load the updated `property-porter` plugin with the new search/suggest completion. Start the next session with: `Read docs/NEXT-SESSION.md and follow it.`

---

## 2026-10-21 - Session 8: Phase 2 – obsidian-property-porter migration onto commons & File Suggester Design

**Done** (obsidian-property-porter `commons-adoption` UNCOMMITTED; commons `main` UNCOMMITTED)

- Migrated `obsidian-property-porter` onto `commons`:
  1. Linked `commons` via `node scripts/consumers.mjs use-local obsidian-property-porter` (local mode, `file:../obsidian-commons`).
  2. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4` in `manifest.json` and `package.json`. Configured tsconfig `paths` and vitest aliases for `commons/*`.
  3. Replaced local stripped navigation model (`isSidebarLeaf`, `getEditorLeafLocations`, `buildTabGroupInfos`, `buildWindowInfos`) with `commons/workspace` `buildNavigationModel(app, activeLeaf)` in `getActiveTabGroupFiles()`.
  4. Replaced buggy `chooser.setSelectedItem(i, true)` in `src/utils/modal.ts` with `commons/modal` (`getChooser`, `setSelectedItemSafely`, `registerEmacsMotionKeys`, `renderHighlightedText`). Added test confirming fallback when `setSelectedItem` throws.
  5. Replaced bare delayed modal focus (`window.setTimeout(() => this.inputEl?.focus(), 0)`) in `MultiSelectSuggestModal.onOpen` (`src/main.ts:695`) with `setTimeoutIn(ownerWindow(contentEl) ?? window, ...)`.
  6. Added `AGENTS.md` commons stanza to `obsidian-property-porter/AGENTS.md`.
  7. Fixed `commons/modal`: added `Ctrl+A` (beginning of line) and `Ctrl+E` (end of line) to `registerEmacsMotionKeys` with unit tests (113 tests passing in commons).
  8. Fixed `commons/workspace` `FocusOptions.raiseWindow` type compatibility: typed context as `App | WorkspaceLeaf` so `raiseWindow` from `commons/os` can be passed directly as `{ raiseWindow }` without TypeScript compilation errors. Added `getAppForLeaf` in `internals.ts`.
  9. Built production bundle `main.js` in `obsidian-property-porter` and copied runtime artifacts (`main.js`, `manifest.json`, `styles.css`) to vault directory `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter` per user selection (matching SHA-256 hashes).
  10. Renamed command from "Clear properties" to "Clear properties clipboard" in `src/main.ts`, `tests/main.test.ts`, and `README.md` to make it clear that it empties the plugin's internal copy/paste clipboard, not the active note.
- File Suggestion Architecture across the Suite:
  - Investigated user report of poor completion in `paste properties into another note`: traced to `SuggestFilesModal` using `FuzzySuggestModal<TFile>` with `file.path` (stock Obsidian fuzzy search scattered characters across directory paths without basename weighting).
  - Designed common, headless search and suggestion facility in `commons`:
    - Matching engine (`tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `searchItems`) promoted from `obsidian-file-palette` (preserves WordPrefix/WholeWord boosting, title-over-path weighting, multi-word search, noise pruning).
    - `FileSuggestModal` / `ItemSuggestModal` in `commons/modal` providing 2-line layout, highlight spans, and pluggable slots (citekeys, badges, custom rendering) to preserve custom behaviors in `perplexity-saver`, `steady-links`, and `file-palette`.
    - Added post-migration checklist items to revisit early consumers (`perplexity-saver`, `next-tab-group`) after initial migrations.
- All checks green:
  - `obsidian-commons`: `npm run check` clean (eslint 0 warnings, tsc clean, 113 tests passing).
  - `obsidian-property-porter`: `npm run build` clean (eslint 0 warnings, tsc clean, esbuild production bundle), `npm test` clean (3 test files, 143 tests passing).
  - `next-tab-group`: `node scripts/consumers.mjs check next-tab-group` PASS (lint, 386 tests, tsc, esbuild).
  - `obsidian-perplexity-saver`: `node scripts/consumers.mjs check obsidian-perplexity-saver` PASS (lint, 611 tests, tsc, esbuild).

**Decisions**
- Implement the common file/item suggester in `obsidian-commons` first, and apply it directly to `obsidian-property-porter` before moving to Phase 3 plugins (`obsidian-visible-cursor`, etc.).
- Do not touch already-migrated plugins (`next-tab-group`, `obsidian-perplexity-saver`) right now; queue them in `CHECKLIST.md` post-migration tasks.
- Keep color picker work in Phase 4.

**Next step**: Start Session 9 in `C:\Users\scott\repos\obsidian-commons`. Follow `docs/NEXT-SESSION.md`:
1. Implement `searchItems` / matching engine in `src/search/` and `FileSuggestModal` in `src/modal/` with vitest tests.
2. Adopt `FileSuggestModal` in `obsidian-property-porter/src/main.ts` and sync build to vault.
3. Continue Phase 3 with `obsidian-visible-cursor`.

**User must do**: Reload Obsidian to load the current `property-porter` plugin. Start the next session with: `Read docs/NEXT-SESSION.md and follow it.`

---

**Done** (obsidian-perplexity-saver `commons-adoption` COMMITTED & PUSHED; commons `main` COMMITTED & PUSHED; next-tab-group `commons-adoption` clean)

- Root cause investigation of Zotero lit note create/open failing to raise or unminimize Obsidian:
  1. Windows Foreground Lock: `BrowserWindow.focus()` in Electron renderer/remote process does not bypass Windows OS foreground lock when Obsidian is in the background and an external application (such as Zotero) holds foreground focus. Windows blocks background focus stealing and only flashes the taskbar icon orange, leaving the window minimized or behind other windows. Empirical testing on Scott's running instance confirmed that the Win32 Python ctypes script (`ShowWindow(hwnd, 9/5)` + `SetWindowPos(HWND_TOPMOST -> HWND_NOTOPMOST)` + Alt-key `keybd_event(0x12)` simulation + `SetForegroundWindow`) instantly unminimizes and raises Obsidian to the foreground.
  2. `focusLeafAndWindow` in `commons/workspace`: contained a short-circuit bug `if (!target || target.closed || target === getActiveWindow()) return;`. When an external HTTP request arrives from Zotero, Obsidian's internal `getActiveWindow()` already points to the main window, causing `target === getActiveWindow()` to evaluate to true and return early without invoking `options.raiseWindow`. Fixed so `options.raiseWindow?.(target, leaf)` is always invoked when provided.
  3. `raiseWindow` in `commons/os`: supplemented Electron remote `restore()`/`show()`/`focus()` with native OS-level bypasses: Win32 Python ctypes script (using 64-bit handle types `c_void_p`), `osascript` on macOS, and `wmctrl`/`xdotool` on Linux, falling back to shell `obsidian://open?vault=...` URI.
  4. Extracted tab/file opening into `commons/workspace`: added `findLeafForFile(app, fileOrPath)` and `openFileInLeaf(app, file, options)` to `commons/workspace`. Automatically searches existing editor leaves across all native windows (including deferred views), respects `preferredLeaf`, allocates new tabs via `workspace.getLeaf(newLeaf)`, awaits deferred loading, reveals the leaf, handles initial and final OS window raising, and provides `eState` and an `onReady` hook for editor positioning.
  5. `litNoteServer.ts` in `obsidian-perplexity-saver`: replaced 90 lines of duplicate tab finding, opening, and deferred leaf checks in `openFile` with a concise call to `openFileInLeaf(app, file, { preferredLeaf, raiseWindow, eState, onReady })`.
- Added post-migration technical debt task to `CHECKLIST.md` and `PLUGIN-FINDINGS.md`:
  - Python ctypes in `commons/os` / `perplexity-saver` works on Scott's desktop, but will hinder Obsidian Community Plugin approval (external runtime dependency not installed by default on Windows, heavy reviewer scrutiny on child process execution).
  - Roadmap to revisit after plugin migrations (Phases 2-4): study Obsidian CLI, inspect other external plugins (`obsidian-advanced-uri`, `obsidian-local-rest-api`), implement Windows-native PowerShell P/Invoke (100% pre-installed on Windows), or pure `obsidian://` shell protocol handlers.
- All checks and tests green:
  - `obsidian-commons`: `npm run check` (eslint 0 warnings, tsc noEmit clean, 8 test files / 111 vitest tests passing).
  - `obsidian-perplexity-saver`: `node scripts/consumers.mjs check obsidian-perplexity-saver` PASS (lint, tsc noEmit, esbuild bundle). Vitest 41 test files / 611 tests passing.
  - Production bundle verified in `obsidian-perplexity-saver`: fingerprint `__commons_foc_` present at byte offset 87402; SHA-256 matches vault link at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-perplexity-saver\main.js`.
  - User confirmed working on desktop ("That does work").

**Decisions**
- `raiseWindow` in `commons/os` uses a layered approach: first Electron `BrowserWindow.restore()`, `.show()`, `.focus()`, and `.getNativeWindowHandle()`; then OS-level bypass (Win32 Python ctypes / macOS osascript / Linux wmctrl / shell protocol URL) to reliably overcome foreground locks from background external triggers (HTTP API, Zotero, timers).
- In `focusLeafAndWindow`, `target !== getActiveWindow()` gates only internal DOM `.focus()`, while `options.raiseWindow` is always invoked so that background/minimized windows are raised by the OS regardless of whether Obsidian already believed that window was active.
- `openFileInLeaf` in `commons/workspace` provides reusable, robust tab opening across all plugins with native OS window raising, deferred leaf support, and custom `onReady` editor initialization.
- Community Plugin submission requirements for Python-free window raising are documented in `CHECKLIST.md` and deferred until the active plugin migrations (property-porter, etc.) are finished.

**Next step**: Phase 2 item 4 — property-porter migration (see `docs/NEXT-SESSION.md` Section B.4 and `docs/PLUGIN-FINDINGS.md`). Note: property-porter's vault plugin folder is a real folder, not a junction; ask the user which checkout is live before building.

**User must do**: Nothing further for perplexity-saver (it is built, tested, committed, pushed, and verified). When starting the next session, point the AI to `docs/NEXT-SESSION.md` to begin migrating `obsidian-property-porter`.

---

## 2026-10-20 - Session 6: Phase 2 – obsidian-perplexity-saver migrated onto commons (frontier)

**Done** (obsidian-perplexity-saver `commons-adoption` UNCOMMITTED; commons `main` UNCOMMITTED; next-tab-group `commons-adoption` UNCOMMITTED)

- `obsidian-perplexity-saver`: adopted `commons/workspace` (`getWindowForLeaf`, `focusLeafAndWindow`, `getMainWindow`), `commons/windows` (`setTimeoutIn`, `readClipboardIn`, `writeClipboardIn`), `commons/os` (`raiseWindow`), and `commons/modal` (`getChooser`, `setSelectedItemSafely`).
- Deleted local copies of `getWindowForLeaf`, `focusLeafAndWindow`, and the shell-out/python `focusObsidianWindow` from `src/litNote/litNoteServer.ts`. Replaced with `raiseAndFocus` which wires `raiseWindow` from `commons/os` into `focusLeafAndWindow({ raiseWindow })`.
- Fixed `restorePreviousLeaf` to focus its owning window.
- Fixed `jump.ts:87-91` `chooser.setSelectedItem(i, true)` bug with `getChooser` and `setSelectedItemSafely`.
- Eliminated bare `window.setTimeout`/`clearTimeout` and `navigator.clipboard` across all files: `main.ts`, `note-creator.ts`, `commands/sync.ts`, `commands/replace.ts`, `commands/getLitNoteLink.ts`, `commands/relink.ts`, `src/litNote/writeLitNote.ts`, `src/zotero/relinker.ts`.
- `InlineInputWidget` in `main.ts` now derives document and window from the editor view's DOM (`data.editorView.dom.ownerDocument`), eliminating bare `activeDocument` and bare window timers.
- Pinned `minAppVersion` 1.14.0, `obsidian ~1.14.4` in `manifest.json` and `package.json`. Settings tab uses 1.14 declarative settings with `setControlValue`.
- Converted vitest config to `.mts` native ESM (`import.meta.dirname`) with `commons/*` path mappings.
- Replaced deleted `focusObsidianWindow` unit tests in `tests/litNote/litNoteServer.test.ts` with delegation tests for `raiseAndFocus`. Full test suite green: 41 test files, 611 tests passing.
- Verified build and artifact: `npm run build` (eslint 0 warnings, tsc noEmit clean, esbuild production bundle). Artifact `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` rebuilt (fingerprint `__commons_foc_` verified at byte offset 85619; identical SHA-256 via vault symlink).
- Plugin `AGENTS.md` updated with `commons` shared library stanza and marked moved rules.
- Normalized line endings to LF across all edited files.
- Consumer check (`node scripts/consumers.mjs check obsidian-perplexity-saver`) PASS. Commons `npm run check` green: 102 tests.

**Decisions**
- `raiseAndFocus` delegates to `focusLeafAndWindow(app, leaf, { raiseWindow })` from `commons`, unifying window raising across platforms without python or external script shell-outs.
- Direct window-raising before user prompts (`handleCreateBatch`, `handleOpenBatch`) uses `raiseWindow(getWindowForLeaf(app.workspace.getMostRecentLeaf()) ?? window)`.

**Next step**: Phase 2 item 4 — property-porter migration (see `docs/NEXT-SESSION.md` Section B.4 and `docs/PLUGIN-FINDINGS.md`). Note: property-porter's vault plugin folder is a real folder, not a junction; ask the user which checkout is live before building.

**User must do**: Reload Obsidian and check perplexity-saver:
1. Zotero HTTP import / lit-note creation/opening raises the Obsidian window.
2. Jump modal selection (`getChooser`/`setSelectedItemSafely`).
3. Dialog sync / replace / clipboard commands in main and pop-out windows.
Changes are UNCOMMITTED on branch `commons-adoption` in `obsidian-perplexity-saver`. Commit only when requested.

---

## 2026-10-20 - Session 5: Phase 2 – commons/os raiseWindow + NTG wired (frontier)

**Done** (commons `main` UNCOMMITTED; next-tab-group `commons-adoption` UNCOMMITTED)

- `commons/os`: new module `src/os/raise-window.ts` + `index.ts`. Exports `raiseWindow(win)`. Bugs from the original fixed: window title restored in `finally`; Python/ctypes dependency eliminated (BrowserWindow.focus() via @electron/remote goes to the Electron main process, which holds the Windows foreground token — no OS shell-out needed); per-window BrowserWindow lookup raises the correct pop-out; `Buffer` type not used. `package.json` exports `./os`; `typesVersions` updated. `tests/bundle.test.ts` gets a desktop-only bundle assertion.
- Fix (same session): minimized-window raise was broken. Title-marker probe fails for throttled Chromium renderers; bounds fail at (-32000,-32000). Primary strategy is now `win.__electronRemote.getCurrentWindow()` / `win.require('@electron/remote').getCurrentWindow()` on the target window's own properties — returns that window's BrowserWindow regardless of minimized state. Title-marker scan kept as fallback for windows with no own require. 15 tests, all green. Commons `npm run check` green: 102 tests.
- NTG `main.ts`: imports `raiseWindow` from `commons/os`; `focusLeafAndWindow` wrapper passes `{ raiseWindow }`. NTG full build green: lint, 386 tests, tsc, esbuild. Artifact `C:\Users\scott\repos\next-tab-group\main.js` rebuilt (fingerprints `getBrowserWindowViaOwnContext` and `__commons_foc_` present).

**Decisions**
- No Python / no shell-out: `BrowserWindow.focus()` from the main process is the cross-platform equivalent of the Win32 foreground-lock bypass.
- `Buffer` type replaced with an inline structural type so `commons/os` stays compatible with tsconfig configs that don't include `@types/node`.
- Own-context lookup (`win.require`) is the primary strategy because it works for minimized windows; the title-marker scan is a fallback.

**Manually verified**: minimized main window surfaces on Collect tabs. No further manual check needed for this item.

**Next step**: Phase 2 item 3 — perplexity-saver adoption (branch `commons-adoption` in that repo; check the vault junction first per PLUGIN-FINDINGS). One plugin per sitting.


## 2026-10-20 - Session 4: next-tab-group residual cleanup (Phase 1b), awaiting manual check

**Done** (next-tab-group `commons-adoption`, UNCOMMITTED; commons unchanged)

- Main-window comparisons now use the model's `isMainWindow` or a passed-in window; bare timers/frames and DOM/focus globals in `main.ts`, `collect-tabs-modal.ts`, and `diagnostics.ts` use the owning window; `getMainWindow` returns `Window | undefined` with safe callers (no `{} as Window`); the `focusLeafAndWindow` doc no longer claims OS-level focus.
- NTG `eslint.config.mjs` bans bare `document`/`window`/`navigator`/`localStorage` and bare window timers/frames in `main.ts` and `src/**`; `tests/architecture-guardrails.test.ts` has a static guard (no exceptions) proven to fail on a mutant. Diagnostics heartbeat deliberately uses the explicitly resolved main window and logs `Diagnostics unavailable: main window could not be resolved` when none exists.
- Verified: NTG `npm run build` (lint, 386 tests, tsc, esbuild) and `npm run test:typecheck`. Artifact `C:\Users\scott\repos\next-tab-group\main.js` (built 15:58, identical SHA-256 through the vault junction, fingerprint present). +8 tests; six failed before the fixes.

**Still open**: manual Obsidian smoke test (also: modal focus and timers with the main window hidden, diagnostics visibility); `raiseWindow` from `commons/os` (Phase 2); other plugins' pins, recency, and settings checks; NTG `main.ts` extraction only if a second plugin needs it. Instructions for the next session: `docs/NEXT-SESSION.md`.
## 2026-10-20 - Session 3: native-compatible Vite/Vitest configs

**Done**

- Replaced config-level `__dirname` with `import.meta.dirname`. CommonJS-package configs now use explicit `.mts` extensions; already-ESM commons and multi-properties retain `.ts`. Fixed the template, file-palette, incremental-search, multi-properties, perplexity-saver, property-porter, steady-links, visible-cursor (both Vite and Vitest), and page-color-prop. Commons and next-tab-group include the earlier fixes; next-tab-group's tsconfig filename references are now corrected too.
- Updated direct filename references and retained config typechecking after renames. No dependency, plugin-runtime, vault-link, or production-artifact changes; existing unrelated work remains untouched. All changes remain uncommitted.
- Verified native config loading and aliases (multi-properties uses native Node import because its installed Vite is older). Lint and typechecks passed in the affected repositories; multi-properties has no lint script, so its edited config was linted directly. Unit tests passed: commons 86, file-palette 73, incremental-search 344, multi-properties 31 (1 skipped), perplexity-saver 617, property-porter 142, steady-links 1222, visible-cursor 139, page-color-prop 76. Next-tab-group's earlier build passed 378 tests; lint and test typecheck passed again after its filename-reference updates. The template's unchanged test glob matches no files, so `test:run` exits 1 for no tests; its native loader, lint, and typecheck pass. No native-loader warnings appeared in those runs.

**Not run**: browser/E2E checks and production builds (test/build-config-only edits do not change the runtime bundle). Phase 1's real-Obsidian smoke test remains pending; this config fix does not satisfy it.

**Next step**: review/commit only when requested; continue the Phase 1 manual gate below. No Obsidian reload is required for these config changes.

## 2026-10-20 - Session 2: next-tab-group Phase 1 code complete, awaiting manual check (Kilo, kilo-auto/frontier)

**Done** (next-tab-group `commons-adoption`, after checkpoint `a4ef814`; UNCOMMITTED)

- `TabGroupInfo`/`TabInfo`/`WindowInfo` built from `buildTabGroups`/`buildTabEntries`/`buildWindowEntries` (plugin keeps labels and recency-then-label sorting); `LeafRecency` replaces `leafLastActive`/`pruneLeafLastActive`/`compareRecency`; `TabGroup.direction` replaces `relativePosition`/`getTabGroupRect`; active-tab colors use `forEachWindow` (main, existing and later pop-outs, close, unload).
- `main.ts` has no `iterateAllLeaves`/`iterateRootLeaves`/`getContainer()`/`.detached` code (two doc comments mention the names). 28 NTG tests that duplicated commons coverage were removed after equivalent commons tests were added; delegation guardrails kept. Plugin AGENTS rule 12 rewritten.
- Commons additions (record): `getWindowContainerEl(leaf)` in `internals.ts`; type-only generics `TabEntry<G>`/`WindowEntry<G>`/`NavigationModel<G>` and builder return types preserving a decorated group type; `MockPlugin.onunload()`/`unload()` in the test kit; guardrail now forbids `.getContainer` outside `internals.ts`; +15 commons tests.
- Verified: commons `npm run check` (86 tests), NTG `npm run build` (lint, 378 tests, tsc, esbuild). Artifact `C:\Users\scott\repos\next-tab-group\main.js` (built 15:00, identical SHA-256 through the vault junction, fingerprint `commons/forEachWindow: setup failed` present).

**Decisions / surprises**

- commons marks every window holding a main-area leaf as main, where NTG marked only the first; one dedupe test fixture needed `rootSplit` set.
- Red/green: against the old code the new tests failed 56; some characterization tests were green before.

**Not yet routed to commons (outside the Phase 1 exit; candidates for follow-up)**: bare `window`/`document` in NTG `main.ts` (`startDiagnostics`, `getMainWindow` fallback, `getWindowLabel`, `renderGridRow`, `buildWindowLabels`, dedupe `winInfo.window === window`), the same in `collect-tabs-modal.ts`, `window.setTimeout` and `(this as any).chooser` in `NavigationSuggestModal`, `rotateTabGroups` split-tree walk, `group.containerEl` highlight reads. The doc comment above `relativeDirection` in `src/geometry/geometry.ts` has corrupted `\t`/`\r` characters.

**Next step**: user manual check, then commit commons and NTG changes and merge `commons-adoption` into `master` (plain git) only when asked.

**User must do**: reload Obsidian and check: active-tab color on the main window, a pop-out opened later, and a pop-out restored at startup; close a pop-out; disable the plugin and confirm colors clear everywhere; popout focus; collect tabs; switch window (labels and pop-out numbering); dedupe confirmation direction text in a real split layout. Commons and NTG changes are uncommitted.
## 2026-10-20 - Session 1: bootstrap + next-tab-group adoption started (Kilo, kilo-auto/frontier)

**Done**

- Created `obsidian-commons` (this repo) from the template's tooling; package `commons`; LF policy.
- Extracted from next-tab-group into commons: navigation model, window resolution, recency, focus, popout closing, tab-strip neighbor (`commons/workspace`); modal chooser helpers and fuzzy highlight (`commons/modal`); picker search (`commons/search`); ring/geometry (`commons/geometry`); mock + `FakeWorkspace` (`commons/testing`). New: `forEachWindow`/owner-window timers/clipboard (`commons/windows`, pattern from incremental-search's `hookDocument`), `src/internals.ts`.
- Bug fixes baked in: `isSidebarLeaf` no longer true when root and split are both undefined; `getMainWindow` never returns `{}`; leaves with no window are never bucketed under `undefined`; `closePopoutWindowIfEmpty` returns whether it closed; CSS prefix parameterized (commons has no `ntg-` strings); stray `\n` in a comment of `modal.ts` removed.
- 71 commons tests (model, windows, recency, modal, geometry, guardrails, bundle) all green; lint and tsc clean.
- next-tab-group, branch `commons-adoption` (NOT committed, NOT merged): `file:` dependency, tsconfig `paths`, pure helpers and 13 internals delegated, modal/search shims, 3 guardrail tests adjusted. Full check green (lint, 372 tests, tsc, esbuild).
- Global rule added (`Rule: Obsidian shared library (commons)`), applied with chezmoi to Kilo/Delta/Gemini copies.
- Docs, IDE pointer files, `.kilo/command/commons-session.md`, workspace file, `scripts/consumers.mjs`.

**Decisions / surprises**

- `file:` mode works (junction; esbuild bundles commons TS) but requires the `obsidian` `paths` mapping in the plugin tsconfig, otherwise duplicate `obsidian` types break compilation. Written into MIGRATING and the global rule.
- npm crashed (`Cannot read properties of null (reading 'edgesOut')`) with vitest 4 + `@vitest/coverage-v8` + `@types/node ^20`; fixed with vitest 5 and `@types/node ^22`.
- `link-hover-highlight` locally is not a git repo.
- next-tab-group IS the vault-linked checkout (junction `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` -> `C:\Users\scott\repos\next-tab-group`), so the rebuilt `C:\Users\scott\repos\next-tab-group\main.js` (13:43) is what Obsidian loads on next reload, from the uncommitted `commons-adoption` branch.
- Pinning `obsidian ~1.14.4` exposed a real bug: 1.14 removed per-control `onChange` in declarative settings, so NTG's active-tab color settings no longer re-applied; fixed with `setControlValue` + test, and the check added to PLUGIN-FINDINGS for the other plugins.

**Next step (Phase 1, in order)**: see CHECKLIST "Phase 1": resolve vault-linked checkout and manual popout check; build groups/tabs/windows from commons builders; adopt `LeafRecency`; `forEachWindow` for active-tab colors; shared mock; AGENTS stanza; 1.14 settings; merge.

**User must do**: reload Obsidian and try next-tab-group: popout focus, collect tabs, switch window, and changing the active-tab colors in settings. The GitHub repo was created private at the user's choice; revisit public vs private when consumer CI needs it (Phase 5). commons is committed and pushed (private repo https://github.com/notuntoward/obsidian-commons, branch `main`). next-tab-group changes are still UNCOMMITTED on branch `commons-adoption`; commit them only when the user asks.
