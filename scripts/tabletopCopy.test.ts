import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { GET } from "../src/app/api/shelves/ar/[copy]/[part]/[file]/route";
import { recordRoom } from "../src/lib/recordRoomPublic";

const base = "https://www.nigol.ee/api/shelves/ar/";
const pic = () => ({
	assetId: randomUUID(),
	revision: randomUUID(),
	width: 64,
	height: 64
});
const finish = (base: string) => ({
	finish: "solid",
	base,
	accent: "#ffcc22",
	translucency: 0
});
function fixture(t: TestContext) {
	const before = { ...process.env };
	t.after(() => {
		process.env = before;
	});
	Object.assign(process.env, {
		PLINTH_SHELVES_ENABLED: "1",
		PLINTH_PACKAGING_ENABLED: "1",
		RECORD_ROOM_READ_TOKEN: "fixture-only-token"
	});
	const one = {
		id: "release-one",
		copyId: "copy-1",
		format: "vinyl",
		title: "Night",
		artist: "Neon",
		published: true,
		editionConfirmed: true,
		notes: "private fields"
	};
	const two = { ...one, id: "release-two", copyId: "copy-2" };
	const details = {
		kind: "gatefold",
		discCount: 2,
		heightMm: 317,
		depthMm: 315,
		thicknessMm: 6,
		vinyl: finish("#673328"),
		vinyl2: finish("#135172")
	};
	const surfaces: Record<string, ReturnType<typeof pic>> = {
		front: pic(),
		back: pic(),
		spine: pic(),
		disc: pic(),
		disc2: pic(),
		labelA: pic(),
		labelC: pic(),
		labelD: pic(),
		insideLeft: pic(),
		insertFront: pic()
	};
	const state = {
		one,
		two,
		details,
		surfaces,
		snapshots: 0,
		prints: [] as string[],
		calls: 0,
		retire: "",
		unavailable: false
	};
	const artwork = sharp({
		create: { width: 64, height: 64, channels: 3, background: "#0066aa" }
	})
		.png()
		.toBuffer();
	t.mock.method(
		globalThis,
		"fetch",
		async (url: string, opts: RequestInit) => {
			state.calls++;
			assert.equal(opts.cache, "no-store");
			assert.equal(opts.redirect, "error");
			assert.equal(
				new Headers(opts.headers).get("OAI-Sites-Authorization"),
				"Bearer fixture-only-token"
			);
			if (url === recordRoom + "/api/collection") {
				state.snapshots++;
				return Response.json([
					one,
					two,
					{ ...one, id: "private", copyId: "draft", published: false }
				]);
			}
			const root = recordRoom + "/api/packaging/v1";
			if (url === root) {
				if (state.unavailable)
					return new Response(null, { status: 503 });
				return Response.json({
					schemaVersion: 1,
					items: [
						{ copyId: "copy-1", details, surfaces },
						{ copyId: "draft", details, surfaces },
						{
							copyId: "copy-2",
							details: { kind: "single" },
							surfaces: {}
						}
					]
				});
			}
			const role = url.split("/").at(-3)!;
			const desc = surfaces[role];
			assert.equal(
				url,
				[root, "copy-1", role, desc.assetId, desc.revision].join("/")
			);
			state.prints.push(role);
			if (state.retire === "copy") one.published = false;
			if (state.retire === "revision" && role === "front")
				desc.revision = randomUUID();
			if (state.retire === "scan")
				return new Response(null, { status: 404 });
			return new Response(new Uint8Array(await artwork), {
				headers: { "Content-Type": "image/png" }
			});
		}
	);
	async function read(
		part = "package",
		file = "info.json",
		copy = "copy-1",
		extra = "",
		headers = {},
		method = "GET"
	) {
		const response = await GET(
			new Request(base + copy + "/" + part + "/" + file + extra, {
				method,
				headers
			}),
			{ params: Promise.resolve({ copy, part, file }) }
		);
		assert.match(
			response.headers.get("Cache-Control")!,
			/private, no-store/
		);
		assert.equal(response.headers.get("CDN-Cache-Control"), "no-store");
		return response;
	}
	async function info(part = "package", copy = "copy-1") {
		const r = await read(part, "info.json", copy);
		assert.equal(r.status, 200);
		const raw = await r.text();
		assert.doesNotMatch(
			raw,
			/private fields|fixture-only-token|assetId|surfaces|revisionId|printRoles|notes.*draft/
		);
		const data = JSON.parse(raw);
		assert.match(data.revision, /^[a-f0-9]{64}$/);
		return data;
	}
	return { state, read, info };
}

