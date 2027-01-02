# Evidence-first testing and debugging

Accepted for cross-repository use on 2026-12-03 after the HTML++ investigation.
The canonical general policy is the Debugging section of the global rules in
[notuntoward/kilo-dotfiles](https://github.com/notuntoward/kilo-dotfiles).
The inventory-managed AGENTS sections carry a standalone summary for agents
without those personal files; the Obsidian template inherits that summary.

## General procedure: any application or integration

**Before a regression fix:** Trace the original action through its platform,
shared-library and consumer call sites. Check existing tests and affected-path
history (`git log -p -- <paths>`, `git show <revision>:<path>`) before writing a
replacement. Identify what to restore or reuse and the invariant it preserves.
If a known-good revision is uncertain, say so and compare the same focused
repro with the same settings, dependency versions and loaded artifact; a date
or a commit message is not a passing check.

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

### What a regression result must establish

Record one row per reported behavior: user action and relevant settings;
test and exact invariant; known-bad revision/artifact and expected assertion;
fixed revision/artifact and result. For an unchanged contract, the same
assertion must fail before the fix and pass afterwards. Failures in launch,
fixture preparation or an unrelated assertion are not proof. A test still
green on the known-bad behavior needs a stronger assertion or a more faithful
fixture. Keep passing sibling paths as controls where they share the change.

For example, test an ordinary click with left-group routing **off**, and test
the default left-group routing separately. In both cases assert the actual
destination leaf/group and the number of tabs, not just that a file opened.
When a test contradicts deliberate behavior, cite the documented contract or
prior implementation, correct only the condition or assertion that conflicts,
and keep coverage for both paths. Do not adjust a threshold, rebaseline an
image, skip a case, or swap a real gesture for an internal call to get a pass.
Report failures, flakes and unrun cases separately from green results.

## Obsidian hover-preview lessons

When debugging PDF or HTML hover previews, keep these boundaries explicit:

1. **Trace the exact trigger and owner.** A commons Mod-hold peek from a Markdown editor, a reading-view Page Preview hover, and a PDF++-emitted `hover-link` are separate entry paths and can produce different popovers. For each repro, record the event source, target element, owner document/window, `hoverParent`, a sanitized link form/subpath, and resulting popover owner; do not log private surrounding note text. A successful keyboard-peek test does not establish that a native reading-view hover was intercepted. Test each supported trigger independently and assert that only one preview appears.
2. **Wait for the actual target, not just the popover.** PDF.js creates/replaces page and text layers asynchronously after a hover; a popover appearing or one animation frame passing does not mean its page, annotation, or text spans are ready. Wait for the matching page's render event and verify the target exists before measuring or zooming. For HTML snapshots, wait for iframe load and successful subpath resolution. A reused popover must discard its old target/controller when a different link takes it over.
3. **Measure the linked fragments, not a convenient ancestor.** A PDF page or annotation rectangle may cover a whole column; a text `Range` may yield multiple visual-line rects; an inline HTML highlight may begin partway across its first line. Compare the actual target's line fragments and their rendered font size. Do not substitute the page/column union or assume one outline box per line is the desired shape. If the intended design is one joined contour, derive its transitions from the measured fragments and preserve the first and last glyph edges.
   For readable zoom, compare each surface's linked glyph height to the source note UI's glyph height when the target fits. Comparing only HTML to PDF can pass with both previews too small.
4. **Test the requested shape and visible alignment.** Assert target identity, zoom, scroll position, and the painted outline against the target's client rects. A present SVG path, a `getBBox()` in SVG-local coordinates, a path-count assertion, or a saved zoom value does not prove the user sees an aligned outline. Use the disposable app screenshot/pixel region for wrapped highlights and include a target that starts mid-line so a clipped leading character fails. Keep multi-line, scrolled, CSS-zoomed, adjacent-highlight, and PDF annotation cases distinct.
5. **Make tests encode the user's visual requirement before implementation.** A test that requires one outline fragment per line will pass a stack of rectangles even when the requested outcome is one continuous multi-line outline. Prove the specific pre-fix failure, preserve the old behavior that was working, and do not weaken or redefine assertions to fit the implementation.
6. **Share preview behavior; adapt only the surface.** Keep readable-scale calculation, line-fragment geometry, focus outline/spotlight, centering, pin controls, and lifecycle policy in one commons implementation where possible. PDF.js viewer discovery/scale events and HTML iframe range/CSS zoom are surface adapters, not reasons to fork the presentation algorithm. A commons helper is not reused until each consumer actually calls it.
7. **Verify the bundle used by the harness.** Commons is source-only and each consumer embeds its own copy. After a shared-source change, rebuild the consumer under test, check the command's exit status, fingerprint that consumer's `main.js`, and verify the disposable profile loaded that artifact before interpreting a screenshot. A stale bundle can make a passing test unrelated to the current source.

## Required disposable runs for preview changes

Unit tests cannot see the painted result, the real PDF rasterizer, or focus inside the
popover. After any change to the shared preview presentation path — `commons/src/preview-focus/**`,
`commons/src/search/outline-overlay.ts`, `commons/src/pdf/**`,
`obsidian-html-plus-plus/src/view/preview-zoom.ts` or `src/view/hover-preview.ts`, or the
disposable specs themselves — rebuild the consumer under test and re-run the preview specs in
`obsidian-html-plus-plus` before calling the stage done or recording green:

```
npx playwright test --config playwright.obsidian.config.ts tests/obsidian-app/preview-zoom.spec.ts tests/obsidian-app/pdf-annotation-link.spec.ts tests/obsidian-app/pdf-unified-preview.spec.ts
```

`pdf-unified-preview.spec.ts` (Stage 11) covers rectangle targets, the shared open button,
unchanged defaults, PDF++ existing-tab mode and stock Obsidian; run it together with the two
older specs whenever the shared path changes.

They launch a throwaway Obsidian profile (fresh temporary vault and synthetic PDFs,
isolated from the user’s vault) and take roughly a minute. Treat the disposable pass as
part of the stage’s exit criteria, not as a post-hoc sanity check. Do not widen an
assertion just to make a regression go green; if a deliberate visual change moves
geometry (for example a larger outline padding), say so in the stage notes and adjust
the expectation to the new measured geometry. If a spec is skipped or flaky, say so
explicitly in the handoff; a note saying "specs were not re-run" is not acceptable at
stage close.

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
