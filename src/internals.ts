/**
 * The ONLY place in commons that touches undocumented Obsidian structure.
 *
 * Every private/undocumented field (`leaf.id`, `leaf.detached`,
 * `container.win`, `workspace.rootSplit/leftSplit/rightSplit/floatingSplit`,
 * `leaf.tabHeaderEl`, `parent.children`, `leaf.loadIfDeferred`, ...) is read
 * here, defensively, with a documented fallback. When Obsidian changes one of
 * them, this is the file to fix; `tests/guardrails.test.ts` fails if another
 * file starts reading them.
 *
 * Nothing here may throw: a failed lookup yields `undefined`/`false`/`null`.
 */
import { TFile, WorkspaceSplit } from 'obsidian';
import type { App, Command, Component, MarkdownSubView, MarkdownView, Scope, WorkspaceLeaf, WorkspaceParent } from 'obsidian';

const scriptWindow = typeof activeWindow === 'undefined' ? undefined : activeWindow;

export function hideNativeHoverPopover(popover: object): boolean {
    try {
        const native = popover as { hide?: () => void };
        if (typeof native.hide !== 'function') return false;
        native.hide();
        return true;
    } catch (error) {
        console.warn('Could not dismiss the Obsidian hover preview.', error);
        return false;
    }
}

/** A view type, undefined for an unregistered extension, or null when the registry is unavailable (logged). */
export function getRegisteredViewType(app: App, extension: string): string | undefined | null {
    try {
        const registry = (app as App & {
            viewRegistry?: { getTypeByExtension?: (extension: string) => unknown };
        }).viewRegistry;
        if (typeof registry?.getTypeByExtension !== 'function') {
            throw new Error('File type registry is unavailable.');
        }
        const type = registry.getTypeByExtension(extension.toLowerCase());
        if (type !== undefined && (typeof type !== 'string' || type.length === 0)) {
            throw new Error('Unexpected file type registry result.');
        }
        return type;
    } catch (error) {
        console.error('commons/workspace: could not read file type registry', error);
        return null;
    }
}

export function inheritScopeFocusTrap(parent: Scope, child: Scope): void {
    try {
        const container = (parent as Scope & { tabFocusContainerEl?: HTMLElement | null }).tabFocusContainerEl;
        const target = child as Scope & { setTabFocusContainerEl?: (element: HTMLElement) => void };
        if (container?.nodeType === 1 && typeof container.contains === 'function' && typeof target.setTabFocusContainerEl === 'function') {
            target.setTabFocusContainerEl(container);
        }
    } catch {
        return;
    }
}

interface FoldInfo {
    folds: { from: number; to: number }[];
    lines: number;
}

export type FoldHeadingResult = 'folded' | 'not-ready' | 'unsupported';

/** Native editor/preview folds use zero-based inclusive lines (verified against installed Obsidian 1.15). */
export function foldHeadingInView(view: MarkdownView, from: number, to: number): FoldHeadingResult {
    try {
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from) {
            console.error('commons/folding: invalid heading line range', { from, to });
            return 'unsupported';
        }
        const vault: (App['vault'] & { getConfig?: (key: string) => unknown }) | undefined = view.app?.vault;
        if (vault?.getConfig?.('foldHeading') === false) {
            console.error('commons/folding: enable Settings -> Editor -> Fold heading before folding');
            return 'unsupported';
        }
        const mode: MarkdownSubView & {
            getFoldInfo?: () => FoldInfo;
            applyFoldInfo?: (info: FoldInfo) => void;
        } = view.currentMode;
        if (typeof mode.getFoldInfo !== 'function' || typeof mode.applyFoldInfo !== 'function') {
            console.error('commons/folding: native heading folding is unavailable');
            return 'unsupported';
        }
        const info = mode.getFoldInfo();
        if (!info || !Array.isArray(info.folds) || !Number.isInteger(info.lines) ||
            info.folds.some(fold => !Number.isInteger(fold.from) || !Number.isInteger(fold.to))) {
            console.error('commons/folding: invalid native fold information');
            return 'unsupported';
        }
        if (info.lines !== mode.get().split('\n').length || to >= info.lines) return 'not-ready';
        if (info.folds.some(fold => fold.from === from)) return 'folded';
        mode.applyFoldInfo({ lines: info.lines, folds: [...info.folds, { from, to }] });
        return 'folded';
    } catch (error) {
        console.error('commons/folding: could not fold heading', error);
        return 'unsupported';
    }
}

interface LeafInternal {
    id?: string;
    detached?: boolean;
    containerEl?: { win?: Window; ownerDocument?: Document };
    view?: { containerEl?: { win?: Window; ownerDocument?: Document } };
    tabHeaderEl?: HTMLElement;
    getContainer?: () => ContainerInternal | null | undefined;
    getRoot?: () => unknown;
    loadIfDeferred?: () => Promise<void>;
}

interface ContainerInternal {
    win?: Window;
    doc?: Document;
    winType?: string;
    containerEl?: { win?: Window; ownerDocument?: Document } & Partial<HTMLElement>;
    close?: () => void;
    getContainer?: () => ContainerInternal | null | undefined;
    children?: ContainerInternal[];
}

interface WorkspaceInternal {
    rootSplit?: ContainerInternal;
    leftSplit?: unknown;
    rightSplit?: unknown;
    floatingSplit?: { children?: ContainerInternal[] } | null;
    containerEl?: { ownerDocument?: Document };
}

const leafOf = (leaf: unknown): LeafInternal | undefined => (leaf ?? undefined);
const workspaceOf = (app: App): WorkspaceInternal => app.workspace;

interface SizedPane {
    parent?: SizedPane | null;
    direction?: 'horizontal' | 'vertical';
    children?: SizedPane[];
    containerEl?: HTMLElement;
    setDimension?: (percent: number) => void;
    setSize?: (pixels: number) => void;
    size?: number;
}

interface NativeSplit {
    direction?: 'horizontal' | 'vertical';
    children?: unknown[];
    setDirection?: (direction: 'horizontal' | 'vertical') => void;
    insertChild?: (index: number, child: unknown) => void;
    removeChild?: (child: unknown) => void;
    recomputeChildrenDimensions?: () => void;
}

/**
 * `Workspace.setLayout` forces the restored main root split back to vertical, so
 * a horizontal root looks right until the next launch, then reloads as columns.
 * Obsidian's own `splitLeaf` expresses a top-level stack as a vertical root that
 * holds one horizontal split; this rebuilds a horizontal root that way, keeping
 * the children (and their dimensions) in order. Returns whether it changed.
 */
