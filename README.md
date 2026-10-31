# obsidian-commons (`commons`)

[![Check](https://github.com/notuntoward/obsidian-commons/actions/workflows/check.yml/badge.svg)](https://github.com/notuntoward/obsidian-commons/actions/workflows/check.yml)

Shared code for Scott Otterson's Obsidian plugins: windows, tab groups, tabs,
window focus/OS helpers, modal chooser helpers, a test kit, and (planned) color
handling. Source-only; each plugin's esbuild links what it imports into its own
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
  tags once the GitHub repo exists.
- This package is `private: true`; it is not published to npm.

## Pushing changes

Work on `main` and use ordinary `git push`; no PR or publication branch is
required. Keep the existing commit-msg and pre-push hooks enabled: they reject
prohibited attribution before upload and preserve legitimate human attribution.
GitHub also checks every pushed commit using the pinned shared attribution
policy. That push workflow reports failures after acceptance; it is not a
server-side rejection gate. The PR attribution workflow remains available for PRs.

The PR-only required status rule introduced on October 27 blocked direct pushes
because it could not produce a result before upload. It is replaced by local
pre-push enforcement plus the GitHub push check, not by a bypass actor or a
fabricated successful status.

## Modal form paging

`attachModalPaging(root, scrollEl)` from `commons/modal` opts a modal into
unmodified Page Up/Down scrolling of an explicit main content element. Call the
returned cleanup function when the modal closes. Each press scrolls 90% of the
visible height, clamped at either end, without changing focus or values.
Open suggestions, multiline/native paging controls, nested scroll areas,
modified keys, and already-handled events retain their own behavior. The helper
uses the root's owner document/window, including in pop-outs. It does not add
suggestion-list selection paging or affect other modals automatically.
