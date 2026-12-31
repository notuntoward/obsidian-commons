import { describe, expect, it } from 'vitest';
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFString, decodePDFRawStream } from '@cantoo/pdf-lib';
import { applyPdfInkOps, editPdfAnnotationContents, readPdfInkRecords } from '../src/pdf/direct-edit';
import { InkEditor, inkPen, inkStrokePathData, outlineInkStroke, type InkPoint } from '../src/ink';

async function fixture(): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]);
    pdf.addPage([300, 400]);
    return pdf.save({ useObjectStreams: false });
}

const pressureLine: InkPoint[] = [
    { x: 40, y: 60, pressure: 0.2 },
    { x: 80, y: 70, pressure: 0.6 },
    { x: 120, y: 60, pressure: 1 },
];

async function appearance(bytes: Uint8Array, id: string): Promise<{ content: string; rect: number[] }> {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const match = /^(\d+)R/.exec(id)!;
    for (let index = 0; index < pdf.getPageCount(); index++) {
        const page = pdf.getPage(index);
        for (const ref of page.node.Annots()?.asArray() ?? []) {
            if (!(ref instanceof PDFRef)) continue;
            if (ref.objectNumber !== Number(match[1]) || ref.generationNumber !== 0) continue;
            const dict = pdf.context.lookup(ref, PDFDict);
            const rect = dict.lookup(PDFName.of('Rect'), PDFArray);
            const values = Array.from({ length: 4 }, (_, index) => rect.lookup(index, PDFNumber).asNumber());
            const ap = dict.lookup(PDFName.of('AP'), PDFDict);
            const stream = ap.lookup(PDFName.of('N'));
            if (!(stream instanceof PDFRawStream)) throw new Error('missing appearance stream');
            return { content: new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode()), rect: values };
        }
    }
    throw new Error('annotation not found');
}

function appearancePath(content: string): { x: number; y: number }[][] {
    const rings: { x: number; y: number }[][] = [];
    let current: { x: number; y: number }[] = [];
    const tokens = content.replace(/\s+/g, ' ').split(' ');
    for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index];
        if (token === 'm') {
            if (current.length) rings.push(current);
            current = [{ x: Number(tokens[index - 2]), y: Number(tokens[index - 1]) }];
        } else if (token === 'l') {
            current.push({ x: Number(tokens[index - 2]), y: Number(tokens[index - 1]) });
        }
    }
    if (current.length) rings.push(current);
    return rings;
}

async function addStroke(bytes: Uint8Array, key = 'first'): Promise<{ bytes: Uint8Array; id: string }> {
    const result = await applyPdfInkOps(bytes, [{
        kind: 'add',
        strokes: [{
            key, page: 1, lines: [pressureLine], color: inkPen('blue').rgb, width: 2, colorName: 'blue',
        }],
    }]);
    return { bytes: result.bytes, id: result.ids[key] };
}

