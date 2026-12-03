# IDE and harness setup

Goal: every AI tool you use opens the same instructions and the same plan, so
sessions in different tools (Kilo, Copilot, Antigravity, Kiro, GitHub) can hand
work to each other through the repo. The single source of instructions is
`AGENTS.md`; the plan/checklist/handoff in `docs/` is the shared memory.

Exact file names and behaviors of these tools change; verify anything marked
(verify) the first time you use it.

## Already done in the repo (nothing for you to do)

| File | For |
|---|---|
| `AGENTS.md` | Kilo, and the tools that read AGENTS.md (Copilot in VS Code, Antigravity, Kiro) |
| `.github/copilot-instructions.md` | Copilot (chat, agent, GitHub cloud agent): points to `AGENTS.md` |
| `GEMINI.md` | Antigravity/Gemini: points to `AGENTS.md` |
| `.kiro/steering/commons.md` | Kiro steering, always included; embeds `AGENTS.md` and `docs/HANDOFF.md` with `#[[file:...]]` (verify) |
| `.kilo/command/commons-session.md` | Kilo slash command `/commons-session [item]` starts a session per the plan |
| `obsidian-commons.code-workspace` | Focused multi-root workspace for the most common library/consumer edits; not the full suite inventory |
| `~/.config/kilo/AGENTS.md` (global, via chezmoi) | Kilo/Delta/Gemini/Copilot/OpenCode on this machine: global debugging and shared-library rules |

The accepted [evidence-first testing procedure](testing.md) is summarized in
the inventory-managed repository instructions and inherited by the Obsidian
template. Copilot/Gemini adapters point to those root instructions; they do not
copy the policy. Personal global rules apply it to non-Obsidian projects too.

Global rules only reach tools on this machine that read them. The GitHub app and
cloud agents never see them, which is why anything essential is also in the repo's
`AGENTS.md`.

## What you do once per tool

### VS Code (Kilo Code and GitHub Copilot)

1. `File > Open Workspace from File...` -> `C:\Users\scott\repos\obsidian-commons\obsidian-commons.code-workspace`.
2. Kilo: start a session and run `/commons-session`. It reads `AGENTS.md` itself.
3. Copilot: in Chat settings make sure "Use AGENTS.md" / instruction files are on
   (setting name varies by version, search "instruction" in Settings) (verify).
4. Use the focused multi-root workspace only for work that directly changes
   commons AND one of its listed consumers. Prefer `node
   scripts/inventory.mjs impact` to opening every repository.
   For migrating one plugin, open that plugin's folder alone (then the AI works
   from the `file:` junction and cannot edit commons by accident); the global rule
   still tells it where commons is and how to change it deliberately.

### Antigravity

Open the same `.code-workspace` (it is a VS Code fork). It reads `GEMINI.md` and/or
`AGENTS.md` (verify which; both exist). Start with: "Follow AGENTS.md and
docs/PLAN.md; do the next unchecked item in docs/CHECKLIST.md."

### Kiro

Open the workspace file. Steering is in `.kiro/steering/commons.md`. Start with the
same one-line prompt. Kiro "specs" are not needed; the checklist is the spec.

### GitHub app / GitHub cloud agent

It sees only the repo it runs on. Commons will not be visible to a plugin repo's
cloud session until the dependency is a git tag and the (currently private) GitHub repo is
reachable from it (PLAN phase 5). Until then, do migrations in the IDE tools. Once on tags, an issue titled
"Migrate to commons (docs/MIGRATING.md)" in a plugin repo works; remember it opens a
pull request, which you may merge without review.

## Per plugin (when it is migrated)

`docs/templates/plugin-agents-stanza.md` goes into the plugin's `AGENTS.md`
(MIGRATING step 7). For Copilot/Kiro/Antigravity on that plugin add the same
one-line pointer files (`.github/copilot-instructions.md`, `GEMINI.md`,
`.kiro/steering/*.md`) if you use those tools on it. Unmigrated plugins keep
working exactly as before: the global rule only changes behavior when a task
touches window/tab/popout/modal/color code (see the rule's classification).

## Handing work between tools and AIs

- Current state is in the short `docs/HANDOFF.md` and `docs/CHECKLIST.md`.
  Move obsolete detail to `docs/history/`; do not preload that directory.
- One AI per consumer plugin at a time, one AI editing commons at a time. Say which
  in `HANDOFF.md` when you start.
- Use branches (`commons-adoption`) in plugins; plain `git merge` when green.
- Cheap models are fine for mechanical migrations (MIGRATING steps 3 and 8) because
  `npm run check` and the guardrail tests catch mistakes; use the strongest model for
  library API design (phase 4 color, `commons/os`).
- Cost: `docs/MIGRATING.md` is written to be followed step by step so a small model
  needs no extra context beyond `AGENTS.md`, the plugin's findings, and the plugin.

## Things only you can do

- Reload Obsidian after a plugin rebuild; run the manual checks listed in HANDOFF.
- Decide public vs private for the GitHub repo (phase 5).
- Turn on instruction-file settings in each tool if they are off.
