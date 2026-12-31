// Minimal mocks for the Obsidian API surface used by the tests.
// Not full implementations: they cover what commons and its consumers touch.

export class MockContainerEl {
    ownerDocument: { defaultView: Window } | undefined;
    private classes = new Set<string>();
    classList = {
        contains: (c: string) => this.classes.has(c),
        add: (c: string) => this.classes.add(c),
        remove: (c: string) => this.classes.delete(c),
    };

    getBoundingClientRect(): DOMRect {
        return {
            left: 0,
            top: 0,
            width: 100,
            height: 100,
            right: 100,
            bottom: 100,
            x: 0,
            y: 0,
            toJSON: () => ({}),
        } as DOMRect;
    }

    instanceOf(ctor: typeof HTMLElement): boolean {
        return ctor === HTMLElement;
    }

    createEl(tag: string, _attrs?: Record<string, unknown>): HTMLElement {
        return document.createElement(tag);
    }

    createDiv(): HTMLElement {
        return document.createElement('div');
    }

    empty(): void {
        // no-op for mock
    }

    appendChild(_child: Node): void {
        // no-op for mock
    }

    addClass(): void {
        /* no-op */
    }
}

// Polyfill Obsidian DOM extension methods on HTMLElement in the test jsdom environment
if (typeof HTMLElement !== 'undefined') {
    const proto = HTMLElement.prototype as any;
    if (!proto.empty) {
        proto.empty = function () {
            while (this.firstChild) {
                this.removeChild(this.firstChild);
            }
        };
    }
    if (!proto.show) {
        proto.show = function (this: HTMLElement): void {
            this.style.removeProperty('display');
        };
    }
    if (!proto.createDiv) {
        proto.createDiv = function (opts?: { cls?: string | string[]; text?: string }) {
            const div = document.createElement('div');
            if (opts?.cls) div.className = [opts.cls].flat().join(' ');
            if (opts?.text) div.textContent = opts.text;
            this.appendChild(div);
            return div;
        };
    }
    if (!proto.createSpan) {
        proto.createSpan = function (opts?: { cls?: string | string[]; text?: string }) {
            const span = document.createElement('span');
            if (opts?.cls) span.className = [opts.cls].flat().join(' ');
            if (opts?.text) span.textContent = opts.text;
            this.appendChild(span);
            return span;
        };
    }
    if (!proto.createEl) {
        proto.createEl = function (
            tag: string,
            opts?: { cls?: string | string[]; text?: string; type?: string; attr?: Record<string, string> },
        ) {
            const el = document.createElement(tag);
            if (opts?.cls) el.className = [opts.cls].flat().join(' ');
            if (opts?.text) el.textContent = opts.text;
            if (opts?.type && 'type' in el) (el as HTMLInputElement).type = opts.type;
            if (opts?.attr) {
                for (const [k, v] of Object.entries(opts.attr)) el.setAttribute(k, v);
            }
            this.appendChild(el);
            return el;
        };
    }
    if (!proto.setCssProps) {
        proto.setCssProps = function (props: Record<string, string>) {
            for (const [name, value] of Object.entries(props)) this.style.setProperty(name, value);
        };
    }
    if (!proto.setText) {
        proto.setText = function (text: string) {
            this.textContent = text;
        };
    }
    if (!proto.addClass) {
        proto.addClass = function (...classes: string[]) {
            for (const c of classes) {
                if (c) this.classList.add(c);
            }
        };
    }
    if (!proto.removeClass) {
        proto.removeClass = function (...classes: string[]) {
            for (const c of classes) {
                if (c) this.classList.remove(c);
            }
        };
    }
    if (!proto.hasClass) {
        proto.hasClass = function (cls: string) {
            return this.classList.contains(cls);
        };
    }
}

export class MockWorkspaceContainer {
    id = 'container';
    win: Window;
    doc = globalThis.document;

    constructor(
        public name: 'root' | 'window' = 'root',
        win?: Window,
    ) {
        this.win = win ?? globalThis.window;
    }
}

