# commons architecture

## What this is

`commons` (repository `obsidian-commons`) is the shared code for the Notuntoward
Obsidian plugins. A plugin ships ONE `main.js`; commons is **source** that each
plugin's esbuild links into that file (tree-shaken, `obsidian` left external).
There is no runtime dependency and no compiled artifact to publish.

How a plugin consumes it:

| Mode | `package.json` of the plugin | Use |
|---|---|---|
| Local (migration) | `"commons": "file:../obsidian-commons"` | npm makes a junction; edits in commons are visible at once |
| Tag (release/CI) | `"commons": "github:notuntoward/obsidian-commons#vX.Y.Z"` | pinned, reproducible; needs the GitHub repo |

`scripts/inventory.json` is the host-neutral suite inventory. Each project has a
kind, host, branch, check command and release artifact definition; relationships
describe protocol peers that do not necessarily install commons.
`scripts/inventory.mjs` provides live status, dependency switching, targeted
impact analysis, configured checks and release-source verification.
`scripts/consumers.mjs` remains a compatibility entry point.
`scripts/inventory.schema.json` keeps the host/project fields generic; another
suite can add notebooks, services, browser extensions or host-specific artifact
paths without changing the inventory shape.

The inventory is a control-plane format, not a shared runtime package. A data
science suite could use project kinds such as `notebook`, `marimo-app`, `python`,
`dataset` or `service`, relationships for notebooks/models/data contracts, and
release artifacts appropriate to that host. Its JavaScript/TypeScript import
scanner is intentionally replaceable with a language adapter; Python imports,
Jupyter metadata or marimo cell dependencies should not be reverse-engineered by
loading every notebook into each session.

Run `inventory.mjs impact` from a project checkout before broadening a task.
For a changed commons module it selects consumers that actually import that
sub-path. For a consumer change it reports explicit contract peers separately
from same-surface symmetry candidates. This keeps cross-plugin awareness without
loading every sibling repository into the agent.
Local mode needs, in the plugin: `tsconfig` `"moduleResolution": "bundler"` and
`"paths": { "obsidian": ["./node_modules/obsidian"] }` (else two copies of the
`obsidian` types and bogus "unrelated types" errors). Verified with next-tab-group.

## Modules (sub-path exports)

| Import | Contents | Notes |
|---|---|---|
| `commons/workspace` | navigation model (windows -> tab groups -> tabs), `LeafRecency`, `focusLeafAndWindow`, `closePopoutWindowIfEmpty`, `getActiveLeafInFocusedWindow`, `neighborInTabStrip`, window/leaf predicates | the heart of the library |
| `commons/windows` | `forEachWindow` (per-window setup, pop-out aware), `onEachDocument`, `setTimeoutIn`, `requestFrameIn`, clipboard in a window, `ownerWindow`, `eventWindow` | the fix for "works in main window only" |
| `commons/modal` | safe chooser helpers, `attachSuggestionPaging`, `registerEmacsMotionKeys`, `addPickerHeader`, `closeOnEscapeFromOtherWindows`, fuzzy-highlight helpers, `applyModalAppearance` | [opt-in appearance standard](modal-appearance.md) |
| `commons/search` | orderless picker search (`matchParts`, `joinedSearch`), literal transcript ranges, shared search exit/highlight/repeat policy | |
| `commons/links` | keyboard link-activation handoff, reversible native follow-link adapter, and external-file URI generation/classification | consumers own permission policy and opening behavior |
| `commons/geometry` | `ringOrder`, `cyclicNeighbor`, `relativeDirection`, `windowScreenRect` | pure, no Obsidian |
| `commons/flash` | `flashEditorLine` (fading line highlight in a CodeMirror scroller), `lineFlashBackground`, shared visual defaults, duration/size ranges and compact settings group | used by Visible Cursor's view-change flash and Saver's post-insert flash; the shared `commons-flash-line` class makes concurrent flashes replace each other |
| `commons/properties` | vault property/tag catalog, property-value suggestions, compact single/multi-value picker | public metadata APIs only |
| `commons/testing` | `FakeWorkspace`, Obsidian mock (`commons/testing/obsidian-mock`) | for plugin tests |
| `commons/os` | `raiseWindow`, `captureElementImage` (on-screen PNG capture, including cross-origin iframes) | desktop only; isolated so consumers that do not import it never bundle it |
| `commons/youtube` | YouTube URL/time parsing and timestamp links, caption download (`fetchYouTubeCaptions`, `downloadYouTubeTranscript`), stored-transcript parsing/section lookup, sentence/paragraph grouping, language markers, inline word timings and WhisperX alignment rows | note format shared by Saver and Watchword; caption retrieval uses Obsidian `requestUrl`; optional public workspace events authorize exact external updates and notify note opening across bundles; consumers own settings, views and commands |
| `commons/litnote` | `litNotePath`, `hasLiteratureNoteCategory`, `isLiteratureNote`, `getLitNoteFiles`, `findLitNoteFile`, `findLitNoteForCitekey` | `category: literaturenote` notes directly inside a consumer-supplied folder; public vault/metadata APIs only |
| `commons/color` | `getFilePageColor`, `applyFilePageColor`, `clearFilePageColor` | page-color lookup/styling is implemented; general parsing, contrast and picker helpers remain phase 4 work |

