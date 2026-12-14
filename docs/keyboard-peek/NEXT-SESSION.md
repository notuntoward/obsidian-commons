# Next Session: Stage 10 — PDF++ and HTML++ Preview Zoom

Stage 9 is complete. Start Stage 10 using the detailed implementation prompt the user will provide in the next-session kickoff. That prompt is authoritative for behavior, scope, implementation constraints, and acceptance criteria; this stage file intentionally does not pre-decide them. Do not begin implementation from inferred details, and do not fold in Stage 11's unified HTML-style PDF preview unless the prompt explicitly includes it.

Before implementation, read the applicable repository instructions, `PLAN.md` Stage 10, and the current Stage 9 handoff below. Verify the original checkouts and branches named by the kickoff, then run the impact report for the actual target. The prompt will determine which repositories and checks are in scope.

## Current baseline

- Stage 9's PDF++ 0.40.31 matrix is in HTML++'s disposable Obsidian harness: five tests cover Markdown page links with and without an existing PDF tab, both values of `hoverPDFLinkToOpen`, and the native-only cropped rectangle embed. The harness loads pinned official assets and uses synthetic PDFs.
- The snapshot-noise decision is implemented preview-only: scripts and blocked frame sources are removed from the preview copy; captured files, the readable HTML view, animations, and iframe layout are unchanged.
- Stage 9's full disposable suite passed 35 tests with one documented skip. HTML++ lint and its 301-test unit suite passed. See `HANDOFF.md` for details.
- Stage 9 publication: HTML++ `3fc17c9` and commons `feb058c` on `commons-adoption`. No release, tag, or dependency flip was made; those remain separate gates.

Stage 11 remains the separate unified HTML-style PDF preview evaluation. Do not start it in this session.
