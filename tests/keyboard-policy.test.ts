import { afterEach, describe, expect, it, vi } from 'vitest';
import { Platform, type App } from 'obsidian';
import {
    isModEnterBinding,
    normalizeHotkey,
    registerHotkeyPolicy,
} from '../src/keyboard';

type BakedBinding = { id: string; hotkey: unknown };

function makeManager(initial: BakedBinding[]) {
    const source = [...initial];
    const manager = {
        baked: true,
        bakedIds: [] as string[],
        bakedHotkeys: [] as unknown[],
        source,
        bake() {
            this.bakedIds = source.map((b) => b.id);
            this.bakedHotkeys = source.map((b) => b.hotkey);
            this.baked = true;
        },
    };
    manager.bake();
    return manager;
}

function makeApp(manager: unknown): App {
    return { hotkeyManager: manager } as unknown as App;
}

const modEnter = { modifiers: ['Mod'], key: 'Enter' };
const zoomIds = new Set(['hpp:zoom-in-html-view', 'hpp:zoom-out-html-view']);
const initialBindings = (): BakedBinding[] => [
    { id: 'editor:open-link-in-new-leaf', hotkey: { ...modEnter } },
    { id: 'hpp:zoom-in-html-view', hotkey: { modifiers: ['Ctrl'], key: '=' } },
    { id: 'hpp:zoom-out-html-view', hotkey: { modifiers: ['Ctrl'], key: '-' } },
    { id: 'other:do-thing', hotkey: { modifiers: ['Mod'], key: 'Enter' } },
];

function bakedIds(manager: ReturnType<typeof makeManager>): string[] {
    return [...manager.bakedIds];
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('normalizeHotkey', () => {
    it('accepts array modifiers and trims string modifiers', () => {
        expect(normalizeHotkey('a', { modifiers: ['Mod', ' Shift '], key: 'Enter' }))
            .toEqual({ id: 'a', modifiers: ['Mod', 'Shift'], key: 'Enter' });
        expect(normalizeHotkey('a', { modifiers: 'Mod, Shift', key: 'Enter' }))
            .toEqual({ id: 'a', modifiers: ['Mod', 'Shift'], key: 'Enter' });
        expect(normalizeHotkey('a', { modifiers: 'Mod', key: 'Enter' }))
            .toEqual({ id: 'a', modifiers: ['Mod'], key: 'Enter' });
    });

    it('rejects unusable hotkeys', () => {
        expect(normalizeHotkey('a', null)).toBeNull();
        expect(normalizeHotkey('a', 'Mod+Enter')).toBeNull();
        expect(normalizeHotkey('a', { modifiers: ['Mod'] })).toBeNull();
        expect(normalizeHotkey('a', { key: 7 })).toBeNull();
    });
});

describe('isModEnterBinding', () => {
    it('matches Mod+Enter on both platforms', () => {
        const previous = Platform.isMacOS;
        try {
            Platform.isMacOS = false;
            expect(isModEnterBinding({ modifiers: ['Mod'], key: 'Enter' })).toBe(true);
            expect(isModEnterBinding({ modifiers: ['Ctrl'], key: 'Enter' })).toBe(true);
            expect(isModEnterBinding({ modifiers: ['Meta'], key: 'Enter' })).toBe(false);
            Platform.isMacOS = true;
            expect(isModEnterBinding({ modifiers: ['Mod'], key: 'Enter' })).toBe(true);
            expect(isModEnterBinding({ modifiers: ['Meta'], key: 'Enter' })).toBe(true);
            expect(isModEnterBinding({ modifiers: ['Ctrl'], key: 'Enter' })).toBe(false);
        } finally {
            Platform.isMacOS = previous;
        }
    });

    it('rejects extra modifiers and other keys', () => {
        expect(isModEnterBinding({ modifiers: ['Mod', 'Shift'], key: 'Enter' })).toBe(false);
        expect(isModEnterBinding({ modifiers: ['Mod'], key: 'N' })).toBe(false);
        expect(isModEnterBinding({ modifiers: [], key: 'Enter' })).toBe(false);
    });
});

describe('registerHotkeyPolicy availability', () => {
    it('reports unavailable and touches nothing when the manager is missing or malformed', () => {
        expect(registerHotkeyPolicy(makeApp(undefined), {}).available).toBe(false);
        expect(registerHotkeyPolicy(makeApp({}), {}).available).toBe(false);
        expect(registerHotkeyPolicy(makeApp({ bakedHotkeys: [], bakedIds: 'nope', bake() {} }), {}).available).toBe(false);
        expect(registerHotkeyPolicy(makeApp({ bakedHotkeys: [], bakedIds: [], bake: 'nope' }), {}).available).toBe(false);
        const throwing = {};
        Object.defineProperty(throwing, 'hotkeyManager', { get() { throw new Error('nope'); } });
        expect(registerHotkeyPolicy(throwing as unknown as App, {}).available).toBe(false);
    });
});

describe('registerHotkeyPolicy re-evaluation', () => {
    it('restores the original order when a priority input changes without a full rebake', () => {
        const manager = makeManager(initialBindings());
        const rebuild = manager.bake;
        // Obsidian only rebuilds the arrays when `baked` is false, and calls bake() on every keypress.
        manager.bake = function () {
            if (!this.baked) rebuild.call(this);
        };
        let zoomFirst = true;
        const policy = registerHotkeyPolicy(makeApp(manager), {
            priority: (binding) => (zoomFirst && zoomIds.has(binding.id) ? 0 : 1),
        });
        expect(bakedIds(manager)[0]).toBe('hpp:zoom-in-html-view');

        zoomFirst = false;
        manager.bake();
        expect(bakedIds(manager)).toEqual(initialBindings().map((b) => b.id));
        policy.unregister();
    });

    it('restores a suppressed binding on the next bake once the suppression ends', () => {
        const manager = makeManager(initialBindings());
        const rebuild = manager.bake;
        manager.bake = function () {
            if (!this.baked) rebuild.call(this);
        };
        let suppress = true;
        const policy = registerHotkeyPolicy(makeApp(manager), {
            suppress: (binding) => suppress && binding.id === 'other:do-thing',
        });
        expect(bakedIds(manager)).not.toContain('other:do-thing');

        suppress = false;
        manager.bake();
        expect(bakedIds(manager)).toEqual(initialBindings().map((b) => b.id));
        policy.unregister();
    });
});

describe('registerHotkeyPolicy suppression', () => {
    it('suppresses only the exact command and exact binding requested', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const policy = registerHotkeyPolicy(app, {
            suppress: (binding) => binding.id === 'editor:open-link-in-new-leaf' && isModEnterBinding(binding),
        });
        expect(policy.available).toBe(true);
        expect(bakedIds(manager)).toEqual(['hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'other:do-thing']);
        policy.unregister();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'other:do-thing']);
    });

    it('normalizes comma-joined string modifiers from other Obsidian versions', () => {
        const manager = makeManager([{ id: 'editor:open-link-in-new-leaf', hotkey: { modifiers: 'Mod', key: 'Enter' } }]);
        const app = makeApp(manager);
        const policy = registerHotkeyPolicy(app, {
            suppress: (binding) => binding.id === 'editor:open-link-in-new-leaf' && isModEnterBinding(binding),
        });
        expect(bakedIds(manager)).toEqual([]);
        policy.unregister();
    });

    it('keeps unrelated bindings for the same key', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const policy = registerHotkeyPolicy(app, {
            suppress: (binding) => binding.id === 'editor:open-link-in-new-leaf',
        });
        expect(bakedIds(manager)).toContain('other:do-thing');
        expect(bakedIds(manager)).not.toContain('editor:open-link-in-new-leaf');
        policy.unregister();
    });
});