export class MockWorkspaceParent {
    id = 'parent';
    containerEl = new MockContainerEl();
    children: MockWorkspaceLeaf[] = [];

    constructor(public container?: MockWorkspaceContainer) {}
}

export class MockWorkspaceLeaf {
    id = '';
    parent: MockWorkspaceParent | null = null;
    view: { file?: { path: string } | null; containerEl?: HTMLElement } = {
        file: null,
        containerEl: document.createElement('div'),
    };
    containerEl: HTMLElement = document.createElement('div');
    private viewState: { type: string; state?: Record<string, unknown> } = { type: 'markdown' };
    private container: MockWorkspaceContainer | null = null;
    detached = false;

    constructor(public filePath: string | null = null) {
        if (filePath) {
            this.view.file = { path: filePath };
            this.viewState = { type: 'markdown', state: { file: filePath } };
        }
    }

    setId(id: string): this {
        this.id = id;
        return this;
    }

    setParent(parent: MockWorkspaceParent): this {
        this.parent = parent;
        if (!parent.children.includes(this)) {
            parent.children.push(this);
        }
        return this;
    }

    setContainer(container: MockWorkspaceContainer): this {
        this.container = container;
        return this;
    }

    getParent(): MockWorkspaceParent | null {
        return this.parent;
    }

    getContainer(): MockWorkspaceContainer | null {
        return this.container;
    }

    getRoot(): unknown {
        return this.container;
    }

    getViewState(): { type: string; state?: Record<string, unknown> } {
        return this.viewState;
    }

    getDisplayText(): string {
        return this.filePath ?? 'Untitled tab';
    }

    ephemeralState: Record<string, unknown> = {};
    lastSetViewStateArg: unknown = null;
    lastSetEphemeralStateArg: unknown = null;

    getEphemeralState(): Record<string, unknown> {
        return this.ephemeralState;
    }

    setEphemeralState(state: Record<string, unknown>): this {
        this.ephemeralState = state;
        return this;
    }

    setViewState(
        typeOrViewState: string | { type: string; state?: Record<string, unknown>; [key: string]: unknown },
        stateOrEphemeral?: Record<string, unknown>,
    ): Promise<void> {
        if (typeof typeOrViewState === 'string') {
            this.viewState = {
                type: typeOrViewState,
                ...(stateOrEphemeral ? { state: stateOrEphemeral } : {}),
            };
            this.lastSetViewStateArg = this.viewState;
        } else {
            this.viewState = typeOrViewState;
            this.lastSetViewStateArg = typeOrViewState;
            if (stateOrEphemeral) {
                this.ephemeralState = stateOrEphemeral;
                this.lastSetEphemeralStateArg = stateOrEphemeral;
            }
        }
        return Promise.resolve();
    }

    openFile(file: { path: string }, openState?: { active?: boolean; eState?: unknown }): Promise<void> {
        this.filePath = file.path;
        this.view.file = { path: file.path };
        this.viewState = { type: 'markdown', state: { file: file.path } };
        if (openState?.eState) {
            this.ephemeralState = openState.eState as Record<string, unknown>;
            this.lastSetEphemeralStateArg = openState.eState;
        }
        return Promise.resolve();
    }

    detach(): void {
        this.detached = true;
        if (this.parent) {
            this.parent.children = this.parent.children.filter((c) => c !== this);
        }
        this.parent = null;
    }
}

export class MockWorkspaceWindow {
    closed = false;
    doc = globalThis.document;
    constructor(public win: Window = {} as Window) {}
    close(): void {
        this.closed = true;
    }
    getContainer(): { win: Window } {
        return { win: this.win };
    }
}

/** Native-shaped split: `(workspace, direction)` constructor plus the child methods. */
export class MockWorkspaceSplit {
    type = 'split';
    parent: MockWorkspaceSplit | null = null;
    children: Array<{ parent?: unknown }> = [];
    containerEl = new MockContainerEl();
    direction: 'horizontal' | 'vertical' = 'vertical';