export function normalizeRootSplitDirection(app: App): boolean {
    try {
        const root = workspaceOf(app).rootSplit as NativeSplit | undefined;
        if (!root || root.direction !== 'horizontal' || !Array.isArray(root.children)) return false;
        const { setDirection, insertChild, removeChild } = root;
        if (typeof setDirection !== 'function' || typeof insertChild !== 'function' || typeof removeChild !== 'function') {
            throw new Error('Native split methods are unavailable.');
        }
        const Split = WorkspaceSplit as unknown as new (workspace: unknown, direction: 'horizontal' | 'vertical') => NativeSplit;
        const wrapper = new Split(app.workspace, 'horizontal');
        if (typeof wrapper.insertChild !== 'function') throw new Error('Native split methods are unavailable.');
        const children = root.children.slice();
        for (const child of children) removeChild.call(root, child);
        children.forEach((child, index) => wrapper.insertChild!(index, child));
        setDirection.call(root, 'vertical');
        insertChild.call(root, 0, wrapper);
        wrapper.recomputeChildrenDimensions?.();
        root.recomputeChildrenDimensions?.();
        return true;
    } catch (error) {
        console.error('commons/workspace: could not normalize the root split direction', error);
        return false;
    }
}

/** Native 1.15 splits store percentage dimensions; sidedocks store pixel widths. */
export function readPaneSplit(item: WorkspaceParent): {
    direction: 'horizontal' | 'vertical';
    branches: Array<{ item: WorkspaceParent; weight: number }>;
} | null {
    try {
        const pane = item as WorkspaceParent & SizedPane;
        if (!pane.direction || !Array.isArray(pane.children)) return null;
        const direction = pane.direction;
        const children = pane.children.map(child => {
            const rect = child.containerEl?.getBoundingClientRect();
            const weight = direction === 'vertical' ? rect?.width : rect?.height;
            return { item: child as WorkspaceParent, weight: weight ?? 0 };
        });
        if (children.some(child => !Number.isFinite(child.weight) || child.weight <= 0)) return null;
        return { direction, branches: children };
    } catch (error) {
        console.error('commons/workspace: could not read pane dimensions', error);
        return null;
    }
}

export function restorePaneWeights(branches: WorkspaceLeaf[], weights: number[]): void {
    try {
        const ancestors = (leaf: WorkspaceLeaf): WorkspaceParent[] => {
            const result: WorkspaceParent[] = [];
            let item: WorkspaceParent | null = leaf.parent;
            while (item && !result.includes(item)) {
                result.push(item);
                item = item.parent;
            }
            return result;
        };
        const paths = branches.map(ancestors);
        const common = paths[0]?.find(item => paths.every(path => path.includes(item)));
        if (!common) throw new Error('Restored panes have no common split.');
        const pane = common as WorkspaceParent & SizedPane;
        const children = pane.children;
        if (!children || !pane.direction) throw new Error('Native split dimensions are unavailable.');
        const targets = paths.map(path => path[path.indexOf(common) - 1] as WorkspaceParent & SizedPane);
        if (new Set(targets).size !== targets.length || targets.some(target => !target || typeof target.setDimension !== 'function')) {
            throw new Error('Restored pane branches do not match the saved split.');
        }
        const sizes = children.map(child => {
            const rect = child.containerEl?.getBoundingClientRect();
            return (pane.direction === 'vertical' ? rect?.width : rect?.height) ?? 0;
        });
        const total = sizes.reduce((sum, size) => sum + size, 0);
        const selected = children.reduce((sum, child, index) => sum + (targets.includes(child as WorkspaceParent & SizedPane) ? sizes[index] : 0), 0);
        const sum = weights.reduce((a, b) => a + b, 0);
        // New split nodes can be unmeasured until the next frame. With no unrelated
        // siblings, percentages are still exact and do not need a DOM measurement.
        if (children.length !== targets.length && (!total || !selected)) throw new Error('Split geometry is not measurable yet.');
        const available = children.length === targets.length ? 100 : selected / total * 100;
        children.forEach((child, index) => {
            if (!targets.includes(child as WorkspaceParent & SizedPane)) {
                if (typeof child.setDimension !== 'function') throw new Error('Native pane sizing is unavailable.');
                child.setDimension(sizes[index] / total * 100);
            }
        });
        targets.forEach((target, index) => target.setDimension!(available * weights[index] / sum));
    } catch (error) {
        console.error('commons/workspace: could not restore pane dimensions', error);
        throw error;
    }
}

export function readSidebarWidth(app: App, side: 'left' | 'right'): number | null {
    try {
        const pane = (side === 'left' ? workspaceOf(app).leftSplit : workspaceOf(app).rightSplit) as SizedPane | undefined;
        return typeof pane?.size === 'number' && pane.size > 0 ? pane.size : null;
    } catch (error) {
        console.error('commons/workspace: could not read sidebar width', error);
        return null;
    }
}

export function restoreSidebarWidth(app: App, side: 'left' | 'right', width: number): void {
    try {
        const pane = (side === 'left' ? workspaceOf(app).leftSplit : workspaceOf(app).rightSplit) as SizedPane | undefined;
        if (typeof pane?.setSize !== 'function') throw new Error('Native sidebar sizing is unavailable.');
        pane.setSize(width);
    } catch (error) {
        console.error('commons/workspace: could not restore sidebar width', error);
        throw error;
    }
}

/** Native label for the first effective command shortcut; '' if unassigned or unavailable. */
export function getCommandHotkeyLabel(app: App, commandId: string): string {
    try {
        const manager = (app as App & {
            hotkeyManager?: { printHotkeyForCommand?: (id: string) => unknown };
        }).hotkeyManager;
        const label = manager?.printHotkeyForCommand?.(commandId);
        return typeof label === 'string' ? label : '';
    } catch {
        return '';
    }
}

/** Installed 1.14 follow-link uses checkCallback; unavailable shapes leave the native command untouched. */
export function interceptNativeFollowLink(
    app: App,
    offer: (checking: boolean, nativeAvailable: boolean | void) => boolean,
): (() => void) | null {
    try {
        const command = (app as App & { commands?: { commands?: Record<string, Command> } })
            .commands?.commands?.['editor:follow-link'];
        const original = command?.checkCallback;
        if (!command || typeof original !== 'function') return null;
        let active = true;
        const wrapped: NonNullable<Command['checkCallback']> = function (this: Command, checking) {
            if (active) {
                const available = original.call(this, true);
                if (offer(checking, available)) return true;
                if (checking) return available;
            }
            return original.call(this, checking);
        };
        command.checkCallback = wrapped;
        return () => {
            active = false;
            try {
                if (command.checkCallback === wrapped) command.checkCallback = original;
            } catch (error) {
                console.error('commons/links: could not restore native follow-link', error);
            }
        };
    } catch (error) {
        console.error('commons/links: could not intercept native follow-link', error);
        return null;
    }
}

// ---------------------------------------------------------------------------
// Leaf identity and state
// ---------------------------------------------------------------------------

/** Obsidian's stable per-leaf id, or '' when unavailable. */
export function getLeafId(leaf: WorkspaceLeaf): string {
    return leafOf(leaf)?.id ?? '';
}

/** True for leaves that have been detached (closed) but may still be referenced. */
export function isLeafDetached(leaf: WorkspaceLeaf | null | undefined): boolean {
    return !leaf || leafOf(leaf)?.detached === true;
}

/** The tab header element of a leaf (undocumented; may be missing). */
export function getTabHeaderEl(leaf: WorkspaceLeaf): HTMLElement | null {
    return leafOf(leaf)?.tabHeaderEl ?? null;
}