describe('registerHotkeyPolicy ordering', () => {
    it('applies stable zoom ordering only while the policy requests it', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        let zoomActive = false;
        const policy = registerHotkeyPolicy(app, {
            priority: (binding) => (zoomActive && zoomIds.has(binding.id) ? 0 : 1),
        });
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'other:do-thing']);
        zoomActive = true;
        policy.refresh();
        expect(bakedIds(manager)).toEqual(['hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'editor:open-link-in-new-leaf', 'other:do-thing']);
        zoomActive = false;
        policy.refresh();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'other:do-thing']);
        policy.unregister();
    });

    it('keeps unrelated order stable when priorities tie', () => {
        const manager = makeManager([
            { id: 'a', hotkey: { modifiers: ['Mod'], key: '1' } },
            { id: 'b', hotkey: { modifiers: ['Mod'], key: '2' } },
            { id: 'c', hotkey: { modifiers: ['Mod'], key: '3' } },
        ]);
        const app = makeApp(manager);
        const policy = registerHotkeyPolicy(app, { priority: () => 0 });
        expect(bakedIds(manager)).toEqual(['a', 'b', 'c']);
        policy.unregister();
    });
});

describe('registerHotkeyPolicy lifecycle', () => {
    it('rebakes after registration and removal', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const first = registerHotkeyPolicy(app, { priority: () => 0 });
        const second = registerHotkeyPolicy(app, {
            suppress: (binding) => binding.id === 'other:do-thing',
        });
        expect(bakedIds(manager)).not.toContain('other:do-thing');
        second.unregister();
        expect(bakedIds(manager)).toContain('other:do-thing');
        first.unregister();
    });

    it('follows user hotkey changes through rebake', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const policy = registerHotkeyPolicy(app, {
            suppress: (binding) => binding.id === 'editor:open-link-in-new-leaf' && isModEnterBinding(binding),
        });
        expect(bakedIds(manager)).not.toContain('editor:open-link-in-new-leaf');
        manager.source.splice(0, 1, { id: 'editor:open-link-in-new-leaf', hotkey: { modifiers: ['Mod', 'Shift'], key: 'Enter' } });
        manager.bake();
        expect(bakedIds(manager)).toContain('editor:open-link-in-new-leaf');
        manager.source.splice(1, 0, { id: 'user:custom', hotkey: { modifiers: ['Mod'], key: 'Enter' } });
        manager.bake();
        expect(bakedIds(manager)).toEqual(expect.arrayContaining(['user:custom', 'editor:open-link-in-new-leaf']));
        policy.unregister();
    });

    it('supports FIFO and LIFO unregister orders', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const a = registerHotkeyPolicy(app, { suppress: (b) => b.id === 'other:do-thing' });
        const b = registerHotkeyPolicy(app, { suppress: (x) => x.id === 'hpp:zoom-in-html-view' });
        const c = registerHotkeyPolicy(app, { suppress: (x) => x.id === 'hpp:zoom-out-html-view' });
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf']);
        a.unregister();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'other:do-thing']);
        c.unregister();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-out-html-view', 'other:do-thing']);
        b.unregister();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'other:do-thing']);
    });

    it('restores the previous bake function when the last policy unregisters', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const originalBake = manager.bake;
        const policy = registerHotkeyPolicy(app, { priority: () => 1 });
        expect(manager.bake).not.toBe(originalBake);
        policy.unregister();
        expect(manager.bake).toBe(originalBake);
    });
});

