import { describe, expect, it } from 'vitest';
import { createDocumentTextIndex, findSearchableDocument } from '../src/search';

describe('searchable HTML documents', () => {
    it('only discovers the explicitly marked HTML iframe in a leaf', () => {
        const containerEl = document.createElement('div');
        const unrelated = document.createElement('iframe');
        unrelated.setAttribute('data-commons-searchable', 'pdf');
        const htmlFrame = document.createElement('iframe');
        htmlFrame.setAttribute('data-commons-searchable', 'html');
        containerEl.append(unrelated, htmlFrame);
        const leaf = { view: { containerEl } };

        expect(findSearchableDocument(leaf)).toBe(htmlFrame.contentDocument);
        htmlFrame.removeAttribute('data-commons-searchable');
        expect(findSearchableDocument(leaf)).toBeNull();
    });

    it('returns null when the marked frame has no accessible document', () => {
        const containerEl = document.createElement('div');
        const frame = document.createElement('iframe');
        frame.setAttribute('data-commons-searchable', 'html');
        Object.defineProperty(frame, 'contentDocument', { configurable: true, value: null });
        containerEl.append(frame);

        expect(findSearchableDocument({ view: { containerEl } })).toBeNull();
    });

    it('indexes normalized text nodes while excluding scripts, styles, and caller-selected UI', () => {
        const root = document.createElement('div');
        root.innerHTML = '  first <b>blue</b>\n phrase<script>hidden</script><style>also hidden</style><span data-hpp-ui>toolbar</span> end ';
        const index = createDocumentTextIndex(root, (element) => element.closest('[data-hpp-ui]') !== null);

        expect(index.text).toBe('first blue phrase end');
        expect(index.rangeFor(6, 10)?.toString()).toBe('blue');
        expect(index.rangeFor(-1, 2)).toBeNull();
        expect(index.rangeFor(1, 1)).toBeNull();
        expect(index.offsetAt(root.querySelector('b')!.firstChild!, 2)).toBe(8);
    });
});
