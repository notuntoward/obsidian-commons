# Next Session: Stage 10 Preview Regressions and Unified PDF Preview Evaluation

Stage 10 is under regression review, not accepted as complete. The user reports a PDF++ annotation-link hover that remains tiny and has no zoom controls, and HTML++ previews with intermittent small zoom, a stack of rectangles instead of one joined multi-line outline, and a clipped leading character. See the newest entry in `HANDOFF.md` and the preview-specific test rules in `../testing.md` before touching implementation.

## User scope and validation gates

- The user says PDF++'s PDF-to-Markdown preview is already broken and does not need to be preserved. A unified HTML-style PDF preview may replace that preview surface; this does not authorize removing other PDF++ features or silently changing the default.
- Do not run the full gate until the user has verified the work. `npm run check` and any `node scripts/inventory.mjs check` (single consumer or `all`) run only after the user has reviewed and confirmed the stage's fixes, or when they ask — not mid-iteration, not even at stage completion. `inventory.mjs impact` is cheap and may be used any time. If commons seems globally broken before that, say so and why first; never run it "just to be safe". This is now also pinned in AGENTS.md ("Task scope and validation"). Note 2026-12-14: the full consumer sweep for the Stage 10/11 change set was run once (all 12 consumers PASS); do not repeat it until the user has verified the stage and asks.
- Commons and consumer worktrees already contain uncommitted Stage 10 changes. Inspect each original checkout's status and instructions first; preserve all existing edits and do not reset, overwrite, commit, or create another checkout.
- HTML++ `npm run build` passed after temporary probe cleanup (301 tests and bundle), but `npm run test:browser` fails before running specs because `tests/playwright/obsidian-editor-mock.ts` does not export runtime `Platform`, imported by commons keyboard modules. Resolve that test-mock mismatch before trusting the browser regression suite.

## Required first investigations

1. Reproduce the exact PDF++ `annotation=<id>` Markdown link path and record the hover event producer, `hoverParent`, target element, owner window, actual popover, PDF.js page/text-layer readiness, scale and controls. Test the same user trigger and view mode; a keyboard-peek `selection=` test is not a substitute.
2. Build a small synthetic HTML snapshot matching the wrapped target's actual inline structure. Assert the highlight's rendered line rects, first and last glyph edges, one joined outline, actual paint and zoom after repeated opens. The previous test that expected one outline segment per line encoded the wrong UI.
3. Add or revise the regression assertions before implementation changes and verify each expected pre-fix failure. Do not treat an existing SVG/path or an in-memory scale value as proof of the visible result.
4. Consolidate target geometry, fit calculation, outline/spotlight and centering in commons; keep only HTML iframe and PDF.js measurement/zoom adapters surface-specific. Rebuild and fingerprint the exact consumer artifact loaded by each disposable test.
5. Prototype one HTML-style PDF preview for mouse and keyboard in the disposable profile. Compare supported page, selection, annotation and rectangle cases, PDF++ present/absent, pop-outs, pin/dismiss/open and side effects before changing defaults.

Do not mark Stage 10 complete or run the full inventory gate until the reported outcomes pass targeted regressions and the user requests the final inventory run.