`commons/workspace` also exports `getRegisteredViewType(app, extension)` for
Obsidian's live file-type registry. It returns the registered view type,
`undefined` for an unregistered extension, or `null` with an error log if the
private registry is unavailable or incompatible. Only `internals.ts` accesses
the registry. Consumers retain file-opening policy, text reading/viewing,
settings and hidden-path presentation.

`commons/flash` owns the fading overlay, owner-window cleanup, visual profile and
compact declarative settings layout: centered/left/right modes, 200-1500 ms
duration (default 1000 ms), 4-30 character width (default 15), and 0.8 opacity.
The settings factory installs one responsive two-column style block per document,
keeps descriptions as hover and keyboard-focus help, and can optionally combine
a theme/light/dark color row. Delegated pointer/keyboard modality tracking
adds one keyboard-focus class per active row; mouse focus alone never pins a
description after the pointer leaves. The shared style carries a version marker;
a newer consumer upgrades stale styles left by another plugin without requiring
both plugins to reload in lockstep. Controls share a left edge; the direction
dropdown uses its intrinsic width, and sliders stay compact instead of consuming
the available row. The Auto toggle switches between locked previews and native
custom color pickers without changing saved colors. Each consumer supplies its
actual current-theme flash color and starting opacity; previews composite them
against the theme background. Both show the current theme, not a prediction of
the inactive theme. Consumers supply storage, coordinates and triggering
policy. Both Visible Cursor and Saver use the same one-line row, but its color values remain consumer-owned because Visible Cursor
also uses them for the cursor. One `commons-flash-line` per scroller replaces
earlier flashes; overlay and settings styles are installed once per document
version. Saver's safe Markdown placement, target preview and clipboard fallback
remain in Saver, reusing `commons/workspace` and `commons/windows`.

`src/internals.ts` is **the only file allowed to read undocumented Obsidian
structure**. `tests/guardrails.test.ts` enforces that.

`capturePaneArrangement(app, panes)` and `restorePaneArrangement(app, snapshot,
anchorKey, anchor, initialize)` from `commons/workspace` remember and recreate
only named session panes around an existing anchor. Snapshots contain nested
split directions/proportions, sidebar widths and separate pop-out bounds, not
file paths or unrelated workspace state. Restoration uses public split/pop-out
creation and a consumer callback to initialize views. Native `setDimension(percent)`
and sidedock `setSize(pixels)` are verified against installed Obsidian 1.15 and
isolated in `internals.ts`. Unrelated sibling space is preserved; initialization
failures detach only newly created leaves. Consumers own persistence, first-use
defaults, reopening policy and unavailable-content feedback. No whole-layout or
workspace persistence API is called.

`attachSuggestionPaging(modal)` installs a child scope before opening the modal,
leaving native keys in its parent while replacing only PageUp/PageDown. The guarded
adapter in `internals.ts` copies the parent's native tab-focus container to the
child: Obsidian checks only the currently active scope when enforcing focus.
If the native container or setter is unavailable, the adapter does nothing.

`revealAndFocusLeaf(app, leaf, { raiseWindow, onFocus })` loads deferred views,
reveals the leaf (including collapsed sidebars), activates/raises its window,
then invokes a consumer-owned control-focus callback on that window's next
frame. Newer requests, later active-leaf changes, detached leaves and closed
windows cancel stale control focus. Sidebar activation need not replace the
editor-valued `workspace.activeLeaf`. Errors from reveal/control focus propagate.
`getActiveLeafInFocusedWindow(app, { includeSidebars: true })` opts into real
DOM focus, including sidebars when native `activeLeaf` still names an editor.
Its default remains editor-only for existing navigation consumers. Saver uses
these helpers for note/video/transcript commands; video time, transcript chunk
selection and whether a missing part should open remain consumer policy.