/** The App instance associated with a leaf, or undefined when missing. */
export function getAppForLeaf(leaf: unknown): App | undefined {
    try {
        return (leaf as { app?: App } | null | undefined)?.app ?? undefined;
    } catch {
        return undefined;
    }
}

/** The ordered children (tabs) of a tab group, or null when not exposed. */
export function getGroupChildren(group: WorkspaceParent | null | undefined): unknown[] | null {
    const children = (group as unknown as { children?: unknown } | null | undefined)?.children;
    return Array.isArray(children) ? children : null;
}

/** Awaits a deferred (not yet loaded) leaf, never throwing. */
export async function loadLeafIfDeferred(leaf: WorkspaceLeaf): Promise<void> {
    try {
        await leafOf(leaf)?.loadIfDeferred?.();
    } catch {
        // deferred loading is best-effort
    }
}

/**
 * The vault-relative path of the file shown in a leaf, including leaves whose
 * view has not loaded yet (deferred views keep the file only in view state).
 */
export function getLeafFileKey(leaf: WorkspaceLeaf): string | null {
    try {
        const file = (leaf.view as { file?: { path?: unknown } | null } | undefined)?.file;
        if (file && typeof file.path === 'string') return file.path;
        const state = leaf.getViewState().state;
        const stateFile = state?.['file'];
        if (typeof stateFile === 'string' && stateFile.length > 0) return stateFile;
    } catch {
        // fall through
    }
    return null;
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

/** The window the user is currently in (Obsidian's `activeWindow` global), or undefined outside Obsidian. */
export function getActiveWindow(): Window | undefined {
    return typeof activeWindow === 'undefined' ? undefined : activeWindow;
}
function liveWindow(win: Window | undefined | null): Window | undefined {
    return win && !win.closed ? win : undefined;
}

/**
 * Resolves the native window hosting a container (tab root, popout window,
 * sidedock) across Obsidian versions. Returns undefined when closed/unknown.
 */
export function getWindowForContainer(container: unknown): Window | undefined {
    try {
        const c = container as ContainerInternal | null | undefined;
        return liveWindow(
            c?.win ??
                c?.doc?.defaultView ??
                c?.containerEl?.win ??
                c?.containerEl?.ownerDocument?.defaultView,
        );
    } catch {
        return undefined;
    }
}

/**
 * Resolves the native window hosting a leaf: leaf -> container -> window, with
 * fallbacks through the leaf's own elements. Returns undefined for detached
 * leaves and for windows that are closed or closing.
 */
export function getWindowForLeaf(leaf: WorkspaceLeaf | null | undefined): Window | undefined {
    const l = leafOf(leaf);
    if (!l || l.detached) return undefined;
    try {
        return liveWindow(
            getWindowForContainer(l.getContainer?.()) ??
                l.containerEl?.win ??
                l.containerEl?.ownerDocument?.defaultView ??
                l.view?.containerEl?.win ??
                l.view?.containerEl?.ownerDocument?.defaultView,
        );
    } catch {
        return undefined;
    }
}

export function getWindowContainerEl(leaf: WorkspaceLeaf | null | undefined): HTMLElement | undefined {
    try {
        return (leafOf(leaf)?.getContainer?.()?.containerEl as HTMLElement | undefined) ?? undefined;
    } catch {
        return undefined;
    }
}

/**
 * The main Obsidian window. Resolution order: the workspace root's window, the
 * workspace element's window, then (last resort) the active window captured when
 * this script loaded in Obsidian's main context. Returns
 * undefined only outside a browser context. (The old next-tab-group helper
 * returned `{} as Window` here, which lied to callers.)
 */
export function getMainWindow(app: App): Window | undefined {
    try {
        const fromRoot = getWindowForContainer(workspaceOf(app).rootSplit);
        if (fromRoot) return fromRoot;
        const fromElement = liveWindow(workspaceOf(app).containerEl?.ownerDocument?.defaultView);
        if (fromElement) return fromElement;
    } catch {
        // fall through to the global
    }
    return liveWindow(scriptWindow);
}

/** True when a leaf lives in either sidebar, or the specified side. */
export function isSidebarLeaf(app: App, leaf: WorkspaceLeaf, side?: 'left' | 'right'): boolean {
    try {
        const root = leafOf(leaf)?.getRoot?.();
        if (root === undefined || root === null) return false;
        const ws = workspaceOf(app);
        if (side) return root === ws[side === 'left' ? 'leftSplit' : 'rightSplit'];
        return root === ws.leftSplit || root === ws.rightSplit;
    } catch {
        return false;
    }
}

/**
 * True when a leaf is in a collapsed left or right sidebar, so its view is not
 * on screen even though the leaf exists.
 */
export function isInCollapsedSidebar(app: App, leaf: WorkspaceLeaf): boolean {
    try {
        const root = leafOf(leaf)?.getRoot?.();
        if (root === undefined || root === null) return false;
        const ws = workspaceOf(app);
        if (root !== ws.leftSplit && root !== ws.rightSplit) return false;
        return (root as { collapsed?: unknown }).collapsed === true;
    } catch {
        return false;
    }
}

type SidedockInternal = { collapsed?: unknown; collapse?: () => void; expand?: () => void };

/**
 * Whether the left or right sidebar is collapsed; undefined when unknown
 * (for example on mobile, where sidebars are drawers).
 */
export function isSidebarCollapsed(app: App, side: 'left' | 'right'): boolean | undefined {
    try {
        const dock = workspaceOf(app)[side === 'left' ? 'leftSplit' : 'rightSplit'] as SidedockInternal | undefined;
        return typeof dock?.collapsed === 'boolean' ? dock.collapsed : undefined;
    } catch {
        return undefined;
    }
}

/** Collapse or expand the left or right sidebar. Returns false when that is not possible. */
export function setSidebarCollapsed(app: App, side: 'left' | 'right', collapsed: boolean): boolean {
    try {
        const dock = workspaceOf(app)[side === 'left' ? 'leftSplit' : 'rightSplit'] as SidedockInternal | undefined;
        const action = collapsed ? dock?.collapse : dock?.expand;
        if (typeof action !== 'function') return false;
        action.call(dock);
        return true;
    } catch {
        return false;
    }
}

/** True when a leaf is in the main window's editor area (not a popout, not a sidebar). */
export function isMainLeaf(app: App, leaf: WorkspaceLeaf | null): boolean {
    if (isLeafDetached(leaf) || !leaf) return false;
    try {
        const l = leafOf(leaf);
        const root = l?.getRoot?.();
        if (root && root === workspaceOf(app).rootSplit) return true;
        if (l?.getContainer?.()?.winType === 'root') return true;
    } catch {
        // fall through to the window comparison
    }
    const win = getWindowForLeaf(leaf);
    const main = getMainWindow(app);
    return !!win && !!main && win === main;
}

/** True when the leaf is still attached: not detached, in a live window, and listed by its parent. */
export function isLeafAttached(leaf: WorkspaceLeaf | null | undefined): boolean {
    if (isLeafDetached(leaf) || !leaf || !leaf.parent) return false;
    const win = getWindowForLeaf(leaf);
    if (!win) return false;
    const children = getGroupChildren(leaf.parent);
    return !(children && !children.includes(leaf));
}

/** Containers of every popout window, as reported by Obsidian (undocumented structure). */
export function getPopoutContainers(app: App): Array<{ window: Window | undefined; close: () => void }> {
    try {
        const children = workspaceOf(app).floatingSplit?.children ?? [];
        return children.map((child) => ({
            window: getWindowForContainer(child) ?? getWindowForContainer(child.getContainer?.()),
            close: () => child.close?.(),
        }));
    } catch {
        return [];
    }
}

/** True when a window currently shows a modal (Settings, a plugin dialog, ...). */
export function windowHasOpenModal(win: Window): boolean {
    try {
        return !!win.document?.body?.querySelector('.modal-container');
    } catch {
        return false;
    }
}

/** Screen rectangle of a tab group's container element, or null when unknown/hidden. */
export function getGroupRect(
    group: WorkspaceParent | null | undefined,
): { x: number; y: number; w: number; h: number } | null {
    try {
        const el = (group as unknown as { containerEl?: HTMLElement } | null | undefined)?.containerEl;
        if (el && typeof el.getBoundingClientRect === 'function') {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
            }
        }
    } catch {
        // fall through
    }
    return null;
}

