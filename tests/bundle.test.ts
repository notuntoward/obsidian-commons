// @vitest-environment node
import { describe, it, expect } from 'vitest';
import * as esbuild from 'esbuild';
import builtins from 'builtin-modules';
import * as path from 'path';

/**
 * A plugin ships ONE main.js, so commons is linked in by the plugin's esbuild.
 * This proves every entry point bundles the way a plugin would bundle it:
 * 'obsidian' left external, no Node/Electron code dragged into entries that
 * do not own it. (Entry points that need Electron live under their own subpath.)
 */
const entries = ['workspace', 'windows', 'modal', 'geometry', 'search'];

describe('bundling', () => {
    for (const entry of entries) {
        it('bundles ' + entry + ' for a plugin with no node or electron code', async () => {
            const result = await esbuild.build({
                entryPoints: [path.resolve(__dirname, '../src', entry, 'index.ts')],
                bundle: true,
                write: false,
                format: 'cjs',
                target: 'es2018',
                platform: 'browser',
                external: ['obsidian', 'electron', ...builtins],
                logLevel: 'silent',
            });
            const out = result.outputFiles[0].text;
            expect(out).not.toMatch(/require\(["']electron["']\)/);
            expect(out).not.toMatch(/child_process/);
            expect(out).not.toMatch(/require\(["'](fs|os|path)["']\)/);
        });
    }
});
