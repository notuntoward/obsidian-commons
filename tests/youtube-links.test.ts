import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import {
	collectNoteTimestamps,
	embedUrl,
	findNoteVideoId,
	findYouTubeLinks,
	formatClock,
	linkUrlAt,
	parseYouTubeTime,
	parseYouTubeUrl,
	timestampLink,
	timestampClipboardText,
	watchUrl,
} from "../src/youtube";

const ID = "dQw4w9WgXcQ";



describe("parseYouTubeTime", () => {
	it.each([
		["90", 90],
		["90s", 90],
		["90.5", 90.5],
		["1h2m3s", 3723],
		["2m", 120],
		["1m30s", 90],
		["1:02:03", 3723],
		["4:05", 245],
	])("%s -> %d", (value, expected) => {
		expect(parseYouTubeTime(value)).toBe(expected);
	});

	it.each([null, "", "abc", "1x", "h"])("rejects %s", (value) => {
		expect(parseYouTubeTime(value)).toBeNull();
	});
});


describe("parseYouTubeUrl", () => {
	it("reads the video id and t / start / #t times", () => {
		expect(parseYouTubeUrl(`https://www.youtube.com/watch?v=${ID}&t=75`)).toEqual({ videoId: ID, seconds: 75 });
		expect(parseYouTubeUrl(`https://youtu.be/${ID}?t=1m5s`)).toEqual({ videoId: ID, seconds: 65 });
		expect(parseYouTubeUrl(`https://www.youtube.com/embed/${ID}?start=30`)).toEqual({ videoId: ID, seconds: 30 });
		expect(parseYouTubeUrl(`https://www.youtube.com/watch?v=${ID}#t=12`)).toEqual({ videoId: ID, seconds: 12 });
		expect(parseYouTubeUrl(`https://m.youtube.com/watch?v=${ID}`)).toEqual({ videoId: ID, seconds: null });
	});

	it("ignores non-YouTube URLs, including ones that contain a YouTube URL", () => {
		expect(parseYouTubeUrl("https://example.com/watch?v=dQw4w9WgXcQ&t=5")).toBeNull();
		expect(parseYouTubeUrl(`https://example.com/?u=https://youtu.be/${ID}`)).toBeNull();
		expect(parseYouTubeUrl("https://www.youtube.com/channel/abc")).toBeNull();
	});
});


describe("note timestamps", () => {
	const note = [
		"# Notes",
		`Intro [0:30](https://www.youtube.com/watch?v=${ID}&t=30) and https://youtu.be/${ID}?t=90.`,
		`Duplicate [0:30](https://www.youtube.com/watch?v=${ID}&t=30) and other [x](https://youtu.be/aaaaaaaaaaa?t=5)`,
		`Plain [video](https://www.youtube.com/watch?v=${ID})`,
		"# Transcript",
		`[00:01.000 → 00:02.000](https://www.youtube.com/watch?v=${ID}&t=1) hello`,
	].join("\n");
	const transcriptStart = note.indexOf("# Transcript");

	it("finds links in order and trims trailing punctuation", () => {
		const links = findYouTubeLinks(note);
		expect(links[1].url).toBe(`https://youtu.be/${ID}?t=90`);
		expect(findNoteVideoId(note)).toBe(ID);
	});

	it("collects the user's own times for the video, sorted and unique, outside the transcript", () => {
		expect(collectNoteTimestamps(note, ID, { start: transcriptStart, end: note.length })).toEqual([30, 90]);
		expect(collectNoteTimestamps(note, ID)).toEqual([1, 30, 90]);
	});
});


describe("linkUrlAt", () => {
	const line = `See [1:05](https://youtu.be/${ID}?t=65) or https://youtu.be/${ID}?t=9, done`;

	it("returns the markdown link target under the column", () => {
		expect(linkUrlAt(line, line.indexOf("1:05"))).toBe(`https://youtu.be/${ID}?t=65`);
	});

	it("returns a bare URL under the column", () => {
		expect(linkUrlAt(line, line.indexOf("t=9"))).toBe(`https://youtu.be/${ID}?t=9`);
	});

	it("returns null outside links", () => {
		expect(linkUrlAt(line, 1)).toBeNull();
	});
});


describe("formatting", () => {
	it("defaults copied timestamps to a link and formats every explicit list style", () => {
		const link = timestampLink(ID, 65.9);
		expect(timestampClipboardText(ID, 65.9)).toBe(link);
		expect(timestampClipboardText(ID, 65.9, "link")).toBe(link);
		expect(timestampClipboardText(ID, 65.9, "unordered")).toBe(`- ${link}: `);
		expect(timestampClipboardText(ID, 65.9, "ordered")).toBe(`1. ${link}: `);
		expect(timestampClipboardText(ID, 65.9, "task")).toBe(`- [ ] ${link}: `);
		expect(timestampClipboardText(ID, 65.9, "list")).toBe(`- ${link}: `);
	});

	it("leaves the native editor insertion cursor after the description separator", () => {
		const text = timestampClipboardText(ID, 65, "unordered");
		const empty = EditorState.create();
		const pasted = empty.update(empty.replaceSelection(text)).state;
		expect(pasted.selection.main.head).toBe(text.length);
		const described = pasted.update(pasted.replaceSelection("description")).state;
		expect(described.doc.toString()).toBe(`- ${timestampLink(ID, 65)}: description`);
	});

	it("formats clocks and links", () => {
		expect(formatClock(65)).toBe("1:05");
		expect(formatClock(3723.9)).toBe("1:02:03");
		expect(watchUrl(ID, 65.7)).toBe(`https://www.youtube.com/watch?v=${ID}&t=65`);
		expect(watchUrl(ID, 0)).toBe(`https://www.youtube.com/watch?v=${ID}`);
		expect(timestampLink(ID, 65)).toBe(`[1:05](https://www.youtube.com/watch?v=${ID}&t=65)`);
	});

	it("builds a controllable embed URL", () => {
		const url = new URL(embedUrl(ID, 42.9));
		expect(url.pathname).toBe(`/embed/${ID}`);
		expect(url.searchParams.get("enablejsapi")).toBe("1");
		expect(url.searchParams.get("controls")).toBe("0");
		expect(url.searchParams.get("start")).toBe("42");
		expect(url.searchParams.get("autoplay")).toBe("0");
	});
});
