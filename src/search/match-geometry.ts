/** Client-space box used by search match painters. */
export interface MatchBox {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** One visual line of a matched range, measured in client coordinates. */
export interface MatchLineRect extends MatchBox {
	/** Line box (content area plus half-leading); markers must stay inside it. */
	lineTop: number;
	lineBottom: number;
	/** Painted glyph extents, which may exceed the content area for tall glyphs. */
	inkTop: number;
	inkBottom: number;
	/** Visible region after viewport and overflow-ancestor clipping. */
	clip: MatchBox;
}

/** Painted marker box that remembers its line box, so wrapped lines can join. */
export interface MarkerBox extends MatchBox {
	lineTop: number;
	lineBottom: number;
}

export interface MarkerBoxOptions {
	padX?: number;
	padY?: number;
	/** Distance the painted edge extends beyond the box, such as an outline stroke. */
	outset?: number;
	/** Grow vertically to the glyph extents instead of the content area. */
	ink?: boolean;
}

const OVERFLOW_CLIPS = /(auto|scroll|hidden|clip)/;
const contexts = new WeakMap<Document, CanvasRenderingContext2D | null>();

function sameLine(a: MatchBox, b: MatchBox): boolean {
	const height = Math.min(a.bottom - a.top, b.bottom - b.top);
	return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >= height / 2;
}

function sameClip(a: MatchLineRect, b: MatchLineRect): boolean {
	return a.clip.left === b.clip.left && a.clip.right === b.clip.right &&
		a.clip.top === b.clip.top && a.clip.bottom === b.clip.bottom;
}

/**
 * Merges boxes that touch on the same visual line, as split text nodes and
 * PDF.js text spans do, so one line paints as one marker.
 */
export function mergeLineBoxes<T extends MatchBox>(
	boxes: readonly T[],
	canMerge: (a: T, b: T) => boolean = () => true,
	maxGap = 3,
): T[] {
	const merged: T[] = [];
	for (const box of boxes) {
		const target = merged.find((other) => sameLine(other, box) &&
			box.left <= other.right + maxGap && box.right >= other.left - maxGap && canMerge(other, box));
		if (!target) {
			merged.push({ ...box });
			continue;
		}
		for (const key of Object.keys(box) as (keyof T)[]) {
			const a = target[key];
			const b = box[key];
			if (typeof a !== "number" || typeof b !== "number") continue;
			const smaller = /left|top/i.test(String(key));
			(target[key] as number) = smaller ? Math.min(a, b) : Math.max(a, b);
		}
	}
	return merged;
}

/**
 * Pads a line rect for painting while keeping the painted edge inside its line
 * box, so markers on adjacent lines never overlap, and inside its clip.
 */
export function markerBox(line: MatchLineRect, options: MarkerBoxOptions = {}): MarkerBox | null {
	const { padX = 0, padY = 0, outset = 0, ink = false } = options;
	const top = Math.max((ink ? line.inkTop : line.top) - padY, line.lineTop + outset);
	const bottom = Math.min((ink ? line.inkBottom : line.bottom) + padY, line.lineBottom - outset);
	const box = {
		left: Math.max(line.left - padX, line.clip.left),
		right: Math.min(line.right + padX, line.clip.right),
		top: Math.max(top, line.clip.top),
		bottom: Math.min(bottom, line.clip.bottom),
		lineTop: line.lineTop,
		lineBottom: line.lineBottom,
	};
	return box.right > box.left && box.bottom > box.top ? box : null;
}

/** Padded, line-clamped marker boxes for each visual line of a range. */
export function matchMarkerBoxes(range: Range, options: MarkerBoxOptions = {}): MarkerBox[] {
	return matchLineRects(range)
		.map((line) => markerBox(line, options))
		.filter((box): box is MarkerBox => box !== null);
}

function fontContext(doc: Document): CanvasRenderingContext2D | null {
	if (!contexts.has(doc)) {
		let context: CanvasRenderingContext2D | null = null;
		try {
			context = doc.createElement("canvas").getContext("2d");
		} catch {
			context = null;
		}
		contexts.set(doc, context);
	}
	return contexts.get(doc) ?? null;
}

function clipFor(node: Text, win: Window): MatchBox {
	const clip = { left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight };
	const body = node.ownerDocument.body;
	for (let parent = node.parentElement; parent && parent !== body; parent = parent.parentElement) {
		const style = win.getComputedStyle(parent);
		const clipsX = OVERFLOW_CLIPS.test(style.overflowX);
		const clipsY = OVERFLOW_CLIPS.test(style.overflowY);
		if (!clipsX && !clipsY) continue;
		const bounds = parent.getBoundingClientRect();
		const scaleX = parent.offsetWidth ? bounds.width / parent.offsetWidth : 1;
		const scaleY = parent.offsetHeight ? bounds.height / parent.offsetHeight : 1;
		if (clipsX) {
			clip.left = Math.max(clip.left, bounds.left + parent.clientLeft * scaleX);
			clip.right = Math.min(clip.right, bounds.left + (parent.clientLeft + parent.clientWidth) * scaleX);
		}
		if (clipsY) {
			clip.top = Math.max(clip.top, bounds.top + parent.clientTop * scaleY);
			clip.bottom = Math.min(clip.bottom, bounds.top + (parent.clientTop + parent.clientHeight) * scaleY);
		}
	}
	return clip;
}

/**
 * Measures each visual line of a range from its text nodes only, avoiding the
 * full-width element rects a multi-node range reports. Each line carries its
 * line box (from the computed line-height), glyph extents and visible clip.
 */
export interface MatchLineOptions {
	/** When false, keep line boxes that are outside the viewport (preview targets). */
	clipToViewport?: boolean;
}

export function matchLineRects(range: Range, options: MatchLineOptions = {}): MatchLineRect[] {
	const root = range.commonAncestorContainer;
	const doc = root.ownerDocument;
	const win = doc?.defaultView;
	if (!doc || !win) return [];
	const nodes: Text[] = [];
	if (root.nodeType === 3) nodes.push(root as Text);
	else {
		const walker = doc.createTreeWalker(root, win.NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			if (range.intersectsNode(walker.currentNode)) nodes.push(walker.currentNode as Text);
		}
	}
	const context = fontContext(doc);
	const lines: MatchLineRect[] = [];
	for (const node of nodes) {
		const start = node === range.startContainer ? range.startOffset : 0;
		const end = node === range.endContainer ? range.endOffset : node.length;
		if (start >= end || !node.parentElement) continue;
		const part = doc.createRange();
		part.setStart(node, start);
		part.setEnd(node, end);
		const style = win.getComputedStyle(node.parentElement);
		let metrics: TextMetrics | null = null;
		if (context) {
			context.font = style.font;
			metrics = context.measureText(node.data.slice(start, end));
		}
		const fontHeight = metrics ? metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent : 0;
		const lineHeight = style.lineHeight.endsWith("px") ? Number.parseFloat(style.lineHeight) : NaN;
		const clip = options.clipToViewport === false
			? { left: Number.NEGATIVE_INFINITY, top: Number.NEGATIVE_INFINITY, right: Number.POSITIVE_INFINITY, bottom: Number.POSITIVE_INFINITY }
			: clipFor(node, win);
		for (const rect of Array.from(part.getClientRects())) {
			if (!rect.width || !rect.height) continue;
			if (rect.right <= clip.left || rect.left >= clip.right ||
				rect.bottom <= clip.top || rect.top >= clip.bottom) continue;
			const scale = metrics && fontHeight > 0 ? rect.height / fontHeight : 1;
			// Half-leading sits on each side of the content area; a negative value
			// (line-height below the font height) still bounds the line box.
			const halfLeading = Number.isFinite(lineHeight) ? (lineHeight * scale - rect.height) / 2 : 0;
			const baseline = metrics ? rect.top + metrics.fontBoundingBoxAscent * scale : rect.bottom;
			lines.push({
				left: rect.left,
				right: rect.right,
				top: rect.top,
				bottom: rect.bottom,
				lineTop: rect.top - Math.max(0, halfLeading),
				lineBottom: rect.bottom + Math.max(0, halfLeading),
				inkTop: metrics ? Math.min(rect.top, baseline - metrics.actualBoundingBoxAscent * scale) : rect.top,
				inkBottom: metrics ? Math.max(rect.bottom, baseline + metrics.actualBoundingBoxDescent * scale) : rect.bottom,
				clip,
			});
		}
	}
	return mergeLineBoxes(lines, sameClip);
}

interface Point {
	x: number;
	y: number;
}

function tracePolygon(rows: MatchBox[]): Point[] {
	const points: Point[] = [{ x: rows[0].left, y: rows[0].top }];
	const seam = (above: MatchBox, below: MatchBox): number => (above.bottom + below.top) / 2;
	for (let i = 0; i < rows.length; i++) {
		const row = rows[i];
		points.push({ x: row.right, y: row.top }, { x: row.right, y: row.bottom });
		const next = rows[i + 1];
		if (next && next.right !== row.right) {
			// Step to the next line's edge horizontally; a direct join would
			// slant the border between lines of different widths.
			const y = seam(row, next);
			points.push({ x: row.right, y }, { x: next.right, y });
		}
	}
	for (let i = rows.length - 1; i >= 0; i--) {
		const row = rows[i];
		points.push({ x: row.left, y: row.bottom }, { x: row.left, y: row.top });
		const previous = rows[i - 1];
		if (previous && previous.left !== row.left) {
			const y = seam(previous, row);
			points.push({ x: row.left, y }, { x: previous.left, y });
		}
	}
	let changed = true;
	while (changed && points.length > 4) {
		changed = false;
		for (let i = 0; i < points.length; i++) {
			const previous = points[(i - 1 + points.length) % points.length];
			const point = points[i];
			const next = points[(i + 1) % points.length];
			const duplicate = point.x === next.x && point.y === next.y;
			const collinear = (previous.x === point.x && point.x === next.x) ||
				(previous.y === point.y && point.y === next.y);
			if (duplicate || collinear) {
				points.splice(i, 1);
				changed = true;
				break;
			}
		}
	}
	return points;
}

function round(value: number): string {
	return String(Math.round(value * 100) / 100);
}


/** Rounded-corner path for one ordered boundary polygon. */
function roundedPath(points: Point[], radius: number): string {
	const segments: string[] = [];
	points.forEach((point, i) => {
		const previous = points[(i - 1 + points.length) % points.length];
		const next = points[(i + 1) % points.length];
		const toPrevious = Math.hypot(previous.x - point.x, previous.y - point.y);
		const toNext = Math.hypot(next.x - point.x, next.y - point.y);
		const r = Math.min(radius, toPrevious / 2, toNext / 2);
		const startX = point.x + ((previous.x - point.x) / toPrevious) * r;
		const startY = point.y + ((previous.y - point.y) / toPrevious) * r;
		const endX = point.x + ((next.x - point.x) / toNext) * r;
		const endY = point.y + ((next.y - point.y) / toNext) * r;
		segments.push(`${i ? "L" : "M"}${round(startX)} ${round(startY)}`,
			`Q${round(point.x)} ${round(point.y)} ${round(endX)} ${round(endY)}`);
	});
	return `${segments.join(" ")} Z`;
}

/** Rounded-corner path for one ordered boundary polygon, shared by search and PDF outlines. */
export function roundedOutlinePath(points: readonly { x: number; y: number }[], radius = 4): string {
	return roundedPath(points.map((point) => ({ x: point.x, y: point.y })), radius);
}

/**
 * One rounded polygon per box, so a wrapped range shows as segments.
 */
export function outlinePolygonsPath(boxes: readonly (MatchBox | MarkerBox)[], radius = 4): string {
	const groups: MatchBox[][] = boxes.map((box) => [{ ...box }]);
	return groups.map((rows) => roundedPath(tracePolygon(rows), radius)).join(" ");
}

function nextLine(previous: MatchBox | MarkerBox, row: MatchBox | MarkerBox, height: number): boolean {
	if (row.top < previous.top + height / 2) return false;
	// Line boxes tile wrapped lines exactly, however loose the line spacing.
	if ("lineTop" in row && "lineBottom" in previous) {
		return row.lineTop - previous.lineBottom <= Math.max(2, height * 0.25);
	}
	return row.top - previous.bottom <= Math.max(2, height);
}

/**
 * SVG path data outlining boxes listed in reading order. Consecutive lines that
 * overlap horizontally and are adjacent lines merge into one rounded shape,
 * like a browser outline around a wrapped inline element; others stay separate.
 * Boxes from `markerBox` carry their line box, which makes adjacency exact.
 */
export function mergedOutlinePath(boxes: readonly (MatchBox | MarkerBox)[], radius = 4): string {
	const groups: MatchBox[][] = [];
	for (const box of boxes) {
		const row = { ...box };
		const group = groups[groups.length - 1];
		const previous = group?.[group.length - 1];
		const height = previous ? Math.min(previous.bottom - previous.top, row.bottom - row.top) : 0;
		if (previous && nextLine(previous, row, height) &&
			Math.min(previous.right, row.right) - Math.max(previous.left, row.left) > 0) {
			const middle = (previous.bottom + row.top) / 2;
			previous.bottom = middle;
			row.top = middle;
			group.push(row);
		} else groups.push([row]);
	}
	return groups.map((rows) => roundedPath(tracePolygon(rows), radius)).join(" ");
}

/**
 * A single outline around every box, joined line to line regardless of
 * horizontal overlap, for previews that want one boundary around a wrapped target.
 */
export function joinedOutlinePath(boxes: readonly MatchBox[], radius = 4): string {
	if (!boxes.length) return '';
	return roundedPath(tracePolygon([...boxes]), radius);
}
