# Plugin findings

Collected from a static review of every non-fork Obsidian plugin (2026-10-20;
shallow clones, nothing was run). Each plugin's migration (PLAN phases 2-3)
fixes the bugs listed here plus any new ones found during the work: add them
here, mark the fixed ones `[x]` with the commit, and note unexpected findings.
Line numbers are from that review and will have moved.

Legend: **BUG** wrong behavior, **RISK** fragile but not proven broken, **TRICK**
worth harvesting into commons, **CONFLICT** behaves differently from another plugin.

## Cross-cutting

Status of the Cross-cutting and next-tab-group items is tracked in CHECKLIST.md under Phase 1b.

- **CONFLICT** main-window test: next-tab-group uses `rootSplit.win` and `winType === 'root'`; others compare to `window`/`activeWindow`. Commons: `isMainLeaf`/`WindowEntry.isMain`.
- **CONFLICT** recency: next-tab-group `leafLastActive` by leaf id; perplexity-saver `ViewTracker` by file; others `getMostRecentLeaf`. Commons: `LeafRecency`.
- **CONFLICT** the `obsidianmd/prefer-window-timers` lint rule pushes code to bare `window.setTimeout` (main window). Popout-correct is `win.setTimeout` on the owning window (`setTimeoutIn`). Decide per plugin how to satisfy both (owner-window variable named `win`).
- **BUG** `minAppVersion` ranges from 0.15 to 1.14 and six plugins pin `obsidian: latest`. Target: 1.14.0 / `~1.14.4` everywhere.
- **RISK** bare `document`/`window`/`navigator` appear in most plugins; every one is a pop-out bug.
- **BUG (found in next-tab-group)** Obsidian 1.14's declarative settings (`getSettingDefinitions`) have no per-control `onChange`; use `setControlValue` on the tab. Check every plugin using declarative settings (at least incremental-search and visible-cursor) for `onChange` that now never fires; also type the return as `SettingDefinitionItem[]`.
- **INFO** vault-linked plugins: junctions/symlinks in `C:\Users\scott\obsidian\Main\.obsidian\plugins` (next-tab-group, file-palette, incremental-search, perplexity-saver, steady-links, visible-cursor, emacs-text-editor fork). As verified on 2026-10-26, property-porter and page-color-prop also resolve to their original repositories under `C:\Users\scott\repos`; their production artifacts are rebuilt there. `obsidian-multi-tab` is linked in the `Test` vault (`C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab` -> `C:\Users\scott\repos\obsidian-multi-tab`). Build in the linked checkout; for unlinked ones ask the user which checkout is live.

## next-tab-group (reference; see PLAN phase 1)

- TRICK `(window, parent)` model, sidebar exclusion, 8-way `getWindowForLeaf` fallback, `direction` labels, ring order, rotate/collect/dedupe, active-tab colors per window via `window-open`, diagnostics flight recorder/watchdog, checkbox-picker three-state model, `matchParts` search, emacs motion keys.
- BUG `getMainWindow` fallback returned `{} as Window` (fixed in commons).
- RISK `main.ts` is ~3400 lines with the model as private methods; moving it is the main cost.
- RISK `focusLeafAndWindow` used only `win.focus()`, which Windows' foreground lock can ignore (fix: `raiseWindow` from `commons/os`).

## obsidian-perplexity-saver

- [x] BUG automatic timestamp/image insertion could split paragraphs or land in source blocks/properties/transcripts. Saver now resolves block boundaries and adjacent lists, previews the adjusted target while unfocused, and copies with explicit feedback when a unique editable target is unavailable. Commands/buttons share timestamp selection resolution; image links use captured playback time, not transcript selection.
- TRICK OS-level window raise (`litNoteServer.ts:457-696`): Electron BrowserWindow lookup by temporary title marker then bounds fallback, native HWND, Win32 via Python `ctypes`, macOS `osascript`, Linux `wmctrl`/`xdotool`.
- TRICK deferred-leaf handling (`getViewState().state.file`, `loadIfDeferred`), temp-tab lifecycle with `previousLeaf`, serialized modal queue `runExclusive` (`decisionModal.ts`).
- [x] BUG `getWindowForLeaf`/`focusLeafAndWindow` are verbatim copies of next-tab-group's (replaced with commons/workspace).
- [x] BUG window title marker not restored in `finally` (`:518-548`) (fixed in commons/os raiseWindow).
- [x] BUG Win32 `ctypes` calls lack `argtypes`/`restype` (64-bit handle truncation); fixed in `commons/os/raise-window.ts` using `c_void_p`. Note: Python dependency has been completely eliminated and replaced with Windows-native PowerShell P/Invoke in `commons/os/raise-window.ts` (Community Plugin ready, zero external runtime dependency).
- [x] BUG macOS/Linux raise the whole app, not the target pop-out (fixed in commons/os via osascript/wmctrl).
- [x] BUG `restorePreviousLeaf` does not focus its owning window (fixed: raiseAndFocus).
- [x] BUG `jump.ts:87-91` `chooser.setSelectedItem(i, true)` (boolean second argument; real signature is `(index, event?)`; fixed: setSelectedItemSafely).
- [x] RISK `loadIfDeferred()` (`:747`) uncontained; bare main-window timers and `navigator.clipboard` in `main.ts:251`, `note-creator.ts:143`, `commands/sync.ts:49`, `replace.ts:42`, `relink.ts`, `relinker.ts`, `writeLitNote.ts`; `InlineInputWidget` uses `activeDocument` but main-window timers (fixed: owner-window timers and clipboard everywhere, activeDocument replaced with ownerDocument).

