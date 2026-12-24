// @vitest-environment node
import { describe, it, expect } from 'vitest';
import * as esbuild from 'esbuild';
import { builtinModules as builtins } from 'node:module';
import * as path from 'path';

/**
 * A plugin ships ONE main.js, so commons is linked in by the plugin's esbuild.
 * This proves every entry point bundles the way a plugin would bundle it:
 * 'obsidian' left external, no Node/Electron code dragged into entries that
 * do not own it. (Entry points that need Electron live under their own subpath.)
 *
 * 'commons/os' is desktop-only: it probes window.require/window.electron at
 * runtime but contains no static require() calls for Node or Electron modules,
 * so it still bundles cleanly for esbuild (Electron is listed as external by
 * the plugin's own build config). Its isolation is verified separately below.
 */
const browserCleanEntries = [
    'workspace',
    'windows',
    'modal',
    'geometry',
    'search',
    'color',
    'properties',
    'litnote',
    'youtube',
    'outline',
];

describe('bundling', () => {
    it('keeps the pure property-value entry independent of the Obsidian runtime', async () => {
        const result = await esbuild.build({
            entryPoints: [path.resolve(__dirname, '../src/properties/values.ts')],
            bundle: true,
            write: false,
            format: 'cjs',
            platform: 'browser',
            logLevel: 'silent',
        });
        expect(result.outputFiles[0].text).not.toMatch(/\brequire\(/);
    });

    for (const entry of browserCleanEntries) {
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

    it('bundles os (desktop-only) without static node/electron requires', async () => {
        // commons/os probes Electron at runtime via window.electron / window.require,
        // not via static require() calls.  esbuild with 'electron' external must
        // therefore produce no bare require("electron") or require("child_process") lines
        // (win.require("electron") is a method call on win, not a static module require).
        const result = await esbuild.build({
            entryPoints: [path.resolve(__dirname, '../src/os/index.ts')],
            bundle: true,
            write: false,
            format: 'cjs',
            target: 'es2018',
            platform: 'browser',
            external: ['obsidian', 'electron', ...builtins],
            logLevel: 'silent',
        });
        const out = result.outputFiles[0].text;
        // Must not have a bare (non-method) require("electron") i.e. not preceded by a dot
        expect(out).not.toMatch(/(?<!\.)require\(["']electron["']\)/);
        expect(out).not.toMatch(/(?<!\.)require\(["']child_process["']\)/);
        expect(out).not.toMatch(/(?<!\.)require\(["'](fs|os|path)["']\)/);
    });
});
