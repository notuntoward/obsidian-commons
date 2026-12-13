import { describe, expect, it } from 'vitest';
import { createPeekHeader } from '../src/keyboard-peek/header';
import { installPeekPinStyles } from '../src/keyboard-peek/pin-styles';

describe('createPeekHeader', () => {
	it('builds a titled header row with a hint host pinned to its end', () => {
		const doc = document.implementation.createHTMLDocument('peek');
		const { header, title, hintHost } = createPeekHeader(doc, { title: '12:34' });
		expect(header.classList.contains('commons-peek-header')).toBe(true);
		expect(title.textContent).toBe('12:34');
		expect(title.parentElement).toBe(header);
		expect(hintHost(header)).toEqual({ parent: header, before: null });
	});

	it('keeps a custom class alongside the base class', () => {
		const doc = document.implementation.createHTMLDocument('peek');
		expect(createPeekHeader(doc, { className: 'my-peek-header' }).header.className).toBe('commons-peek-header my-peek-header');
	});

	it('installs the pin styles once per document and scopes the pinned rules to any popover root', () => {
		const doc = document.implementation.createHTMLDocument('peek');
		installPeekPinStyles(doc);
		installPeekPinStyles(doc);
		const sheets = [...doc.querySelectorAll('style[data-commons-peek-pin]')];
		expect(sheets).toHaveLength(1);
		const css = sheets[0].textContent ?? '';
		expect(css).toContain('.commons-peek-pinned > .commons-peek-hint');
		expect(css).not.toContain('.hover-popover.commons-peek-pinned');
		expect(css).toContain('.commons-peek-header');
	});
});