describe('registerHotkeyPolicy with foreign wrappers', () => {
    it('keeps a foreign wrapper installed before commons', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const nativeBake = manager.bake;
        let foreignCalls = 0;
        const foreign = function (this: typeof manager) {
            foreignCalls += 1;
            nativeBake.call(this);
        };
        manager.bake = foreign;
        const policy = registerHotkeyPolicy(app, { suppress: (b) => b.id === 'other:do-thing' });
        expect(bakedIds(manager)).not.toContain('other:do-thing');
        policy.unregister();
        expect(manager.bake).toBe(foreign);
        expect(bakedIds(manager)).toContain('other:do-thing');
        manager.bake();
        expect(foreignCalls).toBeGreaterThan(0);
    });

    it('does not clobber a foreign wrapper installed after commons', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const ours = registerHotkeyPolicy(app, { suppress: (b) => b.id === 'other:do-thing' });
        const commonsWrapper = manager.bake;
        const calls: string[] = [];
        const foreign = function (this: typeof manager) {
            calls.push('foreign');
            commonsWrapper.call(this);
        };
        manager.bake = foreign;
        ours.unregister();
        expect(manager.bake).toBe(foreign);
        manager.bake();
        expect(calls).toEqual(['foreign']);
        expect(bakedIds(manager)).toContain('other:do-thing');
    });

    it('shares one wrapper and registry across independently loaded copies of commons', async () => {
        vi.resetModules();
        const copyA = await import('../src/keyboard');
        vi.resetModules();
        const copyB = await import('../src/keyboard');
        expect(copyA).not.toBe(copyB);
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const a = copyA.registerHotkeyPolicy(app, { suppress: (b) => b.id === 'other:do-thing' });
        const b = copyB.registerHotkeyPolicy(app, { suppress: (x) => x.id === 'hpp:zoom-in-html-view' });
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-out-html-view']);
        a.unregister();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-out-html-view', 'other:do-thing']);
        b.unregister();
        expect(bakedIds(manager)).toEqual(['editor:open-link-in-new-leaf', 'hpp:zoom-in-html-view', 'hpp:zoom-out-html-view', 'other:do-thing']);
    });
});

describe('registerHotkeyPolicy resilience', () => {
    it('a policy that throws does not break baking or other policies', () => {
        const manager = makeManager(initialBindings());
        const app = makeApp(manager);
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const bad = registerHotkeyPolicy(app, {
            suppress: () => { throw new Error('boom'); },
            priority: () => { throw new Error('boom'); },
        });
        const good = registerHotkeyPolicy(app, { suppress: (b) => b.id === 'other:do-thing' });
        expect(bakedIds(manager)).not.toContain('other:do-thing');
        expect(spy).toHaveBeenCalled();
        bad.unregister();
        good.unregister();
    });
});
