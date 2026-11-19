# Checklist

Tick items as they are done (`[x]`), add items as you discover them, and add a
dated line under the item when something non-obvious happened. Details and
rationale: `PLAN.md`. Per-plugin bug lists: `PLUGIN-FINDINGS.md`.

## Phase 0 - bootstrap

- [x] Shared opt-in modal appearance (`applyModalAppearance`), documented in `modal-appearance.md`: revised after feedback to follow Steady Links' plain, readable forms rather than tinted panels, side stripes, title icons or standard-key hints. Saver time/note-decision/author-format frames and Property Porter titles share the standard; existing conflict/selection/scroll/focus/keyboard styles remain consumer-owned. Timestamp labels/controls align on desktop and stack when narrow, with accessible format guidance. See the latest HANDOFF entry for current validation; real Obsidian main/pop-out smoke check remains manual (2026-11-15).

- [x] Centralize File Palette's native file-type registry lookup (2026-11-15).
  - Export `getRegisteredViewType(app, extension)` from `commons/workspace`; only `internals.ts` accesses `app.viewRegistry`. Preserve live, case-normalized lookup and distinguish unregistered extensions (`undefined`) from unavailable/incompatible registries (`null`, logged). File Palette adopts the adapter while retaining hidden-file listing, opening policy, read-only rendering and path styling. Seven failing-first registry cases and an expanded private-API guardrail pass; commons check/368 tests, File Palette 186 tests, configured consumer production build and fresh adapter fingerprint pass. No dependencies, tags or other consumers changed; included in companion commits on `commons-adoption` under the user's commit-and-push authorization.

- [x] Make the global/commons/consumer/template instruction hierarchy task-scoped (2026-11-15).
  - Cache exact instructions and unchanged validation; conditionally load detailed regression guides, keep short safety indexes, and give docs/publication-only work text checks instead of application/consumer builds. Keep branch, identity, literal-message, hooks and remote-tip safeguards. Source/API changes still check affected consumers once. See the newest HANDOFF entry.

- [x] Complete Saver's unfocused adjusted-target marker and explicit clipboard fallback; freeze screenshot playback identity/time across asynchronous capture (2026-11-14).
  - The native CodeMirror marker uses the insertion resolver and pending capture anchor without editing Markdown, moving the cursor or scrolling/unfolding the note. Missing, Reading, read-only and ambiguous editors copy instead with explanatory feedback; saved images are preserved if the target disappears. Capture links/filenames retain the frame's video/time, never transcript selection or later playback. Report post-edit errors without copying a potential duplicate. Current validation: commons check/361 tests; both consumer production builds; Saver 1,350 units and targeted Chromium marker/focus/240/320/700px toolbar check; Visible Cursor 163 units and all 27 browser tests. Both fresh root bundles verified. READMEs and active commons API/migration/workflow docs match the code; see the newest HANDOFF entry for artifact paths and remaining real-Obsidian checks. This completed follow-up supersedes the earlier insertion phases' uncommitted status when their companion commits are published.

- [x] Correct Saver's fallback placement and unify timestamp/image command-button behavior, including ordinary Markdown notes (2026-11-14).
  - Replace document-end fallback with initial notes-area and adjacent-list placement, never crossing a later heading or stealing sub-items. Use explicit literature-note category only for the generated source preamble; no callout/quote or category is required for ordinary notes. Commands/video/transcript buttons resolve the same valid associated selection, otherwise playback; offer a separate current-playback insertion command and show the resolved video-button time. Screenshot commands/camera/menu retain one capture path and frame timestamp. Saver check/1,319 units, Chromium actual-toolbar fit at 240/320/700px with a long selected time, and fresh root fingerprints pass. Commons API/source unchanged; Saver and these tracking changes remain uncommitted on `commons-adoption`. Reload Saver for real Obsidian/pop-out confirmation.

- [x] Share the editor line flash as `commons/flash` and make Saver's timestamp/screenshot inserts land safely (2026-11-14).
  - Move Visible Cursor's line flash (modes, setting ranges, labels, formatters, CSS injection) into `commons/flash` `flashEditorLine`; Visible Cursor now calls it, and its `flashRenderer` copy and CSS are removed. Saver's insert resolver never splits text: list item → next sibling below its sub-items, paragraph → after it, heading → first under it. The initial document-end fallback was superseded by the local/initial-area placement above. Inserts report adjustments and flash the inserted line (new declarative flash settings). Initial validation: commons check/361 tests, both consumer checks, Saver check/1,290 tests and both root artifacts (`commons-flash-line`). See the completed follow-up above for current validation; real-Obsidian behavior remains manual.

- [x] Restore Saver viewing sessions from timestamp links, including their pane combination and geometry (2026-11-14).
  - Add targeted `capturePaneArrangement`/`restorePaneArrangement` in commons, with native percentage/sidebar adapters confined to internals; preserve unrelated sibling space and use public split/pop-out creation. Saver remembers the last full configuration per note/video, uses its initial default only without a saved session, and retains existing open arrangements. Clarify picker/settings/docs, keep command IDs, preserve explicit timestamp playback and transcript-only audio without repurposing another note's player. Saver full build/1,257 units, commons full check/356 tests and fresh root fingerprints pass. Both original checkouts remain on `commons-adoption`; Saver is committed and pushed as `4a9627b`, and commons source/tracking changes are included in this companion commit under the same commit/push request. Reload Saver for actual Obsidian/pop-out geometry confirmation. Already-closed pre-update sessions have no recoverable geometry.

- [x] Offer one-action Saver media cleanup while keeping a closed literature note closed (2026-11-14).
  - Add **Video: close player and transcript** to the command palette/hotkeys and both existing More menus; reuse Note-only cleanup without reopening a missing note. Preserve progress, unrelated media, defaults and the transcript X's single-pane behavior. Failing-first command/main/second-document/closed-note regressions, Saver production build/1,246 units, commons check/350 tests and Chromium narrow-toolbar fit pass. Fresh root artifact verified (mtime `2026-11-14T17:15:59.430Z`). Both original repositories remain on `commons-adoption`, this follow-up uncommitted/unpushed; commons source/API unchanged. Reload Saver for real Obsidian/pop-out confirmation.

Commit checkpoint (2026-11-14): Saver's one-action media cleanup is committed as `eba6ac4` on `commons-adoption`, superseding its uncommitted status above. No push; commons has tracking-document changes only. Existing validation and artifact verification remain valid for unchanged source.

- [x] Make Saver's saved video resumption explicit through the existing Play control (2026-11-14).
  - Reopen paused at zero; temporary **Play...** opens native **Resume at … / Start from beginning**, then returns to icon-only playback. Picture/Space/K/attached transcript Play share the choice; timestamp/timeline navigation overrides it. Keep unchosen bookmarks on closure/workspace bookkeeping and preserve live audio/video handoffs. Failing-first main/second-document/bookmark/retargeting tests, Saver production build/1,240 units, commons check/350 tests and actual-view Chromium 240/320/700px fit pass. Fresh root fingerprint verified (mtime `2026-11-14T09:23:20.338Z`). Both original checkouts stay on `commons-adoption`, uncommitted/unpushed; no commons source/API or user-data changes. Reload Saver; actual Obsidian/focused-pop-out playback remains manual.

- [x] Offer an automatic warning/redownload popup for untimed or invalid video transcripts (2026-11-14).
  - Saver checks file-open, activation, late metadata and restored active notes, then offers **Transcript timing needs repair / Redownload transcript / Cancel**, once per source per plugin session. Remove the obsolete timing opt-in; good native/acoustic caches remain quiet. Accepted redownload restores native caption bounds/offsets, preserves other sections and retains explicit mismatch/cancellation/edit gates. The user rejected an added button; it and its CSS/browser changes are removed. Failing-first opening/consent/redownload/main/pop-out regressions, Saver production build/1,232 units, commons check/350 tests and fresh root fingerprints pass (mtime `2026-11-14T09:03:04.902Z`). Both checkouts remain on `commons-adoption`, uncommitted/unpushed; no user notes or settings changed. Reload Saver and reopen the bad note for actual Obsidian confirmation.

- [x] Always preserve native JSON3 timing when Zotero creates video literature notes (2026-11-14).
  - Removed Saver's legacy block-download branch and obsolete storage selector/server plumbing: a saved block preference was still discarding offsets in newly created notes. Existing formats remain readable; consent-based Get timings and Cancel/Replace transcript remain intact. Actual reported-video replay reproduces the bad note's 120 blocks/186 approximate starts and proves the fixed downloader matches every one of the good note's 209 sentence times, with zero approximate starts. Permanent writer/downloader regressions fail before the fix. Saver production build/1,221 units, commons check/350 tests and fresh root artifact fingerprint pass (mtime `2026-11-14T08:46:23.506Z`). Both original checkouts stay on `commons-adoption` (Saver base `d3f1181`, commons base `42bf76f`), uncommitted/unpushed. No commons source/API, dependencies or user notes changed. Reload Saver; actual Zotero/Obsidian creation remains manual.

Publication checkpoint (2026-11-14): Saver's native transcript creation, automatic warning/redownload popup and explicit video resumption above are committed and pushed as `cf0c121` on `commons-adoption`, superseding their uncommitted/unpushed status. Commons source/API is unchanged; these tracking documents record the publication under the same commit/push authorization. No tags or releases; real Obsidian/pop-out confirmation still requires a reload.

Commit checkpoint (2026-11-13): Saver's sentence-start precheck, result-mode feedback and readable paragraphs below are now committed together as `f0bc037` on `commons-adoption`, superseding their earlier uncommitted status. No push; commons has tracking-document changes only.

