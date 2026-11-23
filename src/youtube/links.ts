import { extractYouTubeVideoId, formatShortTimestamp } from './captions';

/** A YouTube link found in note text. `seconds` is null when the link has no start time. */
export interface YouTubeLink {
    url: string;
    videoId: string;
    seconds: number | null;
    /** Character offset of the link in the scanned text. */
    start: number;
    end: number;
}

/**
 * Parse a YouTube time value: plain or fractional seconds (`90`, `90.5`, `90s`),
 * unit form (`1h2m3s`, `2m`), or clock form (`1:02:03`). Returns null when invalid.
 */
export function parseYouTubeTime(value: string | null | undefined): number | null {
    const v = (value ?? '').trim().toLowerCase();
    if (!v) return null;
    if (/^\d+(?:\.\d+)?s?$/.test(v)) return parseFloat(v);
    const units = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(v);
    if (units && (units[1] || units[2] || units[3])) {
        return Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0);
    }
    if (/^\d+(?::\d{1,2}){1,2}(?:\.\d+)?$/.test(v)) {
        return v
            .split(':')
            .map(Number)
            .reduce((total, part) => total * 60 + part, 0);
    }
    return null;
}

/** Video id and start time of a YouTube URL; null when it is not a YouTube video URL. */
export function parseYouTubeUrl(url: string): { videoId: string; seconds: number | null } | null {
    if (!/^https?:\/\/(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\//i.test(url)) {
        return null;
    }
    const videoId = extractYouTubeVideoId(url);
    if (!videoId) return null;
    let seconds: number | null = null;
    try {
        const parsed = new URL(url);
        seconds =
            parseYouTubeTime(parsed.searchParams.get('t')) ??
            parseYouTubeTime(parsed.searchParams.get('start'));
        if (seconds === null && parsed.hash) {
            const hash = new URLSearchParams(parsed.hash.slice(1));
            seconds = parseYouTubeTime(hash.get('t'));
        }
    } catch {
        seconds = null;
    }
    return { videoId, seconds };
}

const URL_IN_TEXT = /https?:\/\/[^\s<>()[\]"'`]+/g;

function trimUrl(url: string): string {
    return url.replace(/[.,;:!?]+$/, '');
}

function* youtubeLinks(text: string): Generator<YouTubeLink> {
    for (const match of text.matchAll(URL_IN_TEXT)) {
        const url = trimUrl(match[0]);
        const parsed = parseYouTubeUrl(url);
        if (!parsed) continue;
        const start = match.index ?? 0;
        yield { url, ...parsed, start, end: start + url.length };
    }
}

/** Every YouTube video URL in `text`, in order (markdown link targets and bare URLs). */
export function findYouTubeLinks(text: string): YouTubeLink[] {
    return [...youtubeLinks(text)];
}

/** The video a note is about: the first YouTube video linked in it. */
export function findNoteVideoId(text: string): string | null {
    const first = youtubeLinks(text).next();
    return first.done ? null : first.value.videoId;
}

/**
 * Times (seconds, sorted, unique) of the timestamp links to `videoId` that the
 * user wrote in the note, ignoring links inside `exclude` (the transcript section).
 */
export function collectNoteTimestamps(
    text: string,
    videoId: string,
    exclude?: { start: number; end: number } | null,
): number[] {
    const times = new Set<number>();
    for (const link of findYouTubeLinks(text)) {
        if (link.videoId !== videoId || link.seconds === null) continue;
        if (exclude && link.start >= exclude.start && link.start < exclude.end) continue;
        times.add(link.seconds);
    }
    return [...times].sort((a, b) => a - b);
}

const MARKDOWN_LINK = /\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;

/**
 * The URL of the markdown link or bare URL covering column `ch` of `line`, or null.
 * Used to find which link was clicked in the editor.
 */
export function linkUrlAt(line: string, ch: number): string | null {
    for (const m of line.matchAll(MARKDOWN_LINK)) {
        const start = m.index ?? 0;
        if (ch >= start && ch <= start + m[0].length) return m[1];
    }
    for (const m of line.matchAll(URL_IN_TEXT)) {
        const start = m.index ?? 0;
        if (ch >= start && ch <= start + m[0].length) return trimUrl(m[0]);
    }
    return null;
}

/** Canonical watch URL with a whole-second `t` parameter. */
export function watchUrl(videoId: string, seconds = 0): string {
    const t = Math.max(0, Math.floor(seconds));
    return `https://www.youtube.com/watch?v=${videoId}` + (t > 0 ? `&t=${t}` : '');
}

/** Embed URL controlled through postMessage (`enablejsapi`), without YouTube's own controls. */
export function embedUrl(videoId: string, startSeconds = 0): string {
    const params = new URLSearchParams({
        autoplay: '0',
        enablejsapi: '1',
        controls: '0',
        disablekb: '1',
        rel: '0',
        iv_load_policy: '3',
        playsinline: '1',
        fs: '0',
    });
    const start = Math.max(0, Math.floor(startSeconds));
    if (start > 0) params.set('start', String(start));
    return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

/** `m:ss` or `h:mm:ss` for a video position. */
export function formatClock(seconds: number): string {
    return formatShortTimestamp(Math.floor(Number.isFinite(seconds) ? seconds : 0) * 1000);
}

/** Markdown timestamp link for a video position: `[m:ss](watch-url&t=N)`. */
export function timestampLink(videoId: string, seconds: number): string {
    return `[${formatClock(seconds)}](${watchUrl(videoId, seconds)})`;
}

export type TimestampCopyFormat = 'link' | 'unordered' | 'ordered' | 'task';

/** Keep the description suffix outside the Markdown link and preserve its trailing space. */
export function timestampClipboardText(
    videoId: string,
    seconds: number,
    format: TimestampCopyFormat | 'list' = 'link',
): string {
    const link = timestampLink(videoId, seconds);
    if (format === 'link') return link;
    const prefix = format === 'ordered' ? '1. ' : format === 'task' ? '- [ ] ' : '- ';
    return `${prefix}${link}: `;
}
