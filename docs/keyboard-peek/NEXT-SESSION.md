# Next Session: Stage 10 — Unified HTML-style PDF previews

Stages 1-9 are complete in code and in disposable-profile verification. Stage 9's results are in `HANDOFF.md` ("Stage 9 complete"). Start Stage 10 from `PLAN.md` ("Stage 10") and the "Stage 10 — implementation starting points" section of `HANDOFF.md`. Stage 10 begins only after the user has answered the Stage 9 decision below; the plan's default applies if the user does not answer.

## State at the end of Stage 9 (2026-12-13)

- Stage 9 changes are uncommitted. Commit or push only when the user authorizes it:
  - obsidian-commons: keyboard-peek `HANDOFF.md`, `CHECKLIST.md`, `PLAN.md`, `NEXT-SESSION.md`, and the root pointers.
  - obsidian-html-plus-plus: new untracked `tests/obsidian-app/keyboard-peek-matrix.spec.ts`. Its `AGENTS.md` change predates this stage and is not part of it.
- Commit identities at the end of Stage 9: commons `c51d5bc`; obsidian-html-plus-plus `198a12e`; obsidian-steady-links `b9131fb`; obsidian-watchword `62c893a`. The three consumer `main.js` bundles were rebuilt with `node esbuild.config.mjs production` and fingerprinted.
- Disposable verification: 29/29 across `keyboard-peek-matrix.spec.ts` (12), `keyboard-preview-pin.spec.ts` (14) and `watchword-peeks.spec.ts` (3). Use original checkouts in `C:\Users\scott\repos`.

## Decisions the user must make (do not decide these for them)

- Snapshot-preview console noise in HTML++ (options (a)-(d) in `PLAN.md` Stage 9). The recommended default (a) applies until the user decides. Before deciding, the plan asks for these checks on a disposable profile, and they were not run in Stage 9: CSS animations in snapshots, the `element.animate` flashes in `html-view.ts`, the find outline in `find-markers.ts`, and embedded-iframe layout.
- Whether to commit and push the Stage 9 changes listed above.
- Release: tagging, flipping `file:` dependencies, or publishing needs separate authorization under the root release gate. The pinned-version backlog in `AGENTS.md` lists the consumers and tests that will need pinning.

## Known gaps and cautions carried forward

- PDF++ is not in the disposable harness, so the Stage 9 matrix does not cover PDF modes. Stage 6-7 PDF evidence stands.
- Stock Ctrl+Enter on a plain or unresolved link inserts a newline in this build; the matrix asserts this baseline, measured with no consumers loaded.
- Mod+Enter during the hold on a claimable link is the peek gesture and pins. Native open outside a preview is only observable on a link no provider claims.
- The commons lockfile was updated with `npm install`, not `npm ci`. Do not run `npm ci` locally on Windows (EPERM risk with esbuild).
- The disposable specs hard-code sibling checkout paths (`C:/Users/scott/repos/...`), like the existing Steady Links and Emacs paths. They are local-only by design.
- Reading-view peeks are unsupported by every provider. Bare timestamps are covered by the timestamp provider in Source and Live Preview only.
- `editorViewOf` resolves a view for a detached editor, like `findFromDOM` did. Consumers that need a live editor must keep checking `view.dom.isConnected`.

## Stage 10 scope (from `PLAN.md`)

- Evaluate variable zoom of the PDF view around the linked highlight, using the zoom and focus techniques in `obsidian-incremental-search` and HTML++'s preview zoom, without changing PDF++ settings or saved view state.
- Prototype a shared HTML-style PDF preview for mouse and keyboard in a disposable profile with synthetic PDFs. Compare it with native PDF++ hover before deciding anything.
- Keep the native mouse and keyboard previews as the default until the user decides. Document unsupported modes and safe fallbacks.
