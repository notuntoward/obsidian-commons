// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

const inventoryModuleUrl = pathToFileURL(path.resolve(import.meta.dirname, '../scripts/inventory.mjs')).href;

async function inventoryModule() {
    return import(inventoryModuleUrl);
}

const inventory = {
    schemaVersion: 1,
    suite: {
        name: 'example-suite',
        homeProject: 'shared',
        sharedPackage: 'commons',
        sharedPackageSource: 'github:example/shared',
        agentInstructions: {
            file: 'AGENTS.md',
            template: 'docs/templates/suite-impact-stanza.md',
            beginMarker: '<!-- BEGIN SUITE IMPACT -->',
            endMarker: '<!-- END SUITE IMPACT -->',
            commandPath: 'scripts/inventory.mjs',
        },
        communityReview: {
            configFile: 'eslint.community-review.config.mjs',
            script: 'eslint . --config eslint.community-review.config.mjs --max-warnings=0',
            dependency: 'eslint-plugin-obsidianmd',
            dependencyVersion: '^0.6.0',
        },
    },
    projects: [
        {
            name: 'shared',
            path: '.',
            kind: 'library',
            adoptionBranch: 'shared-adoption',
            check: 'npm run check',
            communityReview: true,
        },
        {
            name: 'alpha',
            path: '../alpha',
            kind: 'app',
            host: 'obsidian',
            adoptionBranch: 'shared-adoption',
            check: 'npm run build',
            sharedDependencies: ['commons'],
            communityReview: true,
        },
        {
            name: 'beta',
            path: '../beta',
            kind: 'app',
            host: 'obsidian',
            adoptionBranch: 'shared-adoption',
            check: 'npm run build',
            sharedDependencies: ['commons'],
        },
        {
            name: 'gamma',
            path: '../gamma',
            kind: 'app',
            host: 'obsidian',
            adoptionBranch: 'shared-adoption',
            check: 'npm run build',
            sharedDependencies: ['commons'],
        },
        {
            name: 'companion',
            path: '../companion',
            kind: 'plugin',
            host: 'zotero',
            adoptionBranch: 'shared-adoption',
            check: 'npm run build',
        },
    ],
    relationships: [
        {
            kind: 'protocol',
            projects: ['alpha', 'companion'],
            contract: 'lit-note-http',
            surfaces: ['lit-note'],
        },
    ],
};

