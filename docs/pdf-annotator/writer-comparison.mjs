import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const dependencyDir = process.argv[2];
if (!dependencyDir) throw new Error('Pass the absolute path of the isolated comparison dependency directory.');
const poppler = process.argv[3];
const require = createRequire(join(resolve(dependencyDir), 'package.json'));
for (const [name, expected] of Object.entries({
    '@cantoo/pdf-lib': '2.11.1',
    'pdf-lib': '1.17.1',
    '@libpdf/core': '0.5.4',
    mupdf: '1.28.6',
    '@embedpdf/engines': '2.15.1',
    '@embedpdf/pdfium': '2.15.1',
    '@embedpdf/models': '2.15.1',
    'pdfjs-dist': '5.4.54',
})) {
    let directory = dirname(require.resolve(name));
    for (;;) {
        const manifest = join(directory, 'package.json');
        if (existsSync(manifest)) {
            const pkg = JSON.parse(await readFile(manifest, 'utf8'));
            if (pkg.name === name) {
                assert.equal(pkg.version, expected, `Unexpected ${name} version`);
                break;
            }
        }
        const parent = dirname(directory);
        if (parent === directory) throw new Error(`Cannot find package manifest for ${name}`);
        directory = parent;
    }
}
const load = async (name) => {
    const module = await import(pathToFileURL(require.resolve(name)).href);
    return { ...module.default, ...module };
};

const cantoo = await load('@cantoo/pdf-lib');
const upstream = await load('pdf-lib');
const libpdf = await load('@libpdf/core');
const mupdf = await load('mupdf');
const { createPdfiumDirectEngine } = await load('@embedpdf/engines');
const { PdfAnnotationSubtype: subtype, PdfAnnotationBorderStyle: border } = await load('@embedpdf/models');
const { init: initPdfium } = await load('@embedpdf/pdfium');
const { getDocument } = await load('pdfjs-dist/legacy/build/pdf.mjs');
const wasm = await readFile(join(dirname(require.resolve('@embedpdf/pdfium')), 'pdfium.wasm'));
const standardFontDataUrl = `${join(dirname(dirname(dirname(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')))), 'standard_fonts')}${sep}/`;

const rect = (x, y, width, height) => ({ origin: { x, y }, size: { width, height } });
const bytesEqualPrefix = (output, input) => Buffer.from(output.subarray(0, input.length)).equals(Buffer.from(input));
const asArrayBuffer = (bytes) => Uint8Array.from(bytes).buffer;

async function observe(bytes) {
    const pdf = await getDocument({ data: Uint8Array.from(bytes), standardFontDataUrl }).promise;
    try {
        const annotations = await (await pdf.getPage(1)).getAnnotations();
        return annotations.map((a) => ({
            id: a.id,
            type: a.subtype,
            contents: a.contentsObj?.str,
            appearance: a.hasAppearance,
            color: a.color ? Array.from(a.color) : null,
        }));
    } finally {
        await pdf.destroy();
    }
}

function assertAdded(annotations) {
    assert.equal(annotations.find((a) => a.id === '7R')?.contents, 'existing edited');
    for (const [type, contents] of [['Highlight', 'highlight text'], ['Square', 'rectangle text'], ['Text', 'sticky note']]) {
        assert(annotations.some((a) => a.type === type && a.contents === contents), `${type} did not survive`);
    }
}

function assertEdited(annotations) {
    assert.equal(annotations.find((a) => a.id === '7R')?.contents, 'existing edited');
    for (const [type, contents] of [['Highlight', 'highlight edited'], ['Square', 'rectangle edited'], ['Text', 'note edited']]) {
        assert(annotations.some((a) => a.type === type && a.contents === contents), `${type} edit did not survive`);
    }
}

function assertDeleted(annotations) {
    assert(!annotations.some((a) => a.type === 'Highlight' || a.type === 'Square'));
    assert.equal(annotations.filter((a) => a.type === 'Text').length, 1);
    for (const contents of ['highlight edited', 'rectangle edited', 'note edited']) {
        assert(!annotations.some((a) => a.contents === contents), `${contents} was not deleted`);
    }
    assert.equal(annotations.find((a) => a.id === '7R')?.contents, 'existing edited');
}

async function baseline(useObjectStreams = false) {
    const pdf = await cantoo.PDFDocument.create();
    const page = pdf.addPage([300, 400]);
    page.drawText('Synthetic research fixture', { x: 25, y: 310, size: 12 });
    const ref = pdf.context.register(pdf.context.obj({
        Type: 'Annot', Subtype: 'Text', Rect: [30, 260, 50, 280],
        Contents: cantoo.PDFHexString.fromText('existing note'),
        NM: cantoo.PDFHexString.fromText('fixture-existing'),
    }));
    assert.equal(ref.objectNumber, 7);
    page.node.addAnnot(ref);
    return pdf.save({ useObjectStreams });
}

function newMarkupAppearance(context, bounds, color, fragments) {
    const [left, bottom, right, top] = bounds;
    const width = right - left;
    const height = top - bottom;
    const appearance = fragments
        ? context.formXObject([
            cantoo.setGraphicsState(cantoo.PDFName.of('HighlightBlend')),
            cantoo.setFillingRgbColor(...color),
            ...fragments.map(([x0, y0, x1, y1]) => cantoo.rectangle(x0 - left, y0 - bottom, x1 - x0, y1 - y0)),
            cantoo.fill(),
        ], { BBox: [0, 0, width, height], Resources: { ExtGState: { HighlightBlend: { BM: 'Multiply' } } } })
        : context.formXObject([
            cantoo.setStrokingRgbColor(...color), cantoo.setLineWidth(2),
            cantoo.rectangle(1, 1, width - 2, height - 2), cantoo.stroke(),
        ], { BBox: [0, 0, width, height], Resources: {} });
    return { N: context.register(appearance) };
}

