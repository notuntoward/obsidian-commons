# Next session: Stage 13.3 - PDF backlink highlights

## Start here

Implement **Stage 13.3** from
[`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md#stage-133--backlink-highlights-and-note-navigation).
Stage 13.2's desktop implementation, automated gate and user-reported visual
test passed; see [`../HANDOFF.md`](../HANDOFF.md). Real-device mobile parity
remains unverified. Do not redo accepted preview or copy work.

Read each affected checkout's exact root and applicable nested `AGENTS.md` or
`AGENT.md`. Use original checkouts under `C:\Users\scott\repos` on
`commons-adoption`; print cwd, Git root and branch before work. Use direct
Git Bash, never PowerShell. Inspect current status and preserve any uncommitted
changes; do not assume earlier work was committed or pushed.

Read the relevant sections of the PDF plan: outcome, cross-stage invariants,
the 13.0 decision table and Stage 13.3. Read the newest
[`HANDOFF.md`](HANDOFF.md), [`../HANDOFF.md`](../HANDOFF.md) and
[`../CHECKLIST.md`](../CHECKLIST.md) entries. Consult
[`../testing.md`](../testing.md) for debugging or app-level discrepancies and
[`../LINK-FORMATS.md`](../LINK-FORMATS.md) if link formats change.

## Deliverable and boundaries

- Discover saved Markdown links and embeds to PDFs using resolved destinations
  and cached subpaths/source positions. Preserve duplicate occurrences,
  unresolved targets and updates after edits, renames and deletion.
- Paint independent, colored PDF backlink highlights from saved links, one
  resolved selection per occurrence. Survive text-layer virtualization and
  recreation, zoom/rotation, simultaneous views and reload; visibly report
  ambiguous or unresolved targets rather than highlighting the wrong text.
- Support overlapping backlinks, source occurrence navigation, the agreed
  sidebar and note workflows. Investigate the exact note-creation behavior:
  the plan does not equate copy/auto-paste with creating a note. Ask if a
  consequential user-facing choice remains undecided.
- Test coexistence with Incremental Search's native PDF find, PDF++ enabled
  and absent, and existing HTML++ annotations. Preserve each plugin's layers,
  selection and search. Do not identify every backlink by PDF++'s transient
  `.selected` span.
- The exit requires the correct painted selection and source occurrence after
  reload, with unchanged PDF bytes. Copying without saving a Markdown link
  must not produce a durable backlink.

No PDF-file writes, direct annotation engine, plugin renaming, settings or ID
migration, disabling PDF++, vault relinking, dependency pinning, tag, release
or Stage 14 work is authorized by this handoff. Preserve Steady Links behavior,
existing settings precedence, previews, selection-copy controls and HTML
annotation behavior. Preserve current mobile support without claiming parity.

## First steps and evidence

1. Run `node scripts/inventory.mjs impact` before and after source or contract
   changes. Inspect the affected sibling instructions and findings only when
   required by the impact report or the task.
2. Read HTML++'s `src/view/html-view.ts` `refreshBacklinks` and
   `openBacklink`, `src/view/annotation-sidebar.ts`, and their existing tests
   before designing shared discovery. Inspect `commons/src/pdf/index.ts`,
   `pdf-plus-format.ts`, and existing ownership/navigation adapters for
   selection resolution and lifecycle. Reuse platform and commons facilities;
   keep undocumented Obsidian accesses in guarded commons internals.
3. Begin with a synthetic PDF and two saved link occurrences in disposable
   notes. Add a focused regression before the implementation, verify its
   expected pre-fix failure, and assert painted glyph coverage and exact source
   occurrence through the real user interaction. Then add duplicate, overlap,
   unresolved, lifecycle and coexistence cases without weakening the first.
4. Use the existing HTML++ disposable Obsidian harness with synthetic data,
   isolated profile/vault and loopback automation; verify the loaded artifact,
   runtime and fixture limitations. Never automate against a personal vault.
   Assert persisted note and PDF bytes, the actual paint layers and navigation,
   not merely a CSS class, saved state or a success notice.
5. Run focused tests during iteration. Commons `AGENTS.md` gates the full
   `npm run check` and impact-selected consumer checks until the user verifies
   the implementation or explicitly requests the full gate. Build and verify
   affected consumer artifacts in their original checkouts; report browser/app
   tests, skipped cases and real-app acceptance separately.
6. Update the checklist and newest-first handoffs. Publication needs separate
   authorization. Continue authorized work rather than pausing at an arbitrary
   checkpoint.

## Useful existing evidence

- `obsidian-html-plus-plus/tests/view/navigation.test.ts` exercises HTML
  backlink discovery, source navigation and overlaps;
  `tests/playwright/annotation-sidebar.spec.ts` covers sidebar interactions.
- `obsidian-html-plus-plus/tests/obsidian-app/pdf-plus-copy-golden.spec.ts`
  tests seven PDF-copy scenarios and six PDF++ 0.40.31 interoperability
  goldens. Its synthetic fixtures and `harness.ts` are starting points, not
  proof of the new overlay behavior.
- Stage 13.2's full gate passed: commons 912 tests; Incremental Search 575,
  Steady Links 1,322 and HTML++ 302 unit tests in their builds; HTML++ 206
  browser tests and seven disposable PDF-copy cases. These are historical
  results for unchanged inputs, not a validation of Stage 13.3.
- Earlier intermittent PDF.js worker/injection errors remain unexplained.
  Do not suppress them or claim they were fixed.
