# Skill: `commons-default-maintenance`

The skill performs a repeatable maintenance and integration pass across
`obsidian-commons` and the repositories in its maintenance inventory.

## Skill location

```text
~\repos\obsidian-commons\.github\skills\commons-default-maintenance\SKILL.md
```

A shorter operator guide is kept here in `README.md`; executable workflow details
remain in `SKILL.md`.

## What the workflow does

For `obsidian-commons` and each selected inventory entry, the skill:

1. identifies the exact repository, default branch, adoption branch, remotes,
   working-tree state and maintenance scope;
2. inventories and applies eligible default-branch Dependabot PRs, using the
   authorized owner/admin merge path only after required checks and reviews pass;
3. resolves remaining dependency/security findings and actionable Sourcery
   review work;
4. coordinates updates that must land together, such as all CodeQL action steps;
5. reconciles the default branch into the repository's adoption branch;
6. runs the repository's configured `check`/`build` command, including its
   independent unit-test suite, and reports browser/integration gates separately;
7. verifies required runtime artifacts when source or build inputs changed;
8. cleans branches only with merge, ancestry, patch-equivalence or independently
   applied-state evidence;
9. reports PRs, commits, remote tips, alerts, retained branch names/reasons,
   artifacts and remaining manual checks.

The inventory has two entry types:

- **Commons consumers** — repositories that install the `commons` package.
  Dependency switching with `use-local` and `use-tag` applies only here.
- **Integration dependents** — protocol/behavior peers that do not install
  `commons`, but depend on an inventoried consumer. For example,
  `zotero-obsidian-companion` is an integration dependent of
  `obsidian-perplexity-saver` through the local HTTP lit-note API.

Do not call an integration dependent a “commons consumer,” and do not rename the
existing inventory file solely for terminology; the compatible canonical file
remains `scripts/consumers.json`.

This is not a release workflow. It does not switch consumers to tags, cut tags,
publish releases, or release a consumer while its `commons` dependency is
`file:`.

## Scope and modes

The skill supports:

- one repository;
- a named subset;
- library-first across all inventory entries;
- plan-only / dry-run;
- full apply.

Examples:

```text
Use the commons-default-maintenance skill.
Use the commons-default-maintenance skill for next-tab-group only.
Use the commons-default-maintenance skill for this named subset: next-tab-group, obsidian-file-palette.
Use the commons-default-maintenance skill in plan-only mode.
Use the commons-default-maintenance skill across all inventory entries.
```

If a harness exposes skills as slash commands, use:

```text
/commons-default-maintenance
```

Otherwise, use the natural-language form above.

Scope is inferred from the active checkout. If the checkout is in the inventory on
its configured adoption branch, the default is that repository; when started in
`obsidian-commons`, the default is library-only plus a compatibility status unless
all entries are explicitly requested.

## Approval behavior

Plan mode is read-only. Apply mode produces one repository/status table and one
mutation manifest for approval. The user is not asked to approve each successful
PR, merge, checkout or branch deletion separately.

A new decision is required only for a genuinely new mutation or a real blocker,
such as:

- unresolved semantic conflict;
- failed required check;
- dirty work that cannot safely be preserved;
- missing or ambiguous adoption/default branch;
- unclassified retained work;
- requested policy, release, or dependency-strategy change.

For repository-admin maintenance runs, `--admin` is authorized for eligible PR
merges after checks and reviews pass. It is never used to bypass failures,
conflicts or attribution checks.

## Build and test model

The standard runtime-package contract is:

```text
build = check + deterministic unit tests + production bundle
```

Typical scripts:

```json
{
  "test": "vitest run",
  "typecheck": "tsc --noEmit -skipLibCheck",
  "check": "npm run lint && npm run typecheck",
  "bundle": "node esbuild.config.mjs production",
  "build": "npm run check && npm test && npm run bundle"
}
```

Browser/E2E suites and tests requiring an external application remain separate.
For example, Zotero Companion's 44 Vitest tests run in `build`. Any future
real-Zotero startup test remains a separate integration gate and is reported as
run or unavailable; it is not implied by the unit count. Source-only libraries such as `obsidian-commons` use `build = check`
because `check` already includes their tests and there is no runtime bundle.

## Branch cleanup

Cleanup inventories every remote branch, not only names beginning with
`dependabot/`.

Delete when there is reliable evidence:

- merged PR, including squash/rebase;
- default-branch ancestry;
- closed Dependabot PR with no newer open PR;
- closed ordinary branch whose effective changed state already exists on the
  default/adoption branch, as verified by file/content comparison.

Retain and name the reason for:

- closed ordinary work that is still unique or unintegrated;
- intentional archive branches;
- session/topic branches without sufficient merge/superseding evidence;
- protected/default/adoption branches.

After deletion, fetch/prune and verify the remote ref is gone.

## Final report

Every completion report includes:

1. A repository table with default branch, PR findings, adoption sync, explicit
   build/unit/browser validation, published tip and blocker.
2. Branch cleanup totals and, for retained sets of 20 or fewer, each branch name
   and reason.
3. Merged PR numbers, exact dependency versions and remaining alerts.
4. Runtime artifact paths/fingerprints, manual smoke checks and remote tips.
5. `User action: none` when nothing remains, or the exact remaining decision and why.

## Model guidance

Do not encode a permanent “required model” from one temporary run. Model choice
depends on the harness and task size. A high-capability reasoning/coding model is
appropriate for:

- one-repository dependency merges and lockfile conflicts;
- coordinated cross-repository protocol changes;
- multi-consumer apply runs with branch/history repair.

For a routine, already-plan-only status pass, a faster model may be sufficient.
The skill's evidence, checks and stop conditions matter more than a model-name
recommendation.

The file-reading concern from the old note is obsolete: the runtime can load the
skill in bounded sections, and this README holds the operator summary. The
executable skill still defines the authoritative checks and stop conditions.