async function lowLevel(library, input, incremental, explicitAppearances = false) {
    const pdf = await library.PDFDocument.load(input, incremental ? { forIncrementalUpdate: true } : {});
    const page = pdf.getPage(0);
    const context = pdf.context;
    context.lookup(page.node.Annots().asArray()[0]).set(library.PDFName.of('Contents'), library.PDFHexString.fromText('existing edited'));
    const add = (kind, extra) => {
        if (explicitAppearances && (kind === 'Highlight' || kind === 'Square')) {
            extra.AP = newMarkupAppearance(context, extra.Rect, extra.C, kind === 'Highlight' ? [extra.Rect] : undefined);
        }
        const ref = context.register(context.obj({ Type: 'Annot', Subtype: kind, ...extra }));
        page.node.addAnnot(ref);
    };
    add('Highlight', { Rect: [30, 290, 220, 305], QuadPoints: [30, 305, 220, 305, 30, 290, 220, 290], C: [1, 1, 0], Contents: library.PDFHexString.fromText('highlight text') });
    add('Square', { Rect: [35, 150, 155, 210], C: [1, 0, 0], Border: [0, 0, 2], Contents: library.PDFHexString.fromText('rectangle text') });
    add('Text', { Rect: [200, 150, 220, 170], Contents: library.PDFHexString.fromText('sticky note') });
    const output = await pdf.save();
    assertAdded(await observe(output));
    if (incremental) assert(bytesEqualPrefix(output, input), 'incremental save rewrote the input');
    const second = await library.PDFDocument.load(output, incremental ? { forIncrementalUpdate: true } : {});
    const page2 = second.getPage(0);
    const edits = new Map([['/Highlight', 'highlight edited'], ['/Square', 'rectangle edited']]);
    for (const ref of page2.node.Annots().asArray().slice(1)) {
        const annotation = second.context.lookup(ref);
        const type = annotation.get(library.PDFName.of('Subtype')).toString();
        annotation.set(library.PDFName.of('Contents'), library.PDFHexString.fromText(edits.get(type) ?? 'note edited'));
    }
    const edited = await second.save();
    if (incremental) assert(bytesEqualPrefix(edited, output), 'incremental edit rewrote the input');
    assertEdited(await observe(edited));
    const third = await library.PDFDocument.load(edited, incremental ? { forIncrementalUpdate: true } : {});
    const page3 = third.getPage(0);
    for (const ref of page3.node.Annots().asArray().slice(1)) page3.node.removeAnnot(ref);
    const deleted = await third.save();
    if (incremental) assert(bytesEqualPrefix(deleted, edited), 'incremental delete rewrote the input');
    assertDeleted(await observe(deleted));
    if (explicitAppearances) {
        const initial = await observe(output);
        const afterEdit = await observe(edited);
        assert(initial.filter((annotation) => ['Highlight', 'Square'].includes(annotation.type)).every((annotation) => annotation.appearance));
        assert.deepEqual(afterEdit.map(({ id }) => id), initial.map(({ id }) => id));
        assert.deepEqual(renderPixels(edited), renderPixels(output));
        assert.deepEqual(renderPixels(deleted), renderPixels(input));
        const square = regionPixels(output, squareBounds);
        const highlight = regionPixels(output, highlightBounds);
        assert(square.red > 100 && square.red < 1000 && highlight.yellow > 100);
        if (poppler) {
            const pixels = popplerPixels(output);
            assert.deepEqual(popplerPixels(edited), pixels);
            assert.deepEqual(popplerPixels(deleted), popplerPixels(input));
            assert(countRgb(pixels, squareBounds, (r, g, b) => r > 200 && g < 80 && b < 80) > 100);
            assert(countRgb(pixels, highlightBounds, (r, g, b) => r > 200 && g > 200 && b < 80) > 100);
        }
        console.log(JSON.stringify({ cantooOwnedAppearance: { created: output.length, edited: edited.length,
            deleted: deleted.length, square, highlight, poppler: Boolean(poppler) } }));
    }
    return output;
}

async function highLevel(input) {
    const pdf = await libpdf.PDF.load(input);
    const page = pdf.getPage(0);
    page.getAnnotations()[0].setContents('existing edited');
    page.addHighlightAnnotation({ rect: { x: 30, y: 290, width: 190, height: 15 }, color: libpdf.rgb(1, 1, 0), contents: 'highlight text' });
    page.addSquareAnnotation({ rect: { x: 35, y: 150, width: 120, height: 60 }, color: libpdf.rgb(1, 0, 0), borderWidth: 2, contents: 'rectangle text' });
    page.addTextAnnotation({ rect: { x: 200, y: 150, width: 20, height: 20 }, contents: 'sticky note' });
    const output = await pdf.save({ incremental: true });
    assert(bytesEqualPrefix(output, input));
    assertAdded(await observe(output));
    const pdf2 = await libpdf.PDF.load(output);
    const page2 = pdf2.getPage(0);
    const edits = new Map([['Highlight', 'highlight edited'], ['Square', 'rectangle edited']]);
    for (const annotation of page2.getAnnotations().slice(1)) {
        annotation.setContents(edits.get(annotation.type) ?? 'note edited');
    }
    const edited = await pdf2.save({ incremental: true });
    assert(bytesEqualPrefix(edited, output));
    assertEdited(await observe(edited));
    const pdf3 = await libpdf.PDF.load(edited);
    const page3 = pdf3.getPage(0);
    for (const annotation of page3.getAnnotations().slice(1)) page3.removeAnnotation(annotation);
    const deleted = await pdf3.save({ incremental: true });
    assert(bytesEqualPrefix(deleted, edited));
    assertDeleted(await observe(deleted));
    return output;
}

async function muPdf(input) {
    const doc = mupdf.Document.openDocument(input, 'application/pdf');
    let output;
    try {
        const pdf = doc.asPDF();
        assert(pdf.canBeSavedIncrementally());
        const page = pdf.loadPage(0);
        try {
            const existing = page.getAnnotations()[0];
            existing.setContents('existing edited');
            existing.update();
            const highlight = page.createAnnotation('Highlight');
            highlight.setQuadPoints([[30, 95, 220, 95, 30, 110, 220, 110]]);
            highlight.setColor([1, 1, 0]);
            highlight.setContents('highlight text');
            highlight.update();
            const square = page.createAnnotation('Square');
            square.setRect([35, 190, 155, 250]);
            square.setColor([1, 0, 0]);
            square.setBorderWidth(2);
            square.setContents('rectangle text');
            square.update();
            const note = page.createAnnotation('Text');
            note.setRect([200, 230, 220, 250]);
            note.setContents('sticky note');
            note.update();
            const saved = pdf.saveToBuffer('incremental');
            try { output = Uint8Array.from(saved.asUint8Array()); } finally { saved.destroy(); }
        } finally { page.destroy(); }
    } finally { doc.destroy(); }
    assert(bytesEqualPrefix(output, input));
    assertAdded(await observe(output));
    const doc2 = mupdf.Document.openDocument(output, 'application/pdf');
    let edited;
    try {
        const page = doc2.asPDF().loadPage(0);
        try {
            const edits = new Map([['Highlight', 'highlight edited'], ['Square', 'rectangle edited'], ['Text', 'note edited']]);
            for (const annotation of page.getAnnotations()) {
                if (annotation.getContents() === 'existing edited') continue;
                const contents = edits.get(annotation.getType());
                if (contents) {
                    annotation.setContents(contents);
                    annotation.update();
                }
            }
            const saved = doc2.asPDF().saveToBuffer('incremental');
            try { edited = Uint8Array.from(saved.asUint8Array()); } finally { saved.destroy(); }
        } finally { page.destroy(); }
    } finally { doc2.destroy(); }
    assert(bytesEqualPrefix(edited, output));
    assertEdited(await observe(edited));
    const doc3 = mupdf.Document.openDocument(edited, 'application/pdf');
    let deleted;
    try {
        const page = doc3.asPDF().loadPage(0);
        try {
            for (const annotation of page.getAnnotations().slice()) {
                if (['highlight edited', 'rectangle edited', 'note edited'].includes(annotation.getContents())) {
                    page.deleteAnnotation(annotation);
                }
            }
            const saved = doc3.asPDF().saveToBuffer('incremental');
            try { deleted = Uint8Array.from(saved.asUint8Array()); } finally { saved.destroy(); }
        } finally { page.destroy(); }
    } finally { doc3.destroy(); }
    assert(bytesEqualPrefix(deleted, edited));
    assertDeleted(await observe(deleted));
    return output;
}

