import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const dependencyDir = process.argv[2];
if (!dependencyDir) throw new Error('Pass the isolated comparison dependency directory.');
const require = createRequire(join(resolve(dependencyDir), 'package.json'));
const { PDFDocument } = require('@cantoo/pdf-lib');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const root = await mkdtemp(join(tmpdir(), 'pdf-export-feasibility-'));

function worker() {
    const { createHash } = require('node:crypto');
    const { once } = require('node:events');
    const { link, open, readFile } = require('node:fs/promises');
    const { join } = require('node:path');
    const [dir, boundary] = process.argv.slice(1);
    const path = (file) => join(dir, file);
    const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
    const pause = async (point) => {
        if (boundary !== point) return;
        const resume = once(process, 'message');
        process.send(point);
        await resume;
    };
    const durableStage = async (name, write) => {
        const file = await open(path(name), 'wx');
        try {
            await write(file);
            await file.sync();
        } finally { await file.close(); }
    };
    async function run() {
        const base = await readFile(path('base.pdf'));
        const expected = await readFile(path('prepared.pdf'));
        await durableStage('candidate.partial', async (file) => {
            const midpoint = expected.length >> 1;
            await file.writeFile(expected.subarray(0, midpoint));
            await file.sync();
            if (boundary === 'write-failure') throw new Error('injected partial write failure');
            await pause('mid-write');
            await file.writeFile(expected.subarray(midpoint));
        });
        const candidate = await readFile(path('candidate.partial'));
        if (!candidate.equals(expected) || candidate.length <= base.length ||
            !candidate.subarray(0, base.length).equals(base)) throw new Error('candidate verification failed');
        await durableStage('receipt.json', (file) => file.writeFile(JSON.stringify({
            base: digest(base), candidate: digest(candidate),
        })));
        if (digest(await readFile(path('original.pdf'))) !== digest(base)) throw new Error('source changed before export');
        await pause('before-publish');
        if (boundary === 'unsupported-link') throw new Error('injected unsupported hard link');
        await link(path('candidate.partial'), path('export.pdf'));
        await pause('after-publish');
    }
    void run().then(() => process.disconnect(), (error) => {
        console.error(error.code ?? error.message);
        process.exitCode = 1;
        process.disconnect();
    });
}

async function optionalRead(file) {
    try { return await readFile(file); } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return null;
    }
}

async function recover(dir) {
    const receiptBytes = await optionalRead(join(dir, 'receipt.json'));
    const output = await optionalRead(join(dir, 'export.pdf'));
    if (!receiptBytes) return output ? 'output-conflict' : 'unverified';
    const receipt = JSON.parse(receiptBytes);
    if (!output) return 'not-published';
    return digest(output) === receipt.candidate ? 'published' : 'output-conflict';
}

async function runCase(name, { boundary, atPause, kill = false, error, recovery, original, base, prepared }) {
    const dir = join(root, name);
    await mkdir(dir);
    const path = (file) => join(dir, file);
    await writeFile(path('original.pdf'), original, { flag: 'wx' });
    await writeFile(path('base.pdf'), base, { flag: 'wx' });
    await writeFile(path('prepared.pdf'), prepared, { flag: 'wx' });
    const child = spawn(process.execPath, ['--input-type=commonjs', '-e', `(${worker.toString()})();`, dir, boundary ?? ''],
        { stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    const done = once(child, 'close');
    const timeout = setTimeout(() => child.kill('SIGKILL'), 5000);
    try {
        if (kill || atPause) {
            const [message] = await Promise.race([
                once(child, 'message'),
                done.then(() => { throw new Error(`${name}: worker exited before its checkpoint: ${stderr}`); }),
            ]);
            assert.equal(message, boundary);
            if (atPause) await atPause(path);
            if (kill) assert(child.kill('SIGKILL'));
            else child.send('resume');
        }
        const [code, signal] = await done;
        assert.equal(signal, kill ? 'SIGKILL' : null, stderr);
        assert.equal(code, kill ? null : error ? 1 : 0, stderr);
        if (error) assert.equal(stderr.trim(), error);
        assert.equal(await recover(dir), recovery);
        return path;
    } finally {
        clearTimeout(timeout);
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        await done;
    }
}

const newPdf = async (label) => {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]).drawText(label);
    return Buffer.from(await pdf.save({ useObjectStreams: false }));
};
try {
    const base = await newPdf('original fixture');
    const edited = await PDFDocument.load(base, { forIncrementalUpdate: true, updateMetadata: false });
    const ref = edited.context.register(edited.context.obj({
        Type: 'Annot', Subtype: 'Square', Rect: [10, 10, 20, 20], C: [1, 0, 0],
    }));
    edited.getPage(0).node.addAnnot(ref);
    const prepared = Buffer.from(await edited.save({ updateFieldAppearances: false }));
    const reopened = await PDFDocument.load(prepared, { updateMetadata: false });
    assert.equal(reopened.context.lookup(ref).get(reopened.context.obj('Subtype')).toString(), '/Square');
    const external = await newPdf('independent edit');
    const cases = [
        { name: 'partial interrupted', boundary: 'mid-write', kill: true, recovery: 'unverified', partial: true },
        { name: 'partial failed', boundary: 'write-failure', error: 'injected partial write failure', recovery: 'unverified', partial: true },
        { name: 'early source conflict', original: external, error: 'source changed before export', recovery: 'not-published' },
        { name: 'unsupported filesystem', boundary: 'unsupported-link', error: 'injected unsupported hard link', recovery: 'not-published' },
        { name: 'ready interrupted', boundary: 'before-publish', kill: true, recovery: 'not-published' },
        { name: 'late source change', boundary: 'before-publish', recovery: 'published',
            atPause: (path) => writeFile(path('original.pdf'), external) },
        { name: 'destination race', boundary: 'before-publish', error: 'EEXIST', recovery: 'output-conflict',
            atPause: (path) => writeFile(path('export.pdf'), external, { flag: 'wx' }) },
        { name: 'published interrupted', boundary: 'after-publish', kill: true, recovery: 'published' },
    ];
    for (const { name, partial, ...options } of cases) {
        const path = await runCase(name, { base, prepared, original: base, ...options });
        assert.deepEqual(await readFile(path('original.pdf')), options.original ?? (name === 'late source change' ? external : base));
        const output = await optionalRead(path('export.pdf'));
        const expected = options.recovery === 'published' ? prepared : options.recovery === 'output-conflict' ? external : null;
        assert.deepEqual(output, expected);
        if (partial) assert.deepEqual(await readFile(path('candidate.partial')), prepared.subarray(0, prepared.length >> 1));
        else assert.deepEqual(JSON.parse(await readFile(path('receipt.json'))), { base: digest(base), candidate: digest(prepared) });
        if (name === 'published interrupted') {
            await writeFile(path('export.pdf'), external);
            assert.equal(await recover(path('')), 'output-conflict');
            assert.deepEqual(await readFile(path('export.pdf')), external);
        }
        console.log(JSON.stringify({ case: name, recovery: options.recovery, sourceUnwrittenByExporter: true }));
    }
    console.log(JSON.stringify({ platform: process.platform, cases: cases.length, powerLossDurabilityTested: false }));
} finally {
    await rm(root, { recursive: true, force: true });
    await assert.rejects(stat(root), { code: 'ENOENT' });
}
