import { describe, it, expect, beforeEach, vi } from 'vitest';
import { attachSuggestionEnterAction, registerEmacsMotionKeys, registerModalTabNavigation } from '../src/modal';
import { App, Scope, SuggestModal } from 'obsidian';

describe('attachSuggestionEnterAction', () => {
    it('leaves focused buttons to the browser and overrides the chooser for the filter', () => {
        class Picker extends SuggestModal<string> {
            getSuggestions() { return []; }
            renderSuggestion() {}
            onChooseSuggestion() {}
        }
        const modal = new Picker(new App());
        const chooserEnter = vi.fn();
        modal.scope.register([], 'Enter', chooserEnter);
        const action = vi.fn();
        attachSuggestionEnterAction(modal, action);
        document.body.append(modal.modalEl);
        try {
            const button = modal.modalEl.appendChild(document.createElement('button'));
            const pressEnter = (options: KeyboardEventInit = {}) => {
                const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...options });
                const ctx = { key: 'Enter', vkey: 'Enter', modifiers: '' };
                const allowed = Reflect.get(modal.scope, 'handleKey').call(modal.scope, event, ctx);
                return [allowed, event.defaultPrevented];
            };
            button.focus();
            expect(pressEnter()).toEqual([true, false]);
            modal.inputEl.focus();
            expect(pressEnter({ isComposing: true })).toEqual([true, false]);
            expect(pressEnter({ repeat: true })).toEqual([false, true]);
            expect(action).not.toHaveBeenCalled();
            expect(pressEnter()).toEqual([false, true]);
            expect(action).toHaveBeenCalledOnce();
            expect(chooserEnter).not.toHaveBeenCalled();
        } finally {
            modal.modalEl.remove();
        }
    });
});

describe('registerModalTabNavigation', () => {
    it.each(['main', 'popout'])('wraps in both directions and follows replaced controls in the %s document', (where) => {
        const doc = where === 'main' ? document : document.implementation.createHTMLDocument('popout');
        const contentEl = doc.body.appendChild(doc.createElement('div'));
        const first = contentEl.appendChild(doc.createElement('input'));
        const disabled = contentEl.appendChild(doc.createElement('button'));
        disabled.disabled = true;
        const hidden = contentEl.appendChild(doc.createElement('button'));
        hidden.hidden = true;
        const last = contentEl.appendChild(doc.createElement('button'));
        let active: Element | null = last;
        const activeDescriptor = Object.getOwnPropertyDescriptor(doc, 'activeElement');
        Object.defineProperty(doc, 'activeElement', { configurable: true, get: () => active });
        const rects = [new DOMRect(0, 0, 10, 10)];
        for (const element of [first, disabled, hidden, last]) {
            vi.spyOn(element, 'getClientRects').mockReturnValue({
                0: rects[0], length: 1, item: (index) => rects[index] ?? null,
                [Symbol.iterator]: () => rects.values(),
            });
            vi.spyOn(element, 'focus').mockImplementation(() => { active = element; });
        }
        const scope = new Scope();
        const register = vi.spyOn(scope, 'register');
        registerModalTabNavigation({ scope, contentEl });
        const press = (shiftKey = false) => register.mock.calls[0][2](new KeyboardEvent('keydown', {
            key: 'Tab', shiftKey, cancelable: true,
        }), { key: 'Tab', vkey: 'Tab', modifiers: shiftKey ? 'Shift' : '' });
        press();
        expect(active).toBe(first);
        press();
        expect(active).toBe(last);
        press(true);
        expect(active).toBe(first);
        press(true);
        expect(active).toBe(last);
        contentEl.replaceChildren(first);
        press();
        expect(active).toBe(first);
        if (activeDescriptor) Object.defineProperty(doc, 'activeElement', activeDescriptor);
        else Reflect.deleteProperty(doc, 'activeElement');
        contentEl.remove();
    });
});

interface MockScope {
    registrations: Array<{
        modifiers: string[] | null;
        key: string | null;
        handler: (evt: KeyboardEvent) => false | void;
    }>;
    register(
        modifiers: string[] | null,
        key: string | null,
        handler: (evt: KeyboardEvent) => false | void,
    ): void;
}

function createMockModal() {
    const inputEl = document.createElement('input');
    const scope: MockScope = {
        registrations: [],
        register(modifiers, key, handler) {
            this.registrations.push({ modifiers, key, handler });
        },
    };
    const chooser = {
        selectedItem: 0,
        values: ['a', 'b', 'c'],
        setSelectedItem: (index: number, _scrollIntoView: boolean) => {
            chooser.selectedItem = index;
        },
    };
    const modal = {
        inputEl,
        scope,
        chooser,
    } as unknown as Parameters<typeof registerEmacsMotionKeys>[0];
    return { modal, inputEl, scope, chooser };
}

