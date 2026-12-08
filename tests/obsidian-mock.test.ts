import { describe, expect, it } from 'vitest';
import { MockMenu } from '../src/testing/obsidian-mock';

describe('Obsidian menu item mock', () => {
    it('records disabled and warning state', () => {
        const menu = new MockMenu();
        menu.addItem((item) => item
            .setTitle('Delete')
            .setDisabled(true)
            .setWarning(true));

        expect(menu.items[0]?.disabled).toBe(true);
        expect(menu.items[0]?.warning).toBe(true);
    });
});
