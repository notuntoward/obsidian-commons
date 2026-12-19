export type { LeafLocation, NavigationModel, Recency, TabEntry, TabGroup, WindowEntry } from './types';
export { LeafRecency, NO_RECENCY } from './recency';
export { registerHighlightLinkRouting, registerOpenLinkReuse, type HighlightLinkRoutingOptions } from './link-reuse';
export { getSessionWindowIndex, getWindowIdentity, resetSessionWindowIndices, type WindowIdentitySource } from './window-identity';
export {
    capturePaneArrangement, restorePaneArrangement, isPaneArrangement, paneArrangementKeys,
    type PaneArrangement, type PaneTree,
} from './pane-layout';
export {
    buildNavigationModel,
    buildTabEntries,
    buildTabGroups,
    buildWindowEntries,
    getEditorLeafLocations,
    getGroupForLeaf,
    getGroupsInWindow,
    getOpenWindows,
    getTabsInWindow,
    type ModelOptions,
} from './model';
export {
    closePopoutWindowIfEmpty,
    findLeafForFile,
    focusLeafAndWindow,
    revealAndFocusLeaf,
    getActiveLeafInFocusedWindow,
    neighborInTabStrip,
    openFileInLeaf,
    openPreviewFile,
    revealInFileExplorer,
    type FocusOptions,
    type RevealFocusOptions,
    type OpenFileOptions,
} from './actions';
export { TargetHighlighter, getTabHeadersForFiles, type HighlightTarget } from './highlight';
export {
    foldHeadingInView,
    type FoldHeadingResult,
    getFileExplorerPlugin,
    getGroupChildren,
    getGroupRect,
    getLeafFileKey,
    getLeafId,
    getMainWindow,
    getRegisteredViewType,
    getTabHeaderEl,
    getWindowContainerEl,
    getWindowForContainer,
    getWindowForLeaf,
    isLeafAttached,
    isLeafDetached,
    isInCollapsedSidebar,
    isMainLeaf,
    isSidebarCollapsed,
    isSidebarLeaf,
    loadLeafIfDeferred,
    normalizeRootSplitDirection,
    setSidebarCollapsed,
} from '../internals';
