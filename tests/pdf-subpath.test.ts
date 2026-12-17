import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    applyPdfRectEmbed,
    PDF_PLUS_COMPAT_VERSION,
    parsePdfSubpath,
    preparePdfPreview,
    schedulePdfRectScroll,
    scrollToPdfRect,
    type ResolvedPdfView,
} from '../src/pdf';
import { patchLeafSetEphemeralState, patchPdfEmbedFactory, patchPdfViewApplySubpath } from '../src/internals';

function domRect(left: number, top: number, width: number, height: number): DOMRect {
    return {
        left, top, width, height,
        right: left + width, bottom: top + height, x: left, y: top,
        toJSON: () => ({}),
    } as DOMRect;
}

function resolvedView(): ResolvedPdfView {
    const container = document.createElement('div');
    container.className = 'pdf-viewer-container';
    container.scrollTop = 100;
    const page = document.createElement('div');
    page.className = 'page';
    page.dataset.pageNumber = '2';
    container.appendChild(page);
    document.body.appendChild(container);
    container.getBoundingClientRect = () => domRect(0, 0, 600, 800);
    page.getBoundingClientRect = () => domRect(0, 1200, 600, 900);
    const viewport = {
        width: 600,
        height: 900,
        convertToViewportRectangle: () => [120, 300, 480, 620],
    };
    const pdfViewer = {
        currentScale: 1,
        getPageView: (index: number) => (index === 1 ? { div: page, viewport } : undefined),
    };
    return { pdfViewer, pdfDocument: { numPages: 3 }, containerEl: container };
}

afterEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
});

it('upgrades previously installed PDF preview styles with crop layout rules', () => {
    const doc = document.implementation.createHTMLDocument();
    const oldStyle = doc.createElement('style');
    oldStyle.setAttribute('data-commons-pdf-target', '');
    oldStyle.textContent = '.old-preview-style {}';
    doc.head.appendChild(oldStyle);
    preparePdfPreview(doc.createElement('div'));
    expect(doc.querySelectorAll('style[data-commons-pdf-target]')).toHaveLength(1);
    expect(oldStyle.textContent).toContain('.commons-pdf-rect-embed');
});

describe('PDF++ format golden fixtures', () => {
    it('exports the supported compatibility line', () => {
        expect(PDF_PLUS_COMPAT_VERSION).toBe('0.40');
    });

    it.each([
        ['#page=3&selection=1,0,5,12&color=yellow', { page: 3, selection: [1, 0, 5, 12], color: 'yellow' }],
        ['#page=2&rect=100,200,300,400', { page: 2, rect: [100, 200, 300, 400] }],
        ['#page=1&annotation=42R', { page: 1, annotation: '42R' }],
        ['#page=2&rect=60,180,540,420&width=300', { page: 2, rect: [60, 180, 540, 420] }],
        ['#page=2&search=hello%20world%20%26%20PDF%2B%2B', { page: 2, search: 'hello world & PDF++' }],
        ['#search=Exact&phrase=true&caseSensitive=true&matchDiacritics=false&entireWord=true&highlightAll=false', {
            search: 'Exact', searchOptions: { phraseSearch: true, caseSensitive: true, matchDiacritics: false, entireWord: true, highlightAll: false },
        }],
        ['#page=2&unknown=value&color=yellow&width=300', { page: 2, color: 'yellow' }],
        ['page=4&offset=-1.5,300,1.25', { page: 4, offset: { left: -1.5, top: 300, zoom: 1.25 } }],
    ])('parses %s', (input, expected) => {
        expect(parsePdfSubpath(input)).toEqual(expected);
    });

    it.each([
        ['#page=2&selection=1,,5,12', { page: 2 }],
        ['#page=2&rect=100,200,,400', { page: 2 }],
        ['#page=2&offset=1,2,bad', { page: 2 }],
        ['#page=2&offset=1,2,', { page: 2 }],
        ['#page=2&selection=1,2,3', { page: 2 }],
        ['#page=2&rect=1,2,3,Infinity', { page: 2 }],
        ['#page=2&rect=1,2,0x10,4', { page: 2 }],
        ['#page=2&offset=1,2,3,4', { page: 2 }],
    ])('rejects malformed tuple %s', (input, expected) => {
        expect(parsePdfSubpath(input)).toEqual(expected);
    });
});