async function pdfium(input) {
    const engine = await createPdfiumDirectEngine(`data:application/wasm;base64,${wasm.toString('base64')}`, { fontFallback: null });
    try {
        const doc = await engine.openDocumentBuffer({ id: 'fixture', content: asArrayBuffer(input) }).toPromise();
        try {
            const page = doc.pages[0];
            const [existing] = await engine.getPageAnnotations(doc, page).toPromise();
            assert(await engine.updatePageAnnotation(doc, page, { ...existing, contents: 'existing edited' }).toPromise());
            const shapes = [
                { id: 'highlight', type: subtype.HIGHLIGHT, pageIndex: 0, rect: rect(30, 95, 190, 15), segmentRects: [rect(30, 95, 190, 15)], strokeColor: '#FFFF00', opacity: 1, contents: 'highlight text' },
                { id: 'square', type: subtype.SQUARE, pageIndex: 0, rect: rect(35, 190, 120, 60), flags: [], color: '#FF0000', strokeColor: '#FF0000', strokeWidth: 2, strokeStyle: border.SOLID, opacity: 1, contents: 'rectangle text' },
                { id: 'note', type: subtype.TEXT, pageIndex: 0, rect: rect(200, 230, 20, 20), contents: 'sticky note' },
            ];
            for (const shape of shapes) assert(await engine.createPageAnnotation(doc, page, shape).toPromise());
            const output = new Uint8Array(await engine.saveAsCopy(doc).toPromise());
            assertAdded(await observe(output));
            const edits = new Map([[subtype.HIGHLIGHT, 'highlight edited'], [subtype.SQUARE, 'rectangle edited'], [subtype.TEXT, 'note edited']]);
            for (const annotation of await engine.getPageAnnotations(doc, page).toPromise()) {
                if (annotation.contents === 'existing edited') continue;
                const contents = edits.get(annotation.type);
                if (contents) assert(await engine.updatePageAnnotation(doc, page, { ...annotation, contents }).toPromise());
            }
            assertEdited(await observe(new Uint8Array(await engine.saveAsCopy(doc).toPromise())));
            for (const annotation of await engine.getPageAnnotations(doc, page).toPromise()) {
                if (['highlight edited', 'rectangle edited', 'note edited'].includes(annotation.contents)) {
                    assert(await engine.removePageAnnotation(doc, page, annotation).toPromise());
                }
            }
            assertDeleted(await observe(new Uint8Array(await engine.saveAsCopy(doc).toPromise())));
            return output;
        } finally { await engine.closeDocument(doc).toPromise(); }
    } finally { await engine.destroy().toPromise(); }
}