    constructor(public workspace?: unknown, direction: 'horizontal' | 'vertical' = 'vertical') {
        this.setDirection(direction);
    }
    setDirection(direction: 'horizontal' | 'vertical'): void {
        this.containerEl.classList.remove(`mod-${this.direction}`);
        this.direction = direction;
        this.containerEl.classList.add(`mod-${direction}`);
    }
    insertChild(index: number, child: { parent?: unknown }): void {
        this.children.splice(index, 0, child);
        child.parent = this;
    }
    removeChild(child: { parent?: unknown }): void {
        this.children.splice(this.children.indexOf(child), 1);
        child.parent = null;
    }
    recomputeChildrenDimensions(): void {}
}

export class MockWorkspace {
    activeLeaf: MockWorkspaceLeaf | null = null;
    rootLeaves: MockWorkspaceLeaf[] = [];
    allLeaves: MockWorkspaceLeaf[] = [];
    rootSplit = Symbol('rootSplit');
    leftSplit = { collapsed: false };
    rightSplit = { collapsed: false };
    floatingSplit = {
        children: [] as MockWorkspaceWindow[],
    };
    private eventHandlers: Map<string, Array<(...args: unknown[]) => void>> = new Map();

    setActiveLeaf(leaf: MockWorkspaceLeaf, _opts?: { focus?: boolean }): void {
        this.activeLeaf = leaf;
    }

    onLayoutChange(): void {
        this.trigger('layout-change');
    }

    trigger(name: string, ...args: unknown[]): void {
        const handlers = this.eventHandlers.get(name) ?? [];
        for (const handler of handlers) {
            handler(...args);
        }
    }

    iterateRootLeaves(callback: (leaf: MockWorkspaceLeaf) => void): void {
        for (const leaf of this.rootLeaves) {
            callback(leaf);
        }
    }

    iterateAllLeaves(callback: (leaf: MockWorkspaceLeaf) => void): void {
        for (const leaf of this.allLeaves) {
            callback(leaf);
        }
    }

    getLeafById(id: string): MockWorkspaceLeaf | null {
        return this.allLeaves.find((l) => l.id === id) ?? null;
    }

    getLeavesOfType(type: string): MockWorkspaceLeaf[] {
        return this.allLeaves.filter((leaf) => leaf.getViewState().type === type);
    }

    /**
     * Spawn a new leaf and register it. `'tab'` produces a sibling leaf in the
     * currently active group (its parent becomes that of the active leaf when
     * one exists); any other argument produces a child leaf that is wired to a
     * fresh `MockWorkspaceParent` so `createLeafBySplit` can anchor off it.
     */
    getLeaf(type: 'tab' | 'split'): MockWorkspaceLeaf {
        const leaf = new MockWorkspaceLeaf(null);
        leaf.setId(`leaf_${this.allLeaves.length}`);
        if (type === 'tab') {
            const activeParent = this.activeLeaf?.parent as MockWorkspaceParent | null;
            if (activeParent) leaf.setParent(activeParent);
        } else {
            leaf.setParent(new MockWorkspaceParent(this.activeLeaf?.getContainer() ?? undefined));
        }
        this.allLeaves.push(leaf);
        return leaf;
    }

    createLeafBySplit(anchor: MockWorkspaceLeaf, _direction: 'horizontal' | 'vertical'): MockWorkspaceLeaf {
        const split = new MockWorkspaceParent(anchor.getContainer() ?? undefined);
        anchor.setParent(split);
        const leaf = new MockWorkspaceLeaf(null);
        leaf.setId(`leaf_${this.allLeaves.length}`);
        leaf.setParent(split);
        this.allLeaves.push(leaf);
        return leaf;
    }

    createLeafInParent(parent: MockWorkspaceParent, _index: number): MockWorkspaceLeaf {
        const leaf = new MockWorkspaceLeaf(null);
        leaf.setId(`leaf_${this.allLeaves.length}`);
        leaf.setParent(parent);
        this.allLeaves.push(leaf);
        return leaf;
    }

    revealLeaf(_leaf: MockWorkspaceLeaf): Promise<void> {
        return Promise.resolve();
    }