## obsidian-property-porter

- [x] BUG `src/main.ts:314` `getEditorLeafLocations` is a stripped copy of next-tab-group's: no `detached`/closed guards, window from `leaf.getContainer()?.win` only (leaves with no window bucket under `undefined`), deprecated `activeLeaf`. (Replaced with commons `buildNavigationModel`).
- [x] BUG `src/utils/modal.ts:146,163` `chooser.setSelectedItem(i, true)` unguarded (fixed: delegated to `commons/modal` `setSelectedItemSafely` and `registerEmacsMotionKeys`).
- [x] RISK bare delayed modal focus (`main.ts:695`) (fixed: owner-window `setTimeoutIn`).

## obsidian-visible-cursor

- [x] TRICK line-flash renderer, gradients and controls are shared with Saver through `commons/flash`; the local `flashRenderer.ts`, its tests and line-flash CSS are removed. Movement triggers and character decoration remain local.
- [x] BUG `main.ts:124` bare `window.getSelection()`; click-fence listeners and frames only on the main window, no `window-open` hook (`:1186-1392`, `:2884`); `flashScheduler.ts` main-window timers. (Fixed: `ownerWindow(view.dom)?.getSelection()`, `forEachWindow` for click fence on all windows with automatic cleanup, `FlashScheduler` owner-window timers).
- [x] BUG `utils.ts:47-96` hex parser misses short hex and mishandles decimal/percentage RGB. (Fixed: supports 3/4-digit hex, 6/8-digit hex, decimal/percentage rgb functional notation; will adopt `commons/color` in Phase 4).
- [x] RISK `getActiveLeafInFocusedWindow` fallback (`main.ts:2395-2459`) picks the first leaf in the window, possibly hidden or in a sidebar. (Fixed: delegated to `commons/workspace` `getActiveLeafInFocusedWindow`).
- TRICK `getWorkspaceLeafForEditorView` (CM view -> leaf), freeze recovery, `colorProvider.ts`.

## obsidian-incremental-search

- [x] TRICK `hookDocument` registry with WeakSet + `window-open` (`main.ts:74-150`) -> became `forEachWindow`; adaptive highlight / WCAG engine (`utils/adaptive-highlight.ts`, `utils/colors.ts`); CSS Highlight API on the owner document (`pdf/highlight-layer.ts:13`). (Adopted `forEachWindow` from `commons/windows`).
- [x] BUG bare `document` in `session.ts:424-766`, `modal.ts:129-169` (popup shortcut capture + timer on main window), `adaptive-highlight.ts`, `colors.ts` root writes; PDF controller timers/listeners on the main window (`pdf-match-controller.ts`). (Fixed: scoped DOM element creation and queries to `ownerDocument`, timers and listeners to `ownerWindow`, adaptive-highlight and colors accept target document/container).
- [x] RISK remembered interacted leaf is not checked for detachment or current window (`main.ts:214-299`); cross-window blur can allow an unwanted editor refocus (`widget.ts`). (Fixed: `lastInteractedLeaf` guarded with `!isLeafDetached` and window focused via `focusLeafAndWindow`; `widget.ts` checks `isAnotherWindowActive` before refocusing editor).
- [x] RISK `PdfViewAdapter` bare `window.pdfPlus`, `document.body` fallback. (Fixed: derived from `ownerWindow(containerEl)` and `containerEl.ownerDocument.body`).

## obsidian-multi-tab

- INFO vault link: symlink in Test vault (`C:\Users\scott\obsidian\Test\.obsidian\plugins\obsidian-multi-tab` -> `C:\Users\scott\repos\obsidian-multi-tab`). (Main vault has an unlinked folder `C:\Users\scott\obsidian\Main\.obsidian\plugins\obsidian-multi-tab`).
- BUG drop handler opens one pop-out then calls `openFile` repeatedly on the same leaf without awaiting (`main.ts:206-211`): files overwrite each other; `JSON.parse` of dropped text unguarded (`:204`).
- BUG selection uses Ctrl only (Mac needs Meta) (`:182`).
- RISK listeners only on bare `document` (`:175,187,201`); shift-select assumes `leaf.parent.children` (`:248-274`, use `getGroupChildren`); `getLeafFromHeader` depends on `data-leaf-id`; `minAppVersion` 0.15.
- TRICK tab-header multi-select, dragging selected file paths.