test("AR only accepts a named object of a currently published physical copy", async t => {
	const { read, state } = fixture(t);
	const old = process.env.PLINTH_PACKAGING_ENABLED;
	delete process.env.PLINTH_PACKAGING_ENABLED;
	assert.equal((await read()).status, 404);
	process.env.PLINTH_PACKAGING_ENABLED = old;
	for (const [part, file, copy, extra] of [
		["package", "info.json", "a/b"],
		["cover", "info.json"],
		["a", "raw.png"],
		["b", "123.usdz"],
		["d", "info.json", "copy-1", "?copy=draft"],
		["a", "info.json", ".."]
	])
		assert.equal((await read(part, file, copy, extra)).status, 404);
	assert.equal(state.calls, 0);
	for (const copy of ["draft", "release-one", "missing"])
		assert.equal((await read("package", "info.json", copy)).status, 404);
	state.one.format = "mixed";
	assert.equal((await read()).status, 404);
	state.one.format = "cd";
	state.details.kind = "jewel";
	assert.equal((await read("a")).status, 404);
	state.unavailable = true;
	assert.equal((await read()).status, 503);
	assert.deepEqual(state.prints, []);
});

test("AR uses the chosen copy, measured jacket, medium-specific side and estimates", async t => {
	const { read, state, info } = fixture(t);
	const first = await info(),
		second = await info("package", "copy-2");
	assert.notEqual(first.revision, second.revision);
	assert.deepEqual(first.parts, ["package", "a", "b", "c", "d"]);
	assert.deepEqual(
		[first.widthMm, first.heightMm, first.thicknessMm, first.estimated],
		[315, 317, 6, false]
	);
	assert.deepEqual(
		[second.widthMm, second.heightMm, second.thicknessMm, second.estimated],
		[315, 315, 3.5, true]
	);
	assert.equal((await read("c", "info.json", "copy-2")).status, 404);
	assert.equal(
		(await read("package", first.revision + ".glb", "copy-2")).status,
		404
	);
	const lp = await info("d");
	assert.deepEqual(
		[lp.widthMm, lp.thicknessMm, lp.estimated, lp.finish],
		[301.6, 1.7, true, "Solid"]
	);
	assert.equal((await read("a", lp.revision + ".glb")).status, 404);
	assert.equal((await read("d", lp.revision + ".glb")).status, 200);
	assert.deepEqual(state.prints.sort(), ["disc2", "labelC", "labelD"]);
	state.details.discCount = 1;
	assert.equal((await read("d", lp.revision + ".glb")).status, 404);
});

test("AR serves standards-based files with no private fields, approved prints only, range and HEAD support", async t => {
	const { read, state, info } = fixture(t);
	const { revision } = await info();
	for (const [ext, mime, signature] of [
		["jpg", "image/jpeg", "ffd8"],
		["glb", "model/gltf-binary", "676c5446"],
		["usdz", "model/vnd.usdz+zip", "504b0304"]
	]) {
		state.prints.length = 0;
		const r = await read("package", revision + "." + ext);
		assert.equal(r.status, 200);
		assert.equal(r.headers.get("Content-Type"), mime);
		const bytes = Buffer.from(await r.arrayBuffer());
		assert.equal(bytes.length, Number(r.headers.get("content-length")));
		assert.equal(
			bytes.subarray(0, signature.length / 2).toString("hex"),
			signature
		);
		for (const raw of [
			"private fields",
			"fixture-only-token",
			state.surfaces.front.assetId,
			recordRoom
		])
			assert(!bytes.includes(raw));
		assert.deepEqual(state.prints.sort(), ["back", "front", "spine"]);
	}
	const probe = await read(
		"package",
		revision + ".usdz",
		"copy-1",
		"",
		{},
		"HEAD"
	);
	assert.equal(probe.body, null);
	const r = await read("package", revision + ".usdz", "copy-1", "", {
		Range: "bytes=0-9"
	});
	assert.equal(r.status, 206);
	assert.equal(
		r.headers.get("Content-Range"),
		"bytes 0-9/" + probe.headers.get("Content-Length")
	);
	assert.equal((await r.arrayBuffer()).byteLength, 10);
});

test("A withdrawn copy, stale revision, replaced LP finish or failed membership check never resolves an old AR URL", async t => {
	const { read, state, info } = fixture(t);
	const record = await info("c");
	state.details.vinyl2.base = "#123456";
	assert.equal((await read("c", record.revision + ".glb")).status, 404);
	const old = await info();
	delete state.surfaces.front;
	assert.equal((await read("package", old.revision + ".jpg")).status, 404);
	assert.deepEqual(state.prints, []);
	const current = await info();
	state.one.published = false;
	for (const ext of ["glb", "usdz", "jpg"]) {
		const r = await read("package", current.revision + "." + ext);
		assert.equal(r.status, 404);
		assert.equal(r.body, null);
	}
	state.one.published = true;
	state.unavailable = true;
	assert.equal(
		(await read("package", current.revision + ".usdz")).status,
		503
	);
});
for (const event of ["copy", "revision", "scan"]) {
	test("Reject withdrawal during model generation: " + event, async t => {
		const { read, state, info } = fixture(t);
		const current = await info();
		state.retire = event;
		const r = await read("package", current.revision + ".usdz");
		assert.equal(r.status, 404);
		assert.equal(r.body, null);
		if (event !== "scan") assert.equal(state.snapshots, 3);
	});
}
