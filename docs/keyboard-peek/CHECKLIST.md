# Keyboard Peek-Then-Pin Checklist

Plan status: Stage 8 implementation and disposable-profile checks completed 2026-12-13; the real-app manual check remains open. At each stage end, record tests and update `HANDOFF.md`, `NEXT-SESSION.md`, and the root commons pointers.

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

- [ ] Test each provider alone, all pairs, all providers, Emacs, pop-outs, and supported PDF modes.
- [ ] Test unload/re-enable order, hotkey restoration, native behavior outside preview, and zero duplicate sessions.
- [ ] Run impact-required consumer checks and required artifact verification.
- [ ] Run release-check if release is planned; do not tag or flip dependencies without the release gate and separate authorization.
- [ ] **USER DECISION REMINDER:** decide the snapshot-preview console-noise policy (iframe/script/`about:srcdoc` messages). Options and verification steps are in `PLAN.md` under Stage 9. Record the decision before completing Stage 9.
- [ ] USER: release decision (separate authorization only) and the cross-plugin matrix on your own vault (`PLAN.md` Stage 9).

## Stage 10 — Unified HTML-style PDF previews

- [ ] Evaluate variable zoom of the PDF view around the linked highlight, using the incremental-search zoom/focus techniques or HTML++'s preview zoom; keep the highlight visible per zoom level without changing PDF++ settings or saved view state.
- [ ] After Stages 8 and 9, evaluate native/PDF++ hover and prototype a shared HTML-style PDF preview for mouse and keyboard.
- [ ] Preserve supported page, selection, annotation and rectangle highlights, navigation, focus and existing PDF++ behavior; document unsupported modes and safe fallbacks.
- [ ] Verify real painted highlights and interaction parity in disposable profiles, including stock/PDF++, existing-tab mode and pop-outs; run affected checks, browser suites and artifact verification.
- [ ] USER: compare the prototype with native PDF++ hover and decide whether to replace the current default; manually verify the chosen experience in the real app.
