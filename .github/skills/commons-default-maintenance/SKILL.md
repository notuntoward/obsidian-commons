---
name: commons-default-maintenance
description: Maintain the default branch and synchronize security, review, and dependency fixes across obsidian-commons and every maintenance inventory entry.
---

# Commons Default-Maintenance Workflow

For a concise operator guide, start with `README.md` in this directory; this
`SKILL.md` remains the authoritative workflow.

Use this skill when the user wants a repeatable maintenance pass across
`obsidian-commons` and its consumers. It combines:

1. accepting open Dependabot PRs for a repository's default branch;
2. resolving remaining npm/Dependabot findings;
3. addressing open Sourcery review issues;
4. merging the updated default branch into `commons-adoption` for the library
   and every inventoried consumer;
5. running repository checks and reporting manual work.

This is maintenance and integration work. It is not a release workflow:
do not switch consumers to git tags, cut tags, or publish a release. A `file:`
dependency is valid local bundle input, but maintenance does not declare its
source release reproducible.

## How to invoke

Use the skill name directly when the harness exposes it as a slash command:

```text
/commons-default-maintenance
```

Otherwise, give the same instruction in natural language:

```text
Use the commons-default-maintenance skill.
Use the commons-default-maintenance skill for next-tab-group only.
Use the commons-default-maintenance skill in plan-only mode.
Use the commons-default-maintenance skill for this named subset: next-tab-group, obsidian-file-palette.
Use the commons-default-maintenance skill across all inventory consumers.
```

Scope is inferred from the active checkout:

- in an inventoried consumer on `commons-adoption`, default to that repository;
- in `obsidian-commons` on `commons-adoption`, default to library maintenance
  plus an all-consumer compatibility status;
- in a named repository or explicit `one-repository`/`subset`/`all` request,
  prefer the explicit instruction.

Add `plan-only` or `dry-run` to inspect the repository state without mutations.
Without a scope or mode override, the skill uses its two-phase plan/apply
workflow.

## What to expect

The skill is expected to:

1. print the relevant repository identities and scope;
2. inventory open Dependabot PRs and Sourcery comments;
3. identify stale bot branches conservatively;
4. present one repository/status table and one mutation manifest;
5. wait for one apply approval;
6. accept and update only the listed PRs;
7. implement listed dependency or review fixes;
8. merge the reconciled default branch into `commons-adoption`;
9. run the repository and cross-consumer checks;
10. print a final branch, commit, push, alert, and manual-check report.

It pauses for one focused decision after a real merge conflict, dependency
ambiguity, failed required check, unclassified branch, or repository-rule issue.
It does not ask after each successful repository. Manual Obsidian reload and
pop-out smoke checks are reported once at the end, unless the user explicitly
chooses a separate stop for real-browser verification.

## Read first

At the start of every run:

1. Read `AGENTS.md` in `obsidian-commons`.
2. Read `scripts/inventory.json`; it is the project/relationship inventory.
   Projects may install commons or participate only in an explicit protocol
   relationship, regardless of host.
3. Read the relevant newest `docs/HANDOFF.md` entry and `docs/CHECKLIST.md`
   section. Read `docs/PLAN.md`, `docs/MIGRATING.md`, and
   `docs/PLUGIN-FINDINGS.md` only when source, migration, or conflict resolution
   enters their areas.
4. In every target repository, read that repository's `AGENTS.md` and verify
   its original checkout, branch, clean/dirty status, remotes, and current
   default branch.

Do not discover projects by scanning `~/repos` or by searching for folders.
Use `scripts/inventory.json` plus `scripts/inventory.mjs status`.

