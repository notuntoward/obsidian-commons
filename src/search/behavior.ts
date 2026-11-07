export type SearchExitBehavior = 'emacs' | 'obsidian';
export type AllMatchesDisplayMode = 'always' | 'on-demand' | 'off';
export type SearchExitAction = 'accept' | 'cancel' | 'next' | 'previous';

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
