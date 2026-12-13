# Next Session: Stage 8 — Watchword timestamp provider

Implement Stage 8 from `PLAN.md`, using the existing offline Watchword transcript data and commons YouTube parsing. Read the exact applicable instructions in commons and the original Watchword checkout, plus the relevant Stage 8 plan and handoff entries. Verify checkout identity and branch, inspect existing code and worktree changes, and follow the source-change impact and consumer-validation workflow. Use the existing click action rather than adding an open-at-timestamp key unless the user decides otherwise. Do not proceed to Stage 9 in the same session.

Stage 7's keyboard-triggered native PDF/PDF++ preview is implemented and verified in a disposable Obsidian profile. See `HANDOFF.md` for the exact checks, artifacts, limitations, and user verification still needed; check Git for current publication status.

- Verify the actual loaded Steady Links artifact in the user's Obsidian only with appropriate authorization. Check a linked PDF selection, early pin, scrolling, dismissal, opening, and a real pop-out; do not test against personal data with an automated regression.
- PDF++ existing-tab redirect is unsupported and must not be hijacked; the PDF-to-note direction remains out of scope. Preserve mouse behavior.
- Stage 8 covers the separate Watchword timestamp provider. Read the plan and exact applicable checkout instructions before proceeding, and obtain any required user decision. After Stage 9, Stage 10 evaluates and develops a unified HTML-style PDF preview for mouse and keyboard; read the Stage 10 starting points and Stage 7 evidence in `HANDOFF.md` first, and keep the native default pending the user's prototype decision.
- Commons and both affected consumers are on `commons-adoption`; use original checkouts. Do not commit, push, tag or change runtime links without authorization.
