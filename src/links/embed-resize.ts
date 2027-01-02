import { MarkdownRenderChild, Menu, Modal, Notice, Setting, type App, type Editor, type Plugin } from 'obsidian';
import { ViewPlugin, type EditorView } from '@codemirror/view';
import { parseAnnotationSubpath } from './annotation';
import { parsePdfSubpath } from '../pdf/pdf-plus-format';
import { findLinks, getEmbedWidth, parseLinkDestination, setEmbedWidth, type LinkSpan } from './syntax';
import { observeAreaEmbedSize } from './embed-size';

const PDF_CROPS = '.internal-embed.commons-pdf-rect-embed, .internal-embed.pdf-cropped-embed[src*="rect="]';
const HANDLE = '.commons-area-resize-handle';
type SaveWidth = (width: number | null) => Promise<void>;
const focusRequests = new WeakMap<HTMLElement, () => void>();

function preserveResizeFocus(root: HTMLElement, embed: HTMLElement, handle: HTMLElement): () => void {
    const scope = root.closest<HTMLElement>('.markdown-preview-view') ?? root;
    focusRequests.get(scope)?.();
    const doc = scope.ownerDocument;
    const win = doc.defaultView;
    if (!win) throw new Error('Area resize focus needs an owner window.');
    let index = Array.from(scope.querySelectorAll('.internal-embed[src]')).indexOf(embed);
    let src = embed.getAttribute('src');
    let focused = handle;
    const observer = new win.MutationObserver(() => {
        const active = doc.activeElement;
        if (active !== focused && active !== doc.body && active !== scope && active !== scope.querySelector('.cm-content')) { stop(); return; }
        const candidate = scope.querySelectorAll('.internal-embed[src]')[index];
        const next = candidate?.getAttribute('src') === src ? candidate.querySelector<HTMLElement>(HANDLE) : null;
        if (next && next !== focused && next.getBoundingClientRect().width > 0) {
            focused = next;
            next.focus({ preventScroll: true });
        }
    });
    const stop = (): void => {
        observer.disconnect();
        win.clearTimeout(timer);
        doc.removeEventListener('pointerdown', outside, true);
        doc.removeEventListener('keydown', leave, true);
        doc.removeEventListener('focusin', followFocus, true);
        if (focusRequests.get(scope) === stop) focusRequests.delete(scope);
    };
    const outside = (event: PointerEvent): void => {
        const target = event.target;
        if (!(target instanceof win.Element) || !scope.contains(target) || !target.closest(HANDLE)) stop();
    };
    const leave = (event: KeyboardEvent): void => { if (['Tab', 'Escape', 'Enter'].includes(event.key)) stop(); };
    const followFocus = (event: FocusEvent): void => {
        const target = event.target;
        if (!(target instanceof win.HTMLElement)) { stop(); return; }
        const targetEmbed = target.matches(HANDLE) ? target.closest<HTMLElement>('.internal-embed[src]') : null;
        if (targetEmbed && scope.contains(targetEmbed)) {
            focused = target;
            index = Array.from(scope.querySelectorAll('.internal-embed[src]')).indexOf(targetEmbed);
            src = targetEmbed.getAttribute('src');
        } else if (target !== doc.body && target !== scope && target !== scope.querySelector('.cm-content')) stop();
    };
    const timer = win.setTimeout(stop, 1000);
    doc.addEventListener('pointerdown', outside, true);
    doc.addEventListener('keydown', leave, true);
    doc.addEventListener('focusin', followFocus, true);
    observer.observe(scope, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
    focusRequests.set(scope, stop);
    return stop;
}

function isArea(span: LinkSpan): boolean {
    if (!span.link.isEmbed) return false;
    const { path, subpath } = parseLinkDestination(span.link);
    return path.toLowerCase().endsWith('.pdf')
        ? !!parsePdfSubpath(subpath).rect : parseAnnotationSubpath(subpath)?.type === 'area';
}

class AreaWidthModal extends Modal {
    constructor(app: App, private width: number, private save: SaveWidth) { super(app); }
    onOpen(): void {
        this.setTitle('Resize area embed');
        let value = String(Math.round(this.width));
        let input: HTMLInputElement;
        const error = this.contentEl.createDiv({ attr: { role: 'alert' } });
        const apply = (width: number | null): void => {
            if (width !== null && (!Number.isSafeInteger(width) || width <= 0)) {
                error.setText('Enter a positive whole-number width.');
                input.focus();
                return;
            }
            void this.save(width).then(() => this.close()).catch((reason: unknown) => error.setText(String(reason)));
        };
        new Setting(this.contentEl).setName('Width in pixels').addText(text => {
            input = text.inputEl;
            input.type = 'number';
            input.min = '1';
            input.step = '1';
            input.setAttribute('aria-label', 'Width in pixels');
            text.setValue(value).onChange(next => { value = next; });
            input.addEventListener('keydown', event => {
                if (event.key === 'Enter') { event.preventDefault(); apply(Number(value)); }
            });
        });
        new Setting(this.contentEl)
            .addButton(button => button.setButtonText('Fit available width').onClick(() => apply(null)))
            .addButton(button => button.setButtonText('Apply').setCta().onClick(() => apply(Number(value))));
    }
}

/** `bind` notes the edited link while the embed is attached; a rerender can replace it before the save. */
function installHandle(app: App, embed: HTMLElement, root: HTMLElement, bind: () => SaveWidth): () => void {
    const doc = embed.ownerDocument;
    const win = doc.defaultView;
    if (!win) throw new Error('Area resize controls need an owner window.');
    const pdfPlusImage = embed.matches('.pdf-cropped-embed') ? embed.querySelector('img') : null;
    const stopPdfPlusSizing = pdfPlusImage ? observeAreaEmbedSize(embed, pdfPlusImage.naturalWidth / pdfPlusImage.naturalHeight, (width, height) => {
        pdfPlusImage.style.width = `${width}px`;
        pdfPlusImage.style.height = `${height}px`;
        embed.style.width = `${width}px`;
        embed.style.height = `${height}px`;
    }, null, pdfPlusImage.naturalWidth) : null;
    if (!doc.getElementById('commons-area-resize-styles')) {
        const style = doc.createElement('style');
        style.id = 'commons-area-resize-styles';
        // Match the native grip without invoking core's image-only resize handlers.
        style.textContent = `
.commons-area-resizable { position: relative; }
.commons-area-resize-handle { display: block; position: absolute; z-index: 8; cursor: nwse-resize; bottom: 0; inset-inline-end: 0; width: 30px; height: 30px; touch-action: none; }
.commons-area-resize-handle:dir(rtl) { cursor: nesw-resize; }
.commons-area-resize-handle::after { position: absolute; display: block; box-sizing: content-box; content: ""; width: 10px; height: 10px; border-bottom: var(--icon-stroke) solid var(--text-muted); border-inline-end: var(--icon-stroke) solid var(--text-muted); border-end-end-radius: 4px; inset-inline-end: 6px; bottom: 6px; opacity: 0; }
.commons-area-resizable:hover > .commons-area-resize-handle::after, .commons-area-resize-handle:focus-visible::after, .commons-area-resizable.is-resizing > .commons-area-resize-handle::after { opacity: 1; }
.commons-area-resize-handle:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: -2px; }
.commons-area-resizable.is-resizing > .commons-area-resize-handle::after { border-color: var(--color-accent); }
`;
        doc.head.append(style);
    }
    embed.classList.add('commons-area-resizable');
    const handle = embed.createDiv({ cls: 'image-resize-corner commons-area-resize-handle', attr: {
        role: 'slider', tabindex: '0', 'aria-label': 'Resize area embed',
        'aria-orientation': 'horizontal', 'aria-valuemin': '1',
        title: 'Drag to resize. Arrow keys: 10 px; Shift: 50 px. Home: fit. Enter: exact width.',
    } });
    let original: string | null = null;
    let dirty = false;
    let drag: { id: number; x: number; width: number; direction: number } | null = null;
    const actualWidth = (): number => embed.getBoundingClientRect().width;
    const sync = (): void => {
        handle.setAttribute('aria-valuenow', String(Math.round(actualWidth())));
        handle.setAttribute('aria-valuemax', String(embed.parentElement?.clientWidth || actualWidth()));
        handle.setAttribute('aria-valuetext', `${Math.round(actualWidth())} pixels`);
    };
    const preview = (width: number | null): void => {
        if (!dirty) original = embed.getAttribute('width');
        dirty = true;
        embed.setAttribute('width', width === null ? '' : String(Math.max(1, Math.min(Math.round(width), embed.parentElement?.clientWidth || width))));
    };
    const cancel = (): void => {
        if (dirty) {
            if (original === null) embed.removeAttribute('width');
            else embed.setAttribute('width', original);
        }
        dirty = false;
        drag = null;
        embed.classList.remove('is-resizing');
    };
    const persist = (save: SaveWidth): SaveWidth => async width => {
        const stopFocus = doc.activeElement === handle ? preserveResizeFocus(root, embed, handle) : null;
        try {
            await save(width);
            dirty = false;
        } catch (reason) { stopFocus?.(); cancel(); throw reason; }
    };
    const report = (operation: Promise<void>): void => {
        void operation.catch((reason: unknown) => { new Notice(`Could not resize area embed: ${String(reason)}`); });
    };
    const pointerDown = (event: PointerEvent): void => {
        if (event.button !== 0) return;
        event.preventDefault(); event.stopPropagation();
        handle.focus({ preventScroll: true });
        drag = { id: event.pointerId, x: event.clientX, width: actualWidth(), direction: win.getComputedStyle(embed).direction === 'rtl' ? -1 : 1 };
        handle.setPointerCapture(event.pointerId);
        embed.classList.add('is-resizing');
    };
    const pointerMove = (event: PointerEvent): void => {
        if (!drag || drag.id !== event.pointerId) return;
        event.preventDefault(); event.stopPropagation();
        preview(drag.width + (event.clientX - drag.x) * drag.direction);
    };
    const pointerUp = (event: PointerEvent): void => {
        if (!drag || drag.id !== event.pointerId) return;
        event.preventDefault(); event.stopPropagation();
        handle.releasePointerCapture(event.pointerId);
        drag = null;
        embed.classList.remove('is-resizing');
        if (dirty) report(persist(bind())(Number(embed.getAttribute('width'))));
    };
    const keyDown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel(); return; }
        if (event.key === 'Enter') {
            event.preventDefault(); event.stopPropagation();
            new AreaWidthModal(app, actualWidth(), persist(bind())).open();
        } else if (['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home'].includes(event.key)) {
            event.preventDefault(); event.stopPropagation();
            const direction = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 1;
            preview(event.key === 'Home' ? null : Number(embed.getAttribute('width') || actualWidth()) + direction * (event.shiftKey ? 50 : 10));
            report(persist(bind())(event.key === 'Home' ? null : Number(embed.getAttribute('width'))));
        }
    };
    const keyUp = (event: KeyboardEvent): void => {
        if (!drag && ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Home'].includes(event.key)) {
            event.preventDefault(); event.stopPropagation();
        }
    };
    const contextMenu = (event: MouseEvent): void => {
        event.preventDefault(); event.stopPropagation();
        const save = persist(bind());
        const menu = new Menu();
        menu.addItem(item => item.setTitle('Set area width...').setIcon('scaling').onClick(() => new AreaWidthModal(app, actualWidth(), save).open()));
        for (const [label, width] of [['Small (200 px)', 200], ['Medium (400 px)', 400], ['Large (600 px)', 600], ['Fit available width', null]] as const) {
            menu.addItem(item => item.setTitle(label).onClick(() => report(save(width))));
        }
        menu.showAtMouseEvent(event);
    };
    handle.addEventListener('pointerdown', pointerDown);
    handle.addEventListener('pointermove', pointerMove);
    handle.addEventListener('pointerup', pointerUp);
    handle.addEventListener('pointercancel', cancel);
    for (const name of ['click', 'dblclick']) handle.addEventListener(name, event => {
        event.preventDefault(); event.stopPropagation();
    });
    handle.addEventListener('keydown', keyDown);
    handle.addEventListener('keyup', keyUp);
    handle.addEventListener('blur', () => { if (!drag) cancel(); });
    embed.addEventListener('contextmenu', contextMenu, true);
    win.addEventListener('blur', cancel);
    const size = new win.MutationObserver(sync);
    size.observe(embed, { attributes: true, attributeFilter: ['width', 'style'] });
    sync();
    return () => {
        cancel();
        size.disconnect();
        stopPdfPlusSizing?.();
        win.removeEventListener('blur', cancel);
        embed.removeEventListener('contextmenu', contextMenu, true);
        handle.remove();
        embed.classList.remove('commons-area-resizable');
    };
}