    openLinkText(_linktext: string, _sourcePath: string): Promise<void> {
        return Promise.resolve();
    }

    containerEl: { ownerDocument: { defaultView: unknown } } = {
        ownerDocument: { defaultView: globalThis.window },
    };
    layoutReady = true;
    onLayoutReady(callback: () => void): void {
        if (this.layoutReady) callback();
    }

    offref(_ref: unknown): void {
        /* no-op */
    }

    on(name: string, callback: (...args: unknown[]) => void): { unload: () => void } {
        const handlers = this.eventHandlers.get(name) ?? [];
        handlers.push(callback);
        this.eventHandlers.set(name, handlers);
        return { unload: () => void 0 };
    }

    emit(name: string, ...args: unknown[]): void {
        for (const handler of this.eventHandlers.get(name) ?? []) {
            handler(...args);
        }
    }
}

export class MockTFile {
    parent: { path: string } | null = null;
    constructor(
        public path: string = '',
        public basename: string = path ? path.split('/').pop()?.replace(/\.[^/.]+$/, '') ?? '' : '',
        public extension: string = path ? path.split('.').pop() ?? 'md' : 'md',
    ) {
        if (path) {
            const parts = path.split('/');
            if (parts.length > 1) {
                this.parent = { path: parts.slice(0, -1).join('/') };
            }
        }
    }
}

export function normalizePath(path: string): string {
    return path.replace(/\\/g, "/").replace(/\/+/g, "/");
}

export class MockTFolder {
    children: unknown[] = [];
    parent: { path: string } | null = null;
    name: string;
    constructor(public path: string = '') {
        this.name = path ? path.split('/').pop() ?? '' : '';
        if (path) {
            const parts = path.split('/');
            if (parts.length > 1) {
                this.parent = { path: parts.slice(0, -1).join('/') };
            }
        }
    }
}

export class MockApp {
    workspace = new MockWorkspace();
    vault = {
        adapter: {
            exists: async () => false,
            read: async () => '',
        },
        getRoot: () => ({ path: '/' }),
        getMarkdownFiles: () => [] as MockTFile[],
    };
    metadataCache = {
        caches: new Map<unknown, { frontmatter?: Record<string, unknown>; tags?: Array<{ tag?: string }> }>(),
        getFileCache(file: unknown) {
            return this.caches.get(file) ?? null;
        },
        setFileCache(
            file: unknown,
            cache: { frontmatter?: Record<string, unknown>; tags?: Array<{ tag?: string }> },
        ) {
            this.caches.set(file, cache);
        },
    };
}

export class MockPlugin {
    app: MockApp;
    manifest = { dir: '' };
    settings: Record<string, unknown> = {};
    private intervals: Array<{ id: number }> = [];
    private domEvents: Array<{ element: unknown; type: string; callback: unknown }> = [];
    private events: Array<{ unload: () => void }> = [];
    private cleanup: Array<() => void> = [];

    constructor(app: MockApp = new MockApp(), manifest: Record<string, unknown> = { dir: '' }) {
        this.app = app;
        this.manifest = { dir: '', ...manifest };
    }
    async loadData(): Promise<Record<string, unknown>> {
        return this.settings;
    }

    async saveData(data: Record<string, unknown>): Promise<void> {
        this.settings = data;
    }

    settingTab: unknown = null;
    commands: Array<Record<string, unknown>> = [];
    addCommand(cmd: Record<string, unknown>): void {
        this.commands.push(cmd);
    }
    addSettingTab(tab: unknown): void {
        this.settingTab = tab;
    }
    addRibbonIcon(): void {
        /* no-op */
    }
    addStatusBarItem(): void {
        /* no-op */
    }
    registerView(): void {
        /* no-op */
    }

    registerInterval(interval: number): void {
        this.intervals.push({ id: interval });
    }

    registerDomEvent(element: unknown, type: string, callback: unknown): void {
        this.domEvents.push({ element, type, callback });
    }

    registerEvent(event: { unload: () => void }): void {
        this.events.push(event);
    }

