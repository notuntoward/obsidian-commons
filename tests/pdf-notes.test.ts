import { describe, expect, it } from 'vitest';
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRef } from '@cantoo/pdf-lib';
import {
    createPdfHighlight,
    createPdfTextNote,
    deletePdfAnnotation,
    deletePdfNote,
    readPdfNotes,
    updatePdfNote,
} from '../src/pdf/direct-edit';

async function fixture(): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]);
    return pdf.save({ useObjectStreams: false });
}

async function annotations(bytes: Uint8Array): Promise<PDFDict[]> {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    return (pdf.getPage(0).node.Annots()?.asArray() ?? []).map((ref) => pdf.context.lookup(ref, PDFDict));
}

function numbers(dict: PDFDict, key: string): number[] {
    return dict.lookup(PDFName.of(key), PDFArray).asArray().map((value) => (value as PDFNumber).asNumber());
}

describe('PDF notes', () => {
    it('stores a note in standard fields another annotator can show', async () => {
        const note = await createPdfTextNote(await fixture(), {
            page: 1, point: [250, 300], contents: 'standard note', color: [1, 0.5, 0],
            popupRect: [120, 200, 280, 300], open: true, anchor: 'block:Second paragraph', title: 'HTML++',
        });
        const [text, popup] = await annotations(note.bytes);
        expect(text.lookup(PDFName.of('Subtype'))).toBe(PDFName.of('Text'));
        expect(text.lookup(PDFName.of('Name'))).toBe(PDFName.of('Comment'));
        expect(numbers(text, 'C')).toEqual([1, 0.5, 0]);
        expect(text.lookup(PDFName.of('T'), PDFHexString).decodeText()).toBe('HTML++');
        expect(text.lookup(PDFName.of('Open'))?.toString()).toBe('true');
        expect(text.get(PDFName.of('Popup'))).toBeInstanceOf(PDFRef);
        expect(popup.lookup(PDFName.of('Subtype'))).toBe(PDFName.of('Popup'));
        expect(numbers(popup, 'Rect')).toEqual([120, 200, 280, 300]);
        expect(popup.lookup(PDFName.of('Open'))?.toString()).toBe('true');
        expect(popup.get(PDFName.of('Parent'))).toBeInstanceOf(PDFRef);
    });

    it('reads back notes with their color, card, collapsed state and anchor', async () => {
        const note = await createPdfTextNote(await fixture(), {
            page: 1, point: [250, 300], contents: 'read me', color: [0, 0, 1],
            popupRect: [10, 20, 110, 120], open: false, anchor: 'block:First',
        });
        expect(await readPdfNotes(note.bytes)).toEqual([{
            id: note.id, page: 1, kind: 'text', contents: 'read me', color: [0, 0, 1],
            rect: [242, 292, 258, 308], popupRect: [10, 20, 110, 120], open: false, anchor: 'block:First',
            popupId: expect.stringMatching(/^\d+R$/),
        }]);
    });

    it('treats a highlight comment as a linked note and gives it a card', async () => {
        const highlight = await createPdfHighlight(await fixture(), {
            page: 1, rect: [30, 290, 220, 305], quads: [30, 305, 220, 305, 30, 290, 220, 290],
            color: [1, 1, 0],
        });
        expect(await readPdfNotes(highlight.bytes)).toEqual([]);
        const linked = await updatePdfNote(highlight.bytes, highlight.id, {
            contents: 'linked text', popupRect: [30, 200, 200, 280], open: true,
        });
        expect(await readPdfNotes(linked)).toEqual([{
            id: highlight.id, page: 1, kind: 'highlight', contents: 'linked text', color: [1, 1, 0],
            rect: [30, 290, 220, 305], popupRect: [30, 200, 200, 280], open: true,
            popupId: expect.stringMatching(/^\d+R$/),
        }]);
        const removed = await deletePdfNote(linked, highlight.id);
        const remaining = await annotations(removed);
        expect(remaining).toHaveLength(1);
        expect(remaining[0].lookup(PDFName.of('Subtype'))).toBe(PDFName.of('Highlight'));
        expect(remaining[0].has(PDFName.of('Contents'))).toBe(false);
        expect(remaining[0].has(PDFName.of('Popup'))).toBe(false);
        expect(await readPdfNotes(removed)).toEqual([]);
    });

    it('moves, collapses, recolors and reanchors a note in one revision', async () => {
        const note = await createPdfTextNote(await fixture(), {
            page: 1, point: [250, 300], contents: 'move me', color: [1, 0, 0],
            popupRect: [10, 20, 110, 120], open: true, anchor: 'block:First',
        });
        const updated = await updatePdfNote(note.bytes, note.id, {
            popupRect: [40, 50, 140, 150], open: false, color: [0, 1, 0], anchor: 'block:Third', point: [260, 100],
        });
        const [record] = await readPdfNotes(updated);
        expect(record).toMatchObject({
            popupRect: [40, 50, 140, 150], open: false, color: [0, 1, 0], anchor: 'block:Third',
            rect: [252, 92, 268, 108], contents: 'move me',
        });
        const [text, popup] = await annotations(updated);
        expect(text.lookup(PDFName.of('Open'))?.toString()).toBe('false');
        expect(popup.lookup(PDFName.of('Open'))?.toString()).toBe('false');
    });

    it('refuses to recolor a highlight through the note update', async () => {
        const highlight = await createPdfHighlight(await fixture(), {
            page: 1, rect: [30, 290, 220, 305], quads: [30, 305, 220, 305, 30, 290, 220, 290],
            contents: 'linked', color: [1, 1, 0],
        });
        await expect(updatePdfNote(highlight.bytes, highlight.id, { color: [0, 0, 1] }))
            .rejects.toThrow(/recolor/i);
    });

    it('removes a note popup together with its annotation', async () => {
        const note = await createPdfTextNote(await fixture(), {
            page: 1, point: [250, 300], contents: 'gone', popupRect: [10, 20, 110, 120],
        });
        expect(await annotations(note.bytes)).toHaveLength(2);
        expect(await annotations(await deletePdfAnnotation(note.bytes, note.id))).toHaveLength(0);
        expect(await annotations(await deletePdfNote(note.bytes, note.id))).toHaveLength(0);
    });

    it('ignores foreign notes that carry their own appearance', async () => {
        const pdf = await PDFDocument.load(await fixture());
        const ref = pdf.context.register(pdf.context.obj({
            Type: 'Annot', Subtype: 'Text', Rect: [1, 1, 20, 20], Contents: PDFHexString.fromText('foreign'),
            AP: { N: pdf.context.register(pdf.context.formXObject([], { BBox: [0, 0, 19, 19] })) },
        }));
        pdf.getPage(0).node.addAnnot(ref);
        expect(await readPdfNotes(await pdf.save({ useObjectStreams: false }))).toEqual([]);
    });
});
