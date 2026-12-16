# Next Session: Stage 13.0 — HTML and PDF annotation integration

Stage 12 is complete (2026-12-16). Stage 13.0's scope, decisions and six real PDF++ UI-generated copy-output goldens are recorded in [`../pdf-annotator/PLAN.md`](../pdf-annotator/PLAN.md). The user chose to keep its rendered-target gate open.

Next: verify actual rendered selection targets in both disposable viewer paths, using constrained geometry that distinguishes correct navigation from an already-visible target. The goldens' parsed indices resolve to the intended text, but that is not proof of actual viewer navigation. Read `../testing.md` before changing preview code. The former multi-format Stage 13 is now deferred as Stage 14; reassess overlap only after Stage 13.

## State at handoff (2026-12-15)

- Stages 10 and 11 are committed and pushed on `commons-adoption` (commons, Steady Links, HTML++), along with two pre-existing dirty repos from unrelated work (incremental-search, perplexity-saver). Commit hashes are in the push output, not recorded here.
- `node scripts/inventory.mjs check all` was run and is green (14/14 projects; commons 412 tests).
- `obsidian-commons` carries a one-character edit in `docs/modal-appearance.md` (`#` -> `##`) that was not part of this work; it was committed as-is with the Stage 11 work.
- Stage 11 defaults remain in force (user decision 2026-12-15): the unified preview is the default, with `unifiedPdfPreview: false` in data.json as the opt-out. Its remaining gap, pop-out coverage, was completed in Stage 12.
- Stage 12 (2026-12-16) added native-first PDF resolution, rectangle navigation, embedded-crop previews and pop-outs without PDF++, plus goldens for the PDF++ formats. The user verified the reported paths. The Steady Links artifact is `C:/Users/scott/repos/obsidian-steady-links/main.js`, SHA-256 `403bc886c28034019cd2e2aa7c641f18743717e8f4f43f7bf290af323781ea7d`; HTML++ `main.js` is `24301edee75900e01acfef157b25da733373107dc27204e23722c1194f410f64`.
