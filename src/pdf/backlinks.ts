import type { App, LinkCache, TFile, WorkspaceLeaf } from 'obsidian';
import { setTimeoutIn } from '../windows';
import {
    collectLinkOccurrences,
    HIGHLIGHT_TAP_EVENT,
    createLinkedMark,
    installModifierHoverActivation,
    linkedMarkCss,
    resolveLinkedHighlightInteraction,
} from '../links';
import { resolvePdfViewerForView, findPdfPreviewTarget, type PdfViewerHandle } from './index';
import { parsePdfSubpath, pdfSubpathAnnotationIds } from './pdf-plus-format';
import {
    PDF_ANNOTATION_SECTION_SELECTOR,
    isNearPdfRegionEdge,
    isPdfNativeAnnotationSection,
    pdfAnnotationSectionHit,
} from './annotations';

export type PdfBacklinkStatus = 'resolved' | 'unresolved' | 'ambiguous';

export interface PdfBacklinkOccurrence {
    sourcePath: string;
    targetPath: string;
    subpath: string;
    reference: LinkCache;
    occurrence: number;
    matchCount: number;
    status: PdfBacklinkStatus;
}

export interface PdfBacklinks {
    resolved: PdfBacklinkOccurrence[];
    unresolved: PdfBacklinkOccurrence[];
    ambiguous: PdfBacklinkOccurrence[];
}

function textCandidateName(path: string): string {
    const name = path.split('/').pop() ?? path;
    return name.toLowerCase();
}

function looksLikeTarget(candidate: string, target: TFile): boolean {
    const normalized = candidate.split('#')[0]?.trim().toLowerCase() ?? '';
    if (!normalized) return false;
    const targetName = textCandidateName(target.path);
    const targetBase = targetName.replace(/\.pdf$/i, '');
    const candidateName = textCandidateName(normalized);
    const candidateBase = candidateName.replace(/\.pdf$/i, '');
    return candidateName === targetName || candidateBase === targetBase;
}

function pdfFilesInVault(app: App): TFile[] {
    try {
        const vault = app.vault as unknown as { getFiles?: () => TFile[]; getMarkdownFiles?: () => TFile[] };
        if (typeof vault.getFiles === 'function') {
            return vault.getFiles().filter((file) => file.extension?.toLowerCase() === 'pdf');
        }
    } catch {
        // A host without getFiles can still resolve direct Markdown destinations.
    }
    return [];
}

/** Discover saved Markdown/embedded PDF selections for one target PDF. */
export function discoverPdfBacklinks(app: App, target: TFile): PdfBacklinks {
    const resolved: PdfBacklinkOccurrence[] = [];
    const unresolved: PdfBacklinkOccurrence[] = [];
    const ambiguous: PdfBacklinkOccurrence[] = [];
    const pdfFiles = pdfFilesInVault(app);
    let sourceFiles: TFile[] = [];
    try {
        sourceFiles = typeof app.vault.getMarkdownFiles === 'function' ? app.vault.getMarkdownFiles() : [];
    } catch {
        sourceFiles = [];
    }
    for (const link of collectLinkOccurrences(app, sourceFiles)) {
        const subpath = link.subpath.startsWith('#') ? link.subpath : '';
        if (!subpath) continue;
        const pdfSubpath = parsePdfSubpath(subpath);
        if (!pdfSubpath.page && !pdfSubpath.selection && !pdfSubpath.annotation && !pdfSubpath.rect) continue;

        if (link.destination?.path === target.path) {
            resolved.push({
                sourcePath: link.source.path,
                targetPath: target.path,
                subpath,
                reference: link.reference,
                occurrence: link.occurrence,
                matchCount: link.matchCount,
                status: 'resolved',
            });
            continue;
        }
        if (!looksLikeTarget(link.path, target)) continue;
        const matches = pdfFiles.filter((file) =>
            textCandidateName(file.path) === textCandidateName(link.path) ||
            textCandidateName(file.path).replace(/\.pdf$/i, '') === textCandidateName(link.path).replace(/\.pdf$/i, ''));
        const status: PdfBacklinkStatus = matches.length > 1 ? 'ambiguous' : 'unresolved';
        const occurrence = {
            sourcePath: link.source.path,
            targetPath: target.path,
            subpath,
            reference: link.reference,
            occurrence: link.occurrence,
            matchCount: link.matchCount,
            status,
        };
        (status === 'ambiguous' ? ambiguous : unresolved).push(occurrence);
    }
    return { resolved, unresolved, ambiguous };
}

