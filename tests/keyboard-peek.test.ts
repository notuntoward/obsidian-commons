import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Platform, type App } from 'obsidian';
import {
    createFakeWorkspace,
    type FakeWorkspace,
} from '../src/testing';
import {
    DEFAULT_KEYBOARD_PEEK_DELAY_MS,
    registerKeyboardPeekProvider,
    registerKeyboardPeekWindow,
    type KeyboardPeekProvider,
    type KeyboardPeekTarget,
} from '../src/keyboard-peek';

type TargetData = { path: string };
type Target = KeyboardPeekTarget<TargetData>;

function makeTarget(key: string, path = `${key}.md`): Target {
    return { key, data: { path } };
}

function makeSession({ pinnable = true, canOpen = false }: { pinnable?: boolean; canOpen?: boolean } = {}) {
    const session = {
        closed: false,
        close: vi.fn(() => {
            session.closed = true;
        }),
        canOpen,
        ...(pinnable
            ? {
                  pin: vi.fn(() => true),
              }
            : {}),
    };
    return session;
}

interface ProviderHarness {
    provider: KeyboardPeekProvider<TargetData>;
    findTarget: ReturnType<typeof vi.fn>;
    open: ReturnType<typeof vi.fn>;
    sessions: ReturnType<typeof makeSession>[];
}

function makeProvider(overrides: {
    priority?: number;
    findTarget?: KeyboardPeekProvider<TargetData>['findTarget'];
    open?: KeyboardPeekProvider<TargetData>['open'];
    revalidate?: KeyboardPeekProvider<TargetData>['revalidate'];
    delayMs?: number;
} = {}): ProviderHarness {
    const sessions: ReturnType<typeof makeSession>[] = [];
    const findTarget = vi.fn(overrides.findTarget ?? (() => makeTarget('link-1', 'a.md')));
    const open = vi.fn(
        overrides.open ??
            (() => {
                const session = makeSession();
                sessions.push(session);
                return session;
            }),
    );
    const provider: KeyboardPeekProvider<TargetData> = {
        findTarget,
        open,
        ...(overrides.priority !== undefined ? { priority: overrides.priority } : {}),
        ...(overrides.revalidate ? { revalidate: overrides.revalidate } : {}),
    };
    return { provider, findTarget, open, sessions };
}

function keydown(target: Document | Window, key: string, init: KeyboardEventInit = {}): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
}

function keyup(target: Document | Window, key: string, init: KeyboardEventInit = {}): void {
    target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true, ...init }));
}

function mousedown(target: Document | Window): void {
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
}

function blurWindow(win: Window | EventTarget): void {
    win.dispatchEvent(new Event('blur'));
}

/** Waits out the hold delay. */
function holdPastDelay(): void {
    vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
}

const asApp = (fw: FakeWorkspace) => fw.app as unknown as App;
const REGISTRY_KEY = Symbol.for('notuntoward.commons.keyboardPeek.v1');

