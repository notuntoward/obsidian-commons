# Keyboard Peek-Then-Pin Checklist

Plan status: Stages 1-10 complete (Stage 10 confirmed by the user 2026-12-15). Stage 11 is next: unified HTML-style PDF previews. The user says the existing PDF++ PDF-to-Markdown preview need not be preserved, but no default switch is authorized yet. At each stage end, record tests and update `HANDOFF.md`, `NEXT-SESSION.md`, and the root commons pointers.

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

- [ ] Evaluate native/PDF++ hover and prototype a shared HTML-style PDF preview for mouse and keyboard in disposable profiles with synthetic PDFs. Done so far (2026-12-15, uncommitted): producer trace for both entry points; commons rectangle targets and a shared open button; Steady Links prototype flag `unifiedPdfPreview` (default off); disposable spec `pdf-unified-preview.spec.ts` (7 tests) covering rectangle, annotation and page targets, defaults, existing-tab mode and stock Obsidian. Pop-outs and a reading-view mouse preview for rectangle links are not covered.
- [ ] Preserve supported page, selection, annotation and rectangle targets, navigation, focus and ordinary link clicks; the user says PDF++'s broken PDF-to-Markdown preview surface need not be preserved, but other PDF++ features remain in scope. Retain Stage 10 Preview Zoom behavior if required; document unsupported modes and safe fallbacks. Defaults are unchanged and guarded by disposable tests; Stage 10 zoom/pan/pin specs still pass (14/14 with the new spec).
- [ ] Verify actual painted highlights and interaction parity in disposable profiles, including stock/PDF++, existing-tab mode and pop-outs; run affected checks, browser suites and artifact verification. Painted region, page/scroll state, pin, zoom, scroll, dismiss and focus return are asserted for the rectangle target; full `npm run check` and the inventory sweep are still deferred, and pop-outs are untested.
- [x] USER (decided 2026-12-15): the unified preview is promoted to the default. A rectangle PDF link now previews as the native viewer with the region outlined, and the shared chrome (path header with the open button) appears even without a PDF++ bridge. `unifiedPdfPreview: false` in data.json restores the previous behavior; there is no settings UI for it. Manual verification in the user's own vault, including a pop-out, is still the user's to do.

## Stage 12 — Follow PDF++ link formats without PDF++ installed

- [ ] In the disposable stock profile, probe how the native PDF view receives the subpath (open state, ephemeral state, load timing, pop-outs) and record the exact shapes and DOM anchors.
- [ ] Commons: native target resolver for `page`, `selection`, `annotation`, `rect`, `offset` (and `search` if feasible); ignore `color`/`width`; no PDF++ references; never throws.
- [ ] Steady Links: apply the resolver on PDF leaf open when PDF++ is absent; single path covering clicks, keyboard peek open, and the preview open button.
- [ ] Disposable stock-Obsidian spec covering every in-scope subpath shape from source mode, reading view and the peek open action, plus unit tests for the mapping and the PDF++-present no-op.
- [ ] Decide pop-out behavior and record it; run `npm run check` in commons and consumers, `node scripts/inventory.mjs check all`, rebuild and verify artifacts.
- [ ] USER: with PDF++ disabled or removed, open representative `page`/`selection`/`annotation`/`rect`/`offset` links from source mode, reading view and the keyboard peek, including one pop-out; report the first failing case.