    register(callback: () => void): void {
        this.cleanup.push(callback);
    }

    onunload(): void {}

    unload(): void {
        this.onunload();
        for (const event of this.events.splice(0)) event.unload();
        for (const callback of this.cleanup.splice(0)) callback();
    }

    loadStyleSheet(): void {
        /* no-op for mock */
    }
}

export class MarkdownRenderChild {
    private cleanup: Array<() => void> = [];
    constructor(public containerEl: HTMLElement) {}
    register(callback: () => void): void { this.cleanup.push(callback); }
    unload(): void {
        for (const callback of this.cleanup.splice(0)) callback();
    }
}

export async function loadPdfJs(): Promise<never> {
    throw new Error('PDF.js is unavailable in the Obsidian test mock.');
}

export class MockPluginSettingTab {
    constructor(
        public app: MockApp,
        public plugin: MockPlugin,
    ) {}
    display(): void {
        /* no-op */
    }
    /** Obsidian 1.13+: re-evaluates declarative settings rows. */
    update(): void {
        /* no-op */
    }
    /** Obsidian 1.14+: declarative settings definition items. */
    getSettingDefinitions(): any[] {
        return [];
    }
    /** Obsidian 1.13+: reads from plugin.settings. */
    getControlValue(key: string): unknown {
        return this.plugin.settings[key];
    }
    /** Obsidian 1.13+: mutates and persists plugin.settings (per-control onChange no longer exists). */
    async setControlValue(key: string, value: unknown): Promise<void> {
        this.plugin.settings[key] = value;
        await this.plugin.saveData(this.plugin.settings);
    }
}

export class MockSetting {
    constructor(public containerEl: HTMLElement) {}
    setName(_name: string): this {
        return this;
    }
    setDesc(_desc: string): this {
        return this;
    }
    addToggle(
        _cb: (toggle: {
            setValue: (v: boolean) => unknown;
            onChange: (cb: (v: boolean) => void) => unknown;
        }) => void,
    ): this {
        return this;
    }
    addButton(
        cb: (btn: {
            setButtonText: (text: string) => any;
            onClick: (cb: () => void) => any;
            setCta: () => any;
            setWarning: () => any;
        }) => void,
    ): this {
        const btn = {
            setButtonText: () => btn,
            onClick: () => btn,
            setCta: () => btn,
            setWarning: () => btn,
        };
        cb(btn);
        return this;
    }
    addText(
        _cb: (text: {
            setValue: (v: string) => unknown;
            onChange: (cb: (v: string) => void) => unknown;
            setPlaceholder: (p: string) => unknown;
        }) => void,
    ): this {
        return this;
    }
    addDropdown(
        _cb: (dropdown: {
            addOption: (val: string, display: string) => unknown;
            setValue: (v: string) => unknown;
            onChange: (cb: (v: string) => void) => unknown;
        }) => void,
    ): this {
        return this;
    }
}

export class MockModal {
    static instances: MockModal[] = [];
    containerEl = document.createElement('div');
    modalEl = document.createElement('div');
    titleEl = document.createElement('div');
    contentEl = document.createElement('div');
    scope = {
        registrations: [] as Array<{
            modifiers: string[] | null;
            key: string | null;
            func: (event: KeyboardEvent) => false | void;
        }>,
        register: (
            modifiers: string[] | null,
            key: string | null,
            func: (event: KeyboardEvent) => false | void,
        ) => {
            const handler = { modifiers, key, func };
            this.scope.registrations.push(handler);
            return handler;
        },
    };
    private resolve?: (ok: boolean) => void;

    constructor(
        public app: MockApp,
        public title?: string,
        public body?: HTMLElement,
        resolve?: (ok: boolean) => void,
    ) {
        this.resolve = resolve;
        MockModal.instances.push(this);
    }

    open(): void {
        (this as any).onOpen?.();
    }

    close(): void {
        (this as any).onClose?.();
    }

    confirm(): void {
        if (this.resolve) this.resolve(true);
    }

    cancel(): void {
        if (this.resolve) this.resolve(false);
    }
}

