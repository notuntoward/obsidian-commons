## Shared library: commons

Use commons for workspace/window/tab/focus, per-window timers/clipboard, modal,
search, geometry, page-color and line-flash helpers; never duplicate its
undocumented Obsidian adapters in plugin code. For an owned-area change, consult
installed exports and relevant commons guide sections; fix the library with a
regression test if needed, never a local copy.

Cache exact instructions once per checkout/task; restore only missing/changed
sections after compaction. Read references conditionally, not recursively.
Docs/instructions-only work uses text/link/format checks, not application builds,
browser suites, installs or consumer sweeps. Publication reuses checks/artifacts
for unchanged source, dependencies/build inputs and linked commons source.
Code changes still require affected final checks once; reuse composite steps and
verify their output rather than rebundling. Keep fresh Git branch/identity/message,
hooks and final remote-tip checks. Follow commons' current branch/release policy.
