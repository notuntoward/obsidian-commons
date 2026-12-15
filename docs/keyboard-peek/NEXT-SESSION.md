# Next Session: Stage 11 — Unified HTML-Style PDF Previews

Stage 10 (PDF++ and HTML++ Preview Zoom) is complete. The user confirmed it on 2026-12-15 after the regression fixes in the 2026-12-14 entries and the outline, pan and zoom follow-ups of 2026-12-15 in `HANDOFF.md`. Stage 11 is next: evaluate and prototype a unified HTML-style PDF preview for mouse and keyboard in disposable profiles. Start from the "Stage 11 — implementation starting points" section of `HANDOFF.md` and the Stage 7 evidence record there. Read `../testing.md` before touching preview tests.

## Starting state (uncommitted; preserve it)

Nothing from Stages 10 or 11 is committed. Do not reset, stash, overwrite, commit, push or create another checkout unless the user asks. Inspect `git status` in each original checkout first, because Stage 10 edits from earlier sessions may also be present.

- `obsidian-commons` (branch `commons-adoption`), 2026-12-15 edits: modified `docs/keyboard-peek/HANDOFF.md`, `src/geometry/scroll.ts`, `src/keyboard-peek/surface.ts`, `src/pdf/index.ts`, `src/preview-focus/index.ts`, `src/preview-focus/readable.ts`, `src/search/outline-overlay.ts`, `tests/keyboard-peek-session.test.ts`, `tests/preview-focus.test.ts`, `tests/search-outline.test.ts`; untracked `src/preview-focus/backdrop.ts`, `src/preview-focus/xheight.ts`, `tests/preview-backdrop.test.ts`, `tests/xheight.test.ts`.
- `obsidian-steady-links`: modified `src/pdfPreview.ts` (16 ms controller retry; passes the note x-height ratio).
- `obsidian-html-plus-plus`: modified `src/view/hover-preview.ts`, `src/view/preview-zoom.ts` (underline option removed; perceived-size zoom), `tests/obsidian-app/preview-zoom.spec.ts`, `tests/obsidian-app/pdf-annotation-link.spec.ts`.

## Verification state

- Commons: the five targeted files pass (100 tests: keyboard-peek-session, preview-focus, preview-backdrop, search-outline, xheight), and `tsc --noEmit` was clean after the last source edit. The full `npm run check` has not been run since 2026-12-14.
- The disposable specs `preview-zoom.spec.ts` and `pdf-annotation-link.spec.ts` were re-run on 2026-12-15 after the 2026-12-15 edits: 7 passed. Two outline-alignment tolerances in `preview-zoom.spec.ts` moved from 2 px to 4 px to account for the new padding. Re-run both specs after any further change to the shared preview path (see `../testing.md`, "Required disposable runs for preview changes").
- Bundles: the HTML++ and Steady Links `main.js` files were rebuilt with the 2026-12-15 commons changes; each contains the `measureText("x")` x-height probe. Rebuild after any further source change.
- Inventory sweep run 2026-12-15 at the user's request: `node scripts/inventory.mjs check all`. 13 projects passed; `obsidian-html-plus-plus` failed on 2 pre-existing unit tests (stale mocks vs. the shared path header). Fixed by updating the two tests to the shared-header contract plus a small `tests/view/test-dom.ts` helper that gives jsdom elements Obsidian's `createEl`/`createSpan`; `inventory.mjs check obsidian-html-plus-plus` then passed (301 tests, bundle rebuilt). No product code changed for the fix.

## Measurements to carry forward

- PDF reveal in the disposable profile, Ctrl-down to enhanced viewer: about 1380 ms. The popover mounts at about 730 ms (including the 400 ms hold delay); PDF++ mounts the viewer about 350 ms later and PDF.js paints the first canvas about 240 ms after that. Commons controls only the last segment, about 100 ms. Stage 11 may remove part of the PDF++ mount cost; measure again with a temporary probe that is deleted afterwards.
- HTML preview reveal has no measured baseline. A minimal `<mark>` fixture in the timing probe never mounted its iframe; use the `preview-zoom.spec.ts` fixture flow (mouse hover, Ctrl, and a wait for the link to resolve) before comparing.
- The perceived-size zoom was measured with canvas x-height ratios: Times, Latin Modern and Computer Modern about 0.45; Calibri 0.46; Segoe UI 0.50; Arial 0.52. The synthetic fixture is sans-serif and is neutral, so real serif PDFs need a manual check.
- Open items from earlier stages: the Yan Fig 4 link resolves to a small caption highlight, so automatic chart framing is not implemented; `selection-link.spec.ts` "flash" is timing-flaky (about 1 in 4 runs); a pop-out note-pin test has an intermittent IPC error that passes when run alone.

## Stage 11 steps

1. Re-run the two disposable specs once more against the exact tree you start from (cheap sanity baseline), then trace the exact Obsidian and PDF++ hover producers
2. Inspect HTML++'s real preview (`src/view/hover-preview.ts`, `src/view/preview-zoom.ts`) and the commons pieces it uses. Compare the stock PDF popover with a prototype that puts HTML-style chrome around the native viewer before building a new renderer.
3. Add failing regressions first for each target type (text selection, annotation, and rectangle links, which are native-only and emit no `hover-link`). Assert painted highlight regions, page and scroll state, and interaction (pin, scroll, dismiss, focus restoration). Verify each expected pre-fix failure.
4. Prototype the unified surface for mouse and keyboard in a disposable profile with synthetic PDFs. Cover stock Obsidian, PDF++ default, PDF++ existing-tab mode (which must not be hijacked), main and pop-out windows, and coexistence with HTML++ and Steady Links. Check for duplicate previews, tab activation, network requests and vault writes.
5. Keep the native mouse and keyboard previews as the default. Do not change defaults or settings without the user decision below.

**End-of-stage user step:** compare the prototype with the native PDF++ hover preview and decide whether the unified style replaces it. Manually check the chosen experience in your vault, including a pop-out, and report the first failing step.
