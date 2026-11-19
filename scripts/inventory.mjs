#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const inventoryFile = path.join(root, 'scripts', 'inventory.json');
const sourceExtensions = new Set(['.cjs', '.cts', '.js', '.jsx', '.mjs', '.mts', '.ts', '.tsx']);
const ignoredDirectories = new Set([
    '.git',
    '.idea',
    '.obsidian',
    'build',
    'coverage',
    'dist',
    'node_modules',
]);
const ignoredFiles = new Set(['main.js', 'main.js.map']);

function fail(message) {
    throw new Error(message);
}

export function loadInventory(file = inventoryFile) {
    const inventory = JSON.parse(readFileSync(file, 'utf8'));
    validateInventory(inventory);
    return inventory;
}

export function validateInventory(inventory) {
    if (!inventory || typeof inventory !== 'object') fail('Inventory must be an object.');
    if (inventory.schemaVersion !== 1)
        fail(`Unsupported inventory schemaVersion: ${inventory.schemaVersion}`);
    if (!Array.isArray(inventory.projects)) fail('Inventory projects must be an array.');

    const names = new Set();
    for (const project of inventory.projects) {
        if (!project.name || !project.path || !project.kind)
            fail('Every project needs name, path, and kind.');
        if (names.has(project.name)) fail(`Duplicate inventory project "${project.name}".`);
        names.add(project.name);
        if (project.sharedDependencies && !Array.isArray(project.sharedDependencies)) {
            fail(`Project "${project.name}" sharedDependencies must be an array.`);
        }
        if (project.release?.artifacts && !Array.isArray(project.release.artifacts)) {
            fail(`Project "${project.name}" release artifacts must be an array.`);
        }
    }

    const homeProject = inventory.suite?.homeProject;
    if (!homeProject || !names.has(homeProject)) {
        fail(`Inventory home project "${homeProject ?? '<missing>'}" is not declared.`);
    }
    if (inventory.suite?.sharedPackage && !inventory.suite.sharedPackageSource) {
        fail('Inventory suite with a shared package needs sharedPackageSource for pinned release mode.');
    }
    const agentInstructions = inventory.suite?.agentInstructions;
    if (
        agentInstructions &&
        ['file', 'template', 'beginMarker', 'endMarker', 'commandPath'].some(
            (key) => typeof agentInstructions[key] !== 'string' || !agentInstructions[key].trim(),
        )
    ) {
        fail('Inventory agentInstructions needs file, template, beginMarker, endMarker, and commandPath.');
    }
    if (agentInstructions && (
        !/^[\w.-]+\.md$/.test(agentInstructions.file) ||
        agentInstructions.beginMarker === agentInstructions.endMarker ||
        [agentInstructions.beginMarker, agentInstructions.endMarker].some((marker) => /[\r\n]/.test(marker))
    )) {
        fail('Expected a root Markdown filename and two distinct single-line instruction markers.');
    }
    for (const relationship of inventory.relationships ?? []) {
        if (!Array.isArray(relationship.projects)) fail('Every relationship needs a projects array.');
        for (const projectName of relationship.projects) {
            if (!names.has(projectName)) {
                fail(
                    `Relationship ${relationship.contract ?? relationship.kind} references missing project "${projectName}".`,
                );
            }
        }
    }
    return inventory;
}

