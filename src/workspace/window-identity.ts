/** A window and, when available, its number captured in a navigation snapshot. */
export interface WindowIdentitySource {
    window: Window | undefined;
    isMainWindow?: boolean;
    windowIndex?: number;
}

const sessionWindowIndices = new Map<Window | object, number>();
let nextSessionIndex = 2;

export function resetSessionWindowIndices(): void {
    sessionWindowIndices.clear();
    nextSessionIndex = 2;
}

export function synchronizeWindowIndices(windows: WindowIdentitySource[]): void {
    const popouts = new Set<object>();
    for (const info of windows) {
        if (!info.isMainWindow && info.window) popouts.add(info.window);
    }
    for (const key of sessionWindowIndices.keys()) {
        if (!popouts.has(key)) sessionWindowIndices.delete(key);
    }
    for (const win of popouts) {
        if (!sessionWindowIndices.has(win)) sessionWindowIndices.set(win, 0);
    }
    nextSessionIndex = 2;
    for (const key of sessionWindowIndices.keys()) sessionWindowIndices.set(key, nextSessionIndex++);
}

export function getSessionWindowIndex(info: WindowIdentitySource): number {
    if (info.windowIndex !== undefined) return info.windowIndex;
    const key = info.window ?? info;
    if (info.isMainWindow) {
        sessionWindowIndices.set(key, 1);
        return 1;
    }
    const existing = sessionWindowIndices.get(key);
    if (existing !== undefined) return existing;
    const assigned = nextSessionIndex++;
    sessionWindowIndices.set(key, assigned);
    return assigned;
}

/** Main is M; pop-out numbers are compact in each navigation snapshot. */
export function getWindowIdentity(info: WindowIdentitySource): string {
    return info.isMainWindow ? 'M' : String(getSessionWindowIndex(info));
}
