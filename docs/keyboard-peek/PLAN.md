# Keyboard Peek-Then-Pin: Multi-Plugin Plan

Status: Stages 1-12 are complete, including the user's Stage 12 verification; see `HANDOFF.md` for evidence. Stage 13 is the HTML++/PDF++ annotation integration; Stage 13.0 and Stage 13.1's desktop checkpoint are validated, and Stage 13.2 is next. Real-device mobile verification and release items remain open. See [`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md).

This initiative is separate from the main commons-adoption phases. It adds a reusable keyboard peek/pin/scroll service to commons, with independent providers in HTML++, Steady Links, and Watchword. For Stage 13, checkpoints follow the continuity rule in the integration plan: do not stop merely because a stage ends; continue authorized work unless a user action, explicit gate or other blocker requires a pause.

## Goal and standalone behavior

- HTML++ alone provides keyboard previews for its HTML annotation links.
- Steady Links alone provides keyboard previews for standard Markdown links. HTML++ may keep a lower-priority Markdown fallback so its current standalone behavior is preserved.
- Watchword alone provides keyboard previews for its timestamp links.
- Each consumer bundles commons; no consumer imports another consumer. Commons is not itself a runtime plugin, so an installed consumer must register each provider.
- PDF/PDF++ support was evidence-gated in Stages 6-7 and extended through Stage 12. Stage 13 must preserve those verified modes.

## Shared interaction contract

1. With the caret inside a provider-owned link in an editing Markdown view, holding `Mod` (Ctrl on Windows/Linux, Meta on macOS) for the configured delay opens a peek. A chord, repeat, mouse press, window blur, link/view change, or provider unload cancels a pending peek.
2. Revalidate the same view and target when the delay expires; never preview a stale link. A provider may claim only targets it understands.
3. Releasing `Mod` closes an unpinned peek. `Mod+Enter` pins it and moves focus to its scroll surface. Pinning is restricted to an active keyboard peek.
4. A pinned preview survives modifier release. Arrows, Page Up/Down, Home/End, Ctrl+N/P, Ctrl+V, Alt+V, and Alt+Shift+comma/period scroll the focused preview. Escape or Ctrl+G dismisses it and restores focus to the original editor without moving its caret.
5. Pin and scroll shortcuts must not also run Obsidian commands or move the editor cursor. Suppress only the exact conflicting command/binding while needed; preserve unrelated user hotkeys and restore the original list when the session ends.
6. Ordinary mouse hover, link clicks, editing, and non-preview hotkeys retain their existing behavior through Stage 9. Stage 10 adds PDF++ and HTML++ Preview Zoom as specified by the user's detailed kickoff prompt. Stage 11 separately evaluates the unified PDF-hover change. `keepLinksSteady` controls link editing behavior only; it must not be silently toggled or used to disable keyboard preview.

## Architecture invariants

- Independently bundled copies of commons share registries through versioned `Symbol.for(...)` keys attached to the same `app` object, not module-level singletons. Proposed keys: `notuntoward.commons.hotkeyPolicy.v1` and `notuntoward.commons.keyboardPeek.v1`.
- One shared hotkey-manager wrapper and one peek controller per app. Provider registrations return disposers. Each plugin removes only its own registration; the final disposer cleans up listeners/wrappers it still owns. If another wrapper has superseded ours, do not overwrite it during cleanup.
- Keep undocumented Obsidian access, including `hotkeyManager` and hover-popover focus/hide methods, in `commons/src/internals.ts`, guarded by feature checks and `try/catch`. If an internal shape is unsupported, fail safely and report the capability as unavailable rather than throwing or swallowing unrelated hotkeys.
- `registerHotkeyPolicy` must support exact command/binding filtering and stable ordering policies, allowing HTML++ zoom priority and preview suppression to use one wrapper. A suppression predicate receives command ID and binding; it must not indiscriminately remove every `Mod+Enter` command.
- The provider contract separates detection from rendering. `findTarget(context)` is side-effect-free and returns a stable identity; priority-ordered arbitration selects the first valid provider. The same provider and target are revalidated at trigger time. A provider opens a `PreviewSession` or declines cleanly.
- Commons owns generic timing, ownership, focus, pinning, hotkey routing, and scroll behavior. Consumers own link syntax/resolution and custom preview UI. Commons must not query HTML++/Steady Links CSS classes; surface lookup is generic or provided by the consumer.
- Use `commons/windows` for main and pop-out windows and owner-window timers. A focusable iframe needs its own key listener; its key events do not cross into the parent document.
- Scroll keys are dispatched on a window capture path, after Obsidian may already have dispatched a command. The shared hotkey policy must suppress conflicting command bindings while the relevant preview state is active; `preventDefault()` alone is not sufficient.
- No new network requests, note writes, playback, or screenshots occur merely from peeking or pinning. Any Watchword action that opens a video is explicit.

## Tracking and end-of-stage rules

Detailed work is tracked in this folder. The root `docs/PLAN.md`, `docs/CHECKLIST.md`, `docs/HANDOFF.md`, and `docs/NEXT-SESSION.md` keep short pointers so the standard commons entry point leads to the current stage. Keep handoff entries concise and newest-first, following the root handoff convention; archive detail only if needed.

At each stage end, update this folder's checklist, handoff, and exact next-session prompt; update the short root pointers; record branch/commit identity and test results. Before and after every source/API change, run `node scripts/inventory.mjs impact`; run only the consumer checks it requires. Use disposable Obsidian profiles and synthetic files for app tests, never the user's real vault. A source release, tag, or dependency flip is not authorized by this plan; follow the root release gate and obtain the required user authorization.

Preview changes additionally run the disposable `obsidian-html-plus-plus` preview specs as part of the stage exit criteria; see [`../testing.md`](../testing.md), "Required disposable runs for preview changes".

**End-of-stage user step.** The following historical rule describes the completed keyboard-peek stages. For Stage 13, use the integration plan's checkpoint and continuity rules instead; do not invent user actions or stop at a checkpoint without a genuine gate. When a stage's final report is needed, record one of these items in that stage's tracking:

1. **Decision:** a choice only the user can make, with the options, the recommended default, and what happens if the user says nothing. The next stage proceeds with the default.
2. **Suggested test:** a manual check on the user's own setup (keymap, notes, PDF++ settings, or library), with exact steps and what to report back. Use it only where the check needs data or settings the AI should not or cannot access.
3. **None:** no user action this stage, with a one-line reason.

Add a decision or test only when the work genuinely depends on a preference, personal data, or a setup the AI cannot exercise. Do not invent one to fill the section. An open decision keeps its default and stays on its `USER` line until the user answers.

## Stage 1 — Shared hotkey policy and HTML++ adoption

Add `commons/keyboard` hotkey-policy primitives backed by the single app-anchored wrapper. Move HTML++'s zoom-ordering logic behind the shared policy and migrate its current peek-state `Mod+Enter` suppression. Suppress only `editor:open-link-in-new-leaf` when its binding conflicts with pinning; preserve other commands assigned `Mod+Enter`. Keep the current HTML++ peek implementation local until Stage 4.

The commons internal adapter must read the installed `hotkeyManager` shape, including `bakedIds`, `bakedHotkeys`, `bake`, and the actual modifier representation. The public API should expose availability so consumers can fail safely if Obsidian changes.

**Tests and exit criteria**

- Commons unit tests cover exact command/binding filtering, string and array modifier shapes, stable zoom ordering, rebake after registration/removal, user hotkey changes, multiple independently evaluated commons copies, FIFO/LIFO unregister, and cleanup when another wrapper is installed before or after ours.
- A guardrail test keeps all undocumented hotkey-manager access in `src/internals.ts`.
- HTML++'s experimental Obsidian test verifies peek + `Mod+Enter` pins without opening a new tab, the conflicting binding returns after dismiss, zoom priorities remain unchanged outside the peek, and unrelated `Mod+Enter` commands remain present.
- Run commons `npm run check`; run the HTML++ focused Obsidian pin/peek tests and the checks selected by the commons inventory impact report.

**End-of-stage user step:** None. Stage 1 is complete.

## Stage 2 — Commons keyboard-peek engine and provider arbitration

Add the app-anchored keyboard-peek registry and `registerKeyboardPeekProvider` API. The controller owns `Mod` hold/delay, target revalidation, cancellation, priority arbitration, state transitions, and per-window listener lifecycle. Use the existing `commons/windows` helpers for current and future pop-outs. Define the public target/provider/session types, but leave hover-popover DOM adaptation to Stage 3.

HTML++ and Steady Links must be able to register independent providers. Use deterministic priority order with registration order as the tie-breaker. Provider removal cancels its pending or active work without disturbing another provider.

**Tests and exit criteria**

- Fake-timer tests cover hold delay, chord/repeat/mousedown/blur cancellation, target and view changes, release-versus-pin, provider removal, and reload/unload cleanup.
- Arbitration tests cover no match, priority, tie order, revalidation, and no double-open.
- Multi-bundle tests instantiate separate commons module copies sharing one app object and prove the same provider registry is used; multi-window tests prove one listener set per window and cleanup after the last registration.
- Run commons `npm run check` and the impact-selected consumer checks.

**End-of-stage user step:** None. The 400 ms hold delay is a commons default that each registration can override, so it needs no decision before Stage 4.

## Stage 3 — Preview sessions, hover-popover adapter, and scroll routing

Implement `PreviewSession` behavior and the generic hover-popover adapter. Support a same-origin sandboxed HTML iframe and a generic scrollable Markdown surface without relying on consumer CSS classes. Permit an optional consumer-supplied surface locator for custom preview DOM. Pinning must focus the scroll surface, keep the popover open, and restore focus to the originating editor on dismissal. Wire native and Emacs-style scroll keys through the owner window and iframe window as appropriate.

Do not implement PDF-specific surfaces here; Stage 6 must first establish whether those surfaces exist and can be focused/scrolled.

**Tests and exit criteria**

- Commons tests cover scroll-surface discovery, focus/pin/dismiss lifecycle, native and Emacs key mapping, ownership checks, no-surface/closed-surface fallbacks, caret-preserving focus restoration, and conflicting hotkey suppression.
- A guardrail ensures commons has no HTML++ or Steady Links selectors/imports.
- Verify normal pointer-driven hover previews are not pinned or dismissed by the keyboard session.
- Run commons `npm run check`; verify consumer-specific iframe and host focus behavior in Stage 4's real-Obsidian tests rather than treating jsdom as proof.

**End-of-stage user step:**

- **Decision (decided: A, approved by the user 2026-12-13):** what happens when focus leaves a pinned preview.
  - **A (built; the default):** the preview closes, its suppressed bindings return, and focus stays where the user put it. A pinned preview never outlives its focus, so no shortcut stays hidden while the screen shows nothing pinned.
  - **B (not built):** the preview stays pinned while focus is in the note. Bindings on the scroll keys stay hidden until Escape or Ctrl+G, and the preview has no focus. Choosing B also requires a visible unfocused state, so it needs a design choice first.

  Decided: Stage 4 proceeds with A. Option B is not planned unless the user reopens it.
- **Suggested test:** none. No consumer uses the session until Stage 4, so there is nothing in a real vault to check yet.

## Stage 4 — HTML++ provider migration

Replace HTML++'s local keyboard state machine, pin state, and scroll routing with the commons engine/session. Register a high-priority provider for HTML annotation links and reuse the existing HTML++ `hover-link` preview renderer. Retain a lower-priority Markdown-link fallback for standalone HTML++ compatibility; when Steady Links is also loaded, its higher-priority Markdown provider owns those links.

**Tests and exit criteria**

- In a disposable Obsidian instance with HTML++ alone, test HTML annotation and Markdown fallback previews, Ctrl/Meta hold, peek release, pin, scrolling, Escape/`Ctrl+G`, focus/caret restoration, and no extra tab or editor command.
- Repeat in a pop-out and with Emacs enabled. Assert actual iframe scroll position, focus target, and unchanged editor selection.
- Run HTML++ `npm run build`, `npm run test:browser`, and focused `playwright.obsidian.config.ts` tests. Verify root `main.js` contains a unique fingerprint newer than the build start.
- Run the checks selected by `node scripts/inventory.mjs impact`.

**End-of-stage user step:** suggested test, run only after the automated gate passes, on your own HTML++ setup with your hotkeys and your Emacs setting:

1. Hold Mod (Ctrl on Windows/Linux, Cmd on macOS) over an HTML annotation link, then release. The preview should disappear and no tab should open.
2. Hold Mod and press Mod+Enter, then press the arrow keys and PageDown. The preview should scroll, and the note's caret and selection should not move.
3. Press Escape. Focus should return to the note with the same caret.
4. Repeat steps 1 to 3 in a pop-out window.
5. While a preview is pinned, check whether your own shortcuts on the scroll keys (Ctrl+N, Ctrl+P, Ctrl+V, Alt+V) stop working. They should work again after the preview closes.

Report the first failing step, with your Obsidian and HTML++ versions.

## Stage 5 — Steady Links Markdown provider

Register Steady Links as the preferred provider for internal Markdown wikilinks and Markdown file links, including heading and block subpaths. Support Source and Live Preview. Keep the provider independent of `keepLinksSteady`; that setting must not be changed and must not gate whether a preview is available. Exclude embeds and external URLs in this initial provider. Do not claim PDF support until Stage 7 passes.

**Tests and exit criteria**

- Unit tests cover cursor/link detection for wikilinks, aliases, headings, blocks, and `[label](note.md)`, and assert embeds/external URLs are not claimed by the initial provider.
- In isolated Obsidian, test Steady Links alone with Keep Links Steady on and off, in Source and Live Preview. Verify preview scrolling does not expand/edit links, move the editor cursor, or change normal Enter/link-follow behavior.
- With HTML++ also enabled, verify Steady Links claims Markdown, HTML++ claims HTML annotations, and exactly one preview opens per target.
- Run Steady Links' full configured check/unit/browser suites, read its link regression guide for affected areas, and run impact-selected consumer checks.

**End-of-stage user step:**

- **Decision:** whether Steady Links' keyboard preview is on by default after the update. Recommended: on, because it adds no network requests and responds only to a held Mod key. The alternative is a new opt-in toggle, which this plan does not otherwise add.
- **Suggested test:** in your Steady Links setup, with Keep Links Steady on and then off, in Source and in Live Preview: hold Mod over a `[[note#Heading]]` wikilink and over a `[label](note.md)` link, then scroll the pinned preview. Links should not expand or edit, the caret should not move, and a plain Enter should still follow the link.

## Stage 6 — PDF/PDF++ capability evidence gate

Collect evidence before implementing any PDF provider. Use a disposable Obsidian profile and synthetic multi-page PDF. Record exact Obsidian and PDF++ versions, relevant Page Preview/PDF++ settings, target link form (`[[file.pdf#page=...]]` and supported Markdown equivalent), and whether a hover produces a popover or opens/activates a tab.

For each stock Obsidian and PDF++ mode tested, determine the actual scroll surface, whether it can receive focus, whether keyboard events reach it, how page changes map to scrolling, and whether the surface remains alive after modifier release. Specifically test PDF++'s existing-tab-versus-popover option. Do not infer behavior from class names or docs alone; record a minimal DOM/behavior observation and a screenshot or bounded test result without personal PDF content.

**Tests / evidence checks and exit criteria**

- A reproducible disposable-profile test or documented manual observation covers stock Obsidian PDF preview and each available PDF++ preview mode; no real-vault automation or personal PDF data is used.
- The handoff records version/settings, link form, popup/tab outcome, focus target, scroll surface, and a go/no-go decision for each mode.
- If a mode opens an existing tab and has no preview popover, mark it unsupported for peek-then-pin; do not hijack navigation or claim the generic adapter supports it.
- No source/build checks are required for this evidence-only stage. If PDF++ cannot be exercised in the disposable environment, record the exact missing evidence and leave Stage 7 conditional rather than claiming support.

**End-of-stage user step:**

- **Decision (DECIDED 2026-12-13): popover modes only.** Stage 7 may implement only the focusable popover surface: stock Obsidian popover and PDF++ popover/default, Markdown -> PDF direction. PDF++ `hoverPDFLinkToOpen` with the target PDF already open activates the tab and stays unsupported (no popover surface; do not hijack). PDF -> note (links inside the open PDF viewer) is out of scope. Recommended: only modes with a focusable popover surface. Modes that open an existing tab stay unsupported.
- **Approval, only if blocked:** if PDF++ cannot be installed into the disposable profile from this environment, the user either supplies a copy of the same version or approves the download source. Nothing else in this stage needs approval.
- **Suggested test:** in each PDF++ mode you use, hover a `[[file.pdf#page=N]]` link to a PDF you are willing to open for the test (no personal content is needed), then report whether the hover shows a popover or opens or activates a tab. This confirms the disposable-profile record against your own setup.

## Stage 7 — Conditional PDF/PDF++ provider implementation

Proceed only for PDF modes that Stage 6 proves have a stable, focusable preview surface. Add PDF link matching to the Steady Links provider and use the generic session adapter where possible; any PDF++-specific surface lookup stays in a consumer adapter, not commons. Unsupported existing-tab modes remain documented as unsupported. If Stage 6 is a no-go for every mode, mark this stage not applicable with the evidence and do not implement speculative behavior.

**Tests and exit criteria**

- With a synthetic multi-page PDF, test page target resolution, peek, pin, modifier release, scroll/page keys, dismissal, focus restoration, and no extra tab for each supported mode.
- Test stock Obsidian and PDF++ independently, and with HTML++/Steady Links together. Assert the actual page/scroll state, not just popover presence.
- Run Steady Links' configured full checks and browser/Obsidian tests; run commons `npm run check` and impact-selected consumer checks for the changed contract.
- A mode without a real popover/scroll surface remains explicitly unsupported; it is not counted as a passing implementation.

**End-of-stage user step:** if Stage 6 supports only some modes, the user confirms the supported-mode list before implementation starts. Then, with your PDF library, pin a page-link preview in each supported mode and report the page shown, whether the scroll keys turn pages, and whether dismissal returns focus to the note. If no mode is supported, the step is "None: Stage 7 not applicable."

## Stage 8 — Watchword timestamp provider

Register Watchword as an independent provider for supported YouTube timestamp links, using `commons/youtube` parsing and Watchword's existing offline transcript model. The preview shows a bounded transcript excerpt around the timestamp without fetching, writing notes, starting playback, or changing the existing timestamp-click setting. Show a paired saved PNG only when an existing, verified association is available; do not create or fetch screenshots. Any “open at timestamp” action is explicit and uses Watchword's existing opening policy.

**Tests and exit criteria**

- Unit tests cover timestamp detection, excerpt boundaries, absent transcript data, optional saved-image presence, and the existing click-action setting.
- Tests assert peeking/pinning makes no network request, note write, or playback change; an explicit open action follows Watchword's established route.
- In disposable Obsidian with Watchword alone, verify timestamp preview and scroll. With other providers enabled, verify no overlap or duplicate preview.
- Run Watchword's configured full checks/browser suite, verify its `main.js` fingerprint, and run impact-selected consumer checks.

**End-of-stage user step:**

- **Decided (2026-12-13):** the pinned peek opens the timestamp with Enter via the same code path as clicking the link (Mod+Enter mirrors Ctrl/Cmd+click); peek/pin themselves stay side-effect-free, and network happens only on the explicit open.
- **Suggested test:** in your vault, hold Mod over a timestamp link and pin it. In the developer-tools Network tab, expect no requests. Confirm that the excerpt matches your transcript near that timestamp.

## Stage 9 — Cross-plugin matrix and release readiness

Run the focused combination matrix: each consumer alone, each pair, all three together, and supported PDF modes; include Emacs. Cover main/pop-out windows, Source/Live Preview, provider unload/reload order, first/last hotkey-policy registration, and native hotkey behavior outside an active preview. Confirm there is no cross-plugin import, duplicate provider ownership, stale listener, stale wrapper, or leaked pin.

**Tests and exit criteria**

- Disposable real-Obsidian tests verify each standalone and combined configuration; no real vault/profile is used.
- **User requirement (2026-12-14): the PDF/PDF++ preview must also be checked in this stage.** The disposable harness loads the pinned PDF++ 0.40.31 release (copied from official assets into a temp folder), and `pdf-plus-matrix.spec.ts` covers `[[sample.pdf#page=N]]` and `[...](sample.pdf#page=N)` links in both `hoverPDFLinkToOpen` modes and with the PDF open elsewhere, plus a rectangle link whose cropped embed is proven to be the target page region. Rectangle embeds emit no `hover-link` (stock and PDF++) and stay native-only.
- Run `node scripts/inventory.mjs impact` and all required consumer checks. Run `node scripts/inventory.mjs check all` only if the full inventory gate is explicitly part of release readiness.
- Run the commons and consumer production builds required by changed inputs, verify each runtime artifact, and run `release-check` before any source release.
- Do not tag, flip `file:` dependencies, publish, or push as part of these stages unless the commons release gate is resolved and the user separately authorizes that publication.

**User decision reminder (required at Stage 9 completion) — DECIDED 2026-12-14**

- Decide whether to suppress or filter third-party iframe/GTM/`about:srcdoc` console noise in HTML++ snapshot previews. Options recorded 2026-12-13: (a) leave content as is and rely on devtools filters (recommended); (b) strip `<script>` elements in the preview only; (c) strip `<iframe>` elements in the preview only (changes layout, because blocked frames reserve space); (d) strip at capture time (not recommended; alters saved HTML). **User decision: option (b) for the preview only, "clear out the console noise but don't change the captured file structure".** Implemented as a preview-only sanitize step (`createSandboxedDocumentHtml(..., { snapshotPreview: true })`); the saved file, the readable HTML view and captured markup are untouched.
- Pre-decision verification, run on a disposable profile 2026-12-13/14: previews keep running CSS animations and `element.animate` effects; embedded-iframe layout is unchanged (a blocked frame still reserves its box); the previews log zero blocked-script and zero CSP-framing messages after the change. Underlying `.animate()` calls keep their effect on the surrounding HTML view screen because the readable view still loads scripts; see the limitation below.

**End-of-stage user step (in addition to the reminder above)**

- **Decision:** whether to release. Tagging, flipping `file:` dependencies, or publishing needs separate user authorization under the root release gate. This plan does not authorize any of them.
- **Suggested test:** run the cross-plugin matrix once on your own vault setup, with all three providers enabled, one pop-out window, Emacs keys on, and both Source and Live Preview. Report any duplicate preview, any shortcut that stays broken after dismissal, or any preview still open after a reload.

## Stage 10 — PDF++ and HTML++ Preview Zoom

Improve PDF and HTML annotation-link previews so the linked target is immediately readable and unambiguously identified, sharing zoom, outline and centering code between HTML++ and the PDF preview rather than growing per-plugin copies.

**Kickoff behavior (recorded 2026-12-14 from the user's decisions)**

- **Auto-zoom is a per-plugin setting and defaults on.** It raises the preview scale only as far as needed for the linked target's text to reach the computed readable size, and never shrinks an already-readable preview.
- **Readable size is computed, not configured in pixels.** Use `max(11, 0.75 × note text size)`, reading `--font-text-size` from the link's own window so pop-outs work. The note and popover share one CSS-pixel space, so no separate app-zoom factor is applied.
- **PDF without a text layer uses the annotation-width fallback:** zoom so the widest painted annotation fragment fills about 90% of the preview width, capped at 3× the current scale.
- **Fit and centering use line fragments, not the union box.** Re-center the target vertically and horizontally after zooming. For width fitting, use the widest visual line fragment; raw client rects are preferred where a merged line could span a gutter.
- **Target indicator is a tight per-phrase outline, not a recolor and not PDF++'s column-wide box.** Keep the highlight's color. Reuse commons outline geometry with a thin solid translucent accent stroke, and add a spotlight: every other highlight in the same preview is muted so the target stands out among adjacent highlights (an inset gradient keeps the text fully readable). Scanned PDFs outline the painted annotation fragments; highlights flattened into the canvas cannot be spotlit, so the solid stroke remains the universal cue. (Revised 2026-12-14 from the user's choice of spotlight plus thin solid outline over the initial dashed stroke.)
- **Zoom keys are `+`, `-`, `0` and `Mod` (`Ctrl`, or `Cmd` on macOS) variants of the same keys; `0` resets to the readable auto scale.** They act only while the preview is pinned, and `+`/`-` accept the shifted and numpad forms.
- **Pan keys are `ArrowLeft`/`ArrowRight` and `Ctrl+B`/`Ctrl+F`.** Horizontal panning is part of the shared surface, so it works for PDF and HTML previews.
- **Pinned zoom/pan chords must not run Obsidian commands**, and Ctrl/Cmd+wheel zooms the preview instead of the app while pinned. The existing `↑↓ ↵ Esc` hint stays visually unchanged; all chords are described by its tooltip, and a brief percentage pill appears only while zooming.
- **Zoom state is per preview.** It never changes the readable HTML view's zoom or persists across previews.
- **Incremental-search consolidation is in scope as a pilot:** move the pure centering math and PDF viewer resolution/types into commons, and have incremental search consume them. Keep the find-controller patching local.
- **HTML++ preview reuses its own snapshot zoom recipe** (CSS root zoom with width compensation), extracted so the readable view and the preview share it.

**Proven constraints**

- PDF viewer access in a hover popover is available through PDF++ 0.40.31's `lib.getPDFViewerChildAssociatedWithNode(element)`; without PDF++, skip PDF zoom cleanly. PDF.js exposes `currentScale`, page views, text layers and the render event bus through that handle.
- The preview target can be identified from the link subpath: `annotation=<id>` maps to the rendered annotation section and its SVG quad paths; `selection=` maps to the selected text spans. Text-layer spans report rendered font size in CSS pixels.
- HTML++ previews are same-origin iframe snapshots; CSS `zoom` on the root with width compensation is the established zoom mechanism and needs the width-stable layout captured before zooming.

**Tests and exit criteria**

- Commons unit tests cover zoom/pan chord matching (bare, Mod, shifted and numpad), suppression of peek chords, transient pill/tooltip presence, wheel zoom while pinned only, and scroll centering.
- Consumer checks cover auto-zoom no-op when readable, width-cap clamping, scanned fallback, per-preview state, and outline placement in the disposable Obsidian profile with a synthetic multi-line PDF and HTML snapshot.
- Artifact verification uses the built `main.js` of each changed consumer; report which previews were exercised in a disposable profile and which still need a manual check in the user's vault.

**End-of-stage user step:** with PDF++ and HTML++ enabled, confirm the PDF preview auto-zooms to readable text, the target outline identifies one of several nearby highlights, `+`/`-`/`0` and Ctrl/Cmd variants work only while pinned, and HTML previews behave the same way.

## Stage 11 — Unified HTML-style PDF previews

With Stage 10 complete, evaluate and develop option 3: an HTML-style PDF preview shared by mouse hover and keyboard activation. **Read [the Stage 11 starting points and Stage 7 evidence](HANDOFF.md#stage-11--implementation-starting-points) and the newest regression handoff before investigating or designing the implementation.** First trace the exact Obsidian/PDF++ hover producers and inspect the existing HTML preview, then prototype the unified surface in a disposable profile with synthetic PDFs. Compare the rendered targets and interaction paths before deciding the default.

**User clarification (2026-12-14):** the user says PDF++'s PDF-to-Markdown preview is already broken in their setup and does not need to be preserved. Stage 11 may replace that preview path with the unified surface; this does not authorize removing other PDF++ features or silently switching the default. The user also explicitly deferred `node scripts/inventory.mjs check all` until the queued preview regressions are fixed and they ask for it.

Preserve linked page, text selection, annotation and rectangle behavior where supported, including the visible highlight; retain PDF navigation, scrolling, keyboard pin/dismiss/open controls, focus restoration, pop-out behavior, and ordinary link clicks. The user explicitly does not require preserving PDF++'s currently broken PDF-to-Markdown preview surface; this allowance does not extend to other PDF++ features or link behavior. If Stage 10 implements Preview Zoom, retain its required behavior through the unified-preview evaluation; do not silently change zoom defaults or settings. Account for PDF++ existing-tab mode, plugin absence, settings and version compatibility, unsupported targets, and safe fallback without duplicate previews, unintended tab activation, network requests or vault writes. Reuse existing HTML-preview and commons infrastructure where appropriate rather than copying it.

**Tests and exit criteria**

- Compare actual painted highlight regions and page/scroll state for mouse and keyboard previews using synthetic selection, annotation and rectangle links; verify preservation of existing native/PDF++ behavior and explicitly record unsupported cases.
- Exercise stock Obsidian and PDF++ configurations, existing-tab mode, both triggers, main and pop-out windows, pin/dismiss/open, and coexistence with other providers in disposable profiles. Verify cleanup and side-effect boundaries.
- Run the affected projects' configured checks, browser suites and impact-required consumer checks; build and verify affected runtime artifacts.

**End-of-stage user step:** review the prototype against the existing PDF++ hover preview and decide whether the unified style should replace it. Keep the current native mouse and keyboard previews as the default until that decision; manually check the final appearance and interactions in the user's own setup.

## Stage 12 — Follow PDF++ link formats without PDF++ installed

**Status (2026-12-16): complete.** Stock Obsidian now lands every supported PDF++ link shape (page, selection, annotation, rect, offset) from source clicks, reading-view clicks, keyboard peeks and pop-outs, with a painted outline; search-only links fall back to page 1. PDF++-installed behavior is preserved. The user manually verified their test sheet, including the copied rectangle embed, after the final fixes.

**Recorded decisions (2026-12-16):**
- Method: hybrid — native viewer resolution in commons, a Steady Links leaf-state hook that retries after the viewer renders and scrolls the DOM, and one shared resolver for clicks, peek open and the preview open button.
- Pop-outs: resolved through each pop-out's own `window`/`document`; timers and listeners use the owner window and are cancelled on leaf replacement, unload or close.
- `search=`: parsed but unsupported; a search-only link opens page 1 and resets the scroll (verified; native find never produced a match).
- Resolver location: `commons/pdf` split into `native.ts` (Obsidian/PDF.js shapes only), `pdf-plus-bridge.ts` (guarded PDF++ bridge), and `pdf-plus-format.ts` (`PDF_PLUS_COMPAT_VERSION`).
- Selection spans: stock PDF.js text-layer span indices are authoritative; when PDF++ is present its own `.selected` spans are authoritative because its indices can address different items.
- Rectangle embeds keep the in-place crop for reading, but previews never render the crop inside the popover and the redundant open button was removed; Ctrl-hold on the embed opens the normal PDF preview, and pinned Enter opens and outlines the region.

**Start: agree the implementation method first (user-gated).** The first session in this stage must discuss implementation methods with the user before any probe, edit or test. Present at least two candidate methods with trade-offs, recommend one, and record the user's choice in `HANDOFF.md` under "Stage 12 — agreed implementation method". Candidates to weigh, not a decided list:

- *Leaf-open resolver*: hook `file-open`/view load, read the subpath from the leaf state, apply the native resolver to the stock viewer once pages render. Pros: one path for clicks, peek and the open button. Cons: depends on the timing of stock PDF.js page rendering.
- *Subpath-to-state translation*: convert `annotation`/`selection`/`rect` into the state Obsidian's own PDF view accepts (if it accepts any beyond `page`). Pros: the viewer does the scrolling. Cons: depends on undocumented internals; must be probed first.
- *Post-render DOM scroll*: wait for the page and annotation sections, then scroll the stock scroll container directly. Pros: no internals. Cons: fragile timing; needs a bounded retry and a no-op fallback.
- *Hybrid*: state where the viewer supports it, DOM scroll otherwise, with a single code path shared by all entry points.

Also agree in this session: how pop-out windows are resolved (per owner `window`), how `search=` is handled (supported or declared unsupported), and where the resolver lives (commons module versus Steady Links).

**Carried over from Stage 11:** pop-out coverage for the unified PDF preview (keyboard peek and reading-view hover, the open button, and pin/dismiss/focus restoration inside a pop-out). Include it in this stage's disposable spec and exit criteria.

Make every PDF++-formatted PDF link usable in stock Obsidian: opening the link navigates to the linked target even when PDF++ is absent. PDF++ remains authoritative when it is installed; nothing here may change behavior with PDF++ present.

**Motivation.** Stage 11 traced how PDF previews open and found that without PDF++ the only subpath Obsidian honors natively is `page`. `annotation=`, `selection=`, `rect=` and `search=` are PDF++ extensions, so today the file opens (usually at the right page when present) but the linked target is ignored — annotations, highlights, rectangles and searches are unreachable as links in stock Obsidian. The Stage 11 prototype proved the shared controller can locate these targets in the DOM; what is missing is a navigation path that does not depend on PDF++.

**Inventory of the PDF++ subpath vocabulary** (from PDF++'s own docs and source, pinned at 0.40.31):

- `page=N` — honored natively today.
- `selection=<beginIndex>,<beginOffset>,<endIndex>,<endOffset>` — text selection; indices are PDF.js text-content item indexes plus in-item offsets (this is Obsidian's native text layer too, but the index base must be verified in the harness).
- `annotation=<id>` — PDF annotation object id; rendered as `section[data-annotation-id="<id>"]` in both Obsidian's native view and PDF++.
- `rect=<x1>,<y1>,<x2>,<y2>` — rectangle in PDF user space (y up, normalized by the producer); companion parameter `color=<name>` styles the crop/highlight and is ignored for navigation.
- `offset=<left>,<top>,<zoom>` — absolute position used by "copy link to outline item"; PDF.js-style `XYZ` destination.
- `search=<query>` with `phrase=`, `caseSensitive=`, `matchDiacritics=`, `entireWord=`, `highlightAll=` — a find-in-document request.
- `width=<px>` — embed-only; irrelevant here.
- `pageLabel` does not exist; do not invent it. Unknown keys must be ignored without error.

**Scope.**

- In: following these links from source mode and reading view (click), from the keyboard peek (Enter, Mod+Enter, the preview "Open link" button), and through any path that ends in opening a PDF leaf — implemented once (see Approach) so the entry points cannot drift. Link clicks from other plugins that route through Obsidian's link-open flow are in scope only if they land on the same path.
- In: an optional *visual confirmation* of the landing target (reuse the commons outline, briefly, like the peek preview does). Included only if it works without PDF++; if the native viewer fights it, record that and ship navigation only.
- Out: PDF embeds (`![[...]]`) rendering, PDF++ feature parity (copy-link commands, palettes, templates, outline integration), PDF→note links, and any change when PDF++ is installed.

**Goals added from the 2026-12-15 external review (low risk, in scope).** These extend the goals above; they do not choose the implementation method, which remains user-gated.

- *Native-first viewer resolution:* the resolver locates the PDF viewer through Obsidian's native view and PDF.js objects first. `window.pdfPlus.lib` is an optional fast path only. Today `resolvePdfViewer` in `commons/src/pdf/index.ts` returns null without PDF++, and `resolvePdfViewerForView` tries PDF++ before its native fallback. Native traversal of undocumented fields (`viewer.child`, `pdfViewer.pdfViewer`) moves into `src/internals.ts` with `try`/`catch` and fallbacks, per Hard Rule 1, and each path is confirmed by the Stage 12 probe.
- *Layer separation:* standard PDF reading (viewer access, page and text-layer geometry, embedded `section[data-annotation-id]` targets) imports nothing PDF++-specific. PDF++ link-format parsing (`selection`, `rect`, `annotation`, `offset`, `color`, and extensions) sits in one module with an explicit `PDF_PLUS_COMPAT_VERSION` constant. Its file location follows the pending resolver-location decision.
- *Golden fixtures:* real PDF++ link strings are unit fixtures, for example `#page=3&selection=1,0,5,12&color=yellow`, `#page=2&rect=100,200,300,400` and `#page=1&annotation=42R`. Malformed, unknown-key and `search=` inputs are included. A new PDF++ parameter then needs one fixture and a change inside the PDF++ module only.

**Approach (to confirm with evidence, in this order)**

1. **Probe the stock native PDF view in the disposable harness.** Record: how the link subpath reaches the view (`leaf.view.getState()` / `getEphemeralState()` / `eState` on open), what `page=` does natively, the exact DOM of page containers, annotation sections and text spans, and whether a `file-open`/view-load hook sees the subpath before first paint. Also probe pop-out windows.
2. **Implement a native target resolver in commons** (`commons/pdf`, no PDF++ references): given the view and the parsed subpath, produce a target descriptor (page number; DOM anchor for `section[data-annotation-id]` or the text-span range or the rect mapped through the page element's own PDF.js viewport if reachable, else a page scroll only). Use the existing `findPdfPreviewTarget` logic where it applies, removing the PDF++ bridge requirement for native DOM anchors. Never throw; unknown shapes yield "open the file, at most jump to the page".
3. **Apply the resolver once the leaf opens**, via the workspace `file-open`/view lifecycle in a small Steady Links (or commons) module hooked at plugin load. One code path covers clicks, keyboard peek and the open button — do not intercept mouse events or swallow clicks.
4. **`search=`**: UNVERIFIED (corrected 2026-12-15). A probe showed `search=the` changed the viewed page from 2 to 3, but that does not prove a match was found or highlighted. Commons treats `search` as PDF++-only; it is parsed but not implemented. Verify with a known-present term before relying on it.
5. **Coexistence with PDF++**: gate everything on `!win.pdfPlus` (or on the PDF++ bridge being unavailable) so the installed-PDF++ path is byte-for-byte unchanged.

**Tests and exit criteria**

- New disposable spec (stock profile, no PDF++): for each in-scope subpath shape, from source mode and from reading view, and via the keyboard peek open path — assert the PDF leaf opens, the target page is current, the target (annotation/selection/rect/offset) is scrolled into view, and a painted confirmation appears if implemented; assert no console errors. Each test fails before the fix.
- Unit tests for subpath → native-target mapping (JSDOM with a synthetic viewer DOM), malformed/unknown parameters, and the PDF++-present no-op.
- `npm run check` in commons and affected consumers, plus `node scripts/inventory.mjs check all` at stage end (shared-surface source change). Bundles rebuilt and artifacts verified.
- Pop-out: a disposable spec opens a note with a PDF link in a pop-out window and asserts the same landing behavior, plus the unified-preview assertions (outline, open button, pin/dismiss/focus) for the rectangle and annotation peek and the reading-view hover, with no duplicate popovers and no listeners left on the main window after close.
- Manual: the user opens representative links in their own vault without PDF++ and reports the first failing case.

**End-of-stage user step:** with PDF++ disabled or uninstalled, try `page`, `selection`, `annotation`, `rect` and `offset` links from a real note (source mode and reading view) and from the keyboard peek, including one pop-out window; report any format that does not land on its target.

## Stage 13 — HTML and PDF annotation integration (in progress)

The [staged integration plan](../pdf-annotator/PLAN.md) covers the user's requested HTML++/PDF++ merge, including preview ownership, backlink annotations, shared UI and a separately gated direct-PDF-writing evaluation. Stage 13.0 inventoried parity, recorded user decisions and verified rendered-target navigation in disposable tests. Preserve the existing Stage 12 results throughout.

## Stage 14 — Multi-format annotation providers and upstream sync (not started)

This was formerly Stage 13. It remains deferred until Stage 13 is evaluated; reassess its scope against what that stage actually delivers. The earlier external-review ideas below are candidates, not an instruction to duplicate work from Stage 13. Begin with a user-gated scoping discussion before adding another format or infrastructure.

- *Annotation provider interface:* a normalized annotation model (`id`, `format`, `page`, target, `color`, `source`) and an `AnnotationProvider` contract. Reassess after Stage 13; extract only where multiple real formats need a shared contract.
- *Additional format, chosen by the user:* candidates named in the review are Zotero, XFDF, Hypothes.is and a sidecar JSON. Pick at most one for this stage.
- *Backlink index:* Stage 13 now owns PDF-to-note backlink discovery. Reuse its resulting implementation rather than building a second index.
- *Watch for changes:* an optional `watch` hook so annotations refresh when the source changes.
- *Shared highlight layer:* reassess reusable geometry after Stage 13. Incremental Search's PDF highlighting is tied to native find; do not move its search controller or cleanup module as though either were a general annotation layer.
- *Text-anchor target:* a `text-anchor` target kind shared with `obsidian-html-plus-plus`, added only when a format needs it.
- *Upstream watch:* a scheduled GitHub Action that checks `ryotaushio/obsidian-pdf-plus` format files and opens an issue on change. It adds CI to a repository, so it needs the user's approval, and it should come after the PDF++ adapter exists to be checked against.
- *Standalone reader plugin:* decide the owner of any further format at Stage 14 scoping, taking the Stage 13 combined plugin into account. Shared code stays in commons when it has multiple real consumers.

**Suggestions considered and not adopted** (recorded so they are not re-proposed without new evidence):

- Reading PDF++'s own `data.json` to obtain color defaults. This couples to another plugin's private storage, which may be absent. Colors are ignored for navigation in Stage 12, so no palette is needed yet. A future palette belongs in this plugin's own settings.
- Registering a `WeakMap` of viewers when Obsidian mounts a PDF child inside a popover. No documented hook exists for it, and it cannot be verified without the Stage 12 probe. The probe decides the native hook.
- Spotlights and new hover-preview behaviors in the overlay layer. These are new features, not PDF++ link compatibility.
