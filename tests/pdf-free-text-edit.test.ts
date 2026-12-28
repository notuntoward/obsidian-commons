import { describe, expect, it } from 'vitest';
import {
    PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRef, PDFString,
    decodePDFRawStream, PDFArray,
} from '@cantoo/pdf-lib';
import {
    deletePdfAnnotation, editPdfFreeText, readPdfFreeTextInfo,
} from '../src/pdf/direct-edit';

async function freeTextFixture() {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([300, 400]);
    const appearance = pdf.context.register(pdf.context.formXObject([], { BBox: [0, 0, 29, 54], Resources: {} }));
    const ref = pdf.context.register(pdf.context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('FreeText'),
        Rect: [20, 200, 49, 254],
        Contents: PDFHexString.fromText('My conclusion is that this is quite possible in certain circumstances.'),
        DA: PDFString.of('0 0 0 rg /Arial 6 Tf'),
        DS: PDFString.of('color:#000000; font-family:Arial; font-size:6pt; text-align:left;'),
        RC: PDFHexString.fromText('<body>stale rich text</body>'),
        T: PDFString.of('Scott Otterson'),
        AP: { N: appearance },
    }));
    page.node.addAnnot(ref);
    return { bytes: await pdf.save({ useObjectStreams: false }), id: `${ref.objectNumber}R` };
}

async function loadAnnotation(bytes: Uint8Array, id: string) {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const ref = pdf.getPage(0).node.Annots()!.asArray().find((item) =>
        item instanceof PDFRef && `${item.objectNumber}R` === id);
    if (!(ref instanceof PDFRef)) throw new Error('annotation not found');
    return { pdf, annotation: pdf.context.lookup(ref, PDFDict) };
}

