// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { transformSync } from 'esbuild';
import { describe, expect, it, vi } from 'vitest';
import type { App, TFile } from 'obsidian';
import type * as Protocol from '../src/youtube/transcript-updates';

function independentBundle(): typeof Protocol {
    const source = readFileSync(path.resolve(import.meta.dirname, '../src/youtube/transcript-updates.ts'), 'utf8');
    const code = transformSync(source, { loader: 'ts', format: 'cjs' }).code;
    const module = { exports: {} };
    new Function('module', 'exports', code)(module, module.exports);
    return module.exports as typeof Protocol;
}

function application() {
    const events = new EventEmitter();
    const app = { workspace: {
        trigger: events.emit.bind(events),
        on: (name: string, callback: (...args: unknown[]) => void) => {
            events.on(name, callback);
            return { name, callback };
        },
    } } as unknown as App;
    return { app, events };
}

describe('cross-bundle transcript update approvals', () => {
    it('works without an installed transcript protector', () => {
        const { app } = application();
        const sender = independentBundle();
        expect(() => sender.approveTranscriptUpdate(app, { path: 'note.md' } as TFile, 'body')()).not.toThrow();
    });

    it('passes exact content and revocation between independently loaded bundles', () => {
        const sender = independentBundle();
        const receiver = independentBundle();
        expect(sender.approveTranscriptUpdate).not.toBe(receiver.approveTranscriptUpdate);
        const { app, events } = application();
        const file = { path: 'note.md' } as TFile;
        const revoke = vi.fn();
        const approve = vi.fn(() => revoke);
        receiver.onTranscriptUpdateApproval(app, approve);

        const cancel = sender.approveTranscriptUpdate(app, file, 'replacement body', true);

        expect(approve).toHaveBeenCalledExactlyOnceWith(file, 'replacement body', true);
        expect(revoke).not.toHaveBeenCalled();
        cancel();
        cancel();
        expect(revoke).toHaveBeenCalledOnce();
        events.removeAllListeners();
        sender.approveTranscriptUpdate(app, file, 'after unload');
        expect(approve).toHaveBeenCalledOnce();
    });

    it('notifies a separately bundled folding receiver when an external creator reopens a note', () => {
        const sender = independentBundle();
        const receiver = independentBundle();
        const { app } = application();
        const opened = vi.fn();
        const file = { path: 'note.md' } as TFile;
        receiver.onTranscriptNoteOpened(app, opened);
        sender.notifyTranscriptNoteOpened(app, file);
        expect(opened).toHaveBeenCalledExactlyOnceWith(file);
    });

    it('does not send approvals to another vault/application', () => {
        const sender = independentBundle();
        const receiver = independentBundle();
        const first = application();
        const second = application();
        const approve = vi.fn(() => vi.fn());
        receiver.onTranscriptUpdateApproval(first.app, approve);
        sender.approveTranscriptUpdate(second.app, { path: 'note.md' } as TFile, 'body');
        expect(approve).not.toHaveBeenCalled();
    });
});