`foldHeadingInView(view, from, to)` from `commons/workspace` adds a native
heading fold in the current editor or Reading view, preserving existing folds
and leaving cursor, focus and Markdown alone. Lines are zero-based and inclusive.
Only `internals.ts` accesses `getFoldInfo`/`applyFoldInfo` (signatures verified
against installed Obsidian 1.15). It reports `folded`, `not-ready` for unloaded
content, or `unsupported` with an error log. The consumer owns which headings
to fold, open-time scheduling, settings and user notification.

`searchExitAction(key, shift, behavior)` centralizes Emacs (Enter accepts,
Escape cancels) and Obsidian (Enter/Shift+Enter navigate, Escape accepts)
semantics. `shouldShowAllMatches(mode, demand)` centralizes Always / On demand /
Off visibility. Incremental Search and Perplexity Saver both use these policies;
each consumer owns focus restoration, settings persistence, hints, and
host-specific shortcuts (Ctrl/Cmd+Enter highlights in Incremental Search but
plays a match in Perplexity Saver). Transcript matching reuses `matchAllWords`
and `findLiteralRanges`; it does not copy the Markdown/PDF search engine.

`searchRepeatAction(active, query, previousQuery)` is the shared start / recall /
advance policy used by Incremental Search's Markdown/PDF sessions and Saver's
Emacs transcript search. Opening a fresh search does not recall history; a
repeat command in an already active, exactly empty search recalls a non-empty
previous query. Otherwise it advances the current query without replacing typed
text. Consumers own query storage and directional match selection. Saver keeps
the last non-empty accepted/cancelled query for the panel's lifetime and recalls
the next/previous matching row from the new search origin, wrapping at the ends.
Its Obsidian-style behavior is unchanged.

`dispatchSearchNavigation(target, direction, checking)` offers a native command
to a focused search control before the command provider falls back to its own
editor/PDF backend. `onSearchNavigation(element, handler)` receives it and
returns a cleanup function. Availability checks never mutate the search.
The cancelable `commons:search-navigation` DOM event is created by the target's
own document, so independently bundled plugin copies communicate without
imports between plugins or a module-global registry. Incremental Search's
existing directional commands optionally use this path for Perplexity Saver's
transcript panel. Its panel-level receiver first focuses search from rows or
toolbar controls, then advances matches when the input already has focus.
Saver registers standalone transcript forward/reverse commands and displays
their bindings, falling back to optional Incremental Search bindings when
unassigned. No other plugin is required; shortcut registration remains solely
with Obsidian.

`createDocumentTextIndex(root, excludeElement?)` maps whitespace-normalized
document text to DOM ranges, excluding script/style and consumer-filtered
elements. `findSearchableDocument(leaf)` returns the `contentDocument` only
for an explicitly marked `iframe[data-commons-searchable="html"]`; unrelated
iframes are ignored. A host marks the frame only after its content is ready.
This additive commons contract lets independently bundled plugins cooperate
without importing one another; consumers retain ownership of matching,
highlights and UI.

### Keyboard link activation: Steady Links / Saver handshake

`dispatchLinkActivation(target, checking)` emits a bubbling, cancelable
`commons:link-activation` CustomEvent with `{ checking: boolean }`, created
through the target's own document. `onLinkActivation(element, handler)` claims
it only when the handler returns true, stopping propagation to avoid double
opening. `registerLinkActivation(plugin, handler)` installs/cleans receivers
through `forEachWindow`, including existing and future pop-outs. Checks must
not open anything. DOM delivery works across independently bundled commons
copies; neither consumer imports from or knows the other's installed instance.

Steady Links offers its eligible plain-Enter activation from the editor's
`contentDOM` before executing Obsidian's native `editor:follow-link`. Its Live
Preview, composition, suggestion, selection and cursor-boundary gates stay
unchanged. Saver's receiver reads the editor cursor (or focused reading-view
anchor), claims only YouTube timestamps under its viewer policy, and reuses its
existing source-note lookup and viewer-opening path. Declined/missing receivers
leave native wikilink/external-link behavior untouched.

