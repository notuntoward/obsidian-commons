/** A window's identity is stable within the lifetime of this loaded library instance. */
export interface WindowIdentitySource {
    window: Window | undefined;
    isMainWindow?: boolean;
}

const sessionWindowIndices = new Map<Window | object, number>();
let nextSessionIndex = 2;

export function resetSessionWindowIndices(): void {
    sessionWindowIndices.clear();
    nextSessionIndex = 2;
}

export function getSessionWindowIndex(info: WindowIdentitySource): number {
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

/** Main is M; pop-outs start at 2 and their numbers are not reused. */
export function getWindowIdentity(info: WindowIdentitySource): string {
    return info.isMainWindow ? 'M' : String(getSessionWindowIndex(info));
}