async function checkPdfiumCoreIncremental(input, xref) {
    const module = await initPdfium({ wasmBinary: asArrayBuffer(wasm) });
    module.PDFiumExt_Init();
    const { pdfium } = module;
    const { malloc, free } = pdfium.wasmExports;
    const withMemory = (size, operation) => {
        assert(size > 0);
        const ptr = malloc(size);
        assert(ptr, `Could not allocate ${size} PDFium bytes`);
        try { return operation(ptr); } finally { free(ptr); }
    };
    const withBytes = (bytes, operation) => withMemory(bytes.length, (ptr) => {
        pdfium.HEAPU8.set(bytes, ptr);
        return operation(ptr);
    });
    const withFloats = (values, operation) => withMemory(4 * values.length, (ptr) => {
        values.forEach((value, index) => pdfium.setValue(ptr + 4 * index, value, 'float'));
        return operation(ptr);
    });
    const setContents = (annot, contents) => withBytes(Buffer.from(`${contents}\0`, 'utf16le'), (ptr) => {
        assert(module.FPDFAnnot_SetStringValue(annot, 'Contents', ptr));
    });
    const saveIncrementally = (doc, original) => {
        const writer = module.PDFiumExt_OpenFileWriter();
        assert(writer);
        try {
            const incrementalSave = 1; // FPDF_INCREMENTAL in fpdf_save.h
            assert(module.FPDF_SaveAsCopy(doc, writer, incrementalSave));
            const size = module.PDFiumExt_GetFileWriterSize(writer);
            return withMemory(size, (ptr) => {
                assert.equal(module.PDFiumExt_GetFileWriterData(writer, ptr, size), size);
                const output = Uint8Array.from(pdfium.HEAPU8.subarray(ptr, ptr + size));
                requireIncremental(output, original, { requireAppend: true });
                return output;
            });
        } finally { module.PDFiumExt_CloseFileWriter(writer); }
    };
    const withDocument = (bytes, operation) => withBytes(bytes, (ptr) => {
        const doc = module.FPDF_LoadMemDocument(ptr, bytes.length, '');
        assert(doc, `PDFium open failed: ${module.FPDF_GetLastError()}`);
        try {
            const page = module.FPDF_LoadPage(doc, 0);
            assert(page);
            try { return operation(doc, page); } finally { module.FPDF_ClosePage(page); }
        } finally { module.FPDF_CloseDocument(doc); }
    });
    const withAnnotation = (annot, operation) => {
        assert(annot);
        try { operation(annot); } finally { module.FPDFPage_CloseAnnot(annot); }
    };
    const shapes = [
        { type: subtype.HIGHLIGHT, bounds: [30, 305, 220, 290], color: [255, 255, 0], contents: 'highlight text' },
        { type: subtype.SQUARE, bounds: [35, 210, 155, 150], color: [255, 0, 0], contents: 'rectangle text' },
        { type: subtype.TEXT, bounds: [200, 170, 220, 150], color: [255, 255, 0], contents: 'sticky note' },
    ];
    try {
        const created = withDocument(input, (doc, page) => {
            withAnnotation(module.FPDFPage_GetAnnot(page, 0), (annot) => setContents(annot, 'existing edited'));
            for (const { type, bounds, color, contents } of shapes) {
                withAnnotation(module.FPDFPage_CreateAnnot(page, type), (annot) => {
                    withFloats(bounds, (ptr) => assert(module.FPDFAnnot_SetRect(annot, ptr)));
                    setContents(annot, contents);
                    assert(module.FPDFAnnot_SetColor(annot, 0, ...color, 255));
                    if (type === subtype.HIGHLIGHT) {
                        const [left, top, right, bottom] = bounds;
                        withFloats([left, top, right, top, left, bottom, right, bottom],
                            (ptr) => assert(module.FPDFAnnot_AppendAttachmentPoints(annot, ptr)));
                    }
                    if (type === subtype.SQUARE) assert(module.FPDFAnnot_SetBorder(annot, 0, 0, 2));
                    assert(module.EPDFAnnot_GenerateAppearance(annot), `PDFium appearance failed for subtype ${type}`);
                });
            }
            return saveIncrementally(doc, input);
        });
        const initial = await observe(created);
        assertAdded(initial);
        assert(initial.filter((annot) => annot.id !== '7R').every((annot) => annot.appearance));
        await independentlyObserve('pdfium-incremental', created);
        const square = regionPixels(created, squareBounds);
        const highlight = regionPixels(created, highlightBounds);
        assert(square.red > 100 && highlight.yellow > 100);
        const edited = withDocument(created, (doc, page) => {
            for (const [index, contents] of ['highlight edited', 'rectangle edited', 'note edited'].entries()) {
                withAnnotation(module.FPDFPage_GetAnnot(page, index + 1), (annot) => {
                    assert.equal(module.FPDFAnnot_GetSubtype(annot), shapes[index].type);
                    assert(module.FPDFAnnot_HasKey(annot, 'AP'));
                    setContents(annot, contents);
                });
            }
            return saveIncrementally(doc, created);
        });
        const observed = await observe(edited);
        assertEdited(observed);
        assert.deepEqual(renderPixels(edited), renderPixels(created), 'Contents edits repainted the PDF');
        for (const type of ['Highlight', 'Square']) {
            assert.equal(observed.find((a) => a.type === type).id, initial.find((a) => a.type === type).id);
        }
        assert.equal(observed.find((a) => a.contents === 'note edited').id, initial.find((a) => a.contents === 'sticky note').id);
        const deleted = withDocument(edited, (doc, page) => {
            for (let index = module.FPDFPage_GetAnnotCount(page) - 1; index > 0; index--) {
                assert(module.FPDFPage_RemoveAnnot(page, index));
            }
            return saveIncrementally(doc, edited);
        });
        assertDeleted(await observe(deleted));
        assert.deepEqual(renderPixels(deleted), renderPixels(input));
        if (poppler) {
            const pixels = popplerPixels(created);
            assert.deepEqual(popplerPixels(edited), pixels, 'Poppler repainted contents edits');
            assert.deepEqual(popplerPixels(deleted), popplerPixels(input), 'Poppler still paints deleted annotations');
            const red = countRgb(pixels, squareBounds, (r, g, b) => r > 200 && g < 80 && b < 80);
            const yellow = countRgb(pixels, highlightBounds, (r, g, b) => r > 200 && g > 200 && b < 80);
            assert(red > 100 && yellow > 100, 'Poppler failed to paint the square or highlight');
            console.log(JSON.stringify({ poppler: { xref, squareRed: red, highlightYellow: yellow } }));
        }
        console.log(JSON.stringify({ pdfiumPublicIncremental: { xref, created: created.length, edited: edited.length,
            deleted: deleted.length, existingId: '7R', paintedContentsUnchanged: true, square, highlight } }));
    } finally { module.FPDF_DestroyLibrary(); }
}

async function independentlyObserve(name, input) {
    const doc = mupdf.Document.openDocument(input, 'application/pdf');
    try {
        const page = doc.loadPage(0);
        try {
            const annotations = page.getAnnotations().map((a) => ({ type: a.getType(), contents: a.getContents() }));
            for (const type of ['Highlight', 'Square', 'Text']) assert(annotations.some((a) => a.type === type), `${name}: missing ${type}`);
            assert(annotations.some((a) => a.contents === 'existing edited'));
        } finally { page.destroy(); }
    } finally { doc.destroy(); }
}

function regionPixels(input, bounds) {
    const doc = mupdf.Document.openDocument(input, 'application/pdf');
    try {
        const page = doc.loadPage(0);
        try {
            const pixmap = page.toPixmap(mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, false, true);
            try {
                const pixels = pixmap.getPixels();
                const width = pixmap.getWidth();
                const channels = pixels.length / (width * pixmap.getHeight());
                let red = 0;
                let blue = 0;
                let yellow = 0;
                for (let y = bounds.y0; y < bounds.y1; y++) {
                    for (let x = bounds.x0; x < bounds.x1; x++) {
                        const i = (y * width + x) * channels;
                        if (pixels[i] > 160 && pixels[i + 1] < 100 && pixels[i + 2] < 100) red++;
                        if (pixels[i + 2] > 160 && pixels[i] < 100 && pixels[i + 1] < 100) blue++;
                        if (pixels[i] > 180 && pixels[i + 1] > 180 && pixels[i + 2] < 150) yellow++;
                    }
                }
                return { red, blue, yellow };
            } finally { pixmap.destroy(); }
        } finally { page.destroy(); }
    } finally { doc.destroy(); }
}

const squareBounds = { x0: 35, y0: 190, x1: 155, y1: 250 };
const highlightBounds = { x0: 30, y0: 95, x1: 220, y1: 110 };

function popplerPixels(bytes) {
    const result = spawnSync(poppler, ['-r', '72', '-singlefile', '-'], {
        input: bytes, timeout: 10000, maxBuffer: 1024 * 1024,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr.toString());
    const header = Buffer.from('P6\n300 400\n255\n');
    assert(result.stdout.subarray(0, header.length).equals(header), 'Unexpected Poppler image geometry');
    const pixels = result.stdout.subarray(header.length);
    assert.equal(pixels.length, 300 * 400 * 3);
    return pixels;
}

function countRgb(pixels, { x0, y0, x1, y1 }, match) {
    let count = 0;
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const index = (y * 300 + x) * 3;
            if (match(pixels[index], pixels[index + 1], pixels[index + 2])) count++;
        }
    }
    return count;
}

