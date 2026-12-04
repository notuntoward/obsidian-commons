/** Pure geometry for tab groups and windows. No Obsidian imports. */

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * The one shared ring: orders items clockwise on screen. Used by Rotate tab
 * groups' sense of direction, Next/Previous tab group, and the Left/Right keys
 * of the group and window pickers.
 *
 * - The ring's center is the center of the bounding box of all rectangles.
 * - Items touching the bounding box's edge come first, sorted by the angle of
 *   their centers around that center (screen y grows downward, so increasing
 *   atan2 is clockwise); interior items follow in the same way, so the order is
 *   a clockwise spiral.
 * - When any rectangle is unknown, or two rectangles overlap heavily (stacked
 *   windows), geometry is meaningless and `fallback` gives a stable order.
 */
export function ringOrder<T>(
    items: T[],
    rect: (item: T) => Rect | null,
    fallback: (a: T, b: T) => number,
): T[] {
    const stable = () => [...items].sort(fallback);
    const entries = items.map((item) => ({ item, r: rect(item) }));
    if (entries.some((e) => !e.r || ![e.r.x, e.r.y, e.r.w, e.r.h].every(Number.isFinite))) return stable();
    if (entries.length < 2) return stable();
    const rs = entries.map((e) => e.r!);
    for (let i = 0; i < rs.length; i++) {
        for (let j = i + 1; j < rs.length; j++) {
            const a = rs[i];
            const b = rs[j];
            const ow = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oh = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (ow > 0 && oh > 0 && ow * oh > 0.5 * Math.min(a.w * a.h, b.w * b.h)) return stable();
        }
    }
    const minX = Math.min(...rs.map((r) => r.x));
    const minY = Math.min(...rs.map((r) => r.y));
    const maxX = Math.max(...rs.map((r) => r.x + r.w));
    const maxY = Math.max(...rs.map((r) => r.y + r.h));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const tol = Math.min(10, 0.05 * Math.min(maxX - minX, maxY - minY));
    const keyed = entries.map((e) => {
        const r = e.r!;
        const px = r.x + r.w / 2;
        const py = r.y + r.h / 2;
        return {
            item: e.item,
            px,
            py,
            angle: Math.atan2(py - cy, px - cx),
            edge:
                r.x <= minX + tol || r.y <= minY + tol || r.x + r.w >= maxX - tol || r.y + r.h >= maxY - tol,
        };
    });
    keyed.sort((a, b) => {
        if (a.edge !== b.edge) return a.edge ? -1 : 1;
        const d = a.angle - b.angle;
        if (Math.abs(d) > 1e-9) return d;
        return a.px - b.px || a.py - b.py;
    });
    // Cyclic order is fixed by the sort; start the edge ring at its top-left
    // item so "first" is the reading-order start.
    const edgeCount = keyed.filter((k) => k.edge).length;
    let start = 0;
    let best = Infinity;
    for (let i = 0; i < edgeCount; i++) {
        const score = keyed[i].px - cx + (keyed[i].py - cy);
        if (score < best - 1e-9) {
            best = score;
            start = i;
        }
    }
    const ring = [...keyed.slice(start, edgeCount), ...keyed.slice(0, start), ...keyed.slice(edgeCount)];
    return ring.map((k) => k.item);
}

/** Screen rectangle of a native window, or null when it is unknown. */
export function windowScreenRect(win: Window | undefined): Rect | null {
    if (!win) return null;
    const w = win as unknown as {
        screenX?: number;
        screenY?: number;
        outerWidth?: number;
        outerHeight?: number;
    };
    if (
        ![w.screenX, w.screenY, w.outerWidth, w.outerHeight].every(
            (n) => typeof n === 'number' && Number.isFinite(n),
        )
    )
        return null;
    return { x: w.screenX!, y: w.screenY!, w: w.outerWidth!, h: w.outerHeight! };
}

/**
 * Returns the item `direction` steps (-1/+1) after `item` in `ordered`,
 * wrapping at the ends (the way cycling tab groups does), or null when there
 * is nowhere else to go. Used for the spatial Left/Right keys of the group
 * and window pickers: Right is forward ("clockwise"), Left is backward.
 */
export function cyclicNeighbor<T>(ordered: T[], item: T, direction: -1 | 1): T | null {
    const at = ordered.indexOf(item);
    if (at < 0 || ordered.length < 2) return null;
    return ordered[(at + direction + ordered.length) % ordered.length];
}

export type Direction = 'left' | 'right' | 'above' | 'below';

/**
 * Where `target` lies relative to `ref`, by the dominant axis between their
 * centers. Returns null when either rectangle is unknown. Only meaningful for
 * rectangles in the same native window.
 */
export function relativeDirection(target: Rect | null, ref: Rect | null): Direction | null {
    if (!target || !ref) return null;
    const dx = target.x + target.w / 2 - (ref.x + ref.w / 2);
    const dy = target.y + target.h / 2 - (ref.y + ref.h / 2);
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'below' : 'above';
}

/**
 * Spatial arrow-key navigation: the item nearest to `current` that lies
 * beyond it in `direction`, or null when there is none. An item qualifies only
 * when its near edge is at or past the current item's far edge (a quarter of
 * the smaller extent may overlap, for tight line spacing), so containers of
 * `current` and items in the same row/column are skipped. Candidates are scored
 * by the gap along the direction plus twice the gap across it (aligned items
 * win), then by how far their centres are offset across the direction.
 */
export function directionalNeighbor<T>(
    items: T[],
    rect: (item: T) => Rect | null,
    current: T,
    direction: Direction,
): T | null {
    const from = rect(current);
    if (!from) return null;
    const vertical = direction === 'above' || direction === 'below';
    const forward = direction === 'below' || direction === 'right';
    const along = (box: Rect) => vertical ? { start: box.y, size: box.h } : { start: box.x, size: box.w };
    const across = (box: Rect) => vertical ? { start: box.x, size: box.w } : { start: box.y, size: box.h };
    const a = along(from);
    const c = across(from);
    let best: { item: T; score: number; offset: number } | null = null;
    for (const item of items) {
        if (item === current) continue;
        const box = rect(item);
        if (!box || box.w <= 0 || box.h <= 0) continue;
        const ba = along(box);
        const bc = across(box);
        const tolerance = Math.min(a.size, ba.size) / 4;
        const gap = forward ? ba.start - (a.start + a.size) : a.start - (ba.start + ba.size);
        if (gap < -tolerance) continue;
        const centreShift = (ba.start + ba.size / 2) - (a.start + a.size / 2);
        if (forward ? centreShift <= 0 : centreShift >= 0) continue;
        const crossGap = Math.max(0, bc.start - (c.start + c.size), c.start - (bc.start + bc.size));
        const score = Math.max(0, gap) + crossGap * 2;
        const offset = Math.abs((bc.start + bc.size / 2) - (c.start + c.size / 2));
        if (!best || score < best.score || (score === best.score && offset < best.offset)) {
            best = { item, score, offset };
        }
    }
    return best?.item ?? null;
}
