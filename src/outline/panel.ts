import { setIcon } from 'obsidian';
import { flattenOutline, type OutlineNode } from './types';

export interface OutlinePanelOptions<T> {
    label: string;
    onSelect(node: OutlineNode<T>, event: MouseEvent): void;
    onContextMenu?(node: OutlineNode<T>, event: MouseEvent): void;
    emptyText?: string;
}

export interface OutlinePanelState {
    sourceLabel?: string;
    emptyText?: string;
}

export interface OutlinePanel<T> {
    readonly element: HTMLElement;
    readonly visible: boolean;
    setNodes(nodes: readonly OutlineNode<T>[], state?: OutlinePanelState): void;
    setMessage(message: string): void;
    setActive(node: OutlineNode<T> | null): void;
    revealActive(): boolean;
    show(): void;
    hide(): void;
    toggle(): boolean;
    destroy(): void;
}

interface RowState<T> {
    node: OutlineNode<T>;
    element: HTMLElement;
    row: HTMLElement;
    parent: OutlineNode<T> | null;
    collapsed: boolean;
}

function installOutlinePanelStyles(doc: Document): void {
    if (doc.querySelector('style[data-commons-outline-panel]')) return;
    const style = doc.createElement('style');
    style.setAttribute('data-commons-outline-panel', '');
    style.textContent = `
.commons-outline-panel {
    background: var(--background-secondary, #f4f4f4);
    border-right: 1px solid var(--background-modifier-border, #d5d5d5);
    box-sizing: border-box;
    color: var(--text-normal, #222);
    display: flex;
    flex: 0 0 var(--commons-outline-width, 280px);
    flex-direction: column;
    max-width: var(--commons-outline-max-width, 60%);
    min-height: 0;
    min-width: 0;
    overflow: hidden;
    width: var(--commons-outline-width, 280px);
}
.commons-outline-panel[hidden] { display: none !important; }
.commons-outline-header {
    align-items: flex-start;
    border-bottom: 1px solid var(--background-modifier-border, #d5d5d5);
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px 6px;
}
.commons-outline-title {
    font-size: var(--font-ui-small, 13px);
    font-weight: 600;
    line-height: 1.25;
    margin: 0;
    overflow-wrap: anywhere;
}
.commons-outline-source {
    color: var(--text-muted, #777);
    font-size: var(--font-ui-smaller, 11px);
    line-height: 1.2;
    overflow-wrap: anywhere;
    text-align: left;
    white-space: normal;
}
.commons-outline-body {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    padding: 4px 0 10px;
}
.commons-outline-empty {
    color: var(--text-muted, #777);
    font-size: var(--font-ui-small, 13px);
    padding: 10px 12px;
}
.commons-outline-group { display: block; }
.commons-outline-row {
    align-items: flex-start;
    box-sizing: border-box;
    display: flex;
    gap: 2px;
    margin-bottom: 2px;
    min-height: 0;
    padding: 4px 6px 4px calc(4px + var(--commons-outline-depth, 0) * 14px);
}
.commons-outline-row:hover { background: var(--background-modifier-hover, rgba(0, 0, 0, .05)); }
.commons-outline-row.is-active {
    background: var(--hpp-current-indicator-bg, color-mix(in srgb, var(--interactive-accent, #7c5cff) 15%, transparent));
    border: 0;
    box-shadow: none;
    outline: none;
}
.commons-outline-panel button.commons-outline-toggle {
    align-items: center;
    appearance: none;
    background: transparent !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    color: var(--text-muted, #777);
    cursor: pointer;
    display: inline-flex;
    flex: 0 0 auto;
    height: 20px;
    justify-content: center;
    margin: -1px 0 0;
    min-height: 0;
    padding: 0;
    width: 20px;
}
.commons-outline-panel button.commons-outline-toggle:hover { color: var(--text-normal, #222); }
.commons-outline-toggle .svg-icon { height: 14px; width: 14px; }
.commons-outline-panel button.commons-outline-toggle-spacer {
    appearance: none;
    background: transparent !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    cursor: default;
    flex: 0 0 20px;
    height: 20px;
    margin: 0;
    min-height: 0;
    padding: 0;
    pointer-events: none;
}
.commons-outline-panel button.commons-outline-label {
    appearance: none;
    background: transparent !important;
    background-image: none !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    color: inherit;
    cursor: pointer;
    display: block;
    flex: 1 1 auto;
    font: inherit;
    font-size: var(--font-ui-small, 13px);
    height: auto;
    line-height: 1.3;
    margin: 0;
    min-height: 0;
    min-width: 0;
    overflow: visible;
    overflow-wrap: anywhere;
    padding: 0;
    text-align: left;
    text-overflow: clip;
    white-space: normal;
    width: auto;
}
.commons-outline-panel button.commons-outline-label:disabled { color: var(--text-muted, #777); cursor: default; }
.commons-outline-panel button.commons-outline-label:hover,
.commons-outline-panel button.commons-outline-label:active { background: transparent !important; box-shadow: none !important; }
.commons-outline-panel button.commons-outline-label:focus-visible { outline: 2px solid var(--interactive-accent, #7c5cff); outline-offset: -2px; }
.commons-outline-badge {
    color: var(--text-muted, #777);
    flex: 0 0 auto;
    font-size: var(--font-ui-smaller, 11px);
    line-height: 1.3;
    padding: 2px 0 0 6px;
    text-align: right;
    white-space: nowrap;
}
.commons-outline-row.is-active .commons-outline-label { font-weight: 600; }
.commons-outline-children[hidden] { display: none !important; }
`;
    (doc.head ?? doc.documentElement)?.appendChild(style);
}