function watchCrops(app: App, root: HTMLElement, selector: string, binder: (embed: HTMLElement) => () => SaveWidth): () => void {
    const controls = new Map<HTMLElement, () => void>();
    const ready = (element: HTMLElement): boolean => !element.matches('.pdf-cropped-embed')
        || !!element.querySelector<HTMLImageElement>('img')?.naturalWidth;
    const scan = (): void => {
        for (const [element, cleanup] of controls) {
            if (!root.contains(element) || !element.matches(selector) || !element.querySelector(HANDLE)) { cleanup(); controls.delete(element); }
        }
        const found = Array.from(root.querySelectorAll<HTMLElement>(selector));
        if (root.matches(selector)) found.push(root);
        for (const element of found) {
            // Obsidian can run a post processor again on a live section, so another watcher may own the embed.
            if (!ready(element) || controls.has(element) || element.querySelector(`:scope > ${HANDLE}`)) continue;
            controls.set(element, installHandle(app, element, root, binder(element)));
        }
    };
    const win = root.ownerDocument.defaultView;
    if (!win) throw new Error('Area resizing needs an owner window.');
    const observer = new win.MutationObserver(scan);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    root.addEventListener('load', scan, true);
    scan();
    return () => { observer.disconnect(); root.removeEventListener('load', scan, true); for (const cleanup of controls.values()) cleanup(); controls.clear(); };
}