function normalizedPath(value) {
    const resolved = path.resolve(value);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function projectDir(project) {
    return path.resolve(root, project.path);
}

export function findProject(inventory, identifier, cwd = process.cwd()) {
    if (identifier) {
        const project = inventory.projects.find((candidate) => candidate.name === identifier);
        if (!project) fail(`Unknown inventory project "${identifier}".`);
        return project;
    }

    const cwdPath = normalizedPath(cwd);
    const project = inventory.projects.find((candidate) => normalizedPath(projectDir(candidate)) === cwdPath);
    if (!project) {
        fail(`No inventory project owns ${cwd}. Pass a project name explicitly.`);
    }
    return project;
}

export function renderManagedInstructions(inventory, project) {
    const config = inventory.suite.agentInstructions;
    const home = findProject(inventory, inventory.suite.homeProject);
    const script = path.resolve(projectDir(home), config.commandPath);
    const relative = path.relative(projectDir(project), script).replaceAll('\\', '/');
    const commandPath = path.isAbsolute(relative) || relative.startsWith('../') ? relative : `./${relative}`;
    const command = `node ${/\s/.test(commandPath) ? `"${commandPath}"` : commandPath}`;
    const template = readFileSync(path.resolve(root, config.template), 'utf8').replaceAll('\r\n', '\n').trimEnd();
    return [
        config.beginMarker,
        template.replaceAll('{{inventoryCommand}}', () => command),
        config.endMarker,
    ].join('\n');
}

export function upsertManagedInstructions(existing, managed, { beginMarker, endMarker }) {
    const lines = [...existing.matchAll(/^([^\r\n]*)(\r\n|\n|$)/gm)];
    const starts = lines.filter((line) => line[1] === beginMarker);
    const ends = lines.filter((line) => line[1] === endMarker);
    if (starts.length !== 1 || ends.length !== 1 || starts[0].index >= ends[0].index) {
        fail('Expected exactly one ordered pair of suite impact markers on separate lines.');
    }
    const start = starts[0];
    const end = ends[0];
    return existing.slice(0, start.index) +
        managed.replaceAll('\n', start[2]) +
        existing.slice(end.index + endMarker.length);
}

function projectInstructionChange(inventory, project) {
    const config = inventory.suite.agentInstructions;
    const state = { project: project.name, managed: Boolean(config) && project.agentInstructions !== false, current: true };
    if (!state.managed) return { state };
    state.file = path.join(projectDir(project), config.file);
    state.current = false;
    if (!lstatSync(state.file, { throwIfNoEntry: false })?.isFile()) {
        state.reason = 'instruction file is missing or is not a regular file';
        return { state };
    }
    const actual = readFileSync(state.file, 'utf8');
    const managed = renderManagedInstructions(inventory, project);
    let expected;
    try {
        expected = upsertManagedInstructions(actual, managed, config);
    } catch (error) {
        state.reason = error.message;
        return { state };
    }
    state.current = expected === actual;
    return { state, expected };
}

export function inspectProjectInstructions(inventory, project) {
    return projectInstructionChange(inventory, project).state;
}

export function syncProjectInstructions(inventory, project) {
    const { state, expected } = projectInstructionChange(inventory, project);
    if (state.current || state.reason) return state;
    const dir = projectDir(project);
    const gitRoot = execGit(dir, ['rev-parse', '--show-toplevel'], true);
    if (!gitRoot || normalizedPath(gitRoot) !== normalizedPath(dir)) {
        return { ...state, reason: 'not the root of the inventoried Git checkout' };
    }
    const branch = execGit(dir, ['branch', '--show-current']);
    if (!project.adoptionBranch || branch !== project.adoptionBranch) {
        return { ...state, reason: `expected ${project.adoptionBranch}, found ${branch || '<detached>'}` };
    }
    const dirty = execGit(dir, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
    const file = inventory.suite.agentInstructions.file;
    if (dirty && ![`M ${file}\0`, `?? ${file}\0`].includes(dirty)) {
        return { ...state, reason: 'staged or unrelated changes in the checkout' };
    }
    writeFileSync(state.file, expected);
    return { ...state, current: true, synced: true };
}

function readJson(file) {
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

function execGit(dir, args, allowFailure = false) {
    try {
        return execFileSync('git', args, {
            cwd: dir,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
        }).trim();
    } catch (error) {
        if (allowFailure) return '';
        throw error;
    }
}

function dependencyState(packageJson, name) {
    const spec =
        packageJson?.dependencies?.[name] ??
        packageJson?.devDependencies?.[name] ??
        packageJson?.peerDependencies?.[name] ??
        null;
    if (spec === null) return 'not-declared';
    if (spec.startsWith('file:') || spec.startsWith('link:')) return 'LOCAL';
    return spec;
}

export function describeProject(project, sharedPackage) {
    const dir = projectDir(project);
    if (!existsSync(dir)) return { name: project.name, kind: project.kind, state: 'MISSING' };

    const packageJson = readJson(path.join(dir, 'package.json'));
    const branch = execGit(dir, ['branch', '--show-current'], true) || '-';
    const dirty = execGit(dir, ['status', '--porcelain=v1'], true);
    return {
        name: project.name,
        kind: project.kind,
        host: project.host ?? '-',
        branch,
        git: dirty ? 'dirty' : 'clean',
        sharedDependency: project.sharedDependencies?.includes(sharedPackage)
            ? dependencyState(packageJson, sharedPackage)
            : '-',
    };
}

function selectProjects(inventory, identifier = 'all') {
    if (!identifier || identifier === 'all') return inventory.projects;
    return [findProject(inventory, identifier)];
}

export function extractSharedImports(text, packageName) {
    const escapedName = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const imports = new Set();
    const pattern = new RegExp(
        String.raw`(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)["']${escapedName}/([^"'?#)]+)["']`,
        'g',
    );
    for (const match of text.matchAll(pattern)) {
        imports.add(match[1]);
    }
    return [...imports].sort();
}

function walkSourceFiles(dir, files = []) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (!ignoredDirectories.has(entry.name)) walkSourceFiles(path.join(dir, entry.name), files);
            continue;
        }
        const file = path.join(dir, entry.name);
        if (
            !ignoredFiles.has(entry.name) &&
            sourceExtensions.has(path.extname(entry.name)) &&
            statSync(file).size <= 2_000_000
        ) {
            files.push(file);
        }
    }
    return files;
}