describe('keyboard-peek', () => {
    let fw: FakeWorkspace;
    let app: App;
    let disposers: Array<{ unregister(): void }>;
    let macOS: boolean;

    function track(registration: { unregister(): void }): { unregister(): void } {
        disposers.push(registration);
        return registration;
    }

    beforeEach(() => {
        vi.useFakeTimers();
        macOS = Platform.isMacOS;
        Platform.isMacOS = false;
        fw = createFakeWorkspace();
        app = asApp(fw);
        disposers = [];
    });

    afterEach(() => {
        while (disposers.length) disposers.pop()?.unregister();
        Platform.isMacOS = macOS;
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    function makeEventWindow(doc: Document) {
        const target = new EventTarget();
        return {
            closed: false,
            document: doc,
            setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
            clearTimeout: (id: number) => clearTimeout(id),
            addEventListener: target.addEventListener.bind(target),
            removeEventListener: target.removeEventListener.bind(target),
            dispatchEvent: target.dispatchEvent.bind(target),
        } as unknown as Window;
    }

    function addPopout(): { win: Window; doc: Document } {
        const pop = fw.addPopout();
        fw.addLeaf(fw.addGroup(pop), 'note.md');
        const doc = document.implementation.createHTMLDocument('popout');
        const eventWindow = makeEventWindow(doc);
        // Route the fake window through an EventTarget so blur listeners work.
        Object.assign(pop.win, eventWindow);
        return { win: pop.win as unknown as Window, doc };
    }

    describe('Mod hold delay', () => {
        it('supports a shorter provider-specific hold delay', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider, { delayMs: 150 }));
            keydown(document, 'Control');
            vi.advanceTimersByTime(149);
            expect(p.open).not.toHaveBeenCalled();
            vi.advanceTimersByTime(2);
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('opens the peek after the hold delay and not before', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS - 1);
            expect(p.open).not.toHaveBeenCalled();
            vi.advanceTimersByTime(1);
            expect(p.open).toHaveBeenCalledTimes(1);
            expect(p.open.mock.calls[0][0]).toMatchObject({ key: 'link-1' });
        });

        it('uses the Control key on Win/Linux and Meta on macOS', () => {
            Platform.isMacOS = true;
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
            keyup(document, 'Control');
            keydown(document, 'Meta');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('cancels the pending peek when Mod is released before the delay elapses', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(100);
            keyup(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 100);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels the pending peek on a chord (another key while Mod is held)', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            keydown(document, 'c', { ctrlKey: true });
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels the pending peek on a repeated Mod keydown', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            keydown(document, 'Control', { repeat: true });
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels the pending peek on mousedown', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            mousedown(document);
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels the pending peek when the window blurs', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            blurWindow(window);
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels the pending peek on Escape', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            keydown(document, 'Escape');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('does nothing when no provider matches', () => {
            const p = makeProvider({ findTarget: () => null });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });
    });

    describe('revalidation at trigger time', () => {
        it('cancels when the target changed before the delay elapsed', () => {
            let call = 0;
            const p = makeProvider({ findTarget: () => (++call === 1 ? makeTarget('one') : makeTarget('two')) });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels when the view no longer yields a target', () => {
            let call = 0;
            const p = makeProvider({ findTarget: () => (++call === 1 ? makeTarget('one') : null) });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('cancels when arbitration at trigger time selects a different provider', () => {
            const first = makeProvider({ findTarget: () => makeTarget('first') });
            const second = makeProvider({ findTarget: () => makeTarget('second') });
            track(registerKeyboardPeekProvider(app, first.provider));
            track(registerKeyboardPeekProvider(app, second.provider));
            keydown(document, 'Control');
            first.findTarget.mockReturnValue(null);
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(first.open).not.toHaveBeenCalled();
            expect(second.open).not.toHaveBeenCalled();
        });

        it('honours a provider revalidate() hook', () => {
            const revalidate = vi.fn().mockReturnValue(false);
            const p = makeProvider({ revalidate });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(revalidate).toHaveBeenCalledTimes(1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('opens when revalidate() approves', () => {
            const revalidate = vi.fn().mockReturnValue(true);
            const p = makeProvider({ revalidate });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(revalidate).toHaveBeenCalledTimes(1);
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('cancels when the provider vanishes during the hold', () => {
            const a = makeProvider();
            const registration = registerKeyboardPeekProvider(app, a.provider);
            keydown(document, 'Control');
            registration.unregister();
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(a.open).not.toHaveBeenCalled();
        });
    });

    describe('arbitration', () => {
        it('prefers the lower priority number', () => {
            const high = makeProvider({ priority: 10 });
            const low = makeProvider({ priority: -1 });
            track(registerKeyboardPeekProvider(app, high.provider));
            track(registerKeyboardPeekProvider(app, low.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(low.open).toHaveBeenCalledTimes(1);
            expect(high.open).not.toHaveBeenCalled();
        });

        it('breaks priority ties by registration order', () => {
            const first = makeProvider();
            const second = makeProvider();
            track(registerKeyboardPeekProvider(app, first.provider));
            track(registerKeyboardPeekProvider(app, second.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(first.open).toHaveBeenCalledTimes(1);
            expect(second.open).not.toHaveBeenCalled();
        });

        it('does not fall through to a lower-priority provider when the winner declines', () => {
            const declining = makeProvider({ open: () => null });
            const backup = makeProvider({ priority: 1 });
            track(registerKeyboardPeekProvider(app, declining.provider));
            track(registerKeyboardPeekProvider(app, backup.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(declining.open).toHaveBeenCalledTimes(1);
            expect(backup.open).not.toHaveBeenCalled();
        });

        it('skips providers whose findTarget throws', () => {
            const broken = makeProvider({
                findTarget: () => {
                    throw new Error('boom');
                },
            });
            const healthy = makeProvider({ priority: 1 });
            track(registerKeyboardPeekProvider(app, broken.provider));
            track(registerKeyboardPeekProvider(app, healthy.provider));
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(healthy.open).toHaveBeenCalledTimes(1);
            expect(error).toHaveBeenCalled();
        });

        it('does not open a second session while one is open', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keyup(document, 'Control');
            expect(p.open).toHaveBeenCalledTimes(1);
        });
    });

    describe('open session lifecycle', () => {
        it('closes the unpinned session when Mod is released', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keyup(document, 'Control');
            expect(p.sessions[0].close).toHaveBeenCalledTimes(1);
        });

        it('swallows Mod+Enter while a session is open so the editor never sees it', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            const event = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
            document.dispatchEvent(event);
            expect(p.sessions[0].pin).toHaveBeenCalledTimes(1);
            expect(event.defaultPrevented).toBe(true);
        });

        it('leaves Mod+Enter untouched when no session is active', () => {
            const event = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
            document.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        });

        it('pins the session on Mod+Enter and survives Mod release', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keydown(document, 'Enter', { ctrlKey: true });
            expect(p.sessions[0].pin).toHaveBeenCalledTimes(1);
            keyup(document, 'Control');
            expect(p.sessions[0].close).not.toHaveBeenCalled();
        });

        it('leaves Mod+Enter to a pinned session that can open its target', () => {
            const p = makeProvider({ open: () => makeSession({ canOpen: true }) });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keydown(document, 'Enter', { ctrlKey: true });
            const event = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
            document.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        });

        it('swallows Mod+Enter for a pinned session that cannot open a target', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keydown(document, 'Enter', { ctrlKey: true });
            const event = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
            document.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('dismisses a pinned session on bare Escape outside the surface', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keydown(document, 'Enter', { ctrlKey: true });
            const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
            document.dispatchEvent(event);
            expect(p.sessions[0].close).toHaveBeenCalledTimes(1);
            expect(event.defaultPrevented).toBe(true);
        });

        it('does not pin twice', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keydown(document, 'Enter', { ctrlKey: true });
            keydown(document, 'Enter', { ctrlKey: true });
            expect(p.sessions[0].pin).toHaveBeenCalledTimes(1);
        });

        it('stays unpinned (and closes on release) when the session cannot pin', () => {
            let session: ReturnType<typeof makeSession> | undefined;
            const p = makeProvider({
                open: () => {
                    session = makeSession({ pinnable: false });
                    return session;
                },
            });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            keydown(document, 'Enter', { ctrlKey: true });
            keyup(document, 'Control');
            expect(session?.close).toHaveBeenCalledTimes(1);
        });

        it('opens the peek immediately and swallows Mod+Enter during the pending hold', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            const event = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true });
            document.dispatchEvent(event);
            expect(p.open).toHaveBeenCalledTimes(1);
            expect(event.defaultPrevented).toBe(true);
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('hides the open-in-new-tab Mod+Enter binding only while the hold is pending', () => {
            const bound = { id: 'editor:open-link-in-new-leaf', hotkey: { modifiers: ['Mod'], key: 'Enter' } };
            const manager = {
                baked: false,
                bakedIds: [] as string[],
                bakedHotkeys: [] as unknown[],
                bake() {
                    if (this.baked) return;
                    this.bakedIds = [bound.id];
                    this.bakedHotkeys = [bound.hotkey];
                    this.baked = true;
                },
            };
            (app as unknown as { hotkeyManager: unknown }).hotkeyManager = manager;
            track(registerKeyboardPeekProvider(app, makeProvider({ open: () => null }).provider));
            keydown(document, 'Control');
            // Obsidian dispatches hotkeys before the document listener sees the chord.
            manager.bake();
            expect(manager.bakedIds).toEqual([]);
            keyup(document, 'Control');
            manager.bake();
            expect(manager.bakedIds).toEqual([bound.id]);
        });

        it('cancels a pending hold when the workspace layout changes', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            (app.workspace as unknown as { trigger(name: string): void }).trigger('layout-change');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('does not call close again when the provider already closed its session', () => {
            const session = makeSession();
            const p = makeProvider({ open: () => session });
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            session.closed = true; // provider closed it itself
            keyup(document, 'Control');
            expect(session.close).not.toHaveBeenCalled();
        });
    });

    describe('provider removal', () => {
        it('cancels a pending peek owned by the removed provider', () => {
            const a = makeProvider();
            const registration = registerKeyboardPeekProvider(app, a.provider);
            keydown(document, 'Control');
            registration.unregister();
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(a.open).not.toHaveBeenCalled();
        });

        it('closes the active session owned by the removed provider', () => {
            const p = makeProvider();
            const registration = registerKeyboardPeekProvider(app, p.provider);
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            registration.unregister();
            expect(p.sessions[0].close).toHaveBeenCalledTimes(1);
        });

        it('does not disturb a different provider when one is removed', () => {
            const a = makeProvider();
            const b = makeProvider({ priority: 1 });
            track(registerKeyboardPeekProvider(app, a.provider));
            const bRegistration = registerKeyboardPeekProvider(app, b.provider);
            keydown(document, 'Control');
            bRegistration.unregister();
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(a.open).toHaveBeenCalledTimes(1);
        });

        it('unregister is idempotent', () => {
            const p = makeProvider();
            const registration = registerKeyboardPeekProvider(app, p.provider);
            registration.unregister();
            expect(() => registration.unregister()).not.toThrow();
        });
    });

    describe('window lifecycle', () => {
        it('opens the peek in the window the Mod press happened in', () => {
            const { doc, win } = addPopout();
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
            expect(p.open.mock.calls[0][1].window).toBe(win);
            expect(p.open.mock.calls[0][1].app).toBe(app);
        });

        it('cancels the pending peek on mousedown in a pop-out', () => {
            const { doc } = addPopout();
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(doc, 'Control');
            mousedown(doc);
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });


        it('attaches listeners to pop-outs that already exist at registration time', () => {
            const { doc } = addPopout();
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('attaches listeners to pop-outs opened later, and ignores them after close', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            const doc = document.implementation.createHTMLDocument('late');
            const win = makeEventWindow(doc);
            fw.workspace.emit('window-open', {}, win);
            keydown(doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);

            fw.workspace.emit('window-close', {}, win);
            keydown(doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('cancels a pending peek when its window closes', () => {
            const { win, doc } = addPopout();
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(doc, 'Control');
            fw.workspace.emit('window-close', {}, win);
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).not.toHaveBeenCalled();
        });

        it('delivers one listener set per window (no double fire across windows)', () => {
            const first = addPopout();
            const second = addPopout();
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(first.doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
            keyup(first.doc, 'Control');
            keydown(second.doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(2);
        });

        it('attaches extra windows such as snapshot iframes and detaches them on unregister', () => {
            const doc = document.implementation.createHTMLDocument('snapshot frame');
            const win = makeEventWindow(doc);
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            const extra = registerKeyboardPeekWindow(app, win);
            keydown(doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
            keyup(doc, 'Control');
            extra.unregister();
            keydown(doc, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.open).toHaveBeenCalledTimes(1);
        });
    });

    describe('registry sharing across bundled copies', () => {
        it('shares one registry between independent module copies', async () => {
            vi.resetModules();
            const copyA = await import('../src/keyboard-peek');
            vi.resetModules();
            const copyB = await import('../src/keyboard-peek');
            const p1 = makeProvider();
            const p2 = makeProvider({ priority: 1 });
            const d1 = copyA.registerKeyboardPeekProvider(app, p1.provider);
            disposers.push(d1);
            const d2 = copyB.registerKeyboardPeekProvider(app, p2.provider);
            disposers.push(d2);
            expect((app as unknown as Record<symbol, unknown>)[REGISTRY_KEY]).toBeDefined();
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p1.open).toHaveBeenCalledTimes(1);
            expect(p2.open).not.toHaveBeenCalled();
            d1.unregister();
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p2.open).toHaveBeenCalledTimes(1);
        });

        it('tears down all listeners after the last provider unregisters and re-arms on re-register', () => {
            const p = makeProvider();
            const reg = registerKeyboardPeekProvider(app, p.provider);
            reg.unregister();
            expect((app as unknown as Record<symbol, unknown>)[REGISTRY_KEY]).toBeUndefined();
            // Listeners are gone: dispatching keys does nothing.
            const before = p.findTarget.mock.calls.length;
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(p.findTarget.mock.calls.length).toBe(before);
            // Re-registering re-arms cleanly.
            const again = makeProvider();
            track(registerKeyboardPeekProvider(app, again.provider));
            keydown(document, 'Control');
            vi.advanceTimersByTime(DEFAULT_KEYBOARD_PEEK_DELAY_MS + 1);
            expect(again.open).toHaveBeenCalledTimes(1);
        });
    });

    describe('pointer hover owns Ctrl previews over the caret link', () => {
        const hoverLink = (targetEl: HTMLElement, event: unknown, source = 'editor') =>
            fw.app.workspace.trigger('hover-link', { event, source, targetEl, linktext: 'other.pdf', hoverParent: {} });
        const trustedHover = { isTrusted: true, ctrlKey: true, metaKey: false };

        function linkEl(): HTMLElement {
            const el = document.createElement('span');
            document.body.appendChild(el);
            return el;
        }

        it('cancels a pending caret peek when the pointer hovers a different link', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            hoverLink(linkEl(), trustedHover);
            holdPastDelay();
            expect(p.open).not.toHaveBeenCalled();
        });

        it('closes an open unpinned caret peek when the pointer hovers a link, but keeps a pinned one', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            holdPastDelay();
            expect(p.sessions).toHaveLength(1);
            hoverLink(linkEl(), trustedHover);
            expect(p.sessions[0].close).toHaveBeenCalledTimes(1);

            keyup(document, 'Control');
            keydown(document, 'Control');
            holdPastDelay();
            keydown(document, 'Enter', { ctrlKey: true });
            expect(p.sessions[1].pin).toHaveBeenCalled();
            hoverLink(linkEl(), trustedHover);
            expect(p.sessions[1].close).not.toHaveBeenCalled();
        });

        it('does not start a caret peek when Ctrl is pressed while the pointer rests on a hovered link', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            const el = linkEl();
            let hovered = true;
            vi.spyOn(el, 'matches').mockImplementation((selector: string) => selector === ':hover' && hovered);
            hoverLink(el, { isTrusted: true, ctrlKey: false, metaKey: false });
            keydown(document, 'Control');
            holdPastDelay();
            expect(p.open).not.toHaveBeenCalled();

            keyup(document, 'Control');
            hovered = false;
            keydown(document, 'Control');
            holdPastDelay();
            expect(p.open).toHaveBeenCalledTimes(1);
        });

        it('keeps the open caret peek when the pointer hovers the caret link itself', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            const el = linkEl();
            el.textContent = 'sample.pdf';
            const selection = document.getSelection();
            selection?.collapse(el.firstChild, 3);
            try {
                keydown(document, 'Control');
                holdPastDelay();
                expect(p.sessions).toHaveLength(1);
                hoverLink(el, trustedHover);
                expect(p.sessions[0].close).not.toHaveBeenCalled();
            } finally {
                selection?.removeAllRanges();
            }
        });

        it('ignores its own synthetic keyboard-peek hovers', () => {
            const p = makeProvider();
            track(registerKeyboardPeekProvider(app, p.provider));
            keydown(document, 'Control');
            hoverLink(linkEl(), { isTrusted: false, ctrlKey: true }, 'keyboard-peek');
            holdPastDelay();
            expect(p.sessions).toHaveLength(1);
            hoverLink(linkEl(), { isTrusted: false, ctrlKey: true }, 'keyboard-peek');
            expect(p.sessions[0].close).not.toHaveBeenCalled();
        });
    });

    describe('registration validation', () => {
        it('rejects providers without findTarget', () => {
            expect(() =>
                registerKeyboardPeekProvider(app, {} as KeyboardPeekProvider<TargetData>),
            ).toThrow(TypeError);
        });
    });
});
