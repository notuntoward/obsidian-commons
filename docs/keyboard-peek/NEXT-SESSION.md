# Next session: Stage 13.4 - PDF notes and shared controls

## Start here

Begin **Stage 13.4** in
[`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md#stage-134--shared-controls-sidebar-and-pdf-specific-link-actions).
The user accepted the Stage 13.3 desktop checkpoint, including the final
lighter highlight, and requested a new session for the next stage. Do not redo
accepted copy, preview or backlink work. Its unverified virtualization,
PDF++ selection coexistence and real-device mobile gaps remain open; do not
describe them as proven.

Read each affected checkout's exact root and applicable nested `AGENTS.md` or
`AGENT.md`. Use original checkouts under `C:\Users\scott\repos` on
`commons-adoption`; print cwd, Git root and branch before work. Use direct
Git Bash, never PowerShell. The user requested committing and pushing all
existing Stage 13.3 changes before Stage 13.4; verify publication in both
commons and HTML++ before starting implementation. No tag or release is
authorized.

Read the plan's outcome, invariants, decision table and Stage 13.4; then read
the newest [`HANDOFF.md`](HANDOFF.md), [`../HANDOFF.md`](../HANDOFF.md) and
[`../CHECKLIST.md`](../CHECKLIST.md) entries. Consult
[`../testing.md`](../testing.md) for debugging or app-level discrepancies and
[`../LINK-FORMATS.md`](../LINK-FORMATS.md) for link-format changes.

## Scope and boundaries

- The user deferred PDF note creation and PDF sidebar navigation from Stage
  13.3 to this stage. Inspect the existing HTML++ note and sidebar workflows
  and the recorded decisions before designing the PDF equivalents. Ask when
  an important user-facing behavior is not specified; do not equate copying
  or auto-pasting a link with creating a note.
- Extract only proven shared palette, copy and sidebar pieces; preserve
  HTML-specific controls, accepted layouts, focus and keyboard behavior.
- The plan also calls for PDF rectangle selection/link/embed creation,
  page/view links and outline/thumbnail actions. Verify coordinates against
  zoom, rotation and crop boxes and compare PDF++ fixtures as specified.
- Preserve saved-link-derived PDF highlights and source navigation, unchanged
  PDF bytes, PDF++ coexistence, Steady Links, existing HTML annotations and
  settings precedence. A highlight disappears when its last saved link is
  removed, as the user requested.
- No PDF-file writes, direct annotation engine, plugin renaming, settings or ID
  migration, disabling PDF++, vault relinking, dependency pinning, tag,
  release or Stage 14 work is authorized by this handoff. Preserve mobile
  support without claiming parity.

## Evidence and workflow

1. Run `node scripts/inventory.mjs impact` before and after source or contract
   changes. Read sibling instructions and findings when the report or task
   makes them relevant. Search platform and commons facilities before adding
   shared logic; keep undocumented Obsidian accesses in guarded internals.
2. Use synthetic fixtures and the existing disposable Obsidian harness with an
   isolated profile/vault and loopback automation. Verify the loaded artifact,
   actual user input path, painted result and persisted bytes. Never automate
   against a personal vault.
3. Add focused regressions before behavioral changes and verify the expected
   pre-fix failure. Run targeted tests during iteration; commons `AGENTS.md`
   requires user verification before its full and impact-selected consumer
   gates. Build and verify affected artifacts in their original checkouts.
4. The Stage 13.3 final gate passed: commons 916 tests; Incremental Search 575,
   Steady Links 1,322 and HTML++ 302 unit tests in their builds; HTML++ 206
   browser tests and 26 disposable preview/backlink cases. Two tests timed out
   during the initial parallel run; sequential full reruns passed. The HTML++
   artifact SHA-256 is
   `83b24e23327b03abca7075c151bd6f8e42ef0267a5f9717a0c8f32ff5ff14203`.
   Reuse this evidence only while its inputs remain unchanged.
5. Stage 13.3's disposable tests cover reload, reopen, zoom/rotation,
   overlapping and simultaneous views, stock text selection, source edits,
   rename/deletion and Incremental Search coexistence. PDF++ 0.40.31's own
   layer blocked selection in the disposable fixture even with HTML++
   disabled. The user reported their selection interaction worked, but that
   does not establish the fixture's PDF++-enabled case. Actual page
   virtualization and mobile parity were not verified.
6. Update the checklist and newest-first handoffs. Publication needs separate
   authorization. Continue authorized work rather than pausing at an
   arbitrary checkpoint.