const backlinkOccurrences = new WeakMap<Element, PdfBacklinkOccurrence>();

/** The backlink occurrence painted by a focusable PDF backlink highlight, if any. */
export function pdfBacklinkOccurrenceForElement(element: Element | null | undefined): PdfBacklinkOccurrence | undefined {
    return element ? backlinkOccurrences.get(element) : undefined;
}

export interface PdfBacklinkHighlightOptions {
    getColor?: (occurrence: PdfBacklinkOccurrence) => string;
    onStatus?: (backlinks: PdfBacklinks) => void;
    onActivate?: (occurrences: PdfBacklinkOccurrence[], event: MouseEvent) => void;
    onHover?: (leaf: WorkspaceLeaf, event: PointerEvent, occurrence: PdfBacklinkOccurrence | undefined, sourcePath: string) => void;
    onHighlightActions?: (leaf: WorkspaceLeaf, target: PdfHighlightActionTarget, event: MouseEvent) => boolean;
}

export interface PdfHighlightActionTarget {
    anchor: HTMLElement;
    subpath: string;
    backlinks: PdfBacklinkOccurrence[];
}

function isNearPdfMark(rect: DOMRect, x: number, y: number): boolean {
    return x >= rect.right - 14 && x <= rect.right + 2 && y >= rect.top - 2 && y <= rect.top + 14;
}

export function pdfNativeHighlightsAtPoint(target: Element, x: number, y: number): HTMLElement[] {
    const page = target.closest('.page');
    const win = target.ownerDocument.defaultView;
    if (!page || !win) return [];
    const directSection = target.closest<HTMLElement>('section[data-annotation-id]');
    if (directSection && page.contains(directSection)) {
        if (directSection.classList.contains('highlightAnnotation')) return [directSection];
        if (directSection.classList.contains('squareAnnotation')) {
            return isNearPdfRegionEdge(directSection.getBoundingClientRect(), x, y) ? [directSection] : [];
        }
        if (isPdfNativeAnnotationSection(directSection)) {
            return pdfAnnotationSectionHit(directSection, x, y) ? [directSection] : [];
        }
        return [];
    }
    return Array.from(page.querySelectorAll<HTMLElement>(PDF_ANNOTATION_SECTION_SELECTOR))
        .filter((element) => pdfAnnotationSectionHit(element, x, y));
}

function removeLeafLayers(leaf: WorkspaceLeaf): void {
    const view = leaf.view as unknown as { containerEl?: HTMLElement };
    const root = view.containerEl;
    root?.querySelectorAll<HTMLElement>('.commons-pdf-backlink-layer').forEach((element) => element.remove());
}

const BACKLINK_STYLE_VERSION = '6';

function installBacklinkStyles(doc: Document): void {
    const existing = doc.querySelector<HTMLStyleElement>('style[data-commons-pdf-backlinks]');
    if (existing?.dataset.commonsPdfBacklinks === BACKLINK_STYLE_VERSION) return;
    existing?.remove();
    const style = doc.createElement('style');
    style.setAttribute('data-commons-pdf-backlinks', BACKLINK_STYLE_VERSION);
    style.textContent = `
.commons-pdf-backlink-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 4;
    mix-blend-mode: multiply;
}
.commons-pdf-backlink-highlight {
    position: absolute;
    opacity: 0.32;
    border-radius: 2px;
    pointer-events: none;
}
.commons-pdf-backlink-highlight:focus-visible {
    outline: 2px solid var(--interactive-accent, #7c3aed);
    outline-offset: 2px;
}
.commons-pdf-backlink-region {
    box-sizing: border-box;
    border: 2px solid;
    opacity: 0.9;
}
${linkedMarkCss()}`;
    (doc.head ?? doc.documentElement).appendChild(style);
}

