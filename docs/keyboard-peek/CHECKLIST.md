# Keyboard Peek-Then-Pin Checklist

Plan status: Stage 5 complete in Steady Links (disposable-Obsidian verified 2026-12-13); Stage 6 is next. Complete one stage per session. At each stage end, record tests and update `HANDOFF.md`, `NEXT-SESSION.md`, and the root commons pointers.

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
- [ ] USER: suggested manual test on your HTML++ setup after the automated gate (`PLAN.md` Stage 4). This now includes Enter (replace tab), Mod+Enter (new tab), and clicking the header expand button while pinned.

## Stage 5 — Steady Links Markdown provider

- [x] Register Markdown provider with stable priority and no dependency on `keepLinksSteady`.
- [x] Cover source/Live Preview, link forms, setting on/off, and HTML++ arbitration.
- [x] Run Steady Links full configured checks and impact-required consumer checks.
- [x] USER: keyboard preview is on by default in Steady Links, via a new `keyboardPeek` setting (default `true`, toggle "Keyboard preview of links" in Settings). User confirmed everything works.

## Stage 6 — PDF/PDF++ evidence gate

- [ ] Use disposable Obsidian profile and synthetic multi-page PDF.
- [ ] Record versions/settings, hover popup vs existing-tab result, focus target, and scroll surface for stock Obsidian and available PDF++ modes.
- [ ] Record go/no-go evidence and supported modes in the handoff; no code changes in this stage.
- [ ] USER: confirm the go/no-go modes; supply PDF++ only if installation is blocked; run the PDF popover-versus-tab check (`PLAN.md` Stage 6).

## Stage 7 — Conditional PDF/PDF++ provider

- [ ] Implement only modes supported by Stage 6 evidence; otherwise record not applicable with rationale.
- [ ] Add page-resolution, scroll, focus, dismissal, no-extra-tab, and provider-arbitration regressions.
- [ ] Run Steady Links, commons, and impact-required consumer checks.
- [ ] USER: confirm the supported-mode list if partial, then run the library test; or record "None: not applicable" (`PLAN.md` Stage 7).

## Stage 8 — Watchword timestamp provider

- [ ] Register timestamp provider using existing commons YouTube parsing and Watchword offline transcript data.
- [ ] Keep peek/pin side-effect-free; support optional existing screenshot and explicit open action only.
- [ ] Test excerpt boundaries, missing data, no network/write/playback, standalone behavior, and coexistence.
- [ ] Run Watchword configured checks and impact-required consumer checks.
- [ ] USER: decide the open-at-timestamp key (recommended: none) and run the Network-tab test (`PLAN.md` Stage 8).

## Stage 9 — Cross-plugin matrix and release readiness

- [ ] Test each provider alone, all pairs, all providers, Emacs, pop-outs, and supported PDF modes.
- [ ] Test unload/re-enable order, hotkey restoration, native behavior outside preview, and zero duplicate sessions.
- [ ] Run impact-required consumer checks and required artifact verification.
- [ ] Run release-check if release is planned; do not tag or flip dependencies without the release gate and separate authorization.
- [ ] **USER DECISION REMINDER:** decide the snapshot-preview console-noise policy (iframe/script/`about:srcdoc` messages). Options and verification steps are in `PLAN.md` under Stage 9. Do not close the initiative without this decision recorded here.
- [ ] USER: release decision (separate authorization only) and the cross-plugin matrix on your own vault (`PLAN.md` Stage 9).
