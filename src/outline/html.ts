import { buildOutlineFromHeadings, normalizeOutlineLabel, setOutlineDepths, type OutlineNode } from './types';

const IGNORED_ANCESTORS = 'nav, aside, footer, [hidden], [aria-hidden="true"], [inert], template, script, style, single-file-note, [data-hpp-ui]';

interface HeadingCandidate {
    element: HTMLElement;
    label: string;
    level: number;
}

function isDocumentRoot(root: ParentNode): root is Document {
    return root.nodeType === 9;
}

function ownerDocumentOf(root: ParentNode): Document | null {
    if (isDocumentRoot(root)) return root;
    return (root as Element).ownerDocument ?? null;
}

function isRenderedHeading(element: HTMLElement): boolean {
    const doc = element.ownerDocument;
    const win = doc.defaultView;
    const checkVisibility = (element as HTMLElement & {
        checkVisibility?: (options?: { checkOpacity?: boolean; checkVisibilityCSS?: boolean; contentVisibilityAuto?: boolean }) => boolean;
    }).checkVisibility;
    if (typeof checkVisibility === 'function') {
        try {
            if (!checkVisibility.call(element, { checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true })) return false;
        } catch {
            void 0;
        }
    }
    if (win) {
        let current: Element | null = element;
        while (current) {
            const style = win.getComputedStyle(current);
            if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' ||
                style.opacity === '0' || style.contentVisibility === 'hidden') return false;
            current = current.parentElement;
        }
        const rootRect = doc.documentElement?.getBoundingClientRect();
        if (rootRect && rootRect.width > 0 && rootRect.height > 0) {
            const rects = Array.from(element.getClientRects());
            const visible = rects.some((rect) => rect.width > 1 && rect.height > 1);
            if (!visible) return false;
            const style = win.getComputedStyle(element);
            const width = parseFloat(style.width);
            const height = parseFloat(style.height);
            if ((Number.isFinite(width) && width <= 1) || (Number.isFinite(height) && height <= 1)) return false;
        }
    }
    return true;
}

function isEligibleHeading(element: Element): boolean {
    if (element.closest(IGNORED_ANCESTORS)) return false;
    if (!isRenderedHeading(element as HTMLElement)) return false;
    return normalizeOutlineLabel(element.textContent ?? '').length > 0;
}

function headingLevelOf(element: Element): number | null {
    const tag = element.tagName.toLowerCase();
    const match = /^h([1-6])$/.exec(tag);
    if (match) return Number(match[1]);
    if (element.getAttribute('role') !== 'heading') return null;
    const level = Number(element.getAttribute('aria-level'));
    return Number.isInteger(level) && level >= 1 && level <= 6 ? level : null;
}

function headingCandidates(scope: ParentNode): HeadingCandidate[] {
    const elements = scope.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6, [role="heading"]');
    const candidates: HeadingCandidate[] = [];
    for (const element of Array.from(elements)) {
        const level = headingLevelOf(element);
        if (level === null || !isEligibleHeading(element)) continue;
        const label = normalizeOutlineLabel(element.textContent ?? '');
        if (!label) continue;
        candidates.push({ element, label, level });
    }
    return candidates;
}

function contentScope(root: ParentNode): ParentNode | null {
    const base = isDocumentRoot(root) ? root.body : root as Element;
    if (!base) return null;
    const all = headingCandidates(base);
    if (!all.length) return base;
    let best: Element | null = null;
    let bestCount = 0;
    for (const candidate of Array.from(base.querySelectorAll<Element>('main, article'))) {
        const count = headingCandidates(candidate).length;
        if (count > bestCount) {
            best = candidate;
            bestCount = count;
        }
    }
    if (best && bestCount >= 2 && bestCount >= all.length * 0.6) return best;
    return base;
}

export function extractHtmlOutline(root: ParentNode): OutlineNode<HTMLElement>[] {
    if (!ownerDocumentOf(root)) return [];
    const scope = contentScope(root);
    if (!scope) return [];
    const base = isDocumentRoot(root) ? root.body : root as Element;
    const candidates = [
        ...leadingTitleCandidates(base, scope),
        ...headingCandidates(scope),
    ];
    const nodes = buildOutlineFromHeadings(candidates.map(({ element, label, level }) => ({
        label,
        level,
        target: element,
        source: 'html',
    })));
    setOutlineDepths(nodes);
    return nodes;
}

function leadingTitleCandidates(base: Element | null, scope: ParentNode): HeadingCandidate[] {
    if (!base || scope === base) return [];
    const scopeElement = scope as Element;
    return headingCandidates(base).filter(({ element, level }) =>
        level === 1 && !scopeElement.contains(element) &&
        (element.compareDocumentPosition(scopeElement) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
}