function triggerKey(scope: MockScope, key: string, modifiers: string[] = ['Ctrl']): void {
    const registration = scope.registrations.find(
        (r) => r.key === key && JSON.stringify(r.modifiers) === JSON.stringify(modifiers),
    );
    if (!registration) {
        throw new Error(`No registration found for ${modifiers.join('+')}+${key}`);
    }
    registration.handler(new KeyboardEvent('keydown', { key }));
}

describe('registerEmacsMotionKeys', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    it('registers Ctrl+F, Ctrl+B, Ctrl+A, and Ctrl+E', () => {
        const { modal, scope } = createMockModal();
        registerEmacsMotionKeys(modal);

        const keys = scope.registrations.map((r) => r.key);
        expect(keys).toContain('F');
        expect(keys).toContain('B');
        expect(keys).toContain('A');
        expect(keys).toContain('E');
    });

    it('moves the cursor to the start of the input with Ctrl+A', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hello';
        inputEl.setSelectionRange(4, 4);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'A');

        expect(inputEl.selectionStart).toBe(0);
        expect(inputEl.selectionEnd).toBe(0);
    });

    it('moves the cursor to the end of the input with Ctrl+E', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hello';
        inputEl.setSelectionRange(1, 1);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'E');

        expect(inputEl.selectionStart).toBe(5);
        expect(inputEl.selectionEnd).toBe(5);
    });

    it('moves the cursor right with Ctrl+F', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hello';
        inputEl.setSelectionRange(1, 1);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'F');

        expect(inputEl.selectionStart).toBe(2);
        expect(inputEl.selectionEnd).toBe(2);
    });

    it('moves the cursor left with Ctrl+B', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hello';
        inputEl.setSelectionRange(3, 3);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'B');

        expect(inputEl.selectionStart).toBe(2);
        expect(inputEl.selectionEnd).toBe(2);
    });

    it('does not move the cursor past the end of the input', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hi';
        inputEl.setSelectionRange(2, 2);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'F');

        expect(inputEl.selectionStart).toBe(2);
    });

    it('does not move the cursor before the start of the input', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hi';
        inputEl.setSelectionRange(0, 0);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'B');

        expect(inputEl.selectionStart).toBe(0);
    });

    it('collapses a selection and moves to the right edge with Ctrl+F', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hello';
        inputEl.setSelectionRange(1, 4);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'F');

        expect(inputEl.selectionStart).toBe(4);
        expect(inputEl.selectionEnd).toBe(4);
    });

    it('collapses a selection and moves to the left edge with Ctrl+B', () => {
        const { modal, inputEl } = createMockModal();
        inputEl.value = 'hello';
        inputEl.setSelectionRange(1, 4);
        registerEmacsMotionKeys(modal);

        triggerKey(modal.scope as unknown as MockScope, 'B');

        expect(inputEl.selectionStart).toBe(1);
        expect(inputEl.selectionEnd).toBe(1);
    });

    it('leaves Ctrl+N and Ctrl+P to native suggestion navigation', () => {
        const { modal, scope } = createMockModal();
        registerEmacsMotionKeys(modal);
        expect(scope.registrations.map((r) => r.key)).not.toContain('N');
        expect(scope.registrations.map((r) => r.key)).not.toContain('P');
    });

    describe('left/right neighbor navigation', () => {
        // Chooser values mimic Obsidian's FuzzyMatch wrappers ({ item }).
        // Strip order is x < y < z; list (display) order is y, z, x.
        const strip = ['x', 'y', 'z'];
        const neighbor = (item: unknown, direction: -1 | 1) =>
            strip[strip.indexOf(item as string) + direction] ?? null;

        function setup() {
            const ctx = createMockModal();
            ctx.chooser.values = ['y', 'z', 'x'].map((item) => ({ item })) as unknown as string[];
            ctx.chooser.selectedItem = 0; // y
            registerEmacsMotionKeys(ctx.modal, { neighbor });
            return ctx;
        }
        const press = (ctx: ReturnType<typeof setup>, key: string, mods: string[]) =>
            triggerKey(ctx.modal.scope as unknown as MockScope, key, mods);

        it('selects the strip neighbor, not the next row, with arrows and Ctrl+B/F', () => {
            const ctx = setup();
            press(ctx, 'ArrowRight', []);
            expect(ctx.chooser.selectedItem).toBe(1); // z
            press(ctx, 'ArrowLeft', []);
            press(ctx, 'ArrowLeft', []);
            expect(ctx.chooser.selectedItem).toBe(2); // x
            press(ctx, 'F', ['Ctrl']);
            expect(ctx.chooser.selectedItem).toBe(0); // y
            press(ctx, 'B', ['Ctrl']);
            expect(ctx.chooser.selectedItem).toBe(2); // x
        });

        it('stays put at the edge of the strip', () => {
            const ctx = setup();
            ctx.chooser.selectedItem = 2; // x, leftmost
            press(ctx, 'ArrowLeft', []);
            expect(ctx.chooser.selectedItem).toBe(2);
        });

        it('leaves keys to the text cursor when the query is not empty', () => {
            const ctx = setup();
            ctx.inputEl.value = 'hello';
            ctx.inputEl.setSelectionRange(1, 1);
            press(ctx, 'ArrowRight', []);
            press(ctx, 'F', ['Ctrl']);
            expect(ctx.chooser.selectedItem).toBe(0);
            expect(ctx.inputEl.selectionStart).toBe(2);
        });

        it('registers no arrow keys and keeps cursor motion without the option', () => {
            const { modal, scope, inputEl, chooser } = createMockModal();
            registerEmacsMotionKeys(modal);
            expect(scope.registrations.map((r) => r.key)).not.toContain('ArrowLeft');
            expect(scope.registrations.map((r) => r.key)).not.toContain('ArrowRight');
            inputEl.value = '';
            triggerKey(scope, 'F');
            expect(chooser.selectedItem).toBe(0);
        });

        it('registers each key exactly once', () => {
            const { scope } = setup();
            const keys = scope.registrations.map((r) => `${r.modifiers?.join('+')}|${r.key}`);
            expect(new Set(keys).size).toBe(keys.length);
        });
    });

    it('handles a missing chooser gracefully', () => {
        const { modal, inputEl } = createMockModal();
        (modal as unknown as { chooser?: unknown }).chooser = undefined;
        inputEl.value = 'test';
        inputEl.setSelectionRange(0, 0);
        registerEmacsMotionKeys(modal);

        expect(() => triggerKey(modal.scope as unknown as MockScope, 'B')).not.toThrow();
        expect(inputEl.selectionStart).toBe(0);
    });
});