export class Scope {
    registrations: Array<{
        modifiers: string[] | null;
        key: string | null;
        func: (event: KeyboardEvent) => boolean | void;
    }> = [];

    tabFocusContainerEl: HTMLElement | null = null;

    constructor(public parent?: Scope) {}

    setTabFocusContainerEl(containerEl: HTMLElement | null): void {
        this.tabFocusContainerEl = containerEl;
    }

    register(modifiers: string[] | null, key: string | null, func: (event: KeyboardEvent) => boolean | void) {
        const handler = { modifiers, key, func };
        this.registrations.push(handler);
        return handler;
    }

    unregister(handler: (typeof this.registrations)[number]): void {
        const index = this.registrations.indexOf(handler);
        if (index >= 0) this.registrations.splice(index, 1);
    }

    handleKey(event: KeyboardEvent): boolean {
        for (const handler of this.registrations) {
            if (handler.key && handler.key.toLowerCase() !== event.key.toLowerCase()) continue;
            if (handler.modifiers) {
                const actual = [event.ctrlKey && 'Ctrl', event.metaKey && 'Meta', event.shiftKey && 'Shift', event.altKey && 'Alt'].filter(Boolean);
                if (actual.length !== handler.modifiers.length || !handler.modifiers.every((modifier) => actual.includes(modifier))) continue;
            }
            const result = handler.func(event);
            if (result !== undefined || handler.key !== null || handler.modifiers !== null) return result !== false;
        }
        return this.parent?.handleKey(event) ?? true;
    }
}

export class MockSuggestModal<T> {
    app: MockApp;
    placeholder = '';
    instructions: Array<{ command: string; purpose: string }> = [];
    emptyStateText = '';
    isOpen = false;
    containerEl: HTMLElement = document.createElement('div');
    contentEl: HTMLElement = document.createElement('div');
    modalEl: HTMLElement = document.createElement('div');
    resultContainerEl: HTMLElement = document.createElement('div');
    inputEl: HTMLInputElement = document.createElement('input');
    scope = {
        registrations: [] as Array<{
            modifiers: string[] | null;
            key: string | null;
            func: (evt: KeyboardEvent) => false | void;
        }>,
        register(modifiers: string[] | null, key: string | null, func: (evt: KeyboardEvent) => false | void) {
            this.registrations.push({ modifiers, key, func });
            return { unload: () => {} };
        },
    };

    constructor(app: MockApp) {
        this.app = app;
        const promptEl = this.modalEl.createDiv({ cls: 'prompt' });
        const inputContainer = promptEl.createDiv({ cls: 'prompt-input-container' });
        this.inputEl.addClass('prompt-input');
        inputContainer.appendChild(this.inputEl);
        promptEl.appendChild(this.resultContainerEl);
        this.resultContainerEl.addClass('prompt-results');
        promptEl.createDiv({ cls: 'prompt-instructions' });
    }

    setPlaceholder(placeholder: string): void {
        this.placeholder = placeholder;
    }

    setInstructions(instructions: Array<{ command: string; purpose: string }>): void {
        this.instructions = instructions;
        const instContainer = this.modalEl.querySelector('.prompt-instructions');
        if (instContainer) {
            instContainer.empty();
            for (const inst of instructions) {
                const item = (instContainer as HTMLElement).createDiv({ cls: 'prompt-instruction' });
                item.createSpan({ cls: 'prompt-instruction-command', text: inst.command });
                item.createSpan({ text: inst.purpose });
            }
        }
    }

    chooser: any = {
        selectedItem: 0,
        values: [] as any[],
        suggestions: [] as HTMLElement[],
        setSelectedItem: (index: number, _scroll?: boolean) => {
            this.chooser.selectedItem = index;
            if (this.chooser.suggestions) {
                this.chooser.suggestions.forEach((el: HTMLElement, i: number) => {
                    if (i === index) el.addClass('is-selected');
                    else el.removeClass('is-selected');
                });
            }
        },
    };

