export type { LeafLocation, NavigationModel, Recency, TabEntry, TabGroup, WindowEntry } from './types';
export { LeafRecency, NO_RECENCY } from './recency';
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
    getActiveLeafInFocusedWindow,
    neighborInTabStrip,
    openFileInLeaf,
    revealInFileExplorer,
    type FocusOptions,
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
    setSidebarCollapsed,
} from '../internals';
