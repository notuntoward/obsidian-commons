# Next Session: Stage 13 — Multi-format annotation providers (not started)

Stage 12 is complete (2026-12-16). Stock Obsidian follows page, selection, annotation, rect and offset PDF links from source clicks, reading-view clicks, keyboard peeks and pop-outs, with search-only links falling back to page 1; PDF++-installed behavior is preserved. The user verified the final fixes. See the newest entries in `HANDOFF.md`, `PLAN.md` (Stage 12 decisions) and `CHECKLIST.md`.

Stage 13 is deferred and needs its own user-gated scoping discussion before any edit or probe, as Stage 12 did. Read `PLAN.md` (Stage 13) first; read `../testing.md` before touching preview code. The stage covers a normalized annotation provider model, one additional annotation format, and possibly upstream format watching; pick at most one format with the user.

## State at handoff (2026-12-15)

- Stages 10 and 11 are committed and pushed on `commons-adoption` (commons, Steady Links, HTML++), along with two pre-existing dirty repos from unrelated work (incremental-search, perplexity-saver). Commit hashes are in the push output, not recorded here.
- `node scripts/inventory.mjs check all` was run and is green (14/14 projects; commons 412 tests).
- `obsidian-commons` carries a one-character edit in `docs/modal-appearance.md` (`#` -> `##`) that was not part of this work; it was committed as-is with the Stage 11 work.
- Stage 11 defaults remain in force (user decision 2026-12-15): the unified preview is the default, with `unifiedPdfPreview: false` in data.json as the opt-out. Its remaining gap, pop-out coverage, was completed in Stage 12.
- Stage 12 (2026-12-16) added native-first PDF resolution, rectangle navigation, embedded-crop previews and pop-outs without PDF++, plus goldens for the PDF++ formats. The user verified the reported paths. The Steady Links artifact is `C:/Users/scott/repos/obsidian-steady-links/main.js`, SHA-256 `403bc886c28034019cd2e2aa7c641f18743717e8f4f43f7bf290af323781ea7d`; HTML++ `main.js` is `24301edee75900e01acfef157b25da733373107dc27204e23722c1194f410f64`.
