import { normalizeText } from '../text-anchor';

export interface DocumentTextIndex {
    text: string;
    offsetAt(node: Node, offset: number): number | null;
    rangeFor(start: number, end: number): Range | null;
}

export type ExcludeTextElement = (element: Element) => boolean;

interface TextPoint {
    node: Text;
    offset: number;
}

export function createDocumentTextIndex(
    root: Element,
    excludeElement?: ExcludeTextElement,
): DocumentTextIndex {
    const ownerDocument = root.ownerDocument;
    const ownerWindow = ownerDocument.defaultView;
    const points: TextPoint[] = [];
    let text = '';

    if (!ownerWindow) {
        return { text, offsetAt: () => null, rangeFor: () => null };
    }

    const walker = ownerDocument.createTreeWalker(root, ownerWindow.NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            const parent = node.parentElement;
            if (!parent || parent.closest('script, style') || excludeElement?.(parent)) {
                return ownerWindow.NodeFilter.FILTER_REJECT;
            }
            return ownerWindow.NodeFilter.FILTER_ACCEPT;
        },
    });

    let current: Node | null;
    while ((current = walker.nextNode())) {
        const node = current as Text;
        for (let offset = 0; offset < node.data.length; offset++) {
            const character = node.data[offset];
            if (/\s/u.test(character)) {
                if (text.length > 0 && text[text.length - 1] !== ' ') {
                    text += ' ';
                    points.push({ node, offset });
                }
            } else {
                text += character;
                points.push({ node, offset });
            }
        }
    }

    if (text.endsWith(' ')) {
        text = text.slice(0, -1);
        points.pop();
    }
    text = normalizeText(text);

    return {
        text,
        offsetAt(node, offset) {
            let last = -1;
            for (let index = 0; index < points.length; index++) {
                const point = points[index];
                if (point.node !== node) continue;
                if (point.offset >= offset) return index;
                last = index;
            }
            return last >= 0 ? last + 1 : null;
        },
        rangeFor(start, end) {
            if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > points.length) {
                return null;
            }
            const first = points[start];
            const last = points[end - 1];
            const range = ownerDocument.createRange();
            range.setStart(first.node, first.offset);
            range.setEnd(last.node, last.offset + 1);
            return range;
        },
    };
}
