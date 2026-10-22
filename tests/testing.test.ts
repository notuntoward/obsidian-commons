import { describe, it, expect } from 'vitest';
import { App, MockApp, MockPlugin, MockPluginSettingTab } from '../src/testing/obsidian-mock';

describe('obsidian-mock exports', () => {
    it('exports App as a constructible class', () => {
        const app = new App();
        expect(app).toBeInstanceOf(MockApp);
    });
});

describe('MockPluginSettingTab', () => {
    it('supports Obsidian 1.14 declarative settings methods', async () => {
        const app = new MockApp();
        const plugin = new MockPlugin(app as any, { id: 'test-plugin', name: 'Test Plugin' });
        plugin.settings = { toggle: true };

        const tab = new MockPluginSettingTab(app, plugin);

        expect(typeof tab.getSettingDefinitions).toBe('function');
        expect(tab.getSettingDefinitions()).toEqual([]);
        expect(tab.getControlValue('toggle')).toBe(true);

        await tab.setControlValue('toggle', false);
        expect(plugin.settings.toggle).toBe(false);
    });
});
