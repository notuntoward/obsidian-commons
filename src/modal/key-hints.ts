/** One shortcut: a bold key and the action it performs, e.g. `{ key: 'Esc', action: 'cancel' }`. */
export interface KeyHint {
    key: string;
    action: string;
    /** Dimmed, for a shortcut that does nothing in the current state. */
    disabled?: boolean;
}

/**
 * Renders shortcut hints as bold-key / action pairs. `groups` is an array of
 * lines: keep related shortcuts together (say, navigation on one line and
 * open/create on another) and each group stays on its own line. Within a
 * line, pairs wrap whole, never between a key and its action.
 *
 * Classes (prefix = the host plugin's CSS prefix): `<prefix>-hint-line`,
 * `<prefix>-hint`, `<prefix>-hint-key`, `<prefix>-hint-action`, and
 * `is-disabled` on a disabled pair. Commons ships no CSS; see
 * docs/key-hints.css for a starting point.
 *
 * The container's text reads naturally ("Enter edit Tab next") for screen readers.
 */
export function renderKeyHints(
    container: HTMLElement,
    groups: readonly (readonly KeyHint[])[],
    prefix = 'commons',
): void {
    const doc = container.ownerDocument;
    container.replaceChildren();
    for (const group of groups) {
        if (group.length === 0) continue;
        const line = doc.createElement('div');
        line.className = `${prefix}-hint-line`;
        group.forEach((hint, index) => {
            if (index > 0) line.append(doc.createTextNode(' '));
            const pair = doc.createElement('span');
            pair.className = hint.disabled ? `${prefix}-hint is-disabled` : `${prefix}-hint`;
            const key = doc.createElement('span');
            key.className = `${prefix}-hint-key`;
            key.textContent = hint.key;
            const action = doc.createElement('span');
            action.className = `${prefix}-hint-action`;
            action.textContent = hint.action;
            pair.append(key, doc.createTextNode(' '), action);
            line.append(pair);
        });
        container.append(line);
    }
}
export { getCommandHotkeyLabel } from '../internals';