describe('PDF ink annotations', () => {
    it('reopens purple pen ink with its named color', async () => {
        const editor = new InkEditor();
        editor.setPen('purple', 2.5);
        editor.beginStroke(pressureLine[0], 1);
        editor.appendPoint(pressureLine[1]);
        const stroke = editor.finishStroke()!;
        const result = await applyPdfInkOps(await fixture(), [{
            kind: 'add',
            strokes: [{ ...stroke, key: stroke.id, page: 1 }],
        }]);
        const [record] = await readPdfInkRecords(result.bytes);
        expect(record.stroke.colorName).toBe('purple');
    });

    it('reopens a configured marker with its color, width and translucent appearance', async () => {
        const editor = new InkEditor();
        editor.setMarker([1, 0.9, 0.35], 18);
        editor.beginStroke(pressureLine[0], 1);
        editor.appendPoint(pressureLine[1]);
        editor.appendPoint(pressureLine[2]);
        const stroke = editor.finishStroke()!;
        const result = await applyPdfInkOps(await fixture(), [{
            kind: 'add',
            strokes: [{ ...stroke, key: stroke.id, page: 1 }],
        }]);
        const [record] = await readPdfInkRecords(result.bytes);
        expect(record.stroke.width).toBe(18);
        expect(record.stroke.opacity).toBeCloseTo(0.35);
        expect(record.stroke.color).toEqual([
            expect.closeTo(1), expect.closeTo(0.9), expect.closeTo(0.35),
        ]);
        const { content } = await appearance(result.bytes, result.ids[stroke.id]);
        expect(content).toContain('/InkAlpha gs');
    });

    it('persists multiply blending for marker ink through reopening and recoloring', async () => {
        const editor = new InkEditor();
        editor.setMarker([1, 0.9, 0.35], 18);
        editor.beginStroke(pressureLine[0], 1);
        editor.appendPoint(pressureLine[1]);
        const stroke = editor.finishStroke()!;
        const result = await applyPdfInkOps(await fixture(), [{
            kind: 'add',
            strokes: [{ ...stroke, key: stroke.id, page: 1 }],
        }]);
        const id = result.ids[stroke.id];
        const check = async (bytes: Uint8Array): Promise<void> => {
            const [record] = await readPdfInkRecords(bytes);
            expect(record.stroke).toMatchObject({ blendMode: 'multiply' });
            const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
            const annotation = pdf.context.lookup(pdf.getPage(0).node.Annots()!.asArray()[0], PDFDict);
            const stream = annotation.lookup(PDFName.of('AP'), PDFDict).lookup(PDFName.of('N'));
            if (!(stream instanceof PDFRawStream)) throw new Error('missing appearance stream');
            const state = stream.dict.lookup(PDFName.of('Resources'), PDFDict)
                .lookup(PDFName.of('ExtGState'), PDFDict).lookup(PDFName.of('InkAlpha'), PDFDict);
            expect(state.get(PDFName.of('BM'))?.toString()).toBe('/Multiply');
        };
        await check(result.bytes);
        const recolored = await applyPdfInkOps(result.bytes, [{
            kind: 'recolor', ids: [id], color: [0.5, 0.7, 1],
        }]);
        await check(recolored.bytes);
    });

    it('reopens foreign ink that has no appearance stream', async () => {
        const added = await addStroke(await fixture());
        const pdf = await PDFDocument.load(added.bytes, { updateMetadata: false });
        const annotation = pdf.context.lookup(pdf.getPage(0).node.Annots()!.asArray()[0], PDFDict);
        annotation.delete(PDFName.of('AP'));
        annotation.delete(PDFName.of('HTMLPlusPlusAppearance'));
        const bytes = await pdf.save({ useObjectStreams: false });
        const [record] = await readPdfInkRecords(bytes);
        expect(record.stroke).toMatchObject({ colorName: 'blue', width: 2 });
        expect(record.stroke.blendMode).toBeUndefined();
    });

    it('saves and reopens an ink comment without changing owned or foreign appearance', async () => {
        for (const foreign of [false, true]) {
            const added = await addStroke(await fixture());
            let bytes = added.bytes;
            if (foreign) {
                const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
                const ref = pdf.getPage(0).node.Annots()!.asArray()[0];
                pdf.context.lookup(ref, PDFDict).delete(PDFName.of('HTMLPlusPlusAppearance'));
                bytes = await pdf.save({ useObjectStreams: false });
            }
            const before = await appearance(bytes, added.id);
            const saved = await editPdfAnnotationContents(bytes, added.id, 'Whole drawing note');
            const reopened = await PDFDocument.load(saved, { updateMetadata: false });
            const ref = reopened.getPage(0).node.Annots()!.asArray()[0];
            const annotation = reopened.context.lookup(ref, PDFDict);
            const contents = annotation.get(PDFName.of('Contents'));
            expect(contents instanceof PDFString || contents instanceof PDFHexString).toBe(true);
            expect(contents instanceof PDFString || contents instanceof PDFHexString ? contents.decodeText() : null)
                .toBe('Whole drawing note');
            expect(await appearance(saved, added.id)).toEqual(before);
            expect((await readPdfInkRecords(saved))[0].id).toBe(added.id);
            const cleared = await editPdfAnnotationContents(saved, added.id, '');
            const clearedPdf = await PDFDocument.load(cleared, { updateMetadata: false });
            expect(clearedPdf.context.lookup(clearedPdf.getPage(0).node.Annots()!.asArray()[0], PDFDict)
                .has(PDFName.of('Contents'))).toBe(false);
            expect(await appearance(cleared, added.id)).toEqual(before);
        }
    });

    it('writes a standard Incremental /Ink annotation with InkList, AP, color and print flag', async () => {
        const original = await fixture();
        const { bytes, id } = await addStroke(original);
        expect(bytes.length).toBeGreaterThan(original.length);
        expect(Array.from(bytes.slice(0, original.length))).toEqual(Array.from(original));
        const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
        const refs = pdf.getPage(0).node.Annots()?.asArray() ?? [];
        expect(refs.length).toBe(1);
        const ref = refs[0];
        const annotation = pdf.context.lookup(ref as never, PDFDict);
        expect(annotation.get(PDFName.of('Subtype'))?.toString()).toBe('/Ink');
        expect(annotation.get(PDFName.of('F'))?.toString()).toBe('4');
        expect((annotation.get(PDFName.of('NM')) as { decodeText?: () => string } | undefined)?.decodeText?.()).toBe(id);
        const inkList = annotation.lookup(PDFName.of('InkList'), PDFArray);
        expect(inkList.size()).toBe(1);
        expect(inkList.lookup(0, PDFArray).size()).toBe(6);
        const color = annotation.lookup(PDFName.of('C'), PDFArray);
        expect(Array.from({ length: 3 }, (_, index) => color.lookup(index, PDFNumber).asNumber()))
            .toEqual(expect.arrayContaining([expect.closeTo(inkPen('blue').rgb[0], 5)]));
        expect(annotation.has(PDFName.of('AP'))).toBe(true);
        const records = await readPdfInkRecords(bytes);
        expect(records).toHaveLength(1);
        expect(records[0].id).toBe(id);
        expect(records[0].owned).toBe(true);
        expect(records[0].stroke).toMatchObject({ id, page: 1, width: 2, colorName: 'blue', saved: true });
        expect(records[0].stroke.color).toEqual(expect.arrayContaining([expect.closeTo(inkPen('blue').rgb[0], 5)]));
        expect(records[0].stroke.lines[0].map((point) => [point.x, point.y])).toEqual([[40, 60], [80, 70], [120, 60]]);
        expect(records[0].stroke.lines[0][0].pressure).toBeCloseTo(0.2, 2);
        expect(records[0].stroke.lines[0][2].pressure).toBe(1);
    });

    it('uses the shared outline so PDF appearance matches the HTML SVG path', async () => {
        const { bytes, id } = await addStroke(await fixture());
        const { content, rect } = await appearance(bytes, id);
        const styled = (await readPdfInkRecords(bytes))[0].stroke;
        const expected = outlineInkStroke(styled);
        const actual = appearancePath(content);
        expect(actual.length).toBe(expected.length);
        expect(actual[0].length).toBe(expected[0].points.length);
        for (let index = 0; index < expected[0].points.length; index++) {
            expect(actual[0][index].x + rect[0]).toBeCloseTo(expected[0].points[index].x, 2);
            expect(actual[0][index].y + rect[1]).toBeCloseTo(expected[0].points[index].y, 2);
        }
        const svgCoordinates = inkStrokePathData(styled).split(/[ MLZ]+/).filter(Boolean).map(Number);
        expect(svgCoordinates.length).toBe(expected[0].points.length * 2);
        expect(svgCoordinates[0]).toBeCloseTo(expected[0].points[0].x, 2);
        expect(svgCoordinates[1]).toBeCloseTo(expected[0].points[0].y, 2);
    });

    it('moves, recolors, deletes and restores with stable ids and pressure', async () => {
        const added = await addStroke(await fixture());
        const moved = await applyPdfInkOps(added.bytes, [{ kind: 'move', ids: [added.id], dx: 12, dy: -7 }]);
        let records = await readPdfInkRecords(moved.bytes);
        expect(records[0].stroke.lines[0][0]).toMatchObject({ x: 52, y: 53 });
        expect(records[0].stroke.lines[0][0].pressure).toBeCloseTo(0.2, 2);
        expect(records[0].stroke.id).toBe(added.id);

        const recolored = await applyPdfInkOps(moved.bytes, [{
            kind: 'recolor', ids: [added.id], color: inkPen('red').rgb, colorName: 'red', width: 3,
        }]);
        records = await readPdfInkRecords(recolored.bytes);
        expect(records[0].stroke.colorName).toBe('red');
        expect(records[0].stroke.width).toBe(3);
        expect(records[0].stroke.lines[0][1].pressure).toBeCloseTo(0.6, 2);
        const recoloredAppearance = await appearance(recolored.bytes, added.id);
        const styled = records[0].stroke;
        const expected = outlineInkStroke(styled);
        const actual = appearancePath(recoloredAppearance.content);
        expect(actual[0][0].x + recoloredAppearance.rect[0]).toBeCloseTo(expected[0].points[0].x, 2);

        const deleted = await applyPdfInkOps(recolored.bytes, [{ kind: 'delete', ids: [added.id] }]);
        expect(await readPdfInkRecords(deleted.bytes)).toEqual([]);
        const restored = await applyPdfInkOps(deleted.bytes, [{ kind: 'restore', items: [{ id: added.id, page: 1 }] }]);
        records = await readPdfInkRecords(restored.bytes);
        expect(records).toHaveLength(1);
        expect(records[0].id).toBe(added.id);
        expect(records[0].stroke.lines[0][0].x).toBeCloseTo(52, 2);
        expect(records[0].stroke.lines[0][0].pressure).toBeCloseTo(0.2, 2);
    });

    it('ignores stored pressure after another program changes the ink geometry', async () => {
        const { bytes } = await addStroke(await fixture());
        const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
        const ref = pdf.getPage(0).node.Annots()!.asArray()[0];
        const annotation = pdf.context.lookup(ref as never, PDFDict);
        const inkList = annotation.lookup(PDFName.of('InkList'), PDFArray);
        const points = inkList.lookup(0, PDFArray);
        points.set(0, PDFNumber.of(45));
        const modified = await pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
        const records = await readPdfInkRecords(modified);
        expect(records[0].stroke.lines[0][0].x).toBe(45);
        expect(records[0].stroke.lines[0][0].pressure).toBeUndefined();
    });

    it('handles several strokes and multiple ink paths in one batch', async () => {
        const result = await applyPdfInkOps(await fixture(), [{
            kind: 'add',
            strokes: [
                { key: 'a', page: 1, lines: [pressureLine, [{ x: 10, y: 10 }, { x: 20, y: 20 }]], color: [0, 0, 0], width: 1 },
                { key: 'b', page: 2, lines: [[{ x: 5, y: 5 }, { x: 9, y: 9 }]], color: [1, 0, 0], width: 2 },
            ],
        }]);
        expect(Object.keys(result.ids)).toEqual(['a', 'b']);
        expect(result.ids.a).not.toBe(result.ids.b);
        const records = await readPdfInkRecords(result.bytes);
        expect(records.map((record) => record.page)).toEqual([1, 2]);
        expect(records[0].stroke.lines).toHaveLength(2);
        expect(records[0].stroke.lines[1][0]).toMatchObject({ x: 10, y: 10 });
    });

    it('rejects invalid input and missing ids', async () => {
        await expect(applyPdfInkOps(await fixture(), [{
            kind: 'add', strokes: [{ key: 'x', page: 1, lines: [], color: [0, 0, 0], width: 1 }],
        }])).rejects.toThrow(/at least one point/);
        await expect(applyPdfInkOps(await fixture(), [{ kind: 'move', ids: ['9R'], dx: 1, dy: 1 }]))
            .rejects.toThrow(/no longer exists/);
    });
});
