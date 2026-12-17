import { afterEach, describe, expect, it } from "vitest";
import { buildPdfSelectionSubpath, capturePdfTextSelection } from "../src/pdf";

afterEach(() => {
	document.getSelection()?.removeAllRanges();
	document.body.replaceChildren();
});

describe("PDF text selection copy", () => {
	it("captures a sparse text-item range and character offsets", () => {
		document.body.innerHTML = `
			<div class="page" data-page-number="2">
				<div class="textLayer">
					<span class="textLayerNode" data-idx="2">Page 2 of the fixture</span>
					<span class="textLayerNode" data-idx="8">REPEATED PHRASE</span>
				</div>
			</div>
		`;
		const item = document.querySelector<HTMLElement>('.textLayerNode[data-idx="2"]')!;
		const text = item.firstChild as Text;
		const range = document.createRange();
		range.setStart(text, 7);
		range.setEnd(text, 21);
		document.getSelection()?.addRange(range);

		expect(capturePdfTextSelection(document.getSelection())).toEqual({
			page: 2,
			range: [2, 7, 2, 21],
			text: "of the fixture",
		});
		expect(buildPdfSelectionSubpath({ page: 2, range: [2, 7, 2, 21], text: "of the fixture" }, "yellow"))
			.toBe("#page=2&selection=2,7,2,21&color=yellow");
	});

	it("rejects selections that cross PDF pages", () => {
		document.body.innerHTML = `
			<div class="page" data-page-number="1"><span class="textLayerNode" data-idx="1">FIRST</span></div>
			<div class="page" data-page-number="2"><span class="textLayerNode" data-idx="2">LAST</span></div>
		`;
		const first = document.querySelector<HTMLElement>('.textLayerNode[data-idx="1"]')!;
		const last = document.querySelector<HTMLElement>('.textLayerNode[data-idx="2"]')!;
		const range = document.createRange();
		range.setStart(first.firstChild!, 0);
		range.setEnd(last.firstChild!, 4);
		document.getSelection()?.addRange(range);

		expect(capturePdfTextSelection(document.getSelection())).toBeNull();
	});

	it("rejects stale selections outside the text layer", () => {
		document.body.innerHTML = `<div class="page" data-page-number="1"><span>Toolbar text</span></div>`;
		const span = document.querySelector("span")!;
		const range = document.createRange();
		range.selectNodeContents(span);
		document.getSelection()?.addRange(range);

		expect(capturePdfTextSelection(document.getSelection())).toBeNull();
	});
});
