import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PDFDocument, rgb } from '@cantoo/pdf-lib';
import {
    createPdfHighlight, createPdfSquare, deletePdfAnnotation, editPdfAnnotationContents,
    recolorPdfHighlight,
} from '../../src/pdf/direct-edit.ts';

const renderer = process.argv[2];
if (!renderer) throw new Error('Pass the path to the Poppler pdftoppm executable.');

const width = 300;
const height = 400;

function render(bytes) {
    const result = spawnSync(renderer, ['-r', '72', '-singlefile', '-'], {
        input: bytes, timeout: 10000, maxBuffer: 1024 * 1024,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `pdftoppm failed: ${result.stderr.toString()}`);
    const header = Buffer.from(`P6\n${width} ${height}\n255\n`);
    assert(result.stdout.subarray(0, header.length).equals(header), 'Unexpected Poppler image geometry');
    const pixels = result.stdout.subarray(header.length);
    assert.equal(pixels.length, width * height * 3);
    return pixels;
}

// Regions use PDF coordinates, with the origin at the lower left.
function pixelsIn(pixels, [left, bottom, right, top]) {
    const result = [];
    for (let y = bottom; y < top; y++) {
        for (let x = left; x < right; x++) {
            const offset = ((height - 1 - y) * width + x) * 3;
            result.push(pixels.subarray(offset, offset + 3));
        }
    }
    return result;
}

function count(pixels, bounds, predicate) {
    return pixelsIn(pixels, bounds).filter((pixel) => predicate(...pixel)).length;
}

const isYellow = (r, g, b) => r > 220 && g > 220 && b >= 120 && b <= 128;
const isRed = (r, g, b) => r > 200 && g < 100 && b < 100;
const isBlack = (r, g, b) => r < 20 && g < 20 && b < 20;

const pdf = await PDFDocument.create();
const page = pdf.addPage([width, height]);
page.drawText('First synthetic line', { x: 40, y: 294, size: 9 });
page.drawText('Second synthetic line', { x: 70, y: 264, size: 9 });
page.drawRectangle({ x: 135, y: 298, width: 8, height: 4, color: rgb(0, 0, 0) });
page.drawRectangle({ x: 165, y: 268, width: 8, height: 4, color: rgb(0, 0, 0) });
const original = await pdf.save({ useObjectStreams: false });
const highlight = await createPdfHighlight(original, {
    page: 1, rect: [30, 260, 195, 305],
    quads: [30, 305, 160, 305, 30, 290, 160, 290, 60, 275, 195, 275, 60, 260, 195, 260],
    selectedText: 'synthetic highlight', color: [1, 1, 124 / 255],
});
const square = await createPdfSquare(highlight.bytes, {
    page: 1, rect: [35, 150, 155, 210], contents: 'synthetic square', color: [1, 0, 0],
});
const editedHighlight = await editPdfAnnotationContents(square.bytes, highlight.id, 'edited highlight');
const edited = await editPdfAnnotationContents(editedHighlight, square.id, 'edited square');
const deletedHighlight = await deletePdfAnnotation(edited, highlight.id);
const deleted = await deletePdfAnnotation(deletedHighlight, square.id);

const baseline = render(original);
const highlighted = render(highlight.bytes);
const painted = render(square.bytes);
const afterEdit = render(edited);
const withoutHighlight = render(deletedHighlight);
const restored = render(deleted);
const bands = [[32, 291, 158, 304], [62, 261, 193, 274]];
const textRegions = [[40, 294, 125, 304], [70, 264, 155, 274]];
const gap = [32, 279, 193, 286];
const outsideFragments = [[162, 291, 193, 304], [32, 261, 58, 274]];
const edges = [[35, 151, 37, 209], [153, 151, 155, 209], [36, 150, 154, 152], [36, 208, 154, 210]];
const bandResults = [];

for (const [index, band] of bands.entries()) {
    const yellow = count(painted, band, isYellow);
    assert(yellow > 1000, `highlight band ${index + 1} is not painted yellow: ${yellow}`);
    const before = pixelsIn(baseline, band);
    const after = pixelsIn(painted, band);
    const ink = before.reduce((n, pixel, i) => n + (isBlack(...pixel) && after[i].equals(pixel) ? 1 : 0), 0);
    assert(ink >= 30, `highlight band ${index + 1} did not preserve black ink: ${ink}`);
    assert.equal(count(painted, band, isBlack), count(baseline, band, isBlack), `black ink changed in band ${index + 1}`);
    const textBefore = pixelsIn(baseline, textRegions[index]);
    const textAfter = pixelsIn(painted, textRegions[index]);
    const textInk = textBefore.flatMap((pixel, i) => pixel[0] < 235 ? [[pixel, textAfter[i]]] : []);
    assert(textInk.length > 30, `no synthetic text rendered in band ${index + 1}`);
    for (const [beforePixel, afterPixel] of textInk) {
        assert(Math.abs(beforePixel[0] - afterPixel[0]) <= 2 && Math.abs(beforePixel[1] - afterPixel[1]) <= 2,
            `text ink was obscured in band ${index + 1}`);
    }
    bandResults.push({ yellow, blackInk: ink, textPixels: textInk.length });
}
assert.deepEqual(pixelsIn(painted, gap), pixelsIn(baseline, gap), 'gap between lines was painted');
for (const region of outsideFragments) {
    assert.deepEqual(pixelsIn(painted, region), pixelsIn(baseline, region), 'area outside highlight fragment was painted');
}
const edgeResults = [];
for (const [index, edge] of edges.entries()) {
    const red = count(painted, edge, isRed);
    assert(red > 25, `square edge ${index + 1} is not painted red: ${red}`);
    edgeResults.push(red);
}
assert.deepEqual(pixelsIn(painted, [45, 160, 145, 200]), pixelsIn(baseline, [45, 160, 145, 200]), 'square interior changed');
assert.deepEqual(afterEdit, painted, 'editing annotation contents changed painted pixels');
assert.deepEqual(pixelsIn(withoutHighlight, gap), pixelsIn(baseline, gap));
for (const band of bands) assert.deepEqual(pixelsIn(withoutHighlight, band), pixelsIn(baseline, band), 'deleted highlight remained painted');
for (const edge of edges) assert(count(withoutHighlight, edge, isRed) > 25, 'deleting highlight changed square');
assert.deepEqual(restored, baseline, 'deleting both annotations did not restore original pixels');
assert.notDeepEqual(highlighted, baseline, 'highlight did not change rendered pixels');

let recolored = highlight.bytes;
const palettePixels = {};
for (const { name, light } of [
    { name: 'yellow', light: '#ffff7c' }, { name: 'pink', light: '#ffbbb6' },
    { name: 'blue', light: '#95d0ff' }, { name: 'green', light: '#93ef8d' },
]) {
    const expected = light.match(/[0-9a-f]{2}/gi).map((value) => parseInt(value, 16));
    const created = await createPdfHighlight(original, {
        page: 1, rect: [30, 260, 195, 305],
        quads: [30, 305, 160, 305, 30, 290, 160, 290, 60, 275, 195, 275, 60, 260, 195, 260],
        selectedText: 'synthetic highlight', color: expected.map((value) => value / 255),
    });
    const createdPixel = pixelsIn(render(created.bytes), [33, 302, 34, 303])[0];
    assert(createdPixel.every((value, index) => Math.abs(value - expected[index]) <= 2),
        `new ${name} paint ${Array.from(createdPixel)} does not match HTML palette ${expected}`);
    recolored = await recolorPdfHighlight(recolored, highlight.id, expected.map((value) => value / 255));
    const pixels = render(recolored);
    const pixel = pixelsIn(pixels, [33, 302, 34, 303])[0];
    assert(pixel.every((value, index) => Math.abs(value - expected[index]) <= 2),
        `${name} paint ${Array.from(pixel)} does not match HTML palette ${expected}`);
    for (const [index, band] of bands.entries()) {
        const before = pixelsIn(baseline, band);
        const after = pixelsIn(pixels, band);
        assert(before.some((value, i) => isBlack(...value) && after[i].equals(value)),
            `${name} recolor obscured black ink in band ${index + 1}`);
    }
    assert.deepEqual(pixelsIn(pixels, gap), pixelsIn(baseline, gap), `${name} recolor painted the gap`);
    palettePixels[name] = Array.from(pixel);
}
assert.deepEqual(render(await deletePdfAnnotation(recolored, highlight.id)), baseline,
    'deleting recolored highlight did not restore original pixels');

console.log('PASS Poppler persisted highlight bands, gap, underlying ink, square edges, edits and deletion',
    JSON.stringify({ bands: bandResults, redEdgePixels: edgeResults, palettePixels }));
