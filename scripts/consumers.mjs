#!/usr/bin/env node
// Consumer management for commons. No dependencies. See docs/MIGRATING.md.
//
//   node scripts/consumers.mjs status                     table of every consumer
//   node scripts/consumers.mjs use-local <name|all>       dependency -> file:../obsidian-commons, npm install
//   node scripts/consumers.mjs use-tag <name|all> <tag>   dependency -> git tag, npm install
//   node scripts/consumers.mjs check <name|all>           run the consumer's check command (local mode only)
//
// "use-local" is the working mode during migration: edits to commons show up in
// the consumer immediately. A consumer in local mode must NOT be released; the
// release gate (`status` prints LOCAL) catches that.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const GIT_URL = 'github:notuntoward/obsidian-commons';
const config = JSON.parse(readFileSync(path.join(root, 'scripts', 'consumers.json'), 'utf8'));

function consumerDir(c) {
    return path.resolve(root, c.path);
}

function readJson(file) {
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

function describe(c) {
    const dir = consumerDir(c);
    if (!existsSync(dir)) return { name: c.name, state: 'MISSING' };
    const pkg = readJson(path.join(dir, 'package.json'));
    const manifest = readJson(path.join(dir, 'manifest.json'));
    const spec = pkg?.dependencies?.commons ?? pkg?.devDependencies?.commons ?? null;
    let dirty = '?';
    try {
        dirty = execSync('git status --porcelain', { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] })
            .toString()
            .trim()
            ? 'dirty'
            : 'clean';
    } catch {
        dirty = 'no-git';
    }
    const state = spec === null ? 'not-migrated' : spec.startsWith('file:') ? 'LOCAL' : spec;
    return {
        name: c.name,
        phase: c.phase,
        commons: state,
        obsidianDep: pkg?.devDependencies?.obsidian ?? '-',
        minApp: manifest?.minAppVersion ?? '-',
        git: dirty,
    };
}

function select(arg) {
    const list = arg === 'all' ? config.consumers : config.consumers.filter((c) => c.name === arg);
    if (list.length === 0) throw new Error(`No consumer named "${arg}". Names: ${config.consumers.map((c) => c.name).join(', ')}`);
    return list;
}

function setDependency(c, spec) {
    const dir = consumerDir(c);
    const file = path.join(dir, 'package.json');
    const pkg = readJson(file);
    const section = pkg.dependencies?.commons !== undefined ? 'dependencies' : 'devDependencies';
    pkg[section] = { ...(pkg[section] ?? {}), commons: spec };
    const sorted = Object.fromEntries(Object.entries(pkg[section]).sort(([a], [b]) => a.localeCompare(b)));
    pkg[section] = sorted;
    writeFileSync(file, JSON.stringify(pkg, null, 2).replace(/\n/g, '\n') + '\n');
    console.log(`${c.name}: commons -> ${spec}; running npm install (not npm ci)`);
    // npm install, never npm ci: ci re-links native binaries and can fail with EPERM on Windows.
    execSync('npm install --no-audit --no-fund', { cwd: dir, stdio: 'inherit' });
}

const [cmd, target, extra] = process.argv.slice(2);

switch (cmd) {
    case 'status': {
        const rows = config.consumers.map(describe);
        console.table(rows);
        const local = rows.filter((r) => r.commons === 'LOCAL');
        if (local.length) console.log(`LOCAL mode (not releasable): ${local.map((r) => r.name).join(', ')}`);
        break;
    }
    case 'use-local':
        for (const c of select(target)) setDependency(c, 'file:../obsidian-commons');
        break;
    case 'use-tag':
        if (!extra) throw new Error('usage: use-tag <name|all> <tag>   e.g. use-tag all v0.2.0');
        for (const c of select(target)) setDependency(c, `${GIT_URL}#${extra}`);
        break;
    case 'check':
        for (const c of select(target)) {
            console.log(`\n=== ${c.name}: ${c.check}`);
            try {
                execSync(c.check, { cwd: consumerDir(c), stdio: 'inherit' });
                console.log(`=== ${c.name}: PASS`);
            } catch {
                console.log(`=== ${c.name}: FAIL`);
                process.exitCode = 1;
            }
        }
        break;
    default:
        console.log('usage: consumers.mjs status | use-local <name|all> | use-tag <name|all> <tag> | check <name|all>');
}