describe('ItemSuggestModal & FileSuggestModal', () => {
    it('ItemSuggestModal renders 2-line layout with title, subtitle, and highlights', async () => {
        const { ItemSuggestModal } = await import('../src/modal');
        const { MockApp } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const items = [
            { title: 'Project Plan', subtitle: 'notes/work.md' },
            { title: 'Daily Note', subtitle: 'journal/today.md' },
        ];
        const onSelect = vi.fn();
        const modal = new ItemSuggestModal(app as any, items, onSelect);

        expect(modal.getItems()).toEqual(items);

        const suggestions = modal.getSuggestions('Plan');
        expect(suggestions).toHaveLength(1);
        expect(suggestions[0].item.title).toBe('Project Plan');

        const el = document.createElement('div');
        modal.renderSuggestion(suggestions[0], el);

        const titleEl = el.querySelector('.suggestion-title');
        const subtitleEl = el.querySelector('.suggestion-note');
        expect(titleEl).not.toBeNull();
        expect(subtitleEl).not.toBeNull();
        expect(titleEl?.querySelector('.suggestion-highlight')).not.toBeNull();
        expect(titleEl?.textContent).toBe('Project Plan');
        expect(subtitleEl?.textContent).toBe('notes/work.md');
    });

    it('ItemSuggestModal renders alias and badge when present', async () => {
        const { ItemSuggestModal } = await import('../src/modal');
        const { MockApp } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const items = [{ title: 'Meeting Notes', subtitle: 'notes.md', aliases: ['Weekly Sync'] }];
        const modal = new ItemSuggestModal(app as any, items, undefined, {
            getBadge: () => 'Active',
        });

        const suggestions = modal.getSuggestions('Sync');
        expect(suggestions).toHaveLength(1);
        expect(suggestions[0].matchedAlias).toBe('Weekly Sync');

        const el = document.createElement('div');
        modal.renderSuggestion(suggestions[0], el);

        expect(el.querySelector('.suggestion-alias')).not.toBeNull();
        expect(el.querySelector('.suggestion-flair')?.textContent).toBe('Active');
    });

    it('ItemSuggestModal delegates to custom renderItem hook when provided', async () => {
        const { ItemSuggestModal } = await import('../src/modal');
        const { MockApp } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const items = [{ title: 'Custom Item' }];
        const renderItem = vi.fn((match, el: HTMLElement) => {
            el.createDiv({ cls: 'custom-rendered', text: match.item.title });
        });
        const modal = new ItemSuggestModal(app as any, items, undefined, { renderItem });

        const suggestions = modal.getSuggestions('');
        const el = document.createElement('div');
        modal.renderSuggestion(suggestions[0], el);

        expect(renderItem).toHaveBeenCalledWith(suggestions[0], el);
        expect(el.querySelector('.custom-rendered')?.textContent).toBe('Custom Item');
    });

    it('FileSuggestModal provides file search, getItemText, and selection callback', async () => {
        const { FileSuggestModal } = await import('../src/modal');
        const { MockApp, MockTFile } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const file1 = new MockTFile('notes/todo.md', 'todo');
        const file2 = new MockTFile('notes/archive.md', 'archive');
        const files = [file1, file2] as any;
        const onSelect = vi.fn();

        const modal = new FileSuggestModal(app as any, files, onSelect);

        expect(modal.getItems()).toEqual(files);
        expect(modal.getItemText(file1 as any)).toBe('notes/todo.md');

        const suggestions = modal.getSuggestions('todo');
        expect(suggestions).toHaveLength(1);
        expect(suggestions[0].item.basename).toBe('todo');

        modal.onChooseItem(file1 as any);
        expect(onSelect).toHaveBeenCalledWith(file1);
    });

    it('caches file aliases across successive queries in one picker', async () => {
        const { FileSuggestModal } = await import('../src/modal');
        const { MockApp, MockTFile } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const file = new MockTFile('notes/Meeting.md', 'Meeting');
        app.metadataCache.setFileCache(file as any, {
            frontmatter: { aliases: ['Weekly Sync'] },
        } as any);
        const files = [file as any];
        const getFileCache = vi.spyOn(app.metadataCache, 'getFileCache');
        const scanItems = vi.spyOn(files, 'some');
        const modal = new FileSuggestModal(app as any, files);

        expect(modal.getSuggestions('weekly')).toHaveLength(1);
        expect(modal.getSuggestions('sync')).toHaveLength(1);

        expect(getFileCache).toHaveBeenCalledTimes(1);
        expect(scanItems).not.toHaveBeenCalled();
    });

    it('supports fast substring matching with a capped result list', async () => {
        const { FileSuggestModal } = await import('../src/modal');
        const { MockApp, MockTFile } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const files = [
            new MockTFile('notes/Meeting.md', 'Meeting'),
            new MockTFile('archive/Team Meeting Notes.md', 'Team Meeting Notes'),
            new MockTFile('notes/Metting.md', 'Metting'),
            ...Array.from({ length: 25 }, (_, index) =>
                new MockTFile(`notes/Meeting ${index}.md`, `Meeting ${index}`),
            ),
        ];
        const modal = new FileSuggestModal(app as any, files as any, undefined, {
            searchMode: 'substring',
            limit: 20,
        });

        const suggestions = modal.getSuggestions('meeting');
        expect(suggestions).toHaveLength(20);
        expect(suggestions.map(({ item }) => item.basename)).not.toContain('Metting');
        expect(suggestions[0].item.basename).toBe('Meeting');
        expect(modal.getSuggestions('meting')).toEqual([]);
    });

    it('FileSuggestModal colors file suggestion using page color props and sets data-path', async () => {
        const { FileSuggestModal } = await import('../src/modal');
        const { MockApp, MockTFile } = await import('../src/testing/obsidian-mock');
        const app = new MockApp();
        const file = new MockTFile('notes/todo.md', 'todo');
        (app as any).plugins = {
            getPlugin: (id: string) =>
                id === 'page-color-prop'
                    ? { getFileColor: (f: any) => (f.path === 'notes/todo.md' ? '#0e9afd' : null) }
                    : null,
        };
        const modal = new FileSuggestModal(app as any, [file as any]);
        const suggestions = modal.getSuggestions('todo');
        const el = document.createElement('div');
        modal.renderSuggestion(suggestions[0], el);

        const titleEl = el.querySelector('.suggestion-title') as HTMLElement;
        expect(titleEl).not.toBeNull();
        expect(titleEl.style.getPropertyValue('--page-color')).toBe('#0e9afd');
        expect(titleEl.classList.contains('has-page-color')).toBe(true);
        expect(el.getAttribute('data-path')).toBe('notes/todo.md');
    });
});
