import { SuggestModal, TFile, type App } from 'obsidian';
import {
    createSearchIndex,
    type SearchResultItem,
    type SearchIndex,
    type SearchMode,
} from '../search';
import {
    getChooser,
    registerEmacsMotionKeys,
    renderHighlightedText,
    setSelectedItemSafely,
} from './modal';
import { applyFilePageColor } from '../color';

export interface ItemSuggestModalOptions<T> {
    placeholder?: string;
    instructions?: Array<{ command: string; purpose: string }>;
    emptyStateText?: string;
    minHighlightRun?: number;
    searchMode?: SearchMode;
    sort?: (a: SearchResultItem<T>, b: SearchResultItem<T>) => number;
    limit?: number;
    getTitle?: (item: T) => string;
    getSubtitle?: (item: T) => string | undefined;
    getAliases?: (item: T) => string[] | undefined;
    getBadge?: (item: T) => string | HTMLElement | undefined;
    renderItem?: (match: SearchResultItem<T>, el: HTMLElement) => void;
}

export class ItemSuggestModal<T> extends SuggestModal<SearchResultItem<T>> {
    protected items: T[] | (() => T[]);
    protected onSelect?: (item: T, evt?: MouseEvent | KeyboardEvent) => void;
    protected options: ItemSuggestModalOptions<T>;
    private indexedItems: T[] = [];
    private itemsReference: T[] | null = null;
    private searchIndex: SearchIndex<T> | null = null;

    constructor(
        app: App,
        items: T[] | (() => T[]),
        onSelect?: (item: T, evt?: MouseEvent | KeyboardEvent) => void,
        options?: ItemSuggestModalOptions<T>,
    ) {
        super(app);
        this.items = items;
        this.onSelect = onSelect;
        this.options = options ?? {};
        if (this.options.placeholder) this.setPlaceholder(this.options.placeholder);
        if (this.options.instructions) this.setInstructions(this.options.instructions);
        if (this.options.emptyStateText) this.emptyStateText = this.options.emptyStateText;
    }

    getItems(): T[] {
        return typeof this.items === 'function' ? this.items() : this.items;
    }

    getSuggestions(query: string): SearchResultItem<T>[] {
        const items = this.getItems();
        const changedItems =
            !this.searchIndex ||
            items.length !== this.indexedItems.length ||
            (items !== this.itemsReference &&
                (typeof this.items === 'function' ||
                    items.some((item, index) => item !== this.indexedItems[index])));
        if (changedItems) {
            this.indexedItems = [...items];
            this.searchIndex = createSearchIndex(this.indexedItems, {
                getTitle: this.options.getTitle,
                getSubtitle: this.options.getSubtitle,
                getAliases: this.options.getAliases,
                minHighlightRun: this.options.minHighlightRun,
                sort: this.options.sort,
                limit: this.options.limit,
            });
        }
        this.itemsReference = items;
        if (!this.searchIndex) throw new Error('Search index was not initialized');
        return this.searchIndex.search(query, this.options.searchMode);
    }

    renderSuggestion(match: SearchResultItem<T>, el: HTMLElement): void {
        el.empty();
        if (this.options.renderItem) {
            this.options.renderItem(match, el);
            return;
        }

        const contentEl = el.createDiv({ cls: 'suggestion-content' });
        const titleEl = contentEl.createDiv({ cls: 'suggestion-title' });
        const titleText = this.options.getTitle
            ? this.options.getTitle(match.item)
            : ((match.item as unknown as { title?: string; basename?: string; name?: string })?.title ??
              (match.item as unknown as { title?: string; basename?: string; name?: string })?.basename ??
              (match.item as unknown as { title?: string; basename?: string; name?: string })?.name ??
              String(match.item));
        renderHighlightedText(titleEl, titleText, match.titleMatches);

        const targetFileOrPath =
            match.item instanceof TFile
                ? match.item
                : typeof (match.item as { path?: unknown })?.path === 'string'
                  ? (match.item as { path: string }).path
                  : null;
        if (targetFileOrPath) {
            applyFilePageColor(this.app, titleEl, targetFileOrPath);
            const pathStr = typeof targetFileOrPath === 'string' ? targetFileOrPath : targetFileOrPath.path;
            if (pathStr) {
                el.setAttribute('data-path', pathStr);
            }
        }

        const subtitleText = this.options.getSubtitle
            ? this.options.getSubtitle(match.item)
            : ((match.item as unknown as { subtitle?: string; path?: string })?.subtitle ??
              (match.item as unknown as { subtitle?: string; path?: string })?.path);

        if (match.matchedAlias) {
            const noteEl = contentEl.createDiv({ cls: 'suggestion-note' });
            if (subtitleText) {
                noteEl.createSpan({ text: subtitleText + ' · ' });
            }
            const aliasSpan = noteEl.createSpan({ cls: 'suggestion-alias' });
            aliasSpan.createSpan({ text: 'alias: ' });
            renderHighlightedText(aliasSpan, match.matchedAlias, match.aliasMatches);
        } else if (subtitleText) {
            const noteEl = contentEl.createDiv({ cls: 'suggestion-note' });
            renderHighlightedText(noteEl, subtitleText, match.subtitleMatches);
        }

        const badge = this.options.getBadge?.(match.item);
        if (badge) {
            const auxEl = el.createDiv({ cls: 'suggestion-aux' });
            if (typeof badge === 'string') {
                auxEl.createSpan({ cls: 'suggestion-flair', text: badge });
            } else {
                auxEl.appendChild(badge);
            }
        }
    }

    onChooseSuggestion(match: SearchResultItem<T>, evt: MouseEvent | KeyboardEvent): void {
        this.onChooseItem(match.item, evt);
    }

    onChooseItem(item: T, evt?: MouseEvent | KeyboardEvent): void {
        if (evt !== undefined) {
            this.onSelect?.(item, evt);
        } else {
            this.onSelect?.(item);
        }
    }

    onOpen(): void {
        void super.onOpen();
        registerEmacsMotionKeys(this);
    }

    setSelectedIndex(index: number): void {
        const chooser = getChooser(this as unknown as SuggestModal<unknown>);
        if (chooser) {
            setSelectedItemSafely(chooser, index);
        }
    }
}

export interface FileSuggestModalOptions
    extends Omit<ItemSuggestModalOptions<TFile>, 'getTitle' | 'getSubtitle' | 'getAliases'> {
    searchAliases?: boolean;
}

export class FileSuggestModal extends ItemSuggestModal<TFile> {
    constructor(
        app: App,
        files: TFile[] | (() => TFile[]),
        onSelect?: (file: TFile, evt?: MouseEvent | KeyboardEvent) => void,
        options?: FileSuggestModalOptions,
    ) {
        const searchAliases = options?.searchAliases ?? true;
        super(app, files, onSelect, {
            ...options,
            getTitle: (file) => file.basename,
            getSubtitle: (file) => file.path,
            getAliases: searchAliases
                ? (file) => {
                      try {
                          const cache = app.metadataCache?.getFileCache(file);
                          const raw = cache?.frontmatter?.aliases ?? cache?.frontmatter?.alias;
                          if (Array.isArray(raw)) {
                              return raw.filter((a): a is string => typeof a === 'string');
                          }
                          if (typeof raw === 'string') return [raw];
                      } catch {
                          // ignore metadata cache errors
                      }
                      return [];
                  }
                : undefined,
        });
    }

    getItemText(file: TFile): string {
        return file.path;
    }
}
