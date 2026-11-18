#!/usr/bin/env node
// Maintenance inventory operations for commons and its integration peers. No dependencies. See docs/MIGRATING.md.
//
//   node scripts/consumers.mjs status                     table of every maintenance inventory entry
//   node scripts/consumers.mjs use-local <name|all>       dependency -> file:../obsidian-commons, npm install
//   node scripts/consumers.mjs use-tag <name|all> <tag>   dependency -> git tag, npm install
//   node scripts/consumers.mjs check <name|all>           run an inventory entry's configured check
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

const integrationDependents = config.integrationDependents ?? [];
const inventory = [...config.consumers, ...integrationDependents];

function selectConsumer(arg) {
    const list = arg === 'all' ? config.consumers : config.consumers.filter((c) => c.name === arg);
    if (list.length === 0) throw new Error(`No commons consumer named "${arg}". Consumer names: ${config.consumers.map((c) => c.name).join(', ')}`);
    return list;
}

function selectInventory(arg) {
    const list = arg === 'all' ? inventory : inventory.filter((entry) => entry.name === arg);
    if (list.length === 0) throw new Error(`No maintenance inventory entry named "${arg}". Names: ${inventory.map((entry) => entry.name).join(', ')}`);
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
        if (integrationDependents.length) {
            const dependentRows = integrationDependents.map((entry) => {
                const dir = consumerDir(entry);
                let git = '?';
                try {
                    git = execSync('git status --porcelain', { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] })
                        .toString().trim() ? 'dirty' : 'clean';
                } catch {
                    git = 'no-git';
                }
                return { name: entry.name, kind: 'integration-dependent', dependsOn: entry.dependsOn.join(', '), adoptionBranch: entry.adoptionBranch, git };
            });
            console.table(dependentRows);
        }
        break;
    }
    case 'use-local':
        for (const c of selectConsumer(target)) setDependency(c, 'file:../obsidian-commons');
        break;
    case 'use-tag':
        if (!extra) throw new Error('usage: use-tag <name|all> <tag>   e.g. use-tag all v0.2.0');
        for (const c of selectConsumer(target)) setDependency(c, `${GIT_URL}#${extra}`);
        break;
    case 'check':
        for (const c of selectInventory(target)) {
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
        console.log('usage: consumers.mjs status | use-local <consumer|all> | use-tag <consumer|all> <tag> | check <inventory-entry|all>');
}
