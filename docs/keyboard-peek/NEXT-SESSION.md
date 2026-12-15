# Next Session: Stage 12 — Follow PDF++ link formats without PDF++ installed

Stage 10 is complete and Stage 11 is implemented as an unreleased prototype (committed and pushed on `commons-adoption`; not in any release). Stage 12 makes every PDF++ link format usable in stock Obsidian. Read `PLAN.md` (Stage 12) before starting; read `../testing.md` before touching preview code.

## State at handoff (2026-12-15)

- Stages 10 and 11 are committed and pushed on `commons-adoption` (commons, Steady Links, HTML++), along with two pre-existing dirty repos from unrelated work (incremental-search, perplexity-saver). Commit hashes are in the push output, not recorded here.
- `node scripts/inventory.mjs check all` was run and is green (14/14 projects; commons 412 tests).
- `obsidian-commons` carries a one-character edit in `docs/modal-appearance.md` (`#` -> `##`) that was not part of this work; it was committed as-is with the Stage 11 work.
- Stage 11 defaults are unchanged apart from two review points: the shared header now shows an icon-only open button on PDF previews (mouse and keyboard), and stock (no PDF++) previews are no longer hidden while waiting for a controller. The `unifiedPdfPreview` prototype flag (default off, not in the settings UI) gates the rectangle-link preview change. The user has not yet compared the prototype against native PDF++ hover.

## Starting points for Stage 12

- Common subpath parser: `parsePdfSubpath` in `obsidian-commons/src/pdf/index.ts` (already handles `page`, `selection`, `annotation`, `rect`; add `offset`, `search` evaluation).
- Target finding already maps a subpath to a page region in the rendered DOM: `findPdfPreviewTarget` in the same file; it currently requires the PDF++ viewer bridge (`resolvePdfViewer` requires `win.pdfPlus`). The Stage 12 resolver must work without it, using only `view.contentEl` DOM (`page[data-page-number]`, `section[data-annotation-id]`, text spans, or a `pageEl` + viewport math like `rectRegion`).
- Link open path: `openPdfLink` in `obsidian-steady-links/src/pdfPreview.ts` passes `eState: { subpath }` via `openFileInLeaf`. The stage should hook navigation at the leaf-open level (see the Stage 12 plan), not by intercepting clicks.
- Producer trace evidence (from Stage 11, in the Stage 11 handoff entry): both entry points emit `hover-link` with source `preview`; rectangle links are embeds in reading view and emit none. Reading view and source mode both need coverage.
- Disposable harness: `tests/obsidian-app/` in `obsidian-html-plus-plus`; stock mode = launch without the `pdfPlus` option. Reuse the fixture and the structure of `pdf-unified-preview.spec.ts`; run with `npx playwright test --config playwright.obsidian.config.ts <spec>` and keep the required disposable gate green (`docs/testing.md`).

## Stage 12 in one line

Opening a PDF++ link without PDF++ installed lands on the exact linked target (page, selection, annotation, rect, offset; `search` if feasible), from every entry point, without changing anything when PDF++ is installed.

## Stage 11 leftovers (not blocking Stage 12)

- Pop-out coverage for the unified preview; reading-view mouse preview for rectangle links (embeds emit no `hover-link`); zoom/outline without the PDF++ bridge (needs the Stage 12-style native resolver).
- HTML++ still has its own `.hpp-preview-open` button; the shared one exists but HTML++ has not adopted it.
- Full Stage 11 end-of-stage decision is the user's: compare the unified prototype with native PDF++ hover and decide whether it replaces the default.
