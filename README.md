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
