export type ValueType = 'text' | 'number' | 'checkbox' | 'date' | 'datetime' | 'list';

export interface CoerceResult {
    ok: boolean;
    value?: unknown;
    reason?: string;
}

export function jsTypeOf(value: unknown): 'string' | 'number' | 'boolean' | 'null' {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    return 'string';
}

export function candidateKey(value: unknown): string {
    const jsType = jsTypeOf(value);
    return `${jsType}:${String(value)}`;
}

export function coerceToType(value: unknown, type: ValueType): CoerceResult {
    switch (type) {
        case 'number': {
            if (typeof value === 'number') {
                if (Number.isFinite(value)) return { ok: true, value };
                return { ok: false, reason: 'Not a finite number' };
            }
            if (typeof value === 'string') {
                const trimmed = value.trim();
                if (!trimmed) return { ok: false, reason: 'Empty string is not a number' };
                const num = Number(trimmed);
                if (Number.isFinite(num)) return { ok: true, value: num };
                return { ok: false, reason: `Cannot parse "${value}" as a number` };
            }
            return { ok: false, reason: `Cannot coerce ${jsTypeOf(value)} to number` };
        }

        case 'checkbox': {
            if (typeof value === 'boolean') {
                return { ok: true, value };
            }
            if (typeof value === 'string') {
                const lower = value.trim().toLowerCase();
                if (lower === 'true') return { ok: true, value: true };
                if (lower === 'false') return { ok: true, value: false };
                return { ok: false, reason: `Expected boolean ("true" or "false"), got "${value}"` };
            }
            return { ok: false, reason: `Cannot coerce ${jsTypeOf(value)} to boolean` };
        }

        case 'date': {
            if (value instanceof Date && !isNaN(value.getTime())) {
                return { ok: true, value: value.toISOString().slice(0, 10) };
            }
            if (typeof value !== 'string') {
                return { ok: false, reason: `Expected date string, got ${jsTypeOf(value)}` };
            }
            const trimmed = value.trim();
            const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
            if (!match) {
                return { ok: false, reason: `Invalid date format: "${value}" (expected YYYY-MM-DD)` };
            }
            const y = Number(match[1]);
            const m = Number(match[2]);
            const d = Number(match[3]);
            const date = new Date(Date.UTC(y, m - 1, d));
            if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
                return { ok: false, reason: `Invalid calendar date: "${value}"` };
            }
            return { ok: true, value: trimmed };
        }

        case 'datetime': {
            if (value instanceof Date && !isNaN(value.getTime())) {
                return { ok: true, value: value.toISOString().slice(0, 19) };
            }
            if (typeof value !== 'string') {
                return { ok: false, reason: `Expected datetime string, got ${jsTypeOf(value)}` };
            }
            const trimmed = value.trim();
            const match =
                /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:[+-]\d{2}:?\d{2}|Z)?$/.exec(trimmed);
            if (!match) {
                return {
                    ok: false,
                    reason: `Invalid datetime format: "${value}" (expected YYYY-MM-DDTHH:mm)`,
                };
            }
            const y = Number(match[1]);
            const m = Number(match[2]);
            const d = Number(match[3]);
            const hh = Number(match[4]);
            const mm = Number(match[5]);
            const ss = match[6] !== undefined ? Number(match[6]) : 0;
            if (hh > 23 || mm > 59 || ss > 59) {
                return { ok: false, reason: `Invalid time component in "${value}"` };
            }
            const date = new Date(Date.UTC(y, m - 1, d, hh, mm, ss));
            if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
                return { ok: false, reason: `Invalid calendar date in "${value}"` };
            }
            return { ok: true, value: trimmed };
        }

        case 'text': {
            if (value === null || value === undefined) {
                return { ok: false, reason: 'Value is null or undefined' };
            }
            if (typeof value === 'string') {
                return { ok: true, value };
            }
            if (typeof value === 'number' || typeof value === 'boolean') {
                return { ok: true, value: String(value) };
            }
            return { ok: false, reason: `Cannot coerce non-scalar ${typeof value} to text` };
        }

        case 'list': {
            if (value === null || value === undefined) {
                return { ok: true, value: [] };
            }
            if (Array.isArray(value)) {
                return {
                    ok: true,
                    value: value
                        .map((v) => (v === null || v === undefined ? '' : String(v).trim()))
                        .filter(Boolean),
                };
            }
            if (typeof value === 'string') {
                const trimmed = value.trim();
                return { ok: true, value: trimmed ? [trimmed] : [] };
            }
            if (typeof value === 'number' || typeof value === 'boolean') {
                return { ok: true, value: [String(value)] };
            }
            return { ok: false, reason: `Cannot coerce non-scalar ${typeof value} to list` };
        }
    }
}
