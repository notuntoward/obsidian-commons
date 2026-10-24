import { describe, expect, it } from 'vitest';
import {
    datetimePickerOptions,
    formatDateTimeInput,
    getDateTimeOffset,
    preserveDateTimeOffset,
} from '../src/properties/datetime';

describe('property datetime helpers', () => {
    it('extracts and preserves timezone offsets', () => {
        expect(getDateTimeOffset('2026-10-24T10:00:00Z')).toBe('Z');
        expect(getDateTimeOffset('2026-10-24T10:00:00+02:00')).toBe('+02:00');
        expect(getDateTimeOffset('2026-10-24T10:00')).toBe('');
        expect(preserveDateTimeOffset('2026-10-24T11:30', '-07:00')).toBe(
            '2026-10-24T11:30-07:00',
        );
        expect(preserveDateTimeOffset('2026-10-24T11:30Z', '-07:00')).toBe('2026-10-24T11:30Z');
        expect(formatDateTimeInput('2026-10-24T11:30+02:00')).toBe('2026-10-24T11:30');
    });

    it('returns native datetime picker callbacks that retain the selected offset', () => {
        const options = datetimePickerOptions('2026-10-24T10:00:00-07:00');

        expect(options.inputType).toBe('datetime-local');
        expect(options.formatInputValue('2026-10-24T10:00:00-07:00')).toBe('2026-10-24T10:00:00');
        expect(options.parseInputValue('2026-10-24T11:30')).toBe('2026-10-24T11:30-07:00');

        options.formatInputValue('2026-10-25T10:00:00+02:00');
        expect(options.parseInputValue('2026-10-25T11:30')).toBe('2026-10-25T11:30+02:00');

        options.formatInputValue('2026-10-26T10:00');
        expect(options.parseInputValue('2026-10-26T11:30')).toBe('2026-10-26T11:30');
    });
});
