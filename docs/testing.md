# Evidence-first testing and debugging

Accepted for cross-repository use on 2026-12-03 after the HTML++ investigation.
The canonical general policy is the Debugging section of the global rules in
[notuntoward/kilo-dotfiles](https://github.com/notuntoward/kilo-dotfiles).
The inventory-managed AGENTS sections carry a standalone summary for agents
without those personal files; the Obsidian template inherits that summary.

## General procedure: any application or integration

1. **Define the actual outcome.** Separate source and on-disk build identity,
   loaded runtime identity, a passing fixture, and the user's persisted/visible
   result. Verify the affected result read-only; output existence is not enough.
2. **Investigate the first disagreement.** If a green test and the user differ,
   stop guessing fixes. State competing explanations and choose one bounded
   observation of the failing operation. Prefer existing read-only probes, then
   targeted logs when needed. Record relevant versions, configuration, inputs,
   timing, focus/visibility, geometry and test-only flags/mocks.
3. **Make the observation reproducible.** Use a small synthetic fixture, not a
   clone of private user data. Prove the expected pre-fix failure with the global
   expected-failure wrapper; runner/infrastructure errors do not qualify. Keep
   observed facts distinct from theories about the underlying implementation.
4. **Assert the right boundary.** Check persisted bytes, the affected image
   region, actual focus/navigation or an integration response as appropriate.
   A marker attribute, status change or populated state can be a misleading
   proxy. Missing output, preparation errors and skipped visual checks cannot
   count as successful completion. Preserve already working behavior too.
5. **Iterate cheaply and close the loop.** Run the smallest discriminating
   check, then the required final gates once for changed inputs. Report exact
   commands/selectors, external inputs and skips. If tests cannot establish the
   real outcome, request one bounded action and inspect the newly produced
   result read-only. Do not replace real failure evidence with a disposable pass.
6. **Preserve evidence and clean up.** Correlate operation IDs, artifact revisions
   and stages across host/guest/worker contexts. Redact and cap diagnostics;
   export volatile logs outside user data before reload/restart. Empty logs mean
   missing evidence, not necessarily no activity. Remove instrumentation or
   obtain permission to retain it, restore temporary state and record limitations.

Examples: a database save needs read-back of the intended persisted value, not
just an HTTP 200; editor navigation needs the target pane and scroll/focus
outcome, not just an internal selected ID; a snapshot needs decoded pixels in
the missing region, not just the existence of a canvas. Apply only the example
and tools relevant to the repository; do not add dependencies to satisfy a guide.

## Obsidian disposable integration contract

Use an existing isolated harness when available. Any new harness must preserve
these boundaries; do not silently adopt Main or another personal vault:

- Separate temporary user-data/profile and vault paths; verify both are in the
  harness-owned temp root and verify the opened vault before driving the app.
- Match the relevant Obsidian runtime version, and verify the loaded production
  artifact against the intended checkout. Keep plugin settings in the temporary
  vault: link only runtime files, not the entire plugin directory containing
  settings. Never repoint the user's vault junction or copy their settings/data.
- Use loopback-only automation endpoints. Background/hidden execution must not
  take focus or type into user notes. Follow the global live-app text-entry guard.
- Record background-throttling flags, hidden-window behavior and mocks. Remove
  only the relevant test convenience to reproduce the observed condition; a
  hidden desktop is not identical to the user's visible app.
- Stop only owned processes; delete only verified owned temp paths. Check for
  unexpected real configuration changes and attribute concurrent user edits
  without reverting them. Real-vault observation requires explicit targeting
  and authorization and is separate from automated regression execution.
- Keep app/browser integration commands separate from ordinary builds and unit
  tests. Do not install or run app-level tooling for documentation-only work.

The existing worked harness is documented in
[HTML++'s real-Obsidian test guide](https://github.com/notuntoward/obsidian-html-plus-plus/blob/commons-adoption/tests/obsidian-app/README.md).
It supports a cached-renderer fixture, native-throttling mode and decoded saved
pixel checks. That code still lives in HTML++; this acceptance does not claim
it has been packaged as a shared runner or that every consumer has an app suite.
When using its capture probe, preparation failure must fail if capture is
required; the generic probe samples the first retained canvas, not every region.
Rendering-specific fixes, viewport sizes and WebGL behavior are examples, not
rules for unrelated applications.

## Maintenance and harness discovery

- The canonical suite summary is [suite-impact-stanza.md](templates/suite-impact-stanza.md).
  Synchronize it with the existing inventory instructions commands; use
  instructions-bootstrap only after reading target instructions, confirming the
  adoption branch and reviewing preserved unstaged changes. It can update dirty
  checkouts; it must not be used to overwrite staged or unrelated guidance.
- Local Kilo, Delta, Gemini, Copilot and OpenCode receive the canonical global
  policy through chezmoi. New sessions are needed after applying it.
- Repository AGENTS content and thin Copilot/Gemini pointers provide the fallback
  for cloud/collaborator sessions that cannot read personal global files. Verify
  instruction discovery in the actual harness; files alone do not prove loading.