Multilingual fallback checkpoint (2026-11-13): the language metadata, safe paragraph fallback and unspaced sentence/timing fixes below are committed as Saver `5872f9c` on `commons-adoption`, superseding their earlier uncommitted status. No push; commons source/API remains unchanged.

Reading-control checkpoint (2026-11-13): both approved Saver UI passes below are committed as `7ef59fb` on the original checkout's `commons-adoption`, superseding their earlier uncommitted status. Saver's tree is clean; no push. Existing build/1,188 units/17 Chromium checks and commons check/350 tests remain valid for unchanged source; commons has tracking-document changes only.

- [x] Refine Saver's quiet reading, stable sentence capture and persistent shared-first keyboard help (2026-11-13).
  - Plain paragraphs without inline timestamps/moving sentence shading; a subtle playing-paragraph gutter marker and stable selected-time insert/copy actions. Default-on Follow video, explicit manual suspension and independent Show playing passage; counts/timing under Transcript details. Destination-labeled placement, plugin-session warning deduplication and chrome/body/multiple-pane search routing reuse commons helpers. Direct video timestamp actions, explicit 10s transport, up/down transcript navigation and persistent actual-binding help preserve shared commands; saved capture preference now applies only to the camera. Failing-first main/pop-out/keyboard regressions plus actual-view Chromium catch an 18px flex-collapsed help panel and stale loaded-video fixture; readable height and horizontal/vertical fit now verified at 240/320/700px. Saver production build/1,188 units, 17 Chromium checks, commons check/350 tests and fresh root artifact fingerprints pass (mtime `2026-11-14T04:13:38.547Z`). Both original checkouts remain on `commons-adoption` (Saver base `5ad832c`, commons base `e748659`), uncommitted/unpushed; commons source/API and user data unchanged. Reload Saver; real Obsidian/focused-pop-out confirmation remains manual.

- [x] Simplify Saver's transcript formats and group video/reading controls by task (2026-11-13).
  - Three formats: default Paragraphs, Sentences and Captions; saved timing is automatic, legacy states migrate, and Compare/permanent success status disappear. Direct chrome/orientation icons, native More menus, conditional close/playback controls and explicit Resume following preserve reading position and shortcuts. Video groups transport, adjacent unit-aware navigation, capture and view actions; speed always displays. Saver production build/1,178 units, 17 Chromium checks (actual views at 240/320/700px with long durations), commons check/350 tests and fresh root artifact fingerprint pass. Both original checkouts remain on `commons-adoption` (Saver base `5ad832c`, commons base `e748659`), current changes uncommitted/unpushed. Commons source/API and user data unchanged; reload Saver, with actual Obsidian/real pop-out confirmation still manual.

- [x] Archive Saver's WhisperX/Jev experiments and integrate a single native JSON3 transcript pipeline (2026-11-13).
  - Published `archive/whisperx-sentence-alignment` at `5872f9c` and renamed/published `archive/jev-sentence-alignment` at `4cb0849`. Committed TypeScript JSON3 download/native timing, safe legacy refresh/migration and helper removal as `5ad832c` on authorized `feature/json3-transcripts`, then fast-forwarded the original checkout's `commons-adoption` to it. Captions, sentences and readable paragraphs share the same data; missing native starts stay approximate. Retain opt-in preferences, hotkeys, old notes/acoustic caches and the unused ignored environment. Live Wolfers check: 596 captions, 3,158 words, 209/209 native sentence starts and 24 paragraphs. Integrated Saver build/1,169 units/seven Chromium checks, commons check/350 tests and fresh root artifact fingerprint pass. Commons source/API unchanged; only the archives were pushed, not the new integration/tracking commits. Both checkouts on adoption; reload Saver, with actual Obsidian/pop-out confirmation still manual.

- [x] Saver safely groups non-English/unknown transcripts without English topic heuristics (2026-11-13).
  - Preserve actual selected/translated caption language as hidden section metadata, without changing timing fingerprints or guessing older notes' language. Confirmed English retains topic grouping; others use length balancing, with character targets for Chinese/Japanese, whole-caption fallback when sentence boundaries are unavailable, and a deduplicated warning. Fix unspaced sentence/caption mapping and mark starts inside indivisible timing tokens approximate. Failing-first regressions, actual before/after character-length check, Saver production build/1,162 units/seven Chromium checks and commons check/350 tests pass; fresh root artifact verified. Both original checkouts remain on `commons-adoption` (Saver base `f0bc037`, commons base `3eeef26`), current changes uncommitted/unpushed. No commons source/API, dependencies or user notes changed. Reload Saver; real Obsidian/pop-out confirmation remains manual.

- [x] Saver offers local readable paragraphs while retaining sentence-level timing and controls (2026-11-13).
  - Optional **Readable paragraphs** format works without alignment setup, downloads or note writes. Complete English sentences are grouped using lexical-cohesion valleys, modest discourse cues and globally balanced readable lengths; no inferred acoustic silence. Inline sentence timestamps/search/filtering/navigation remain intact, saved timings are reused when enabled, and untimed interior starts are marked approximate. Read-only Wolfers check preserves all 209 timed sentences in 24 paragraphs of 104-154 words, about 16 ms. Saver production build, 1,144 units, seven Chromium checks and commons check/350 tests pass; fresh root artifact verified. Both checkouts on `commons-adoption`, uncommitted/unpushed; no library API/source changes. Real Obsidian/pop-out confirmation remains manual; topic boundaries are heuristic and the unrelated freeze remains unresolved.

- [x] Saver switches completed sentence timing to its result mode and reports the actual engine (2026-11-13).
  - Successful fresh/cached/migrated timings select **Word-timed sentences** in matching panels only, after validating the saved cache, without seeking. Ordinary reloads, cancellation, failure and unavailable timings do not force a mode. Removed the unconditional WhisperX startup claim; final feedback distinguishes native-only work from acoustic inference. Saver production build, 1,136 units, ten Python tests, six Chromium checks and commons check/350 tests pass; fresh root artifact verified. Both checkouts on `commons-adoption`, uncommitted/unpushed; no note writes or commons API/source changes. Real Obsidian/pop-out confirmation remains manual; the user's particular past run cannot be diagnosed from the old generic notice alone.

- [x] Saver checks native punctuation-derived sentence starts and only aligns missing starts acoustically (2026-11-13).
  - Supersedes the earlier missing-internal-word fallback criterion. Pass first-word indices from the existing sentence segmenter, recomputing after explicit caption replacement; do not mark a known sentence start approximate because an internal word is unmatched. Read-only Wolfers replay: 596 captions / 3,158 words / 58 missing native internal offsets, but 209/209 native sentence starts; actual helper, TypeScript validation and compact round trip pass with audio/model execution blocked. Saver production build, 1,131 units, ten Python tests, six Chromium checks and commons check/350 tests pass; fresh root artifact verified. Both checkouts on `commons-adoption`, changes uncommitted/unpushed; no library API/source changes or note writes. Actual Obsidian/listening/pop-out confirmation remains manual; unrelated freeze unresolved.

- [x] Integrate Saver's one-download/local-caption-decoding fix from its authorized experiment (published 2026-11-13).
  - Reported FFmpeg code decodes to intermittent YouTube HTTP 403, not alignment failure. Replace per-caption remote downloads with one yt-dlp audio download and strictly bounded local decoding; disclose full-audio download in consent. Full real-video acoustic run plus TypeScript/compact validation passes in 95.86 seconds; exact-sample local seek probe, nine Python tests, Saver build/1,129 units and commons check/350 tests pass. Integrated and pushed as `6eb472a` on `commons-adoption`; no library API changes. Old note untouched; actual Obsidian overwrite remains manual.

- [x] Integrate Saver's caption boundary/mismatch recovery from its authorized experiment (published 2026-11-13).
  - Seven native offsets in the reported video tied the next caption start; inclusive native bounds and integer-millisecond arithmetic fix the rejection without allowing overruns. A separate 3,142/3,158-word discrepancy now offers **Cancel** or explicit **Replace transcript**, preserving other content and leaving old text intact on timing failure. Covers unrecognized formats and same-count wording changes too. Integrated and pushed as `6eb472a` on `commons-adoption`; Saver build/1,129 units/nine Python/six Chromium tests and commons check/350 tests pass after integration. Real-video acoustic execution and compact storage passed; actual Obsidian overwrite/persistence remains manual. No note changed during testing.

- [x] Integrate Saver's compact in-transcript timing storage from its authorized experiment (published 2026-11-13).
  - Existing link titles hold relative word offsets and one section fingerprint comment; new results avoid timing frontmatter. **Compact saved timings** migrates matching old caches offline, verifies the body copy before removing only `whisperx_transcript`, and preserves unrelated note data. The 11,328-word fixture adds one line and less than eight bytes per word. Integrated and pushed as `6eb472a` on `commons-adoption`, with the experimental branch retained. Saver build/1,129 units/nine Python/six Chromium tests, commons check/350 tests and fresh artifact fingerprint pass. Actual Obsidian migration/rendering remains manual. This is not a proven fix for the freeze below.

- [ ] Identify and reproduce Saver's reported hard Properties freeze (2026-11-13).
  - Preserved/pushed experiments (Saver `372b654`, commons `b1c95d1`), then removed Jev code as `19e90d9` on Saver's authorized `experiment/transcript-properties-freeze`. Existing-cache display and fresh timing runs with/without retained Jev data all stayed responsive; isolated native Properties also did not hang. Tested pre-attached heartbeat/stack watcher captured a synthetic loop but no real freeze. Cleanup is now integrated and published through Saver `6eb472a` on `commons-adoption`; this does not establish a freeze fix. Root cause remains unproven.

