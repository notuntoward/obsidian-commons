export type LinkedHighlightGesture = 'click' | 'double-click' | 'context-menu';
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
