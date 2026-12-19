# Start a commons-suite session

For the keyboard peek initiative, use [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md) as the stage-specific start prompt.
For HTML++/PDF++ annotation integration, read the
[Stage 13.5 decision](pdf-annotator/PLAN.md#stage-135--direct-pdf-annotation-feasibility-and-engine-choice)
and latest [handoff](HANDOFF.md). The user approved opt-in direct editing on
desktop with a staged save and conflict check; Stage 13.6 implements it and
now has an experimental desktop implementation, disposable binary undo/redo
and staged recovery tests. Real-user verification, macOS/Linux, power-loss
and comprehensive malformed-PDF safety gates remain open; mobile is out of
scope. After Stage 13.6's gates, begin
[Stage 13.7](pdf-annotator/PLAN.md#stage-137--remaining-parity-and-integration)
with the deferred attached PDF note-link workflow and its HTML/PDF parity tests.

Start in the original `obsidian-commons` checkout and read:

1. `AGENTS.md`
2. `docs/HANDOFF.md`
3. `docs/CHECKLIST.md`

Then run:

```sh
node scripts/inventory.mjs status
node scripts/inventory.mjs impact
```

Use `impact <project>` when the work is named or the current directory is not
part of the inventory. Read a sibling repository's `AGENTS.md` only when the
impact report lists it as a required check or relevant symmetry/contract peer.

Read `docs/ARCHITECTURE.md`, `docs/PLAN.md`, `docs/MIGRATING.md`, or
`docs/PLUGIN-FINDINGS.md` only for the area the task actually changes. Search
`docs/history/` only when present code and tests cannot answer a historical
question.

For source changes, write the regression first, make the smallest library or
consumer change, and run only the checks selected by the impact report. At the
end, update the short active handoff and checklist. Do not append routine detail
to those files; archive it when it becomes history.
