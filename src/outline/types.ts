export interface OutlineNode<T = unknown> {
    label: string;
    depth: number;
    items: OutlineNode<T>[];
    target?: T;
    source?: string;
    synthetic?: boolean;
    badge?: string;
}

export interface OutlineHeading<T = unknown> {
    label: string;
    level: number;
    target?: T;
    source?: string;
}

export function setOutlineDepths<T>(nodes: OutlineNode<T>[], depth = 0): void {
    for (const node of nodes) {
        node.depth = depth;
        setOutlineDepths(node.items, depth + 1);
    }
}

export function flattenOutline<T>(nodes: readonly OutlineNode<T>[]): OutlineNode<T>[] {
    const result: OutlineNode<T>[] = [];
    const visit = (items: readonly OutlineNode<T>[]): void => {
        for (const node of items) {
            result.push(node);
            visit(node.items);
        }
    };
    visit(nodes);
    return result;
}

export function buildOutlineFromHeadings<T>(headings: readonly OutlineHeading<T>[]): OutlineNode<T>[] {
    const roots: OutlineNode<T>[] = [];
    const stack: Array<{ level: number; node: OutlineNode<T> }> = [];
    for (const heading of headings) {
        const label = normalizeOutlineLabel(heading.label);
        if (!label) continue;
        const level = Number.isFinite(heading.level) ? Math.min(6, Math.max(1, Math.round(heading.level))) : 1;
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
        const parent = stack[stack.length - 1]?.node;
        const node: OutlineNode<T> = {
            label,
            depth: parent ? parent.depth + 1 : 0,
            items: [],
            target: heading.target,
            source: heading.source,
        };
        if (parent) parent.items.push(node);
        else roots.push(node);
        stack.push({ level, node });
    }
    setOutlineDepths(roots);
    return roots;
}

export function normalizeOutlineLabel(label: string): string {
    return label.replace(/\s+/g, ' ').trim();
}

export function selectOutlineNode<T>(
    nodes: readonly OutlineNode<T>[],
    matches: (node: OutlineNode<T>) => boolean,
    compare?: (candidate: OutlineNode<T>, best: OutlineNode<T>) => number,
): OutlineNode<T> | null {
    const candidates = flattenOutline(nodes).filter(matches);
    if (!candidates.length) return null;
    if (!compare) return candidates[candidates.length - 1];
    return candidates.reduce((best, candidate) => compare(candidate, best) < 0 ? candidate : best);
}

export function firstOutlineNode<T>(
    nodes: readonly OutlineNode<T>[],
    matches: (node: OutlineNode<T>) => boolean,
): OutlineNode<T> | null {
    for (const node of flattenOutline(nodes)) {
        if (matches(node)) return node;
    }
    return null;
}

export function lastOutlineNode<T>(
    nodes: readonly OutlineNode<T>[],
    matches: (node: OutlineNode<T>) => boolean,
): OutlineNode<T> | null {
    return selectOutlineNode(nodes, matches);
}