/**
 * Property widgets the user has assigned in Obsidian (Settings > Properties),
 * keyed by lower-case property name. Empty when the manager is unavailable.
 */
export function getDeclaredPropertyWidgets(app: App): Record<string, string> {
    const result: Record<string, string> = {};
    try {
        const manager = (
            app as unknown as {
                metadataTypeManager?: { getAllProperties?: () => Record<string, { widget?: unknown }> | undefined };
            }
        ).metadataTypeManager;
        const all = manager?.getAllProperties?.();
        for (const [name, info] of Object.entries(all ?? {})) {
            if (typeof info?.widget === 'string') result[name.toLowerCase()] = info.widget;
        }
    } catch {
        // fall back to inference from values
    }
    return result;
}

/**
 * Assigns a property type in the vault's property settings (what Obsidian's
 * "Property type" menu does). Returns false when the manager is unavailable
 * or refuses; callers treat that as "left to automatic detection".
 */
export function setDeclaredPropertyWidget(app: App, name: string, widget: string): boolean {
    try {
        const manager = (
            app as unknown as {
                metadataTypeManager?: { setType?: (name: string, widget: string) => unknown };
            }
        ).metadataTypeManager;
        if (typeof manager?.setType !== 'function') return false;
        manager.setType(name, widget);
        return true;
    } catch {
        return false;
    }
}

/** Return a loaded community plugin instance by manifest id, or undefined when missing/inaccessible. */
export function getCommunityPlugin(app: App, id: string): unknown {
    try {
        const plugins = (
            app as unknown as {
                plugins?: { getPlugin?: (id: string) => unknown; plugins?: Record<string, unknown> };
            }
        ).plugins;
        return plugins?.getPlugin?.(id) ?? plugins?.plugins?.[id] ?? undefined;
    } catch {
        return undefined;
    }
}

export interface FileExplorerPluginInternal {
    instance?: {
        revealInFolder?: (file: unknown) => void | Promise<void>;
    };
}

/** Access Obsidian's internal core file-explorer plugin, or undefined when missing/inaccessible. */
export function getFileExplorerPlugin(app: App): FileExplorerPluginInternal | undefined {
    try {
        const internal = (
            app as unknown as {
                internalPlugins?: { getPluginById?: (id: string) => FileExplorerPluginInternal | null };
            }
        ).internalPlugins;
        return internal?.getPluginById?.('file-explorer') ?? undefined;
    } catch {
        return undefined;
    }
}

// ---------------------------------------------------------------------------
// Hotkey manager (undocumented; verified against installed Obsidian 1.14)
// ---------------------------------------------------------------------------

export interface InternalHotkeyManager {
    baked?: boolean;
    bakedHotkeys: unknown[];
    bakedIds: string[];
    bake: (this: InternalHotkeyManager) => void;
}

/**
 * Access Obsidian's internal hotkey manager, or null when the installed shape
 * is not recognised. `bakedIds`/`bakedHotkeys` are parallel arrays describing
 * the currently baked command bindings; `modifiers` inside a hotkey may be an
 * array of strings (`['Mod', 'Shift']`) or a comma-separated string depending
 * on the Obsidian version, so callers must normalize before comparing.
 */
export function getInternalHotkeyManager(app: App): InternalHotkeyManager | null {
    try {
        const manager = (app as App & { hotkeyManager?: unknown }).hotkeyManager;
        if (typeof manager !== 'object' || manager === null) return null;
        const candidate = manager as Partial<InternalHotkeyManager> & object;
        if (!Array.isArray(candidate.bakedHotkeys)) return null;
        if (!Array.isArray(candidate.bakedIds)) return null;
        if (typeof candidate.bake !== 'function') return null;
        if (candidate.baked !== undefined && typeof candidate.baked !== 'boolean') return null;
        return candidate as InternalHotkeyManager;
    } catch {
        return null;
    }
}

/** Read the current baked (command id, hotkey) pairs. Throws only on unexpected internal failure. */
export function readBakedBindings(manager: InternalHotkeyManager): Array<{ id: string; hotkey: unknown }> {
    const bindings: Array<{ id: string; hotkey: unknown }> = [];
    const count = Math.min(manager.bakedIds.length, manager.bakedHotkeys.length);
    for (let index = 0; index < count; index++) {
        const id = manager.bakedIds[index];
        if (typeof id !== 'string') continue;
        bindings.push({ id, hotkey: manager.bakedHotkeys[index] });
    }
    return bindings;
}

/** Overwrite the baked arrays. Callers must pass pairs in one consistent order. */
export function writeBakedBindings(manager: InternalHotkeyManager, bindings: Array<{ id: string; hotkey: unknown }>): void {
    manager.bakedIds = bindings.map((binding) => binding.id);
    manager.bakedHotkeys = bindings.map((binding) => binding.hotkey);
}

/** Run `bake` and report whether it rebuilt the baked arrays from the user's settings. */
export function bakeAndDetectRebuild(manager: InternalHotkeyManager, bake: InternalHotkeyManager['bake']): boolean {
    const dirty = manager.baked === false;
    const before = manager.bakedIds;
    bake.call(manager);
    return dirty || manager.bakedIds !== before;
}

/** Force Obsidian to rebuild the baked arrays from the user's settings, then run the (possibly wrapped) bake. */
export function rebakeHotkeys(manager: InternalHotkeyManager): void {
    try {
        if ('baked' in manager) manager.baked = false;
    } catch (error) {
        console.error('commons/keyboard: could not reset the baked flag', error);
    }
    try {
        manager.bake();
    } catch (error) {
        console.error('commons/keyboard: could not rebake hotkeys', error);
    }
}

