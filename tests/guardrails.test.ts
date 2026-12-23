import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Structural invariants for commons. Each one encodes a failure this ecosystem
 * has actually shipped (see docs/ARCHITECTURE.md and the consumer repos'
 * AGENTS.md). Static, text-level checks: they catch the PATTERN being
 * reintroduced anywhere, not just where an editing session happened to look.
 * If a check blocks a genuine, reviewed exception, change the check and keep
 * the reasoning next to it; never just delete it.
 */

const SRC = path.resolve(__dirname, '../src');

function sourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? sourceFiles(full) : full.endsWith('.ts') ? [full] : [];
    });
}

function stripComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const files = sourceFiles(SRC).map((file) => ({
    file,
    rel: path.relative(SRC, file).replace(/\\/g, '/'),
    code: stripComments(fs.readFileSync(file, 'utf-8')),
}));
const library = files.filter((f) => !f.rel.startsWith('testing/'));

describe('commons guardrails', () => {
    it('deferred control focus checks leaf ownership before calling the consumer', () => {
        const actions = library.find((f) => f.rel === 'workspace/actions.ts')!.code;
        const focus = actions.slice(actions.indexOf('export async function revealAndFocusLeaf'), actions.indexOf('export function focusLeafAndWindow'));
        expect(focus).toContain('requestFrameIn(win,');
        expect(focus).toContain('isLeafDetached(leaf)');
        expect(focus).toContain('getActiveWorkspaceLeaf(app.workspace) !== activatedLeaf');
        expect(focus).toContain('focusRequests.get(app) !== request');
        expect(focus.indexOf('getActiveWorkspaceLeaf(app.workspace) !== activatedLeaf')).toBeLessThan(
            focus.indexOf('options.onFocus?.(leaf)'),
        );
    });

    it('reads undocumented Obsidian structure only in internals.ts', () => {
        // When Obsidian changes a private field there must be exactly one file to fix.
        const forbidden = [
            /\.(rootSplit|leftSplit|rightSplit|floatingSplit)\b/,
            /\btabHeaderEl\b/,
            /\bloadIfDeferred\b/,
            /\.detached\b/,
            /\.winType\b/,
            // Workspace split children are private; TFolder.children (read as folder.children) is public API.
            /(?<!\bfolder)\.children\b/,
            /\.getContainer\b/,
            /\.internalPlugins\b/,
            /\.hotkeyManager\b/,
            /\.bakedIds\b/,
            /\.bakedHotkeys\b/,
            /\.bake\b/,
            /\.baked\b/,
            /\.commands\b/,
            /\.(getFoldInfo|applyFoldInfo)\b/,
            /\.(tabFocusContainerEl|setTabFocusContainerEl)\b/,
            /\.getConfig\b/,
            /\.(setDimension|setSize)\b/,
            /\.viewRegistry\b/,
        ];
        const offenders = library
            .filter((f) => f.rel !== 'internals.ts')
            .flatMap((f) => forbidden.filter((re) => re.test(f.code)).map((re) => f.rel + ' ' + re));
        expect(offenders).toEqual([]);
    });

    it('never detaches anything but a leaf (a manual parent.detach() corrupted the split tree)', () => {
        const offenders = library.flatMap((f) =>
            [...f.code.matchAll(/(\w+)\.detach\(\)/g)]
                .map((m) => m[1])
                .filter((id) => !/leaf/i.test(id))
                .map((id) => f.rel + ' ' + id),
        );
        expect(offenders).toEqual([]);
    });

    it('never calls destructive whole-layout or persistence APIs', () => {
        const forbidden = [
            'requestSaveLayout',
            'getLayout(',
            'setLayout(',
            'workspace.json',
            'saveLocalStorage',
        ];
        const offenders = library.flatMap((f) =>
            forbidden.filter((p) => f.code.includes(p)).map((p) => f.rel + ' ' + p),
        );
        expect(offenders).toEqual([]);
    });

    it('does not fabricate Obsidian file or folder objects', () => {
        const offenders = library
            .filter((f) => /\bnew T(File|Folder)\s*\(/.test(f.code))
            .map((f) => f.rel);
        expect(offenders).toEqual([]);
    });

    it('calls chooser.setSelectedItem only inside modal.ts, never with a boolean (real signature is (index, event?))', () => {
        const offenders = library.flatMap((f) => {
            const calls = [...f.code.matchAll(/\.setSelectedItem\(([^)]*)\)/g)].map((m) => m[1]);
            if (f.rel === 'modal/modal.ts')
                return calls.filter((a) => /\b(true|false)\b/.test(a)).map((a) => f.rel + ' ' + a);
            return calls.map((a) => f.rel + ' ' + a);
        });
        expect(offenders).toEqual([]);
    });

    it('uses no bare main-window globals (document/window/navigator) in library code', () => {
        // Bare globals are the MAIN window. Pop-outs have their own. eslint also enforces this;
        // this test stays independent of the lint config on purpose.
        const re = /(?<![\w.$])(document|window|navigator|localStorage)\b(?!\s*[:?]|\s*=>)/;
        const offenders = library
            .filter((f) => f.rel !== 'internals.ts')
            .flatMap((f) =>
                f.code
                    .split('\n')
                    .filter((line) => re.test(line) && !/typeof (document|window|navigator)/.test(line))
                    .filter((line) => !/['\"].*\b(document|window|navigator)\b.*['\"]/.test(line))
                    .map((line) => f.rel + ': ' + line.trim()),
            );
        expect(offenders).toEqual([]);
    });

    it('keeps native PDF access independent of the PDF++ bridge', () => {
        const native = library.find((f) => f.rel === 'pdf/native.ts');
        expect(native).toBeDefined();
        expect(native!.code).not.toMatch(/pdf-plus|pdfPlus|PDF_PLUS/);
        const offenders = library.filter((f) => f.rel.startsWith('pdf/') && f.rel !== 'pdf/pdf-plus-bridge.ts' && /\.pdfPlus\b/.test(f.code));
        expect(offenders.map((f) => f.rel)).toEqual([]);
    });

    it('keeps preview and area controls free of consumer selectors, keys, and imports', () => {
        // Consumers own link syntax, surfaces, and CSS classes. Commons must stay generic.
        const forbidden = [
            /html-?plus|html\+\+/i,
            /steady-?links/i,
            /keepLinksSteady/,
            /\.hpp-/,
            /hpp[:\-_]/,
            /from\s+['"][^'"]*(html-plus|steady-links)[^'"]*['"]/i,
        ];
        const offenders = library
            .filter((f) => f.rel.startsWith('keyboard-peek/') || f.rel === 'links/embed-resize.ts')
            .flatMap((f) => forbidden.filter((re) => re.test(f.code)).map((re) => f.rel + ' ' + re));
        expect(offenders).toEqual([]);
    });
});
