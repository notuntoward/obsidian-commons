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

function caughtErrorMessage(error) {
    if (error instanceof Error) {
        const stderr = typeof error.stderr === 'string' ? error.stderr.trim() : '';
        return stderr || error.message;
    }
    return typeof error === 'string' ? error : 'Unknown command failure';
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
    const communityReview = inventory.suite?.communityReview;
    if (
        communityReview &&
        ['configFile', 'script', 'dependency', 'dependencyVersion'].some(
            (key) => typeof communityReview[key] !== 'string' || !communityReview[key].trim(),
        )
    ) {
        fail('Inventory communityReview needs configFile, script, dependency, and dependencyVersion.');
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

export function bootstrapProjectInstructions(inventory, project) {
    const config = inventory.suite.agentInstructions;
    if (!config || project.agentInstructions === false) {
        return { project: project.name, managed: false, current: true };
    }
    const dir = projectDir(project);
    const gitRoot = execGit(dir, ['rev-parse', '--show-toplevel'], true);
    if (!gitRoot || normalizedPath(gitRoot) !== normalizedPath(dir)) {
        return { project: project.name, managed: true, current: false, reason: 'not the root of the inventoried Git checkout' };
    }
    const branch = execGit(dir, ['branch', '--show-current']);
    if (project.adoptionBranch && branch !== project.adoptionBranch) {
        return {
            project: project.name,
            managed: true,
            current: false,
            reason: `expected ${project.adoptionBranch}, found ${branch || '<detached>'}`,
        };
    }
    if (execGit(dir, ['diff', '--cached', '--name-only', '--', config.file])) {
        return {
            project: project.name,
            managed: true,
            current: false,
            reason: `${config.file} is staged`,
        };
    }

    const file = path.join(dir, config.file);
    const actual = lstatSync(file, { throwIfNoEntry: false })?.isFile()
        ? readFileSync(file, 'utf8')
        : '# Agent instructions\n';
    const managed = renderManagedInstructions(inventory, project);
    const hasBegin = actual.includes(config.beginMarker);
    const hasEnd = actual.includes(config.endMarker);
    if (hasBegin && hasEnd) {
        return syncProjectInstructionsAllowDirty(inventory, project, actual, managed);
    }
    if (hasBegin || hasEnd) {
        return {
            project: project.name,
            managed: true,
            current: false,
            reason: 'only one suite instruction marker is present',
        };
    }

    const section = /^## Suite impact\r?\n[\s\S]*?(?=\n## |\s*$)/m;
    const expected = section.test(actual)
        ? actual.replace(section, managed.replaceAll('\n', actual.includes('\r\n') ? '\r\n' : '\n'))
        : `${actual.trimEnd()}\n\n${managed}\n`;
    writeFileSync(file, expected);
    return { project: project.name, managed: true, current: true, synced: true };
}

function syncProjectInstructionsAllowDirty(inventory, project, actual, managed) {
    const config = inventory.suite.agentInstructions;
    const expected = upsertManagedInstructions(actual, managed, config);
    const file = path.join(projectDir(project), config.file);
    if (expected === actual) return { project: project.name, managed: true, current: true };
    writeFileSync(file, expected);
    return { project: project.name, managed: true, current: true, synced: true };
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

export function selectProjectSet(inventory, identifiers = []) {
    const requested = [...new Set(identifiers.filter(Boolean))];
    if (requested.length === 0 || requested.includes('all')) {
        if (requested.length > 1 && requested.includes('all')) fail('Do not combine "all" with explicit project names.');
        return inventory.projects;
    }
    return requested.map((identifier) => findProject(inventory, identifier));
}

export function parseMaintenanceArguments(args) {
    const options = {
        apply: false,
        dryRun: true,
        json: false,
        updateRules: false,
        bot: 'all',
    };
    const targets = [];
    let explicitDryRun = false;
    for (let index = 0; index < args.length; index++) {
        const argument = args[index];
        if (argument === '--apply') {
            options.apply = true;
            options.dryRun = false;
            continue;
        }
        if (argument === '--dry-run') {
            explicitDryRun = true;
            continue;
        }
        if (argument === '--json') {
            options.json = true;
            continue;
        }
        if (argument === '--update-rules') {
            options.updateRules = true;
            continue;
        }
        if (argument === '--bot') {
            index++;
            if (!args[index]) fail('Usage: --bot <dependabot|sourcery|all>.');
            options.bot = args[index];
            continue;
        }
        if (argument.startsWith('--bot=')) {
            options.bot = argument.slice('--bot='.length);
            continue;
        }
        if (argument.startsWith('-')) fail(`Unknown option "${argument}".`);
        targets.push(argument);
    }
    if (!['all', 'dependabot', 'sourcery'].includes(options.bot)) {
        fail(`Unknown bot "${options.bot}". Expected dependabot, sourcery, or all.`);
    }
    if (options.apply && explicitDryRun) fail('Do not combine --apply with --dry-run.');
    return { targets, options };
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
    runNpm(['install', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'inherit' });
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

function runNpm(args, options) {
    if (process.platform !== 'win32') {
        execFileSync('npm', args, options);
        return;
    }
    const cli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
    execFileSync(process.execPath, [cli, ...args], options);
}

function captureNpm(args, options = {}) {
    if (process.platform !== 'win32') {
        return execFileSync('npm', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options });
    }
    const cli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
    return execFileSync(process.execPath, [cli, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        ...options,
    });
}

export function selectCommunityReviewProjectSet(
    inventory,
    identifiers = [],
    { includeCommons = false } = {},
) {
    const projects = selectProjectSet(inventory, identifiers).filter((project) => project.communityReview);
    if (projects.length === 0) fail('No community-review targets were selected.');
    const home = findProject(inventory, inventory.suite.homeProject);
    if (includeCommons && !projects.some((project) => project.name === home.name)) {
        return [home, ...projects];
    }
    return projects;
}

export function selectMaintenanceProjectSet(inventory, identifiers = []) {
    const projects = selectProjectSet(inventory, identifiers);
    const hasCommunityReviewTarget = projects.some((project) => project.communityReview);
    const home = findProject(inventory, inventory.suite.homeProject);
    if (hasCommunityReviewTarget && !projects.some((project) => project.name === home.name)) {
        return [home, ...projects];
    }
    return projects;
}

export function currentDependencyVersion(spec) {
    return spec.replace(/^[~^]/, '');
}

export function dependencySpecForLatest(currentSpec, latestVersion) {
    const prefix = /^[~^]/.exec(currentSpec)?.[0] ?? '';
    return `${prefix}${latestVersion}`;
}

function readPackageState(project, packageName) {
    const dir = projectDir(project);
    const packageJson = readJson(path.join(dir, 'package.json'));
    const lockfile = readJson(path.join(dir, 'package-lock.json'));
    const declared =
        packageJson?.dependencies?.[packageName] ??
        packageJson?.devDependencies?.[packageName] ??
        null;
    return {
        declared,
        locked: lockfile?.packages?.[`node_modules/${packageName}`]?.version ?? null,
    };
}

export function planCommunityReviewProject(
    inventory,
    project,
    { desiredVersion = inventory.suite.communityReview.dependencyVersion } = {},
) {
    const config = inventory.suite.communityReview;
    const dir = projectDir(project);
    const source = path.join(projectDir(findProject(inventory, inventory.suite.homeProject)), config.configFile);
    const target = path.join(dir, config.configFile);
    const packageFile = path.join(dir, 'package.json');
    const packageJson = readJson(packageFile);
    const packageState = readPackageState(project, config.dependency);
    const expectedScripts = {
        'lint:community-review': config.script,
        check: addCommunityReviewToCheck(packageJson?.scripts?.check ?? ''),
    };
    const configCurrent =
        existsSync(source) &&
        existsSync(target) &&
        readFileSync(source, 'utf8') === readFileSync(target, 'utf8');
    const packageCurrent =
        packageJson?.scripts?.['lint:community-review'] === expectedScripts['lint:community-review'] &&
        packageJson?.scripts?.check === expectedScripts.check &&
        packageState.declared === desiredVersion;
    const lockCurrent = packageState.locked === currentDependencyVersion(desiredVersion);
    const dirtyManaged = execGit(
        dir,
        ['status', '--short', '--', config.configFile, 'package.json', 'package-lock.json'],
        true,
    );
    const branch = execGit(dir, ['branch', '--show-current'], true);
    const branchCurrent = !project.adoptionBranch || branch === project.adoptionBranch;
    const changed = !configCurrent || !packageCurrent || !lockCurrent;
    return {
        project: project.name,
        branch,
        branchCurrent,
        desiredVersion,
        declaredVersion: packageState.declared,
        lockedVersion: packageState.locked,
        configCurrent,
        packageCurrent,
        lockCurrent,
        current: !changed,
        changes: [
            ...(!configCurrent ? ['config'] : []),
            ...(!packageCurrent ? ['package'] : []),
            ...(!lockCurrent ? ['lockfile'] : []),
        ],
        writable: branchCurrent && !dirtyManaged,
        reason: !branchCurrent
            ? `expected ${project.adoptionBranch}, found ${branch || '<detached>'}`
            : dirtyManaged
                ? 'managed files have uncommitted changes'
                : null,
    };
}

export function queryLatestCommunityReviewVersion(inventory) {
    const dependency = inventory.suite.communityReview?.dependency;
    if (!dependency) fail('Inventory has no community-review dependency.');
    const output = captureNpm(['view', dependency, 'version', '--json']).trim();
    const parsed = JSON.parse(output);
    if (typeof parsed !== 'string' || !parsed.trim()) fail(`Invalid npm version response for ${dependency}.`);
    return parsed.trim();
}

function addCommunityReviewToCheck(check) {
    const commands = check.split(/\s*&&\s*/).filter(Boolean);
    if (commands.includes('npm run lint:community-review')) return commands.join(' && ');
    const lintIndex = commands.indexOf('npm run lint');
    commands.splice(lintIndex >= 0 ? lintIndex + 1 : 0, 0, 'npm run lint:community-review');
    return commands.join(' && ');
}

export function syncCommunityReviewProject(
    inventory,
    project,
    { install = true, skipPreflight = false, quiet = false } = {},
) {
    const config = inventory.suite.communityReview;
    if (!config) fail('Inventory has no community-review configuration.');
    if (!project.communityReview) fail(`Project "${project.name}" is not a community-review target.`);
    const dir = projectDir(project);
    const gitRoot = execGit(dir, ['rev-parse', '--show-toplevel'], true);
    if (!gitRoot || normalizedPath(gitRoot) !== normalizedPath(dir)) {
        return { project: project.name, synced: false, reason: 'not the root of the inventoried Git checkout' };
    }
    const branch = execGit(dir, ['branch', '--show-current']);
    if (project.adoptionBranch && branch !== project.adoptionBranch) {
        return {
            project: project.name,
            synced: false,
            reason: `expected ${project.adoptionBranch}, found ${branch || '<detached>'}`,
        };
    }
    if (!skipPreflight) {
        const dirtyManaged = execGit(
            dir,
            ['status', '--short', '--', config.configFile, 'package.json', 'package-lock.json'],
            true,
        );
        if (dirtyManaged) {
            return {
                project: project.name,
                synced: false,
                reason: 'managed files have uncommitted changes',
            };
        }
    }

    const home = findProject(inventory, inventory.suite.homeProject);
    const source = path.join(projectDir(home), config.configFile);
    if (!existsSync(source)) fail(`Community-review config is missing: ${source}`);
    const target = path.join(dir, config.configFile);
    const configText = readFileSync(source, 'utf8');
    const configChanged = !existsSync(target) || readFileSync(target, 'utf8') !== configText;
    if (configChanged) writeFileSync(target, configText);

    const packageFile = path.join(dir, 'package.json');
    const packageJson = readJson(packageFile);
    if (!packageJson) fail(`${project.name}: package.json is missing.`);
    const before = JSON.stringify(packageJson);
    packageJson.scripts ??= {};
    packageJson.scripts['lint:community-review'] = config.script;
    packageJson.scripts.check = addCommunityReviewToCheck(packageJson.scripts.check ?? '');
    packageJson.devDependencies ??= {};
    packageJson.devDependencies[config.dependency] = config.dependencyVersion;
    packageJson.devDependencies = Object.fromEntries(
        Object.entries(packageJson.devDependencies).sort(([left], [right]) => left.localeCompare(right)),
    );
    const packageChanged = before !== JSON.stringify(packageJson);
    if (packageChanged) writeFileSync(packageFile, `${JSON.stringify(packageJson, null, 2)}\n`);

    const lockState = readPackageState(project, config.dependency);
    const lockChanged = lockState.locked !== currentDependencyVersion(config.dependencyVersion);
    if ((packageChanged || lockChanged) && install) {
        runNpm(['install', '--no-audit', '--no-fund'], {
            cwd: dir,
            stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
        });
    }
    return {
        project: project.name,
        synced: true,
        configChanged,
        packageChanged,
        lockChanged,
    };
}

export function prepareCommunityReviewUpdate(inventory, latestVersion, identifiers = []) {
    const config = inventory.suite.communityReview;
    if (!config) fail('Inventory has no community-review configuration.');
    const projects = selectCommunityReviewProjectSet(inventory, identifiers, { includeCommons: true });
    const desiredVersion = dependencySpecForLatest(config.dependencyVersion, latestVersion);
    const inventoryDirty = execGit(
        root,
        ['status', '--short', '--', 'scripts/inventory.json'],
        true,
    );
    return {
        latestVersion,
        currentSpec: config.dependencyVersion,
        desiredVersion,
        centralVersionChanged: config.dependencyVersion !== desiredVersion,
        inventoryWritable: !inventoryDirty,
        inventoryReason: inventoryDirty ? 'scripts/inventory.json has uncommitted changes' : null,
        projects: projects.map((project) =>
            planCommunityReviewProject(
                {
                    ...inventory,
                    suite: {
                        ...inventory.suite,
                        communityReview: {
                            ...config,
                            dependencyVersion: desiredVersion,
                        },
                    },
                },
                project,
                { desiredVersion },
            ),
        ),
    };
}

export function applyCommunityReviewUpdate(inventory, plan, { install = true, quiet = false } = {}) {
    if (!plan.centralVersionChanged && plan.projects.every((project) => project.current)) {
        return { ...plan, applied: false, results: [] };
    }
    const blocked = plan.projects.filter((project) => !project.writable);
    if (plan.centralVersionChanged && !plan.inventoryWritable) {
        blocked.push({
            project: inventory.suite.homeProject,
            reason: plan.inventoryReason,
            source: 'inventory',
        });
    }
    if (blocked.length) {
        return {
            ...plan,
            applied: false,
            blocked,
            results: blocked.map((project) => ({
                project: project.project,
                synced: false,
                reason: project.reason,
            })),
        };
    }
    const config = inventory.suite.communityReview;
    if (plan.centralVersionChanged) {
        config.dependencyVersion = plan.desiredVersion;
        writeFileSync(inventoryFile, `${JSON.stringify(inventory, null, 4)}\n`);
    } else {
        config.dependencyVersion = plan.desiredVersion;
    }
    const results = plan.projects.map((projectPlan) => {
        try {
            return syncCommunityReviewProject(
                inventory,
                findProject(inventory, projectPlan.project),
                { install, skipPreflight: true, quiet },
            );
        } catch (error) {
            return {
                project: projectPlan.project,
                synced: false,
                reason: caughtErrorMessage(error),
            };
        }
    });
    return { ...plan, applied: true, results };
}

export function runCommunityReview(project, { capture = false } = {}) {
    const cwd = projectDir(project);
    if (!capture) process.stdout.write(`\n=== ${project.name}: npm run lint:community-review\n`);
    try {
        const env = { ...process.env, OBSIDIANSUITE_REVIEW: '1' };
        const output = capture
            ? captureNpm(['run', 'lint:community-review'], { cwd, env })
            : runNpm(['run', 'lint:community-review'], { cwd, env, stdio: 'inherit' }) || '';
        if (!capture) process.stdout.write(`=== ${project.name}: PASS\n`);
        return { project: project.name, passed: true, output };
    } catch (error) {
        if (!capture) process.stdout.write(`=== ${project.name}: FAIL\n`);
        const output = [error.stdout, error.stderr].filter(Boolean).join('\n');
        return { project: project.name, passed: false, output };
    }
}

function captureGh(args, options = {}) {
    return execFileSync('gh', args, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        ...options,
    }).trim();
}

function githubRepository(project) {
    if (project.repository) return project.repository;
    const dir = projectDir(project);
    const remote = project.publishingRemote ?? 'origin';
    const url = execGit(dir, ['remote', 'get-url', remote]);
    const match =
        /github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/.exec(url) ??
        /github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/.exec(url);
    if (!match) fail(`${project.name}: cannot derive a GitHub repository from ${remote} URL "${url}".`);
    return match[1];
}

export function classifyBotPullRequest(pr) {
    const identity = `${pr.author?.login ?? ''} ${pr.headRefName ?? ''}`.toLowerCase();
    if (identity.includes('dependabot')) return 'dependabot';
    if (identity.includes('sourcery')) return 'sourcery';
    return null;
}

function failedCheckReasons(rollup) {
    const failures = [];
    const pending = [];
    for (const check of rollup ?? []) {
        const name = check.name || check.context || 'unnamed check';
        const conclusion = String(check.conclusion ?? '').toUpperCase();
        const state = String(check.state ?? check.status ?? '').toUpperCase();
        if (['FAILURE', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'STALE'].includes(conclusion)) {
            failures.push(name);
        } else if (['ERROR', 'FAILURE', 'PENDING', 'EXPECTED'].includes(state) && !conclusion) {
            pending.push(name);
        } else if (['PENDING', 'IN_PROGRESS', 'QUEUED', 'REQUESTED', 'WAITING'].includes(state) && !conclusion) {
            pending.push(name);
        }
    }
    return { failures, pending };
}

export function assessBotPullRequest(pr, botFilter = 'all') {
    const bot = classifyBotPullRequest(pr);
    if (!bot || (botFilter !== 'all' && bot !== botFilter)) {
        return {
            ...pr,
            bot,
            selected: false,
            eligible: false,
            approvalNeeded: false,
            reasons: ['not-selected'],
        };
    }
    const reasons = [];
    const checks = failedCheckReasons(pr.statusCheckRollup);
    if (pr.isDraft) reasons.push('draft');
    if (pr.mergeable !== 'MERGEABLE') reasons.push(`mergeable=${pr.mergeable ?? 'UNKNOWN'}`);
    if (checks.failures.length) reasons.push(`failed checks: ${checks.failures.join(', ')}`);
    if (checks.pending.length) reasons.push(`pending checks: ${checks.pending.join(', ')}`);
    if (pr.reviewDecision === 'CHANGES_REQUESTED') reasons.push('changes requested');
    const approvalNeeded = pr.reviewDecision === 'REVIEW_REQUIRED';
    if (!['CLEAN', 'HAS_HOOKS'].includes(pr.mergeStateStatus) && !(approvalNeeded && pr.mergeStateStatus === 'BLOCKED')) {
        reasons.push(`merge state=${pr.mergeStateStatus ?? 'UNKNOWN'}`);
    }
    return {
        ...pr,
        bot,
        selected: true,
        eligible: reasons.length === 0,
        approvalNeeded,
        reasons,
    };
}

const prohibitedAttribution = /(?:co-authored-by|generated-by|signed-off-by):[^\n]*(?:copilot|claude|chatgpt|openai|\bai\b)/i;

function attributionProblems(pr) {
    const messages = [
        pr.title,
        pr.body,
        ...(pr.commits ?? []).flatMap((commit) => [commit.messageHeadline, commit.messageBody]),
    ].filter(Boolean);
    return messages.filter((message) => prohibitedAttribution.test(message));
}

function defaultMergeMethod(project) {
    const repository = githubRepository(project);
    const metadata = JSON.parse(
        captureGh([
            'repo',
            'view',
            repository,
            '--json',
            'mergeCommitAllowed,rebaseMergeAllowed,squashMergeAllowed,viewerDefaultMergeMethod',
        ]),
    );
    const defaults = new Map([
        ['MERGE', 'merge'],
        ['REBASE', 'rebase'],
        ['SQUASH', 'squash'],
    ]);
    const requested = defaults.get(metadata.viewerDefaultMergeMethod) ?? 'merge';
    if (
        (requested === 'merge' && metadata.mergeCommitAllowed) ||
        (requested === 'rebase' && metadata.rebaseMergeAllowed) ||
        (requested === 'squash' && metadata.squashMergeAllowed)
    ) {
        return requested;
    }
    if (metadata.squashMergeAllowed) return 'squash';
    if (metadata.mergeCommitAllowed) return 'merge';
    if (metadata.rebaseMergeAllowed) return 'rebase';
    fail(`${project.name}: GitHub reports no merge method enabled.`);
}

const pullRequestListFields = [
    'number',
    'title',
    'author',
    'headRefName',
    'baseRefName',
    'isDraft',
    'mergeable',
    'mergeStateStatus',
    'reviewDecision',
    'statusCheckRollup',
    'url',
].join(',');
const pullRequestDetailFields = `${pullRequestListFields},body,commits`;

export function inspectBotPullRequests(inventory, project, botFilter = 'all') {
    const repository = githubRepository(project);
    const prs = JSON.parse(
        captureGh([
            'pr',
            'list',
            '--repo',
            repository,
            '--state',
            'open',
            '--limit',
            '100',
            '--json',
            pullRequestListFields,
        ]),
    );
    return {
        project: project.name,
        repository,
        pullRequests: prs
            .map((pr) => assessBotPullRequest(pr, botFilter))
            .filter((pr) => pr.selected),
    };
}

function refreshBotPullRequest(repository, number) {
    return JSON.parse(
        captureGh(['pr', 'view', String(number), '--repo', repository, '--json', pullRequestDetailFields]),
    );
}

export function applyBotPullRequestPlan(
    inventory,
    projectPlan,
    { apply = false, botFilter = 'all', quiet = false } = {},
) {
    const project = findProject(inventory, projectPlan.project);
    if (!apply) return projectPlan;
    if (!projectPlan.pullRequests.some((pr) => pr.eligible)) return projectPlan;
    const mergeMethod = defaultMergeMethod(project);
    const pullRequests = projectPlan.pullRequests.map((planned) => {
        if (!planned.eligible) return { ...planned, action: 'blocked' };
        try {
            let current = refreshBotPullRequest(projectPlan.repository, planned.number);
            let assessment = assessBotPullRequest(current, botFilter);
            if (!assessment.eligible) {
                return { ...assessment, action: 'blocked-after-refresh' };
            }
            if (attributionProblems(current).length) {
                return {
                    ...assessment,
                    eligible: false,
                    action: 'blocked-attribution',
                    reasons: ['AI-attribution trailer found'],
                };
            }
            if (assessment.approvalNeeded) {
                execFileSync(
                    'gh',
                    ['pr', 'review', String(planned.number), '--repo', projectPlan.repository, '--approve'],
                    { stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit' },
                );
                current = refreshBotPullRequest(projectPlan.repository, planned.number);
                assessment = assessBotPullRequest(current, botFilter);
                if (!assessment.eligible) {
                    return { ...assessment, action: 'blocked-after-approval' };
                }
            }
            execFileSync(
                'gh',
                [
                    'pr',
                    'merge',
                    String(planned.number),
                    '--repo',
                    projectPlan.repository,
                    `--${mergeMethod}`,
                ],
                { stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit' },
            );
            return { ...assessment, action: 'merged', mergeMethod };
        } catch (error) {
            return { ...planned, action: 'failed', error: caughtErrorMessage(error) };
        }
    });
    return { ...projectPlan, pullRequests };
}

export function runCheck(project) {
    process.stdout.write(`\n=== ${project.name}: ${project.check}\n`);
    try {
        const cwd = projectDir(project);
        for (const command of project.check.split(/\s*&&\s*/)) {
            const [executable, ...args] = commandWords(command);
            const options = { cwd, stdio: 'inherit' };
            if (executable === 'npm') {
                runNpm(args, options);
            } else {
                execFileSync(resolveExecutable(executable), args, options);
            }
        }
        process.stdout.write(`=== ${project.name}: PASS\n`);
    } catch (error) {
        process.stdout.write(`=== ${project.name}: FAIL: ${caughtErrorMessage(error)}\n`);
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

function printBotPullRequestPlan(plan) {
    console.log(`\n=== ${plan.project}: bot pull requests ===`);
    if (plan.error) {
        console.log(`FAILED: ${plan.error}`);
        return;
    }
    if (plan.pullRequests.length === 0) {
        console.log('No selected bot pull requests are open.');
        return;
    }
    for (const pr of plan.pullRequests) {
        const action = pr.action
            ? pr.action
            : pr.eligible
                ? pr.approvalNeeded
                    ? 'approve-and-merge'
                    : 'merge'
                : 'blocked';
        console.log(
            `#${pr.number} [${pr.bot}, base ${pr.baseRefName}] ${action}: ${pr.title}` +
                `${pr.reasons.length ? ` (${pr.reasons.join('; ')})` : ''}`,
        );
        console.log(pr.url);
    }
}

function botPullRequestMaintenance(
    inventory,
    projects,
    { apply = false, bot = 'all', quiet = false } = {},
) {
    const plans = projects.map((project) => {
        try {
            const plan = inspectBotPullRequests(inventory, project, bot);
            return applyBotPullRequestPlan(inventory, plan, { apply, botFilter: bot, quiet });
        } catch (error) {
            return {
                project: project.name,
                repository: project.repository ?? null,
                pullRequests: [],
                error: caughtErrorMessage(error),
            };
        }
    });
    return plans;
}

function communityReviewMaintenance(
    inventory,
    identifiers,
    { apply = false, updateRules = false, capture = false } = {},
) {
    const projects = selectCommunityReviewProjectSet(inventory, identifiers, {
        includeCommons: updateRules,
    });
    let rules = null;
    let reviewProjects = projects;
    if (updateRules) {
        try {
            const latestVersion = queryLatestCommunityReviewVersion(inventory);
            rules = prepareCommunityReviewUpdate(inventory, latestVersion, identifiers);
            reviewProjects = rules.projects.map((projectPlan) => findProject(inventory, projectPlan.project));
            if (apply) rules = applyCommunityReviewUpdate(inventory, rules, { quiet: capture });
        } catch (error) {
            rules = { error: caughtErrorMessage(error) };
        }
    }
    const reviews = reviewProjects.map((project) => runCommunityReview(project, { capture }));
    return { apply, updateRules, rules, reviews };
}

function maintenanceFailed(botPlans, communityReport) {
    const failedMerge = botPlans.some((project) =>
        project.error ||
        project.pullRequests.some(
            (pr) => pr.action && !['merged', 'blocked'].includes(pr.action),
        ),
    );
    const failedRuleApply = Boolean(
        communityReport.rules?.applied &&
        communityReport.rules.results?.some((result) => !result.synced),
    );
    const blockedRuleApply = Boolean(
        communityReport.rules?.blocked?.length,
    );
    const failedRuleQuery = Boolean(communityReport.rules?.error);
    const failedReview = communityReport.reviews.some((review) => !review.passed);
    return failedMerge || failedRuleApply || blockedRuleApply || failedRuleQuery || failedReview;
}

function printCommunityReport(report) {
    if (report.rules) {
        if (report.rules.error) {
            console.log(`\nCommunity-review update failed: ${report.rules.error}`);
        } else {
            console.log(
                `\nCommunity-review rules: current=${report.rules.currentSpec}, ` +
                    `latest=${report.rules.latestVersion}`,
            );
            for (const project of report.rules.projects) {
                const state = project.current
                    ? 'current'
                    : project.writable
                        ? `will update ${project.changes.join(', ')}`
                        : `blocked: ${project.reason}`;
                console.log(`${project.project}: ${state}`);
            }
            if (report.rules.results?.length) {
                for (const result of report.rules.results) {
                    console.log(
                        `${result.project}: ${result.synced ? 'synced' : `blocked (${result.reason})`}`,
                    );
                }
            }
        }
    }
    for (const review of report.reviews) {
        console.log(`${review.project}: ${review.passed ? 'PASS' : 'FAIL'}`);
        if (!review.passed && review.output) process.stderr.write(`${review.output}\n`);
    }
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
        case 'community-review': {
            if (process.env.OBSIDIANSUITE_REVIEW === '1') {
                fail('Refusing nested community-review suite traversal.');
            }
            const parsed = parseMaintenanceArguments(argv.slice(1));
            if (parsed.options.bot !== 'all') fail('The --bot option is only valid with bot-prs or maintain.');
            if (parsed.options.apply && !parsed.options.updateRules) {
                fail('Use --apply only with --update-rules for community-review.');
            }
            const report = communityReviewMaintenance(inventory, parsed.targets, {
                apply: parsed.options.apply,
                updateRules: parsed.options.updateRules,
                capture: parsed.options.json,
            });
            if (parsed.options.json) console.log(JSON.stringify(report, null, 2));
            else printCommunityReport(report);
            if (maintenanceFailed([], report)) process.exitCode = 1;
            return;
        }
        case 'community-review-sync': {
            if (!inventory.suite.communityReview) fail('Inventory has no community-review configuration.');
            const parsed = parseMaintenanceArguments(argv.slice(1));
            if (parsed.options.updateRules || parsed.options.bot !== 'all') {
                fail('community-review-sync only accepts project names, --apply and --json.');
            }
            const projects = selectCommunityReviewProjectSet(inventory, parsed.targets);
            const plans = projects.map((project) => planCommunityReviewProject(inventory, project));
            const results = parsed.options.apply
                ? plans.map((plan) =>
                    plan.writable
                        ? syncCommunityReviewProject(
                            inventory,
                            findProject(inventory, plan.project),
                        )
                        : { project: plan.project, synced: false, reason: plan.reason },
                )
                : plans;
            if (parsed.options.json) console.log(JSON.stringify(results, null, 2));
            else for (const result of results) {
                if ('synced' in result) {
                    console.log(
                        `${result.project}: ${
                            result.synced
                                ? result.configChanged || result.packageChanged || result.lockChanged
                                    ? 'updated'
                                    : 'current'
                                : `blocked (${result.reason})`
                        }`,
                    );
                } else {
                    console.log(
                        `${result.project}: ${
                            result.current
                                ? 'current'
                                : result.writable
                                    ? `would update ${result.changes.join(', ')}`
                                    : `blocked (${result.reason})`
                        }`,
                    );
                }
            }
            if (
                parsed.options.apply &&
                results.some((result) => 'synced' in result && !result.synced)
            ) {
                process.exitCode = 1;
            }
            return;
        }
        case 'bot-prs': {
            const parsed = parseMaintenanceArguments(argv.slice(1));
            if (parsed.options.updateRules) fail('Use community-review --update-rules for rule updates.');
            const projects = selectProjectSet(inventory, parsed.targets);
            const plans = botPullRequestMaintenance(inventory, projects, {
                apply: parsed.options.apply,
                bot: parsed.options.bot,
                quiet: parsed.options.json,
            });
            if (parsed.options.json) console.log(JSON.stringify(plans, null, 2));
            else for (const plan of plans) printBotPullRequestPlan(plan);
            if (maintenanceFailed(plans, { reviews: [] })) process.exitCode = 1;
            return;
        }
        case 'maintain': {
            const parsed = parseMaintenanceArguments(argv.slice(1));
            const selected = selectMaintenanceProjectSet(inventory, parsed.targets);
            const reviewSelected = selected.filter((project) => project.communityReview);
            const botPlans = botPullRequestMaintenance(inventory, selected, {
                apply: parsed.options.apply,
                bot: parsed.options.bot,
                quiet: parsed.options.json,
            });
            const communityReport = reviewSelected.length
                ? communityReviewMaintenance(
                    inventory,
                    reviewSelected.map((project) => project.name),
                    {
                        apply: parsed.options.apply,
                        updateRules: true,
                        capture: parsed.options.json,
                    },
                )
                : { apply: parsed.options.apply, updateRules: true, rules: null, reviews: [] };
            const report = { botPullRequests: botPlans, community: communityReport };
            if (parsed.options.json) console.log(JSON.stringify(report, null, 2));
            else {
                for (const plan of botPlans) printBotPullRequestPlan(plan);
                printCommunityReport(communityReport);
            }
            if (maintenanceFailed(botPlans, communityReport)) process.exitCode = 1;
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
        case 'instructions-sync':
        case 'instructions-bootstrap': {
            if (!inventory.suite.agentInstructions) fail('Inventory has no suite instruction configuration.');
            const targets = argv.slice(1).filter((arg) => arg !== '--json');
            if (targets.length > 1 || targets.some((arg) => arg.startsWith('--')) ||
                (['instructions-sync', 'instructions-bootstrap'].includes(command) && targets.length !== 1)) {
                fail(`usage: inventory.mjs ${command} ${['instructions-sync', 'instructions-bootstrap'].includes(command) ? '<project|all>' : '[project|all]'} [--json]`);
            }
            const results = selectProjects(inventory, targets[0]).map((project) =>
                command === 'instructions-sync'
                    ? syncProjectInstructions(inventory, project)
                    : command === 'instructions-bootstrap'
                        ? bootstrapProjectInstructions(inventory, project)
                    : inspectProjectInstructions(inventory, project),
            );
            if (wantsJson) console.log(JSON.stringify(results, null, 2));
            else for (const result of results) printInstructionState(result);
            if (results.some((result) => !result.current)) process.exitCode = 1;
            return;
        }
        default:
            console.log(
                'usage: inventory.mjs status | use-local <project|all> | use-tag <project|all> <tag> | check <project|all> | community-review [project...] [--update-rules] [--apply] [--json] | community-review-sync [project...] [--apply] [--json] | bot-prs [project...] [--bot dependabot|sourcery|all] [--apply] [--json] | maintain [project...] [--bot dependabot|sourcery|all] [--apply] [--json] | impact [project] [--json] | release-check [project|all] [--json] | instructions-check [project|all] [--json] | instructions-sync <project|all> [--json] | instructions-bootstrap <project|all> [--json]',
            );
    }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) main();
