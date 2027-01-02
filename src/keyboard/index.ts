/**
 * Shared hotkey-policy wrapper for Obsidian's internal hotkey manager.
 *
 * Independently bundled copies of commons share one wrapper per app through a
 * registry anchored to the app object (Symbol.for('notuntoward.commons.hotkeyPolicy.v1')),
 * so plugins never stack competing wrappers. A policy may veto a binding
 * (suppression) or adjust its relative order (priority); both are evaluated at
 * bake time so user hotkey changes are picked up automatically.
 *
 * All undocumented access lives in `../internals`; when the installed
 * Obsidian build is not recognised, registration reports `available: false`
 * and leaves the native manager untouched.
 */
import { Platform } from 'obsidian';
import type { App } from 'obsidian';
import {
    bakeAndDetectRebuild,
    getHotkeyBake,
    getInternalHotkeyManager,
    readBakedBindings,
    rebakeHotkeys,
    setHotkeyBake,
    writeBakedBindings,
    type InternalHotkeyManager,
} from '../internals';

export interface HotkeyBinding {
    /** Command id, e.g. `editor:open-link-in-new-leaf`. */
    id: string;
    /** Normalized modifier list (array form, trimmed, no empty entries). */
    modifiers: string[];
    /** Key value as stored by Obsidian, e.g. `Enter`. */
    key: string;
}

export interface HotkeyPolicy {
    /** Return true to hide this exact command/binding from the baked list. */
    suppress?(binding: HotkeyBinding): boolean;
    /** Lower values sort earlier; equal weights keep Obsidian's original order (stable). */
    priority?(binding: HotkeyBinding): number;
}

export interface HotkeyPolicyRegistration {
    /** False when the installed Obsidian hotkey manager is not recognised; nothing was changed. */
    readonly available: boolean;
    /** Force a rebake through the wrapper (e.g. after policy inputs changed). No-op when unavailable. */
    refresh(): void;
    /** Remove this policy. The last registration restores the previous bake function when safe. */
    unregister(): void;
}

const REGISTRY_KEY = Symbol.for('notuntoward.commons.hotkeyPolicy.v1');

interface SharedRegistry {
    wrapper: (this: InternalHotkeyManager) => void;
    originalBake: (this: InternalHotkeyManager) => void;
    policies: Map<number, HotkeyPolicy>;
    nextId: number;
    /** Bindings as Obsidian last rebuilt them, before any policy. */
    source?: BakedEntry[];
}

type BakedEntry = { id: string; hotkey: unknown };
type NormalizedEntry = HotkeyBinding & { raw: BakedEntry };

function normalizeModifiers(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.map(String).map((part) => part.trim()).filter(Boolean);
    }
    if (typeof value === 'string') {
        return value.split(',').map((part) => part.trim()).filter(Boolean);
    }
    return [];
}

/** Normalize one stored hotkey for comparison. Returns null when no usable key is present. */
export function normalizeHotkey(id: string, hotkey: unknown): HotkeyBinding | null {
    if (typeof hotkey !== 'object' || hotkey === null) return null;
    const raw = hotkey as { modifiers?: unknown; key?: unknown };
    if (typeof raw.key !== 'string' || raw.key.length === 0) return null;
    return { id, modifiers: normalizeModifiers(raw.modifiers), key: raw.key };
}

/** True when the binding is `Mod+Enter` (Mod resolves to Ctrl on Win/Linux, Meta on macOS). */
export function isModEnterBinding(binding: Pick<HotkeyBinding, 'modifiers' | 'key'>, isMacOS: boolean = Platform.isMacOS): boolean {
    if (binding.key !== 'Enter') return false;
    const mod = isMacOS ? 'Meta' : 'Ctrl';
    const mods = binding.modifiers.map((name) => {
        const lower = name.toLowerCase();
        if (lower === 'mod') return mod;
        if (lower === 'ctrl' || lower === 'control') return 'Ctrl';
        if (lower === 'meta' || lower === 'cmd' || lower === 'command') return 'Meta';
        if (lower === 'shift') return 'Shift';
        if (lower === 'alt') return 'Alt';
        return name;
    });
    return mods.length === 1 && mods[0] === mod;
}

function policyWeight(policy: HotkeyPolicy, binding: HotkeyBinding): number {
    if (!policy.priority) return 0;
    try {
        const weight = policy.priority(binding);
        return typeof weight === 'number' && Number.isFinite(weight) ? weight : 0;
    } catch (error) {
        console.error('commons/keyboard: hotkey policy priority threw', error);
        return 0;
    }
}