const SCROLL_SETTLE_MS = 150;

/** Install independent, resolved backlink spans on every live PDF view. */
export function installPdfBacklinkHighlights(app: App, options: PdfBacklinkHighlightOptions = {}): () => void {
    const observers = new Map<HTMLElement, MutationObserver>();
    const observerTimers = new Map<HTMLElement, () => void>();
    const dirtyPages = new Map<HTMLElement, Set<HTMLElement>>();
    const activations = new Map<HTMLElement, (event: MouseEvent) => void>();
    const highlightActions = new Map<HTMLElement, (event: MouseEvent) => void>();
    const touchActions = new Map<HTMLElement, EventListener>();
    const hovers = new Map<HTMLElement, (event: PointerEvent) => void>();
    const modifierHovers = new Map<HTMLElement, () => void>();
    const focusers = new Map<HTMLElement, (event: PointerEvent) => void>();
    const scrollListeners = new Map<HTMLElement, () => void>();
    const lastScroll = new Map<HTMLElement, number>();
    const occurrences = new WeakMap<HTMLElement, PdfBacklinkOccurrence>();
    const backlinksCache = new Map<string, PdfBacklinks>();
    let disposed = false;

    const observe = (container: HTMLElement, leaf: WorkspaceLeaf): void => {
        if (observers.has(container)) return;
        const Observer = container.ownerDocument.defaultView?.MutationObserver;
        if (!Observer) return;
        const backlinksAtPoint = (event: MouseEvent): Map<PdfBacklinkOccurrence, HTMLElement> => {
            const element = event.target instanceof container.ownerDocument.defaultView!.Element ? event.target : null;
            const page = element?.closest('.page');
            const matches = new Map<PdfBacklinkOccurrence, HTMLElement>();
            if (!page) return matches;
            const overlays = Array.from(page.querySelectorAll<HTMLElement>('.commons-pdf-backlink-highlight'));
            const drawingBounds = new Map<PdfBacklinkOccurrence, { right: number; top: number }>();
            for (const highlight of overlays) {
                const occurrence = occurrences.get(highlight);
                if (!occurrence || !parsePdfSubpath(occurrence.subpath).strokes?.length) continue;
                const rect = highlight.getBoundingClientRect();
                const current = drawingBounds.get(occurrence);
                drawingBounds.set(occurrence, current ? {
                    right: Math.max(current.right, rect.right), top: Math.min(current.top, rect.top),
                } : { right: rect.right, top: rect.top });
            }
            const drawingHits = new Map<PdfBacklinkOccurrence, boolean>();
            for (const highlight of overlays) {
                const occurrence = occurrences.get(highlight);
                if (!occurrence) continue;
                const parsed = parsePdfSubpath(occurrence.subpath);
                if (parsed.strokes?.length) {
                    if (matches.has(occurrence)) continue;
                    let hit = drawingHits.get(occurrence);
                    if (hit === undefined) {
                        const ids = pdfSubpathAnnotationIds(parsed);
                        const sections = Array.from(page.querySelectorAll<HTMLElement>('section.inkAnnotation[data-annotation-id]'))
                            .filter((section) => ids.includes(section.dataset.annotationId ?? ''));
                        hit = sections.some((section) => pdfAnnotationSectionHit(section, event.clientX, event.clientY));
                        const bounds = drawingBounds.get(occurrence);
                        if (!hit && bounds && isNearPdfMark({ ...bounds, left: bounds.right, bottom: bounds.top } as DOMRect, event.clientX, event.clientY)) hit = true;
                        drawingHits.set(occurrence, hit);
                    }
                    if (hit) matches.set(occurrence, highlight);
                    continue;
                }
                const rect = highlight.getBoundingClientRect();
                if (highlight.classList.contains('commons-pdf-backlink-region')) {
                    if (!isNearPdfRegionEdge(rect, event.clientX, event.clientY)) continue;
                } else if (event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom) continue;
                matches.set(occurrence, highlight);
            }
            return matches;
        };
        const activate = (event: MouseEvent): void => {
            if (!options.onActivate) return;
            const matches = backlinksAtPoint(event);
            if (resolveLinkedHighlightInteraction({
                gesture: 'double-click',
                tool: 'select',
                hasSavedHighlight: matches.size > 0,
                hasBacklink: matches.size > 0,
            }) !== 'open-note') return;
            event.preventDefault();
            event.stopPropagation();
            options.onActivate([...matches.keys()], event);
        };
        const focusHighlight = (event: PointerEvent): void => {
            if (event.button !== 0) return;
            const highlight = backlinksAtPoint(event).values().next().value;
            if (!highlight) return;
            try {
                highlight.focus({ preventScroll: true });
            } catch {
                highlight.focus();
            }
        };
        container.addEventListener('pointerdown', focusHighlight, true);
        container.addEventListener('pointerup', focusHighlight, true);
        focusers.set(container, focusHighlight);
        container.addEventListener('dblclick', activate, true);
        activations.set(container, activate);
        if (options.onHighlightActions) {
            const actions = (event: MouseEvent, touch = false): boolean | undefined => {
                const element = event.target;
                if (!(element instanceof container.ownerDocument.defaultView!.Element) ||
                    element.closest('button, a, .popupWrapper')) return;
                const shiftDrawing = event.shiftKey && !!element.closest('section.inkAnnotation[data-annotation-id]');
                if ((!touch && event.defaultPrevented) || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && !shiftDrawing)) return;
                if (event.type === 'click' && (event.button !== 0 || event.detail > 1 ||
                    !container.ownerDocument.getSelection()?.isCollapsed)) return;
                const natives = pdfNativeHighlightsAtPoint(element, event.clientX, event.clientY);
                if (natives.length > 1 &&
                    natives.every((native) => native.matches('section.highlightAnnotation, section.squareAnnotation'))) return;
                const native = natives[natives.length - 1];
                const id = native?.dataset.annotationId;
                const page = Number(native?.closest<HTMLElement>('.page')?.dataset.pageNumber);
                const matches = backlinksAtPoint(event);
                const first = matches.entries().next().value;
                const target = native && id && page > 0 ? {
                    anchor: native,
                    subpath: `#page=${page}&annotation=${encodeURIComponent(id)}`,
                    backlinks: [...matches.keys()].filter((match) =>
                        pdfSubpathAnnotationIds(parsePdfSubpath(match.subpath)).includes(id)),
                } : first ? {
                    anchor: first[1], subpath: first[0].subpath,
                    backlinks: [...matches.keys()].filter((match) => match.subpath === first[0].subpath),
                } : null;
                if (target && options.onHighlightActions?.(leaf, target, event)) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    return true;
                }
            };
            const tap: EventListener = (event) => {
                const pointer = (event as CustomEvent<PointerEvent>).detail;
                if (pointer && actions(pointer, true)) event.preventDefault();
            };
            container.addEventListener(HIGHLIGHT_TAP_EVENT, tap, true);
            touchActions.set(container, tap);
            container.addEventListener('click', actions, true);
            container.addEventListener('contextmenu', actions, true);
            highlightActions.set(container, actions);
        }
        if (options.onHover) {
            const hover = (event: PointerEvent): void => {
                const match = event.type === 'pointermove' && (event.ctrlKey || event.metaKey)
                    ? backlinksAtPoint(event).keys().next().value : undefined;
                if (match) options.onHover?.(leaf, event, match, match.targetPath);
                else options.onHover?.(leaf, event, undefined, '');
            };
            container.addEventListener('pointermove', hover, { passive: true });
            container.addEventListener('pointerleave', hover, { passive: true });
            hovers.set(container, hover);
            modifierHovers.set(container, installModifierHoverActivation(container, (pointerEvent) => hover(pointerEvent), {
                accept: (pointerEvent) => {
                    const target = pointerEvent.target;
                    return target instanceof container.ownerDocument.defaultView!.Element && !!target.closest('.page');
                },
                targetAt: (x, y) => container.ownerDocument.elementFromPoint?.(x, y) ?? null,
            }));
        }
        const observer = new Observer((mutations) => {
            const isOwnedNode = (node: Node): boolean => {
                const element = node.nodeType === 1 ? node as Element : node.parentElement;
                return !!element?.closest(
                    '.commons-pdf-backlink-layer, .commons-pdf-backlink-highlight, .commons-pdf-backlink-status, .commons-target-outline-layer, .commons-pdf-context-dim',
                );
            };
            const pages = dirtyPages.get(container) ?? new Set<HTMLElement>();
            const collect = (node: Node): void => {
                const element = node.nodeType === 1 ? node as Element : node.parentElement;
                const page = element?.closest<HTMLElement>('.page');
                if (page) pages.add(page);
                element?.querySelectorAll<HTMLElement>('.page').forEach((page) => pages.add(page));
            };
            for (const mutation of mutations) {
                if (isOwnedNode(mutation.target) || (mutation.type === 'childList' &&
                    (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) &&
                    [...mutation.addedNodes, ...mutation.removedNodes].every(isOwnedNode))) continue;
                const element = mutation.target.nodeType === 1 ? mutation.target as Element : mutation.target.parentElement;
                const page = element?.closest<HTMLElement>('.page');
                if (page) pages.add(page);
                for (const node of [...mutation.addedNodes, ...mutation.removedNodes]) collect(node);
            }
            if (!pages.size) return;
            dirtyPages.set(container, pages);
            schedulePaint(container, leaf, 16);
        });
        observer.observe(container, { childList: true, subtree: true, characterData: true });
        observers.set(container, observer);
        const onScroll = (): void => {
            lastScroll.set(container, container.ownerDocument.defaultView?.performance.now() ?? Date.now());
        };
        container.addEventListener('scroll', onScroll, { capture: true, passive: true });
        scrollListeners.set(container, onScroll);
    };

    // Painting measures text geometry, which forces synchronous layout; doing it
    // while PDF.js renders pages mid-scroll makes fast scrolling stutter.
    const schedulePaint = (container: HTMLElement, leaf: WorkspaceLeaf, delay: number): void => {
        const win = container.ownerDocument.defaultView;
        if (disposed || !win) return;
        observerTimers.get(container)?.();
        const cancel = setTimeoutIn(win, () => {
            observerTimers.delete(container);
            if (disposed) return;
            const sinceScroll = win.performance.now() - (lastScroll.get(container) ?? -Infinity);
            if (sinceScroll < SCROLL_SETTLE_MS) {
                schedulePaint(container, leaf, SCROLL_SETTLE_MS - sinceScroll);
                return;
            }
            const pages = dirtyPages.get(container);
            dirtyPages.delete(container);
            if (pages) paintLeaf(leaf, pages);
        }, delay);
        observerTimers.set(container, cancel);
    };

    const removeStatus = (leaf: WorkspaceLeaf): void => {
        const view = leaf.view as unknown as { containerEl?: HTMLElement };
        view.containerEl?.querySelectorAll<HTMLElement>('.commons-pdf-backlink-status').forEach((element) => element.remove());
    };

    const paintLeaf = (leaf: WorkspaceLeaf, pages?: Set<HTMLElement>): void => {
        if (disposed) return;
        const view = leaf.view as unknown as { containerEl?: HTMLElement; file?: TFile };
        const container = view.containerEl;
        const file = view.file;
        if (!container || !file || file.extension?.toLowerCase() !== 'pdf') {
            removeLeafLayers(leaf);
            return;
        }
        observe(container, leaf);
        installBacklinkStyles(container.ownerDocument);
        if (!pages) removeStatus(leaf);
        let backlinks = backlinksCache.get(file.path);
        if (!backlinks) {
            backlinks = discoverPdfBacklinks(app, file);
            backlinksCache.set(file.path, backlinks);
        }
        if (!pages) options.onStatus?.(backlinks);
        if (!pages && (backlinks.unresolved.length || backlinks.ambiguous.length)) {
            const status = container.ownerDocument.createElement('div');
            status.className = 'commons-pdf-backlink-status';
            status.dataset.status = backlinks.ambiguous.length ? 'ambiguous' : 'unresolved';
            status.setAttribute('aria-label', 'PDF backlink target status');
            status.textContent = backlinks.ambiguous.length
                ? `${backlinks.ambiguous.length} ambiguous PDF backlink target${backlinks.ambiguous.length === 1 ? '' : 's'}`
                : `${backlinks.unresolved.length} unresolved PDF backlink target${backlinks.unresolved.length === 1 ? '' : 's'}`;
            container.append(status);
        }
        const removeStaleLayers = (): void => {
            if (pages) {
                for (const page of pages) page.querySelectorAll('.commons-pdf-backlink-layer').forEach((layer) => layer.remove());
            } else {
                removeLeafLayers(leaf);
            }
        };
        const resolved = resolvePdfViewerForView(view);
        if (!resolved) {
            removeStaleLayers();
            return;
        }
        const handle: PdfViewerHandle = {
            pdfViewer: resolved.pdfViewer as PdfViewerHandle['pdfViewer'],
            scrollContainer: resolved.containerEl.querySelector<HTMLElement>('.pdf-viewer-container') ?? resolved.containerEl,
        };
        type PagePaint = { originLeft: number; originTop: number; scaleX: number; scaleY: number; items: Array<{ occurrence: PdfBacklinkOccurrence; fragments: DOMRect[]; nativeAnnotation: boolean; region: boolean; textBoxCorner: DOMRect | null }> };
        const paints = new Map<HTMLElement, PagePaint>();
        for (const occurrence of backlinks.resolved) {
            const parsed = parsePdfSubpath(occurrence.subpath);
            if (!parsed.selection && !parsed.annotation && !parsed.rect) continue;
            let target;
            try {
                if (pages) {
                    const page = handle.pdfViewer.getPageView?.((parsed.page ?? handle.pdfViewer.currentPageNumber ?? 1) - 1)?.div;
                    if (!page || !pages.has(page)) continue;
                }
                target = findPdfPreviewTarget(handle, occurrence.subpath, { indexedSelectionOnly: true });
            } catch {
                target = null;
            }
            if (!target?.fragments.length) continue;
            const pageNumber = target.page;
            let pageView;
            try {
                pageView = handle.pdfViewer.getPageView?.(pageNumber - 1);
            } catch {
                pageView = undefined;
            }
            const page = pageView?.div;
            if (!page) continue;
            let paint = paints.get(page);
            if (!paint) {
                const pageRect = page.getBoundingClientRect();
                if (!(pageRect.width > 1 && pageRect.height > 1)) continue;
                // The overlay fills the page's padding box; map client space through any CSS transform.
                const cssScaleX = page.offsetWidth > 0 ? pageRect.width / page.offsetWidth : 1;
                const cssScaleY = page.offsetHeight > 0 ? pageRect.height / page.offsetHeight : 1;
                paint = {
                    originLeft: pageRect.left + page.clientLeft * cssScaleX,
                    originTop: pageRect.top + page.clientTop * cssScaleY,
                    scaleX: 1 / cssScaleX,
                    scaleY: 1 / cssScaleY,
                    items: [],
                };
                paints.set(page, paint);
            }
            paint.items.push({
                occurrence, fragments: target.fragments,
                nativeAnnotation: target.sections?.length
                    ? target.sections.some(isPdfNativeAnnotationSection)
                    : isPdfNativeAnnotationSection(target.section),
                region: target.kind === 'rect' || (target.section?.classList.contains('squareAnnotation') ?? false),
                textBoxCorner: !target.sections?.length && target.section?.classList.contains('freeTextAnnotation')
                    ? target.section.getBoundingClientRect() : null,
            });
        }

        // All geometry is read above; only write the DOM from here on.
        // Repainting replaces the overlays, so hand keyboard focus to the focused one's replacement.
        const active = container.ownerDocument.activeElement as HTMLElement | null;
        const focused = active?.classList.contains('commons-pdf-backlink-highlight') && container.contains(active) ? active : null;
        const sameMark = (): HTMLElement[] => Array.from(container.querySelectorAll<HTMLElement>('.commons-pdf-backlink-highlight'))
            .filter((element) => element.dataset.source === focused?.dataset.source && element.dataset.subpath === focused?.dataset.subpath);
        const focusedIndex = focused ? sameMark().indexOf(focused) : -1;
        removeStaleLayers();
        const focusableOccurrences = new Set<PdfBacklinkOccurrence>();
        for (const [page, paint] of paints) {
            const layer = page.ownerDocument.createElement('div');
            layer.className = 'commons-pdf-backlink-layer';
            layer.style.setProperty('--commons-linked-mark-scale', String(handle.pdfViewer.currentScale || 1));
            const marked = new Set<string>();
            for (const { occurrence, fragments, nativeAnnotation, region, textBoxCorner } of paint.items) {
                const color = nativeAnnotation ? 'transparent' : options.getColor?.(occurrence) ?? 'rgba(255, 214, 10, 0.42)';
                const last = fragments[fragments.length - 1];
                const drawing = parsePdfSubpath(occurrence.subpath).strokes?.length;
                const markRect = drawing && fragments.length
                    ? { right: Math.max(...fragments.map((fragment) => fragment.right)), top: Math.min(...fragments.map((fragment) => fragment.top)) }
                    : textBoxCorner ? { right: textBoxCorner.right, top: textBoxCorner.top } : last;
                if (markRect && !marked.has(occurrence.subpath)) {
                    marked.add(occurrence.subpath);
                    // A sibling of the spans, not a child: their opacity would wash the bracket out.
                    layer.append(createLinkedMark(page.ownerDocument, {
                        right: (markRect.right - paint.originLeft) * paint.scaleX,
                        top: (markRect.top - paint.originTop) * paint.scaleY,
                    }, color));
                }
                let focusable = !focusableOccurrences.has(occurrence);
                if (focusable) focusableOccurrences.add(occurrence);
                for (const fragment of fragments) {
                    const highlight = page.ownerDocument.createElement('span');
                    highlight.className = 'commons-pdf-backlink-highlight';
                    if (region) highlight.classList.add('commons-pdf-backlink-region');
                    highlight.dataset.source = occurrence.sourcePath;
                    highlight.dataset.subpath = occurrence.subpath;
                    highlight.tabIndex = focusable ? 0 : -1;
                    highlight.setAttribute('role', 'link');
                    highlight.setAttribute('aria-label', `Backlink from ${occurrence.sourcePath}`);
                    focusable = false;
                    highlight.style.left = `${(fragment.left - paint.originLeft) * paint.scaleX}px`;
                    highlight.style.top = `${(fragment.top - paint.originTop) * paint.scaleY}px`;
                    highlight.style.width = `${fragment.width * paint.scaleX}px`;
                    highlight.style.height = `${fragment.height * paint.scaleY}px`;
                    if (region) highlight.style.borderColor = color;
                    else highlight.style.backgroundColor = color;
                    occurrences.set(highlight, occurrence);
                    backlinkOccurrences.set(highlight, occurrence);
                    layer.append(highlight);
                }
            }
            page.append(layer);
        }
        if (focused && !focused.isConnected) sameMark()[focusedIndex]?.focus({ preventScroll: true });
    };

    const refreshAll = (): void => {
        if (disposed) return;
        let leaves: WorkspaceLeaf[] = [];
        try {
            leaves = app.workspace.getLeavesOfType('pdf');
        } catch {
            leaves = [];
        }
        for (const leaf of leaves) paintLeaf(leaf);
    };
    const invalidateAndRefresh = (): void => {
        backlinksCache.clear();
        refreshAll();
    };

    const references: Array<{ offref?: (ref: unknown) => void; ref: unknown }> = [];
    const register = (event: string, handler: (leaf?: WorkspaceLeaf | null) => void): void => {
        try {
            const workspaceEvents = app.workspace as unknown as { on: (name: string, callback: (leaf?: WorkspaceLeaf | null) => void) => unknown; offref: (ref: never) => void };
            const ref = workspaceEvents.on(event, handler);
            references.push({ ref, offref: (value) => workspaceEvents.offref(value as never) });
        } catch {
            // Hosts without a workspace event remain refreshable through app metadata events.
        }
    };
    register('layout-change', refreshAll);
    register('active-leaf-change', (leaf) => {
        if (leaf?.view.getViewType() === 'pdf') paintLeaf(leaf);
    });
    try {
        const metadataEvents = app.metadataCache as unknown as { on: (name: string, callback: () => void) => unknown; offref: (ref: never) => void };
        const metadataChanged = metadataEvents.on('changed', invalidateAndRefresh);
        references.push({ ref: metadataChanged, offref: (value) => metadataEvents.offref(value as never) });
    } catch {
        // Metadata refresh is optional on older mock hosts.
    }
    try {
        const metadataEvents = app.metadataCache as unknown as { on: (name: string, callback: () => void) => unknown; offref: (ref: never) => void };
        const metadataResolved = metadataEvents.on('resolved', invalidateAndRefresh);
        references.push({ ref: metadataResolved, offref: (value) => metadataEvents.offref(value as never) });
    } catch {
        // Metadata refresh is optional on older mock hosts.
    }
    try {
        const vaultEvents = app.vault as unknown as { on: (name: string, callback: () => void) => unknown; offref: (ref: never) => void };
        const renamed = vaultEvents.on('rename', invalidateAndRefresh);
        references.push({ ref: renamed, offref: (value) => vaultEvents.offref(value as never) });
    } catch {
        // Vault rename events are optional on hosts without the event.
    }
    try {
        const vaultEvents = app.vault as unknown as { on: (name: string, callback: () => void) => unknown; offref: (ref: never) => void };
        const deleted = vaultEvents.on('delete', invalidateAndRefresh);
        references.push({ ref: deleted, offref: (value) => vaultEvents.offref(value as never) });
    } catch {
        // Vault delete events are optional on hosts without the event.
    }

    refreshAll();
    return () => {
        disposed = true;
        for (const observer of observers.values()) observer.disconnect();
        observers.clear();
        for (const cancel of observerTimers.values()) cancel();
        observerTimers.clear();
        dirtyPages.clear();
        for (const [container, activate] of activations) {
            container.removeEventListener('dblclick', activate, true);
        }
        activations.clear();
        for (const [container, focusHighlight] of focusers) {
            container.removeEventListener('pointerdown', focusHighlight, true);
            container.removeEventListener('pointerup', focusHighlight, true);
        }
        focusers.clear();
        for (const [container, actions] of highlightActions) {
            container.removeEventListener('click', actions, true);
            container.removeEventListener('contextmenu', actions, true);
        }
        highlightActions.clear();
        for (const [container, tap] of touchActions) container.removeEventListener(HIGHLIGHT_TAP_EVENT, tap, true);
        touchActions.clear();
        for (const [container, hover] of hovers) {
            container.removeEventListener('pointermove', hover);
            container.removeEventListener('pointerleave', hover);
        }
        hovers.clear();
        for (const stop of modifierHovers.values()) stop();
        modifierHovers.clear();
        for (const [container, onScroll] of scrollListeners) {
            container.removeEventListener('scroll', onScroll, { capture: true });
        }
        scrollListeners.clear();
        lastScroll.clear();
        for (const { ref, offref } of references) {
            try {
                offref?.(ref);
            } catch {
                // Best-effort cleanup.
            }
        }
        try {
            for (const leaf of app.workspace.getLeavesOfType('pdf')) {
                removeLeafLayers(leaf);
                removeStatus(leaf);
            }
        } catch {
            // Host is already unloading.
        }
    };
}
