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

`node scripts/consumers.mjs status|use-local|use-tag|check` manages this.
Local mode needs, in the plugin: `tsconfig` `"moduleResolution": "bundler"` and
`"paths": { "obsidian": ["./node_modules/obsidian"] }` (else two copies of the
`obsidian` types and bogus "unrelated types" errors). Verified with next-tab-group.

## Modules (sub-path exports)

| Import | Contents | Notes |
|---|---|---|
| `commons/workspace` | navigation model (windows -> tab groups -> tabs), `LeafRecency`, `focusLeafAndWindow`, `closePopoutWindowIfEmpty`, `getActiveLeafInFocusedWindow`, `neighborInTabStrip`, window/leaf predicates | the heart of the library |
| `commons/windows` | `forEachWindow` (per-window setup, pop-out aware), `onEachDocument`, `setTimeoutIn`, `requestFrameIn`, clipboard in a window, `ownerWindow`, `eventWindow` | the fix for "works in main window only" |
| `commons/modal` | safe chooser helpers, `registerEmacsMotionKeys`, `addPickerHeader`, `closeOnEscapeFromOtherWindows`, fuzzy-highlight helpers | |
| `commons/search` | orderless picker search (`matchParts`, `joinedSearch`) | |
| `commons/geometry` | `ringOrder`, `cyclicNeighbor`, `relativeDirection`, `windowScreenRect` | pure, no Obsidian |
| `commons/testing` | `FakeWorkspace`, Obsidian mock (`commons/testing/obsidian-mock`) | for plugin tests |
| `commons/os` (planned) | OS-level raise of a specific window (Electron/Win32/macOS/Linux) | desktop only; isolated so other plugins never bundle it |
| `commons/color` (planned) | color parsing, contrast, light/dark pairs, picker helpers | phase 4 |

`src/internals.ts` is **the only file allowed to read undocumented Obsidian
structure**. `tests/guardrails.test.ts` enforces that.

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
