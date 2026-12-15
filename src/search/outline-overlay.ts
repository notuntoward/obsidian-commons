import { outlinePolygonsPath, type MatchBox } from './match-geometry';

/** Styles for a linked-preview target: a neutral haloed ink ring, distinct from search-match bands. */
const STYLE_ATTRIBUTE = 'data-commons-target-outline';
/** Class applied to the ink path; also used standalone for painted targets. */
export const OUTLINE_CLASS = 'commons-target-outline';
/** Class applied to the under-stroke halo path. */
export const OUTLINE_HALO_CLASS = 'commons-target-outline-halo';

export interface OutlineOverlayOptions {
    className?: string;
    radius?: number;
}

export interface OutlineOverlay {
    readonly element: SVGSVGElement;
    /**
     * Draw client-space boxes. `host` supplies the coordinate origin;
     * `originBox` overrides its client rect (zoomed roots report a
     * document-sized box); `coordinateScale` cancels ancestor CSS zoom.
     * `localPath` replaces the generated outline with a path in the same
     * origin-relative coordinate space the boxes are reduced to.
     */
    paint(boxes: readonly MatchBox[], host: Element, radius?: number, coordinateScale?: number, originBox?: DOMRect, localPath?: string): void;
    clear(): void;
    remove(): void;
}

/** Install the outline stylesheet once per document. */
export function installOutlineStyles(doc: Document): void {
    if (doc.querySelector(`style[${STYLE_ATTRIBUTE}]`)) return;
    const style = doc.createElement('style');
    style.setAttribute(STYLE_ATTRIBUTE, '');
    style.textContent = `
.${OUTLINE_HALO_CLASS},
.${OUTLINE_CLASS} {
  fill: none;
  stroke-linejoin: round;
  stroke-linecap: round;
  pointer-events: none;
  vector-effect: non-scaling-stroke;
}
.${OUTLINE_HALO_CLASS} {
  stroke: var(--commons-outline-halo, rgba(255, 255, 255, 0.8));
  stroke-width: 3.4px;
}
.${OUTLINE_CLASS} {
  stroke: var(--commons-outline-ink, rgba(23, 26, 33, 0.85));
  stroke-width: 1.6px;
  animation: commons-target-outline-in 140ms ease-out;
}

.commons-target-outline-layer {
  position: absolute;
  overflow: visible;
  pointer-events: none;
  z-index: 5;
}

@keyframes commons-target-outline-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
`;
    (doc.head ?? doc.documentElement).appendChild(style);
}

/**
 * Creates an SVG overlay inside `host`. Boxes are client-space; the host's own
 * client rect is the origin. Reuse one overlay per target and repaint after
 * scrolling, zooming or re-rendering. The SVG carries two stacked paths — a
 * wide translucent halo under a thin ink stroke — so the ring separates from
 * any highlight colour without covering the text.
 */
export function createOutlineOverlay(host: HTMLElement, options: OutlineOverlayOptions = {}): OutlineOverlay {
    const doc = host.ownerDocument;
    installOutlineStyles(doc);
    const computed = doc.defaultView?.getComputedStyle(host).position;

    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('commons-target-outline-layer');
    host.appendChild(svg);
    const position = (left: string, top: string): void => {
        const element = svg as SVGElement & { setCssProps?: (props: Record<string, string>) => void };
        if (element.setCssProps) element.setCssProps({ left, top });
        else {
            svg.style.left = left;
            svg.style.top = top;
        }
    };

    let haloPath: SVGPathElement | null = null;
    let path: SVGPathElement | null = null;

    function clear(): void {
        haloPath?.remove();
        path?.remove();
        haloPath = null;
        path = null;
    }

    function paint(
        boxes: readonly MatchBox[],
        originHost: Element,
        radius = options.radius ?? 3,
        coordinateScale = 1,
        originBox?: DOMRect,
        localPath?: string,
    ): void {
        const origin = originBox ?? originHost.getBoundingClientRect();
        if (!boxes.length) {
            clear();
            return;
        }
        const win = doc.defaultView;
        let left = !computed || computed === 'static' ? origin.left + (win?.scrollX ?? 0) : 0;
        let top = !computed || computed === 'static' ? origin.top + (win?.scrollY ?? 0) : 0;
        position(`${left}px`, `${top}px`);
        if (!path || !haloPath) {
            haloPath = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
            haloPath.setAttribute('class', OUTLINE_HALO_CLASS);
            svg.appendChild(haloPath);
            path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('class', options.className ?? OUTLINE_CLASS);
            svg.appendChild(path);
        }
        {
            const element = svg as SVGElement & { setCssProps?: (props: Record<string, string>) => void };
            const inverse = `${100 / (coordinateScale > 0 ? coordinateScale : 1)}%`;
            if (element.setCssProps) element.setCssProps({ zoom: inverse });
            else svg.style.zoom = inverse;
        }
        const local = boxes.map((box) => ({
            left: box.left - origin.left,
            top: box.top - origin.top,
            right: box.right - origin.left,
            bottom: box.bottom - origin.top,
        }));
        const maxX = Math.max(...local.map((box) => box.right));
        const maxY = Math.max(...local.map((box) => box.bottom));
        svg.setAttribute('width', String(Math.max(1, Math.ceil(maxX + 4))));
        svg.setAttribute('height', String(Math.max(1, Math.ceil(maxY + 4))));
        const d = localPath ?? outlinePolygonsPath(local, radius);
        haloPath.setAttribute('d', d);
        path.setAttribute('d', d);
        // CSS zoom (and some host borders) makes an absolutely positioned
        // child drift inside the host; correct the residual in client space.
        const placed = svg.getBoundingClientRect();
        if (Math.abs(placed.left - origin.left) > 0.5 || Math.abs(placed.top - origin.top) > 0.5) {
            left += origin.left - placed.left;
            top += origin.top - placed.top;
            position(`${left}px`, `${top}px`);
        }
    }

    return {
        element: svg,
        paint,
        clear,
        remove() {
            svg.remove();
        },
    };
}