async function checkExistingAppearance(input) {
    assert(regionPixels(input, squareBounds).red > 100);
    const low = await cantoo.PDFDocument.load(input, { forIncrementalUpdate: true });
    const page = low.getPage(0);
    const ref = page.node.Annots().asArray().find((item) => low.context.lookup(item).get(cantoo.PDFName.of('Subtype')).toString() === '/Square');
    assert(ref);
    const annotation = low.context.lookup(ref);
    const originalAppearance = annotation.get(cantoo.PDFName.of('AP')).toString();
    assert.throws(() => refuseExistingAppearance(annotation), /Existing appearance is unsupported/);
    assert.equal(annotation.get(cantoo.PDFName.of('AP')).toString(), originalAppearance);
    const color = annotation.lookup(cantoo.PDFName.of('C'));
    for (const [index, value] of [0, 0, 1].entries()) color.set(index, cantoo.PDFNumber.of(value));
    const lowOutput = await low.save();
    const lowPixels = regionPixels(lowOutput, squareBounds);

    const high = await libpdf.PDF.load(input);
    const square = high.getPage(0).getAnnotations().find((a) => a.type === 'Square');
    assert(square);
    square.setColor(libpdf.rgb(0, 0, 1));
    const highOutput = await high.save({ incremental: true });
    const highPixels = regionPixels(highOutput, squareBounds);

    for (const [output, pixels] of [[lowOutput, lowPixels], [highOutput, highPixels]]) {
        assert.deepEqual((await observe(output)).find((a) => a.type === 'Square')?.color, [0, 0, 255]);
        assert(pixels.red > 100 && pixels.blue === 0, 'expected old appearance to remain red');
    }

    const doc = mupdf.Document.openDocument(input, 'application/pdf');
    let updated;
    try {
        const pdf = doc.asPDF();
        const muPage = pdf.loadPage(0);
        try {
            const muSquare = muPage.getAnnotations().find((a) => a.getType() === 'Square');
            assert(muSquare);
            muSquare.setColor([0, 0, 1]);
            muSquare.update();
            const saved = pdf.saveToBuffer('incremental');
            try { updated = Uint8Array.from(saved.asUint8Array()); } finally { saved.destroy(); }
        } finally { muPage.destroy(); }
    } finally { doc.destroy(); }
    const muPixels = regionPixels(updated, squareBounds);
    assert(muPixels.blue > 100, 'updated MuPDF square should paint a blue border');
    console.log(JSON.stringify({ appearanceRecolor: { cantoo: lowPixels, libpdf: highPixels, mupdf: muPixels } }));
}

function refuseExistingAppearance(annotation) {
    if (annotation.has(cantoo.PDFName.of('AP'))) throw new Error('Existing appearance is unsupported');
}

async function checkHybridAppearance(input) {
    const engine = await createPdfiumDirectEngine(`data:application/wasm;base64,${wasm.toString('base64')}`, { fontFallback: null });
    try {
        const document = await engine.openDocumentBuffer({ id: 'hybrid-fixture', content: asArrayBuffer(input) }).toPromise();
        try {
            const page = document.pages[0];
            const square = (await engine.getPageAnnotations(document, page).toPromise()).find((annotation) => annotation.type === subtype.SQUARE);
            assert(square);
            assert(await engine.updatePageAnnotation(document, page, { ...square, strokeColor: '#0000FF' }, { regenerateAppearance: true }).toPromise());
            const updated = (await engine.getPageAnnotations(document, page).toPromise()).find((annotation) => annotation.type === subtype.SQUARE);
            assert(updated);
            const appearance = await engine.exportAnnotationAppearanceAsPdf(document, page, updated).toPromise();
            const pdf = await cantoo.PDFDocument.load(input, { forIncrementalUpdate: true, updateMetadata: false });
            const ref = pdf.getPage(0).node.Annots().asArray()
                .find((item) => pdf.context.lookup(item).get(cantoo.PDFName.of('Subtype')).toString() === '/Square');
            assert(ref);
            const annotation = pdf.context.lookup(ref);
            const originalRect = annotation.get(cantoo.PDFName.of('Rect')).toString();
            const originalContents = annotation.get(cantoo.PDFName.of('Contents')).toString();
            const interiorColor = annotation.get(cantoo.PDFName.of('IC'))?.toString() ?? null;
            const appearances = annotation.lookup(cantoo.PDFName.of('AP'));
            const oldRef = appearances.get(cantoo.PDFName.of('N'));
            const oldBytes = Buffer.from(pdf.context.lookup(oldRef).contents);
            const [embedded] = await pdf.embedPdf(appearance, [0]);
            await embedded.embed();
            annotation.set(cantoo.PDFName.of('C'), pdf.context.obj([0, 0, 1]));
            appearances.set(cantoo.PDFName.of('N'), embedded.ref);
            const output = await pdf.save({ updateFieldAppearances: false });
            requireIncremental(output, input);
            const loaded = await cantoo.PDFDocument.load(output, { updateMetadata: false });
            assert.deepEqual(Buffer.from(loaded.context.lookup(oldRef).contents), oldBytes);
            const savedAnnotation = loaded.context.lookup(ref);
            assert.equal(savedAnnotation.get(cantoo.PDFName.of('Rect')).toString(), originalRect);
            assert.equal(savedAnnotation.get(cantoo.PDFName.of('Contents')).toString(), originalContents);
            const annotations = await observe(output);
            const result = annotations.find((item) => item.type === 'Square');
            assert.equal(result?.id, `${ref.objectNumber}R`);
            assert.deepEqual(result?.color, [0, 0, 255]);
            assert.equal(annotations.find((item) => item.id === '7R')?.contents, 'existing edited');
            const pixels = regionPixels(output, squareBounds);
            assert(pixels.red > 100 && pixels.blue > 100);
            console.log(JSON.stringify({ hybridAppearance: { originalId: result.id, pixels, interiorColor } }));
        } finally { await engine.closeDocument(document).toPromise(); }
    } finally { await engine.destroy().toPromise(); }
}

function renderPixels(input) {
    const doc = mupdf.Document.openDocument(input, 'application/pdf');
    try {
        const page = doc.loadPage(0);
        try {
            const pixmap = page.toPixmap(mupdf.Matrix.identity, mupdf.ColorSpace.DeviceRGB, false, true);
            try {
                return { width: pixmap.getWidth(), height: pixmap.getHeight(), pixels: Uint8Array.from(pixmap.getPixels()) };
            } finally { pixmap.destroy(); }
        } finally { page.destroy(); }
    } finally { doc.destroy(); }
}

function colorMask(input, color) {
    const { width, height, pixels } = renderPixels(input);
    const channels = pixels.length / (width * height);
    const mask = [];
    for (let i = 0; i < pixels.length; i += channels) {
        if (color(pixels[i], pixels[i + 1], pixels[i + 2])) mask.push(i / channels);
    }
    return { width, height, mask };
}

