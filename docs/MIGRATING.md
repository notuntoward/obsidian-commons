# Migrating a plugin onto commons

Do ONE plugin at a time in small verified steps on `commons-adoption`.
next-tab-group (phase 1) is the worked example. A separate topic branch requires
explicit authorization and integration into adoption before completion.

## Before you start

- Read `scripts/consumers.json` to identify the consumer, its repository path, and
  configured check. `scripts/consumers.mjs` is not the inventory or the starting
  point for consumer discovery. After identifying the target, inspect it when
  needed to understand an operation (for example dependency switching or invoking
  the configured check); `status` is for checking live dependency/repository state,
  not discovering the consumer list.
- Read `PLUGIN-FINDINGS.md` for the plugin; those bugs are part of the job.
- Work in the original plugin checkout. Verify its Git root, current branch and
  dirty status; do not search for a vault or change its link.
- Require the existing `commons-adoption` branch. If it is missing or another
  branch is active, follow `AGENTS.md` "Required working branch" before changing
  anything; never carry dirty work across a switch. Run the plugin's full check
  once and note the baseline (test count, any pre-existing failures).
- State in `HANDOFF.md` that you are migrating this plugin.

## Steps

1. **Settings** (global rule "Obsidian version and build settings"): `minAppVersion`
   `1.14.0`, `obsidian` `~1.14.4`, `tsconfig` `moduleResolution: bundler` and
   `paths: { "obsidian": ["./node_modules/obsidian"] }`. Vitest: alias `obsidian`
   to `commons/testing/obsidian-mock` (or a local mock extending it).
2. **Dependency:** `node scripts/consumers.mjs use-local <plugin>` (from the commons
   repo). It edits `package.json` and runs `npm install` (never `npm ci`).
3. **Replace by area**, running the plugin's tests after each area. Delegate first
   (keep method names so tests stay valid), inline later.

   | Local pattern | Use instead |
   |---|---|
   | `iterateAllLeaves` scan to find editor leaves, `iterateRootLeaves` for pop-out-aware work | `buildNavigationModel(app, activeLeaf, { recency })` / `getEditorLeafLocations(app)` |
   | `leaf.getContainer()?.win`, `containerEl.ownerDocument.defaultView` for a leaf | `getWindowForLeaf(leaf)` |
   | `=== window`/`=== activeWindow` main-window tests, `rootSplit.win` | `getMainWindow(app)`, `isMainLeaf(app, leaf)`, `WindowEntry.isMain` |
   | `leftSplit`/`rightSplit` sidebar tests | `isSidebarLeaf(app, leaf)`; optional third argument `"left"` / `"right"` restricts the side |
   | `(leaf as any).detached`, `leaf.id` | `isLeafDetached(leaf)`, `getLeafId(leaf)` |
   | `leaf.parent.children`, `tabHeaderEl` | `getGroupChildren(parent)`, `getTabHeaderEl(leaf)` |
   | `win.focus()` after `setActiveLeaf` | `focusLeafAndWindow(app, leaf, { raiseWindow })` |
   | closing an empty pop-out | `closePopoutWindowIfEmpty(app, win)` |
   | `app.workspace.activeLeaf` for "the current leaf" | `getActiveLeafInFocusedWindow(app)` |
   | own `Map<leafId, time>` + pruning | `LeafRecency` (`touch` in `active-leaf-change`) |
   | file of a leaf incl. deferred views | `getLeafFileKey(leaf)` / `loadLeafIfDeferred(leaf)` |
   | `document.addEventListener`, observers, stylesheets, body classes | `forEachWindow(plugin, win => ...)` / `onEachDocument` |
   | `setTimeout`/`requestAnimationFrame`/`navigator.clipboard` | `setTimeoutIn(win, ...)`, `requestFrameIn`, `writeClipboardIn(win, ...)` with `win` from `ownerWindow(el)`/`eventWindow(evt)`/`activeWindow` |
   | `chooser.setSelectedItem(i, ...)` | `setSelectedItemSafely`, `registerEmacsMotionKeys` |
   | `ringOrder`, neighbor/cyclic helpers | `commons/geometry`, `neighborInTabStrip` |
   | line-flash gradients, renderer and animation CSS | `commons/flash` `flashEditorLine`, shared mode labels/ranges/formatters; retain consumer triggering policy and Off option |
   | plugin's own obsidian mock | `commons/testing` (`FakeWorkspace`, mock) |

4. **Fix the plugin's findings** (`PLUGIN-FINDINGS.md`) and anything new you meet.
   Each fix gets a test that failed before. Tick/annotate them in the findings file.
5. **Missing or wrong in commons?** Change commons, not a local copy: global rule
   "Changing commons". Add the commons test first; run `npm run check` there; then
   re-run the plugin's checks.
6. **Guardrails:** where the plugin had static tests for an invariant that commons
   now owns (popout close guards, leaf-scan counts, `setSelectedItem`), keep a
   short plugin test proving it delegates, and rely on commons' tests for the rule.
7. **Plugin `AGENTS.md`:** add the stanza in `docs/templates/plugin-agents-stanza.md`
   and mark rules that moved. Keep plugin-only rules.
8. **Full check** (`npm run build` or the plugin's documented equivalent) in the
   original checkout; verify that root `main.js` was rebuilt after the build
   started and contains a unique literal from the change. Use the repository's
   verification script or a line-length-safe Node check for minified bundles.
   State the absolute artifact path; do not search for or change a vault link.
9. **Manual check in Obsidian** (user-visible features only; list them for the
   user): behavior in the main window and in a pop-out; hold-key/timers with the main
   window hidden if the plugin uses them. A unit test cannot reproduce a real focused
   pop-out.
10. **Close out:** tick `CHECKLIST.md`, add a `HANDOFF.md` entry and confirm the
    original checkout remains on `commons-adoption`. Integrate an explicitly
    authorized topic branch and validate on adoption before completion.
    Commit/push only when requested; publish the explicit adoption ref with tags
    disabled. Tell the user what changed and what they must do (usually reload
    Obsidian).

## Gotchas learned

- Without the `paths` mapping for `obsidian`, TypeScript sees two `WorkspaceLeaf`
  types (plugin's and commons') and reports unrelated-type errors.
- `file:` dependency creates a junction; editors may show commons files as part of
  the plugin workspace. Edit them only when you are deliberately changing commons.
- Vitest/jsdom does not track focus in a second document; stub `activeElement`
  and `activeWindow`/`activeDocument` (see `tests/setup.ts`, `FakeWorkspace`).
- Deleting a plugin's guardrail test is never the fix; move or restate it.
- A plugin whose dependency is `file:` must not be released (`consumers.mjs status`).