- [x] Saver uses native YouTube word offsets first, with caption-bounded WhisperX only for missing internal timing and note-owned offline caches (2026-11-13).
  - Supersedes broad-window acoustic localization. Live full GARCH lecture: 11,327/11,328 native word starts, 1,902 exact caption anchors, zero caption-boundary violations, and one 1.84-second fallback interval; one uncertain word remains flagged. Version-2 caches invalidate old broad results; **Time words**, **Word-timed sentences** and **Compare** retain the original text and interface. Saver build/1,121 units/five Python/six Chromium tests, commons check/350 tests, real-output TypeScript cache validation/578 sentence rows and fresh artifact fingerprint pass. Actual Obsidian/listening/persistence checks remain manual; no commons source/API changes or publication, both repositories on `commons-adoption`.

- [x] Saver has an opt-in, reversible Jev transcript sentence/paragraph experiment with note-owned offline probability caches (2026-11-13).
  - Saver-only implementation `4cb0849`, integrated from `experiment/jev-transcript-boundaries` into `commons-adoption`, with viewport-anchor follow-up `590f7e3`; no commons source/API changes or publication. Explicit consent and native secret storage, bounded per-word classification, per-batch persistence/resume and source fingerprint invalidation. Existing panel adds punctuation/Jev sentence and original/Jev paragraph comparison with preserved source position and offline thresholds. Saver production build/1,109 units/six focused Chromium tests, commons check/350 tests and fresh artifact fingerprints pass. No live model-quality or actual Obsidian/pop-out result yet; disable to abandon without changing captions, and record a trial verdict in the note.

- [x] Consolidate newer non-automation consumer work onto commons-adoption and require branch-aware completion (2026-11-10).
  - Audit commons plus all ten consumers. Fast-forward/push Property Porter conflict-ui (12 commits, plus one unpublished adoption commit) and Visible Cursor adaptive outline (2 commits), then safely delete those topics locally/remotely. Create adoption in commons and template; preserve main/master and exclude CI/dependency automation. PLAN D4 previously allowed main/risk branches and completion lacked integration ancestry checks. AGENTS now requires adoption preflight, explicit push destination and merge-back before topic completion. Property Porter build/290 units, Visible Cursor build/175 units/27 Chromium tests, commons check/345 tests and both live bundle fingerprints pass. All original checkouts left on adoption; see HANDOFF for per-repository audit and limitations.

- [x] Saver transcript-only workspaces support background audio without opening a video pane (2026-11-10).
  - User-selected background playback: transport/speed/timestamp commands, row playback and timestamp clicks share a transcript-owned YouTubeEmbed, with highlighting/following and no focus/layout changes. Video/audio handoff preserves time, speed and play intent; note-only/close/unload stop and remember audio. Zoom/capture require a visible player. Reuse commons plumbing and shared note insertion/marker helpers; no library API/source changes. Initial failing regression, 973 Saver units, nine Chromium layout/focus checks, consumer production build/artifact fingerprint and commons check/345 tests pass. Audible playback and real pop-outs still need manual confirmation after reload; no new commits or pushes.

- [x] Saver combines opening/changing/closing video layouts into a remembered workspace picker; cycling only visits visible associated panes (2026-11-10).
  - Preferred media layout first when closed (default note + video); current layout first when open. Note-only preserves the preference and playback recall. Existing cycle IDs/hotkeys retained, with hidden tabs/collapsed sidebars skipped and no implicit opens. Transcript-only never creates a video pane; workspace transcripts remain tied to their note. Native placement defaults, unrelated media and cross-window focus preserved. Initial failing regressions, Saver lint/typecheck/955 units, eight Chromium checks, consumer production build/artifact fingerprints and commons check/345 tests pass. Real native picker/pop-out validation remains manual after reload; no new commits or pushes.

- [x] Saver focus indicator is limited to video/transcript panes and their associated literature note while media is visible (2026-11-10).
  - Unrelated notes and notes with only hidden/background media remain unmarked. Layout/active-tab changes clear stale marks; note/player/transcript focus, embedded-player focus and pop-outs retain one indicator. Reuse commons file-key/sidebar helpers, with no library source/API changes. Six failing-before regressions, Saver lint/typecheck/930 units, eight Chromium layout/focus tests, consumer production build/artifact fingerprint and commons check/345 tests pass. Reload for actual Obsidian and real pop-out confirmation.

- [x] Saver emphasizes the reached footnote source line for two seconds (2026-11-10).
  - Theme highlight plus accent edge, no layout change or animation. CodeMirror decorations clear on edits; repeated jumps restart an owner-window cleanup timer, cancelled on editor destruction. Failing-first destination assertion, main/second-document lifecycle coverage, 924 Saver units, targeted Chromium appearance/reduced-motion check, consumer production build/artifact fingerprint and commons check (345 tests) pass. Real Obsidian/main-pop-out visual check remains manual after reload.
  - Follow-up: live probe finds fully transparent highlight background despite loaded decoration/CSS. Replace normal text-highlight color with 24% accent mixed into primary background; scoped priority defeats competing editor backgrounds. Failing-first transparent-theme light/dark Chromium tests, Saver production build/924 units and commons check/345 tests pass. Reload for actual Obsidian confirmation.

- [x] Saver native footnote markers navigate to definitions; Direct 8.15 unwraps confirmed redundant citation labels (2026-11-10).
  - Ctrl/Cmd-click uses the clicked editor's Obsidian footnote cache and rejects stale coordinates; plain Live Preview navigation leaves the editing line alone. URL, Zotero and literature-note definitions share the same target. Commons handles per-document registration; second-document and source-global regressions cover pop-outs. Keep native Reading view/hover behavior and existing notes unchanged.
  - Saver production build, 921 unit tests, userscript syntax and commons check (345 tests) pass; fresh Main vault-linked bundle fingerprint verified. Reload Saver and install Direct 8.15; actual Obsidian/pop-out navigation and Tampermonkey export remain manual checks.

- [x] Saver Direct userscript 8.14 restores named citation labels mis-exported as multiline display math, preventing broken tables and swallowed footnotes (2026-11-09).
  - Confirm the bracketed label against structured answer data and require a following native footnote; preserve original math/code. Failing-first table regression, preservation coverage, Saver lint/typecheck and 911 units pass. Fresh live capture retains four turns and 18/16/6/15 sources. Repair the attached existing note's one damaged row without changing its 55 source definitions; actual Obsidian Reading/PDF interaction still needs manual confirmation.

- [x] Saver Direct userscript 8.13 fixes export processing errors and stuck busy cleanup from an undeclared blob registry (2026-11-09).
  - Initialize its private Map before hooks. Whole-script regression fails before the fix and covers successful copying, failed-read native fallback, busy reset and retry without injecting a test registry. Saver lint/typecheck, 909 units and script syntax check pass; clean-page live repeated exports capture the four current turns and unlock. Install 8.13 and reload; real Tampermonkey clipboard delivery remains manual. No plugin bundle or commons API/source changes.

- [x] Saver Direct userscript 8.12 restores the polished one-click export controls without Complexity (2026-11-09).
  - Port the Obsidian icon, purple hover, theme-aware button/toasts and responsive composer placement. Automate native Markdown selection; retain manual export and verified session capture. Guard duplicate clicks, navigation, failures and stalled exports; coalesce layout/theme updates and reinject removed controls.
  - Thirteen toolbar/lifecycle regressions; Saver production build and 908 units, commons check and 345 tests pass. Live repeated one-click/manual session exports preserve all three prompts/responses and 18/16/6 sources; wide/narrow and light/dark checked with a stubbed clipboard bridge. Update Tampermonkey to 8.12; real clipboard/import confirmation remains manual. No commons API/source, dependency or vault-link changes.

- [x] Saver Direct userscript 8.11 restores full prompts omitted by native `/session/` Markdown exports without Complexity (2026-11-09).
  - Bounded known-prop React ancestry retrieves all queries even with earlier turns unmounted. Verify native response text, numbered citations, every source URL and turn ordering; preserve native download and clipboard on failure. Native named-reference citations may add verified footnotes. Existing `/search/` behavior remains unchanged.
  - Failing-first regressions and importer coverage; Saver full build/check and 895 tests, commons check and 345 tests pass. Final live native export with one mounted prompt captures all three full prompts/responses and 18/16/6 sources using a stubbed clipboard bridge. Update Tampermonkey to 8.11 and manually confirm import; no commons API/source, dependency or vault-link changes.

- [x] Visible Cursor block gets an adaptive 1px black/white outline only when local contrast degrades relative to the plain editor (2026-11-09).
  - Supersedes the always-on inset outline below. User-approved hysteresis above contrast 1, three background samples, transparent fills/layers, owner-document sampling, style/theme invalidation and opt-in diagnostics without note contents. Consumer production build (175 units), 27 Chromium tests and commons check (345) pass; fresh Main vault-linked artifact verified. Original purple highlight and real pop-out still need live confirmation.
  - Initial version: 1px inset outline in the theme's normal text color, retaining fill and measured geometry over colored highlights.
  - Failing-first light/dark browser regressions cover seven simulated highlight backgrounds; bar/thinbar transitions clear the outline. Consumer production build (lint, 149 units, typecheck), 21 browser tests and commons check (345) pass. Verify the fresh bundle through the unchanged Main vault link; real Obsidian/pop-out visual confirmation remains manual. No commons source/API changes.

