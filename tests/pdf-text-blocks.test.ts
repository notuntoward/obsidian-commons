import { describe, expect, it } from 'vitest';
import { findPdfFigureBlocks, findPdfFigureBlocksAsync, findPdfImageBlocks, findPdfTextBlock, findPdfTextBlocks, pdfTextBlockAnchor } from '../src/pdf/text-blocks';

function item(str: string, x: number, y: number, width: number, size = 10) {
    return { str, transform: [size, 0, 0, size, x, y], width, height: size };
}

describe('PDF text blocks', () => {
    it('groups wrapped lines into paragraphs and separates them at gaps', () => {
        const blocks = findPdfTextBlocks([
            item('First paragraph starts', 50, 700, 120),
            item('and wraps here.', 50, 688, 90),
            item('Second paragraph', 50, 660, 100),
            item('also wraps.', 50, 648, 60),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'First paragraph starts and wraps here.',
            'Second paragraph also wraps.',
        ]);
        expect(blocks[0].rect).toEqual([50, 688, 170, 710]);
        expect(blocks[1].index).toBe(1);
    });

    it('joins runs on one line and keeps side-by-side columns apart', () => {
        const blocks = findPdfTextBlocks([
            item('Left', 50, 700, 24), item('column', 76, 700, 36),
            item('Right column', 320, 700, 70),
            item('left two', 50, 688, 40),
            item('right two', 320, 688, 50),
        ]);
        expect(blocks.map((block) => block.text)).toEqual(['Left column left two', 'Right column right two']);
    });

    it('keeps two tight columns apart instead of merging them into one page-wide block', () => {
        const blocks = findPdfTextBlocks([
            item('Left column first line', 40, 700, 252, 9),
            item('Right column first line', 306, 700, 252, 9),
            item('Left column second line', 40, 688, 252, 9),
            item('Right column second line', 306, 688, 252, 9),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'Left column first line Left column second line',
            'Right column first line Right column second line',
        ]);
        expect(blocks[0].rect).toEqual([40, 688, 292, 709]);
        expect(blocks[1].rect).toEqual([306, 688, 558, 709]);
    });

    it('bridges a superscript citation gap in a line without merging across a column gutter', () => {
        const blocks = findPdfTextBlocks([
            item('data across institutions', 40, 700, 156, 8.2),
            item('15,21', 196.4, 703.5, 17, 4.9),
            item('. This poses a gap-', 221.6, 700, 73, 8.2),
            item('Right column words', 306, 700, 100, 8.2),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'data across institutions 15,21. This poses a gap-',
            'Right column words',
        ]);
        expect(blocks[0].rect).toEqual([40, 700, 294.6, 708.4]);
    });

    it('starts a new block when the font size changes', () => {
        const blocks = findPdfTextBlocks([
            item('Heading', 50, 720, 80, 18),
            item('Body text under it', 50, 700, 100),
        ]);
        expect(blocks.map((block) => block.text)).toEqual(['Heading', 'Body text under it']);
    });

    it('finds a block again by its anchor, or by position when its text changed', () => {
        const blocks = findPdfTextBlocks([
            item('Alpha block', 50, 700, 60),
            item('Beta block', 50, 660, 60),
        ]);
        expect(pdfTextBlockAnchor(blocks[1])).toBe('block:Beta block');
        expect(findPdfTextBlock(blocks, 'block:Beta block')).toBe(blocks[1]);
        expect(findPdfTextBlock(blocks, 'block:Gone', [100, 665])).toBe(blocks[1]);
        expect(findPdfTextBlock(blocks, 'block:Gone')).toBeNull();
    });
});

