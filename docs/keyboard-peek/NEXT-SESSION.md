# Next Session: Stage 6 — PDF/PDF++ capability evidence gate

## Where to start

- Stage 6 is an **evidence-gathering** stage. No source changes are expected; if you find yourself editing code, stop.
- The artifact is a recorded go/no-go per PDF mode in `docs/keyboard-peek/HANDOFF.md`, plus CHECKLIST updates.
- Commons library code must not change. Do not change HTML++, Steady Links, or Watchword sources.

## Read first

1. `AGENTS.md` (commons) and, if Obsidian is used via a plugin under test, the Steady Links `AGENTS.md`
2. `docs/keyboard-peek/PLAN.md` — Stage 6 and the shared architecture invariants
3. `docs/keyboard-peek/CHECKLIST.md` and `docs/keyboard-peek/HANDOFF.md` (Stage 5 entry and earlier stages)
4. `docs/HANDOFF.md` and `docs/CHECKLIST.md` (short root pointers)
5. Stage 5 handoff notes for the disposable-Obsidian harness pattern: HTML++'s `tests/obsidian-app/harness.ts` (hidden-desktop launch, isolated `--user-data-dir`, synthetic vault) can install plugins into a throwaway profile; the Steady Links repo has no such harness and HTML++'s harness always installs HTML++.

## Goal (from PLAN.md Stage 6)

Collect evidence before implementing any PDF provider. Use a disposable Obsidian profile and a synthetic multi-page PDF. Record exact Obsidian and PDF++ versions, relevant Page Preview / PDF++ settings, and the target link form (`[[file.pdf#page=3]]` and the supported Markdown equivalent), and whether a hover produces a popover or opens/activates a tab.

For each stock Obsidian and PDF++ mode tested:

- What the actual scroll surface is; whether it can receive focus; whether keyboard events reach it; how page changes map to scrolling; whether the surface remains alive after modifier release.
- Specifically test PDF++'s existing-tab-versus-popover option.
- Do not infer behavior from class names or docs alone; record a minimal DOM/behavior observation and a bounded test result or screenshot note (no personal PDF content).

## Exit criteria

- A reproducible disposable-profile test or documented manual observation covers stock Obsidian PDF preview and each available PDF++ preview mode; no real-vault automation or personal PDF data.
- The handoff records version/settings, link form, popup/tab outcome, focus target, scroll surface, and a go/no-go decision per mode.
- If a mode opens an existing tab and has no preview popover, mark it unsupported; do not hijack navigation or claim the generic adapter supports it.
- No source/build checks are required for this evidence-only stage. If PDF++ cannot be exercised in the disposable environment, record the exact missing evidence and leave Stage 7 conditional rather than claiming support.

## End-of-stage user step (from PLAN.md)

- **Decision (go/no-go gate):** after the evidence record is written, the user confirms which PDF modes Stage 7 may implement. Recommended: only modes with a focusable popover surface. Modes that open an existing tab stay unsupported.
- **Approval, only if blocked:** if PDF++ cannot be installed into the disposable profile from this environment, the user either supplies a copy of the same version or approves the download source. Nothing else in this stage needs approval.
- **Suggested test:** in each PDF++ mode the user uses, hover a `[[file.pdf#page=3]]` link to a PDF they are willing to open (no personal content needed), then report whether the hover shows a popover or opens/activates a tab.

## Ground rules

- Do not change any repository's source. Disposable profile and synthetic PDFs only. No real-vault automation.
- Record evidence in `docs/keyboard-peek/HANDOFF.md` (newest first) and tick `CHECKLIST.md` Stage 6; keep `docs/keyboard-peek/PLAN.md` status line current.
- Do not commit, push, or tag unless the user asks.
- Stage 7 stays untouched until the user confirms the go/no-go modes.
