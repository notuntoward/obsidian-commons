import type { App } from 'obsidian';

type PdfFeature = 'keyboard' | 'reading';
type SharedPdfFeature = 'navigation' | 'embed';
type Installer = () => () => void;

interface Owner {
    priority: number;
    install: Installer;
    dispose?: () => void;
}

interface FeatureOwners {
    entries: Owner[];
    active?: Owner;
}

const OWNERS_KEY = Symbol.for('notuntoward.commons.pdfFeatureOwners.v1');
const SHARED_KEY = Symbol.for('notuntoward.commons.pdfSharedFeatures.v1');

export function registerPdfSharedFeature(app: App, feature: SharedPdfFeature, install: Installer): () => void {
    let registry = Reflect.get(app, SHARED_KEY) as Map<SharedPdfFeature, { users: Set<symbol>; dispose: () => void }> | undefined;
    if (!registry) {
        registry = new Map();
        if (!Reflect.set(app, SHARED_KEY, registry)) throw new Error('Cannot register shared PDF features');
    }
    let service = registry.get(feature);
    if (!service) {
        service = { users: new Set(), dispose: install() };
        registry.set(feature, service);
    }
    const allServices = registry;
    const shared = service;
    const user = Symbol(feature);
    shared.users.add(user);
    return () => {
        if (!shared.users.has(user)) return;
        if (shared.users.size === 1) {
            shared.dispose();
            allServices.delete(feature);
        }
        shared.users.delete(user);
    };
}

export function registerPdfFeatureOwner(
    app: App,
    feature: PdfFeature,
    priority: number,
    install: Installer,
): () => void {
    let registry = Reflect.get(app, OWNERS_KEY) as Map<PdfFeature, FeatureOwners> | undefined;
    if (!registry) {
        registry = new Map();
        if (!Reflect.set(app, OWNERS_KEY, registry)) throw new Error('Cannot register PDF feature owners');
    }
    let group = registry.get(feature);
    if (!group) {
        group = { entries: [] };
        registry.set(feature, group);
    }
    const owners = group;
    const allOwners = registry;
    const entry: Owner = { priority, install };
    owners.entries.push(entry);
    const previous = owners.active;
    if (!previous || priority < previous.priority) {
        let previousStopped = false;
        try {
            previous?.dispose?.();
            previousStopped = !!previous;
            owners.active = undefined;
            entry.dispose = install();
            owners.active = entry;
        } catch (error) {
            owners.entries.splice(owners.entries.indexOf(entry), 1);
            if (previous && previousStopped) {
                try {
                    previous.dispose = previous.install();
                    owners.active = previous;
                } catch (restoreError) {
                    throw new Error(`PDF owner installation failed (${String(error)}) and restoration failed (${String(restoreError)})`);
                }
            }
            if (!owners.entries.length) allOwners.delete(feature);
            throw error;
        }
    }

    let registered = true;
    return () => {
        if (!registered) return;
        if (owners.active === entry) {
            entry.dispose?.();
            owners.active = undefined;
        }
        registered = false;
        owners.entries.splice(owners.entries.indexOf(entry), 1);
        if (!owners.active && owners.entries.length) {
            const next = owners.entries.reduce((best, candidate) =>
                candidate.priority < best.priority ? candidate : best);
            next.dispose = next.install();
            owners.active = next;
        }
        if (!owners.entries.length) allOwners.delete(feature);
    };
}