- [x] Saver Show YouTube captions setting defaults off, controls on-picture captions independently of transcript panel and applies to open/new/restored viewers (2026-11-07).
  - Live off/on module probes succeed; failing-first readiness/setting/reload/bounded-API-event tests, owner-window timer cleanup, full Saver units (871), browser (12), production build/fingerprints and commons check (345) pass. No freeze-frame or paused-overlay fix yet; final settings UI needs live confirmation.
  - Correct late caption startup after original retry exhausted: explicit unchanged requests reapply, reported starts/resumes trigger bounded 250/1000/3000ms retries, and preference changes cancel stale timers. Simulated late visibility regression fails before fix; Saver full units (875), build/fingerprint and commons check (345) pass. User confirms captions stay off after reload/startup/resume in live Obsidian; real pop-out not checked.

- [x] Saver timestamp/camera toolbar destination setting defaults to Insert into note; right-click offers copy/insert and area/whole-picture choices (2026-11-07).
  - Shift-click selects whole picture without changing destination; reuse tracked note insertion and keep explicit commands unchanged. Failing-first setting/routing/menu/owner-document regressions, full Saver units (862), Chromium (12), lint/typecheck, vault-linked production bundle fingerprints and commons check (345) pass. README updated; live Obsidian/pop-out confirmation remains manual.

- [x] Saver Layout menu reduced to Show pane tabs and navigation plus Toggle transcript below / beside video (2026-11-07).
  - Exact menu-shape regression fails before fix; full Saver units (852), production build/fingerprint and commons check (345) pass. Sidebar default and bound legacy shortcuts remain unchanged.

- [x] Saver command audit: unified transcript visibility/orientation toggles, labeled Layout menu, bound-only legacy aliases, real right-sidebar placement and native window-button overlap fix (2026-11-07).
  - Add optional side to commons `isSidebarLeaf`; existing two-argument behavior unchanged. Failing-first sidebar/command/restored-orientation/corner regressions, Saver full units (852), browser (12), production build and commons check (345) pass. Verify fresh bundle and CSS through the unchanged Main vault link; live main/pop-out smoke check remains manual.

- [x] Saver hides only the video pane's lower native navigation row, preserving top tabs/window controls and a zero-height-cost 2px focus accent at the pane top (2026-11-07).
  - Failing-first Chromium header/geometry regression plus embedded-player focus coverage; Saver unit (841)/browser (11), production build/deployed CSS and commons check (345) pass.

- [x] Saver hides redundant singleton transcript tab/navigation chrome while retaining native panes, multi-tab/stacked/top-window controls and an explicit restore-menu option; reduces native video padding and control gaps (2026-11-07).
  - Failing-first Chromium tests cover single/multi-tab restoration, divider visibility, focus-line anchoring and the installed native 32px bottom-padding override. Preserve control height/seek hit area; add toolbar close with viewer focus. Saver unit (841)/browser (10), production bundle/CSS verification and commons check (345) pass.

- [x] Saver laptop transcript layout: saved default plus sidebar/below/beside move menu and commands, compact toolbar, on-demand search/help, and height-fitting 16:9 video (2026-11-07).
  - Preserve per-note session placement, formatting/filter preference and search recall; cancel on leaving without focus theft. Failing-first search/move and measured video-overflow regressions, main/pop-out coverage, Saver full unit (839)/browser (9), production build/artifacts and commons check (345) pass. No commons API/source changes.

- [x] Saver transcript focus accent aligns to native note/video header baseline using theme header height, without resizing its labeled format button or moving controls (2026-11-07).
  - Failing-before-fix Chromium alignment test covers 1152x768, 32/40/48px headers, sidebar/normal panes, hints, scrolling, toggle and layout stability; full Saver unit (828)/browser (7), production build/artifacts and commons check (345) pass.

- [x] Fix Saver focus headers for native leaf wrappers and embedded-player focus; Ctrl+Home/End navigate transcript edges; shared `searchRepeatAction` keeps Emacs empty-search recall in sync with Incremental Search (2026-11-07).
  - Failing-before-fix native-wrapper Chromium, iframe-focus and main/pop-out keyboard regressions; commons check (345), Saver unit (828)/browser (6), Incremental Search unit (530)/browser (24), both configured production builds and fresh vault-linked bundle fingerprints pass.

- [x] Saver picture/capture area stays 16:9 in tall panes; timestamp/snipped/whole-picture insertions preserve sibling-bullet hierarchy; playback chunks use shading only; optional default-on 2px focus header line reuses commons per-window registration (2026-11-07).
  - Six list regressions fail before the fix; 820 Saver unit tests, five Chromium geometry/style checks, production bundle fingerprint and 339 commons tests pass. Real Obsidian capture and fullscreen/pop-out focus visibility still need manual confirmation.

- [x] Saver's transcript show/toggle/go-to/search/cycle paths share commons reveal/activation/control focus, synchronize the exact playing or paused position, and open missing cycle parts; opt-in sidebar DOM focus preserves the editor-navigation default (2026-11-07).
  - Regression coverage includes stale editor activeLeaf, delayed focus races, pop-out owner frames/closure, missing panels/transcripts, unrelated notes, follow-off navigation and error reporting. No vault links or settings changed.

- [x] Saver's default-on Collapse transcript on open setting uses guarded native editor/Reading folds via `commons/workspace`; preserves other folds and stops after opening, with metadata/render retries and pop-out timer cleanup (2026-11-06; 331 commons tests/check, 768 Saver tests and vault-linked production build/fingerprint verification)
  - Correct creation/restored-tab lifecycle gaps: first activation/deferred-view initialization, programmatic editor loads, and a post-cursor-placement Zotero folding callback; regression tests cover the previously missed paths (2026-11-06).

- [x] Optional Steady Links / Saver keyboard link handshake via `commons/links`: eligible plain Enter and native follow-link commands route timestamp links without a second keymap; native fallback/restoration, checks and owner-document protocol covered (2026-11-06)

- [x] Saver video opening/paused seeks do not request playback; timestamp clicks explicitly play; configurable viewer timestamp copies default to `- <timestamp link>: ` with native cursor placement after the suffix (2026-11-06; 754 Saver tests, build, 315 commons tests/checks and user-confirmed live playback/paste/format switching)

- [x] Transcript directional commands start search from focused rows/toolbar controls before repeat presses navigate; optional Incremental Search bindings appear in hints when Saver commands are unassigned (2026-11-06; main/pop-out, standalone/shared command and restart regressions)

- [x] Perplexity Saver owns standalone Transcript search: Forward Emacs / Reverse Emacs commands and hints; Incremental Search is optional, not a dependency (2026-11-06; absent-plugin/main/pop-out command regressions, 740 Saver tests, 315 commons tests, three Chromium tests and original vault-linked production build pass)

- [x] Incremental Search's existing Forward Emacs / Reverse Emacs commands navigate a focused Perplexity Saver transcript search using their current assigned shortcuts; shared cross-bundle DOM dispatch, live Emacs binding hints and receiver cleanup (2026-11-06; 315 commons tests, 738 Saver tests, 530 Incremental Search tests, 27 Chromium checks and both vault-linked production builds pass)

- [x] Perplexity Saver transcript search accepts a match without playback and restores full-row browsing; Emacs/Obsidian exit modes and Always/On demand/Off highlight policy shared with Incremental Search, with all-words/phrase preferences (2026-11-06; failing-before-fix regressions, 311 commons tests, 731 Saver tests, 528 Incremental Search tests, 27 Chromium tests and both configured production builds pass)

- [x] Incremental Search blur dismissal preserves the clicked editor selection instead of committing the pending match; keyboard acceptance/cancellation unchanged (2026-10-31; eight failing-before-fix interface/mode/pop-out regressions, 528 consumer unit tests, 24 Chromium tests and full required checks pass)

- [x] Incremental Search command display names changed to Forward Emacs and Reverse Emacs without changing IDs, assigned hotkeys or mode availability (2026-10-31; README updated, 35 command tests and production build pass)

- [x] Incremental Search navigation uses native command bindings; Emacs hints display assigned shortcuts, Obsidian hints display Enter/Shift+Enter, and common F3 aliases stay unadvertised (2026-10-31; commons native hotkey-label helper, 501 consumer unit tests, 24 Chromium tests and full checks pass)

- [x] Incremental Search popup interface and exclusive implementation removed; saved popup preferences migrate to Compact, preserving other settings (2026-10-31; README updated, migration regressions, 493 unit tests, 24 Chromium tests and full required checks pass)

- [x] Restore direct main publication without a PR-only status prerequisite; retain attribution hooks and add pinned-policy checks for every pushed commit (2026-10-31; 24 policy regressions and full commons check pass)

- [x] Incremental Search settings have compact labels, full-width descriptions, reduced padding and narrow-panel stacking without changing saved values or visibility rules (2026-10-31; failing-before-fix regressions, 506 unit tests, 24 Chromium tests and required checks pass)

- [x] Incremental Search bar has 8px default icon/text separation, measured for empty placeholder and populated input without narrow-pane overlap (2026-10-31; failing-before-fix browser regression, 21 native-CSS Chromium tests and required checks pass)

- [x] Incremental Search hint typography matches File Palette's small footer text and medium-weight keys, with theme spacing and computed-style browser comparisons (2026-10-31; 21 native-CSS Chromium tests and required full checks pass)

