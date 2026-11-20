# Obsidian suite maintenance

These commands run manually from `obsidian-commons`. They use the project list
in `scripts/inventory.json`; no local check or CI workflow starts a suite sweep.

## Commands

### Review community rules

```bash
node scripts/inventory.mjs community-review obsidian-perplexity-saver
node scripts/inventory.mjs community-review obsidian-perplexity-saver obsidian-multi-tab
node scripts/inventory.mjs community-review all
```

Runs each selected repository's local `npm run lint:community-review`.

To check npm for the latest `eslint-plugin-obsidianmd` version and preview any
needed config, package, and lockfile updates:

```bash
node scripts/inventory.mjs community-review all --update-rules
```

An update implicitly includes commons as the canonical rule/config owner.
Add `--apply` only when the planned changes are expected:

```bash
node scripts/inventory.mjs community-review all --update-rules --apply
```

### Handle bot pull requests

```bash
node scripts/inventory.mjs bot-prs all
node scripts/inventory.mjs bot-prs obsidian-perplexity-saver obsidian-multi-tab
```

Inspects open Dependabot and Sourcery PRs. Without `--bot`, both are included.
Use a filter when needed:

```bash
node scripts/inventory.mjs bot-prs all --bot dependabot
node scripts/inventory.mjs bot-prs all --bot sourcery
```

Dry-run is the default. It reports eligible and blocked PRs. Add `--apply` to
approve required-review PRs and merge eligible PRs:

```bash
node scripts/inventory.mjs bot-prs all --apply
```

The command will not bypass conflicts, failed/pending checks, requested changes,
draft status, attribution violations, or branch rules. One failed repository
does not stop the rest.

### Run the unified maintenance pass

```bash
node scripts/inventory.mjs maintain all
node scripts/inventory.mjs maintain obsidian-perplexity-saver
```

Runs bot-PR handling, checks for the latest Obsidian lint rules, and runs
community review. For an Obsidian target, commons is included automatically.
Add `--apply` to merge eligible PRs and update rule/config dependencies:

```bash
node scripts/inventory.mjs maintain all --apply
```

## Targets and output

- Pass project names as positional arguments.
- Use `all` for the full inventory; do not combine it with individual names.
- Add `--json` for concise machine-readable reports.
- Omitting `--apply` is always a dry run.
- `bot-prs` alone handles bot PRs without updating community rules.
- `community-review` alone never handles bot PRs.
- `maintain` composes both operations.

## Typical workflow

1. Run `maintain all` and inspect the report.
2. Use `--bot dependabot` or `--bot sourcery` if one bot needs focused work.
3. Fix only targets with lint findings or blocked PRs.
4. Rerun `maintain all`.
5. Run `maintain all --apply` when the planned merges and updates are ready.
