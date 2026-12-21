import { describe, expect, it } from 'vitest';
import { findPdfFigureBlocks, findPdfImageBlocks, findPdfTextBlock, findPdfTextBlocks, pdfTextBlockAnchor } from '../src/pdf/text-blocks';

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