async function checkAppearanceContentEdit(input) {
    const pdf = await cantoo.PDFDocument.load(input, { forIncrementalUpdate: true, updateMetadata: false });
    const ref = pdf.getPage(0).node.Annots().asArray()
        .find((item) => pdf.context.lookup(item).get(cantoo.PDFName.of('Subtype')).toString() === '/Square');
    assert(ref);
    const annotation = pdf.context.lookup(ref);
    const appearances = annotation.lookup(cantoo.PDFName.of('AP'));
    const appearanceRef = appearances.get(cantoo.PDFName.of('N'));
    const originalStream = Buffer.from(pdf.context.lookup(appearanceRef).contents);
    annotation.set(cantoo.PDFName.of('Contents'), cantoo.PDFHexString.fromText('updated square contents'));
    const output = await pdf.save({ updateFieldAppearances: false });
    requireIncremental(output, input);
    const loaded = await cantoo.PDFDocument.load(output, { updateMetadata: false });
    assert.equal(loaded.context.lookup(ref).lookup(cantoo.PDFName.of('AP')).get(cantoo.PDFName.of('N')).toString(), appearanceRef.toString());
    assert.deepEqual(Buffer.from(loaded.context.lookup(appearanceRef).contents), originalStream);
    const annotations = await observe(output);
    assert.equal(annotations.find((a) => a.type === 'Square')?.id, `${ref.objectNumber}R`);
    assert.equal(annotations.find((a) => a.type === 'Square')?.contents, 'updated square contents');
    assert.equal(annotations.find((a) => a.id === '7R')?.contents, 'existing edited');
    assert.deepEqual(renderPixels(output), renderPixels(input));
    console.log(JSON.stringify({ appearanceContentEdit: { id: `${ref.objectNumber}R`, appearanceAndRenderedPixelsUnchanged: true } }));
}

async function checkHybridRotatedHighlights() {
    const engine = await createPdfiumDirectEngine(`data:application/wasm;base64,${wasm.toString('base64')}`, { fontFallback: null });
    try {
        for (const rotation of [0, 90, 180, 270]) {
            const seed = await cantoo.PDFDocument.create();
            const seedPage = seed.addPage([300, 400]);
            seedPage.setCropBox(20, 40, 260, 320);
            seedPage.setRotation(cantoo.degrees(rotation));
            const noteRef = seed.context.register(seed.context.obj({
                Type: 'Annot', Subtype: 'Text', Rect: [30, 260, 50, 280],
                Contents: cantoo.PDFHexString.fromText('existing note'),
            }));
            seedPage.node.addAnnot(noteRef);
            const document = await engine.openDocumentBuffer({ id: `rotated-${rotation}`, content: asArrayBuffer(await seed.save()) }).toPromise();
            try {
                const page = document.pages[0];
                assert(await engine.createPageAnnotation(document, page, {
                    id: 'highlight', type: subtype.HIGHLIGHT, pageIndex: 0,
                    rect: rect(50, 60, 160, 35),
                    segmentRects: [rect(50, 60, 160, 12), rect(50, 83, 120, 12)],
                    strokeColor: '#FFFF00', opacity: 1, contents: 'two lines',
                }).toPromise());
                const input = new Uint8Array(await engine.saveAsCopy(document).toPromise());
                const highlight = (await engine.getPageAnnotations(document, page).toPromise()).find((a) => a.type === subtype.HIGHLIGHT);
                assert(highlight);
                assert(await engine.updatePageAnnotation(document, page, { ...highlight, strokeColor: '#0000FF' }, { regenerateAppearance: true }).toPromise());
                const updated = (await engine.getPageAnnotations(document, page).toPromise()).find((a) => a.type === subtype.HIGHLIGHT);
                const appearance = await engine.exportAnnotationAppearanceAsPdf(document, page, updated).toPromise();
                const pdf = await cantoo.PDFDocument.load(input, { forIncrementalUpdate: true, updateMetadata: false });
                const ref = pdf.getPage(0).node.Annots().asArray()
                    .find((item) => pdf.context.lookup(item).get(cantoo.PDFName.of('Subtype')).toString() === '/Highlight');
                assert(ref);
                const annotation = pdf.context.lookup(ref);
                const originalRect = annotation.get(cantoo.PDFName.of('Rect')).toString();
                const originalQuads = annotation.get(cantoo.PDFName.of('QuadPoints')).toString();
                const appearances = annotation.lookup(cantoo.PDFName.of('AP'));
                const oldRef = appearances.get(cantoo.PDFName.of('N'));
                const oldBytes = Buffer.from(pdf.context.lookup(oldRef).contents);
                const [embedded] = await pdf.embedPdf(appearance, [0]);
                await embedded.embed();
                annotation.set(cantoo.PDFName.of('C'), pdf.context.obj([0, 0, 1]));
                appearances.set(cantoo.PDFName.of('N'), embedded.ref);
                const output = await pdf.save({ updateFieldAppearances: false });
                requireIncremental(output, input);
                const loaded = await cantoo.PDFDocument.load(output, { updateMetadata: false });
                assert.deepEqual(Buffer.from(loaded.context.lookup(oldRef).contents), oldBytes);
                const result = loaded.context.lookup(ref);
                assert.equal(result.get(cantoo.PDFName.of('Rect')).toString(), originalRect);
                assert.equal(result.get(cantoo.PDFName.of('QuadPoints')).toString(), originalQuads);
                const annotations = await observe(output);
                assert.equal(annotations.find((a) => a.type === 'Highlight')?.id, `${ref.objectNumber}R`);
                assert.equal(annotations.find((a) => a.type === 'Highlight')?.contents, 'two lines');
                assert.equal(annotations.find((a) => a.id === `${noteRef.objectNumber}R`)?.contents, 'existing note');
                const yellow = colorMask(input, (r, g, b) => r > 180 && g > 180 && b < 150);
                const blue = colorMask(output, (r, g, b) => b > 160 && r < 100 && g < 100);
                assert(yellow.mask.length > 100);
                assert.deepEqual(blue, yellow, `hybrid highlight pixels moved at ${rotation} degrees`);
                console.log(JSON.stringify({ hybridHighlight: { rotation, coloredPixels: blue.mask.length, id: `${ref.objectNumber}R` } }));
            } finally { await engine.closeDocument(document).toPromise(); }
        }
    } finally { await engine.destroy().toPromise(); }
}