- [x] Incremental Search bar suppresses Obsidian's CSS-generated magnifying glass, retaining only scan-search; populated/empty inputs and untouched native-reference icon covered by Chromium regressions (2026-10-31; failing-before-fix test, 21 native-CSS browser tests and full required checks pass)

- [x] Incremental Search 3b rounded bar, scan-search icon and mode-aware footer; Popup honors the renamed Search keyboard behavior and retains Emacs aliases, while Obsidian Enter/Shift+Enter always search forward/backward (2026-10-31; 506 unit tests, 21 Chromium tests including installed native CSS, full checks and vault-linked bundle verified; Compact stays simple; live Obsidian/pop-out smoke check remains manual)

- [x] Incremental Search Ctrl/Cmd+G uniformly cancels Compact, Obsidian-style bar and Popup before document shortcut interception, using the owning window and existing Markdown/PDF cancellation paths (2026-10-30; nine regressions, 496 unit tests, 13 Chromium tests, full checks and vault-linked production artifact verified; live Obsidian/pop-out smoke check remains manual)

- [x] Incremental Search visible-link filtering no longer depends on cached external URLs; current-text CommonMark/wiki parsing, visible-text wildcard matching and source-offset highlights preserve bare wikilinks (2026-10-30; 110 added tests, 487 total unit tests, 13 Chromium tests, full checks and vault-linked production artifact verified; no commons API change)

- [x] Incremental Search optional Obsidian-style bar and grouped conditional settings, preserving the existing search controllers; consumer-only change, no commons API addition (2026-10-30; 377 unit tests, 13 Chromium tests, production artifact verified through the unchanged Main vault link)
  - 2026-10-30: Corrected native outer-column/inner-row structure after screenshot feedback; input dimensions and horizontal controls now match a reference bar under installed Obsidian CSS. Added muted IS identification and native-layout regressions; full checks and vault-linked build verified.

- [x] File Palette filename/folder match highlighting fixed in the consumer renderer, reusing existing commons ranges and Obsidian rendering; no commons API change (2026-10-27)

- [x] Opt-in main-body Page Up/Down scrolling in `commons/modal`, adopted in Property Porter's property editor/conflict dialog; preserves focus, suggestions, native editors and nested scrolling (2026-10-27)

- [x] Shared vertical property-name rows adopted in Property Porter include/exclude filters and File Palette Search properties; actual tag values retain pills, Page Color Prop retains compact property/operator/value rules (2026-10-26)

- [x] Shared property-row picker appearance, theme-width isolation, full-width File Palette settings editor, and compact responsive Page Color Prop rule condition (2026-10-26; Chromium layout checks at 680px/360px plus consumer regressions)

- [x] Repo `obsidian-commons`, package `commons`, LF policy (`.gitattributes`, `core.autocrlf=input` locally)
- [x] Tooling: tsconfig (bundler, strict), eslint (bare window/document/navigator banned), vitest 5 + jsdom, prettier, CI workflow (no repo pre-push hook: the global hooks in `~/.config/kilo/hooks` stay active for commit-msg checks, so run `npm run check` before pushing)
  - 2026-10-20: Vite/Vitest configs made native-loader compatible across the template and local plugin checkouts (`import.meta.dirname`, explicit `.mts` for CommonJS packages); see HANDOFF Session 3 for checks and the template's empty test suite.
- [x] `src/internals.ts` (single home of undocumented Obsidian access)
- [x] `commons/workspace`: model, recency, focus, popout closing, neighbor in strip, `findLeafForFile`, `openFileInLeaf`
- [x] `commons/windows`: `forEachWindow`, `onEachDocument`, owner-window timers/clipboard
- [x] `commons/modal`, `commons/search`, `commons/geometry` extracted from next-tab-group (CSS prefix is now a parameter)
- [x] `commons/testing`: `FakeWorkspace` + mock extracted from next-tab-group
- [x] Shared property value formatting/emptiness helpers and one provenance-count merge implementation; pure `commons/properties/values` entry point avoids importing UI into parsers (2026-10-26)
- [x] DRY/dead-code audit of all ten configured consumers; shared picker/highlight/key-hint adoption, repeated-loop cleanup, dead-widget removal, and owner-window fixes verified per consumer (2026-10-26; details and remaining color fallback differences in HANDOFF)
- [x] Guardrail test (internals-only private fields, leaf-only detach, no layout APIs, `setSelectedItem` signature, no bare window globals) - proven to fail on violations
- [x] Bundle test (every entry bundles with `obsidian` external and no node/electron code)
- [x] `scripts/consumers.mjs` + `consumers.json`
- [x] Consumer discovery uses `scripts/consumers.json`; `scripts/consumers.mjs` is operations-only
- [x] Docs: ARCHITECTURE, PLAN, CHECKLIST, MIGRATING, PLUGIN-FINDINGS, IDE-SETUP, HANDOFF
- [x] Global rule `Rule: Obsidian shared library (commons)` in chezmoi source, applied to Kilo/Delta/Gemini
- [x] IDE/harness config files in the repo (see IDE-SETUP.md)
- [x] GitHub repo created (private) and pushed: https://github.com/notuntoward/obsidian-commons (2026-10-20). Consumers cannot install it by tag from CI until a token is available or it is made public (Phase 5)

## Phase 1 - next-tab-group (reference consumer)

Branch `commons-adoption` in `../next-tab-group`.

- [x] `commons` as `file:` dependency; tsconfig `paths` for `obsidian`
- [x] `ringOrder`, `cyclicNeighbor`, `windowScreenRect`, `Rect`, `neighborInTabStrip` come from commons (re-exported from `main.ts` so tests are unchanged)
- [x] `src/utils/modal.ts`, `src/utils/search.ts` are shims over commons (passing the `ntg` CSS prefix)
- [x] Delegated to commons: `focusLeafAndWindow`, `isLeafAttached`, `getMainWindow`, `isMainLeaf`, `getWindowForLeaf`, `getActiveLeafInFocusedWindow`, `isSidebarLeaf`, `getEditorLeafLocations`, `getOpenWindows`, `getLeafFileKey`, `getLeafId`, `getTabGroupRect`, `closePopoutWindowIfEmpty`
- [x] NTG guardrails updated (popout close guards and leaf-scan count now live in commons)
- [x] Full check green: lint + 372 tests + tsc + esbuild (2026-10-20, after the 1.14 pin and shared mock)
- [x] Vault-linked checkout resolved: `C:\Users\scott\obsidian\Main\.obsidian\plugins\next-tab-group` is a junction to `C:\Users\scott\repos\next-tab-group`; `main.js` rebuilt there 2026-10-20 13:43 (fingerprint `setControlValue` present)
- [x] Manual check in Obsidian (user; also main/popout/later popout/restored popout colors, disable-plugin color cleanup, window labels, dedupe direction text): reload, then popout focus, collect tabs, switch window, change the active-tab color settings (they must re-apply live)
- [x] Build `TabGroupInfo`/`TabInfo`/`WindowInfo` from `buildTabGroups`/`buildTabEntries`/`buildWindowEntries` (plugin keeps labels, `describeWindow`, sorting by label)
- [x] Replace `leafLastActive` Map and `pruneLeafLastActive` with `LeafRecency` (NTG `main.ts` now has zero `iterateAllLeaves`)
- [x] Replace `getTabGroupRect`/`relativePosition` text with `TabGroup.direction`
- [x] `applyActiveTabColors` window loop via `forEachWindow` (covers pop-outs opened later and cleans on close)
- [x] `tests/mocks/obsidian.ts` is now a re-export of `commons/testing/obsidian-mock`
- [x] Removed the remaining private `TargetHighlighter` copy; switch/collect/dedupe modals import commons directly, with a delegation guardrail (2026-10-26)
- [x] Drop NTG tests that duplicate commons tests (28 removed after the equivalent commons tests were added; delegation guardrails kept)
- [x] NTG `AGENTS.md`: commons stanza added and moved rules marked (further trimming of moved rules after the model builders are adopted)
- [x] `manifest.json` `minAppVersion` 1.14.0, `obsidian` `~1.14.4`; adapted settings tab to the 1.14 declarative-settings types and `setControlValue` (1.14 removed per-control `onChange`: the active-tab color settings had stopped re-applying)
- [ ] `versions.json` entry for the next NTG release (only when releasing)
- [ ] Commit the remaining `commons-adoption` work (checkpoint `a4ef814` exists; Session 2 work is uncommitted) and merge into `master` (plain git) when the manual check passed

## Phase 1b - residual findings from PLUGIN-FINDINGS (Cross-cutting, next-tab-group)

Source-checked 2026-10-23. Items marked done are verified; open items are the work still owed. Line numbers are approximate.

