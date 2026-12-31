export type LinkedHighlightGesture = 'click' | 'double-click' | 'context-menu';
export const HIGHLIGHT_TAP_EVENT = 'commons-highlight-tap';
export type LinkedHighlightTool = 'select' | 'highlight' | 'placement' | 'cleanup';
export type LinkedHighlightAction = 'actions' | 'open-note' | 'menu' | 'create-highlight' | 'none';

export interface LinkedHighlightInteraction {
    gesture: LinkedHighlightGesture;
    tool: LinkedHighlightTool;
    hasSavedHighlight: boolean;
    hasBacklink: boolean;
    annotationsVisible?: boolean;
    altKey?: boolean;
}

/** Resolve gestures on saved highlights without coupling viewers to their UI. */
export function resolveLinkedHighlightInteraction({
    gesture,
    tool,
    hasSavedHighlight,
    hasBacklink,
    annotationsVisible = true,
    altKey = false,
}: LinkedHighlightInteraction): LinkedHighlightAction {
    if (tool === 'placement' || tool === 'cleanup') return 'none';
    if (hasBacklink && !annotationsVisible) return 'none';

    if (gesture === 'click') {
        return hasSavedHighlight && annotationsVisible ? 'actions' : 'none';
    }
    if (gesture === 'context-menu') {
        return hasSavedHighlight && annotationsVisible ? 'menu' : 'none';
    }
    if (hasBacklink) return 'open-note';
    if (hasSavedHighlight) {
        return annotationsVisible && tool === 'highlight' ? 'actions' : 'none';
    }
    return tool === 'highlight' && !altKey ? 'create-highlight' : 'none';
}

export interface ModifierHoverOptions {
    /** Whether a pointer event is over the hover region. Defaults to any Element target. */
    accept?: (event: PointerEvent) => boolean;
    /** Refresh the element under the remembered point; defaults to `document.elementFromPoint`. */
    targetAt?: (x: number, y: number) => Element | null;
}

/**
 * Invoke `onActivate` with a fresh pointermove event when Ctrl/Meta is pressed
 * while the pointer is resting over the hover region. This makes the usual
 * "hover, then hold Ctrl" gesture work without requiring pointer movement.
 * The synthetic event keeps the remembered coordinates, target and modifier
 * state so existing pointermove handlers can run unchanged.
 */
export function installModifierHoverActivation(
    region: Element | Document,
    onActivate: (event: PointerEvent) => void,
    options: ModifierHoverOptions = {},
): () => void {
    const doc = region.nodeType === 9 ? region as Document : (region as Element).ownerDocument;
    const win = doc?.defaultView;
    if (!doc || !win) return () => {};
    const keyDocs = [doc];
    try {
        const topDoc = win.top?.document;
        if (topDoc && topDoc !== doc) keyDocs.push(topDoc);
    } catch {
        // Cross-origin frames only listen to their own document.
    }
    let last: PointerEvent | null = null;
    const accept = (event: PointerEvent): boolean => {
        if (options.accept) return options.accept(event);
        return event.target instanceof win.Element;
    };
    const refreshTarget = (event: PointerEvent): Element | null => {
        if (options.targetAt) {
            try {
                const target = options.targetAt(event.clientX, event.clientY);
                if (target) return target;
            } catch {
                // Fall back to the remembered target.
            }
        }
        const remembered = event.target instanceof win.Element && event.target.isConnected ? event.target : null;
        if (remembered) return remembered;
        try {
            return doc.elementFromPoint?.(event.clientX, event.clientY) ?? null;
        } catch {
            return null;
        }
    };
    const synthesize = (keyDown: KeyboardEvent): PointerEvent | null => {
        if (!last) return null;
        const target = refreshTarget(last);
        if (!target) return null;
        const init: PointerEventInit = {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: win,
            clientX: last.clientX,
            clientY: last.clientY,
            screenX: last.screenX,
            screenY: last.screenY,
            ctrlKey: last.ctrlKey || keyDown.key === 'Control',
            metaKey: last.metaKey || keyDown.key === 'Meta',
            altKey: last.altKey,
            shiftKey: last.shiftKey,
            pointerId: last.pointerId,
            pointerType: last.pointerType || 'mouse',
            isPrimary: last.isPrimary,
            button: last.button,
            buttons: last.buttons,
        };
        const Constructor: typeof PointerEvent = win.PointerEvent ?? win.MouseEvent;
        let synthetic: PointerEvent;
        try {
            synthetic = new Constructor('pointermove', init);
        } catch {
            const { view: _view, ...withoutView } = init;
            synthetic = new Constructor('pointermove', withoutView);
        }
        try {
            Object.defineProperty(synthetic, 'target', { value: target, configurable: true });
        } catch {
            // Keep the host's default target when it cannot be re-pointed.
        }
        return accept(synthetic) ? synthetic : null;
    };
    const onPointerMove = (event: Event): void => {
        const pointer = event as PointerEvent;
        last = accept(pointer) ? pointer : null;
    };
    const onPointerOut = (event: Event): void => {
        const next = (event as PointerEvent).relatedTarget as Node | null;
        if (region.nodeType === 9) {
            if (!next || !(region as Document).contains(next)) last = null;
            return;
        }
        if (!next || !(region as Node).contains(next)) last = null;
    };
    const onKeyDown = (event: Event): void => {
        const keyDown = event as KeyboardEvent;
        if (keyDown.repeat || keyDown.isComposing) return;
        if (keyDown.key !== 'Control' && keyDown.key !== 'Meta') return;
        if (!keyDown.ctrlKey && !keyDown.metaKey) return;
        const synthetic = synthesize(keyDown);
        if (!synthetic) return;
        last = synthetic;
        onActivate(synthetic);
    };
    region.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    region.addEventListener('pointerout', onPointerOut, true);
    for (const keyDoc of keyDocs) keyDoc.addEventListener('keydown', onKeyDown, true);
    return () => {
        last = null;
        region.removeEventListener('pointermove', onPointerMove, true);
        region.removeEventListener('pointerout', onPointerOut, true);
        for (const keyDoc of keyDocs) keyDoc.removeEventListener('keydown', onKeyDown, true);
    };
}