export function scanProjectImports(project, packageName) {
    const dir = projectDir(project);
    if (!existsSync(dir)) return [];
    const imports = new Set();
    for (const file of walkSourceFiles(dir)) {
        for (const imported of extractSharedImports(readFileSync(file, 'utf8'), packageName)) {
            imports.add(imported);
        }
    }
    return [...imports].sort();
}

function gitChangedFiles(dir) {
    const files = new Set();
    for (const args of [
        ['diff', '--name-only'],
        ['diff', '--cached', '--name-only'],
        ['ls-files', '--others', '--exclude-standard'],
    ]) {
        for (const file of execGit(dir, args, true).split(/\r?\n/)) {
            if (file) files.add(file.replace(/\\/g, '/'));
        }
    }
    const upstream = execGit(dir, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], true);
    if (upstream) {
        for (const file of execGit(dir, ['diff', '--name-only', `${upstream}...HEAD`], true).split(/\r?\n/)) {
            if (file) files.add(file.replace(/\\/g, '/'));
        }
    }
    return [...files].sort();
}

function librarySurfacesFromFiles(changedFiles) {
    const surfaces = new Set();
    for (const file of changedFiles) {
        const sourceMatch = /^src\/([^/]+)/.exec(file);
        if (sourceMatch) surfaces.add(sourceMatch[1]);
        if (file === 'src/internals.ts' || file === 'package.json' || file === 'package-lock.json') {
            surfaces.add('*');
        }
    }
    return [...surfaces].sort();
}

function rootSurface(surface) {
    return surface === '*' ? '*' : surface.split('/')[0];
}

function isSharedLibrary(project) {
    return project.kind === 'library' || project.kind === 'shared-library';
}

function importsFromChangedFiles(project, packageName, changedFiles) {
    const dir = projectDir(project);
    const imports = new Set();
    for (const file of changedFiles) {
        const absolute = path.join(dir, file);
        if (!existsSync(absolute) || !statSync(absolute).isFile()) continue;
        for (const imported of extractSharedImports(readFileSync(absolute, 'utf8'), packageName))
            imports.add(imported);
    }
    return [...imports].sort();
}

function orderedNames(inventory, values) {
    const wanted = new Set(values);
    return inventory.projects.filter((project) => wanted.has(project.name)).map((project) => project.name);
}

function validationScopeForFiles(changedFiles) {
    if (!changedFiles.length) return 'unchanged';
    const instructionOnly = changedFiles.every(
        (file) =>
            file === 'AGENTS.md' ||
            file === 'README.md' ||
            file.startsWith('docs/') ||
            file.endsWith('.md') ||
            file.startsWith('.github/instructions/'),
    );
    return instructionOnly ? 'instructions-only' : 'runtime-inputs';
}

