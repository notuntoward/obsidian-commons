import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { RowNavigator, isSuggestionListOpen } from '../src/modal/row-navigator';

function key(target: HTMLElement, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    return event;
}

describe('RowNavigator', () => {
    let root: HTMLElement;
    let rowA: HTMLElement;
    let rowB: HTMLElement;
    let inputA: HTMLInputElement;
    let save: HTMLButtonElement;
    let clear: HTMLButtonElement;
    let navigator: RowNavigator;
    let openRow: Mock<(row: HTMLElement) => void>;
    let onAccept: Mock<() => void>;

    beforeEach(() => {
        document.body.innerHTML = `
            <div id="root">
                <div class="row" id="a" tabindex="0"><input id="ia" /><button class="chip">x</button></div>
                <div class="row" id="b" tabindex="0"></div>
                <div class="buttons"><button id="clear">Clear</button><button id="save">Save</button></div>
            </div>`;
        root = document.getElementById('root')!;
        rowA = document.getElementById('a')!;
        rowB = document.getElementById('b')!;
        inputA = document.getElementById('ia') as HTMLInputElement;
        save = document.getElementById('save') as HTMLButtonElement;
        clear = document.getElementById('clear') as HTMLButtonElement;
        openRow = vi.fn((row: HTMLElement) => row.querySelector<HTMLElement>('input')?.focus());
        onAccept = vi.fn();
        navigator = new RowNavigator({
            root,
            rowSelector: '.row',
            stopSelector: '.row, .buttons button',
            openClass: 'is-open',
            openRow,
            onAccept,
        });
        navigator.attach();
    });

    afterEach(() => {
        navigator.detach();
        document.body.innerHTML = '';
    });

    it('Tab cycles rows then buttons and loops back to the first row', () => {
        rowA.focus();
        key(rowA, 'Tab');
        expect(document.activeElement).toBe(rowB);
        key(rowB, 'Tab');
        expect(document.activeElement).toBe(clear);
        key(clear, 'Tab');
        expect(document.activeElement).toBe(save);
        key(save, 'Tab');
        expect(document.activeElement).toBe(rowA);
    });

    it('stepFrom moves like ArrowDown/ArrowUp from a row and ignores other controls', () => {
        rowA.focus();
        expect(navigator.stepFrom(rowA, 1)).toBe(true);
        expect(document.activeElement).toBe(rowB);
        expect(navigator.stepFrom(rowB, -1)).toBe(true);
        expect(document.activeElement).toBe(rowA);
        inputA.focus();
        expect(navigator.stepFrom(inputA, 1)).toBe(false);
        expect(document.activeElement).toBe(inputA);
    });

    it('Shift+Tab cycles backwards and wraps', () => {
        rowA.focus();
        key(rowA, 'Tab', { shiftKey: true });
        expect(document.activeElement).toBe(save);
    });

    it('skips disabled buttons', () => {
        clear.disabled = true;
        rowB.focus();
        key(rowB, 'Tab');
        expect(document.activeElement).toBe(save);
    });

    it('Tab from inside an open row closes it and moves to the next stop', () => {
        rowA.focus();
        key(rowA, 'Enter');
        expect(document.activeElement).toBe(inputA);
        expect(rowA.classList.contains('is-open')).toBe(true);
        key(inputA, 'Tab');
        expect(document.activeElement).toBe(rowB);
        expect(rowA.classList.contains('is-open')).toBe(false);
    });

    it('Enter on a highlighted row opens it without accepting', () => {
        rowA.focus();
        const event = key(rowA, 'Enter');
        expect(event.defaultPrevented).toBe(true);
        expect(openRow).toHaveBeenCalledWith(rowA);
        expect(onAccept).not.toHaveBeenCalled();
    });

    it('leaveOpenRow returns to the row when focus is inside an open row', () => {
        rowA.focus();
        key(rowA, 'Enter');
        expect(navigator.leaveOpenRow(inputA)).toBe(true);
        expect(document.activeElement).toBe(rowA);
        expect(rowA.classList.contains('is-open')).toBe(false);
    });

    it('by default only a suggestion list that has items counts as open', () => {
        const plain = new RowNavigator({
            root,
            rowSelector: '.row',
            stopSelector: '.row',
            openRow,
        });
        const stale = document.body.appendChild(document.createElement('div'));
        stale.className = 'suggestion-container';
        expect(isSuggestionListOpen(document)).toBe(false);
        expect(plain.leaveOpenRow(inputA)).toBe(true);

        const item = stale.appendChild(document.createElement('div'));
        item.className = 'suggestion-item';
        expect(isSuggestionListOpen(document)).toBe(true);
        expect(plain.leaveOpenRow(inputA)).toBe(false);
        stale.remove();
    });

    it('leaveOpenRow is false on a highlighted row or a button so the modal can cancel', () => {
        rowA.focus();
        expect(navigator.leaveOpenRow(rowA)).toBe(false);
        expect(navigator.leaveOpenRow(save)).toBe(false);
    });

    it('Enter in an empty open control confirms it and returns to the row', () => {
        rowA.focus();
        key(rowA, 'Enter');
        key(inputA, 'Enter');
        expect(document.activeElement).toBe(rowA);
        expect(onAccept).not.toHaveBeenCalled();
    });

    it('Enter in a control with text is left to the control', () => {
        rowA.focus();
        key(rowA, 'Enter');
        inputA.value = 'abc';
        const event = key(inputA, 'Enter');
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(inputA);
    });

    it('Enter on a button is left to the button', () => {
        const event = key(save, 'Enter');
        expect(event.defaultPrevented).toBe(false);
        expect(onAccept).not.toHaveBeenCalled();
    });

    it('Enter with no stop focused accepts', () => {
        (document.activeElement as HTMLElement | null)?.blur();
        key(root, 'Enter');
        expect(onAccept).toHaveBeenCalledTimes(1);
    });

    it('ArrowDown/ArrowUp move between highlighted rows but not inside an open one', () => {
        rowA.focus();
        key(rowA, 'ArrowDown');
        expect(document.activeElement).toBe(rowB);
        key(rowB, 'ArrowUp');
        expect(document.activeElement).toBe(rowA);
        key(rowA, 'Enter');
        key(inputA, 'ArrowDown');
        expect(document.activeElement).toBe(inputA);
    });

    it('clicking row body opens it, but clicking a nested button does not', () => {
        rowB.click();
        expect(openRow).toHaveBeenCalledWith(rowB);
        openRow.mockClear();
        rowA.querySelector<HTMLElement>('.chip')!.click();
        expect(openRow).not.toHaveBeenCalled();
    });

    it('lets Enter and Escape through while a suggestion list is open', () => {
        const suggesting = new RowNavigator({
            root,
            rowSelector: '.row',
            stopSelector: '.row',
            openRow,
            onAccept,
            isSuggestionOpen: () => true,
        });
        navigator.detach();
        suggesting.attach();
        rowA.focus();
        key(rowA, 'Enter');
        inputA.focus();
        expect(suggesting.leaveOpenRow(inputA)).toBe(false);
        expect(key(inputA, 'Enter').defaultPrevented).toBe(false);
        suggesting.detach();
    });

    it('open() focuses a row and close state follows focus moving elsewhere', () => {
        navigator.focusStop(rowA);
        navigator.openRowEl(rowA);
        expect(rowA.classList.contains('is-open')).toBe(true);
        rowB.focus();
        expect(rowA.classList.contains('is-open')).toBe(false);
    });

    it('Enter on a focused link inside an open row does not close the row', () => {
        const link = document.createElement('a');
        link.href = '#';
        rowA.appendChild(link);
        link.focus();
        const event = key(link, 'Enter');
        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(link);
    });
});