Saver additionally installs `registerNativeLinkActivation(app, focusedElement)`
to support native follow-link shortcuts without Steady Links, without a second
keymap or hardcoded Alt+Enter. Only `internals.ts` touches the command registry.
The installed Obsidian 1.14 command uses `checkCallback`; its real definition
was inspected before adding the adapter. The original callback's checking
result gates editor interception, so code/plain-text URLs are not claimed.
Reading anchors use its native DOM fallback. Original context, check results,
fallback execution and assigned hotkeys are retained. Cleanup restores the
exact callback when still owned; if another plugin wrapped it later, the old
adapter becomes inert rather than overwriting that later wrapper. Unsupported
command shapes return null so the consumer can show an explicit Notice.

`getCommandHotkeyLabel(app, commandId)` from `commons/modal` returns Obsidian's
native display label for a command's first effective shortcut. It reads the
current assignment each time; an unassigned command or unavailable internal
formatter returns an empty string. Consumers should label that as unassigned,
not substitute an invented shortcut. This is display-only: let Obsidian dispatch
the commands rather than registering duplicate UI-specific command bindings.

## Property metadata and pickers

`commons/properties` provides primitives for plugin settings and commands that
ask users to specify property names, property values, or tags. It does not own
plugin settings persistence or impose a property-specific policy.

```ts
import {
    collectVaultMetadata,
    getPropertyType,
    getPropertySuggestions,
    ValuePicker,
} from 'commons/properties';

const catalog = collectVaultMetadata(app);
const picker = new ValuePicker(app, setting.controlEl, {
    suggestions: catalog.properties.map(({ name }) => name),
    value: settings.searchProperties,
    multiple: true,
    onChange: (values) => {
        settings.searchProperties = values;
        void plugin.saveSettings();
    },
});
```

Use `catalog.tags` for a tag picker and
`getPropertySuggestions(catalog, propertyName)` for values observed on a
property. `isListProperty(catalog, propertyName)` returns true when a property
is observed as a list property (multiple values, one per line in YAML, including
tags and aliases) and false for scalar properties (text, number, checkbox, date).
`FrontmatterPropertyInfo.kinds` distinguishes scalar strings, numbers,
booleans, nulls, string lists, mixed lists, objects, and other values; suggestions
are strings, so callers can decide which kinds make sense for their feature.
`getPropertyType(catalog, propertyName, observedValues?)` infers standard text,
number, checkbox, list, date, and datetime types from catalog values or caller-
provided candidates; date types require all observed strings to use the same ISO
date or datetime format.
`collectVaultMetadata(app, files)` can be restricted to a known file scope. The
catalog is a snapshot: collect it when opening a settings view or command rather
than rescanning on each keystroke.

`ValuePicker` defaults to multi-select with removable chips and supports
single-value mode, fuzzy suggestions, and explicit creation of new entries. A
`Create new …` row opens `ConfirmNewEntryModal`: users can select a ranked
existing candidate or deliberately create the exact text with Mod+Enter. Use
`knownValues` when selected values are not included in suggestions;
`suppressNewBadge` to hide new-entry presentation; and
`selectedValueStyle: 'plain'` for list values that should be rendered as text
with remove controls rather than tag bubbles. `focusInputAfterRemove: false`
keeps focus away from the entry field after deletion and closes open suggestions.
`confirmNewEntries: false` only for date-like values that should not prompt.
For date-like editors, `inputType: 'date' | 'datetime-local'` uses the browser's
native control, and `parseInputValue` can map its local-formatted value into the
stored representation (for example, preserving a selected timestamp's UTC
offset). `formatInputValue` maps a stored value back to the native control's
display format when that differs from the stored representation. Native
date/time inputs do not show the suggestion list; typed text pickers continue to
use the normal create-confirmation flow.
`classPrefix` scopes the modal's plugin-specific classes and theme-aware CSS
to the consumer. Suggestions use Obsidian's public `AbstractInputSuggest` API;
the picker does not depend on private Properties-view internals. Its styles use
the containing element's document and Obsidian theme variables, so they are
scoped per main or pop-out document.

For new properties, pass `typeChoices` to `ValuePicker` and receive the selected
type in `onNewEntryType(value, typeId)` before `onChange`. The confirmation modal
owns the type menu; consumers own the available types and how they are applied.

