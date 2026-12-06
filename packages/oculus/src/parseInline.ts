import { parseMediaGalleryBlock } from "./parseBlock";
import type { ParsedGalleryBlock, ParseError } from "./types";

const INLINE_SOURCE_TYPES = ["LOCAL", "SEARCH", "URL", "XIEWER"] as const;
type InlineSourceType = (typeof INLINE_SOURCE_TYPES)[number];

export interface ParsedOculusInline {
	/** Original sourcetype key (uppercase). */
	sourceType: InlineSourceType;
	/** Raw source text after the first colon. */
	source: string;
	/** Single-entry gallery block (FILTER: images) ready for resolveGalleryItems. */
	block: ParsedGalleryBlock;
}

export type ParseOculusInlineResult =
	| { ok: true; parsed: ParsedOculusInline }
	| { ok: false; message: string; notInline?: boolean };

/**
 * Detect and parse an inline Oculus function: `oculus {TYPE:source}`.
 * Returns `notInline: true` when the text is not an oculus inline call (skip quietly).
 */
export function parseOculusInline(codeText: string): ParseOculusInlineResult {
	const trimmed = codeText.trim();
	if (!/^oculus\b/i.test(trimmed)) {
		return { ok: false, message: "Not an Oculus inline function.", notInline: true };
	}

	const braceOpen = trimmed.indexOf("{");
	const braceClose = trimmed.lastIndexOf("}");
	if (braceOpen === -1 || braceClose === -1 || braceClose < braceOpen) {
		return {
			ok: false,
			message: 'Oculus inline requires braces: oculus {TYPE:source}',
		};
	}

	const before = trimmed.slice(0, braceOpen).trim();
	const after = trimmed.slice(braceClose + 1).trim();
	if (!/^oculus$/i.test(before)) {
		return {
			ok: false,
			message: 'Oculus inline must be exactly: oculus {TYPE:source}',
		};
	}
	if (after) {
		return {
			ok: false,
			message: "Unexpected text after closing } in Oculus inline.",
		};
	}

	const inner = trimmed.slice(braceOpen + 1, braceClose).trim();
	if (!inner) {
		return {
			ok: false,
			message: "Oculus inline is missing TYPE:source inside braces.",
		};
	}

	const colonIndex = inner.indexOf(":");
	if (colonIndex === -1) {
		return {
			ok: false,
			message: `Oculus inline requires TYPE:source (got "${inner}").`,
		};
	}

	const typeRaw = inner.slice(0, colonIndex).trim().toUpperCase();
	const source = inner.slice(colonIndex + 1).trim();
	if (!INLINE_SOURCE_TYPES.includes(typeRaw as InlineSourceType)) {
		return {
			ok: false,
			message: `Unknown source type "${typeRaw}". Use LOCAL, SEARCH, URL, or XIEWER.`,
		};
	}
	if (!source) {
		return {
			ok: false,
			message: `${typeRaw} inline source is empty.`,
		};
	}

	const sourceType = typeRaw as InlineSourceType;
	// Reuse block parsers: one source line, images filter for random folder picks.
	const block = parseMediaGalleryBlock(`${sourceType}: ${source}`, "thumbnails", "images");
	if (block.errors.length > 0) {
		return {
			ok: false,
			message: block.errors.map((e: ParseError) => e.message).join(" "),
		};
	}
	if (block.entries.length !== 1) {
		return {
			ok: false,
			message: "Oculus inline supports exactly one source.",
		};
	}

	return {
		ok: true,
		parsed: {
			sourceType,
			source,
			block,
		},
	};
}

/**
 * Pick one item for inline display. Folders / SEARCH / XIEWER re-roll on each render
 * (note reload). Single-item results return that item.
 */
export function pickInlineItem<T>(items: T[], random: () => number = Math.random): T | undefined {
	if (items.length === 0) return undefined;
	if (items.length === 1) return items[0];
	const index = Math.floor(random() * items.length);
	return items[Math.min(items.length - 1, Math.max(0, index))];
}
