import { parseLinktext, type App, type TFile, type WorkspaceLeaf, type WorkspaceParent } from 'obsidian';
import { getLeafFileKey } from '../internals';
import { ownerWindow } from '../windows';
import { findLeafForFile, focusLeafAndWindow, getActiveLeafInFocusedWindow, openFileInLeaf } from './actions';
import { buildNavigationModel, getGroupForLeaf } from './model';

type Matcher = (file: TFile, leaf: WorkspaceLeaf) => boolean;
export interface HighlightLinkRoutingOptions {
    enabled(): boolean;
    matches(file: TFile, subpath: string): boolean;
    defer?(file: TFile): boolean;
}

interface DestinationGroup {
    window: Window;
    source: WorkspaceParent;
    target: WorkspaceParent | null;
    openings: Map<string, Promise<WorkspaceLeaf>>;
}

interface Router {
    options: HighlightLinkRoutingOptions;
    groups: DestinationGroup[];
}

interface LinkReuseService {
    matchers: Map<symbol, Matcher>;
    routers: Map<symbol, Router>;
    routerKeepalive: symbol;
    dispose(): void;
}

const SERVICE_KEY = Symbol.for('notuntoward.commons.openLinkReuse.v1');

function serviceFor(app: App): LinkReuseService {
    let service = Reflect.get(app, SERVICE_KEY) as LinkReuseService | undefined;
    if (!service || !service.routers) {
        const workspace = app.workspace;
        const legacyDispose = service?.dispose.bind(service);
        const ownDescriptor = Object.getOwnPropertyDescriptor(workspace, 'openLinkText');
        const original = Reflect.get<typeof workspace, 'openLinkText'>(workspace, 'openLinkText');
        const matchers = service?.matchers ?? new Map<symbol, Matcher>();
        const routers = new Map<symbol, Router>();
        const wrapper: typeof workspace.openLinkText = function (linktext, sourcePath, newLeaf, openViewState) {
            let deferred = false;
            if ((matchers.size || routers.size) && !newLeaf) {
                const parsed = parseLinktext(linktext);
                const file = app.metadataCache.getFirstLinkpathDest(parsed.path, sourcePath);
                const source = getActiveLeafInFocusedWindow(app);
                const win = ownerWindow(source?.view.containerEl);
                deferred = !!file && [...routers.values()].some(({ options }) => options.defer?.(file));
                if (file) {
                    if (source && source.getViewState().type === 'markdown' &&
                        getLeafFileKey(source) === sourcePath && win) {
                        for (const router of routers.values()) {
                            if (!router.options.enabled() || !router.options.matches(file, parsed.subpath)) continue;
                            const model = buildNavigationModel(app, source);
                            const sourceGroup = getGroupForLeaf(model, source);
                            if (!sourceGroup) break;
                            let destination = router.groups.find((entry) =>
                                entry.window === win && entry.source === sourceGroup.group);
                            let targetGroup = destination && model.groups.find((group) =>
                                group.window === win && group.group === destination?.target);
                            if (targetGroup?.window !== win || targetGroup.group === sourceGroup.group) targetGroup = undefined;
                            const pending = targetGroup && destination?.openings.get(file.path);
                            if (pending) {
                                return pending.then((leaf) => openFileInLeaf(app, file, {
                                    preferredLeaf: leaf,
                                    preferredWindow: win,
                                    reuseExisting: false,
                                    eState: { subpath: parsed.subpath },
                                })).then(() => undefined);
                            }
                            let leaf = targetGroup?.leaves.find((candidate) => getLeafFileKey(candidate) === file.path);
                            if (!leaf && targetGroup) {
                                leaf = workspace.createLeafInParent(targetGroup.group, -1);
                            }
                            if (!leaf) {
                                leaf = workspace.createLeafBySplit(source, 'vertical', true);
                                if (destination) destination.target = leaf.parent;
                                else {
                                    destination = { window: win, source: sourceGroup.group, target: leaf.parent, openings: new Map() };
                                    router.groups.push(destination);
                                }
                            }
                            const opening = openFileInLeaf(app, file, {
                                preferredLeaf: leaf,
                                preferredWindow: win,
                                reuseExisting: false,
                                eState: { subpath: parsed.subpath },
                            });
                            destination?.openings.set(file.path, opening);
                            return opening.finally(() => {
                                if (destination?.openings.get(file.path) === opening) destination.openings.delete(file.path);
                            }).then(() => undefined);
                        }
                    }
                    if (!deferred) {
                        const leaf = findLeafForFile(app, file, win);
                        if (leaf && [...matchers.values()].some((test) => test(file, leaf))) {
                            if (parsed.subpath && typeof leaf.setEphemeralState === 'function') {
                                try {
                                    leaf.setEphemeralState({ subpath: parsed.subpath });
                                } catch {
                                    // Fall through to activating the existing leaf.
                                }
                            }
                            focusLeafAndWindow(app, leaf);
                            return Promise.resolve();
                        }
                    }
                }
            }
            const delegate = ownDescriptor && !(deferred && legacyDispose) ? original :
                Reflect.get(Object.getPrototypeOf(workspace) as object, 'openLinkText') as typeof original;
            return delegate.call(workspace, linktext, sourcePath, newLeaf, openViewState);
        };
        if (typeof original !== 'function') throw new Error('Cannot register link reuse: workspace.openLinkText is unavailable');
        workspace.openLinkText = wrapper;
        service = Object.assign(service ?? {}, {
            matchers,
            routers,
            routerKeepalive: Symbol('routing-owner'),
            dispose() {
                if (workspace.openLinkText !== wrapper) return;
                if (ownDescriptor) Object.defineProperty(workspace, 'openLinkText', ownDescriptor);
                else Reflect.deleteProperty(workspace, 'openLinkText');
                legacyDispose?.();
            },
        });
        if (!Reflect.set(app, SERVICE_KEY, service)) {
            service.dispose();
            throw new Error('Cannot register link reuse service');
        }
    }
    return service;
}

/** Reuse an open matching file for ordinary links while preserving explicit new-tab requests. */
export function registerOpenLinkReuse(app: App, matcher: Matcher): () => void {
    const shared = serviceFor(app);
    const key = Symbol('link-reuse');
    shared.matchers.set(key, matcher);
    return () => {
        if (!shared.matchers.delete(key) || shared.matchers.size || shared.routers.size) return;
        shared.dispose();
        Reflect.deleteProperty(app, SERVICE_KEY);
    };
}

/** Route matching Markdown links into a reusable, window-local group to the left. */
export function registerHighlightLinkRouting(app: App, options: HighlightLinkRoutingOptions): () => void {
    const shared = serviceFor(app);
    const key = Symbol('highlight-routing');
    shared.matchers.set(shared.routerKeepalive, () => false);
    shared.routers.set(key, { options, groups: [] });
    return () => {
        if (!shared.routers.delete(key) || shared.routers.size) return;
        shared.matchers.delete(shared.routerKeepalive);
        if (shared.matchers.size) return;
        shared.dispose();
        Reflect.deleteProperty(app, SERVICE_KEY);
    };
}