When the [shared Suite impact template](../../../docs/templates/suite-impact-stanza.md)
changes, run `node scripts/inventory.mjs instructions-check <project>` for the
selected projects (or `all` for an explicitly suite-wide run). Report drift
and missing markers in the plan. Include any proposed `instructions-sync` in
the mutation manifest; do not sync automatically during routine maintenance.
Follow the [enrollment and sync instructions](../../../README.md#syncing-suite-instructions)
for unmarked files. Instruction-only updates do not require application builds.

## Execution mode

Use a two-phase run unless the user explicitly authorizes a particular phase:

1. **plan/dry-run**: discover PRs, alerts, Sourcery comments, branch state,
   expected conflicts, and checks without merging, pushing, switching, editing,
   or deleting anything;
2. **apply**: merge/listed PRs, make listed fixes, sync `commons-adoption`, run
   checks, and push only after the user approves the plan.

The skill supports both one-repository and all-repository execution:

- **single-repository**: apply the workflow to one named consumer, plus the
  shared library when its own maintenance or source state changes;
- **library-first**: maintain `obsidian-commons`, then process every project in
  `scripts/inventory.json`;
- **selected batch**: maintain a named subset of consumers;
- **cross-cutting comparison**: run read-only status/tests first across the
  library and all selected consumers, then apply fixes.

The selected inventory is explicit. Do not infer "all" by scanning `~/repos`.
A repository outside `scripts/inventory.json` is out of scope unless the user
names it and it is also explicitly approved for the run. A protocol peer is in
scope through `relationships`, even when it has no `commons` dependency.

A user instruction such as "run the commons default-maintenance skill" means
apply the maintenance workflow, but still stop for an actual conflict, failing
check, ambiguous default branch, dirty checkout, missing adoption branch, or
action that would publish/release code outside the user's stated scope.

Use one batch approval for the complete apply plan. The plan must list:

- repositories to maintain;
- default branch names;
- Dependabot PR numbers;
- Sourcery PRs/comments;
- dependency fixes;
- adoption branches to merge and push;
- bot branches proposed for deletion.

Invoking the apply workflow for owned inventory repositories also authorizes
owner/admin PR merges for the listed Dependabot and Sourcery work. This is
authorization for eligible PR merges, not authorization to weaken rules,
disable required checks, bypass failing checks, or ignore unresolved reviews.

Do not ask the user to accept every PR, branch, merge, or checkout separately.
After they approve the manifest, perform only the listed mutations. Any new
mutation that is not in the manifest is a separate decision. A conflict,
failed required check, unresolved attribution-policy failure, or unclassified
branch is a separate decision rather than an invitation to continue guessing.

## Status communication

Every progress update must distinguish:

1. **Doing now** — the concrete operation in the current step;
2. **Why** — the exact check, merge dependency, conflict, or policy reason;
3. **Next** — what the agent will do after this step or after the blocker clears;
4. **User action** — the specific decision or manual task required, otherwise
   explicitly say **"User action: none."**

Do not describe a repository as "deferred", "blocked", or "handled later"
without naming the next operation and its owner. Do not leave users to infer
whether they must fix code, approve a policy decision, reload Obsidian, or
wait for checks. "Blocked" means this run cannot safely continue that
repository without a named user decision; if independent repositories are
continuing, say so. "Coordinated update required" means the agent will create
or finish a consolidated change, not that the user must do so.

Keep routine preambles short, but retain all four fields for hard stops,
failing checks, merge coordination, and cross-repository handoffs. At completion,
summarize each remaining item under "User action: none" or name the one manual
action and why only that action remains.

Native Copilot/tool confirmation dialogs are separate from repository
operations. A skill cannot remove those safely without an explicit user
permission policy. To reduce confirmations to one accepted scope, use an
approved batch/auto-approval mode or an explicit allowlist for read-only Git,
read-only `gh`, repository-owned build commands, merges, pushes, and branch
deletion. Never disable authentication, signing, hooks, or repository rules
through that allowlist.

## Execution tooling and retry discipline

- Use a direct POSIX-shell or checkout-scoped extension for every sibling
  repository. Never route a shell command through PowerShell, and never send a
  sibling-repository path to a workspace file-view/edit/glob tool; those create
  repeated permission prompts and can operate against the wrong workspace.
- Do not reload extensions, edit permission policy, or install permission-bypass
  hooks as part of ordinary maintenance. A failed extension reload must not be
  treated as a retryable repository operation.
- Batch read-only Git/GitHub inventory calls, but never attach a long-running
  check watcher to a stale PR head. After `gh pr update-branch`, re-read the
  PR's `headRefOid`, then wait for checks on that exact head.
- A null/unknown/behind merge state immediately after a branch update is not a
  failure decision. Perform one bounded re-read; then inspect the exact
  required checks and reviews. Do not loop indefinitely or repeatedly ask for
  approval for the same mutation.
- When the user has invoked owner/admin apply mode, start an eligible merge
  with `--admin` after all required checks pass; do not first create a known
  policy rejection and then retry. Never use it for failing checks, unresolved
  reviews, conflicts or attribution failures.
- Coordinated action updates are one change. If several PRs update different
  steps of the same action family and the action requires a common version
  (for example CodeQL init/autobuild/analyze), create one passing grouped PR,
  merge it, then close the obsolete fragments.
- Preserve a dirty checkout with a named stash, record its commit ID, perform
  only the intended maintenance branch work, and restore the stash before
  completion. Verify the resulting dirty paths against the original snapshot.
- Local commons consumers use `npm install`, not `npm ci`; never force or use
  legacy peer resolution. A local npm resolver crash may justify a temporary
  newer npm invocation to regenerate a lock after matching direct peer
  declarations, but validate the resulting lock with the repository's own npm
  and restore established JSON formatting.
- A major test-runner upgrade must keep the repository's existing coverage
  threshold. Add focused behavior tests rather than lowering the threshold.
  If the default and adoption test suites differ, preserve each branch's
  valid behavior instead of transplanting adoption-only assumptions.
- For patch-equivalent histories separated only by commit signatures or another
  metadata rewrite, do not force-push or join the histories wholesale. Identify
  the genuine unique patches, cherry-pick only the useful ones, and validate.

## Stable identities

For every repository, print and cache:

- absolute cwd;
- Git root;
- current branch;
- configured publishing remote;
- default branch;
- upstream `commons-adoption` remote tip;
- local/remote status.

Before choosing the repository scope, inspect the checkout from which the skill
was started:

1. verify the absolute checkout and Git root;
2. compare the checkout with `scripts/inventory.json`;
3. if its current branch is its configured adoption branch (`commons-adoption`
   unless the inventory entry says otherwise) and the checkout is an inventoried
   consumer, integration dependent, or `obsidian-commons`, default to
   one-repository execution for that repository;
4. if the checkout is `obsidian-commons` on `commons-adoption`, the default
   scope is library-only plus a dry compatibility status for all consumers,
   unless the user explicitly chooses library-and-all;
5. if the checkout is a consumer or integration dependent on its adoption
   branch, the default scope is that inventory entry only;
6. if the checkout is on `main` or `master`, offer or state a default scope
   based on which repository inventory entry owns that checkout;
7. if the checkout is outside the inventory or its branch is ambiguous, ask
   whether to run one-repository or all-repository mode.

This is a scope inference, not a silent mutation authority. Print the inferred
scope in the plan and include one confirmation choice:

- one-repository (the current checkout);
- named subset;
- all maintenance inventory entries.

The explicit `one-repository`, `subset`, or `all` form from the user overrides
the inference. When the user names a repository and scope is otherwise
ambiguous, that name has priority over current-directory inference.

Detect the default branch rather than assuming `main` or `master`:

```bash
git remote show origin
git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null
```

If the repository has no clear default branch or a configured publishing remote
is not `origin` (Page Color Prop historically uses `upstream`), stop and report
the ambiguity. Never guess.

## Hard stop conditions

Pause or abort a repository when:

- the working tree is dirty and the work cannot be safely committed;
- the required `commons-adoption` branch is absent;
- a local checkout is not the original checkout;
- the default branch cannot be identified;
- a merge conflict cannot be resolved semantically;
- authentication or repository-rule checks cannot complete;
- a required check fails;
- a local or remote branch is unexpectedly moved.

## Interruption and recovery

Treat every repository independently and make recovery resumable.

Before applying a repository sequence, record in the skill output:

- repository name and absolute path;
- default branch;
- current and expected `commons-adoption` tip;
- PR numbers being merged;
- dependency changes planned;
- merge or push state;
- last completed phase.

Do not store credentials or secrets. Use Git and the remote as the source of
truth; do not rely on session text as an inventory.

After interruption:

1. rerun `git fetch --prune --all`;
2. inspect `git status --porcelain=v1`;
3. detect in-progress operations with `git rev-parse -q --verify MERGE_HEAD`,
   `REBASE_HEAD`, `CHERRY_PICK_HEAD`, or `REVERT_HEAD`;
4. inspect `git branch --show-current`;
5. inspect `git worktree list`;
6. compare local and remote adoption/default tips;
7. resume only the repository and phase whose state can be identified;
8. complete or abort an in-progress merge explicitly.

If a merge is in progress:

- inspect `git diff --name-only --diff-filter=U`;
- resolve or abort;
- if resolved semantically, run validation and complete the merge;
- if the intended merge cannot be identified, abort and report it rather than
  inventing a merge result.

If a commit or push succeeded but a later step failed:

- do not amend or rewrite the commit;
- verify the remote tip;
- resume from validation or the next repository;
- open or update a PR only if it is not already merged.

If the skill itself makes an incorrect source, lockfile, merge, branch, or
published change:

- do not use destructive reset/revert commands without the user's authorization;
- inspect the exact commits and changed files;
- stop the loop;
- isolate the incorrect mutation;
- ask whether to repair on top of it or restore a prior remote tip;
- do not delete or rewrite history before explicit approval.

The safest recovery for a mistaken merge is usually a new fix commit or revert
commit, not a force-push or branch rewrite. The safest recovery for a mistaken
branch deletion is to recreate the remote branch from its last known commit,
after verifying no open work was lost and obtaining explicit authorization.

The skill should support these resumptions:

- `/resume` within the session, if a session checkpoint exists;
- a fresh session that restarts from the repository table;
- one-repository retry after a conflict or failed check;
- all-repository retry after the shared commons tip is verified;
- manual continuation after a bulk stop.

Never assume a branch was published because a push was interrupted or unknown.
Verify with `git rev-parse HEAD` and `git rev-parse REMOTE/BRANCH`.

Do not carry dirty work across checkout switches. Do not use force pushes,
history rewrites, `git reset --hard`, `git checkout --`, hook bypasses,
`--no-verify`, or `--no-gpg-sign`. Do not delete `main` or `master`.

If one repository is blocked, continue independent repositories only if the
block cannot affect them. Otherwise report the blocked repository first and
avoid changing its dependencies or branch.

## Repository loop

Run the library and maintenance inventory in this order:

1. `obsidian-commons`;
2. every shared-dependency project, in inventory order;
3. every protocol-only peer, after the projects named in its relationships.

The library is first because local shared-dependency projects use its junction
and their checks may depend on the latest library state. Protocol-only peers do
not install commons; validate their relationship after the other project peers.

## Isolation versus cross-repository compatibility

Do not assume that every repository passing alone proves the compatibility
graph is green. Three possible compatibility states are distinct:

1. **isolated success**: one consumer and commons both pass in its checkout;
2. **cross-consumer success**: the same commons tip passes for every selected
   consumer;
3. **default-branch success**: a consumer's reconciled default branch builds
   before or alongside `commons-adoption`.

This is a legitimate concern. A default-branch maintenance change can add or
remove a package API needed by local `file:` commons code, and a consumer merge
can preserve a different lockfile/dependency baseline from commons.

For a **single-repository run**, use isolation as the acceptance boundary:

- maintain the named consumer's default branch;
- merge it into `commons-adoption`;
- build against the current commons checkout;
- inspect `package.json`, `package-lock.json`, `tsconfig.json`, and the local
  `commons` dependency;
- run that consumer's configured full check;
- report that cross-consumer compatibility was not claimed.

Do not silently replace the library checkout or tag mode. A successful single
consumer does not authorize a commons API tag or release.

For an **all-repository run**, add these gates after default maintenance and
library validation:

1. verify each consumer is on `commons-adoption`;
2. verify each consumer declares `commons: file:../obsidian-commons`;
3. run the library `npm run check`;
4. run `scripts/inventory.mjs status`;
5. run `scripts/inventory.mjs impact`, then only the required project checks;
6. compare any failure against the library source/API currently being used;
7. if a consumer fails for an API or dependency mismatch, stop commons
   integration and report the exact common tip and affected consumer.

Use the highest shared compatibility gate that has failed. A consumer-specific
merge conflict or test failure can be resolved without declaring other
consumers broken. An API or dependency mismatch in multiple consumers is a
library decision, not a collection of independent fixes.

For a newly reconciled default branch, compare it to `commons-adoption`
before pushing:

- preserve adoption source work;
- preserve default-branch dependency/security fixes;
- regenerate package locks through npm;
- rerun the consumer's full check against local commons;
- if it fails only after the merge, inspect the library boundary before
  changing consumer code locally.

Within a repository, use these phases.

### 1. Baseline

```bash
git fetch --prune --all
git status --porcelain=v1
git branch --show-current
git rev-parse --show-toplevel
git remote -v
```

For source/adoption work, require `commons-adoption` in commons and every
consumer. A missing adoption branch is a decision point: do not create or infer
one without checking local and fetched refs and following the repository
instructions.

For default-branch maintenance, no source edits are required for PR-only
acceptance. However, if a dependency or review fix is implemented locally, use
a short maintenance branch from the identified default branch and create a PR
when repository policy requires PR status checks. Do not work directly on
`commons-adoption` as though it were the default branch.

### 2. Accept open Dependabot PRs on the default branch

List only PRs opened by Dependabot and targeted at the default branch:

```bash
gh pr list --repo OWNER/REPO --author app/dependabot \
  --state open --base DEFAULT_BRANCH \
  --json number,title,headRefName,mergeable,mergeStateStatus,url
```

Repeat this loop until no matching PR remains:

1. Inspect the PR title, version change, diff, checks, mergeability, and base.
2. Wait for required checks; do not merge a failing or conflicted PR.
3. If the head branch is stale, update it:

   ```bash
   gh pr update-branch NUMBER --repo OWNER/REPO
   ```

   Then wait for checks again.

4. Re-read the PR's `mergeable` and `mergeStateStatus` after branch updates.
   `UNKNOWN`, `BEHIND`, and other transient states do not establish a policy
   blocker. Recalculate one bounded time, then inspect the exact required
   checks, reviews and rules if the state remains non-final.
5. After every required check passes and the branch reports `MERGEABLE` with
   no conflict or unresolved review, merge and delete it. For an authorized
   owner/admin maintenance run, use `--admin` first so an enabled repository
   policy does not create a known rejection/retry cascade:

   ```bash
   gh pr merge NUMBER --repo OWNER/REPO --merge --delete-branch --admin
   ```

   This authorization applies only after the checks and review state are known;
   never use it to bypass a failing required check, unresolved review, or
   conflict. Without apply authorization, use the ordinary merge and escalate a
   policy rejection. Use `--auto` only when the repository intentionally supports
   queued merges and auto-merge is enabled.
6. Apply the same owner/admin merge rule to PRs created or updated for Sourcery
   findings. Once those PRs pass their checks and required reviews, use
   `--admin` in the authorized maintenance run rather than first attempting a
   known policy-blocked ordinary merge.
7. Fetch the default branch and verify the merged tip before addressing later
   stale PRs.

Do not close or merge unrelated PRs. Do not delete remote branches except the
dependabot PR branch that was just merged.

### 3. Resolve remaining npm, Dependabot, and review findings

After the Dependabot PR pass, fetch the default branch and run the repository's
declared dependency/audit workflow.

For npm findings:

- start with direct/parent updates, not manual lockfile edits;
- run `npm install` to update package manifests and the lockfile;
- run `npm ci` only when the repository's instructions and CI workflow require
  it and the environment can complete it cleanly;
- add or update an override only when a transitive package cannot be moved
  safely through its parent, and pin the patched compatible version;
- preserve existing major lines where necessary;
- do not use `--legacy-peer-deps`, `--force`, or a manual lockfile rewrite to
  bypass a real dependency conflict;
- run the repository's smallest affected check, then its full configured check;
- use no build or test result unless it completed successfully for the relevant
  inputs.

For live Dependabot findings that are not already represented by a PR:

1. `gh api repos/OWNER/REPO/dependabot/alerts?state=open&per_page=100`
2. Group alerts by package and fixed version.
3. Inspect the package path with `npm ls PACKAGE --all`.
4. Update the nearest safe direct or parent dependency first.
5. Re-run `npm audit`, `npm ci` when valid, and the full build/tests.
6. Open and merge a focused remediation PR if the repository requires policy
   checks.

Do not claim an alert resolved until GitHub has rescanned or the alert is closed
and the lockfile resolves no vulnerable version.

### 4. Address Sourcery review issues

Search open PRs in the repository, including review comments, review threads,
and action status:

```bash
gh pr list --repo OWNER/REPO --state open \
  --json number,title,headRefName,url
```

For each candidate PR:

```bash
gh pr view NUMBER --repo OWNER/REPO --comments
gh api repos/OWNER/REPO/pulls/NUMBER/comments
gh api repos/OWNER/REPO/pulls/NUMBER/reviews
```

For each Sourcery comment:

- identify the exact file, line, recommendation, and current code intent;
- implement the smallest change that addresses the finding;
- do not make unrelated style rewrites;
- do not change behavior merely to satisfy an automated suggestion;
- add or update a focused test if the finding exposes a real bug or invariant;
- ask when the suggestion conflicts with a repository-specific rule.

If the PR branch is available, check it out and fix that PR directly:

```bash
gh pr checkout NUMBER --repo OWNER/REPO
```

Push the follow-up to the PR branch only after its review and build policy.
When the resulting PR is ready to merge, apply the owner/admin merge rule above;
the authorization covers eligible Dependabot and Sourcery PRs alike.

If Sourcery finds issues in default-branch code with no existing PR:

1. create a short maintenance branch from the default branch;
2. implement the reviewed fixes;
3. run the focused and full checks;
4. open a PR;
5. wait for required checks;
6. merge and delete the branch according to repository policy.

Do not treat a generic "Sourcery review pass" as a request to invent more
changes. Stop if there are no actionable review comments.

### 5. Sync the default branch into commons-adoption

Do this after default-branch maintenance finishes for the repository.

Before switching:

- every relevant edit must be committed or safely blocked;
- the target repository must have a clean working tree;
- `commons-adoption` must exist locally or remotely;
- no unsaved work may be carried through a switch.

Switch and merge:

```bash
git switch commons-adoption
git fetch --prune REMOTE
git merge --no-edit REMOTE/DEFAULT_BRANCH
```

Prefer a merge over rebase. Never rebase an ongoing adoption branch onto
`main`/`master`, never force-push, and never delete `main` or `master`.

If the merge has no conflict, continue to validation.

If the merge stops:

- show the exact conflicting files;
- do not use `git checkout --ours` or `git checkout --theirs` as a blind final
  resolution;
- for `package.json`, merge dependency keys semantically and preserve adoption
  dependencies plus default/security changes;
- for `package-lock.json`, resolve source manifests first, then regenerate with
  the repository's package workflow (`npm install`, not manual lockfile editing);
- for `main.js` or other generated runtime bundles, merge source first and
  rebuild; never hand-merge a minified bundle;
- for source conflicts, preserve both behaviors and ask only where intent cannot
  be inferred;
- for documentation conflicts, preserve the latest adoption and default text;
- if semantic resolution would be unsafe, run `git merge --abort`, leave the
  repository on its prior clean branch state, and report the conflict.

Do not silently drop the branch's commons work or the default-branch security
and review fixes.

### 6. Validate and publish adoption

Run the repository-declared checks on `commons-adoption`.

For `obsidian-commons`:

```bash
npm run check
```

For every inventory entry:

```bash
node scripts/inventory.mjs status
node scripts/inventory.mjs impact
node scripts/inventory.mjs check INVENTORY_ENTRY
```

For a protocol peer, verify its configured `adoptionBranch`, run its related
projects first, and use its own configured check. Do not run `use-local` or
`use-tag` on a project that does not declare the shared dependency.

`node scripts/inventory.mjs check` runs the listed project's configured full
check. The local-mode requirement applies to projects with a shared dependency,
not to protocol-only peers.

During adoption:

For commons consumers, keep the dependency in `file:../obsidian-commons` unless the
  repository is deliberately switching dependency modes;
- do not change it to a git tag;
- do not build or release a consumer with an unresolved commons dependency;
- run package install only after dependency-manifest changes or proven missing
  dependencies.
- inspect `package.json` for every test entry point. A configured `check` is not
  proof that tests ran: if `build` omits `test`/`test:run`, run the non-watch
  unit-test command separately and include its test count. Run browser/E2E
  suites as a separately named gate when present and required by the
  repository instructions; otherwise report them unrun. Never label a
  `build`-only result as the repository's complete test result.

For changed runtime source or build inputs:

1. build in the original repository checkout;
2. verify the actual root runtime artifact;
3. check that it is newer than the build start;
4. verify a unique changed literal or repository-defined fingerprint;
5. report its absolute path and manual Obsidian tests that remain.

Do not search for vaults or change vault links. For Obsidian pop-out behavior,
tests cannot replace a real focused-pop-out smoke check.

If validation passes, commit and publish the adoption tip explicitly:

```bash
git -c push.followTags=false push REMOTE \
  HEAD:refs/heads/commons-adoption
```

Use tags disabled. Use the repository's configured publishing remote, not an
invented remote.

### 7. Update tracked workflow state

For commons source/adoption changes, follow `docs/PLAN.md`:

- tick relevant `docs/CHECKLIST.md` items;
- add the newest `docs/HANDOFF.md` entry;
- record surprises and the exact next step;
- mention every affected repository and integrated tip.

Do not add a handoff entry for a dependency-only sync that changed no source or
workflow behavior. For a consumer migration or bug fix, follow that consumer's
own repository instructions and close-out requirements.

## Conservative Dependabot and Sourcery branch cleanup

Do branch cleanup after every repository's default-branch and
`commons-adoption` work is complete, not only at the end of a final summary.
Inventory every remote branch outside the default/adoption pair; never filter
the cleanup inventory to `dependabot/` alone.

Never delete a branch merely because it has a bot-like or generated name. A
branch is deletable only when all of the following are true:

1. it has reliable bot evidence or an associated PR on the repository;
2. no open PR uses that branch as its head;
3. the associated PR is merged (including squash/rebase), or the branch tip is
   a strict ancestor of the identified default branch;
4. the branch is not `main`, `master`, `commons-adoption`, the default branch,
   or a configured consumer adoption branch;
5. the branch is not checked out in the current repository or another worktree;
6. the branch deletion would not remove the only copy of uncommitted or
   unintegrated work.

Useful evidence:

```bash
gh pr list --repo OWNER/REPO --head BRANCH --state open
gh pr list --repo OWNER/REPO --head BRANCH --state all \
  --json number,state,mergedAt,author,headRefName,baseRefName
git merge-base --is-ancestor BRANCH origin/DEFAULT_BRANCH
git worktree list
git for-each-ref --format='%(refname:short) %(objectname)' refs/remotes/REMOTE
```

Dependabot recognition is either the `dependabot/` branch prefix or an exact
associated PR author of `app/dependabot`. Sourcery recognition requires a
Sourcery/Sourcery AI associated PR, review, or branch prefix. For an ordinary
human, agent, Jules, session or feature branch, GitHub's merged PR state is
equally valid deletion evidence; do not leave these branches indefinitely
merely because their names are not bot-like.

A closed Dependabot PR is deletion evidence even when it was not merged: the
branch contains reproducible bot work, the PR is no longer active, and a later
default-branch rescan can recreate a needed update. Verify there is no newer
open PR using that Dependabot head, then delete it explicitly.

For an ordinary closed-but-unmerged feature, agent or session branch, closed
state alone is not deletion evidence. Compare the branch tip with the default
branch using ancestry and patch equivalence (`git cherry`), and inspect a
documented superseding PR when one exists. Retain the branch when it contains
manual/unintegrated work, and record the exact patch/ancestry reason. A branch
with no reliable PR, bot or ancestry evidence is skipped, not guessed.

Also check whether the branch's effective change was applied independently:
identify every file changed by the branch's unique commits and compare the
resulting content/behavior with the current default and, for inventory work,
`commons-adoption`. A closed ordinary branch is superseded when all of its
changed paths already contain the intended resulting state (for example, both
Dependabot ecosystems are already monthly), even if `git cherry` reports the
patch as unique because later commits recreated it. Verify there is no open PR
using the head and no worktree checkout, then delete it explicitly. Do not
assume equality from matching file names or commit subjects; inspect the
relevant file values or rerun a focused check.

Branch cleanup rules:

- never run `git branch -D`;
- use `git branch -d` for an eligible local branch;
- if a local branch is not fully merged, skip it rather than forcing deletion;
- delete a remote branch explicitly by name, never by wildcard;
- for a remote branch, run only
  `git push REMOTE --delete BRANCH` after merge/ancestor evidence is present;
- never delete a branch through a broad `git remote prune` without checking the
  live ref first;
- do not delete the branch currently represented by the skill session;
- do not delete local-only branches without both bot evidence and ancestry;
- if a PR is merged by squash or rebase, use GitHub's merged PR state rather
  than incorrectly requiring the old branch tip to be an ancestor;
- for a superseded ordinary branch, record the closed PR and the current
  default/adoption values that prove its outcome is already present;
- after each deletion, fetch/prune and verify the remote branch is gone; do not
  report cleanup success from local ref disappearance alone.

At the end of the repository pass, print a table:

| Branch | Kind | Local | Remote | Action | Reason |
|---|---|---|---|---|---|

The report must include the branches deliberately retained, especially:

- `commons-adoption`;
- `main`/`master`/the default branch;
- consumer feature/topic branches;
- unclassified branches;
- open-PR or unintegrated branches.

Do not hide skipped or ambiguous branches. Include the branch names and reasons
instead of a vague branch-cleanup count.

## No-AI-attribution guardrail

The repository rule that prohibits AI attribution is separate from package,
Sourcery, and branch-maintenance findings.

Before mutation, inspect whether the default branch or repository rulesets
require a `"No AI attribution"` status check:

```bash
gh api repos/OWNER/REPO/branches/DEFAULT_BRANCH/protection
gh api repos/OWNER/REPO/rulesets
```

Use the repository's current local pre-push hooks and GitHub push/PR checks.
Do not remove or bypass the policy in code, hooks, workflow, or commit messages.
Do not use `--admin` to weaken/remove this policy or to merge work with failed
attribution checks. The authorized `--admin` PR-merge rule above is allowed only
after the attribution status checks pass. Do not use `--no-verify`,
`--no-gpg-sign`, or `--force` to overcome it.

If the user explicitly authorizes a repository-policy change, remove or relax
only the server-enforced **required status check** for `"No AI attribution"`,
not the no-attribution workflow or commit hook. Prefer the repository ruleset
change described in each repository's existing documentation: keep the local
commit-msg/pre-push enforcement and GitHub push check, but do not leave a PR-only
required status that blocks direct publication or later reruns.

This policy change is repository-wide and is not necessary for dependency
remediation or branch cleanup. It does not repair branch conflicts, npm
findings, Sourcery comments, or stale adoption branches. Apply it once per
repository, only with explicit authorization, and report the exact ruleset or
branch-protection change.

## Right and wrong examples

Right:

- merge `origin/master` into `commons-adoption`;
- keep the branch's source and merge in `master`'s dependency overrides;
- regenerate `package-lock.json` semantically;
- rebuild `main.js` and verify a changed runtime fingerprint;
- push `commons-adoption` explicitly and leave the checkout on that branch.

Wrong:

- rebase `commons-adoption` onto `master`;
- force-push to `commons-adoption`;
- run `git reset --hard` or `git checkout --` in a dirty checkout;
- use `git checkout --theirs package-lock.json` as a substitute for resolving
  package manifests;
- manually merge a minified bundle;
- change consumer `commons` dependencies to tags during active local adoption;
- delete `main` or `master`;
- release or cut tags before the migration/release gate.

## Final report

Return a repository table:

| Repository | Default branch | Dependabot | Sourcery | Adoption sync | Checks | Published tip | Blocker |
|---|---|---|---|---|---|---|---|

Keep the `Checks` column consistent across every row. Use explicit, comparable
text such as `build passed; unit 1,231 passed; browser unrun`, or `build passed;
no unit-test script configured; browser not configured`. Do not replace a test
count with a vague `build passed` when the package declares tests. Distinguish
failed/unrun checks explicitly rather than placing a different kind of status
in that column.

After the table, list:

- merged Dependabot PR numbers;
- dependency fixes and exact versions;
- branch cleanup totals: branches inventoried, deleted, and retained;
- the names and disposition reasons for retained extra branches when the set is
  small (20 or fewer); for larger sets, include the exact names in an attached
  per-repository table rather than collapsing them into a count;
- deleted branch names grouped by repository and reason;
- remaining open Sourcery comments;
- merge conflicts and any aborted merge;
- runtime artifacts verified;
- manual Obsidian smoke tests still needed;
- commits and remote adoption tips.