export function calculateImpact(
    inventory,
    { projectName, changedFiles = [], changedSurfaces, importsByProject = {} },
) {
    validateInventory(inventory);
    const project = findProject(inventory, projectName);
    const sharedPackage = inventory.suite.sharedPackage;
    const surfaces = (
        changedSurfaces ??
        (isSharedLibrary(project)
            ? librarySurfacesFromFiles(changedFiles)
            : importsFromChangedFiles(project, sharedPackage, changedFiles))
    )
        .map(rootSurface)
        .filter((value, index, values) => values.indexOf(value) === index)
        .sort();
    const validationScope = validationScopeForFiles(changedFiles);

    const normalizedImports = Object.fromEntries(
        Object.entries(importsByProject).map(([name, imports]) => [name, imports.map(rootSurface)]),
    );
    const required = new Set();
    const symmetry = new Set();
    const contracts = [];

    if (isSharedLibrary(project)) {
        for (const candidate of inventory.projects) {
            if (!candidate.sharedDependencies?.includes(sharedPackage)) continue;
            const imports = normalizedImports[candidate.name] ?? [];
            if (surfaces.includes('*') || surfaces.some((surface) => imports.includes(surface))) {
                required.add(candidate.name);
            }
        }
    } else if (validationScope === 'runtime-inputs') {
        required.add(project.name);
        for (const candidate of inventory.projects) {
            if (candidate.name === project.name) continue;
            const candidateImports = normalizedImports[candidate.name] ?? [];
            if (surfaces.some((surface) => candidateImports.includes(surface))) symmetry.add(candidate.name);
        }
    }

    for (const relationship of inventory.relationships ?? []) {
        if (!relationship.projects.includes(project.name)) continue;
        for (const peer of relationship.projects.filter((name) => name !== project.name)) {
            const checkRequired = validationScope === 'runtime-inputs';
            if (checkRequired) {
                required.add(peer);
                symmetry.delete(peer);
            }
            contracts.push({
                kind: relationship.kind,
                contract: relationship.contract,
                project: peer,
                required: checkRequired,
            });
        }
    }

    return {
        project: project.name,
        changedFiles,
        surfaces,
        validationScope,
        requiredChecks: orderedNames(inventory, required),
        symmetryCandidates: orderedNames(inventory, symmetry),
        contracts: contracts.sort((left, right) => left.project.localeCompare(right.project)),
    };
}

export function inspectImpact(inventory, project, changedFiles = gitChangedFiles(projectDir(project))) {
    const sharedPackage = inventory.suite.sharedPackage;
    const importsByProject = Object.fromEntries(
        inventory.projects.map((candidate) => [
            candidate.name,
            [...(candidate.surfaces ?? []), ...scanProjectImports(candidate, sharedPackage)],
        ]),
    );
    return calculateImpact(inventory, {
        projectName: project.name,
        changedFiles,
        importsByProject,
    });
}

