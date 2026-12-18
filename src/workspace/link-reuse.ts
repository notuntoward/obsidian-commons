import { parseLinktext, type App, type TFile, type WorkspaceLeaf } from 'obsidian';
import { ownerWindow } from '../windows';
import { findLeafForFile, getActiveLeafInFocusedWindow, openFileInLeaf } from './actions';

type Matcher = (file: TFile, leaf: WorkspaceLeaf) => boolean;
interface LinkReuseService {
    matchers: Map<symbol, Matcher>;
    dispose(): void;
}

const SERVICE_KEY = Symbol.for('notuntoward.commons.openLinkReuse.v1');

/** Reuse an open matching file for ordinary links while preserving explicit new-tab requests. */
export function registerOpenLinkReuse(app: App, matcher: Matcher): () => void {
    let service = Reflect.get(app, SERVICE_KEY) as LinkReuseService | undefined;
    if (!service) {
        const workspace = app.workspace;
        const original = Reflect.get<typeof workspace, 'openLinkText'>(workspace, 'openLinkText');
        const matchers = new Map<symbol, Matcher>();
        const wrapper: typeof workspace.openLinkText = function (linktext, sourcePath, newLeaf, openViewState) {
            if (matchers.size && !newLeaf && !openViewState) {
                const parsed = parseLinktext(linktext);
                const file = app.metadataCache.getFirstLinkpathDest(parsed.path, sourcePath);
                const win = ownerWindow(getActiveLeafInFocusedWindow(app)?.view.containerEl);
                const leaf = file ? findLeafForFile(app, file, win) : null;
                if (file && leaf && [...matchers.values()].some((test) => test(file, leaf))) {
                    return openFileInLeaf(app, file, {
                        preferredLeaf: leaf,
                        preferredWindow: win,
                        ...(parsed.subpath ? { eState: { subpath: parsed.subpath } } : {}),
                    }).then(() => undefined);
                }
            }
            return original.call(workspace, linktext, sourcePath, newLeaf, openViewState);
        };
        if (typeof original !== 'function') throw new Error('Cannot register link reuse: workspace.openLinkText is unavailable');
        workspace.openLinkText = wrapper;
        service = {
            matchers,
            dispose() {
                if (workspace.openLinkText === wrapper) workspace.openLinkText = original;
            },
        };
        if (!Reflect.set(app, SERVICE_KEY, service)) {
            service.dispose();
            throw new Error('Cannot register link reuse service');
        }
    }
    const shared = service;
    const key = Symbol('link-reuse');
    shared.matchers.set(key, matcher);
    return () => {
        if (!shared.matchers.delete(key) || shared.matchers.size) return;
        shared.dispose();
        Reflect.deleteProperty(app, SERVICE_KEY);
    };
}
