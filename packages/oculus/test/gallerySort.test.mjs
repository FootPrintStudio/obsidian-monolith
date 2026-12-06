import assert from "node:assert/strict";
import test from "node:test";

const { applyGalleryLimit, applyGallerySort, finalizeGalleryItems } = await import(
	"../.test-build/gallerySort.mjs"
);

function item(id, name, mtime = 0) {
	return { id, name, mtime, mediaKind: "image", source: "local", src: "" };
}

test("sorts by name and date", () => {
	const items = [item("b", "bravo.png", 200), item("a", "alpha.png", 100), item("c", "charlie.png", 300)];

	applyGallerySort(items, "name-asc");
	assert.deepEqual(
		items.map((i) => i.name),
		["alpha.png", "bravo.png", "charlie.png"],
	);

	applyGallerySort(items, "date-dsc");
	assert.deepEqual(
		items.map((i) => i.name),
		["charlie.png", "bravo.png", "alpha.png"],
	);
});

test("random sort preserves length", () => {
	const items = [item("1", "a"), item("2", "b"), item("3", "c")];
	applyGallerySort(items, "random");
	assert.equal(items.length, 3);
	assert.equal(new Set(items.map((i) => i.id)).size, 3);
});

test("applyGalleryLimit truncates in place and ignores null", () => {
	const items = [item("1", "a"), item("2", "b"), item("3", "c"), item("4", "d")];
	assert.equal(applyGalleryLimit(items, null).length, 4);
	assert.equal(applyGalleryLimit(items, undefined).length, 4);
	applyGalleryLimit(items, 2);
	assert.deepEqual(
		items.map((i) => i.id),
		["1", "2"],
	);
	applyGalleryLimit(items, 10);
	assert.equal(items.length, 2);
});

test("SORT then LIMIT keeps the display cap on the sorted set", () => {
	const items = [
		item("b", "bravo.png", 200),
		item("a", "alpha.png", 100),
		item("c", "charlie.png", 300),
		item("d", "delta.png", 400),
	];
	finalizeGalleryItems(items, "name-asc", 2);
	assert.deepEqual(
		items.map((i) => i.name),
		["alpha.png", "bravo.png"],
	);
});

test("LIMIT 1 + SORT random samples from the full candidate set", () => {
	// Path-sorted folder scan (scanFolder order) — limiting first always kept "a.png".
	const scanned = [
		item("a", "a.png", 1),
		item("b", "b.png", 2),
		item("c", "c.png", 3),
		item("d", "d.png", 4),
		item("e", "e.png", 5),
	];

	let rngCalls = 0;
	const rng = () => {
		rngCalls += 1;
		return 0;
	};

	const limitedFirst = scanned.map((i) => ({ ...i }));
	applyGalleryLimit(limitedFirst, 1);
	applyGallerySort(limitedFirst, "random", rng);
	assert.equal(limitedFirst.length, 1);
	assert.equal(limitedFirst[0].name, "a.png", "old order: limit-first freezes path ASC #1");
	assert.equal(rngCalls, 0, "shuffle of one item never draws random");

	// Fix: SORT full set then LIMIT — Fisher–Yates walks n-1 steps on the pool.
	rngCalls = 0;
	const fixed = scanned.map((i) => ({ ...i }));
	finalizeGalleryItems(fixed, "random", 1, rng);
	assert.equal(rngCalls, 4, "sort-then-limit shuffles the full 5-item candidate set");
	assert.equal(fixed.length, 1);
	// random()===0 → swaps i with 0 each step → [b,c,d,e,a]; LIMIT 1 keeps b.
	assert.equal(fixed[0].name, "b.png", "LIMIT 1 can yield a non-first path item after random");
});

test("SORT date then LIMIT truncates after reorder", () => {
	const items = [
		item("old", "old.png", 10),
		item("new", "new.png", 90),
		item("mid", "mid.png", 50),
	];
	finalizeGalleryItems(items, "date-dsc", 1);
	assert.deepEqual(
		items.map((i) => i.name),
		["new.png"],
	);
});