describe('parsePdfSubpath extensions', () => {
    it('parses offset with and without zoom', () => {
        expect(parsePdfSubpath('#page=2&offset=0,300')).toEqual({ page: 2, offset: { left: 0, top: 300 } });
        expect(parsePdfSubpath('#page=2&offset=10,300,1.5')).toEqual({ page: 2, offset: { left: 10, top: 300, zoom: 1.5 } });
        expect(parsePdfSubpath('#offset=abc,1')).toEqual({});
        expect(parsePdfSubpath('#offset=1')).toEqual({});
    });

    it('preserves search options and ignores unknown keys', () => {
        expect(parsePdfSubpath('#page=2&search=hello%20world&highlightAll=true&unknown=value')).toEqual({
            page: 2, search: 'hello world', searchOptions: { highlightAll: true },
        });
    });
});

describe('scrollToPdfRect', () => {
    it('scrolls the container so the rect region sits near the top', () => {
        const view = resolvedView();
        const ok = scrollToPdfRect(view, '#page=2&rect=60,180,540,420');
        expect(ok).toBe(true);
        // pageRect.top (1200) - containerTop (0) + regionTop (300 * 900/900 = 300) - margin (8) + existing scrollTop (100)
        expect(view.containerEl.scrollTop).toBe(100 + 1200 + 300 - 8);
    });

    it('returns false when there is no rect in the subpath', () => {
        const view = resolvedView();
        expect(scrollToPdfRect(view, '#page=2&selection=0,0,0,5')).toBe(false);
    });

    it('returns false when the page view cannot map the rectangle', () => {
        const view = resolvedView();
        (view.pdfViewer.getPageView as unknown) = () => ({ div: document.createElement('div'), viewport: undefined });
        expect(scrollToPdfRect(view, '#page=2&rect=1,2,3,4')).toBe(false);
    });

    it('waits until the page has nonzero rendered dimensions', () => {
        const view = resolvedView();
        const page = view.containerEl.querySelector<HTMLElement>('.page')!;
        page.getBoundingClientRect = () => domRect(0, 1200, 0, 0);
        expect(scrollToPdfRect(view, '#page=2&rect=60,180,540,420')).toBe(false);
    });

    it('brings a horizontally offscreen rectangle into view', () => {
        const view = resolvedView();
        view.containerEl.getBoundingClientRect = () => domRect(0, 0, 300, 800);
        const page = view.containerEl.querySelector<HTMLElement>('.page')!;
        const viewport = { width: 600, height: 900, convertToViewportRectangle: () => [400, 300, 550, 620] };
        (view.pdfViewer.getPageView as unknown) = () => ({ div: page, viewport });
        expect(scrollToPdfRect(view, '#page=2&rect=1,2,3,4')).toBe(true);
        expect(view.containerEl.scrollLeft).toBe(392);
    });

    it('schedulePdfRectScroll retries until the page is ready', () => {
        vi.useFakeTimers();
        const view = resolvedView();
        const cancel = schedulePdfRectScroll(view, '#page=2&rect=60,180,540,420', { attempts: 5, intervalMs: 10 });
        vi.runAllTimers();
        expect(view.containerEl.scrollTop).toBe(100 + 1200 + 300 - 8);
        cancel();
    });
});

