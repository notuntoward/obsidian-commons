import { describe, expect, it, vi } from 'vitest';
import type { App } from 'obsidian';
import { dispatchLinkActivation, onLinkActivation, registerNativeLinkActivation } from '../src/links';

describe('keyboard link activation handoff', () => {
    it.each([false, true])('checks and claims once in the target document (popout=%s)', (popout) => {
        const doc = popout ? document.implementation.createHTMLDocument() : document;
        const target = doc.createElement('a');
        doc.body.append(target);
        const handler = vi.fn(() => true);
        const cleanup = onLinkActivation(doc, handler);
        expect(dispatchLinkActivation(target, true)).toBe(true);
        expect(handler).toHaveBeenLastCalledWith(target, true);
        expect(dispatchLinkActivation(target, false)).toBe(true);
        expect(handler).toHaveBeenLastCalledWith(target, false);
        expect(handler).toHaveBeenCalledTimes(2);
        cleanup();
        expect(dispatchLinkActivation(target, false)).toBe(false);
        target.remove();
    });

    it('falls through without a receiver or when a receiver declines', () => {
        const target = document.createElement('a');
        const cleanup = onLinkActivation(target, () => false);
        expect(dispatchLinkActivation(target, false)).toBe(false);
        expect(dispatchLinkActivation(null, false)).toBe(false);
        cleanup();
    });

    it('works across separately loaded commons module copies', async () => {
        const target = document.createElement('a');
        const handler = vi.fn(() => true);
        const cleanup = onLinkActivation(target, handler);
        vi.resetModules();
        const other = await import('../src/links');
        expect(other.dispatchLinkActivation(target, false)).toBe(true);
        expect(handler).toHaveBeenCalledOnce();
        cleanup();
    });

    it('wraps native checking/execution without losing fallback or callback context, and restores on unload', () => {
        const target = document.createElement('a');
        const original = vi.fn(function (this: unknown, checking: boolean) { return checking ? true : undefined; });
        const command = { checkCallback: original };
        const app = Object.assign({} as App, { commands: { commands: { 'editor:follow-link': command } } });
        const cleanup = registerNativeLinkActivation(app, () => target);
        expect(cleanup).not.toBeNull();
        expect(command.checkCallback(true)).toBe(true);
        expect(original).toHaveBeenLastCalledWith(true);
        expect(original.mock.contexts[0]).toBe(command);
        const handler = vi.fn(() => true);
        const stop = onLinkActivation(target, handler);
        original.mockClear();
        expect(command.checkCallback(true)).toBe(true);
        expect(command.checkCallback(false)).toBe(true);
        expect(original.mock.calls).toEqual([[true], [true]]);
        expect(handler.mock.calls).toEqual([[target, true], [target, false]]);
        stop();
        cleanup!();
        expect(command.checkCallback).toBe(original);
    });

    it('becomes inert if another plugin wrapped the command later, without replacing that wrapper', () => {
        const original = vi.fn((_checking: boolean) => true);
        const command = { checkCallback: original };
        const app = Object.assign({} as App, { commands: { commands: { 'editor:follow-link': command } } });
        const target = document.createElement('a');
        const cleanup = registerNativeLinkActivation(app, () => target)!;
        const wrapped = command.checkCallback;
        const later = vi.fn((checking: boolean) => wrapped(checking));
        command.checkCallback = later;
        const handler = vi.fn(() => true);
        const stop = onLinkActivation(target, handler);
        cleanup();
        expect(command.checkCallback).toBe(later);
        command.checkCallback(false);
        expect(handler).not.toHaveBeenCalled();
        expect(original).toHaveBeenCalledOnce();
        stop();
    });

    it('reports an unavailable native command with a null registration result', () => {
        expect(registerNativeLinkActivation({} as App, () => null)).toBeNull();
    });

    it('does not claim an editor URL when the native token check says it is not a link', () => {
        const original = vi.fn((_checking: boolean) => false);
        const command = { checkCallback: original };
        const app = Object.assign({} as App, { commands: { commands: { 'editor:follow-link': command } } });
        const target = document.createElement('div');
        const handler = vi.fn(() => true);
        const stop = onLinkActivation(target, handler);
        const cleanup = registerNativeLinkActivation(app, () => target)!;
        expect(command.checkCallback(false)).toBe(false);
        expect(handler).not.toHaveBeenCalled();
        stop();
        cleanup();
    });

    it.each([false, true])('uses the active document by default, including pop-outs (popout=%s)', (popout) => {
        const doc = popout ? document.implementation.createHTMLDocument() : document;
        const target = doc.createElement('a');
        doc.body.append(target);
        const old = Object.getOwnPropertyDescriptor(doc, 'activeElement');
        Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => target });
        vi.stubGlobal('activeDocument', doc);
        const original = vi.fn((_checking: boolean) => true);
        const command = { checkCallback: original };
        const app = Object.assign({} as App, { commands: { commands: { 'editor:follow-link': command } } });
        const handler = vi.fn(() => true);
        const stop = onLinkActivation(target, handler);
        const cleanup = registerNativeLinkActivation(app)!;
        try {
            expect(command.checkCallback(false)).toBe(true);
            expect(handler).toHaveBeenCalledWith(target, false);
        } finally {
            cleanup();
            stop();
            vi.unstubAllGlobals();
            if (old) Object.defineProperty(doc, 'activeElement', old);
            else Reflect.deleteProperty(doc, 'activeElement');
            target.remove();
        }
    });
});
