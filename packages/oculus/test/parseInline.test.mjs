import assert from "node:assert/strict";
import test from "node:test";

const { parseOculusInline, pickInlineItem } = await import("../.test-build/parseInline.mjs");

test("parses LOCAL file path", () => {
	const result = parseOculusInline("oculus {LOCAL:Photos/cover.png}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.sourceType, "LOCAL");
	assert.equal(result.parsed.source, "Photos/cover.png");
	assert.equal(result.parsed.block.entries.length, 1);
	assert.deepEqual(result.parsed.block.entries[0], {
		kind: "local",
		path: "Photos/cover.png",
		recursive: false,
		caption: undefined,
		line: 1,
	});
	assert.equal(result.parsed.block.filter, "images");
});

test("parses LOCAL recursive folder via trailing slash", () => {
	const result = parseOculusInline("oculus {LOCAL:Photos/}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.block.entries[0]?.kind, "local");
	assert.equal(result.parsed.block.entries[0]?.path, "Photos");
	assert.equal(result.parsed.block.entries[0]?.recursive, true);
});

test("parses LOCAL one-level folder without trailing slash", () => {
	const result = parseOculusInline("oculus {LOCAL:Photos}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.block.entries[0]?.path, "Photos");
	assert.equal(result.parsed.block.entries[0]?.recursive, false);
});

test("parses LOCAL with caption", () => {
	const result = parseOculusInline("oculus {LOCAL:Photos/a.png | Cover}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.block.entries[0]?.caption, "Cover");
});

test("parses SEARCH with queries and recursive slash", () => {
	const result = parseOculusInline("oculus {SEARCH:Media/Art/ | Renaissance, Sculpture}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.sourceType, "SEARCH");
	assert.deepEqual(result.parsed.block.entries[0], {
		kind: "search",
		path: "Media/Art",
		recursive: true,
		queries: ["Renaissance", "Sculpture"],
		line: 1,
	});
});

test("parses URL", () => {
	const result = parseOculusInline("oculus {URL:https://example.com/shot.jpg}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.block.entries[0]?.kind, "url");
	assert.equal(result.parsed.block.entries[0]?.url, "https://example.com/shot.jpg");
});

test("parses XIEWER query that contains colons", () => {
	const result = parseOculusInline("oculus {XIEWER:tag:hero kind:image}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.sourceType, "XIEWER");
	assert.equal(result.parsed.source, "tag:hero kind:image");
	assert.equal(result.parsed.block.entries[0]?.kind, "xiewer");
	assert.equal(result.parsed.block.entries[0]?.query, "tag:hero kind:image");
});

test("is case-insensitive for oculus and TYPE", () => {
	const result = parseOculusInline("OCULUS {local:Photos/a.png}");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.sourceType, "LOCAL");
});

test("allows whitespace inside braces", () => {
	const result = parseOculusInline("oculus { LOCAL: Photos/cover.png }");
	assert.equal(result.ok, true);
	assert.equal(result.parsed.block.entries[0]?.path, "Photos/cover.png");
});

test("skips non-oculus inline code quietly", () => {
	const result = parseOculusInline("q= title");
	assert.equal(result.ok, false);
	assert.equal(result.notInline, true);
});

test("rejects missing braces", () => {
	const result = parseOculusInline("oculus LOCAL:Photos/");
	assert.equal(result.ok, false);
	assert.equal(result.notInline, undefined);
	assert.match(result.message, /braces/i);
});

test("rejects unknown type", () => {
	const result = parseOculusInline("oculus {REMOTE:Photos/}");
	assert.equal(result.ok, false);
	assert.match(result.message, /REMOTE/);
});

test("rejects empty source", () => {
	const result = parseOculusInline("oculus {LOCAL:}");
	assert.equal(result.ok, false);
	assert.match(result.message, /empty/i);
});

test("rejects trailing junk after }", () => {
	const result = parseOculusInline("oculus {LOCAL:Photos/} extra");
	assert.equal(result.ok, false);
	assert.match(result.message, /after closing/i);
});

test("rejects bad SEARCH without query", () => {
	const result = parseOculusInline("oculus {SEARCH:Media/Art}");
	assert.equal(result.ok, false);
	assert.match(result.message, /query/i);
});

test("rejects bad URL scheme", () => {
	const result = parseOculusInline("oculus {URL:ftp://example.com/a.jpg}");
	assert.equal(result.ok, false);
	assert.match(result.message, /http/i);
});

test("pickInlineItem returns sole item", () => {
	assert.equal(pickInlineItem(["only"]), "only");
	assert.equal(pickInlineItem([]), undefined);
});

test("pickInlineItem uses random for pools", () => {
	const items = ["a", "b", "c"];
	assert.equal(pickInlineItem(items, () => 0), "a");
	assert.equal(pickInlineItem(items, () => 0.99), "c");
	assert.equal(pickInlineItem(items, () => 0.5), "b");
});