/** Current bake implementation on the manager. */
export function getHotkeyBake(manager: InternalHotkeyManager): InternalHotkeyManager['bake'] {
    return manager.bake;
}

/** Replace the bake implementation (used to install and restore the commons wrapper). */
export function setHotkeyBake(manager: InternalHotkeyManager, bake: InternalHotkeyManager['bake']): void {
    manager.bake = bake;
}

// ---------------------------------------------------------------------------
// Leaf ephemeral state hook
// ---------------------------------------------------------------------------

interface EphemeralStateLeaf {
    setEphemeralState?: (state: unknown) => unknown;
}

/**
 * Wrap WorkspaceLeaf.prototype.setEphemeralState so a caller can observe the
 * `{ subpath }` state Obsidian hands to a freshly opened view. Obsidian applies
 * and clears the ephemeral state synchronously, so reading it later (e.g. from
 * `file-open`) is always too late. The wrapper restores the original method on
 * cleanup and tolerates its absence (returns null). Returns null when no leaf
 * instance is available to learn the prototype from; callers should retry on
 * the next layout change.
 */
export function patchLeafSetEphemeralState(
    app: App,
    handler: (leaf: WorkspaceLeaf, subpath: string) => void,
): (() => void) | null {
    try {
        const workspace = (app as App & { workspace?: { activeLeaf?: WorkspaceLeaf | null; iterateAllLeaves?: (cb: (leaf: WorkspaceLeaf) => void) => void; getLeavesOfType?: (type: string) => WorkspaceLeaf[] } }).workspace;
        if (!workspace) return null;
        let sample: WorkspaceLeaf | null = Reflect.get(workspace, 'activeLeaf') ?? null;
        if (!sample && typeof workspace.iterateAllLeaves === 'function') {
            workspace.iterateAllLeaves((leaf) => { if (!sample) sample = leaf; });
        }
        if (!sample && typeof workspace.getLeavesOfType === 'function') {
            sample = workspace.getLeavesOfType('pdf')?.[0] ?? workspace.getLeavesOfType('markdown')?.[0] ?? null;
        }
        if (!sample) return null;
        const proto = Object.getPrototypeOf(sample) as (WorkspaceLeaf & { setEphemeralState?: (state: unknown) => unknown }) | null;
        if (!proto) return null;
        const original = Reflect.get(proto, 'setEphemeralState') as ((this: EphemeralStateLeaf, state: unknown) => unknown) | undefined;
        if (typeof original !== 'function') return null;
        let active = true;
        const patched = function patchedSetEphemeralState(this: EphemeralStateLeaf, state: unknown): unknown {
            try {
                const subpath = (state as { subpath?: unknown } | null | undefined)?.subpath;
                if (active && typeof subpath === 'string' && subpath.length > 1) {
                    handler(this as unknown as WorkspaceLeaf, subpath);
                }
            } catch (error) {
                console.error('commons/pdf: subpath handler failed', error);
            }
            return original.call(this, state);
        };
        proto.setEphemeralState = patched;
        return () => {
            active = false;
            try {
                if (proto.setEphemeralState === patched) {
                    proto.setEphemeralState = original;
                }
            } catch {
                // Best effort; the prototype may be frozen by the host.
            }
        };
    } catch {
        return null;
    }
}

interface EmbedRegistryInternal {
    embedByExtension?: Record<string, unknown>;
}

/**
 * Wrap Obsidian's embed factory for PDFs so each new PDF embed component is
 * handed to `onEmbed` (undocumented: `app.embedRegistry.embedByExtension.pdf`).
 * The component exposes `subpath`, `containerEl` and `viewer`. Returns a
 * restore function, or null when the factory is unavailable.
 */
export interface PdfEmbedRequest {
    containerEl: HTMLElement;
    file: TFile;
    subpath: string;
}

export interface PdfEmbedReplacement extends Component {
    loadFile(): void | Promise<void>;
}

export function patchPdfEmbedFactory(
    app: App,
    onEmbed: (component: unknown) => void,
    replace?: (request: PdfEmbedRequest) => PdfEmbedReplacement | undefined,
): (() => void) | null {
    try {
        const registry = (app as App & { embedRegistry?: EmbedRegistryInternal }).embedRegistry;
        const table = registry?.embedByExtension;
        const original = table?.pdf;
        if (!table || typeof original !== 'function') return null;
        let active = true;
        const wrapped = function patchedPdfEmbed(this: unknown, ...args: unknown[]): unknown {
            if (active && replace) {
                try {
                    const context = args[0] as { containerEl?: HTMLElement } | undefined;
                    const file = args[1];
                    const subpath = args[2];
                    if (context?.containerEl?.ownerDocument && file instanceof TFile && typeof subpath === 'string') {
                        const replacement = replace({ containerEl: context.containerEl, file, subpath });
                        if (replacement) return replacement;
                    }
                } catch (error) {
                    console.error('commons/pdf: could not replace PDF embed', error);
                }
            }
            const component = (original as (...a: unknown[]) => unknown).apply(this, args);
            try {
                if (active) {
                    rememberPdfEmbedComponent(component);
                    onEmbed(component);
                }
            } catch (error) {
                console.error('commons/pdf: embed hook failed', error);
            }
            return component;
        };
        table.pdf = wrapped;
        return () => {
            active = false;
            try {
                if (table.pdf === wrapped) table.pdf = original;
            } catch {
                // Best effort; the registry may be replaced by the host.
            }
        };
    } catch {
        return null;
    }
}

function pdfField(value: unknown, key: string): unknown {
    try {
        return value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
    } catch {
        return undefined;
    }
}

export function hasNativePdfViewer(view: unknown): boolean {
    return Boolean(pdfField(view, 'viewer') || pdfField(view, 'pdfViewer') || pdfField(view, 'child'));
}

export function getPdfViewContainer(view: unknown): HTMLElement | null {
    const viewer = pdfField(view, 'viewer');
    const child = pdfField(viewer, 'child') ?? pdfField(view, 'child');
    const container = pdfField(view, 'contentEl') ?? pdfField(view, 'containerEl') ??
        pdfField(child, 'containerEl') ?? pdfField(viewer, 'containerEl');
    return container && typeof container === 'object' && pdfField(container, 'ownerDocument') ? container as HTMLElement : null;
}