/** Resolve the target now, and again at save time unless the embed has been replaced. */
function bindTarget<T>(embed: HTMLElement, resolve: () => T, write: (target: T, width: number | null) => Promise<void>): () => SaveWidth {
    return () => {
        let bound: T | undefined;
        try { bound = resolve(); } catch { /* The save resolves again and reports why. */ }
        return async width => write(!embed.isConnected && bound !== undefined ? bound : resolve(), width);
    };
}

function editorTarget(view: EditorView, embed: HTMLElement): { from: number; to: number; source: string } {
    const position = view.posAtDOM(embed);
    const line = view.state.doc.lineAt(position);
    const span = findLinks(line.text).find(span => isArea(span) && position >= line.from + span.start && position <= line.from + span.end);
    if (!span) throw new Error('The area embed source changed. Reopen the note and try again.');
    return { from: line.from + span.start, to: line.from + span.end, source: line.text.slice(span.start, span.end) };
}

export function registerAreaEmbedResizing(plugin: Plugin, additionalCrops = ''): void {
    const selector = additionalCrops ? `${PDF_CROPS}, ${additionalCrops}` : PDF_CROPS;
    plugin.registerEditorExtension(ViewPlugin.fromClass(class {
        private cleanup: () => void;
        constructor(view: EditorView) {
            this.cleanup = watchCrops(plugin.app, view.dom, selector, embed => bindTarget(embed, () => editorTarget(view, embed), async (target, width) => {
                if (view.state.sliceDoc(target.from, target.to) !== target.source) throw new Error('The area embed source changed. Reopen the note and try again.');
                view.dispatch({ changes: { from: target.from, to: target.to, insert: setEmbedWidth(target.source, width) }, userEvent: 'input' });
            }));
        }
        destroy(): void { this.cleanup(); }
    }));
    plugin.registerMarkdownPostProcessor((root, context) => {
        const child = new MarkdownRenderChild(root);
        const resolve = (embed: HTMLElement) => () => {
            const section = context.getSectionInfo(embed);
            const file = plugin.app.vault.getFileByPath(context.sourcePath);
            if (!section || !file) throw new Error('The Markdown source section is unavailable.');
            const src = embed.getAttribute('src');
            const same = Array.from(root.querySelectorAll<HTMLElement>('.internal-embed')).filter(node => node.getAttribute('src') === src);
            if (root.matches('.internal-embed') && root.getAttribute('src') === src) same.unshift(root);
            const occurrence = same.indexOf(embed);
            if (occurrence < 0) throw new Error('The area embed is no longer in this section.');
            return { file, src, occurrence, count: same.length, lineStart: section.lineStart, lineEnd: section.lineEnd };
        };
        child.register(watchCrops(plugin.app, root, selector, embed => bindTarget(embed, resolve(embed), async ({ file, src, occurrence, count, lineStart, lineEnd }, width) => {
            await plugin.app.vault.process(file, source => {
                const lines = source.split('\n');
                const candidates: { line: number; span: LinkSpan }[] = [];
                for (let line = lineStart; line <= lineEnd; line++) {
                    for (const span of findLinks(lines[line] ?? '')) {
                        if (isArea(span) && parseLinkDestination(span.link).linktext === src) candidates.push({ line, span });
                    }
                }
                if (candidates.length !== count) throw new Error('The Markdown section changed. Reopen the note before resizing.');
                const target = candidates[occurrence];
                if (!target) throw new Error('The area link is no longer available.');
                const line = lines[target.line];
                lines[target.line] = line.slice(0, target.span.start) + setEmbedWidth(line.slice(target.span.start, target.span.end), width) + line.slice(target.span.end);
                return lines.join('\n');
            });
        })));
        context.addChild(child);
    });
    plugin.addCommand({
        id: 'resize-area-embed', name: 'Resize area embed',
        editorCheckCallback: (checking: boolean, editor: Editor) => {
            const cursor = editor.getCursor();
            const line = editor.getLine(cursor.line);
            const span = findLinks(line).find(span => isArea(span) && cursor.ch >= span.start && cursor.ch <= span.end);
            if (!span) return false;
            if (!checking) {
                new AreaWidthModal(plugin.app, getEmbedWidth(span.link) ?? 400, async width => {
                    if (editor.getLine(cursor.line) !== line) throw new Error('The source line changed. Run Resize area embed again.');
                    editor.replaceRange(setEmbedWidth(line.slice(span.start, span.end), width), { line: cursor.line, ch: span.start }, { line: cursor.line, ch: span.end });
                }).open();
            }
            return true;
        },
    });
}
