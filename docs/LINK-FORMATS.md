# Link format stewardship

For each new or changed plugin link, embed, or meaningful fragment format, add a
representative case to `src/links/formats.json` and extend the shared parser,
builder, and behavioral tests as appropriate. Reuse `commons/links` in
consumers; do not make a local syntax parser or path-rewrite copy. Cases are
executable examples, not a runtime plugin registry or an exhaustive grammar.
Path-rewrite cases check exact preservation; YouTube timestamp cases use the
shared YouTube parser, and Zotero URI cases use the standard URL parser. Callers
must exclude external URLs and Zotero URIs from attachment-path repair; the
catalog checks rejection for its Markdown examples, not all syntax. A format may
need additional tests for parsing or semantics.

`replaceLinkPath(original, replacementPath)` accepts one complete link or embed
and a literal, already verified vault path, not a percent-encoded URL. It changes
only that path; Markdown paths are encoded per segment and wiki paths are literal.
Fragments, labels, titles, escaping and delimiters outside the path are retained
verbatim. Unsupported or ambiguous input returns `undefined`; callers must leave
it unchanged. This is not a resolver, URL rewriter, or validator of vault paths.

`commons/pdf` builds attached-note destinations with `buildPdfNoteSubpath`.
For example, `#page=2&annotation=40R1&note=40R1` keeps the ordinary PDF annotation
destination. Navigation requests the note only when `note` matches `annotation`.
Readers that do not implement notes can still follow the annotation link.
Ink drawings use `buildPdfAnnotationSubpath` with explicit stroke references,
for example `#page=10&annotation=1952R&strokes=1952R,1956R`; `annotation` is
the first stroke and readers resolve only the listed members.
PDF area embeds can include both `rect` and `annotation`: the rectangle enables
a PDF++-compatible crop, and the annotation identifies the editable Square.
Display sizing uses Obsidian's native width alias, for example
`![[paper.pdf#page=2&rect=1,2,30,40|350]]`, retaining PDF++ compatibility.
`getEmbedWidth` and `setEmbedWidth` read/write wiki aliases and Markdown image
labels without changing crop geometry. Fit removes the numeric size; changing
a PDF size also removes the older fragment `width` to avoid conflicting sizes.

HTML area links use the versioned `area`, `v`, `anchor`, `rect` and `width`
parameters through `buildAnnotationSubpath` and `parseAnnotationSubpath`. The
rectangle is relative to the uniquely identified saved anchor at the captured
layout width. Invalid, duplicate or unrecognized parameters are rejected.
HTML uses the same display-width alias. Its fragment `width` remains the
capture-layout width and MUST NOT be changed when resizing the Markdown crop.
Resizing changes the note only, not PDF annotations or saved HTML/SingleFile metadata.
HTML ink links use `#ink=ink-abc-1` through the same annotation parser and
builder, identifying one saved inline SVG stroke by its `data-hpp-ink-id`.
An explicit drawing uses `#ink=ink-a&strokes=ink-a%2Cink-b`; its unique stroke
list starts with the primary `ink` id, matching the PDF drawing contract.
Single-stroke links remain compatible; readers must resolve every explicit member.

`tests/link-format-stewardship.test.ts` requires the current catalog IDs, runs
each example using its declared kind, and scans commons `src/**/*.ts`
(except `src/testing`) for known shared parser function names and literal regex
shapes for wikilinks and Markdown links outside `src/links/syntax.ts`. Two exact
pre-existing YouTube Markdown regexes are tracked exceptions, not approved new
patterns. The scan does not inspect consumer repositories, JavaScript/TSX, dynamic
regexes, alternate parser names/shapes, or arbitrary new fragment formats. Review
and catalog updates are mandatory for those gaps. The suite instruction template
carries this rule; existing consumer instructions receive it only when their
managed blocks are explicitly synchronized, not automatically by this change.
