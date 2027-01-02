import { App } from 'obsidian';
import { describe, expect, it, vi } from 'vitest';
import { registerPdfFeatureOwner, registerPdfSharedFeature } from '../src/pdf';

describe('PDF feature ownership', () => {
    it('transfers keyboard ownership without overlapping owners', () => {
        const app = new App();
        const events: string[] = [];
        const install = (name: string) => () => {
            events.push(`start ${name}`);
            return () => events.push(`stop ${name}`);
        };
        const fallback = registerPdfFeatureOwner(app, 'keyboard', 10, install('HTML++'));
        const primary = registerPdfFeatureOwner(app, 'keyboard', 0, install('Steady Links'));
        primary();
        fallback();
        expect(events).toEqual([
            'start HTML++',
            'stop HTML++',
            'start Steady Links',
            'stop Steady Links',
            'start HTML++',
            'stop HTML++',
        ]);
    });

    it('keeps the primary owner when a fallback registers later', () => {
        const app = new App();
        const primaryStop = vi.fn();
        const primaryStart = vi.fn(() => primaryStop);
        const fallbackStop = vi.fn();
        const fallbackStart = vi.fn(() => fallbackStop);
        const primary = registerPdfFeatureOwner(app, 'keyboard', 0, primaryStart);
        const fallback = registerPdfFeatureOwner(app, 'keyboard', 10, fallbackStart);
        expect(fallbackStart).not.toHaveBeenCalled();
        primary();
        expect(primaryStop).toHaveBeenCalledOnce();
        expect(fallbackStart).toHaveBeenCalledOnce();
        fallback();
        fallback();
        expect(fallbackStop).toHaveBeenCalledOnce();
    });

    it('arbitrates different PDF features independently', () => {
        const app = new App();
        const stopKeyboard = vi.fn();
        const keyboard = registerPdfFeatureOwner(app, 'keyboard', 0, () => stopKeyboard);
        const reading = registerPdfFeatureOwner(app, 'reading', 10, () => vi.fn());
        expect(stopKeyboard).not.toHaveBeenCalled();
        reading();
        expect(stopKeyboard).not.toHaveBeenCalled();
        keyboard();
        expect(stopKeyboard).toHaveBeenCalledOnce();
    });

    it('restores the fallback and surfaces an owner installation failure', () => {
        const app = new App();
        const stop = vi.fn();
        const install = vi.fn(() => stop);
        const fallback = registerPdfFeatureOwner(app, 'keyboard', 10, install);
        expect(() => registerPdfFeatureOwner(app, 'keyboard', 0, () => {
            throw new Error('installation failed');
        })).toThrow('installation failed');
        expect(stop).toHaveBeenCalledOnce();
        expect(install).toHaveBeenCalledTimes(2);
        fallback();
        expect(stop).toHaveBeenCalledTimes(2);
    });

    it('keeps an unchanged shared feature alive until its last user unloads', () => {
        const app = new App();
        const stop = vi.fn();
        const firstInstall = vi.fn(() => stop);
        const secondInstall = vi.fn(() => vi.fn());
        const first = registerPdfSharedFeature(app, 'embed', firstInstall);
        const second = registerPdfSharedFeature(app, 'embed', secondInstall);
        first();
        expect(stop).not.toHaveBeenCalled();
        expect(secondInstall).not.toHaveBeenCalled();
        second();
        second();
        expect(stop).toHaveBeenCalledOnce();
    });

    it('shares indexed PDF viewers between independently bundled copies', async () => {
        vi.resetModules();
        const first = await import('../src/internals');
        vi.resetModules();
        const second = await import('../src/internals');
        const containerEl = document.createElement('div');
        containerEl.className = 'pdf-embed';
        const component = { containerEl };
        first.rememberPdfEmbedComponent(component);
        expect(second.getPdfEmbedComponentFor(containerEl)).toBe(component);
    });

    it('finds an embed that was created detached and then moved into a pop-out document', async () => {
        const { rememberPdfEmbedComponent, getPdfEmbedComponentFor } = await import('../src/internals');
        const containerEl = document.createElement('div');
        containerEl.className = 'pdf-embed';
        const component = { containerEl };
        rememberPdfEmbedComponent(component);
        const popout = document.implementation.createHTMLDocument();
        const popover = popout.createElement('div');
        popout.body.append(popover);
        popover.append(popout.adoptNode(containerEl));
        expect(getPdfEmbedComponentFor(popover)).toBe(component);
    });
});
