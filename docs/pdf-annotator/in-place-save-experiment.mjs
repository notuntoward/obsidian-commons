import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, open, readdir, readFile, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const dependencyDir = process.argv[2];
if (!dependencyDir) throw new Error('Pass the isolated comparison dependency directory.');
const require = createRequire(join(resolve(dependencyDir), 'package.json'));
const { PDFDocument } = require('@cantoo/pdf-lib');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
if (!['win32', 'darwin', 'linux'].includes(process.platform)) throw new Error(`Unsupported platform: ${process.platform}`);
const root = await mkdtemp(join(tmpdir(), 'pdf-in-place-feasibility-'));
const TEMP_PATTERN = /^\.paper\.pdf\.[0-9a-f]{12}\.annotator-tmp$/;

// Child process: the save path a desktop plugin would run.
function worker() {
    const { createHash, randomBytes } = require('node:crypto');
    const { once } = require('node:events');
    const { open, readFile, rename, unlink } = require('node:fs/promises');
    const { join } = require('node:path');
    const [dir, boundary] = process.argv.slice(1);
    const target = join(dir, 'paper.pdf');
    const temp = join(dir, `.paper.pdf.${randomBytes(6).toString('hex')}.annotator-tmp`);
    const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
    const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
    const pause = async (point) => {
        if (boundary !== point) return;
        const resume = once(process, 'message');
        process.send(point);
        await resume;
    };
    // Windows refuses to replace a file that any process holds open (EPERM).
    const replace = async () => {
        for (let attempt = 0; ; attempt++) {
            try {
                if (boundary === 'rename-failure') throw Object.assign(new Error('injected'), { code: 'EIO' });
                return await rename(temp, target);
            } catch (error) {
                if (!['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || attempt >= 10) throw error;
                await sleep(50);
            }
        }
    };
    async function plainOverwrite(next) {
        const file = await open(target, 'w');
        try {
            await file.writeFile(next.subarray(0, next.length >> 1));
            await file.sync();
            await pause('direct-mid-write');
            await file.writeFile(next.subarray(next.length >> 1));
        } finally { await file.close(); }
    }
    async function stagedSave(baseDigest, next) {
        let staged = false;
        try {
            const file = await open(temp, 'wx');
            staged = true;
            try {
                await file.writeFile(next.subarray(0, next.length >> 1));
                await file.sync();
                if (boundary === 'write-failure') throw new Error('injected partial write failure');
                await pause('mid-write');
                await file.writeFile(next.subarray(next.length >> 1));
                await file.sync();
            } finally { await file.close(); }
            if (!(await readFile(temp)).equals(next)) throw new Error('staged copy verification failed');
            await pause('before-check');
            if (digest(await readFile(target)) !== baseDigest) throw new Error('source changed');
            await pause('after-check');
            await replace();
            staged = false;
            await pause('after-rename');
        } catch (error) {
            if (staged) await unlink(temp).catch(() => {});
            throw error;
        }
    }
    async function run() {
        const base = await readFile(join(dir, 'base.pdf'));
        const next = await readFile(join(dir, 'prepared.pdf'));
        if (boundary === 'direct-mid-write') return plainOverwrite(next);
        return stagedSave(digest(base), next);
    }
    void run().then(() => process.disconnect(), (error) => {
        console.error(error.code ?? error.message);
        process.exitCode = 1;
        process.disconnect();
    });
}

// Startup recovery: only removes this writer's own temp files; never touches the PDF.
async function recover(dir, { base, prepared }) {
    const orphans = (await readdir(dir)).filter((name) => TEMP_PATTERN.test(name));
    for (const name of orphans) await unlink(join(dir, name));
    const current = await readFile(join(dir, 'paper.pdf'));
    const state = current.equals(base) ? 'unchanged' : current.equals(prepared) ? 'saved'
        : base.subarray(0, current.length).equals(current) || prepared.subarray(0, current.length).equals(current)
            ? 'truncated' : 'external';
    return { state, orphansRemoved: orphans.length };
}

async function runCase(name, { boundary, atPause, kill = false, error, original, base, prepared }) {
    const dir = join(root, name);
    await mkdir(dir);
    const path = (file) => join(dir, file);
    await writeFile(path('paper.pdf'), original, { flag: 'wx' });
    await writeFile(path('base.pdf'), base, { flag: 'wx' });
    await writeFile(path('prepared.pdf'), prepared, { flag: 'wx' });
    const child = spawn(process.execPath, ['--input-type=commonjs', '-e', `(${worker.toString()})();`, dir, boundary ?? ''],
        { stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
    let stderr = '';
    child.stderr.on('data', (data) => { stderr += data; });
    const done = once(child, 'close');
    const timeout = setTimeout(() => child.kill('SIGKILL'), 10000);
    let afterExit;
    try {
        if (kill || atPause) {
            const [message] = await Promise.race([
                once(child, 'message'),
                done.then(() => { throw new Error(`${name}: worker exited before its checkpoint: ${stderr}`); }),
            ]);
            assert.equal(message, boundary);
            if (atPause) afterExit = await atPause(path, done);
            if (kill) assert(child.kill('SIGKILL'));
            else child.send('resume');
        }
        const [code, signal] = await done;
        if (afterExit) await afterExit();
        assert.equal(signal, kill ? 'SIGKILL' : null, stderr);
        assert.equal(code, kill ? null : error ? 1 : 0, stderr);
        if (error) assert.equal(stderr.trim(), error);
        return dir;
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
const holdHandle = (releaseAfterMs) => async (path, done) => {
    const handle = await open(path('paper.pdf'), 'r');
    if (releaseAfterMs === undefined) return () => handle.close();
    setTimeout(() => void handle.close(), releaseAfterMs);
    return null;
};
const readContinuously = async (path, done) => {
    let finished = false;
    void done.then(() => { finished = true; });
    const seen = new Set();
    const loop = (async () => {
        while (!finished) {
            try { seen.add(digest(await readFile(path('paper.pdf')))); } catch (error) {
                if (!['EPERM', 'EBUSY', 'ENOENT'].includes(error.code)) throw error;
                seen.add(error.code);
            }
        }
    })();
    return async () => { await loop; return seen; };
};

try {
    const base = await newPdf('original fixture');
    const edited = await PDFDocument.load(base, { forIncrementalUpdate: true, updateMetadata: false });
    const ref = edited.context.register(edited.context.obj({
        Type: 'Annot', Subtype: 'Square', Rect: [10, 10, 20, 20], C: [1, 0, 0],
    }));
    edited.getPage(0).node.addAnnot(ref);
    const prepared = Buffer.from(await edited.save({ updateFieldAppearances: false }));
    assert(prepared.subarray(0, base.length).equals(base), 'Cantoo save must be an incremental append');
    const reopened = await PDFDocument.load(prepared, { updateMetadata: false });
    assert.equal(reopened.context.lookup(ref).get(reopened.context.obj('Subtype')).toString(), '/Square');
    const external = await newPdf('independent edit');
    let readerDigests;
    const cases = [
        { name: 'plain overwrite interrupted', boundary: 'direct-mid-write', kill: true, state: 'truncated' },
        { name: 'clean save', state: 'saved' },
        { name: 'interrupted mid-write', boundary: 'mid-write', kill: true, state: 'unchanged', orphans: 1 },
        { name: 'write failure', boundary: 'write-failure', error: 'injected partial write failure', state: 'unchanged' },
        { name: 'changed before save', original: external, error: 'source changed', state: 'external' },
        { name: 'changed while staging', boundary: 'before-check', error: 'source changed', state: 'external',
            atPause: (path) => writeFile(path('paper.pdf'), external) },
        { name: 'rename failure', boundary: 'rename-failure', error: 'EIO', state: 'unchanged' },
        { name: 'brief open handle', boundary: 'after-check', state: 'saved', atPause: holdHandle(150) },
        { name: 'persistent open handle', boundary: 'after-check',
            ...(process.platform === 'win32' ? { error: 'EPERM', state: 'unchanged' } : { state: 'saved' }),
            atPause: holdHandle() },
        { name: 'interrupted before rename', boundary: 'after-check', kill: true, state: 'unchanged', orphans: 1 },
        { name: 'interrupted after rename', boundary: 'after-rename', kill: true, state: 'saved' },
        { name: 'concurrent reader', boundary: 'after-check', state: 'saved',
            atPause: async (path, done) => { const finish = await readContinuously(path, done);
                return async () => { readerDigests = await finish(); }; } },
        // Known residual: a write landing between the final check and the rename is lost.
        { name: 'residual race after check', boundary: 'after-check', state: 'saved',
            atPause: (path) => writeFile(path('paper.pdf'), external) },
    ];
    for (const { name, state, orphans = 0, ...options } of cases) {
        const dir = await runCase(name, { base, prepared, original: base, ...options });
        assert.deepEqual(await recover(dir, { base, prepared }), { state, orphansRemoved: orphans }, name);
        assert.deepEqual((await readdir(dir)).filter((file) => TEMP_PATTERN.test(file)), [], name);
        if (state === 'external') assert.deepEqual(await readFile(join(dir, 'paper.pdf')), external, name);
        console.log(JSON.stringify({ case: name, state, orphansRemoved: orphans }));
    }
    const allowed = new Set([digest(base), digest(prepared), 'EPERM', 'EBUSY']);
    assert([...readerDigests].every((seen) => allowed.has(seen)), 'reader saw a partial file');
    assert(readerDigests.has(digest(prepared)), 'reader never saw the saved file');
    console.log(JSON.stringify({ concurrentReaderSaw: [...readerDigests].map((seen) =>
        seen === digest(base) ? 'base' : seen === digest(prepared) ? 'saved' : seen) }));
    console.log(JSON.stringify({ platform: process.platform, cases: cases.length, powerLossDurabilityTested: false }));
} finally {
    await rm(root, { recursive: true, force: true });
    await assert.rejects(stat(root), { code: 'ENOENT' });
}
