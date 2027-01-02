
## Suite impact

### Evidence-first testing and debugging

A passing fixture does not prove the user's app is fixed. Verify the loaded
artifact and actual output separately from the on-disk build. On the first
real/test disagreement, stop speculative fixes: choose one bounded read-only
probe of the failing operation, compare relevant environment/timing/geometry,
then make the observed condition a focused regression. Verify its expected
pre-fix failure and assert the required persisted/visual/integration result,
not just a marker, status message or the existence of output. Preparation
errors and skipped visual checks are not successful capture or acceptance.

Before editing a regression, trace the user's trigger to the existing owner.
Check the platform API, shared helpers, relevant consumers, tests and recent
history; record the implementation being reused or why it cannot be reused.
For each reported behavior, record the test, known-bad revision, exact
expected pre-fix failure, and post-fix result. A failure elsewhere, a timeout
during setup, or a passing test that drives a different action does not count.
Do not weaken expectations or update snapshots to get green. If a fixture
conflicts with an intentional contract, cite the evidence and keep coverage
for both behaviors. Report skipped, flaky, failed and unrun cases separately.

Iterate with targeted checks and fast bundling; run required final gates once
for the last affected inputs. When tests cannot prove the real outcome, request
one bounded user re-check and inspect its new result read-only before declaring
success. Correlate/redact bounded diagnostics and export them before reload
clears an in-memory buffer; remove them or obtain permission to retain them.

Use an existing isolated app harness with temporary user data and synthetic
fixtures when needed. Verify its runtime/artifact, record test-only flags and
skips, and clean up only owned processes/temp paths. Never automate regressions
in a real vault/profile or import private sessions. This does not require new
harnesses, installs or app tests for documentation-only work. The worked
Obsidian procedure is in the commons guide noted below; global personal rules
apply the same evidence-first workflow to non-Obsidian projects.

See `docs/testing.md` in the obsidian-commons checkout
when investigating a real/test mismatch; do not preload unrelated guides.

### Link format stewardship

For new or changed link/embed formats, add representative executable examples
to `src/links/formats.json` in commons and use `commons/links` for shared syntax
and path rewriting. Follow `docs/LINK-FORMATS.md` there; review remains necessary
for formats and parsers outside the documented automated guard.

Before and after source or contract changes, run
`{{inventoryCommand}} impact`. Read only the listed required contract peers and
same-surface symmetry candidates; do not scan every sibling repository. Run
their configured checks only when the report or changed contract requires them.

Run `{{inventoryCommand}} release-check` before source release. The report
distinguishes a valid bundled runtime artifact from reproducible source
dependencies. If the project declares a shared-package link, pin an immutable
tag/commit before release and pass the check again.

Run `{{inventoryCommand}} community-review <project|all>` for the Obsidian
community-rule lint gate. This command runs only each selected repository's
local `npm run lint:community-review`; a consumer check/build must never start a
suite traversal. Standalone browser userscripts are outside the Obsidian
runtime profile and remain under the repository's normal lint rules.

For manual repository maintenance, run `{{inventoryCommand}} bot-prs
<project...>` and `{{inventoryCommand}} maintain <project...>`. They default to
dry-run; add `--apply` only to approve/update eligible bot PRs and synchronized
rule dependencies. `maintain` implicitly adds commons for any Obsidian review
target; positional `all` selects the entire inventory.