- [x] Main-window identity via commons `isMain` (commons + NTG model)
- [x] NTG: replaced remaining bare `window`/`activeWindow` main-window comparisons (`main.ts` ~965, ~1002, ~1935, ~2396; `collect-tabs-modal.ts` ~66, ~916) with the model's `isMainWindow`/passed-in window
- [x] Recency via `LeafRecency` (NTG)
- [ ] Recency in the other plugins (perplexity-saver `ViewTracker`, others): phase 2-3
- [x] Owner-window timer/frame helpers and commons lint ban
- [x] NTG: bare `window.setTimeout`/frames moved to owner-window helpers (`main.ts` ~202, ~2659; `collect-tabs-modal.ts` ~556-558, ~694-695), plus the commons-style bare-global lint ban and static guardrail test now in NTG
- [x] NTG on `minAppVersion` 1.14.0 and `obsidian ~1.14.4`
- [ ] Same pin in every other plugin (`latest` and old `minAppVersion` remain): phase 2-3
- [x] NTG active-tab colors via `forEachWindow`
- [x] NTG: remaining bare globals in diagnostics (`main.ts` ~202-281) and collect-tabs modal DOM/focus (~293, ~566, ~626, ~640)
- [x] NTG declarative settings via `setControlValue` and `SettingDefinitionItem[]`
- [ ] incremental-search and visible-cursor: check for dead per-control `onChange`
- [x] NTG vault-linked artifact built and verified
- [ ] Manual Obsidian smoke test (see Phase 1)
- [x] `getMainWindow` `{}` fallback fixed in commons
- [x] NTG `getMainWindow` no longer synthesizes `{} as Window`; callers handle a missing window, with a test
- [x] NTG: `focusLeafAndWindow` comment no longer claims OS-level focus (still open: pass `raiseWindow` once `commons/os` exists, Phase 2)
- [ ] NTG `main.ts` size (2,890 lines): extract rotate/collect/dedupe/diagnostics only if a second plugin needs them (see "Candidates for later modules")
## Phase 2 - perplexity-saver, property-porter, OS module

- [x] `commons/os`: port `focusObsidianWindow` from perplexity-saver (`src/litNote/litNoteServer.ts:457-696`) as `raiseWindow(win)`; fix: restore window title in `finally`, Win32 `argtypes`/`restype` for 64-bit handles, per-popout raise on macOS/Linux, avoid the Python dependency if a native route exists; desktop-only, own sub-path, tests with stubbed Electron
  - 2026-10-20: Ported as `src/os/raise-window.ts`; Python/ctypes dropped in favour of `BrowserWindow.focus()` via `@electron/remote` (main-process call bypasses Windows foreground lock); title restored in `finally`; per-window BrowserWindow lookup raises the correct pop-out; 15 tests; `package.json` exports `./os`; bundle test verifies no static node/electron requires.
  - 2026-10-20: Fixed minimized-window raise: title-marker probe fails for throttled minimized renderers and bounds fail at -32000,-32000; primary strategy is now `win.__electronRemote.getCurrentWindow()` / `win.require('@electron/remote').getCurrentWindow()` on the target window's own properties, which works regardless of minimized state. Manually verified: minimized main window pops up on Collect.
  - 2026-10-21: Fixed OS-level focus when Obsidian is in background: `BrowserWindow.focus()` alone does NOT bypass Windows Foreground Lock when invoked while an external app (Zotero) is active. Reinstated the native bypass (Win32 Python ctypes with 64-bit `c_void_p`, macOS osascript, Linux wmctrl, shell open URL fallback). Fixed short-circuit in `focusLeafAndWindow` so `raiseWindow` runs even when `target === getActiveWindow()`.
  - 2026-10-22: Eliminated external Python runtime dependency in favor of Windows-native PowerShell P/Invoke script (-EncodedCommand base64). Dedicated desktop attachment via SetThreadDesktop on a worker thread prevents Win32 error 170. Fast window search using GetProcessesByName("Obsidian") replaces per-window process resolution. WinRaise checks foreground state in a polling loop and validates SetForegroundWindow return to prevent false-negative exit codes. Avoids setAlwaysOnTop toggles in Electron path that caused DWM to flash and bury the window. Verified across all 10 consumers.
- [x] `commons/os`: `captureElementImage(el, region?)` - PNG (optionally of a sub-rectangle) of an element's on-screen pixels (including cross-origin iframes) via the owning window's `webContents.capturePage`, rect scaled by `getZoomFactor()`; `resolveBrowserWindow(win)` exported and shared with `raiseWindow`
  - 2026-11-06: Added for the perplexity-saver YouTube viewer screenshot; 6 tests in `tests/capture.test.ts` (own-context, pop-out title marker, zoom scaling, no Electron, zero size, empty/throwing capture). Only perplexity-saver imports `commons/os`; its consumer check passes.
- [x] `commons/workspace`: `isInCollapsedSidebar(app, leaf)` for "is this sidebar panel on screen" checks (perplexity-saver transcript toggle), plus `isSidebarCollapsed`/`setSidebarCollapsed(app, side, ...)`; mock `leftSplit`/`rightSplit` carry `collapsed`
- [x] `commons/search`: `matchAllWords(text, query)` - literal, case-insensitive, any-order word match returning merged highlight ranges for `renderHighlightedText`, or null
  - 2026-11-06: Added for the perplexity-saver transcript panel search; tests in `tests/search.test.ts`; commons check 297 tests green; all 10 consumers pass.
- [x] next-tab-group passes `raiseWindow` to `focusLeafAndWindow`
  - 2026-10-20: `main.ts` imports `raiseWindow` from `commons/os`; wrapper passes `{ raiseWindow }` option; NTG build green (lint, 386 tests, tsc, esbuild); `raiseWindow`/`__commons_foc_` present in `C:\Users\scott\repos\next-tab-group\main.js`.
- [x] perplexity-saver: adopt commons (delete the copied `getWindowForLeaf`/`focusLeafAndWindow`), `restorePreviousLeaf` focuses its window, safe `setSelectedItem` in `jump.ts`, owner-window timers/clipboard, then 1.14 settings
  - 2026-10-20: Adopted `commons/workspace` (`getWindowForLeaf`, `focusLeafAndWindow`, `getMainWindow`), `commons/windows` (`setTimeoutIn`, `readClipboardIn`, `writeClipboardIn`), `commons/os` (`raiseWindow`), `commons/modal` (`getChooser`, `setSelectedItemSafely`). Replaced copied `focusObsidianWindow` shell-outs with `raiseAndFocus` / `raiseWindow`. Fixed `restorePreviousLeaf` window focus, `InlineInputWidget` editor document/window, and bare timers in `getLitNoteLink`, `relink`, `writeLitNote`, `relinker`. Pinned `minAppVersion` 1.14.0, `obsidian ~1.14.4`. Build clean (lint, 611 tests, tsc, esbuild). Artifact `C:\Users\scott\repos\obsidian-perplexity-saver\main.js` rebuilt (fingerprint `__commons_foc_` present; identical SHA-256 via vault symlink).
- [x] property-porter: delete its stripped model copy, use commons model; replace `utils/modal.ts` with `commons/modal` (fixes `setSelectedItem(i, true)`), then 1.14 settings
  - 2026-10-21: Adopted `commons/workspace` (`buildNavigationModel`), `commons/modal` (`getChooser`, `setSelectedItemSafely`, `registerEmacsMotionKeys`, `renderHighlightedText`, `FileSuggestModal`), and `commons/windows` (`setTimeoutIn`, `ownerWindow`). Replaced stripped copy of `getEditorLeafLocations` and navigation model. Replaced buggy `chooser.setSelectedItem(i, true)` with `commons/modal`'s safe, single-index implementation and added safety test. Replaced bare modal focus timer (`main.ts:695`) with `setTimeoutIn(ownerWindow(contentEl) ?? window, ...)`. Replaced naive `SuggestFilesModal` with `commons/modal` `FileSuggestModal` backed by `commons/search` (`searchItems`/`searchFiles`, `tokenize`, `classifyLiteral`, `alignFuzzyRanges`, `pruneShortRuns`) with multi-token matching, basename-over-path prioritization, and noise reduction. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Build clean (lint, 144 tests, tsc, esbuild). Artifacts (`main.js`, `manifest.json`, `styles.css`) verified and copied to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-property-porter`.
  - 2026-10-24: Added opt-in literal substring mode and a 20-result cap for **Copy properties from another note**. This skips per-keystroke fuzzy scoring and full-result sorting; aliases remain searchable from the per-modal search index.

## Phase 3 - other plugins (see PLUGIN-FINDINGS.md for each)

- [x] obsidian-visible-cursor
  - 2026-10-21: Adopted commons on branch `commons-adoption`. Fixed bare `window.getSelection()` via `ownerWindow(view.dom)?.getSelection()`. Replaced main-window-only click fence with `forEachWindow` registering mouse/pointer/drag/scroll listeners on all present and future windows with automatic cleanup on window close and plugin unload. Replaced `getActiveLeafInFocusedWindow` fallback with `commons/workspace` `getActiveLeafInFocusedWindow`. Added owner-window timer dispatch to `FlashScheduler` (`scheduleCallback`/`scheduleReset`) and `FlashRenderer`. Fixed hex/rgb parser for 3/4-digit, 6/8-digit, and decimal/percentage RGB. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Verified declarative settings. 148 tests passing across 11 test files. Verified runtime artifact `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-visible-cursor\main.js` (matching SHA-256 via vault junction).
