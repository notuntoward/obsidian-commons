export function getDateTimeOffset(value: string): string {
    return value.match(/(Z|[+-]\d{2}:\d{2})$/i)?.[1] ?? '';
}

export function preserveDateTimeOffset(value: string, offset: string): string {
    return getDateTimeOffset(value) ? value : `${value}${offset}`;
}

export function formatDateTimeInput(value: string): string {
    return value.replace(/(Z|[+-]\d{2}:\d{2})$/i, '');
}

export function datetimePickerOptions(initial: string): {
    inputType: 'datetime-local';
    parseInputValue: (value: string) => string;
    formatInputValue: (value: string) => string;
} {
    let offset = getDateTimeOffset(initial);
    return {
        inputType: 'datetime-local',
        parseInputValue: (value) => preserveDateTimeOffset(value, offset),
        formatInputValue: (value) => {
            // Keep subsequent edits aligned with the offset of the selected value.
            if (value) offset = getDateTimeOffset(value);
            return formatDateTimeInput(value);
        },
    };
}