export function getNativePdfView(view: unknown): {
    pdfViewer: Record<string, unknown>;
    pdfDocument: Record<string, unknown>;
    eventBus?: unknown;
    containerEl: HTMLElement;
} | null {
    const containerEl = getPdfViewContainer(view);
    if (!containerEl) return null;
    const viewer = pdfField(view, 'viewer');
    const child = pdfField(viewer, 'child') ?? pdfField(view, 'child');
    const childViewer = pdfField(child, 'pdfViewer');
    const directViewer = pdfField(view, 'pdfViewer');
    const candidates = [pdfField(childViewer, 'pdfViewer'), childViewer, pdfField(viewer, 'pdfViewer'),
        pdfField(directViewer, 'pdfViewer'), directViewer, viewer];
    for (const candidate of candidates) {
        if (!candidate || typeof candidate !== 'object') continue;
        const ownDocument = pdfField(candidate, 'pdfDocument');
        const usable = typeof pdfField(candidate, 'getPageView') === 'function' || typeof pdfField(candidate, 'currentScale') === 'number' || (ownDocument && typeof ownDocument === 'object' && typeof pdfField(ownDocument, 'numPages') === 'number');
        if (!usable) continue;
        const pdfDocument = ownDocument ?? pdfField(child, 'pdfDocument') ?? pdfField(viewer, 'pdfDocument');
        if (pdfDocument && typeof pdfDocument === 'object' && typeof pdfField(pdfDocument, 'numPages') === 'number') {
            return {
                pdfViewer: candidate as Record<string, unknown>,
                pdfDocument: pdfDocument as Record<string, unknown>,
                eventBus: pdfField(candidate, 'eventBus') ?? pdfField(child, 'eventBus'),
                containerEl,
            };
        }
    }
    if (child && typeof child === 'object' && typeof pdfField(child, 'getPage') === 'function') {
        const pdfDocument = pdfField(child, 'pdfDocument');
        return {
            pdfViewer: child as Record<string, unknown>,
            pdfDocument: pdfDocument && typeof pdfDocument === 'object' ? pdfDocument as Record<string, unknown> : child as Record<string, unknown>,
            eventBus: pdfField(child, 'eventBus'),
            containerEl,
        };
    }
    return null;
}

export function getPdfEmbedDocument(component: unknown): unknown {
    const viewer = pdfField(component, 'viewer');
    const child = pdfField(viewer, 'child');
    return pdfField(pdfField(child, 'pdfViewer'), 'pdfDocument');
}

/** Enhanced previews own both highlighting and centering, including during native layer replacement. */
export function suppressPdfAnnotationHighlight(component: unknown): (() => void) | null {
    try {
        const child = pdfField(pdfField(component, 'viewer'), 'child') ?? pdfField(component, 'child');
        const original = pdfField(child, 'highlightAnnotation');
        if (!child || typeof child !== 'object' || typeof original !== 'function') return null;
        const suppressed = (): void => {};
        const clear = pdfField(child, 'clearAnnotationHighlight');
        if (typeof clear === 'function') Reflect.apply(clear, child, []);
        if (!Reflect.set(child, 'highlightAnnotation', suppressed)) throw new Error('The native PDF annotation highlighter is not writable');
        return () => {
            if (pdfField(child, 'highlightAnnotation') === suppressed) Reflect.set(child, 'highlightAnnotation', original);
        };
    } catch (error) {
        console.error('commons/pdf: taking ownership of preview annotation highlighting failed', error);
        return null;
    }
}

export async function getPdfAnnotationText(view: unknown, page: number, id: string): Promise<string | null> {
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const getPage = pdfField(child, 'getPage');
        const getText = pdfField(child, 'getAnnotatedText');
        if (typeof getPage !== 'function' || typeof getText !== 'function') return null;
        const source: unknown = Reflect.apply(getPage, child, [page]);
        if (!source) return null;
        const text: unknown = await Reflect.apply(getText, child, [source, id]);
        return typeof text === 'string' ? text.trim() : null;
    } catch (error) {
        console.error('commons/pdf: reading annotated text failed', error);
        return null;
    }
}

export function setPdfSidebarView(view: unknown, mode: 0 | 1 | 2): boolean {
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const sidebar = pdfField(pdfField(child, 'pdfViewer'), 'pdfSidebar');
        const switchView = pdfField(sidebar, 'switchView');
        if (typeof switchView !== 'function') return false;
        Reflect.apply(switchView, sidebar, [mode, true]);
        return true;
    } catch (error) {
        console.error('commons/pdf: changing the native sidebar failed', error);
        return false;
    }
}

export async function getPdfOutlineDestination(view: unknown, element: HTMLElement): Promise<{
    title: string; destination: unknown; pdfDocument: unknown;
} | null> {
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const wrapper = pdfField(child, 'pdfViewer');
        const items = pdfField(pdfField(wrapper, 'pdfOutlineViewer'), 'allItems');
        if (!Array.isArray(items)) return null;
        const row = element.closest('.tree-item-self');
        const item: unknown = items.find((item: unknown) => pdfField(item, 'selfEl') === row);
        const getDestination = pdfField(item, 'getExplicitDestination');
        const title = pdfField(pdfField(item, 'item'), 'title');
        const pdfDocument = pdfField(wrapper, 'pdfDocument');
        if (typeof getDestination !== 'function' || typeof title !== 'string') return null;
        const destination: unknown = await Reflect.apply(getDestination, item, []);
        return pdfField(wrapper, 'pdfDocument') === pdfDocument ? { title, destination, pdfDocument } : null;
    } catch (error) {
        console.error('commons/pdf: reading the native outline destination failed', error);
        return null;
    }
}

/**
 * Mark one entry of the native PDF outline as current, without switching or rebuilding the sidebar.
 * `occurrence` picks among entries that share a title, in document order.
 */
export function setPdfOutlineCurrent(view: unknown, title: string, occurrence: number): boolean {
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const outline = pdfField(pdfField(child, 'pdfViewer'), 'pdfOutlineViewer');
        const items = pdfField(outline, 'allItems');
        if (!outline || typeof outline !== 'object' || !Array.isArray(items)) return false;
        const label = (value: unknown): string => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
        const matches = items.filter((item: unknown) => label(pdfField(pdfField(item, 'item'), 'title')) === label(title));
        const selected: unknown = matches[occurrence] ?? matches[0];
        const activate = pdfField(selected, 'setActive');
        if (typeof activate !== 'function') return false;
        const old = pdfField(outline, 'highlighted');
        const clear = pdfField(old, 'setActive');
        if (old !== selected && typeof clear === 'function') Reflect.apply(clear, old, [false]);
        Reflect.apply(activate, selected, [true]);
        const reveal = pdfField(selected, 'reveal');
        // Revealing scrolls the sidebar, so only do it when the current entry changes.
        if (old !== selected && typeof reveal === 'function') Reflect.apply(reveal, selected, []);
        Reflect.set(outline, 'highlighted', selected);
        return true;
    } catch (error) {
        console.error('commons/pdf: marking the current outline entry failed', error);
        return false;
    }
}

