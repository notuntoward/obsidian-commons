# Direct PDF writer comparison

Assessment: 2026-12-18. **Go for opt-in direct editing on desktop** with
`@cantoo/pdf-lib`, the library PDF++ uses, saved through a staged file and a
conflict check (see [Recommendation and gates](#recommendation-and-gates)).
The user approved this direction on 2026-12-18 and excluded mobile. An
experimental writer now exists; Stage 13.6's safety gates remain open.

## What matters

Required: create, read, edit and delete highlights, rectangular annotations and
PDF notes; preserve unrelated annotations and their `annotation=` targets;
render correctly in independent readers; work offline in desktop Obsidian
(mobile is out of scope); and detect unsupported documents and concurrent changes rather
than silently overwriting them. Incremental output must be verified, not
silently replaced by a full rewrite. Incremental bytes alone do not prove
signature validity; signed, encrypted or damaged files remain refused until
a separately approved policy exists.

## Candidates

| Candidate | Operations and incremental saving | Strengths | Material drawbacks |
|---|---|---|---|
| `@cantoo/pdf-lib` 2.11.1 | Incremental create, contents edit and delete passed, including explicit appearances for new highlights and squares. | MIT; pure JS; PDF++ 0.40.31 uses this fork and its object-reference IDs. | No high-level annotation API; editing `/C` can leave an existing appearance stale. No validated general-purpose safety preflight. |
| `pdf-lib` 1.17.1 | Low-level objects work in the synthetic test; its output was a full rewrite. | MIT; pure JS; known upstream API. | The fork explicitly adds incremental saves absent upstream; published release dates to 2021. Does not meet the incremental requirement as tested. |
| `@libpdf/core` 0.5.4 | High-level highlight, square and note API and append-only saves passed the synthetic test. | MIT, with Apache-2.0 fontbox-derived code; pure TypeScript/JS; less custom PDF-object code. | Annotations API is explicitly beta. Its `setColor` also left an existing appearance painting the old color. Explicit incremental mode warns and falls back to full save for new documents; a wrapper must reject any fallback. |
| `mupdf` 1.28.6 | High-level create/read/edit/delete and append-only saves passed. New annotations included appearances; updating a square repainted its border. | Most complete tested annotation and appearance API; explicit incremental-capability query. | AGPL-3.0-or-later **or** commercial license, including the WASM engine. ESM/top-level-await and offline WASM/worker integration need work. Native objects need explicit destruction. |
| `@embedpdf/engines` and `@embedpdf/pdfium` 2.15.1 | High-level `saveAsCopy` rewrote the fixture; the **public low-level** `@embedpdf/pdfium` binding passed incremental create, contents edit and delete with generated appearances. | MIT wrapper; packaged PDFium license contains BSD-3-Clause and Apache-2.0 notices. Worker engine is offered. | More manual memory handling at the low-level API. WASM, worker and optional fallback-font packaging need work; retain all applicable third-party notices. |

PDF++ 0.40.31 declares `@cantoo/pdf-lib ^2.4.3`; that declaration does not
establish that its distributed bundle contains 2.11.1. PDF++ uses low-level
annotation dictionaries and object number/generation as the link identity.
Its approach is useful prior art, not proof this version will preserve every
PDF++ link or appearance. See its
[pinned writer source](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/lib/highlights/write-file/pdf-lib.ts).

### What PDF++ actually does

The pinned writer creates text-markup annotations without an `/AP`. For an
annotation that already has `/AP`, its
[color and opacity readers](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/lib/highlights/write-file/pdf-lib.ts#L189)
return no value; its text-markup edit modal consequently
[omits those controls](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/modals/annotation-modals.ts#L59).
The lower-level setters update `/C` or `/CA` without regenerating `/AP`.
The modal's supported subtypes are text markup and links, not Square; its
link editor permits a color control even when the value is absent. This is
not proof that every PDF++ UI path fails, but it does not solve general
existing-appearance editing.
The source also shows its `process` method calls `doc.save()` and then
`vault.modifyBinary`; it demonstrates a working editing feature, not a
documented binary compare-and-swap or crash-recovery protocol.

We also tested the official PDF++ 0.40.31 runtime programmatically in a
disposable Obsidian vault, not through its Square edit UI. Its color reader
returned null for a PDFium-generated square with `/AP`; its setter changed
the stored color to blue while MuPDF still rendered 7,200 red and zero blue
pixels. The saved output was a full rewrite of that fixture. The app reported
no errors and the owned temporary root was removed. Its
[load path](https://github.com/RyotaUshio/obsidian-pdf-plus/blob/6a3218b9c506076b405438489e614bc9e22b833b/src/lib/index.ts#L834)
does not request the fork's incremental-update mode.

## Measured synthetic evidence

The comparison script generates one PDF in memory with one existing text
annotation (`7R`), then adds a highlight, square and sticky note, edits the
contents of each and deletes each. It also edits the existing note. For each
engine it verifies PDF.js 5.4.54 sees the intended contents and existing object
ID after each save and deletion;
MuPDF independently reads all three newly written types and renders yellow
pixels in the highlight and red pixels in the square. The PDFium fixture
painted a solid red region while the others painted an outline; no visual
parity is implied. Cantoo, LibPDF and MuPDF produced output with the original
input as a byte-for-byte prefix;
upstream pdf-lib and the tested PDFium wrapper did not. This is one fixture,
not proof that existing Obsidian `annotation=` links navigate after arbitrary
saves. MuPDF added an extra PDF popup for the sticky note; it is not a
duplicate note.

The [public `@embedpdf/pdfium` API](https://www.embedpdf.com/docs/pdfium/introduction)
exposes PDFium's [`FPDF_SaveAsCopy`](https://pdfium.googlesource.com/pdfium/+/refs/heads/main/public/fpdf_save.h)
with `FPDF_INCREMENTAL`. Replacing the private executor experiment with this
binding reproduced create, contents edit and delete against classic xref
tables and compressed xref streams. Each output appended to the previous
bytes, and PDF.js retained the original `7R` and the new IDs until deletion.
MuPDF and Poppler painted a 704-pixel red border and 2,850 yellow pixels in
the highlight; contents edits were pixel-identical and deletion restored the
baseline paint in both. The low-level workflow does not require private engine
internals, but was not exercised through PDF++/Obsidian or on a real mobile
device.

Cantoo can create normal appearance streams for **new annotations of a known
shape**, without PDFium. The script creates a square outline and a multiply
blended highlight in Cantoo, plus a standard `/Text` note using the reader's
icon. It appends create, contents edit and delete revisions, retaining the
PDF.js IDs through edits. MuPDF and Poppler see the same painted shape after
contents edits and the unmarked baseline after deletion. In a separate
non-default crop-box case, PDF.js retained both quads and MuPDF painted the
two line regions at 0, 90, 180 and 270 degrees; the gap stayed clear and the
black text pixels were unchanged. This is not a general appearance generator
or a test of arbitrary transformed text, annotation icons or reader UI.

The production writer's generated streams are also exercised independently by
[`painted-appearance-regression.mjs`](painted-appearance-regression.mjs).
With Poppler 26.04.0 it verifies both highlight bands, the unpainted gap,
preserved text and ink, square edges, and pixel-identical edits and deletion.
This synthetic test does not establish paint in every reader or document.

One additional disposable Obsidian desktop probe used a two-page synthetic
PDF with an existing square (`6R`). Cantoo appended a new note while retaining
the original bytes; opening `page=2&annotation=6R` through Obsidian's link API
scrolled from 844 to 2,258 pixels and brought that square into the viewport.
The isolated harness loaded HTML++ (`main.js` SHA-256
`9577982cf0b2f016f909140615c41e01ceb1250cce792246ab1199ec1c13076b`);
PDF++ was absent, and the Obsidian runtime version was not captured. Harness
cleanup was invoked; process exit and temporary-directory removal were not
independently verified. This is one navigation case, not verification of
PDF++ or arbitrary existing links.

In a second disposable desktop run, a reading-view link to an existing square
(`6R`) was clicked with PDF++ 0.40.31 enabled before and after Cantoo appended
a new note. The same square was visible both times, with scroll positions
2,259 and 2,255 pixels. There were no recorded app errors; the harness-owned
temporary root was verified removed. The run used Electron 43.8.4 and HTML++
with the hash above; the Obsidian app version was not captured. The PDF++
release assets were checked against GitHub's published SHA-256 digests and
supplied to the existing harness through an in-memory test-only adjustment.
The result covers one link and one append, not arbitrary annotation edits.

Another PDF++ 0.40.31 disposable run reopened the same PDF after Cantoo
created, content-edited and deleted a highlight, square and note in successive
incremental saves. Obsidian's PDF.js reported the expected IDs and contents
at each step, and clicking the original `6R` link still brought its square
into view each time. The app recorded no errors and the owned temporary root
was verified removed. This checks stored content and navigation, not painted
appearance of every new annotation.

MuPDF's `deleteAnnotation` mutates the array returned by `getAnnotations`;
iterating that array while deleting skipped the square in the initial expanded
test. Iterating a copy deleted all three. Code using this API must account for
that mutation.

Appearance test: PDFium first creates a red square with an appearance stream.
Changing its stored color to blue with Cantoo or LibPDF left **7,200 red and
zero blue pixels** in the square region rendered independently by MuPDF.
MuPDF's update produced **704 blue border pixels**, with the original red
interior still present. The latter is a stroke-color test, not a claim that
all complex appearances are preserved. No appearance streams were generated
for the tested new Cantoo/LibPDF annotations; a reader may synthesize them.
PDFium's `regenerateAppearance: true` also produced a blue rendered square in
a separate synthetic check. Test other appearance types and readers before
relying on any of these results. A disposable guard rejects editing the sampled
existing square when `/AP` is present and leaves its reference unchanged; that
is a conservative refusal, not support for recoloring existing appearances.
Separately, a Cantoo contents-only edit of that square retained its `/AP`
reference and stream bytes, annotation ID and every MuPDF-rendered page pixel.
This is a narrower possible edit, not proof that changing contents is safe
for annotation types whose appearance itself displays those contents.

An alternative disposable hybrid used PDFium to regenerate that square's
appearance in memory, exported it as a page, embedded it with Cantoo as the new
normal `/AP`, and appended the result incrementally. PDF.js retained the
square and existing-note IDs; MuPDF rendered 704 blue border pixels and
6,496 red interior pixels. The square's `/IC` was red: this was a stroke-only
edit, not a request to recolor the interior. Its rectangle and contents were
unchanged. The original appearance object remained readable
and byte-identical in the earlier revision, although the active normal
appearance now points to the regenerated object. For a separate two-line
highlight at each of four cropped-page rotations, every yellow pixel in the
original matched a blue pixel in the output, with original rectangle, quads,
contents, IDs and old appearance bytes retained.

These are not a general solution. A custom square appearance with a green
mark lost all 400 green pixels when regenerated, even though its old stream
remained readable in the earlier revision. Replacing the active appearance
therefore loses visible content: do not use this hybrid for arbitrary existing
appearances. Interactive states, transparent resources, other notes,
readers and packaging also remain unverified. It adds PDFium's WASM and
distribution costs; the experimental guard refuses all edits of annotations
with an `/AP`, including edits that might not require changing its appearance.

## Safety observations

- Cantoo rejects the password-protected fixture without a password, but after
  loading it with the password reports `isEncrypted: false`. A post-load flag
  check alone cannot enforce the planned refuse-all-encrypted policy.
- A synthetic **invalid**, signature-shaped form field was recognized as a
  `PDFSignature`, yet Cantoo saved it incrementally. This tests neither a
  genuine digital signature nor its validity; it shows that the writer does
  not itself enforce the proposed refusal policy.
- In a separate self-signed synthetic PDF, independent `pdfsig` reported a
  valid signature covering the whole document before a Cantoo annotation
  append. Afterwards it still reported the signature cryptographically valid,
  but **not** the whole document signed. The synthetic certificate was not
  trusted. This demonstrates why preserved original bytes do not establish
  that an edited document remains wholly signed; it is not a test of every
  signature or certification permission.
- After truncating 100 bytes from the invalid signature-field fixture, Cantoo
  loaded one page even with `throwOnInvalidObject: true`. MuPDF reported that it repaired the same
  input and that incremental saving was unavailable. Strict parsing alone is
  not proof that a document is undamaged.
- Cantoo's `getForm()` can create an AcroForm when none exists and, unless
  `preserveXFA` is enabled, remove XFA data. Its load defaults also update
  metadata. The disposable preflight avoids creating a form, disables metadata
  updates and rejects sampled XFA forms without removing their data.
- In an isolated Obsidian vault, a synthetic second writer's edit was detected
  when it occurred before a byte comparison. When it occurred **after** the
  comparison but before `Vault.modifyBinary`, the stale write replaced it.
  The published binary read/write APIs expose no atomic compare-and-swap;
  `Vault.process` is documented for plaintext. A proposed write protocol must
  address this race and recovery explicitly, not claim that a pre-write hash
  alone prevents all lost edits.
- Saving a new copy is not automatically race-safe either: in a disposable
  vault, a test-only adapter hook created competing synthetic bytes after
  `Vault.createBinary` had started and before its underlying write. The
  original create overwrote them. This injected interleaving does not describe
  every platform, but rules out treating that API call alone as proven exclusive
  creation.
- In another isolated vault, a test-only adapter fault wrote 128 bytes and then
  threw. The failure propagated, but the file was truncated. A test procedure
  restored its in-memory original when the partial bytes were unchanged and
  refused to restore after a second synthetic change. Its comparison and
  restore are still separate operations, with the same race; the injected
  fault is not evidence that a real filesystem failure has identical behavior.
- A Windows-only synthetic probe opened a file with `CreateFileW` and no
  sharing. Competing Node writes and replacement were refused; the holder
  could write and flush. With such a handle held on a disposable vault file,
  Obsidian's `modifyBinary` failed with `EBUSY` and the original bytes survived.
  However, replacement of the locked target was also refused, and an abrupt
  owner exit after a partial in-place write left the file truncated. This is
  evidence of a possible Windows-specific exclusion mechanism, not a portable,
  crash-safe vault protocol or permission to bypass Obsidian APIs.
- A separate Windows Node probe used exclusive creation of a temporary
  candidate, flushed it and published a new filename via a hard link. Attempts
  to create either existing name failed with `EEXIST`; an intervening change to
  the original remained intact. Killing a child after it flushed a partial
  candidate left only the separate partial, not a published file. This is the
  tested basis for the **Save As** fallback after a conflict, not power-loss
  durability or permission to write user files.
- The in-place experiment (`in-place-save-experiment.mjs`) saved a real
  Cantoo incremental append over a synthetic PDF in 13 cases on Windows; see
  [Recommendation and gates](#recommendation-and-gates). Windows refuses to
  rename over a file that any process holds open, even a Node read handle
  (`EPERM`), so the save retries briefly and otherwise fails, leaving the
  original intact.

These are feasibility observations, not a production refusal, conflict or
recovery implementation. Broader signatures, real write failures,
interruption and race-safe recovery still require a separately designed writer.
The disposable preflight combines MuPDF repair detection and Cantoo parsing.
It refuses the sampled password and empty-password encryption, truncated xref,
AcroForm entries with XFA or signature `SigFlags` (an unsigned form without
XFA has been allowed since 2026-12-19),
catalog permissions and DSS dictionaries, and a detached timestamp object.
It checks for signature-like indirect dictionaries and rejects full-rewrite
outputs. This is not exhaustive signature or damage detection; the MuPDF
inspection in particular is not approved for production distribution.

Reproduce the core assertions without touching a vault: create a disposable
directory with `package.json`, install exactly `@cantoo/pdf-lib@2.11.1`,
`pdf-lib@1.17.1`, `@libpdf/core@0.5.4`, `mupdf@1.28.6`,
`@embedpdf/engines@2.15.1`, `@embedpdf/pdfium@2.15.1`,
`@embedpdf/models@2.15.1` and
`pdfjs-dist@5.4.54`, then pass that directory's absolute path to
`node docs\pdf-annotator\writer-comparison.mjs <dependency-directory>`.
The script writes no PDF files and disables PDFium font-network fallback.
Pass the `pdftoppm` executable path as a second argument for the Poppler
pixel checks. The comparison passed on Node 22.22.3 on Windows ARM64 with
Poppler 26.04.0; the expected repair warnings were limited to the deliberately
damaged input. The in-place and copy experiments need the same dependency
directory; the copy experiment also needs a filesystem that supports hard
links and exclusive creation:

```text
node docs\pdf-annotator\writer-comparison.mjs "<dependency-directory>" "<pdftoppm.exe>"
node docs\pdf-annotator\in-place-save-experiment.mjs "<dependency-directory>"
node docs\pdf-annotator\write-safety-experiment.mjs "<dependency-directory>"
```

The in-place experiment now expects replacement to succeed with an open read
handle on macOS and Linux, rather than applying the Windows `EPERM`
expectation. That portability branch has not yet been run on either system.
For this experiment alone, pass the commons checkout as the dependency
directory; its installed Cantoo dependency is sufficient. Use path separators
appropriate to the host.
Its results are still prototype evidence, not a production save or power-loss
test.

## Size, runtime and distribution

On the installed exact versions, the shipped WASM files were 10,416,688 bytes
for MuPDF and 4,646,932 bytes for PDFium. A minimal browser-targeted,
minified esbuild CJS import measured Cantoo 596,773 bytes (251,754 gzip),
upstream 524,256 (206,929), LibPDF 1,014,328 (262,740), and PDFium's engine
wrapper 372,149 (84,887), **excluding WASM**. MuPDF failed that CJS build:
top-level await and Node module imports were unresolved. These are probe
bundles, not plugin bundles, download sizes or proof of Obsidian compatibility.

In a separate loopback-only headless Edge probe, an esbuild **ESM** bundle
containing both PDFium direct and worker entry points was 1,059,066 bytes,
excluding WASM. Both modes loaded the locally served WASM, read the synthetic
existing note and saved a new note; PDF.js reread the saved note and retained
the existing `7R` ID. Font network fallback was disabled. The browser,
context, worker engines and loopback server were closed. This demonstrates
browser feasibility with a local server, not offline Obsidian packaging or
mobile compatibility; the corresponding IIFE/import-meta setup failed.
The same headless setup also ran MuPDF from a browser ESM bundle of 88,484
bytes plus its separate WASM: it saved a new note incrementally, and PDF.js
reread both the new note and existing `7R`. Node-only built-ins were marked
external for that probe. This does not resolve its CommonJS or license gates.

One separate Node process per engine loaded a 1,557-byte fixture, added one
note and saved it. Observed peak RSS was Cantoo 63,648 KiB, LibPDF 55,248
KiB, MuPDF 79,872 KiB and PDFium 121,372 KiB. These single cold runs include
Node and initialization; the PDFium probe also encoded WASM as a data URL.
They are not representative-document or mobile memory measurements.

Another cold-process probe used a synthetic 120-page PDF containing an 8 MiB
random attachment (8,405,887 input bytes), not a representative rendered
document. Peak RSS was Cantoo 87,552 KiB, upstream 82,172 KiB, LibPDF 84,936
KiB, MuPDF 129,000 KiB and PDFium 160,280 KiB. Elapsed times were 372, 477,
263, 150 and 824 ms respectively, including initialization and writing one
note. Each candidate ran once; PDFium again used a base64 WASM data URL.

Cantoo also created an incremental note offline in headless Edge using a
Pixel 7 emulation profile, both directly and in a Blob worker; PDF.js reopened
the notes. The minified IIFE probes were 597,159 and 597,216 bytes. This was
desktop Chromium with emulated device settings, not an Android WebView or a
real device. Neither Android Debug Bridge nor the Android emulator was on
PATH, so no real-mobile route was established. The user later excluded
mobile from scope on 2026-12-18.

Obsidian's [release instructions](https://github.com/obsidianmd/obsidian-developer-docs/blob/main/en/Plugins/Releasing/Submit%20your%20plugin.md)
say its community installer downloads `main.js`, `manifest.json` and optional
`styles.css`; do not assume it also installs an arbitrary `.wasm` asset.
Its [developer policies](https://github.com/obsidianmd/obsidian-developer-docs/blob/main/en/Community%20directory/Developer%20policies.md)
prohibit plugins installing or updating themselves or dependencies. They do
not establish that embedded WASM is forbidden or that every alternate asset
scheme is allowed. Offline WASM and worker loading, Web Crypto, mobile
WebViews, and applicable community review must be verified in the target
host before selection.

Inlining the 4,646,932-byte PDFium WASM as base64 would add about 6.2 MB
before JavaScript. Obsidian Sync's
[Standard 5 MB per-file limit](https://github.com/obsidianmd/obsidian-help/blob/master/en/Obsidian%20Sync/Plans%20and%20storage%20limits.md)
may matter if plugin files are synced; this is not a community-installer size
limit. Exact packaging, compression, target-host behavior and policy review
remain untested.

## Recommendation and gates

**Edit the PDF in place on desktop, as PDF++ does, with two added guards.**
Use `@cantoo/pdf-lib`: it matches PDF++'s object model and annotation IDs,
the tested new shapes don't need PDFium, and it avoids WASM distribution.
The public PDFium binding is the strongest tested alternative if the
appearance workload outgrows those primitives. LibPDF's beta API still has
the stale appearance limitation. MuPDF's licensing and packaging remain
material.

PDF++ writes the saved bytes straight over the file with `vault.modifyBinary`.
That works in ordinary single-user use. It can go wrong in two ways: a save
interrupted partway leaves a truncated PDF, and a change made by another
program after the PDF was read is silently overwritten. The staged design
protects the original during writes and detects changes before the final
check, but cannot eliminate the race between that check and the rename.

1. **Scope.** Desktop only, opt-in, assuming one writer at a time. Create
   supported shapes and notes; edit contents and delete annotations. Leave
   foreign annotations' appearances untouched; never regenerate them.
   Refuse signed (`SigFlags`), encrypted, XFA and damaged PDFs. Since
   2026-12-19 an unsigned AcroForm without XFA is edited; its fields and
   widgets are left untouched.
   Incremental deletion is not redaction: old revisions still contain data.
2. **Staged save.** Write the Cantoo incremental output to a hidden temporary
   file in the same folder with exclusive creation, flush it, reread it and
   verify it. Then rename it over the original, so the PDF is always either
   the old or the new version. On `EPERM`, `EBUSY` or `EACCES` (Windows
   refuses to replace a file another process holds open), retry briefly;
   if the lock persists, retain the stage for recovery and report the failure.
3. **Conflict check.** Immediately before the rename, hash the file and
   compare it with the bytes the annotation was applied to. If it changed,
   don't save: reload, then reapply or offer Save As to a new file through
   the tested no-clobber copy path.
4. **Recovery.** The recovery command lists stages for the active PDF and
   copies the chosen stage without changing or deleting it. A `.ready` stage
   was verified before publication; a `.tmp` stage can be incomplete or
   belong to a live edit. Both require inspection. Recovery and conflict Save
   As use no-clobber hard links and require filesystem support. Normal saves
   can proceed without hard links, but leave unverified stages on failure.

The earlier Windows in-place prototype passed 13 cases, five runs in a row;
its cleanup results below describe that prototype, not the current recovery
command:

| Case | Result |
|---|---|
| Plain in-place overwrite killed mid-write | PDF truncated |
| Clean save | Saved |
| Killed mid-write; killed between check and rename | Original intact; orphan temp removed at recovery |
| Write failure; rename failure | Original intact; temp removed |
| File changed before saving; changed while staging | Save refused; external edit kept |
| File held open for 150 ms | Retry succeeded |
| File held open throughout | Save failed with `EPERM`; original intact |
| Killed after rename | Saved |
| Concurrent reader during save | Reader saw only the complete old or new file |
| External write between final check and rename | **External edit lost** (known residual window) |

The last case is the remaining limit: ordinary desktop filesystems can't
"replace only if unchanged", so a write landing in the moment between the
check and the rename still loses. That window is milliseconds; in practice
it needs a sync client or another editor saving the same PDF at that moment.

The experimental implementation now writes through Node `fs`; disposable
Obsidian tests cover the active PDF, two open views, PDF++ coexistence and
manual recovery. A sampled cross-reference preflight does not prove that all
malformed PDFs are refused. A Linux ext4 guest crash test covers the actual
staged-save code with a stub adapter, not physical power loss. A separate Ubuntu
Obsidian smoke test covers note and highlight persistence and undo/redo. User
verification, macOS, cloud sync and physical power-loss durability remain
unverified. macOS and cloud-sync testing are deferred to Stage 13.8; physical
power-loss and other non-deferred safety gates remain in Stage 13.6. Tests still
use disposable PDFs until the applicable safety gates pass.

Sources: [Cantoo fork](https://github.com/cantoo-scribe/pdf-lib),
[LibPDF 0.5.4 annotation API](https://github.com/LibPDF-js/core/blob/v0.5.4/content/docs/api/annotations.mdx),
[LibPDF incremental save documentation](https://github.com/LibPDF-js/core/blob/v0.5.4/content/docs/concepts/incremental-saves.mdx),
[MuPDF.js](https://github.com/ArtifexSoftware/mupdf.js),
and [EmbedPDF](https://github.com/embedpdf/embed-pdf-viewer).
