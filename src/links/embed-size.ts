/** Keep display sizing independent from the captured document's layout. */
export function observeAreaEmbedSize(
    element: HTMLElement,
    aspectRatio: number,
    render: (width: number, height: number) => void,
    legacyWidth: number | null = null,
    naturalWidth = 1,
): () => void {
    const win = element.ownerDocument.defaultView;
    if (!win || !(aspectRatio > 0) || !Number.isFinite(aspectRatio)) throw new Error('Area embed sizing needs a window and valid aspect ratio.');
    let previous = '';
    const update = (): void => {
        const attribute = Number(element.getAttribute('width'));
        const requested = element.hasAttribute('width') ? attribute : legacyWidth;
        const available = element.parentElement?.clientWidth || (requested && requested > 0 ? requested : naturalWidth);
        const width = Math.min(requested && Number.isFinite(requested) && requested > 0 ? requested : available, available);
        const height = width / aspectRatio;
        const next = `${width},${height}`;
        if (next === previous) return;
        previous = next;
        render(width, height);
    };
    const attributes = new win.MutationObserver(update);
    attributes.observe(element, { attributes: true, attributeFilter: ['width'] });
    const parent = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(update) : null;
    if (element.parentElement) parent?.observe(element.parentElement);
    win.addEventListener('resize', update);
    update();
    return () => {
        attributes.disconnect();
        parent?.disconnect();
        win.removeEventListener('resize', update);
    };
}
