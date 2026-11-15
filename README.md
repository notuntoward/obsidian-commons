# obsidian-commons (`commons`)

[![Check](https://github.com/notuntoward/obsidian-commons/actions/workflows/check.yml/badge.svg)](https://github.com/notuntoward/obsidian-commons/actions/workflows/check.yml)

Shared code for Scott Otterson's Obsidian plugins: windows, tab groups, tabs,
window focus/OS helpers, modal chooser helpers, editor line flashes, page-color
helpers, and a test kit. General color parsing and contrast helpers remain planned.
Source-only; each plugin's esbuild links what it imports into its own
`main.js`.

```ts
import { buildNavigationModel, LeafRecency, focusLeafAndWindow } from 'commons/workspace';
import { forEachWindow, setTimeoutIn } from 'commons/windows';
```

- Start here: `AGENTS.md` (rules and workflow), `docs/PLAN.md` (plan), `docs/CHECKLIST.md`
  (progress), `docs/HANDOFF.md` (last session), `docs/ARCHITECTURE.md` (design),
  `docs/MIGRATING.md` (moving a plugin over), `docs/IDE-SETUP.md` (tools).
- Develop: `npm install`, `npm run check`.
- Use from a plugin: `node scripts/consumers.mjs use-local <plugin>` (`file:` junction);
  switch to git tags only at the planned release gate. Consumers using `file:`
  dependencies must not be released.
- This package is `private: true`; it is not published to npm.

## Pushing changes

During adoption, work on `commons-adoption` in this repository and every
inventoried consumer. Push the explicit destination with tags disabled:
`git -c push.followTags=false push origin HEAD:refs/heads/commons-adoption`
(use the consumer's configured publishing remote where it is not `origin`).
No PR is required; preserve `main` and `master`. Keep the existing commit-msg and pre-push hooks enabled: they reject
prohibited attribution before upload and preserve legitimate human attribution.
GitHub also checks every pushed commit using the pinned shared attribution
policy. That push workflow reports failures after acceptance; it is not a
server-side rejection gate. The PR attribution workflow remains available for PRs.

The PR-only required status rule introduced on October 27 blocked direct pushes
because it could not produce a result before upload. It is replaced by local
pre-push enforcement plus the GitHub push check, not by a bypass actor or a
fabricated successful status.

## Shared editor line flash

`commons/flash` exports `flashEditorLine(editor, coords, options)` and
`lineFlashBackground`. Pass the editor's DOM/scroller and measured viewport
coordinates; commons does not depend on CodeMirror. Options select `left`,
`right` or `centered`, a CSS color, opacity, nominal width in characters and
duration in milliseconds. The overlay uses the editor's owning document/window
and is removed on animation end or an owner-window timeout. Unavailable geometry
or an off-screen line returns `null`.

Shared controls are `LINE_FLASH_MODE_LABELS`, `LINE_FLASH_DURATION` (200-1500 ms,
50 ms steps, default 1000 ms), `LINE_FLASH_SIZE` (4-30 characters, default 15),
`formatFlashDuration` and `formatFlashSize`. Callers retain their own Off option.
The `commons-flash-line` class deliberately makes flashes in the same scroller
replace one another instead of stacking; styles are installed once per document.

Visible Cursor retains its movement triggers and character cursor decoration.
Saver uses the same renderer after timestamp/image insertion; its Markdown
placement resolver, unfocused target marker and clipboard fallback are
consumer-specific, not additional commons APIs.

## Modal form paging

`attachModalPaging(root, scrollEl)` from `commons/modal` opts a modal into
unmodified Page Up/Down scrolling of an explicit main content element. Call the
returned cleanup function when the modal closes. Each press scrolls 90% of the
visible height, clamped at either end, without changing focus or values.
Open suggestions, multiline/native paging controls, nested scroll areas,
modified keys, and already-handled events retain their own behavior. The helper
uses the root's owner document/window, including in pop-outs. It does not add
suggestion-list selection paging or affect other modals automatically.