    updateSuggestions(): void {
        this.chooser.values = this.getSuggestions(this.inputEl.value || '');
        this.resultContainerEl.empty();
        this.chooser.suggestions = this.chooser.values.map((val: any) => {
            const itemEl = this.resultContainerEl.createDiv({ cls: 'suggestion-item' });
            this.renderSuggestion(val, itemEl);
            return itemEl;
        });
        const currentIdx = typeof this.chooser?.selectedItem === 'number' ? this.chooser.selectedItem : 0;
        if (typeof this.chooser?.setSelectedItem === 'function') {
            this.chooser.setSelectedItem(
                Math.max(0, Math.min(currentIdx, Math.max(0, (this.chooser.suggestions?.length || 1) - 1))),
            );
        }
    }

    setSelectedItem(index?: number): void {
        if (typeof index === 'number' && typeof this.chooser?.setSelectedItem === 'function') {
            this.chooser.setSelectedItem(index);
        }
    }

    open(): void {
        // Real Obsidian's Modal.open() is a silent no-op when the instance's
        // isOpen flag is already truthy; mirror that so tests catch subclasses
        // that pre-set it.
        if (this.isOpen) return;
        this.isOpen = true;
        if (typeof document !== 'undefined' && document.body && !document.body.contains(this.modalEl)) {
            document.body.appendChild(this.modalEl);
        }
        this.updateSuggestions();
        this.onOpen();
    }

    onOpen(): void {
        /* can be overridden */
    }

    close(): void {
        this.isOpen = false;
        if (this.modalEl && this.modalEl.parentNode) {
            this.modalEl.parentNode.removeChild(this.modalEl);
        }
        this.onClose();
    }

    onClose(): void {
        /* can be overridden */
    }

    getSuggestions(_query: string): T[] {
        return [];
    }
    renderSuggestion(_item: T, _el: HTMLElement): void {
        /* no-op */
    }
    selectSuggestion(value: T, evt: MouseEvent | KeyboardEvent): void {
        this.onChooseSuggestion(value, evt);
        this.close();
    }
    onChooseSuggestion(_item: T, _evt?: MouseEvent | KeyboardEvent): void {
        /* no-op */
    }

    getItems(): T[] {
        return [];
    }
    getItemText(_item: T): string {
        return String(_item);
    }
    onChooseItem(_item: T, _evt?: MouseEvent | KeyboardEvent): void {
        /* no-op */
    }
}

export class MockNotice {
    static notices: MockNotice[] = [];
    hidden = false;
    constructor(
        public message: string | DocumentFragment,
        public timeout?: number,
    ) {
        MockNotice.notices.push(this);
    }
    hide(): void {
        this.hidden = true;
    }
}
export const Notice = MockNotice;

export class MockAbstractInputSuggest<T> {
    static instances: MockAbstractInputSuggest<any>[] = [];
    private selectCallback: ((value: T, evt: MouseEvent | KeyboardEvent) => any) | null = null;

    constructor(public app: any, public inputEl: HTMLInputElement) {
        MockAbstractInputSuggest.instances.push(this as MockAbstractInputSuggest<unknown>);
    }

    onSelect(callback: (value: T, evt: MouseEvent | KeyboardEvent) => any): this {
        this.selectCallback = callback;
        return this;
    }

    protected getSuggestions(_query: string): T[] {
        return [];
    }

    suggestions(query = this.inputEl.value): T[] {
        return this.getSuggestions(query);
    }

    renderSuggestion(_value: T, _element: HTMLElement): void {}

    selectSuggestion(value: T, evt: MouseEvent | KeyboardEvent): any {
        return this.selectCallback?.(value, evt);
    }

    select(value: T): any {
        return this.selectSuggestion(value, new KeyboardEvent('keydown'));
    }

    close(): void {}
}
export class MockFuzzySuggestModal<T> extends MockSuggestModal<T> {}

// Export aliases so that `import { Plugin, Modal, ... } from 'obsidian'` works.
export class MarkdownView {}

export const Platform = {
    isDesktop: true,
    isMobile: false,
    isMacOS: false,
    isWin: true,
    isLinux: false,
};