export function createOutlinePanel<T>(parent: HTMLElement, options: OutlinePanelOptions<T>): OutlinePanel<T> {
    const doc = parent.ownerDocument;
    installOutlinePanelStyles(doc);
    const element = doc.createElement('aside');
    element.className = 'commons-outline-panel';
    element.setAttribute('aria-label', options.label);
    element.hidden = true;
    const header = doc.createElement('div');
    header.className = 'commons-outline-header';
    const title = doc.createElement('h2');
    title.className = 'commons-outline-title';
    title.textContent = options.label;
    const source = doc.createElement('span');
    source.className = 'commons-outline-source';
    header.append(title, source);
    const body = doc.createElement('div');
    body.className = 'commons-outline-body';
    const tree = doc.createElement('div');
    tree.className = 'commons-outline-tree';
    tree.setAttribute('role', 'tree');
    body.append(tree);
    element.append(header, body);
    parent.append(element);

    let currentNodes: readonly OutlineNode<T>[] = [];
    let rows = new Map<OutlineNode<T>, RowState<T>>();
    let active: OutlineNode<T> | null = null;
    let destroyed = false;

    const setExpanded = (row: RowState<T>, expanded: boolean): void => {
        row.collapsed = !expanded;
        const toggle = row.row.querySelector<HTMLButtonElement>(':scope > .commons-outline-toggle');
        const children = row.element.querySelector<HTMLElement>(':scope > .commons-outline-children');
        if (toggle) {
            toggle.setAttribute('aria-expanded', String(expanded));
            setIcon(toggle, expanded ? 'chevron-down' : 'chevron-right');
        }
        if (children) children.hidden = !expanded;
    };

    const applyActive = (): void => {
        for (const [node, row] of rows) {
            const selected = node === active;
            row.row.classList.toggle('is-active', selected);
            const label = row.row.querySelector<HTMLButtonElement>(':scope > .commons-outline-label');
            label?.setAttribute('aria-current', selected ? 'location' : 'false');
        }
    };

    const renderNodes = (nodes: readonly OutlineNode<T>[], parentNode: OutlineNode<T> | null): HTMLElement => {
        const container = doc.createElement('div');
        container.className = 'commons-outline-children';
        for (const node of nodes) {
            const row = doc.createElement('div');
            row.className = 'commons-outline-group';
            const self = doc.createElement('div');
            self.className = 'commons-outline-row';
            self.setAttribute('role', 'treeitem');
            self.style.setProperty('--commons-outline-depth', String(node.depth));
            const hasItems = node.items.length > 0;
            const toggle = doc.createElement('button');
            toggle.type = 'button';
            toggle.className = hasItems ? 'commons-outline-toggle' : 'commons-outline-toggle-spacer';
            if (hasItems) {
                toggle.setAttribute('aria-label', `Toggle ${node.label}`);
                toggle.addEventListener('click', (event) => {
                    event.stopPropagation();
                    const state = rows.get(node);
                    if (state) setExpanded(state, state.collapsed);
                });
            } else {
                toggle.setAttribute('aria-hidden', 'true');
                toggle.tabIndex = -1;
            }
            const label = doc.createElement('button');
            label.type = 'button';
            label.className = 'commons-outline-label';
            label.textContent = node.label;
            if (node.target === undefined || node.target === null) {
                label.disabled = true;
            } else {
                label.addEventListener('click', (event) => {
                    if (destroyed) return;
                    options.onSelect(node, event);
                });
            }
            if (options.onContextMenu) {
                self.addEventListener('contextmenu', (event) => {
                    if (destroyed) return;
                    options.onContextMenu?.(node, event);
                });
            }
            self.append(toggle, label);
            if (node.badge) {
                const badge = doc.createElement('span');
                badge.className = 'commons-outline-badge';
                badge.textContent = node.badge;
                self.append(badge);
            }
            row.append(self);
            rows.set(node, { node, element: row, row: self, parent: parentNode, collapsed: false });
            if (hasItems) {
                const children = renderNodes(node.items, node);
                children.hidden = false;
                row.append(children);
                setIcon(toggle, 'chevron-down');
                toggle.setAttribute('aria-expanded', 'true');
            }
            container.append(row);
        }
        return container;
    };

    const setNodes = (nodes: readonly OutlineNode<T>[], state: OutlinePanelState = {}): void => {
        if (destroyed) return;
        currentNodes = nodes;
        rows = new Map();
        active = null;
        source.textContent = state.sourceLabel ?? '';
        tree.replaceChildren();
        const list = nodes.length ? nodes : [];
        if (!list.length) {
            const empty = doc.createElement('div');
            empty.className = 'commons-outline-empty';
            empty.textContent = state.emptyText ?? options.emptyText ?? 'No headings found.';
            tree.append(empty);
            return;
        }
        tree.append(renderNodes(list, null));
        tree.setAttribute('role', 'tree');
    };

    const show = (): void => {
        if (destroyed) return;
        element.hidden = false;
    };
    const hide = (): void => {
        if (destroyed) return;
        element.hidden = true;
    };

    const setActive = (node: OutlineNode<T> | null): void => {
        if (destroyed) return;
        active = node;
        applyActive();
    };

    const revealActive = (): boolean => {
        if (destroyed) return false;
        let row = active ? rows.get(active) : null;
        if (!row) {
            const first = flattenOutline(currentNodes).find((node) => rows.has(node));
            if (!first) return false;
            active = first;
            row = rows.get(first) ?? null;
        }
        if (!row) return false;
        let parent = row.parent;
        while (parent) {
            const parentRow = rows.get(parent);
            if (parentRow && parentRow.collapsed) setExpanded(parentRow, true);
            parent = parentRow?.parent ?? null;
        }
        applyActive();
        const bodyRect = body.getBoundingClientRect();
        const rowRect = row.row.getBoundingClientRect();
        if (rowRect.top < bodyRect.top) body.scrollTop -= bodyRect.top - rowRect.top + 4;
        else if (rowRect.bottom > bodyRect.bottom) body.scrollTop += rowRect.bottom - bodyRect.bottom + 4;
        return true;
    };

    setNodes([], { emptyText: options.emptyText });

    return {
        element,
        get visible() { return !element.hidden; },
        setNodes,
        setMessage(message: string): void {
            if (destroyed) return;
            currentNodes = [];
            rows = new Map();
            active = null;
            source.textContent = '';
            tree.replaceChildren();
            const empty = doc.createElement('div');
            empty.className = 'commons-outline-empty';
            empty.textContent = message;
            tree.append(empty);
        },
        setActive,
        revealActive,
        show,
        hide,
        toggle(): boolean {
            if (element.hidden) {
                show();
                return true;
            }
            hide();
            return false;
        },
        destroy(): void {
            destroyed = true;
            rows.clear();
            currentNodes = [];
            element.remove();
        },
    };
}
