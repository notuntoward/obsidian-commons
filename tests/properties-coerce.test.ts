import { describe, expect, it } from 'vitest';
import {
    candidateKey,
    coerceToType,
    jsTypeOf,
    type ValueType,
} from '../src/properties/coerce';

describe('jsTypeOf', () => {
    it('identifies primitive types correctly', () => {
        expect(jsTypeOf(2)).toBe('number');
        expect(jsTypeOf('2')).toBe('string');
        expect(jsTypeOf(true)).toBe('boolean');
        expect(jsTypeOf(false)).toBe('boolean');
        expect(jsTypeOf(null)).toBe('null');
        expect(jsTypeOf(undefined)).toBe('null');
    });
});

describe('candidateKey', () => {
    it('distinguishes different types with identical string representations', () => {
        expect(candidateKey(2)).toBe('number:2');
        expect(candidateKey('2')).toBe('string:2');
        expect(candidateKey(2)).not.toBe(candidateKey('2'));
        expect(candidateKey(true)).toBe('boolean:true');
        expect(candidateKey('true')).toBe('string:true');
        expect(candidateKey(true)).not.toBe(candidateKey('true'));
        expect(candidateKey(null)).toBe('null:null');
    });
});

describe('coerceToType', () => {
    describe('number', () => {
        it('accepts numbers and numeric strings giving the same value', () => {
            const numResult = coerceToType(2, 'number');
            const strResult = coerceToType('2', 'number');
            expect(numResult).toEqual({ ok: true, value: 2 });
            expect(strResult).toEqual({ ok: true, value: 2 });
            expect(numResult.value).toBe(strResult.value);
        });

        it('accepts floating point numbers and numeric strings', () => {
            expect(coerceToType(3.14, 'number')).toEqual({ ok: true, value: 3.14 });
            expect(coerceToType('3.14', 'number')).toEqual({ ok: true, value: 3.14 });
            expect(coerceToType('-42', 'number')).toEqual({ ok: true, value: -42 });
        });

        it('fails for non-numeric strings with a reason', () => {
            const result = coerceToType('abc', 'number');
            expect(result.ok).toBe(false);
            expect(result.reason).toBeDefined();
            expect(typeof result.reason).toBe('string');
            expect(result.value).toBeUndefined();
        });

        it('fails for empty strings, booleans, and null', () => {
            expect(coerceToType('', 'number').ok).toBe(false);
            expect(coerceToType('   ', 'number').ok).toBe(false);
            expect(coerceToType(true, 'number').ok).toBe(false);
            expect(coerceToType(null, 'number').ok).toBe(false);
            expect(coerceToType(undefined, 'number').ok).toBe(false);
        });
    });

    describe('checkbox', () => {
        it('accepts booleans', () => {
            expect(coerceToType(true, 'checkbox')).toEqual({ ok: true, value: true });
            expect(coerceToType(false, 'checkbox')).toEqual({ ok: true, value: false });
        });

        it('accepts boolean strings "true" and "false"', () => {
            expect(coerceToType('true', 'checkbox')).toEqual({ ok: true, value: true });
            expect(coerceToType('True', 'checkbox')).toEqual({ ok: true, value: true });
            expect(coerceToType('false', 'checkbox')).toEqual({ ok: true, value: false });
            expect(coerceToType('FALSE', 'checkbox')).toEqual({ ok: true, value: false });
        });

        it('fails for other strings or numbers', () => {
            expect(coerceToType('yes', 'checkbox').ok).toBe(false);
            expect(coerceToType('1', 'checkbox').ok).toBe(false);
            expect(coerceToType(1, 'checkbox').ok).toBe(false);
            expect(coerceToType(0, 'checkbox').ok).toBe(false);
            expect(coerceToType(null, 'checkbox').ok).toBe(false);
        });
    });

    describe('date', () => {
        it('accepts valid YYYY-MM-DD dates', () => {
            expect(coerceToType('2026-10-26', 'date')).toEqual({ ok: true, value: '2026-10-26' });
            expect(coerceToType('2024-02-29', 'date')).toEqual({ ok: true, value: '2024-02-29' });
        });

        it('fails for invalid date strings', () => {
            expect(coerceToType('2026-02-31', 'date').ok).toBe(false);
            expect(coerceToType('2026-13-01', 'date').ok).toBe(false);
            expect(coerceToType('invalid-date', 'date').ok).toBe(false);
            expect(coerceToType('26-10-2026', 'date').ok).toBe(false);
            expect(coerceToType(12345, 'date').ok).toBe(false);
            expect(coerceToType(null, 'date').ok).toBe(false);
        });
    });

    describe('datetime', () => {
        it('accepts valid YYYY-MM-DDTHH:mm dates with optional seconds and offsets', () => {
            expect(coerceToType('2026-10-26T14:30', 'datetime')).toEqual({
                ok: true,
                value: '2026-10-26T14:30',
            });
            expect(coerceToType('2026-10-26T14:30:45', 'datetime')).toEqual({
                ok: true,
                value: '2026-10-26T14:30:45',
            });
            expect(coerceToType('2026-10-26T14:30:45Z', 'datetime')).toEqual({
                ok: true,
                value: '2026-10-26T14:30:45Z',
            });
            expect(coerceToType('2026-10-26T14:30:45-07:00', 'datetime')).toEqual({
                ok: true,
                value: '2026-10-26T14:30:45-07:00',
            });
        });

        it('fails for invalid datetime strings', () => {
            expect(coerceToType('2026-10-26 14:30', 'datetime').ok).toBe(false);
            expect(coerceToType('2026-10-26', 'datetime').ok).toBe(false);
            expect(coerceToType('not-a-datetime', 'datetime').ok).toBe(false);
            expect(coerceToType(null, 'datetime').ok).toBe(false);
        });
    });

    describe('text', () => {
        it('accepts any scalar converting numbers and booleans to strings', () => {
            expect(coerceToType('hello', 'text')).toEqual({ ok: true, value: 'hello' });
            expect(coerceToType(2, 'text')).toEqual({ ok: true, value: '2' });
            expect(coerceToType(3.14, 'text')).toEqual({ ok: true, value: '3.14' });
            expect(coerceToType(true, 'text')).toEqual({ ok: true, value: 'true' });
            expect(coerceToType(false, 'text')).toEqual({ ok: true, value: 'false' });
        });

        it('fails for null, undefined, or non-scalars', () => {
            expect(coerceToType(null, 'text').ok).toBe(false);
            expect(coerceToType(undefined, 'text').ok).toBe(false);
            expect(coerceToType({ a: 1 }, 'text').ok).toBe(false);
        });
    });

    describe('list', () => {
        it('accepts arrays and scalars converted to array of strings', () => {
            expect(coerceToType(['a', 'b'], 'list')).toEqual({ ok: true, value: ['a', 'b'] });
            expect(coerceToType('single', 'list')).toEqual({ ok: true, value: ['single'] });
            expect(coerceToType(42, 'list')).toEqual({ ok: true, value: ['42'] });
            expect(coerceToType(true, 'list')).toEqual({ ok: true, value: ['true'] });
            expect(coerceToType(null, 'list')).toEqual({ ok: true, value: [] });
            expect(coerceToType(undefined, 'list')).toEqual({ ok: true, value: [] });
        });
    });
});