export const App = MockApp;
export const Plugin = MockPlugin;
export const Modal = MockModal;
export const PluginSettingTab = MockPluginSettingTab;
export const Setting = MockSetting;
export const WorkspaceLeaf = MockWorkspaceLeaf;
export const WorkspaceSplit = MockWorkspaceSplit;
export const SuggestModal = MockSuggestModal;
export const FuzzySuggestModal = MockFuzzySuggestModal;
export const AbstractInputSuggest = MockAbstractInputSuggest;
export const TFile = MockTFile;
export const TFolder = MockTFolder;

// Type aliases for type-only imports.
export type App = MockApp;
export type TFile = MockTFile;
export type TFolder = MockTFolder;
export type WorkspaceParent = MockWorkspaceParent;
export type WorkspaceContainer = MockWorkspaceContainer;

export function getAllTags(
    cache: { frontmatter?: Record<string, unknown>; tags?: Array<{ tag?: string }> } | null | undefined,
): string[] | null {
    if (!cache) return null;
    const tags = new Set<string>();
    const addTag = (value: unknown) => {
        if (typeof value !== 'string') return;
        for (const part of value.split(',')) {
            const trimmed = part.trim();
            if (trimmed) tags.add(trimmed.startsWith('#') ? trimmed : `#${trimmed}`);
        }
    };

    for (const item of cache.tags ?? []) {
        addTag(item.tag);
    }
    const frontmatter = cache.frontmatter ?? {};
    for (const key of ['tags', 'tag']) {
        const value = frontmatter[key];
        if (Array.isArray(value)) {
            for (const item of value) addTag(item);
        } else {
            addTag(value);
        }
    }

    return tags.size > 0 ? [...tags] : null;
}

export function setIcon(el: HTMLElement, iconId: string): void {
    el.setAttribute('data-icon', iconId);
}

export class MockMenuItem {
    title = '';
    icon = '';
    checked = false;
    disabled = false;
    warning = false;
    isLabel = false;
    click: () => void = () => undefined;
    setTitle(title: string): this {
        this.title = title;
        return this;
    }
    setIcon(icon: string): this {
        this.icon = icon;
        return this;
    }
    setChecked(checked: boolean): this {
        this.checked = checked;
        return this;
    }
    setDisabled(disabled: boolean): this {
        this.disabled = disabled;
        return this;
    }
    setWarning(warning: boolean): this {
        this.warning = warning;
        return this;
    }
    setIsLabel(isLabel: boolean): this {
        this.isLabel = isLabel;
        return this;
    }
    onClick(callback: () => void): this {
        this.click = callback;
        return this;
    }
}

/** Records the most recent menu so tests can read its items and click one. */
export class MockMenu {
    static last: MockMenu | null = null;
    items: MockMenuItem[] = [];
    separators: number[] = [];
    shownAt: { x: number; y: number } | null = null;
    addItem(callback: (item: MockMenuItem) => void): this {
        const item = new MockMenuItem();
        callback(item);
        this.items.push(item);
        return this;
    }
    /** Records the separator's position as the number of items that precede it. */
    addSeparator(): this {
        this.separators.push(this.items.length);
        return this;
    }
    showAtPosition(position: { x: number; y: number }): this {
        this.shownAt = position;
        MockMenu.last = this;
        return this;
    }
}
export const Menu = MockMenu;

/** Simplified stand-in for Obsidian's prepareFuzzySearch: every whitespace-separated token must be a case-insensitive subsequence. */
export function prepareFuzzySearch(
    query: string,
): (text: string) => { score: number; matches: number[][] } | null {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    return (text: string) => {
        const lower = text.toLowerCase();
        const matches: number[][] = [];
        for (const token of tokens) {
            let from = 0;
            for (const ch of token) {
                const at = lower.indexOf(ch, from);
                if (at < 0) return null;
                matches.push([at, at + 1]);
                from = at + 1;
            }
        }
        matches.sort((a, b) => a[0] - b[0]);
        return { score: -text.length, matches };
    };
}
