export interface SearchableLeaf {
    view?: {
        containerEl?: HTMLElement;
    };
}

export const SEARCHABLE_HTML_FRAME_SELECTOR = 'iframe[data-commons-searchable="html"]';

export function findSearchableFrame(leaf: SearchableLeaf | null | undefined): HTMLIFrameElement | null {
    return leaf?.view?.containerEl?.querySelector<HTMLIFrameElement>(SEARCHABLE_HTML_FRAME_SELECTOR) ?? null;
}

export function findSearchableDocument(leaf: SearchableLeaf | null | undefined): Document | null {
    return findSearchableFrame(leaf)?.contentDocument ?? null;
}
