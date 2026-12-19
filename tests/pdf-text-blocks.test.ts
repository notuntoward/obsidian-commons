import { describe, expect, it } from 'vitest';
import { findPdfTextBlock, findPdfTextBlocks, pdfTextBlockAnchor } from '../src/pdf/text-blocks';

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