function policySuppresses(policy: HotkeyPolicy, binding: HotkeyBinding): boolean {
    if (!policy.suppress) return false;
    try {
        return policy.suppress(binding) === true;
    } catch (error) {
        console.error('commons/keyboard: hotkey policy suppress threw', error);
        return false;
    }
}

function applyPolicies(manager: InternalHotkeyManager, state: SharedRegistry): void {
    // Obsidian calls bake() on every keypress but usually leaves the arrays alone.
    // Apply policies to the rebuilt list, never to an earlier result, so
    // reordering and suppression are undone when policy inputs change.
    const rebuilt = bakeAndDetectRebuild(manager, state.originalBake);
    if (rebuilt || !state.source) state.source = readBakedBindings(manager);
    const policies = [...state.policies.values()];
    const baked = state.source;
    const entries: NormalizedEntry[] = [];
    for (const entry of baked) {
        const normalized = normalizeHotkey(entry.id, entry.hotkey);
        if (!normalized) {
            entries.push({ id: entry.id, modifiers: [], key: '', raw: entry });
            continue;
        }
        entries.push({ ...normalized, raw: entry });
    }
    const visible = entries.filter((entry) => {
        const binding: HotkeyBinding = { id: entry.id, modifiers: entry.modifiers, key: entry.key };
        return !policies.some((policy) => policySuppresses(policy, binding));
    });
    const weighted = visible.map((entry, index) => {
        const binding: HotkeyBinding = { id: entry.id, modifiers: entry.modifiers, key: entry.key };
        const weight = policies.reduce((sum, policy) => sum + policyWeight(policy, binding), 0);
        return { entry, index, weight };
    });
    // Array.prototype.sort is stable: equal weights keep Obsidian's baked order.
    weighted.sort((a, b) => (a.weight - b.weight) || (a.index - b.index));
    writeBakedBindings(manager, weighted.map(({ entry }) => entry.raw));
}

function isSharedRegistry(value: unknown): value is SharedRegistry {
    return typeof value === 'object' && value !== null
        && typeof (value as SharedRegistry).wrapper === 'function'
        && typeof (value as SharedRegistry).originalBake === 'function'
        && (value as SharedRegistry).policies instanceof Map;
}

function sharedRegistryFor(app: App, manager: InternalHotkeyManager): SharedRegistry {
    const holder = app as unknown as Record<symbol, unknown>;
    const existing = holder[REGISTRY_KEY];
    if (isSharedRegistry(existing)) return existing;
    const originalBake = getHotkeyBake(manager);
    const state: SharedRegistry = {
        wrapper: function wrappedBake(this: InternalHotkeyManager): void {
            applyPolicies(this, state);
        },
        originalBake,
        policies: new Map(),
        nextId: 1,
    };
    setHotkeyBake(manager, state.wrapper);
    try {
        Reflect.set(holder, REGISTRY_KEY, state);
    } catch (error) {
        console.error('commons/keyboard: could not anchor the hotkey policy registry on the app', error);
    }
    return state;
}

const unavailable: HotkeyPolicyRegistration = {
    available: false,
    refresh() { /* no-op */ },
    unregister() { /* no-op */ },
};

/**
 * Register an app-wide hotkey policy. Independently bundled copies of commons
 * share a single wrapper per app, so policies from any copy compose. The
 * policy is evaluated on every bake: user hotkey changes are picked up
 * automatically. Returns `available: false` when the installed Obsidian build
 * is not recognised; nothing is wrapped in that case.
 */
export function registerHotkeyPolicy(app: App, policy: HotkeyPolicy): HotkeyPolicyRegistration {
    const manager = getInternalHotkeyManager(app);
    if (!manager) {
        console.error('commons/keyboard: Obsidian hotkey internals not recognised; hotkey policy not registered');
        return unavailable;
    }
    const state = sharedRegistryFor(app, manager);
    const id = state.nextId++;
    state.policies.set(id, policy);
    rebakeHotkeys(manager);
    let active = true;
    return {
        available: true,
        refresh() {
            if (active) rebakeHotkeys(manager);
        },
        unregister() {
            if (!active) return;
            active = false;
            state.policies.delete(id);
            if (state.policies.size > 0) {
                rebakeHotkeys(manager);
                return;
            }
            if (getHotkeyBake(manager) === state.wrapper) {
                setHotkeyBake(manager, state.originalBake);
                try {
                    Reflect.deleteProperty(app, REGISTRY_KEY);
                } catch {
                    // Leave the now-unused registry in place rather than fail cleanup.
                }
                rebakeHotkeys(manager);
            }
            // When another wrapper superseded ours, leave the chain intact: our
            // wrapper stays in place with an empty policy set until the
            // superseding wrapper is removed.
        },
    };
}

export { trackModifierHold, type HoldKey, type ModifierHoldOptions } from './hold';
