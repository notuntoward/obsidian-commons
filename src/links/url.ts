/**
 * Common file extensions that should NOT be treated as a domain TLD.
 * These guard the bare-domain heuristic so dotted note/file names like
 * `my.notes.md` or `report.final.docx` are not misclassified as URLs.
 */
const FILE_EXTENSION_LABELS = new Set([
	"md", "txt", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
	"csv", "json", "yaml", "yml", "xml", "html", "htm", "css", "js", "ts",
	"png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico", "tiff",
	"mp3", "mp4", "wav", "mov", "avi", "mkv", "webm", "flac", "ogg",
	"zip", "gz", "tar", "rar", "7z", "exe", "dmg", "app",
	"canvas", "base", "excalidraw",
]);

/**
 * Bare-domain heuristic (no scheme, no www.).
 *
 * Conservatively recognises multi-dot hostnames like
 * `community.cloud.databricks.com` while leaving single-dot names
 * (`example.com`) and dotted file/note names (`my.notes.md`) alone.
 *
 * Rules:
 *   - No whitespace.
 *   - At least TWO dots (3+ labels). Single-dot names stay note names so the
 *     `[[example.com]]` wikilink contract is preserved.
 *   - Each label is 1–63 chars of [a-z0-9-], not starting/ending with `-`.
 *   - The final label (TLD) is purely alphabetic, 2+ chars.
 *   - The final label is not a known file extension.
 */
export function isBareDomain(str: string): boolean {
	const trimmed = str.trim();
	if (!trimmed || /\s/.test(trimmed)) return false;

	const labels = trimmed.split(".");
	// Require 3+ labels (2+ dots).
	if (labels.length < 3) return false;

	const tld = labels[labels.length - 1].toLowerCase();
	// TLD must be purely alphabetic and 2+ chars.
	if (!/^[a-z]{2,}$/.test(tld)) return false;
	// Don't treat dotted file names as domains.
	if (FILE_EXTENSION_LABELS.has(tld)) return false;

	// Every label (including the TLD) must be a valid DNS label.
	const labelRe = /^(?!-)[a-z0-9-]{1,63}$/i;
	return labels.every((label) => labelRe.test(label) && !label.endsWith("-"));
}

/**
 * Normalize a URL (add https:// prefix if needed)
 */
export function normalizeUrl(str: string): string {
	if (!str) return str;
	const trimmed = str.trim();
	if (/^https?:\/\//i.test(trimmed)) return trimmed;
	if (/^www\./i.test(trimmed)) return "https://" + trimmed;
	// Bare multi-dot domains get an https:// scheme so they open in the browser
	// rather than resolving to an internal note.
	if (isBareDomain(trimmed)) return "https://" + trimmed;
	return trimmed;
}
