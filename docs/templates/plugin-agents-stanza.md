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

Before and after source or contract changes, run
`node ../obsidian-commons/scripts/inventory.mjs impact`. Read only the listed
required contract peers and same-surface symmetry candidates; do not scan every
sibling repository. Run their configured checks only when the report or changed
contract requires them.

`file:../obsidian-commons` is valid local build input because esbuild bundles
imported commons source into `main.js`. Before source release, pin an immutable
commons tag/commit and pass
`node ../obsidian-commons/scripts/inventory.mjs release-check`.