export async function revealPdfOutlinePage(view: unknown): Promise<{ page: number; title: string } | null> {
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const wrapper = pdfField(child, 'pdfViewer');
        const outline = pdfField(wrapper, 'pdfOutlineViewer');
        const pdfDocument = pdfField(wrapper, 'pdfDocument');
        const items = pdfField(outline, 'allItems');
        const current = Number(pdfField(pdfField(wrapper, 'pdfViewer'), 'currentPageNumber'));
        if (!outline || typeof outline !== 'object' || !Array.isArray(items) || !Number.isInteger(current)) return null;
        const entries = await Promise.all(items.map(async (item: unknown) => {
            const getPage = pdfField(item, 'getPageNumber');
            const page: unknown = typeof getPage === 'function' ? await Reflect.apply(getPage, item, []) : pdfField(item, 'pageNumber');
            return { item, page };
        }));
        const valid = entries.filter((entry): entry is { item: unknown; page: number } =>
            typeof entry.page === 'number' && Number.isInteger(entry.page) && entry.page > 0);
        const depth = (item: unknown): number => {
            let count = 0;
            let parent = pdfField(item, 'parent');
            while (parent && count < items.length) {
                count++;
                parent = pdfField(parent, 'parent');
            }
            return count;
        };
        const previous = valid.filter((entry) => entry.page <= current).sort((a, b) => b.page - a.page || depth(a.item) - depth(b.item));
        const selected = previous[0] ?? valid.sort((a, b) => a.page - b.page || depth(a.item) - depth(b.item))[0];
        if (!selected || pdfField(wrapper, 'pdfDocument') !== pdfDocument || !setPdfSidebarView(view, 2)) return null;
        const old = pdfField(outline, 'highlighted');
        const clear = pdfField(old, 'setActive');
        if (typeof clear === 'function') Reflect.apply(clear, old, [false]);
        const activate = pdfField(selected.item, 'setActive');
        const reveal = pdfField(selected.item, 'reveal');
        if (typeof activate !== 'function' || typeof reveal !== 'function') return null;
        Reflect.apply(activate, selected.item, [true]);
        Reflect.apply(reveal, selected.item, []);
        Reflect.set(outline, 'highlighted', selected.item);
        const title = pdfField(pdfField(selected.item, 'item'), 'title');
        return { page: selected.page, title: typeof title === 'string' ? title : `Page ${selected.page}` };
    } catch (error) {
        console.error('commons/pdf: revealing the current outline entry failed', error);
        return null;
    }
}

/** Render a destination page without changing the visible page or scroll position. */
export function preparePdfNavigationPage(view: unknown, page: number): Promise<void> | null {
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const wrapper = pdfField(child, 'pdfViewer');
        const viewer = pdfField(wrapper, 'pdfViewer');
        const pdfDocument = pdfField(wrapper, 'pdfDocument');
        const getPageView = pdfField(viewer, 'getPageView');
        if (typeof getPageView !== 'function') return null;
        const pageView: unknown = Reflect.apply(getPageView, viewer, [page - 1]);
        const firstPage = pdfField(viewer, 'firstPagePromise');
        if (!pageView && typeof pdfField(firstPage, 'then') === 'function') {
            return Promise.resolve(firstPage).then(async () => {
                if (pdfField(wrapper, 'pdfDocument') !== pdfDocument) return;
                if (!Reflect.apply(getPageView, viewer, [page - 1])) throw new Error('The linked PDF page does not exist');
                const preparation = preparePdfNavigationPage(view, page);
                if (!preparation) throw new Error('The linked PDF page cannot be rendered');
                await preparation;
            });
        }
        const draw = pdfField(pageView, 'draw');
        const getPage = pdfField(pdfDocument, 'getPage');
        const setPage = pdfField(pageView, 'setPdfPage');
        if (typeof draw !== 'function' || typeof getPage !== 'function' || typeof setPage !== 'function') return null;
        return (async () => {
            const owner = pdfField(pdfField(pdfField(view, 'containerEl'), 'ownerDocument'), 'defaultView');
            const wait = (): Promise<void> => new Promise((resolve) => {
                const setTimer = pdfField(owner, 'setTimeout');
                if (typeof setTimer !== 'function') throw new Error('The destination PDF has no owner-window timer');
                Reflect.apply(setTimer, owner, [resolve, 50]);
            });
            const container = pdfField(viewer, 'container');
            for (let attempts = 0; container; attempts++) {
                if (pdfField(wrapper, 'pdfDocument') !== pdfDocument) return;
                if (Number(pdfField(container, 'clientWidth')) > 0 && Number(pdfField(container, 'clientHeight')) > 0) break;
                if (attempts >= 120) throw new Error('The destination PDF did not acquire a visible container');
                await wait();
            }
            if (!pdfField(pageView, 'pdfPage')) {
                const pdfPage: unknown = await Reflect.apply(getPage, pdfDocument, [page]);
                if (pdfField(wrapper, 'pdfDocument') !== pdfDocument) return;
                Reflect.apply(setPage, pageView, [pdfPage]);
            }
            for (let attempts = 0; ; attempts++) {
                if (pdfField(wrapper, 'pdfDocument') !== pdfDocument) return;
                const viewport = pdfField(pageView, 'viewport');
                if (Number(pdfField(viewport, 'width')) > 0 && Number(pdfField(viewport, 'height')) > 0) break;
                if (attempts >= 120) throw new Error('The destination PDF did not acquire a visible viewport');
                await wait();
            }
            // Presets depend on the target page's dimensions, not the previously visible page.
            const scaleValue = pdfField(viewer, 'currentScaleValue');
            if (viewer && typeof viewer === 'object' && typeof scaleValue === 'string' &&
                ['auto', 'page-actual', 'page-width', 'page-height', 'page-fit'].includes(scaleValue)) {
                const selectPage = pdfField(viewer, '_setCurrentPageNumber');
                if (typeof selectPage === 'function') Reflect.apply(selectPage, viewer, [page, false]);
                Reflect.set(viewer, 'currentScaleValue', scaleValue);
            }
            const render = Promise.resolve(pdfField(pageView, 'renderingState') === 0
                ? Reflect.apply(draw, pageView, [])
                : pdfField(pdfField(pageView, 'renderTask'), 'promise'));
            let settled = false;
            void render.then(() => { settled = true; }, () => { settled = true; });
            await Promise.resolve();
            for (let attempts = 0; !settled; attempts++) {
                if (pdfField(wrapper, 'pdfDocument') !== pdfDocument) return;
                const resume = pdfField(pageView, 'resume');
                if (pdfField(pageView, 'renderingState') === 2 && typeof resume === 'function') Reflect.apply(resume, pageView, []);
                if (attempts >= 120) throw new Error('The destination PDF did not finish rendering');
                await wait();
            }
            await render;
        })();
    } catch (error) {
        console.error('commons/pdf: preparing the destination page failed', error);
        return null;
    }
}

/**
 * Run native navigation for a selection that is already on screen: Obsidian keeps its persistent
 * highlight, but neither its page jump nor its own highlight scroll may move the view.
 */
