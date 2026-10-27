import { isSuggestionListOpen } from './row-navigator';

const PAGING_CONTROL = [
    'textarea', 'select', '[contenteditable]:not([contenteditable="false"])',
    'input[type="number"]', 'input[type="range"]', 'input[type="date"]',
    'input[type="datetime-local"]', 'input[type="time"]', 'input[type="month"]',
    'input[type="week"]', '[role="listbox"]', '[role="tree"]', '[role="grid"]',
    '[role="slider"]', '[role="spinbutton"]',
].join(', ');

/**
 * Opt-in Page Up/Down scrolling for a modal's explicit main scroll area.
 * Leaves focus, suggestions, native editors and nested scroll areas alone.
 * Returns a cleanup function to call when the modal closes.
 */
export function attachModalPaging(root: HTMLElement, scrollEl: HTMLElement): () => void {
    const handleKeydown = (event: KeyboardEvent): void => {
        if (
            (event.key !== 'PageDown' && event.key !== 'PageUp') ||
            event.defaultPrevented || event.isComposing ||
            event.ctrlKey || event.metaKey || event.altKey || event.shiftKey
        ) return;
        const target = event.target;
        if (!target || !('nodeType' in target) || target.nodeType !== 1) return;
        const element = target as Element;
        if (element.closest(PAGING_CONTROL) || isSuggestionListOpen(root.ownerDocument)) return;

        const win = root.ownerDocument.defaultView;
        for (let ancestor: Element | null = element; ancestor && ancestor !== root; ancestor = ancestor.parentElement) {
            if (ancestor === scrollEl) continue;
            const overflow = win?.getComputedStyle(ancestor).overflowY;
            if (
                (overflow === 'auto' || overflow === 'scroll') &&
                ancestor.scrollHeight > ancestor.clientHeight
            ) return;
        }

        const max = scrollEl.scrollHeight - scrollEl.clientHeight;
        if (scrollEl.clientHeight <= 0 || max <= 0) return;
        event.preventDefault();
        event.stopPropagation();
        const delta = scrollEl.clientHeight * 0.9 * (event.key === 'PageDown' ? 1 : -1);
        scrollEl.scrollTop = Math.max(0, Math.min(max, scrollEl.scrollTop + delta));
    };

    root.addEventListener('keydown', handleKeydown);
    return () => root.removeEventListener('keydown', handleKeydown);
}
