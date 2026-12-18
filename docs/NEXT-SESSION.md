# Start a commons-suite session

For the keyboard peek initiative, use [`keyboard-peek/NEXT-SESSION.md`](keyboard-peek/NEXT-SESSION.md) as the stage-specific start prompt.
For HTML++/PDF++ annotation integration, start at
[`pdf-annotator/PLAN.md`](pdf-annotator/PLAN.md#stage-135--direct-pdf-annotation-feasibility-and-engine-choice)
Stage 13.5. Read the latest [handoff](HANDOFF.md) for Stage 13.4 evidence and
known regressions. Evaluate writers on disposable PDF copies only; Stage 13.6
and writes to user PDFs require a separate decision.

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