export function selectPdfTextInPlace(view: unknown, native: () => unknown): void {
    let restore: (() => void) | null = null;
    let ran = false;
    try {
        const child = pdfField(pdfField(view, 'viewer'), 'child') ?? pdfField(view, 'child');
        const wrapper = pdfField(child, 'pdfViewer');
        const loaded = pdfField(pdfField(wrapper, 'pdfLoadingTask'), 'promise');
        if (wrapper && typeof wrapper === 'object' && loaded && typeof pdfField(loaded, 'then') === 'function') {
            const own = Object.getOwnPropertyDescriptor(wrapper, 'applySubpath');
            if (Reflect.set(wrapper, 'applySubpath', () => undefined)) {
                restore = () => {
                    if (own) Object.defineProperty(wrapper, 'applySubpath', own);
                    else Reflect.deleteProperty(wrapper, 'applySubpath');
                };
            }
        }
        ran = true;
        native();
        // Native navigation queued its page jump on this promise first, so restoring here comes after it.
        if (restore) void (loaded as PromiseLike<unknown>).then(restore, restore);

        const highlight = pdfField(child, 'subpathHighlight');
        const draw = pdfField(child, 'highlightText');
        if (pdfField(highlight, 'type') !== 'text' || typeof draw !== 'function') return;
        const scroller = (pdfField(child, 'containerEl') as HTMLElement | undefined)?.querySelector<HTMLElement>('.pdf-viewer-container');
        const top = scroller?.scrollTop ?? 0;
        const left = scroller?.scrollLeft ?? 0;
        try {
            Reflect.apply(draw, child, [pdfField(highlight, 'page'), pdfField(highlight, 'range')]);
        } finally {
            if (scroller) {
                scroller.scrollTop = top;
                scroller.scrollLeft = left;
            }
        }
    } catch (error) {
        restore?.();
        console.error('commons/pdf: selecting the linked text failed', error);
        if (!ran) native();
    }
}

/** Install navigation before a new PDF view receives its initial subpath. */
export function patchPdfViewFactory(app: App, onCreate: (leaf: WorkspaceLeaf, view: unknown) => void): (() => void) | null {
    try {
        const table = pdfField(pdfField(app, 'viewRegistry'), 'viewByType');
        const original = pdfField(table, 'pdf');
        if (!table || typeof table !== 'object' || typeof original !== 'function') return null;
        const descriptor = Object.getOwnPropertyDescriptor(table, 'pdf');
        let active = true;
        const patched = function (this: unknown, ...args: unknown[]): unknown {
            const view: unknown = Reflect.apply(original, this, args);
            if (active && typeof pdfField(args[0], 'setEphemeralState') === 'function') {
                try {
                    onCreate(args[0] as WorkspaceLeaf, view);
                } catch (error) {
                    console.error('commons/pdf: initializing destination navigation failed', error);
                }
            }
            return view;
        };
        if (!Reflect.set(table, 'pdf', patched)) return null;
        return () => {
            active = false;
            try {
                if (Reflect.get(table, 'pdf') !== patched) return;
                if (descriptor) Object.defineProperty(table, 'pdf', descriptor);
                else Reflect.deleteProperty(table, 'pdf');
            } catch (error) {
                console.error('commons/pdf: restoring the PDF view factory failed', error);
            }
        };
    } catch (error) {
        console.error('commons/pdf: observing PDF view construction failed', error);
        return null;
    }
}

/** Observe direct navigation; return true only when replacing or deferring (via `native`) native navigation. */
export function patchPdfViewApplySubpath(view: unknown, handler: (subpath: string, native: () => unknown) => boolean | void): (() => void) | null {
    try {
        const viewer = pdfField(view, 'viewer');
        const child = pdfField(viewer, 'child') ?? pdfField(view, 'child');
        const then = pdfField(viewer, 'then');
        if (!child && typeof then === 'function') {
            let active = true;
            let release: (() => void) | null = null;
            const pending: unknown = Reflect.apply(then, viewer, [(loaded: unknown) => {
                if (active) release = patchPdfViewApplySubpath({ child: loaded }, handler);
            }]);
            void Promise.resolve(pending).catch((error: unknown) => {
                if (active) console.error('commons/pdf: waiting for the destination viewer failed', error);
            });
            return () => {
                active = false;
                release?.();
            };
        }
        if (!child || typeof child !== 'object') return null;
        const original = pdfField(child, 'applySubpath');
        if (typeof original !== 'function') return null;
        const own = Object.getOwnPropertyDescriptor(child, 'applySubpath');
        let active = true;
        // A reload of the open file (PDF++ keeps the link across one) is not a new navigation.
        let reloaded: string | null = null;
        const load = pdfField(child, 'loadFile');
        const ownLoad = Object.getOwnPropertyDescriptor(child, 'loadFile');
        const loadPatched = function (this: unknown, ...args: unknown[]): unknown {
            reloaded = active && args[0] && pdfField(child, 'file') === args[0] && typeof args[1] === 'string' ? args[1] : null;
            return Reflect.apply(load as (...values: unknown[]) => unknown, this, args);
        };
        const patched = function (this: unknown, ...args: unknown[]): unknown {
            const reload = args[0] === reloaded;
            reloaded = null;
            if (active && !reload && typeof args[0] === 'string') {
                try {
                    if (handler(args[0], () => Reflect.apply(original, this, args) as unknown) === true) return;
                } catch (error) {
                    console.error('commons/pdf: direct subpath handler failed', error);
                }
            }
            return Reflect.apply(original, this, args);
        };
        if (!Reflect.set(child, 'applySubpath', patched)) return null;
        const patchedLoad = typeof load === 'function' && Reflect.set(child, 'loadFile', loadPatched);
        return () => {
            active = false;
            try {
                if (patchedLoad && Reflect.get(child, 'loadFile') === loadPatched) {
                    if (ownLoad) Object.defineProperty(child, 'loadFile', ownLoad);
                    else Reflect.deleteProperty(child, 'loadFile');
                }
                if (Reflect.get(child, 'applySubpath') !== patched) return;
                if (own) Object.defineProperty(child, 'applySubpath', own);
                else Reflect.deleteProperty(child, 'applySubpath');
            } catch (error) {
                console.error('commons/pdf: restoring direct subpath handler failed', error);
            }
        };
    } catch (error) {
        console.error('commons/pdf: installing direct subpath handler failed', error);
        return null;
    }
}

// Stored on the element itself: Obsidian creates embeds detached in the main window and may move them into a
// pop-out, so a per-document index (or an instanceof check against one window) would lose them.
const PDF_EMBED_COMPONENT_KEY = Symbol.for('notuntoward.commons.pdfEmbedComponent.v2');

/** Remember a PDF embed component created by Obsidian's embed factory. */
export function rememberPdfEmbedComponent(component: unknown): void {
    try {
        const containerEl = (component as { containerEl?: HTMLElement } | null | undefined)?.containerEl;
        if (containerEl?.nodeType === 1 && !Reflect.set(containerEl, PDF_EMBED_COMPONENT_KEY, component)) {
            throw new Error('Cannot index PDF embeds');
        }
    } catch {
        // Best effort; a component without a container is simply not indexed.
    }
}

/**
 * The PDF embed component (Obsidian's PDFViewerChild wrapper) that owns the
 * PDF inside `root`, including hover-popover embeds, or undefined.
 */
export function getPdfEmbedComponentFor(root: HTMLElement): unknown {
    try {
        const own = root.matches('.pdf-embed, .internal-embed.pdf-embed') ? root : null;
        const el = own ?? root.querySelector<HTMLElement>('.pdf-embed, .internal-embed.pdf-embed');
        return el ? Reflect.get(el, PDF_EMBED_COMPONENT_KEY) : undefined;
    } catch {
        return undefined;
    }
}
