export type SearchExitBehavior = 'emacs' | 'obsidian';
export type AllMatchesDisplayMode = 'always' | 'on-demand' | 'off';
export type SearchExitAction = 'accept' | 'cancel' | 'next' | 'previous';
export type SearchNavigationDirection = 'forward' | 'backward';
export type SearchRepeatAction = 'start' | 'recall' | 'advance';

/** A fresh search starts empty; only an empty, already active search recalls history. */
export function searchRepeatAction(active: boolean, query: string, previousQuery: string): SearchRepeatAction {
    if (!active) return 'start';
    return query === '' && previousQuery !== '' ? 'recall' : 'advance';
}

const SEARCH_NAVIGATION_EVENT = 'commons:search-navigation';

interface SearchNavigationRequest {
    direction: SearchNavigationDirection;
    checking: boolean;
}

/**
 * Offer a native command to a focused search before falling back to an editor.
 * DOM events cross independently bundled copies of commons without a registry.
 */
export function dispatchSearchNavigation(
    target: Element | null,
    direction: SearchNavigationDirection,
    checking: boolean,
): boolean {
    if (!target) return false;
    const CustomEventConstructor = target.ownerDocument.defaultView?.CustomEvent ?? CustomEvent;
    const event = new CustomEventConstructor(SEARCH_NAVIGATION_EVENT, {
        bubbles: true,
        cancelable: true,
        detail: { direction, checking },
    });
    return !target.dispatchEvent(event);
}

/** Return true to claim the command; availability checks must not advance. */
export function onSearchNavigation(
    element: HTMLElement,
    handler: (direction: SearchNavigationDirection, checking: boolean) => boolean,
): () => void {
    const listener = (event: Event): void => {
        const { direction, checking } = (event as CustomEvent<SearchNavigationRequest>).detail;
        if (handler(direction, checking)) {
            event.preventDefault();
            event.stopPropagation();
        }
    };
    element.addEventListener(SEARCH_NAVIGATION_EVENT, listener);
    return () => element.removeEventListener(SEARCH_NAVIGATION_EVENT, listener);
}

/** Host-specific shortcuts (playback, demand highlights, Tab) stay with the host. */
export function searchExitAction(
    key: string,
    shift: boolean,
    behavior: SearchExitBehavior = 'emacs',
): SearchExitAction | null {
    if (key === 'Enter') {
        return behavior === 'emacs' ? 'accept' : shift ? 'previous' : 'next';
    }
    if (key === 'Escape') return behavior === 'emacs' ? 'cancel' : 'accept';
    return null;
}

export function shouldShowAllMatches(
    mode: AllMatchesDisplayMode = 'on-demand',
    isDemandPeekActive = false,
): boolean {
    switch (mode) {
        case 'always':
            return true;
        case 'on-demand':
            return isDemandPeekActive;
        case 'off':
            return false;
    }
}
