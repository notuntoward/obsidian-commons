---
description: Start or continue a targeted commons-suite work session
---

Continue the commons-suite work. Follow docs/PLAN.md "How a work session goes":

1. Read AGENTS.md, then the newest entries of docs/HANDOFF.md, then docs/CHECKLIST.md.
2. Run `node scripts/inventory.mjs impact $ARGUMENTS` when a project is named,
   otherwise run `impact` from the current project.
3. Do the requested item, reading only required/peer repositories and guides.
4. Keep `npm run check` green in commons and run only selected impact checks.
5. Update the short active checklist/handoff and report decisions and user action.