## obsidian-file-palette

- [x] RISK `main.ts:466` first file-explorer leaf may be the wrong window; bare clipboard (`:423-431`) and timer (`:577`). (Fixed: finds non-detached file-explorer leaf matching modal ownerWindow and focuses with `focusLeafAndWindow`; clipboard writing uses `writeClipboardIn` on modal ownerWindow; navigation timer uses `setTimeoutIn` with cancellation on modal close).
- TRICK `getLeaf(destination)` from modifiers (`:103-111`, `:439-446`), suggestion-to-entry `WeakMap`.

## obsidian-steady-links

- [x] BUG `FileSuggest.ts:225-226` searches the whole main document; `EditLinkModal.ts:384,394,493` `document.activeElement` and clipboard. (Fixed: scoped `ownerDocument` queries for `selectCurrentSuggestion` and `findVisibleSuggestionContainer`, `ownerWindow(contentEl)` for activeElement check, and `commons/windows` `readClipboardIn`).
- [x] RISK main-window timers/frames (`main.ts:109-111`), clipboard (`:714,1045`), `linkSyntaxHider.ts:501,563,900,1082`; `main.ts:887` own `iterateAllLeaves`. (Fixed: owner-window `setTimeoutIn`/`requestFrameIn`, `readClipboardIn`/`writeClipboardIn`, `BodyClassPlugin` uses `ownerDocument.body`, and `main.ts:887` replaced with `commons/workspace` `getEditorLeafLocations`).
- TRICK `select.steadyLinks` user-event annotation so other plugins do not fight cursor correction (a protocol, document it rather than move it).

## page-color-prop

- [x] BUG theme-class switching of the main body without `finally` (`settings.ts:1236-1254`, `link-color-service.ts:135`); `openColorPickerAtElement` (`settings.ts:1261-1307`) skips style restoration if `showPicker()` throws and uses a main-window frame. (Fixed: `try...finally` body theme restoration, `openColorPickerAtElement` style restore in `finally` and owner-window `requestFrameIn(ownerWindow(input) ?? window)`).
- [x] BUG `ColorMath.hexToRgb` (`color-optimizer.ts:163-168`) does not validate input; `findBackground` fallback may not meet the contrast target (`:473-478`). (Fixed: validates 3/4/6/8-digit hex and functional rgb, rejects invalid inputs).
- [x] RISK main-document observers miss pop-outs (`main.ts:330-355,620-627`, `link-decorator.ts:362-401`). (Fixed: `forEachWindow` and `getOpenWindows` for window observers, suggestions, and style cleanup).
- [x] TRICK OKLab/OKLCH `ColorOptimizer`, hidden-input native picker, `tabHeaderEl` coloring (use `getTabHeaderEl`). (Fixed: adopted `commons/internals` `getTabHeaderEl`).

## link-hover-highlight

Deleted; folder removed and no longer a consumer of commons (2026-10-22).

## Property and tag specification controls (audit 2026-10-23)

The audit found several settings and commands that ask users to type property names or
tags. `commons/properties` now provides a metadata catalog, candidate completions, and
an explicit confirmation flow for entries not yet present in the vault.

- [x] **obsidian-file-palette**: `searchProperties` remains a string array, but the
  comma-separated setting is now `commons/properties`' multi-value picker. It offers
  observed string/string-list property names and requires explicit confirmation to
  create a new name.
- [x] **page-color-prop**: each mapping rule now has shared property and value pickers
  backed by refreshed vault metadata. The plugin keeps its mapping schema, match mode,
  color controls, and rule ordering; new names and values require explicit confirmation.
- [x] **obsidian-property-porter**: settings include/exclude property keys use
  `commons/properties` `ValuePicker`. Extended tag-only modal into `SelectPropertiesModal`
  and added `select-properties-to-paste` command for all properties: multi-value list
  selection ("Select all", "Clear", candidate pills) and scalar conflict resolution
  where users must choose one of the conflicting options. Tag filtering and backwards
  compatibility preserved.
- **obsidian-multi-tab**: add/remove/rename tag and add/remove property commands
  use free-text modal inputs. Use tags or property names as suggestions, keeping
  command-specific confirmation and rename behavior local.
- **obsidian-perplexity-saver**: the configurable AI-generated tag is a small,
  optional single-value adoption.
- **Other audited plugins**: no comparable UI for users to specify frontmatter
  properties or tags was found; several read metadata only for internal behavior.

## zotero-obsidian-companion

Out of commons source scope because it is a Zotero plugin, but tracked in the
suite inventory as a protocol peer for Saver's lit-note endpoints. Contract
changes require both test suites; Zotero's build must bundle any build-time
shared code into its XPI rather than relying on a sibling checkout at runtime.