describe('suite inventory', () => {
    it('loads the declared suite inventory', async () => {
        const { loadInventory } = await inventoryModule();

        const actual = loadInventory();
        expect(actual.suite.homeProject).toBe('obsidian-commons');
        expect(actual.projects.map((project: { name: string }) => project.name)).toContain(
            'zotero-obsidian-companion',
        );
        expect(
            actual.relationships.some((relationship: { contract: string }) =>
                relationship.contract.includes('lit-note'),
            ),
        ).toBe(true);
    });

    it('extracts unique commons sub-path imports', async () => {
        const { extractSharedImports } = await inventoryModule();

        expect(
            extractSharedImports(
                [
                    "import { forEachWindow } from 'commons/windows';",
                    'const model = await import("commons/workspace");',
                    "import 'commons/windows';",
                    "import type { Search } from 'commons/search/behavior';",
                    "import { unrelated } from 'other/windows';",
                ].join('\n'),
                'commons',
            ),
        ).toEqual(['search/behavior', 'windows', 'workspace']);
    });

    it('replaces only the marked block and preserves CRLF and surrounding rules', async () => {
        const { renderManagedInstructions, upsertManagedInstructions } = await inventoryModule();

        const managed = renderManagedInstructions(inventory, {
            path: '../alpha',
        });
        const old = [
            '# Agent rules',
            '',
            '<!-- BEGIN SUITE IMPACT -->',
            'Old duplicated text.',
            '<!-- END SUITE IMPACT -->',
            '',
            '## Project rules',
            '',
            'Keep this.',
            '',
        ].join('\r\n');
        const updated = upsertManagedInstructions(old, managed, inventory.suite.agentInstructions);

        expect(managed).toContain('node ../obsidian-commons/scripts/inventory.mjs impact');
        expect(managed).toContain('src/links/formats.json');
        expect(managed).toContain('commons/links');
        expect(updated).toBe(
            `# Agent rules\r\n\r\n${managed.replaceAll('\n', '\r\n')}\r\n\r\n## Project rules\r\n\r\nKeep this.\r\n`,
        );
        expect(upsertManagedInstructions(updated, managed, inventory.suite.agentInstructions)).toBe(updated);
    });

    it('rejects missing, duplicate, or reversed markers instead of guessing what to replace', async () => {
        const { upsertManagedInstructions } = await inventoryModule();
        const config = inventory.suite.agentInstructions;
        const { beginMarker: begin, endMarker: end } = config;
        for (const text of ['## Suite impact\nLocal text', `${begin}\n${begin}\n${end}`, `${end}\n${begin}`]) {
            expect(() => upsertManagedInstructions(text, 'replacement', config)).toThrow(/markers/i);
        }
    });

    it('checks drift without writing and syncs only on the adoption branch without unrelated edits', async () => {
        const { inspectProjectInstructions, syncProjectInstructions } = await inventoryModule();
        const dir = mkdtempSync(path.join(tmpdir(), 'commons-instructions-'));
        const project = { ...inventory.projects[1], path: dir };
        const file = path.join(dir, 'AGENTS.md');
        const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' });
        const original = '# Local rules\n\n<!-- BEGIN SUITE IMPACT -->\nOld text\n<!-- END SUITE IMPACT -->\n';
        try {
            git('init', '-q', '-b', 'other');
            writeFileSync(file, original);
            expect(inspectProjectInstructions(inventory, project)).toMatchObject({ current: false });
            expect(syncProjectInstructions(inventory, project)).toMatchObject({ reason: /expected shared-adoption/ });
            git('symbolic-ref', 'HEAD', 'refs/heads/shared-adoption');
            git('add', '--', 'AGENTS.md');
            expect(syncProjectInstructions(inventory, project)).toMatchObject({ reason: /staged or unrelated/ });
            git('rm', '--cached', '--', 'AGENTS.md');
            writeFileSync(path.join(dir, 'unrelated.txt'), 'local work');
            expect(syncProjectInstructions(inventory, project)).toMatchObject({ reason: /staged or unrelated/ });
            expect(readFileSync(file, 'utf8')).toBe(original);
            rmSync(path.join(dir, 'unrelated.txt'));
            expect(syncProjectInstructions(inventory, project)).toMatchObject({ current: true, synced: true });
            expect(readFileSync(file, 'utf8')).toMatch(/^# Local rules\n\n<!-- BEGIN SUITE IMPACT -->\n\n## Suite impact/);
            expect(inspectProjectInstructions(inventory, project)).toMatchObject({ current: true });
            expect(syncProjectInstructions(inventory, project).synced).toBeUndefined();
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it('validates unique projects and known relationship endpoints', async () => {
        const { validateInventory } = await inventoryModule();

        expect(() => validateInventory(inventory)).not.toThrow();
        expect(() =>
            validateInventory({
                ...inventory,
                relationships: [{ kind: 'protocol', projects: ['alpha', 'missing'] }],
            }),
        ).toThrow(/missing/);
        expect(() =>
            validateInventory({
                ...inventory,
                projects: [...inventory.projects, inventory.projects[1]],
            }),
        ).toThrow(/alpha/);
    });

    it('syncs a local community-review gate without introducing suite traversal', async () => {
        const { syncCommunityReviewProject } = await inventoryModule();
        const root = mkdtempSync(path.join(tmpdir(), 'commons-community-review-'));
        const home = path.join(root, 'shared');
        const consumer = path.join(root, 'alpha');
        const localInventory = {
            ...inventory,
            projects: inventory.projects.map((project) => ({
                ...project,
                path: project.name === 'shared' ? home : project.name === 'alpha' ? consumer : project.path,
            })),
        };
        const git = (...args: string[]) => execFileSync('git', args, { cwd: consumer, stdio: 'pipe' });
        try {
            mkdirSync(home);
            mkdirSync(consumer);
            writeFileSync(path.join(home, inventory.suite.communityReview.configFile), 'export default [];\\n');
            writeFileSync(
                path.join(consumer, 'package.json'),
                `${JSON.stringify({
                    name: 'alpha',
                    scripts: { lint: 'eslint .', check: 'npm run lint && npm run typecheck' },
                    devDependencies: {},
                }, null, 2)}\n`,
            );
            git('init', '-q', '-b', 'shared-adoption');
            const result = syncCommunityReviewProject(
                localInventory,
                localInventory.projects[1],
                { install: false, skipPreflight: true },
            );
            expect(result).toMatchObject({ project: 'alpha', synced: true, configChanged: true, packageChanged: true });
            const packageJson = JSON.parse(readFileSync(path.join(consumer, 'package.json'), 'utf8'));
            expect(packageJson.scripts.check).toBe(
                'npm run lint && npm run lint:community-review && npm run typecheck',
            );
            expect(packageJson.scripts['lint:community-review']).not.toContain('inventory.mjs');
            expect(packageJson.devDependencies['eslint-plugin-obsidianmd']).toBe('^0.6.0');
            expect(readFileSync(path.join(consumer, inventory.suite.communityReview.configFile), 'utf8')).toBe(
                'export default [];\\n',
            );
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it('parses positional maintenance targets and implicit commons selection', async () => {
        const {
            parseMaintenanceArguments,
            selectCommunityReviewProjectSet,
            selectMaintenanceProjectSet,
        } = await inventoryModule();

        expect(
            parseMaintenanceArguments([
                'alpha',
                'beta',
                '--apply',
                '--update-rules',
                '--bot=sourcery',
                '--json',
            ]),
        ).toEqual({
            targets: ['alpha', 'beta'],
            options: {
                apply: true,
                dryRun: false,
                json: true,
                updateRules: true,
                bot: 'sourcery',
            },
        });
        expect(() => parseMaintenanceArguments(['--apply', '--dry-run'])).toThrow(/combine/);

        expect(
            selectCommunityReviewProjectSet(inventory, ['alpha'], { includeCommons: true })
                .map((project: { name: string }) => project.name),
        ).toEqual(['shared', 'alpha']);
        expect(
            selectMaintenanceProjectSet(inventory, ['alpha'])
                .map((project: { name: string }) => project.name),
        ).toEqual(['shared', 'alpha']);
        expect(
            selectMaintenanceProjectSet(inventory, ['companion'])
                .map((project: { name: string }) => project.name),
        ).toEqual(['companion']);
        expect(() => selectCommunityReviewProjectSet(inventory, ['all', 'alpha'])).toThrow(/all/);
    });

    it('preserves the declared version range when planning an Obsidian rules update', async () => {
        const { currentDependencyVersion, dependencySpecForLatest } = await inventoryModule();

        expect(currentDependencyVersion('^0.6.0')).toBe('0.6.0');
        expect(dependencySpecForLatest('^0.6.0', '0.7.0')).toBe('^0.7.0');
        expect(dependencySpecForLatest('~0.6.0', '0.6.1')).toBe('~0.6.1');
    });

    it('classifies and gates Dependabot and Sourcery pull requests conservatively', async () => {
        const { assessBotPullRequest, classifyBotPullRequest } = await inventoryModule();
        const clean = {
            number: 1,
            author: { login: 'app/dependabot' },
            headRefName: 'dependabot/npm_and_yarn/example',
            isDraft: false,
            mergeable: 'MERGEABLE',
            mergeStateStatus: 'CLEAN',
            reviewDecision: 'APPROVED',
            statusCheckRollup: [{ name: 'build', status: 'COMPLETED', conclusion: 'SUCCESS' }],
        };
        expect(classifyBotPullRequest(clean)).toBe('dependabot');
        expect(assessBotPullRequest(clean, 'dependabot')).toMatchObject({
            selected: true,
            eligible: true,
            approvalNeeded: false,
        });

        const sourceryReview = {
            ...clean,
            number: 2,
            author: { login: 'sourcery-ai[bot]' },
            headRefName: 'sourcery/refactor',
            mergeStateStatus: 'BLOCKED',
            reviewDecision: 'REVIEW_REQUIRED',
        };
        expect(assessBotPullRequest(sourceryReview, 'sourcery')).toMatchObject({
            bot: 'sourcery',
            eligible: true,
            approvalNeeded: true,
        });
        expect(
            assessBotPullRequest(
                {
                    ...sourceryReview,
                    reviewDecision: 'CHANGES_REQUESTED',
                },
                'sourcery',
            ),
        ).toMatchObject({ eligible: false, reasons: expect.arrayContaining(['changes requested']) });
        expect(assessBotPullRequest(clean, 'sourcery')).toMatchObject({
            selected: false,
            eligible: false,
        });
    });

    it('finds only consumers affected by a changed shared-library surface', async () => {
        const { calculateImpact } = await inventoryModule();

        const impact = calculateImpact(inventory, {
            projectName: 'shared',
            changedFiles: ['src/windows/windows.ts'],
            importsByProject: {
                alpha: ['windows', 'workspace'],
                beta: ['windows'],
                gamma: ['color'],
            },
        });

        expect(impact.surfaces).toEqual(['windows']);
        expect(impact.requiredChecks).toEqual(['alpha', 'beta']);
        expect(impact.symmetryCandidates).toEqual([]);
        expect(impact.contracts).toEqual([]);
    });

    it('separates required contracts from same-surface review candidates', async () => {
        const { calculateImpact } = await inventoryModule();

        const impact = calculateImpact(inventory, {
            projectName: 'alpha',
            changedFiles: ['src/main.ts'],
            changedSurfaces: ['windows'],
            importsByProject: {
                alpha: ['windows', 'workspace'],
                beta: ['windows'],
                gamma: ['color'],
            },
        });

        expect(impact.requiredChecks).toEqual(['alpha', 'companion']);
        expect(impact.symmetryCandidates).toEqual(['beta']);
        expect(impact.contracts.map((contract: { project: string }) => contract.project)).toEqual([
            'companion',
        ]);
    });

    it('does not select application checks for instruction-only changes', async () => {
        const { calculateImpact } = await inventoryModule();

        const impact = calculateImpact(inventory, {
            projectName: 'alpha',
            changedFiles: ['AGENTS.md'],
            importsByProject: {
                alpha: ['windows'],
                beta: ['windows'],
            },
        });

        expect(impact.validationScope).toBe('instructions-only');
        expect(impact.requiredChecks).toEqual([]);
        expect(impact.symmetryCandidates).toEqual([]);
        expect(impact.contracts).toEqual([
            expect.objectContaining({ project: 'companion', required: false }),
        ]);
    });

    it('runs npm-based project checks through the Windows-safe npm entry point', async () => {
        const { runCheck } = await inventoryModule();
        const dir = mkdtempSync(path.join(tmpdir(), 'commons-inventory-check-'));
        const previousExitCode = process.exitCode;
        try {
            writeFileSync(
                path.join(dir, 'package.json'),
                JSON.stringify({
                    scripts: {
                        check: "node -e \"require('node:fs').writeFileSync('check-ran', 'ok')\"",
                    },
                }),
            );

            runCheck({ name: 'fixture', path: dir, check: 'npm run check' });

            expect(readFileSync(path.join(dir, 'check-ran'), 'utf8')).toBe('ok');
        } finally {
            process.exitCode = previousExitCode;
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it('distinguishes a bundled local build from a reproducible release source', async () => {
        const { assessRelease } = await inventoryModule();

        const project = {
            version: '1.2.3',
            sharedDependencies: ['commons'],
            release: {
                artifacts: ['main.js', 'manifest.json'],
                requirePinnedSharedDependencies: true,
            },
        };
        const artifacts = new Set(['main.js', 'manifest.json']);

        const local = assessRelease(project, {
            packageJson: { devDependencies: { commons: 'file:../shared' } },
            lockfile: { packages: { 'node_modules/commons': { resolved: '../shared', link: true } } },
            manifest: { version: '1.2.3' },
            artifacts,
        });
        expect(local.runtimeArtifactsReady).toBe(true);
        expect(local.reproducibleSourceReady).toBe(false);
        expect(local.blockers).toContainEqual(expect.stringContaining('file:'));

        const pinned = assessRelease(project, {
            packageJson: { devDependencies: { commons: 'github:example/shared#v1.2.3' } },
            lockfile: {
                packages: {
                    'node_modules/commons': {
                        resolved:
                            'git+ssh://git@github.com/example/shared.git#0123456789abcdef0123456789abcdef01234567',
                    },
                },
            },
            manifest: { version: '1.2.3' },
            artifacts,
        });
        expect(pinned.runtimeArtifactsReady).toBe(true);
        expect(pinned.reproducibleSourceReady).toBe(true);
        expect(pinned.blockers).toEqual([]);
    });
});
