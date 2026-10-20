import {
    MockApp,
    MockContainerEl,
    MockWorkspaceContainer,
    MockWorkspaceLeaf,
    MockWorkspaceParent,
    MockWorkspaceWindow,
} from './obsidian-mock';

/** A native window in a fake workspace: the main window or a pop-out. */
export interface FakeWindow {
    win: Window;
    isMain: boolean;
    container: MockWorkspaceContainer;
    /** Present for pop-outs: Obsidian's floating-window container. */
    popout?: MockWorkspaceWindow;
}

export interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}

/**
 * Builds a fake Obsidian workspace for tests: a main window, any number of
 * pop-outs, tab groups, tabs, and sidebar leaves, wired the way the real
 * structure is (leaf -> container -> window; sidebar root = leftSplit/rightSplit).
 *
 * Real Obsidian is not available in unit tests, so this encodes our current
 * understanding of the structure. When Obsidian changes, update it here, once,
 * and the real-Obsidian smoke test (docs/PLAN.md) catches mismatches.
 */
export class FakeWorkspace {
    readonly app = new MockApp();
    readonly main: FakeWindow;
    private leafCounter = 0;

    constructor() {
        const win = globalThis.window;
        this.main = { win, isMain: true, container: new MockWorkspaceContainer('root', win) };
        this.workspace.containerEl = { ownerDocument: { defaultView: win } };
    }

    get workspace() {
        return this.app.workspace;
    }

    /** Opens a pop-out window (a plain object standing in for a Window). */
    addPopout(): FakeWindow {
        const win = {
            closed: false,
            document: globalThis.document,
            focus: () => undefined,
            close: () => {
                (win as { closed: boolean }).closed = true;
            },
        } as unknown as Window;
        const popout = new MockWorkspaceWindow(win);
        popout.close = () => {
            popout.closed = true;
            (win as { closed: boolean }).closed = true;
        };
        this.workspace.floatingSplit.children.push(popout);
        return { win, isMain: false, container: new MockWorkspaceContainer('window', win), popout };
    }

    /** Closes a window the way a user would; its leaves become unreachable. */
    closeWindow(window: FakeWindow): void {
        (window.win as { closed: boolean }).closed = true;
        if (window.popout) window.popout.closed = true;
    }

    /** Adds a tab group (a split leaf-parent) to a window. */
    addGroup(window: FakeWindow, rect?: Rect): MockWorkspaceParent {
        const parent = new MockWorkspaceParent(window.container);
        parent.id = `group_${this.workspace.allLeaves.length}_${Math.random().toString(36).slice(2, 6)}`;
        if (rect) this.setRect(parent, rect);
        return parent;
    }

    setRect(parent: MockWorkspaceParent, rect: Rect): void {
        (parent.containerEl as MockContainerEl).getBoundingClientRect = () =>
            ({
                ...rect,
                x: rect.left,
                y: rect.top,
                right: rect.left + rect.width,
                bottom: rect.top + rect.height,
                toJSON: () => ({}),
            }) as DOMRect;
    }

    /** Adds a tab to a group. */
    addLeaf(group: MockWorkspaceParent, filePath: string | null = null, id?: string): MockWorkspaceLeaf {
        const leaf = new MockWorkspaceLeaf(filePath);
        leaf.setId(id ?? `leaf_${String(this.leafCounter++).padStart(3, '0')}`);
        leaf.setParent(group);
        const container = group.container as MockWorkspaceContainer;
        leaf.setContainer(container);
        this.placeElementsIn(leaf, window_(group));
        leaf.getRoot = () => (container.name === 'root' ? this.workspace.rootSplit : container);
        this.workspace.allLeaves.push(leaf);
        if (container.name === 'root') this.workspace.rootLeaves.push(leaf);
        return leaf;
    }

    /** Real leaf elements belong to the document of the window that hosts them; mimic that. */
    private placeElementsIn(leaf: MockWorkspaceLeaf, win: Window): void {
        const el = { ownerDocument: { defaultView: win } } as unknown as HTMLElement;
        leaf.containerEl = el;
        leaf.view.containerEl = el;
    }

    /** Adds a sidebar leaf (file explorer, outline, ...). It must never appear in the model. */
    addSidebarLeaf(side: 'left' | 'right' = 'left'): MockWorkspaceLeaf {
        const parent = new MockWorkspaceParent(this.main.container);
        const leaf = new MockWorkspaceLeaf(null);
        leaf.setId(`side_${this.leafCounter++}`);
        leaf.setParent(parent);
        leaf.setContainer(this.main.container);
        leaf.getRoot = () => (side === 'left' ? this.workspace.leftSplit : this.workspace.rightSplit);
        this.workspace.allLeaves.push(leaf);
        return leaf;
    }

    setActive(leaf: MockWorkspaceLeaf | null): void {
        this.workspace.activeLeaf = leaf;
    }
}

function window_(group: MockWorkspaceParent): Window {
    return (group.container as MockWorkspaceContainer).win;
}

export function createFakeWorkspace(): FakeWorkspace {
    return new FakeWorkspace();
}