describe('PDF image blocks', () => {
    const OPS = {
        save: 10, restore: 11, transform: 12, paintFormXObjectBegin: 74, paintFormXObjectEnd: 75,
        paintImageMaskXObject: 83, paintImageXObject: 85, paintInlineImageXObject: 86,
    };

    it('clusters vector paths into figure regions and skips page backgrounds and annotation paths', () => {
        const path = (rect: number[]) => [22, [], new Float32Array(rect)];
        const blocks = findPdfFigureBlocks({
            fnArray: [91, 91, 91, 80, 91, 81, 10, 12, 85, 11],
            argsArray: [
                path([0, 0, 600, 800]),
                path([80, 300, 180, 400]),
                path([130, 300, 190, 360]),
                ['annot'],
                path([10, 10, 200, 220]),
                ['end'],
                [0, 0, 0],
                [50, 0, 0, 40, 400, 500],
                ['img'],
                [0, 0, 0],
            ],
        }, 600, 800);
        expect(blocks.map((block) => block.rect)).toEqual([
            [400, 500, 450, 540],
            [80, 300, 190, 400],
        ]);
        expect(blocks.every((block) => block.kind === 'image' && block.text === '')).toBe(true);
    });

    it('keeps nearby disconnected figures separate until a path bridges them', () => {
        const path = (rect: number[]) => [22, [], rect];
        const rects = [
            [0, 0, 10, 30], [110, 0, 150, 30],
            [30, 0, 40, 30], [65, 0, 75, 30],
        ];
        const find = (paths: number[][]) => findPdfFigureBlocks({
            fnArray: paths.map(() => 91), argsArray: paths.map(path),
        }, 600, 800).map((block) => block.rect);
        expect(find(rects)).toEqual([[0, 0, 75, 30], [110, 0, 150, 30]]);
        expect(find([...rects, [88, 0, 95, 30]])).toEqual([[0, 0, 150, 30]]);
    });

    it('matches pairwise figure connectivity across varied path layouts', () => {
        let seed = 1729;
        const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
        for (let trial = 0; trial < 80; trial++) {
            const paths = Array.from({ length: 40 }, () => {
                const x = Math.floor(random() * 500), y = Math.floor(random() * 650);
                return [x, y, x + 1 + Math.floor(random() * 70), y + 1 + Math.floor(random() * 70)];
            });
            const remaining = new Set(paths.map((_, index) => index));
            const expected: number[][] = [];
            while (remaining.size) {
                const first = remaining.values().next().value!;
                remaining.delete(first);
                const component = [first];
                for (let cursor = 0; cursor < component.length; cursor++) {
                    const a = paths[component[cursor]];
                    for (const index of remaining) {
                        const b = paths[index];
                        if (a[0] <= b[2] + 25 && a[2] >= b[0] - 25 && a[1] <= b[3] + 25 && a[3] >= b[1] - 25) {
                            remaining.delete(index);
                            component.push(index);
                        }
                    }
                }
                const rect = [
                    Math.min(...component.map((index) => paths[index][0])),
                    Math.min(...component.map((index) => paths[index][1])),
                    Math.max(...component.map((index) => paths[index][2])),
                    Math.max(...component.map((index) => paths[index][3])),
                ];
                if (rect[2] - rect[0] >= 30 && rect[3] - rect[1] >= 24) expected.push(rect);
            }
            expected.sort((a, b) => b[3] - a[3] || a[0] - b[0]);
            expect(findPdfFigureBlocks({
                fnArray: paths.map(() => 91), argsArray: paths.map((rect) => [22, [], rect]),
            }, 600, 800).map((block) => block.rect)).toEqual(expected);
        }
    });

    it('processes a dense page without blocking timers', async () => {
        const fnArray = new Uint8Array(1_800_000);
        const argsArray: unknown[] = Array(fnArray.length);
        for (let index = 0; index < 90_000; index++) {
            const x = 100 + index % 200, y = 250 + Math.floor(index / 200) % 100;
            fnArray[index * 20] = 91;
            argsArray[index * 20] = [22, [], [x, y, x + 2, y + 2]];
        }
        let previous = performance.now(), maximumGap = 0;
        const timer = setInterval(() => {
            const now = performance.now();
            maximumGap = Math.max(maximumGap, now - previous);
            previous = now;
        }, 20);
        const start = performance.now();
        try {
            const blocks = await findPdfFigureBlocksAsync({ fnArray, argsArray }, window, 600, 800);
            expect(blocks.map((block) => block.rect)).toEqual([[100, 250, 301, 351]]);
            expect(maximumGap).toBeGreaterThan(0);
            expect(maximumGap).toBeLessThan(750);
            expect(performance.now() - start).toBeLessThan(15_000);
        } finally {
            clearInterval(timer);
        }
    }, 20_000);

    it('handles finite coordinates too large for safe grid iteration', () => {
        const rect = [1e30, 0, 1e30 + 1e15, 30];
        const blocks = findPdfFigureBlocks({ fnArray: [91], argsArray: [[22, [], rect]] }, 600, 800);
        expect(blocks.map((block) => block.rect)).toEqual([rect]);
    });

    it('finds painted images through nested transforms and ignores tiny ones', () => {
        const blocks = findPdfImageBlocks({
            fnArray: [
                OPS.save, OPS.transform, OPS.paintImageXObject, OPS.restore,
                OPS.save, OPS.transform, OPS.save, OPS.transform, OPS.paintInlineImageXObject, OPS.restore, OPS.restore,
                OPS.save, OPS.transform, OPS.paintImageXObject, OPS.restore,
                OPS.paintFormXObjectBegin, OPS.save, OPS.transform, OPS.paintImageMaskXObject, OPS.restore, OPS.paintFormXObjectEnd,
            ],
            argsArray: [
                null, [200, 0, 0, 100, 50, 500], ['img1'], null,
                null, [1, 0, 0, 1, 300, 100], null, [80, 0, 0, 60, 0, 0], [{}], null, null,
                null, [4, 0, 0, 4, 10, 10], ['icon'], null,
                [[1, 0, 0, 1, 0, 400], [0, 0, 100, 100]], null, [50, 0, 0, 40, 20, 20], [{}], null, null,
            ],
        }, OPS);
        expect(blocks.map((block) => block.rect)).toEqual([
            [50, 500, 250, 600],
            [20, 420, 70, 460],
            [300, 100, 380, 160],
        ]);
        expect(blocks.every((block) => block.kind === 'image' && block.text === '')).toBe(true);
        expect(blocks.map((block) => block.index)).toEqual([0, 1, 2]);
    });

    it('anchors an image note by rounded position and finds it again', () => {
        const [image] = findPdfImageBlocks({ fnArray: [12, 85], argsArray: [[100.4, 0, 0, 80.2, 40.6, 300], ['img']] });
        expect(pdfTextBlockAnchor(image)).toBe('image:41,300,141,380');
        const text = findPdfTextBlocks([item('Caption below', 40, 280, 90)]);
        expect(findPdfTextBlock([...text, image], 'image:41,300,141,380')).toBe(image);
    });
});