function pinnedSpec(spec) {
    if (!spec || spec.startsWith('file:') || spec.startsWith('link:')) return false;
    if (/^github:[^#]+#(?:v?\d+\.\d+\.\d+|[0-9a-f]{40})$/i.test(spec)) return true;
    if (/^git(?:\+[^:]+)?:.*#(?:v?\d+\.\d+\.\d+|[0-9a-f]{40})$/i.test(spec)) return true;
    if (/^https?:.*#(?:v?\d+\.\d+\.\d+|[0-9a-f]{40})$/i.test(spec)) return true;
    return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(spec);
}

export function assessRelease(project, { packageJson, lockfile, manifest, artifacts }) {
    const blockers = [];
    const requiredArtifacts = project.release?.artifacts ?? [];
    const missingArtifacts = requiredArtifacts.filter((artifact) => !artifacts.has(artifact));
    for (const artifact of missingArtifacts) blockers.push(`Missing release artifact ${artifact}.`);

    if (manifest && packageJson?.version && manifest.version && manifest.version !== packageJson.version) {
        blockers.push(
            `manifest.json version ${manifest.version} differs from package.json version ${packageJson.version}.`,
        );
    }

    const requirePinned = project.release?.requirePinnedSharedDependencies;
    for (const dependency of project.sharedDependencies ?? []) {
        if (!requirePinned) continue;
        const spec =
            packageJson?.dependencies?.[dependency] ??
            packageJson?.devDependencies?.[dependency] ??
            packageJson?.peerDependencies?.[dependency];
        if (!spec) {
            blockers.push(`Missing shared dependency declaration for ${dependency}.`);
            continue;
        }
        if (spec.startsWith('file:') || spec.startsWith('link:')) {
            blockers.push(
                `${dependency} uses ${spec}; the bundled artifact may be valid, but a clean checkout cannot reproduce its source dependency.`,
            );
            continue;
        }
        if (!pinnedSpec(spec))
            blockers.push(
                `${dependency} is not pinned to an immutable tag, commit, or exact version: ${spec}`,
            );

        const locked = lockfile?.packages?.[`node_modules/${dependency}`];
        if (!locked) blockers.push(`package-lock.json has no ${dependency} entry.`);
        else if (locked.link || String(locked.resolved ?? '').startsWith('file:')) {
            blockers.push(`package-lock.json still resolves ${dependency} from a local link.`);
        } else if (
            /^(?:github:|git(?:\+[^:]+)?:|https?:)/.test(spec) &&
            !/[0-9a-f]{40}/i.test(locked.resolved ?? '')
        ) {
            blockers.push(`package-lock.json does not record an exact commit for ${dependency}.`);
        }
    }

    return {
        runtimeArtifactsReady: missingArtifacts.length === 0,
        reproducibleSourceReady:
            blockers.filter((blocker) => !blocker.startsWith('Missing release artifact ')).length === 0,
        missingArtifacts,
        blockers,
    };
}

export function inspectRelease(project) {
    if (!project.release) fail(`Project "${project.name}" has no release definition.`);
    const dir = projectDir(project);
    const packageJson = readJson(path.join(dir, 'package.json'));
    const lockfile = readJson(path.join(dir, 'package-lock.json'));
    const manifest = readJson(path.join(dir, 'manifest.json'));
    const artifacts = new Set(
        project.release.artifacts.filter((artifact) => existsSync(path.join(dir, artifact))),
    );
    return assessRelease(project, { packageJson, lockfile, manifest, artifacts });
}

function setSharedDependency(project, packageName, spec) {
    const dir = projectDir(project);
    const file = path.join(dir, 'package.json');
    const packageJson = readJson(file);
    if (!packageJson) fail(`${project.name}: package.json is missing.`);
    const section =
        packageJson.dependencies?.[packageName] !== undefined
            ? 'dependencies'
            : packageJson.devDependencies?.[packageName] !== undefined
              ? 'devDependencies'
              : 'devDependencies';
    packageJson[section] = { ...(packageJson[section] ?? {}), [packageName]: spec };
    packageJson[section] = Object.fromEntries(
        Object.entries(packageJson[section]).sort(([left], [right]) => left.localeCompare(right)),
    );
    writeFileSync(file, `${JSON.stringify(packageJson, null, 2)}\n`);
    process.stdout.write(`${project.name}: ${packageName} -> ${spec}; running npm install (not npm ci)\n`);
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    execFileSync(npm, ['install', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'inherit' });
}

function selectSharedConsumers(inventory, identifier, sharedPackage) {
    return selectProjects(inventory, identifier).filter((project) =>
        project.sharedDependencies?.includes(sharedPackage),
    );
}

function commandWords(command) {
    const words = command.match(/"[^"]*"|'[^']*'|\S+/g);
    if (!words?.length) fail(`Cannot parse command "${command}".`);
    return words.map((word) => word.replace(/^(['"])(.*)\1$/, '$2'));
}

function resolveExecutable(executable) {
    if (process.platform !== 'win32' || path.extname(executable)) return executable;
    if (executable === 'npm') return 'npm.cmd';
    if (executable === 'npx') return 'npx.cmd';
    return executable;
}

function runCheck(project) {
    process.stdout.write(`\n=== ${project.name}: ${project.check}\n`);
    try {
        for (const command of project.check.split(/\s*&&\s*/)) {
            const [executable, ...args] = commandWords(command);
            execFileSync(resolveExecutable(executable), args, {
                cwd: projectDir(project),
                stdio: 'inherit',
            });
        }
        process.stdout.write(`=== ${project.name}: PASS\n`);
    } catch {
        process.stdout.write(`=== ${project.name}: FAIL\n`);
        process.exitCode = 1;
    }
}

function printImpact(impact) {
    console.log(`Project: ${impact.project}`);
    console.log(`Changed files: ${impact.changedFiles.length ? impact.changedFiles.join(', ') : '(none)'}`);
    console.log(`Validation scope: ${impact.validationScope}`);
    console.log(`Shared surfaces: ${impact.surfaces.length ? impact.surfaces.join(', ') : '(none)'}`);
    console.log(
        `Required checks: ${impact.requiredChecks.length ? impact.requiredChecks.join(', ') : '(none)'}`,
    );
    console.log(
        `Symmetry review: ${impact.symmetryCandidates.length ? impact.symmetryCandidates.join(', ') : '(none)'}`,
    );
    console.log(
        `Explicit contracts: ${
            impact.contracts.length
                ? impact.contracts
                      .map(
                          (entry) =>
                              `${entry.project} (${entry.contract}; ${entry.required ? 'check required' : 'review only'})`,
                      )
                      .join(', ')
                : '(none)'
        }`,
    );
}

function printRelease(project, release) {
    console.log(`Project: ${project.name}`);
    console.log(`Runtime artifacts ready: ${release.runtimeArtifactsReady ? 'yes' : 'no'}`);
    console.log(`Reproducible source ready: ${release.reproducibleSourceReady ? 'yes' : 'no'}`);
    for (const blocker of release.blockers) console.log(`Blocker: ${blocker}`);
}

function printInstructionState(state) {
    console.log(
        `${state.project}: ${
            !state.managed ? 'unmanaged' : state.synced ? 'updated' : state.current ? 'current' : 'needs attention'
        }${state.reason ? ` (${state.reason})` : ''}`,
    );
}

export function main(argv = process.argv.slice(2), cwd = process.cwd()) {
    const inventory = loadInventory();
    const [command, target, extra] = argv;
    const wantsJson = argv.includes('--json');

    switch (command) {
        case 'status':
            console.table(
                selectProjects(inventory, target ?? 'all').map((project) =>
                    describeProject(project, inventory.suite.sharedPackage),
                ),
            );
            return;
        case 'use-local': {
            if (!target) fail('usage: inventory.mjs use-local <project|all>');
            const projects = selectSharedConsumers(inventory, target, inventory.suite.sharedPackage);
            if (!projects.length) fail(`No shared-package consumer selected by "${target}".`);
            const homeDir = projectDir(findProject(inventory, inventory.suite.homeProject));
            for (const project of projects) {
                const relativeHome = path.relative(projectDir(project), homeDir).replace(/\\/g, '/');
                const spec = `file:${relativeHome.startsWith('.') ? relativeHome : `./${relativeHome}`}`;
                setSharedDependency(project, inventory.suite.sharedPackage, spec);
            }
            return;
        }
        case 'use-tag': {
            if (!target || !extra) fail('usage: inventory.mjs use-tag <project|all> <tag>');
            const projects = selectSharedConsumers(inventory, target, inventory.suite.sharedPackage);
            if (!projects.length) fail(`No shared-package consumer selected by "${target}".`);
            for (const project of projects) {
                setSharedDependency(
                    project,
                    inventory.suite.sharedPackage,
                    `${inventory.suite.sharedPackageSource}#${extra}`,
                );
            }
            return;
        }
        case 'check': {
            for (const project of selectProjects(inventory, target ?? 'all')) {
                runCheck(project);
            }
            return;
        }
        case 'impact': {
            const explicitTarget = target?.startsWith('--') ? undefined : target;
            const project = findProject(inventory, explicitTarget, cwd);
            const impact = inspectImpact(inventory, project);
            if (wantsJson) console.log(JSON.stringify(impact, null, 2));
            else printImpact(impact);
            return;
        }
        case 'release-check': {
            const explicitTarget = target?.startsWith('--') ? undefined : target;
            const projects = explicitTarget
                ? selectProjects(inventory, explicitTarget)
                : [findProject(inventory, undefined, cwd)];
            const results = [];
            for (const project of projects) {
                if (!project.release) continue;
                const release = inspectRelease(project);
                results.push({ project: project.name, ...release });
                if (!wantsJson) printRelease(project, release);
                if (release.blockers.length) process.exitCode = 1;
            }
            if (wantsJson) console.log(JSON.stringify(results, null, 2));
            return;
        }
        case 'instructions-check':
        case 'instructions-sync': {
            if (!inventory.suite.agentInstructions) fail('Inventory has no suite instruction configuration.');
            const targets = argv.slice(1).filter((arg) => arg !== '--json');
            if (targets.length > 1 || targets.some((arg) => arg.startsWith('--')) ||
                (command === 'instructions-sync' && targets.length !== 1)) {
                fail(`usage: inventory.mjs ${command} ${command === 'instructions-sync' ? '<project|all>' : '[project|all]'} [--json]`);
            }
            const results = selectProjects(inventory, targets[0]).map((project) =>
                command === 'instructions-sync'
                    ? syncProjectInstructions(inventory, project)
                    : inspectProjectInstructions(inventory, project),
            );
            if (wantsJson) console.log(JSON.stringify(results, null, 2));
            else for (const result of results) printInstructionState(result);
            if (results.some((result) => !result.current)) process.exitCode = 1;
            return;
        }
        default:
            console.log(
                'usage: inventory.mjs status | use-local <project|all> | use-tag <project|all> <tag> | check <project|all> | impact [project] [--json] | release-check [project|all] [--json] | instructions-check [project|all] [--json] | instructions-sync <project|all> [--json]',
            );
    }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) main();