async function checkHybridCustomAppearance(input) {
    const seed = await cantoo.PDFDocument.load(input, { forIncrementalUpdate: true, updateMetadata: false });
    const squareRef = seed.getPage(0).node.Annots().asArray()
        .find((item) => seed.context.lookup(item).get(cantoo.PDFName.of('Subtype')).toString() === '/Square');
    assert(squareRef);
    const seedSquare = seed.context.lookup(squareRef);
    const custom = seed.context.register(seed.context.flateStream(
        '1 0 0 rg 0 0 120 60 re f 0 1 0 rg 10 10 20 20 re f',
        { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 120, 60], Resources: {} },
    ));
    seedSquare.lookup(cantoo.PDFName.of('AP')).set(cantoo.PDFName.of('N'), custom);
    const original = await seed.save({ updateFieldAppearances: false });
    const green = (r, g, b) => g > 160 && r < 100 && b < 100;
    const before = colorMask(original, green);
    assert(before.mask.length > 100, 'custom appearance must visibly include its green mark');
    const engine = await createPdfiumDirectEngine(`data:application/wasm;base64,${wasm.toString('base64')}`, { fontFallback: null });
    try {
        const document = await engine.openDocumentBuffer({ id: 'custom-appearance', content: asArrayBuffer(original) }).toPromise();
        try {
            const page = document.pages[0];
            const square = (await engine.getPageAnnotations(document, page).toPromise()).find((a) => a.type === subtype.SQUARE);
            assert(square);
            assert(await engine.updatePageAnnotation(document, page, { ...square, strokeColor: '#0000FF' }, { regenerateAppearance: true }).toPromise());
            const updated = (await engine.getPageAnnotations(document, page).toPromise()).find((a) => a.type === subtype.SQUARE);
            const appearance = await engine.exportAnnotationAppearanceAsPdf(document, page, updated).toPromise();
            const pdf = await cantoo.PDFDocument.load(original, { forIncrementalUpdate: true, updateMetadata: false });
            const annotation = pdf.context.lookup(squareRef);
            const [embedded] = await pdf.embedPdf(appearance, [0]);
            await embedded.embed();
            annotation.set(cantoo.PDFName.of('C'), pdf.context.obj([0, 0, 1]));
            annotation.lookup(cantoo.PDFName.of('AP')).set(cantoo.PDFName.of('N'), embedded.ref);
            const output = await pdf.save({ updateFieldAppearances: false });
            requireIncremental(output, original);
            const after = colorMask(output, green);
            assert.equal(after.mask.length, 0, 'regeneration should expose loss of this custom mark');
            const loaded = await cantoo.PDFDocument.load(output, { updateMetadata: false });
            assert.deepEqual(Buffer.from(loaded.context.lookup(custom).contents), Buffer.from(seed.context.lookup(custom).contents));
            console.log(JSON.stringify({ customAppearanceLoss: { greenPixelsBefore: before.mask.length, greenPixelsAfter: after.mask.length, oldStreamStillReachable: true } }));
        } finally { await engine.closeDocument(document).toPromise(); }
    } finally { await engine.destroy().toPromise(); }
}

async function checkRotatedMultiline() {
    const quads = [50, 312, 200, 312, 50, 300, 200, 300, 50, 292, 170, 292, 50, 280, 170, 280];
    for (const rotation of [0, 90, 180, 270]) {
        const pdf = await cantoo.PDFDocument.create();
        const page = pdf.addPage([300, 400]);
        page.setCropBox(20, 40, 260, 320);
        page.setRotation(cantoo.degrees(rotation));
        page.drawText('First fixture line', { x: 55, y: 302, size: 10 });
        page.drawText('Second line', { x: 55, y: 282, size: 10 });
        const original = await pdf.save({ useObjectStreams: false });
        const opened = await cantoo.PDFDocument.load(original, { forIncrementalUpdate: true });
        const bounds = [50, 280, 200, 312];
        const fragments = [[50, 300, 200, 312], [50, 280, 170, 292]];
        opened.getPage(0).node.addAnnot(opened.context.register(opened.context.obj({
            Type: 'Annot', Subtype: 'Highlight', Rect: bounds, QuadPoints: quads, C: [1, 1, 0],
            AP: newMarkupAppearance(opened.context, bounds, [1, 1, 0], fragments),
            Contents: cantoo.PDFHexString.fromText('rotated multiline'),
        })));
        const saved = await opened.save({ updateFieldAppearances: false });
        requireIncremental(saved, original, { requireAppend: true });
        const reader = await getDocument({ data: Uint8Array.from(saved), standardFontDataUrl }).promise;
        let boxes;
        try {
            const readerPage = await reader.getPage(1);
            const viewport = readerPage.getViewport({ scale: 1 });
            const annotations = await readerPage.getAnnotations();
            const highlight = annotations.find((annotation) => annotation.subtype === 'Highlight');
            assert(highlight?.hasAppearance);
            assert.deepEqual(Array.from(highlight.quadPoints), quads);
            assert.equal(readerPage.rotate, rotation);
            boxes = fragments.map((rect) => {
                const [x0, y0, x1, y1] = viewport.convertToViewportRectangle(rect);
                return { x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) };
            });
        } finally { await reader.destroy(); }
        const [box1, box2] = boxes;
        const first = regionPixels(saved, box1);
        const second = regionPixels(saved, box2);
        const cx = Math.floor((box1.x0 + box1.x1 + box2.x0 + box2.x1) / 4);
        const cy = Math.floor((box1.y0 + box1.y1 + box2.y0 + box2.y1) / 4);
        const gap = regionPixels(saved, { x0: cx - 2, y0: cy - 2, x1: cx + 2, y1: cy + 2 });
        assert(first.yellow > 100 && second.yellow > 100 && gap.yellow === 0);
        const black = (r, g, b) => r < 40 && g < 40 && b < 40;
        const originalInk = colorMask(original, black);
        assert(originalInk.mask.length > 0);
        assert.deepEqual(colorMask(saved, black), originalInk, 'highlight obscured the underlying text');
        console.log(JSON.stringify({ rotatedMultiline: { rotation, cropBox: [20, 40, 280, 360], first, second, gap } }));
    }
}

async function disposablePreflight(bytes) {
    const inspection = mupdf.Document.openDocument(bytes, 'application/pdf');
    try {
        if (inspection.needsPassword()) throw new Error('Password-protected PDF is unsupported');
        const pdf = inspection.asPDF();
        if (pdf.wasRepaired()) throw new Error('Repaired PDF is unsupported');
        if (!pdf.canBeSavedIncrementally()) throw new Error('PDF cannot be saved incrementally');
    } finally { inspection.destroy(); }
    const pdf = await cantoo.PDFDocument.load(bytes, { forIncrementalUpdate: true, throwOnInvalidObject: true, preserveXFA: true, updateMetadata: false });
    const name = cantoo.PDFName.of;
    for (const key of ['AcroForm', 'Perms', 'DSS']) {
        if (pdf.catalog.has(name(key))) throw new Error(`PDF catalog /${key} is unsupported`);
    }
    for (const [, object] of pdf.context.enumerateIndirectObjects()) {
        if (object instanceof cantoo.PDFDict && (
            [name('Sig'), name('DocTimeStamp')].includes(object.get(name('Type'))) ||
            object.has(name('ByteRange'))
        )) {
            throw new Error('PDF signature-like object is unsupported');
        }
    }
    return pdf;
}

