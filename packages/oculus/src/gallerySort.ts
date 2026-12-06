import type { GalleryItem, GallerySortMode } from "./types";

function compareName(a: GalleryItem, b: GalleryItem): number {
	return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

function compareDate(a: GalleryItem, b: GalleryItem, ascending: boolean): number {
	const am = a.mtime;
	const bm = b.mtime;
	const aMissing = am == null;
	const bMissing = bm == null;
	if (aMissing && bMissing) return compareName(a, b);
	if (aMissing) return 1;
	if (bMissing) return -1;
	const diff = (am as number) - (bm as number);
	if (diff !== 0) return ascending ? diff : -diff;
	return compareName(a, b);
}

function shuffleInPlace(items: GalleryItem[], random: () => number): void {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		const tmp = items[i]!;
		items[i] = items[j]!;
		items[j] = tmp;
	}
}

/** Mutates and returns `items` when a sort mode is set. */
export function applyGallerySort(
	items: GalleryItem[],
	sort: GallerySortMode | null,
	random: () => number = Math.random,
): GalleryItem[] {
	if (!sort) return items;
	if (sort === "random") {
		shuffleInPlace(items, random);
		return items;
	}
	if (sort === "name-asc") {
		items.sort(compareName);
		return items;
	}
	if (sort === "name-dsc") {
		items.sort((a, b) => -compareName(a, b));
		return items;
	}
	if (sort === "date-asc") {
		items.sort((a, b) => compareDate(a, b, true));
		return items;
	}
	items.sort((a, b) => compareDate(a, b, false));
	return items;
}

/**
 * Cap a list to at most `limit` items. `null` / `undefined` means unlimited.
 * Mutates arrays longer than the cap (truncates in place) and returns the same reference.
 */
export function applyGalleryLimit<T>(items: T[], limit: number | null | undefined): T[] {
	if (limit == null) return items;
	if (limit <= 0) {
		items.length = 0;
		return items;
	}
	if (items.length > limit) items.length = limit;
	return items;
}

/**
 * Finalize a resolved gallery: SORT the full candidate set, then LIMIT.
 * Call only after every source has contributed — never limit per-source first.
 */
export function finalizeGalleryItems(
	items: GalleryItem[],
	sort: GallerySortMode | null,
	limit: number | null | undefined,
	random: () => number = Math.random,
): GalleryItem[] {
	applyGallerySort(items, sort, random);
	applyGalleryLimit(items, limit);
	return items;
}
