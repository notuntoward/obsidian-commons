import { afterEach, describe, expect, it } from 'vitest';
import { TargetHighlighter, getTabHeadersForFiles } from '../src/workspace/highlight';

describe('TargetHighlighter', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('marks targets, drops stale marks on the next set, and clears everything it added', () => {
        const a = document.body.appendChild(document.createElement('div'));
        const b = document.body.appendChild(document.createElement('div'));
        a.classList.add('keep');
        const highlighter = new TargetHighlighter();

        highlighter.set([{ el: a, cls: 'mark' }, { el: b, cls: 'mark' }]);
        expect(a.classList.contains('mark')).toBe(true);
        expect(b.classList.contains('mark')).toBe(true);

        highlighter.set([{ el: b, cls: 'mark' }, { el: null, cls: 'mark' }]);
        expect(a.classList.contains('mark')).toBe(false);
        expect(b.classList.contains('mark')).toBe(true);

        highlighter.clear();
        expect(b.classList.contains('mark')).toBe(false);
        expect(a.classList.contains('keep')).toBe(true);
    });
});

describe('getTabHeadersForFiles', () => {
    it('returns nothing for an empty path set without touching the workspace', () => {
        expect(getTabHeadersForFiles({} as never, [])).toEqual([]);
    });
});