function requireIncremental(output, input, { requireAppend = false } = {}) {
    if (!bytesEqualPrefix(output, input)) throw new Error('Full rewrite is unsupported');
    if (requireAppend && output.length === input.length) throw new Error('No incremental revision was saved');
}

async function checkUnsupportedDocumentSignals() {
    const encrypted = await cantoo.PDFDocument.create();
    encrypted.addPage();
    encrypted.encrypt({ userPassword: 'synthetic-user', ownerPassword: 'synthetic-owner' });
    const encryptedBytes = await encrypted.save();
    await assert.rejects(cantoo.PDFDocument.load(encryptedBytes), /encrypted/i);
    await assert.rejects(disposablePreflight(encryptedBytes), /password|encrypted/i);
    const decrypted = await cantoo.PDFDocument.load(encryptedBytes, { password: 'synthetic-user' });
    assert.equal(decrypted.isEncrypted, false);

    const emptyPassword = await cantoo.PDFDocument.create();
    emptyPassword.addPage();
    emptyPassword.encrypt({ ownerPassword: 'synthetic-owner' });
    await assert.rejects(disposablePreflight(await emptyPassword.save()), /encrypted|invalid object/i);

    const pdf = await cantoo.PDFDocument.create();
    pdf.addPage();
    const signature = pdf.context.register(pdf.context.obj({
        Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached',
        ByteRange: [0, 1, 2, 3], Contents: cantoo.PDFHexString.fromText('not-a-real-signature'),
    }));
    const field = pdf.context.register(pdf.context.obj({
        FT: 'Sig', T: cantoo.PDFHexString.fromText('synthetic-signature-field'), V: signature,
    }));
    pdf.catalog.set(cantoo.PDFName.of('AcroForm'), pdf.context.obj({ Fields: [field], SigFlags: 3 }));
    const bytes = await pdf.save({ useObjectStreams: false });
    const loaded = await cantoo.PDFDocument.load(bytes, { forIncrementalUpdate: true });
    assert(loaded.getForm().getFields().some((item) => item instanceof cantoo.PDFSignature));
    await assert.rejects(disposablePreflight(bytes), /\/AcroForm is unsupported/);
    assert(bytesEqualPrefix(await loaded.save(), bytes));
    const damaged = bytes.subarray(0, bytes.length - 100);
    const lenient = await cantoo.PDFDocument.load(damaged, { forIncrementalUpdate: true, throwOnInvalidObject: true });
    assert.equal(lenient.getPageCount(), 1);
    const repaired = mupdf.Document.openDocument(damaged, 'application/pdf');
    try {
        assert(repaired.asPDF().wasRepaired());
        assert.equal(repaired.asPDF().canBeSavedIncrementally(), false);
    } finally { repaired.destroy(); }
    await assert.rejects(disposablePreflight(damaged), /Repaired PDF is unsupported/);
    const xfaPdf = await cantoo.PDFDocument.create();
    xfaPdf.addPage();
    xfaPdf.catalog.set(cantoo.PDFName.of('AcroForm'), xfaPdf.context.obj({ Fields: [], XFA: cantoo.PDFHexString.fromText('synthetic-xfa') }));
    await assert.rejects(disposablePreflight(await xfaPdf.save({ useObjectStreams: false })), /\/AcroForm is unsupported/);

    for (const key of ['AcroForm', 'Perms', 'DSS']) {
        const unusual = await cantoo.PDFDocument.create();
        unusual.addPage();
        unusual.catalog.set(cantoo.PDFName.of(key), unusual.context.obj({}));
        await assert.rejects(disposablePreflight(await unusual.save()), new RegExp(`/${key} is unsupported`));
    }
    const timestamped = await cantoo.PDFDocument.create();
    timestamped.addPage();
    timestamped.context.register(timestamped.context.obj({ Type: 'DocTimeStamp' }));
    await assert.rejects(disposablePreflight(await timestamped.save()), /signature-like object is unsupported/);
    console.log(JSON.stringify({
        unsupportedDocumentSignals: {
            lockedWithoutPassword: true, decryptedReportsEncrypted: decrypted.isEncrypted,
            fakeSignatureFieldRecognizedButSaved: true, truncatedCantooLoaded: true,
            truncatedMuPdfRepairedAndCannotIncrement: true, formPermissionDssAndTimestampRefused: true,
        },
    }));
}

const input = await baseline();
const safeFixture = await disposablePreflight(input);
assert.equal(safeFixture.catalog.AcroForm(), undefined);
const originalModified = safeFixture.getModificationDate()?.getTime();
const safeFixtureSaved = await safeFixture.save({ updateFieldAppearances: false });
requireIncremental(safeFixtureSaved, input);
const checkedFixture = await cantoo.PDFDocument.load(safeFixtureSaved, { updateMetadata: false });
assert.equal(checkedFixture.catalog.AcroForm(), undefined);
assert.equal(checkedFixture.getModificationDate()?.getTime(), originalModified);
const outputs = {
    cantoo: await lowLevel(cantoo, input, true),
    upstream: await lowLevel(upstream, input, false),
    libpdf: await highLevel(input),
    mupdf: await muPdf(input),
    pdfium: await pdfium(input),
};
const simpleFixture = await cantoo.PDFDocument.load(outputs.cantoo, { forIncrementalUpdate: true });
const simpleSquare = simpleFixture.getPage(0).node.Annots().asArray()
    .map((ref) => simpleFixture.context.lookup(ref))
    .find((annotation) => annotation.get(cantoo.PDFName.of('Subtype')).toString() === '/Square');
assert(simpleSquare);
refuseExistingAppearance(simpleSquare);
assert.throws(() => requireIncremental(outputs.upstream, input), /Full rewrite is unsupported/);
assert.throws(() => requireIncremental(outputs.pdfium, input), /Full rewrite is unsupported/);
for (const [name, output] of Object.entries(outputs)) {
    await independentlyObserve(name, output);
    const square = regionPixels(output, squareBounds);
    const highlight = regionPixels(output, highlightBounds);
    assert(square.red > 100, `${name}: square did not paint red`);
    assert(highlight.yellow > 100, `${name}: highlight did not paint yellow`);
    console.log(JSON.stringify({ name, inputBytes: input.length, outputBytes: output.length, inputPrefixPreserved: bytesEqualPrefix(output, input), square, highlight, annotations: await observe(output) }));
}
await checkExistingAppearance(outputs.pdfium);
await lowLevel(cantoo, input, true, true);
await checkPdfiumCoreIncremental(input, 'table');
await checkPdfiumCoreIncremental(await baseline(true), 'stream');
await checkHybridAppearance(outputs.pdfium);
await checkAppearanceContentEdit(outputs.pdfium);
await checkHybridRotatedHighlights();
await checkHybridCustomAppearance(outputs.pdfium);
await checkRotatedMultiline();
await checkUnsupportedDocumentSignals();