- [x] obsidian-incremental-search
  - 2026-10-22: Adopted commons on branch `commons-adoption`. Replaced bare document/window calls in `session.ts`, `modal.ts`, `colors.ts`, `adaptive-highlight.ts`, `pdf-view-adapter.ts`, and `pdf-match-controller.ts` with owner-window/owner-document equivalents and `commons/windows` `forEachWindow`, `ownerWindow`, `setTimeoutIn`, `requestFrameIn`. Guarded remembered interacted leaf against detachment (`isLeafDetached`) and ensured owning-window focus via `focusLeafAndWindow`. Scoped cross-window blur in `widget.ts` (`isAnotherWindowActive`). Added defensive `iterateAllLeaves` function check to `getEditorLeafLocations` in commons. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Full check clean: lint 0 warnings, tsc clean, esbuild clean, 357 unit tests passing across 15 test files. Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-incremental-search\main.js` via vault symlink (SHA-256 `396ee05c0691276f7e65d7f49b11984da9a115ef4a962f4d4bb8b86a504974c1`).
- [x] obsidian-multi-tab (vault link: symlink in Test vault `C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab`)
  - 2026-10-22: Removed OBSIDIAN_TEST_VAULT_PATH env var requirement and dead scripts on master. Ported test suite from Jest to Vitest. Adopted commons on branch `commons-adoption`. Replaced bare document listeners with `commons/windows` `forEachWindow` for main and popout windows. Replaced failing `leaf.view.containerEl.closest('.workspace-tab-header')` with `commons/workspace` `getTabHeaderEl`. Replaced direct `leaf.parent.children` access with `commons/workspace` `getGroupChildren` for shift-select. Scoped window tab commands using `buildNavigationModel` and `getTabsInWindow`. Fixed drop handler to safely parse JSON and open files sequentially. Added Meta key (Mac) support alongside Ctrl for tab selection. Added `AGENTS.md` with commons stanza and Test vault junction workflow. Full check clean: 24 Vitest unit tests passing across 6 test files, tsc type check clean, production build clean. Runtime artifact verified at `C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab\main.js`. Pushed `commons-adoption` branch to origin.
- [x] obsidian-file-palette
  - 2026-10-21: Adopted commons on branch `commons-adoption`. Delegated search tokenization, literal classification, fuzzy range alignment, and range merging to `commons/search`. Scoped link copy actions to the modal's owning window via `writeClipboardIn` on `ownerWindow(...)`. Targeted file-explorer leaves within the active window (ignoring detached leaves) and focused via `focusLeafAndWindow`. Replaced bare navigation timers with `setTimeoutIn` and timer cancellation on close. Hardened `window-close` listener to check both document and window equality. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Build clean (lint, 131 tests across 2 suites, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` via vault junction (matching SHA-256 `fc006aae6d0f2f0ffa69ca7eea71efdc20395e768433343c4c5e8c4a89f4b9fd`).
  - 2026-10-22: Fixed `:` file explorer reveal bug ("The obsidian file navigator is not available"). Added `revealInFileExplorer` and internal plugin access `getFileExplorerPlugin` in `commons/workspace` to support native `app.internalPlugins` reveal when leaf views are deferred/unrevealed. Hardened `focusLeafAndWindow` with safe `setActiveLeaf` checking. Added regression tests in both `commons` (`tests/workspace.test.ts`) and `obsidian-file-palette` (`tests/commonsAdoption.test.ts`). Build clean (lint, 134 tests across 2 suites, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js` (matching SHA-256 `45b63799d71ec050a17865986020a81f58f133dd4d8c4acef518c2a3dad21fec`).
  - 2026-10-24: Shift+Enter's notice for disabled outside-vault file creation now names both required settings and the exact Settings location. File Palette tests (134) and configured build check pass; rebuilt runtime artifact at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`.
  - 2026-10-24: Enforced **Browse outside vault** across path resolution, parent navigation, external listing/open/link/system actions, and location capabilities; external creation now requires both browsing and **Allow creating files outside vault**. File Palette tests (137) and configured build check pass; rebuilt runtime artifact at `C:\Users\scott\obsidian\Main\.obsidian\plugins\file-palette\main.js`.
  - 2026-10-24: At the vault root with external browsing disabled, `..` is offered as an explicit blocked parent action and both selecting it and empty-search Backspace show the setting notice without leaving the vault. Added regression; File Palette tests (138) and build pass.
  - 2026-10-24: Shortened the disabled external-creation notice and set its duration to 8 seconds. File Palette tests and build check pass; see HANDOFF.
  - 2026-10-24: Shortened the outside-vault browsing-disabled notice and set its duration to 8 seconds. Tests verify both text and duration; rebuilt artifact; see HANDOFF.
  - 2026-10-24: Both notices now explicitly say the named setting is what blocks the action; tests assert the setting-specific explanation.
  - 2026-11-12 integration: All ten consumer checks passed after shared navigation consolidation. Live main-window and real pop-out tests cover one-handler geometric paging through 1,101 rows, fixed scrollbar range, native inherited keys, nested rename, and scope restoration. Saver's plain Home/End selects filtered transcript edges without media actions; Ctrl+Home/End remains native in search. The pre-refactor snapshots were committed separately; navigation changes are committed on `commons-adoption`. See HANDOFF for commits, test counts and verified artifact paths.
  - 2026-11-12: The paging child scope preserves the parent modal scope's native tab-focus container via a guarded `internals.ts` adapter, so replacing the active scope does not drop Obsidian's focus trap. Regression tests cover main and simulated pop-out documents, unavailable internals, and modal close/reopen.
  - 2026-11-12: Supersedes the incremental attempt below: render the full directory with `limit = 0` for a stable scrollbar and native End. Opt in to `commons/modal` geometric suggestion paging via a child scope before open, so native paging cannot advance first; native Home/End, arrows, Enter and Ctrl+N/P remain inherited. Retain `registerEmacsMotionKeys` for its other bindings but remove its duplicate Ctrl+N/P registrations. Mixed-height and simulated pop-out tests cover the new path; real Obsidian/pop-out validation is tracked in HANDOFF.
  - 2026-11-12 (superseded): Large folders can be paged past the 100-suggestion limit. Obsidian's chooser already owns PageUp/PageDown/Home/End in its window-capture scope, so the plugin's duplicate key handler was removed. The first 100 entries render as before and the rest append through the chooser's incremental `addSuggestion` (exposed as optional `ChooserLike.addSuggestion` in `commons/modal`) when the selection nears the end or the list scrolls near the bottom; End appends every remaining batch before selecting the true last item. A second same-window capture listener re-applies the paging keys with visible-row geometry, fixing PageDown stalls caused by Obsidian measuring a page from the selected row's height. Commons check 345, consumer check and 172 File Palette tests pass; live CDP verification on a 1009-file copy of `lit_notes` in Obsidian 1.15.1 reaches the final item, while blocking the listener reproduces the native one-row crawl. Artifact rebuilt.
- [x] obsidian-steady-links
  - 2026-10-21: Adopted commons on branch `commons-adoption`. Fixed `FileSuggest.ts` and `suggestionLogic.ts` bare document queries by scoping container searches to `inputEl.ownerDocument`. Fixed `EditLinkModal.ts` bare `document.activeElement` and clipboard using `ownerWindow(contentEl)` and `commons/windows` `readClipboardIn`. Replaced bare timers and animation frames in `main.ts` (`restoreCursorAfterModalClose`, `writeLinkToClipboard`, `handleNewLinkCreation`) and `linkSyntaxHider.ts` (`LivePreviewSyncPlugin`, cursor correction, `BodyClassPlugin` ownerDocument body class toggling) with owner-window `setTimeoutIn` / `requestFrameIn` and `readClipboardIn` / `writeClipboardIn`. Replaced uncontained `app.workspace.iterateAllLeaves` in `main.ts:applySyntaxHiderSetting` with `commons/workspace` `getEditorLeafLocations`. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Build clean (lint, 1228 tests across 26 suites, tsc, esbuild). Runtime artifact verified at `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-steady-links\main.js` via vault symlink (matching SHA-256).
- [x] page-color-prop
  - 2026-10-21: Adopted commons on branch `commons-adoption`. Fixed theme-class switching on `<body>` in `computeColorFromThemeVarsForTheme` and `readThemeCssVar` with `try...finally`. Fixed `openColorPickerAtElement` with style restoration in `finally` and owner-window animation frames via `requestFrameIn(ownerWindow(input) ?? window)`. Expanded `ColorMath.hexToRgb` to validate hex strings (3/4/6/8-digit and functional rgb) and reject invalid inputs. Replaced undocumented tab-header access with `commons/internals` `getTabHeaderEl(leaf)`. Replaced single-document styling/observers in `main.ts` and `link-decorator.ts` with `forEachWindow` and `getOpenWindows` so pop-out windows and floating overlays are styled and cleaned up properly. Implemented declarative settings `getControlValue` and `setControlValue` on `PageColorPropSettingTab` for `notifyOnMultipleMatches`. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. 84 tests passing across 4 test files. Built production bundle and copied distribution artifacts (`main.js`, `manifest.json`, `styles.css`) to vault folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\page-color-prop` (matching SHA-256).
- [x] ~~link-hover-highlight~~ (folder deleted; no longer a consumer of commons)
- [x] `obsidian-plugin-template`: wire commons (dependency, tsconfig `paths`, vitest alias, AGENTS stanza, 1.14 settings); drop the PR-oriented branch-protection step if desired
  - 2026-10-22: Wired commons into `obsidian-plugin-template` via `node scripts/consumers.mjs use-local obsidian-plugin-template`. Pinned `minAppVersion: 1.14.0`, `obsidian: ~1.14.4`. Configured tsconfig `moduleResolution: bundler` with `paths: { "obsidian": ["./node_modules/obsidian"] }`. Converted vitest config to `.mts` native ESM with `environment: 'jsdom'`, aliasing `obsidian` to `tests/__mocks__/obsidian.ts` which re-exports `commons/testing/obsidian-mock`. Added constructible `App`, `TFolder`, and `getSettingDefinitions` stubs to commons mock. Implemented Obsidian 1.14 declarative settings example in `src/main.ts` (`TemplateSettingTab` with `getSettingDefinitions` and `setControlValue`). Added regression unit tests in `tests/main.test.ts`. Full check green: lint 0 warnings, tsc clean, production bundle clean, vitest 2 tests passing (`node scripts/consumers.mjs check obsidian-plugin-template` PASS). Committed on `main` (`e9043ff`).

## Phase 4 - commons/color

- [x] Implemented file page color resolution and styling in `commons/color` (`src/color/page-color.ts`, `src/color/index.ts`): `getFilePageColor`, `applyFilePageColor`, `clearFilePageColor` with frontmatter, `page-color-prop` live plugin (`getFileColor` and `linkDecorator`), and settings fallbacks.
- [x] Share page-color rule matching with Page Color Prop: list Contains matches any selected entry, Exact matches the complete unordered list, and numeric Exact compares numeric values.
- [x] Align the settings fallback with Page Color Prop's lowest-rule priority and normalized inline/frontmatter tags; respect disabled UI-label coloring. Page Color Prop uses the same shared tag preparation. Preserve the live-color and direct-frontmatter paths when enabled. Failing-first regressions, commons check (374 tests), and the Page Color Prop, File Palette, Property Porter, and Perplexity Saver builds and unit tests pass (2026-11-15).
- [x] Integrated `commons/color` into `commons/modal` (`FileSuggestModal` and `ItemSuggestModal` file suggestions automatically receive page colors, `--page-color`, `--page-color-prop-link-color`, `has-page-color`, `page-color-prop-link`, and `data-path`).
- [x] Adopted `commons/color` in `obsidian-file-palette` (`VaultPathSuggestModal.renderSuggestion` colors file suggestions via `applyFilePageColor` and sets `data-path`).
- [x] Exposed `getFileColor` and `applyFileColor` public API in `page-color-prop` and added `.file-palette-suggestion-name` and `.has-page-color` to `DEFAULT_CONTAINER_SELECTORS` and `styles.css`.
- [ ] Inventory the four implementations side by side; write the API (parse, format, contrast, light/dark pair, theme detection, CSS var resolution, native picker)
- [ ] Tests first (short hex, alpha, rgb with %, hsl, oklab/oklch, malformed input)
- [ ] Migrate incremental-search, visible-cursor, page-color-prop, next-tab-group active-tab colors
- [x] Fix: page-color-prop theme-switch and `showPicker` restore in `finally`
- [x] Fix: page-color-prop deferred metadata false-negative cache poisoning & `metadataCache` resolved re-indexing

## Phase 4b - commons/properties

- [x] Add a public vault metadata catalog for property names, observed value kinds, scalar/list suggestions, and tags
- [x] Add a compact accessible picker supporting single values, multi-value chips, fuzzy suggestions, confirmed new entries, and normalization
- [x] Extract frontmatter value-source aggregation and datetime-local offset helpers for reuse in Property Porter (2026-10-24; commons 0.6.0)
- [x] Support plain selected-value display and non-refocusing removal for list editors (2026-10-24)
- [x] Track extra known values and optionally suppress new-entry presentation; infer date/datetime types for date-specific picker behavior (2026-10-24)
- [x] Add native date/datetime picker inputs with caller-provided parsing and formatting for stored representations (2026-10-24)
- [x] Test mixed scalar/list/object metadata, tag normalization, caller-scoped scans, picker selection/removal, single mode, and new-entry confirmation/cancellation
- [x] Reset multi-value chip remove buttons against Obsidian Settings button styles, with compact hit targets and visible keyboard focus
- [x] Add keyboard-first `ConfirmNewEntryModal` with ranked candidates, exact-input confirmation, keyboard navigation, and accessible announcements
  - 2026-10-24: Enter on Back/Create now preserves native button activation; added double-click candidate selection, bounded digit shortcuts, modifier-safe navigation, and a focusable listbox. Bumped commons to 0.6.1.
- [x] Rank candidate names with case-insensitive exact matching and Damerau-Levenshtein distance, with focused unit coverage
- [x] Adopt `commons/properties` in `obsidian-file-palette` for search-property settings (chips replace comma-separated input; persisted values remain a string array)
- [x] Adopt `commons/properties` in `page-color-prop` for property/value suggestions and list-aware multi-value chips (legacy string-valued mappings remain supported; suggestions refresh after metadata resolves)
- [x] Adopt `commons/properties` in `obsidian-property-porter` (settings pickers and `SelectPropertiesModal` for all frontmatter properties, multi-value list picking, and scalar conflict resolution)
  - 2026-10-24: Extended the consumer editor to use `ValuePicker` for property search/creation and native date/datetime inputs for custom conflict values; added selected-candidate type inference to the catalog API.
  - 2026-10-24: Moved frontmatter value provenance and datetime offset helpers into `commons/properties`; centralized scalar, conflict-other, and list picker options.
  - 2026-10-24: Conflict editor uses plain list-value rendering, tag bubbles, non-refocusing removal, Escape cancel, and a sticky accept action guarded against unresolved conflicts.
  - 2026-10-24: Conflict warnings no longer repeat source names; names remain alongside their matching choices. The modal distinguishes required conflict resolution from optional reference properties.
  - 2026-10-24: Added modal-scope shortcuts, card-to-card focus, conflict number/O selection, live keyboard guidance, and accessible card labels; Escape now reaches an open suggester first. Source repair actions are grouped with arrow-key navigation and an Escape-to-copy hint.
- [ ] Adopt property/tag pickers in `obsidian-multi-tab`
- [ ] Evaluate `obsidian-perplexity-saver`'s simple AI-generated tag setting as a small follow-on adoption
- [x] Run full automated checks for `page-color-prop` and `obsidian-file-palette` after adoption
- [x] Share Property Porter type labels/icons/choices and settings-safe row navigation with Page Color Prop and File Palette; typed exact-match values retain text-based contains rules (2026-10-26)
- [ ] Manually verify the shared property settings in main and pop-out windows, including Escape precedence in Obsidian's settings modal.
- [ ] Manually verify the shared new-entry flow in Obsidian: completion selection,
  immediate double-Enter protection, Escape focus/text restoration, Ctrl/⌘+Enter
  creation, IME/repeated-key handling, distinct new-entry styling, and screen-reader
  announcements.

## Phase 5 - release and guard

- [ ] Real-Obsidian smoke test for popouts
- [x] GitHub repo created (private) and pushed (2026-10-20)
- [ ] Tag `v0.3.0` once Phase 1 is merged
- [ ] `consumers.mjs use-tag all v0.3.0`, full check in each, release gate (no `file:` left)
- [ ] Decide on Renovate/Dependabot for tag bumps

## Candidates for later modules (harvest, do not lose)

- Flight recorder + freeze watchdog (`next-tab-group/src/utils/diagnostics.ts`, global Debugging rule) as `commons/diagnostics`
- Deferred-leaf handling and temp-tab lifecycle (`perplexity-saver`), modal prompt queue `runExclusive`
- Collect / rotate / dedupe operations (`next-tab-group` `collectTabs`, `rotateSplit`, `dedupe*`) if a second plugin needs them
- CodeMirror view -> leaf lookup (`visible-cursor getWorkspaceLeafForEditorView`)
- `getLeaf(destination)` modifier mapping (`file-palette`), tab-header multi-select (`multi-tab`)
- Cross-plugin user-event annotation convention (`steady-links` `select.steadyLinks`)
- Shared eslint config / tsconfig base / `esbuild.config.mjs` for plugins

## Post-migration tasks: adopt common file/item suggester in early consumers

*Revisit when other plugin migrations (Phases 2-4) are complete.*

- [ ] **obsidian-perplexity-saver**: Adopt `commons/search` (`searchItems`) and/or `ItemSuggestModal` in `src/commands/getLitNoteLink.ts` (`LitNoteSelectModal`), keeping its custom citekey subtitle and engagement ranking.
- [ ] **next-tab-group**: Evaluate adopting `ItemSuggestModal` in `src/ui/collect-tabs-modal.ts` where tab search is performed.

## Post-migration tasks: eliminate Python runtime from commons/os (Community Plugin approval)

- [x] **Eliminate Python runtime dependency from commons/os**:
  - 2026-10-22: Replaced the Win32 Python ctypes script in `src/os/raise-window.ts` with a layered, zero-external-dependency architecture:
    1. In-process Electron `BrowserWindow` restoration + `setAlwaysOnTop(true)` toggle (`restore`, `show`, `focus`, `moveTop`, `setAlwaysOnTop(false)`).
    2. Zero-dependency Windows-native PowerShell (`powershell.exe`) with base64 `-EncodedCommand` and `-NoProfile -NonInteractive -WindowStyle Hidden`, calling Win32 user32.dll P/Invoke (`OpenDesktop("Default")`, `SetThreadDesktop` on dedicated thread, `ShowWindow(SW_RESTORE)`, topmost toggle, Alt-key event bypass `keybd_event(0x12)`, and `SetForegroundWindow` / `SwitchToThisWindow`).
    3. Shell protocol fallback (`obsidian://open?vault=...`) as last resort.
    Standard Windows 10/11 installations raise and focus Obsidian from background Zotero calls without installing Python. 19 tests in `tests/os.test.ts` passing, 150 total tests clean.
  - [x] **Windows-native PowerShell P/Invoke**: Implemented and benchmarked (sub-500ms execution, runs on clean worker thread to attach `Default` desktop, works with explicit HWND and auto-discovery fallback).
  - [x] **Pure shell URI protocol handler (`obsidian://open?vault=...`)**: Retained as final fallback if PowerShell execution fails.
  - [x] **Electron main-process foreground acquisition**: Integrated `setAlwaysOnTop(true)` / `setAlwaysOnTop(false)` toggle into initial BrowserWindow raise.