describe('patchPdfViewApplySubpath', () => {
    it('observes direct navigation without changing arguments, receiver or result', () => {
        const original = vi.fn(function (this: unknown, ..._args: unknown[]) { return this; });
        const child = { applySubpath: original };
        const handler = vi.fn();
        const dispose = patchPdfViewApplySubpath({ viewer: { child } }, handler)!;
        const options = { highlight: true };
        expect(child.applySubpath('#page=2&selection=8,0,8,15', options)).toBe(child);
        expect(original).toHaveBeenCalledWith('#page=2&selection=8,0,8,15', options);
        expect(handler).toHaveBeenCalledExactlyOnceWith('#page=2&selection=8,0,8,15');
        dispose();
        expect(child.applySubpath).toBe(original);
        child.applySubpath('#page=3');
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('disables a retained wrapper without overwriting a later plugin patch', () => {
        const original = vi.fn();
        const prototype = { applySubpath: original };
        const child = Object.create(prototype) as typeof prototype;
        const handler = vi.fn();
        const dispose = patchPdfViewApplySubpath({ viewer: { child } }, handler)!;
        const wrapped = child.applySubpath;
        const later = vi.fn((subpath: string) => wrapped.call(child, subpath));
        child.applySubpath = later;
        dispose();
        child.applySubpath('#page=2&selection=8,0,8,15');
        expect(original).toHaveBeenCalledOnce();
        expect(handler).not.toHaveBeenCalled();
        expect(child.applySubpath).toBe(later);
    });
});

describe('patchLeafSetEphemeralState', () => {
    class FakeLeaf {
        setEphemeralState(state: unknown): unknown {
            return { applied: state };
        }
    }

    it('intercepts subpath states and restores the original on dispose', () => {
        const leaf = new FakeLeaf();
        const app = {
            workspace: {
                activeLeaf: leaf,
                iterateAllLeaves: (cb: (l: FakeLeaf) => void) => cb(leaf),
                getLeavesOfType: () => [leaf],
            },
        };
        const seen: string[] = [];
        const dispose = patchLeafSetEphemeralState(
            app as never,
            (_leaf, subpath) => seen.push(subpath),
        );
        expect(dispose).not.toBeNull();
        leaf.setEphemeralState({ subpath: '#page=2&rect=1,2,3,4' });
        leaf.setEphemeralState({ focus: true });
        expect(seen).toEqual(['#page=2&rect=1,2,3,4']);
        dispose?.();
        leaf.setEphemeralState({ subpath: '#page=3' });
        expect(seen).toEqual(['#page=2&rect=1,2,3,4']);
    });

    it('notifies independent subscribers and disables each when disposed under another wrapper', () => {
        class Leaf { setEphemeralState(state: unknown): unknown { return state; } }
        const leaf = new Leaf();
        const app = { workspace: { activeLeaf: leaf } };
        const first = vi.fn();
        const second = vi.fn();
        const disposeFirst = patchLeafSetEphemeralState(app as never, first)!;
        const disposeSecond = patchLeafSetEphemeralState(app as never, second)!;
        const wrapped = Leaf.prototype.setEphemeralState;
        Leaf.prototype.setEphemeralState = function (state: unknown) { return wrapped.call(this, state); };
        try {
            leaf.setEphemeralState({ subpath: '#page=1' });
            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
            disposeFirst();
            disposeSecond();
            leaf.setEphemeralState({ subpath: '#page=2' });
            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
        } finally {
            disposeFirst();
            disposeSecond();
        }
    });

    it('disables a disposed embed callback under a later wrapper', () => {
        const table = { pdf: () => ({}) };
        const seen = vi.fn();
        const dispose = patchPdfEmbedFactory({ embedRegistry: { embedByExtension: table } } as never, seen)!;
        const wrapped = table.pdf;
        table.pdf = () => wrapped();
        table.pdf();
        expect(seen).toHaveBeenCalledTimes(1);
        dispose();
        table.pdf();
        expect(seen).toHaveBeenCalledTimes(1);
    });

    it('returns null when no leaf instance is available', () => {
        const app = { workspace: {} };
        expect(patchLeafSetEphemeralState(app as never, () => undefined)).toBeNull();
    });
});

describe('PDF rect embeds', () => {
    it('parses width and ignores it for normal links', () => {
        // width is read only by the embed path; the subpath parser leaves it out.
        expect(parsePdfSubpath('#page=2&rect=60,180,540,420&width=300')).toEqual({ page: 2, rect: [60, 180, 540, 420] });
    });

    it('does nothing for an embed without rect or when PDF++ is present', () => {
        const containerEl = document.createElement('div');
        const embed = document.createElement('span');
        embed.className = 'internal-embed';
        embed.appendChild(containerEl);
        document.body.appendChild(embed);
        const noRect = applyPdfRectEmbed({ containerEl, subpath: '#page=2' });
        noRect();
        expect(containerEl.querySelector('canvas')).toBeNull();
        (window as unknown as { pdfPlus: unknown }).pdfPlus = { lib: {} };
        const withPdfPlus = applyPdfRectEmbed({ containerEl, subpath: '#page=2&rect=1,2,3,4' });
        withPdfPlus();
        delete (window as unknown as { pdfPlus?: unknown }).pdfPlus;
        expect(containerEl.querySelector('canvas')).toBeNull();
    });

    it('restores the embed when the viewer is never available', () => {
        const containerEl = document.createElement('div');
        const embed = document.createElement('p');
        embed.className = 'internal-embed';
        embed.appendChild(containerEl);
        document.body.appendChild(embed);
        const cancel = applyPdfRectEmbed({ containerEl, subpath: '#page=2&rect=1,2,3,4&width=300' }, { attempts: 1, intervalMs: 1 });
        cancel();
        expect(embed.classList.contains('commons-pdf-rect-embed')).toBe(false);
        expect(containerEl.querySelector('.commons-pdf-rect-canvas')).toBeNull();
    });
});
