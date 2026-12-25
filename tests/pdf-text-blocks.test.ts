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

    it('keeps two-column text in column blocks without bridge merges or rotated margin text', () => {
        const blocks = findPdfTextBlocks([
            item('For numbered affiliations see', 34, 614.76, 87.1, 7.5),
            item('end of the article', 34, 606.26, 50.74, 7.5),
            item('ABSTRACT', 141.04, 615.52, 39.28, 9),
            item('OBJECTIVE', 141.04, 600.96, 39.91, 8.7),
            item('To assess the efficacy and safety of various exercise', 141, 589.85, 192.72, 8.7),
            item('group, aerobic exercise probably results in large', 357.13, 615.34, 179.1, 8.7),
            item('improvements in pain at short term', 357.13, 604.19, 186, 8.7),
            { str: 'Downloaded from', transform: [0, -9, 9, 0, 578, 396.47], width: 76, height: 9 },
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'ABSTRACT',
            'group, aerobic exercise probably results in large improvements in pain at short term',
            'For numbered affiliations see end of the article',
            'OBJECTIVE To assess the efficacy and safety of various exercise',
        ]);
        const left = blocks.find((block) => block.text.includes('To assess'));
        expect(left?.rect[2]).toBeLessThan(345);
        expect(blocks.find((block) => block.text.includes('group, aerobic'))?.rect[0]).toBeGreaterThanOrEqual(357);
    });

    it('keeps superscript citations inline with an author line instead of leaving them as blocks', () => {
        const blocks = findPdfTextBlocks([
            item('Lei Yan,', 141, 665.68, 33.54, 11),
            item('1,2', 174.54, 670.63, 9.95, 7.29),
            item('Dijun Li,', 186.99, 665.68, 35.34, 11),
            item('1,3', 222.34, 670.63, 9.95, 7.29),
            item('Dan Xing,', 234.79, 665.68, 41.68, 11),
            item('4', 276.47, 670.63, 4.16, 7.29),
            item('Zijuan Fan,', 283.03, 665.68, 47.85, 11),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'Lei Yan, 1,2 Dijun Li, 1,3 Dan Xing, 4 Zijuan Fan,',
        ]);
    });

    it('joins justified word gaps inside a column without crossing the column gutter', () => {
        const blocks = findPdfTextBlocks([
            item('and expands on previous work by refining exercise', 141.7, 297.09, 203.8, 8.7),
            item('classification,', 141.7, 285.8, 52, 8.7),
            item('applying', 203.3, 285.8, 33.1, 8.7),
            item('updated', 246, 285.8, 31.2, 8.7),
            item('methodological', 286.8, 285.8, 58.7, 8.7),
            item('standards (RoB 2 and GRADE), and evaluating multiple', 141.7, 274.52, 203.8, 8.7),
            item('a standardised form. We extracted details', 357.1, 296.7, 203.9, 8.7),
            item('baseline characteristics and outcome data', 357.1, 285.5, 203.8, 8.7),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'and expands on previous work by refining exercise classification, applying updated methodological standards (RoB 2 and GRADE), and evaluating multiple',
            'a standardised form. We extracted details baseline characteristics and outcome data',
        ]);
    });

    it('separates paragraphs inside a column by their first-line indent', () => {
        const blocks = findPdfTextBlocks([
            item('an individual’s physical function and quality of life,', 141.7, 703.3, 203.8, 8.7),
            item('creating a major public health problem worldwide.', 141.7, 692, 189.9, 8.7),
            item('Exercise is one of the mainstream treatments for', 150.5, 680.7, 195, 8.7),
            item('knee osteoarthritis, with potential effects on relieving', 141.7, 669.4, 203.8, 8.7),
            item('Although several recent studies have attempted to', 150.5, 658.2, 195, 8.7),
            item('compare the effects of different exercise modalities on', 141.7, 646.9, 203.8, 8.7),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'an individual’s physical function and quality of life, creating a major public health problem worldwide.',
            'Exercise is one of the mainstream treatments for knee osteoarthritis, with potential effects on relieving',
            'Although several recent studies have attempted to compare the effects of different exercise modalities on',
        ]);
    });

    it('separates paragraphs after a short line in justified text', () => {
        const blocks = findPdfTextBlocks([
            item('This line fills the column width to the edge', 141.7, 700, 203.8, 8.7),
            item('and this one also fills the column edge', 141.7, 688.7, 203.8, 8.7),
            item('short closing line.', 141.7, 677.4, 80, 8.7),
            item('Next paragraph starts at the same margin', 141.7, 666.1, 203.8, 8.7),
            item('and continues to the column edge here', 141.7, 654.8, 203.8, 8.7),
            item('finished.', 141.7, 643.5, 40, 8.7),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'This line fills the column width to the edge and this one also fills the column edge short closing line.',
            'Next paragraph starts at the same margin and continues to the column edge here finished.',
        ]);
    });

    it('separates paragraphs at a slightly wider vertical gap even when the font size is unchanged', () => {
        const blocks = findPdfTextBlocks([
            item('OBJECTIVE', 141, 600.96, 39.91, 8.7),
            item('To assess the efficacy', 141, 589.85, 190, 8.7),
            item('modalities as therapeutic interventions', 141, 578.73, 194, 8.7),
            item('knee osteoarthritis.', 141, 567.61, 73.41, 8.7),
            item('DESIGN', 141, 553.55, 39.5, 8.7),
            item('Systematic review with network meta-analysis.', 141, 542.43, 194, 8.7),
        ]);
        expect(blocks.map((block) => block.text)).toEqual([
            'OBJECTIVE To assess the efficacy modalities as therapeutic interventions knee osteoarthritis.',
            'DESIGN Systematic review with network meta-analysis.',
        ]);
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