describe('PDF FreeText editing', () => {
    it('reads the DA/DS font size and colour rather than PDF.js defaults', async () => {
        const { bytes, id } = await freeTextFixture();
        await expect(readPdfFreeTextInfo(bytes, id)).resolves.toEqual({
            id,
            contents: 'My conclusion is that this is quite possible in certain circumstances.',
            rect: [20, 200, 49, 254],
            fontSize: 6,
            color: [0, 0, 0],
        });
    });

    it('wraps edited text, grows the box downward and regenerates the appearance', async () => {
        const { bytes, id } = await freeTextFixture();
        const edited = await editPdfFreeText(bytes, id,
            'My conclusion is that this is quite possible in certain circumstances, but not in all.');
        expect(edited.subarray(0, bytes.length)).toEqual(bytes);
        const { annotation } = await loadAnnotation(edited, id);
        expect(annotation.lookup(PDFName.of('Contents'), PDFHexString).decodeText())
            .toBe('My conclusion is that this is quite possible in certain circumstances, but not in all.');
        expect(annotation.get(PDFName.of('RC'))).toBeUndefined();
        const rect = annotation.lookup(PDFName.of('Rect'), PDFArray).asArray().map((n) => (n as PDFNumber).asNumber());
        expect(rect[0]).toBe(20);
        expect(rect[1]).toBeLessThan(200);
        expect(rect[2]).toBe(49);
        expect(rect[3]).toBe(254);
        const da = annotation.lookup(PDFName.of('DA'), PDFString, PDFHexString);
        expect(da.decodeText()).toContain('/Helvetica 6 Tf');
        const ds = annotation.lookup(PDFName.of('DS'), PDFString, PDFHexString);
        expect(ds.decodeText()).toContain('font-family:Helvetica');
        const appearance = annotation.lookup(PDFName.of('AP'), PDFDict).lookup(PDFName.of('N'));
        expect(appearance).toBeInstanceOf(Object);
        const raw = annotation.lookup(PDFName.of('AP'), PDFDict).lookup(PDFName.of('N'));
        if (!(raw && typeof raw === 'object' && 'dict' in raw && 'contents' in raw)) {
            throw new Error('missing appearance stream');
        }
        const content = new TextDecoder('latin1').decode(decodePDFRawStream(raw as never).decode());
        expect(content).toContain('/Helvetica 6 Tf');
        expect((content.match(/Tj/g) ?? []).length).toBeGreaterThan(1);
        expect(annotation.lookup(PDFName.of('T'), PDFString, PDFHexString).decodeText()).toBe('Scott Otterson');
        const info = await readPdfFreeTextInfo(edited, id);
        expect(info.contents).toContain('but not in all.');
        expect(info.rect[1]).toBeLessThan(200);
    });

    it('keeps the original height for shorter text', async () => {
        const { bytes, id } = await freeTextFixture();
        const edited = await editPdfFreeText(bytes, id, 'Short');
        const { annotation } = await loadAnnotation(edited, id);
        const rect = annotation.lookup(PDFName.of('Rect'), PDFArray).asArray().map((n) => (n as PDFNumber).asNumber());
        expect(rect).toEqual([20, 200, 49, 254]);
    });

    it('refuses characters Helvetica cannot encode without changing the PDF', async () => {
        const { bytes, id } = await freeTextFixture();
        await expect(editPdfFreeText(bytes, id, 'unencodable 中文'))
            .rejects.toThrow('Helvetica cannot encode');
        await expect(readPdfFreeTextInfo(bytes, id)).resolves.toMatchObject({
            contents: 'My conclusion is that this is quite possible in certain circumstances.',
        });
    });

    it('deletes a whole ink group and cleans group references on surviving strokes', async () => {
        const pdf = await PDFDocument.create();
        const page = pdf.addPage([300, 400]);
        const appearance = pdf.context.register(pdf.context.formXObject([], { BBox: [0, 0, 10, 10], Resources: {} }));
        const leader = pdf.context.register(pdf.context.obj({
            Type: 'Annot', Subtype: 'Ink', Rect: [10, 10, 20, 20],
            NM: PDFString.of('u1'), GroupNesting: ['Group', PDFName.of('u1'), PDFName.of('u2'), PDFName.of('u3')],
            AP: { N: appearance },
        }));
        const second = pdf.context.register(pdf.context.obj({
            Type: 'Annot', Subtype: 'Ink', Rect: [30, 10, 40, 20], NM: PDFString.of('u2'), IRT: leader, RT: PDFName.of('Group'),
        }));
        const third = pdf.context.register(pdf.context.obj({
            Type: 'Annot', Subtype: 'Ink', Rect: [50, 10, 60, 20], NM: PDFString.of('u3'), IRT: leader, RT: PDFName.of('Group'),
        }));
        page.node.addAnnot(leader);
        page.node.addAnnot(second);
        page.node.addAnnot(third);
        const bytes = await pdf.save({ useObjectStreams: false });
        const leaderId = `${leader.objectNumber}R`;
        const secondId = `${second.objectNumber}R`;
        const thirdId = `${third.objectNumber}R`;

        const afterMember = await deletePdfAnnotation(bytes, [secondId]);
        const reopened = await PDFDocument.load(afterMember, { updateMetadata: false });
        const leaderDict = reopened.context.lookup(leader, PDFDict);
        const nesting = leaderDict.lookup(PDFName.of('GroupNesting'), PDFArray).asArray()
            .map((entry) => entry.toString());
        expect(nesting).toContain('/u3');
        expect(nesting).not.toContain('/u2');

        const afterLeader = await deletePdfAnnotation(afterMember, leaderId);
        const finalPdf = await PDFDocument.load(afterLeader, { updateMetadata: false });
        const remaining = finalPdf.getPage(0).node.Annots()!.asArray();
        expect(remaining).toHaveLength(1);
        const remainingDict = finalPdf.context.lookup(remaining[0] as PDFRef, PDFDict);
        expect(remainingDict.get(PDFName.of('IRT'))).toBeUndefined();
        expect(remainingDict.get(PDFName.of('RT'))).toBeUndefined();

        const empty = await deletePdfAnnotation(afterLeader, thirdId);
        const emptyPdf = await PDFDocument.load(empty, { updateMetadata: false });
        expect(emptyPdf.getPage(0).node.Annots()?.size() ?? 0).toBe(0);
    });
});
