# Next session: Stage 13.2 - PDF selection links and copy workflow

## Start here

Continue the HTML++/PDF++ integration at **Stage 13.2**, not Stage 14.
Stage 13.0 and Stage 13.1's desktop checkpoint are validated. Implement the next
ready copy-workflow work; do not repeat already accepted preview repairs.

Read the exact root `AGENTS.md` in every checkout you use. Work in the original
repositories under `C:\Users\scott\repos`, on `commons-adoption`; print cwd,
Git root and branch before work. Do not create another checkout, switch branches,
search for vaults or change vault links/settings. Preserve unrelated dirty work.
Use direct Git Bash, never PowerShell or a PowerShell-backed runner.

Read only the relevant current material:

1. [`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md): outcome/boundaries,
   recorded 13.0 decisions, cross-stage invariants, and Stage 13.2.
2. The newest entries in [`HANDOFF.md`](HANDOFF.md) and
   [`../HANDOFF.md`](../HANDOFF.md), plus [`CHECKLIST.md`](CHECKLIST.md).
3. [`../testing.md`](../testing.md) before debugging or changing previews;
   [`../LINK-FORMATS.md`](../LINK-FORMATS.md) for changed link formats.

## Deliverable

Without requiring PDF++, select text in Obsidian's native PDF view and use the
agreed palette/copy controls to create a PDF++-compatible link. Pasting the link
into a note and following it must reveal the exact selected text, with PDF++
enabled and absent. Preserve page, sparse text-item IDs, character offsets,
color, escaping and copy-preset/template semantics. Unsupported or stale
selections must produce visible feedback, not a wrong or success-shaped link.

Reuse compatible HTML++ copy-preset formatting and controls; add PDF-specific
fields without changing existing HTML templates, copying or auto-paste.
Cover denied clipboard access and missing/stale destination editors. Copying
alone does not create a durable backlink highlight: the link must be saved in
a note. Backlink rendering is Stage 13.3, not part of this deliverable.

**No PDF-file writes.** Direct annotation engines/writing are separately gated
in Stages 13.5/13.6. No plugin renaming, ID/settings migration, PDF++ disabling,
tag/release, dependency flip or Stage 14 infrastructure is authorized here.

## Begin with the smallest real case

1. Run `node scripts/inventory.mjs impact` before changing source/contracts.
2. Inspect Obsidian/PDF.js's available selection APIs and existing adapters;
   keep undocumented Obsidian access in `src/internals.ts`. Inspect existing
   HTML++ selection/copy code before introducing another formatter or palette.
3. Start with one ordinary single-line selection and a real copy gesture.
   Add a focused regression that fails without the new workflow. Capture its
   actual clipboard payload, not a generated constant or internal state only.
4. Open that original payload through the normal link gesture in both native
   and PDF++ paths. Use a constrained viewport and competing text so a
   page-only jump cannot pass. Assert exact selected text, visible glyphs and
   painted arrival behavior. Verify that copying did not modify PDF bytes.
5. Add complexity incrementally: second repeated occurrence, `office`
   ligature, split-font tokens, multiline and rotated text. Preserve every
   simpler passing case. Use the existing six copy goldens as compatibility
   evidence; do not regenerate or weaken them to fit an implementation.
6. Exercise multiple windows, light/dark themes and keyboard controls. Preserve
   Steady Links alone and PDF++ coexistence. Use focused tests and fast bundles
   during iteration, with exact artifact verification in the original repos.
7. Give the user a concrete synthetic manual batch with exact expected phrases
   and visible pass/fail signs. Full commons/consumer gates remain subject to
   root `AGENTS.md`: user verification first, or an explicit full-gate request.
   Continue independent authorized work without inventing checkpoint pauses.
8. Update the checklist and newest-first handoff. Publication of new Stage
   13.2 work needs its own user authorization.

## Code and evidence pointers

- `commons/src/pdf/index.ts`: target geometry, sparse item IDs, scrolling,
  readable zoom, arrival flashes and rectangle embeds.
- `commons/src/pdf/{ownership,navigation,reading-preview,preview-enhancer}.ts`
  and `src/keyboard-peek/link-providers.ts`: shared ownership and providers.
- `commons/src/links/syntax.ts`, `src/links/formats.json`, and
  `src/pdf/pdf-plus-format.ts`: owned syntax and PDF++ compatibility.
- `obsidian-html-plus-plus/src/view/html-view.ts`: existing HTML selection,
  palette, copy presets and saved-note workflows; read relevant ranges only.
- `obsidian-html-plus-plus/tests/obsidian-app/pdf-plus-copy-golden.spec.ts`:
  six real PDF++ 0.40.31 UI-copy outputs and reciprocal native navigation.
- The same test folder's `pdf-selection-preview.spec.ts`,
  `pdf-reported-regressions.spec.ts` and `fixtures/build-synthetic-pdf.ts`:
  exact glyph/contour checks and deterministic PDFs.
- Its `harness.ts` and `README.md`: isolated temporary vault/profile, verified
  production artifacts, loopback automation and owned-process cleanup.
  Never automate regressions in the user's real vault.

## Accepted baseline and remaining limitations

Steady Links' PDF keyboard/reading settings take precedence while it is loaded;
HTML++ supplies the fallback. Navigation and rectangle embeds are reference
counted across independently bundled consumers. Preserve opt-outs and both
plugin load/unload orders. `search=` links now dispatch PDF.js find without
requiring Enter; the former page-1-only fallback is no longer the baseline.

The user accepted the manual repair batch, explicitly including notes 03/05,
and ownership/settings note 04. Full gate: commons 909 tests; all 12 required
consumers pass. HTML++: 301 units/206 browser cases; Steady Links: 1,322 units;
Watchword: 761 units/23 browser cases. Final preview/HTML arrival app run:
26 passed. Source bundles were verified; no further source changes were
needed for publication. Find current commit tips with Git rather than
treating old hashes in historical entries as the current checkout.

Real-device mobile verification is still open; preserve current support and
do not claim mobile parity from desktop/emulation results. Earlier intermittent
PDF.js worker/injection errors did not recur in the final preservation runs
but remain unexplained. Do not suppress them or claim they were fixed.
General PDF-preview startup performance was not benchmarked against Stage 11.