Use `appearance: 'property'` for Property Porter-style borderless property rows:
the input remains clearly editable, selections wrap, tag chips use theme sizing,
and the outer frame appears on hover/focus. The default bordered presentation
is unchanged. Settings consumers must allocate sufficient host width rather
than squeezing a multi-property picker into the standard right-hand column.

For property-name lists, combine `propertyNamePickerOptions` with
`selectedLayout: 'rows'` and `appearance: 'property'`. The shared
`commons-property-list-setting` host class puts the editor below its description;
rows align type icons, plain names, and remove controls without tag bubbles.
Inline selections remain the default for actual property values and tag chips.

`PROPERTY_TYPE_CHOICES`, `propertyTypeLabel`, and `propertyTypeIcon` are the
shared Property Porter type vocabulary. `propertyNamePickerOptions` supplies
plain property selections and type icons in selections and suggestions.
`propertyValuePickerOptions` configures a single match value (including one list
member), with tag normalization, checkbox choices, and native number/date/time
controls. Pass `textMatch: true` as the fourth argument for contains rules so
partial numeric/date strings remain editable. `ValuePicker.updateOptions`
changes editor presentation without replacing its input or emitting a change.
It is for presentation and suggestion updates, not changing single/multi mode.

`navigatePropertyRows` adopts the same `RowNavigator` used by Property Porter's
conflict modal for settings rows: click/Enter to edit, arrows or Ctrl+N/P on a
highlighted row, Alt+arrows from its editor, and Escape back to a row when no
suggestions are open. Settings leave Tab/Shift+Tab native (`trapFocus: false`);
modal defaults and conflict-specific actions remain unchanged. Dispose the
returned listener cleanup with the setting. Row navigation uses realm-independent
element checks, including SVG icon clicks, for pop-out windows.

`formatRawValue` and `isEmptyPropertyValue` share display and omission semantics
between provenance and consumer frontmatter handling. They are also exported
from `commons/properties/values`, a pure entry point with no Obsidian runtime
dependency. Use that entry point in parsers and other non-UI modules instead of
pulling the modal and picker classes into their import graph.

## Navigation model rules (from next-tab-group's hard-won history)

- A tab group's identity is `(window, WorkspaceParent)`, never the parent alone.
- Sidebar leaves and detached leaves are never in the model; every leaf in it
  has a live window. (A leaf with no resolvable window is dropped, never bucketed
  under `undefined`.)
- The main window is decided once (`WindowEntry.isMain`); pop-outs are numbered
  by `popoutOrdinal`.
- `TabGroup.direction` (left/right/above/below) is only set within the current
  group's window. Never describe a pop-out group as "left of" the main window.
- Ties in recency break on leaf id. Plugins that want label tie-breaks re-sort.
- Only ever `.detach()` a `WorkspaceLeaf`. Never close a window that is already
  closed or still shows a modal. Never use `getLayout`/`setLayout`/
  `requestSaveLayout` or touch `workspace.json`.

## Window rules (popout safety)

Bare `document`, `window`, `navigator`, `localStorage` are the MAIN window.
Library code (lint + guardrail test) may not use them; derive the window from an
element (`ownerWindow(el)`), an event (`eventWindow(evt)`), a leaf
(`getWindowForLeaf`), or a parameter. Timers belong to the window that created
them (`setTimeoutIn` returns a canceller that cancels on the same window). Use
`forEachWindow` for any per-window listener/observer/stylesheet. Plugin code
always runs in the main window's JS context, so `console.*` output appears in
the MAIN window's DevTools.

## Private-API discipline

Any call into an undocumented Obsidian member: (a) lives in `internals.ts` or
`modal/modal.ts`, (b) is wrapped in `try`/`catch`, (c) passes arguments matching
the installed Obsidian's real signature (`chooser.setSelectedItem(index, event?)`,
never a boolean), (d) has a fallback and a test in the fake workspace.
`FakeWorkspace` encodes our understanding of the real structure; when Obsidian
changes, update it with the fix and note it in `HANDOFF.md`. The real-Obsidian
smoke test (docs/PLAN.md, phase 5) is the check that the fake is still honest.

## Versions

- Obsidian: `minAppVersion` `1.14.0`; types `obsidian ~1.14.4`.
- TypeScript target ES2020 (plugins bundle to ES2018 via esbuild).
- Style: prettier (`.prettierrc`), 4-space indent, single quotes.
