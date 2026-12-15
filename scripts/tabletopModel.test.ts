import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32 } from "node:zlib";
import sharp from "sharp";
import { buildModel } from "../src/lib/tabletopModel";
import type { ModelSpec } from "../src/lib/tabletopTypes";

const color = (background: string) =>
	sharp({ create: { width: 64, height: 64, channels: 3, background } })
		.jpeg()
		.toBuffer();
const prints = Promise.all([
	color("#e65129"),
	color("#bc5eaf"),
	color("#7fd4ca")
]).then(([front, back, spine]) => ({ front, back, spine, opacity: 0.61 }));
const lp = { kind: "lp", widthMm: 301.6, heightMm: 301.6, thicknessMm: 1.7 };
const jacket = {
	kind: "single",
	widthMm: 314,
	heightMm: 316,
	thicknessMm: 3.7
};
const jewel = { kind: "jewel", widthMm: 142, heightMm: 125, thicknessMm: 10.4 };
const close = (value: number, expected: number) =>
	assert(Math.abs(value - expected) < 1e-6, `${value} != ${expected}`);

async function glb(spec: ModelSpec) {
	const textures = await prints;
	const bytes = buildModel(spec, textures, "glb");
	assert.equal(bytes.toString("ascii", 0, 4), "glTF");
	assert.equal(bytes.readUInt32LE(4), 2);
	assert.equal(bytes.readUInt32LE(8), bytes.length);
	const end = 20 + bytes.readUInt32LE(12);
	const json = JSON.parse(bytes.toString("utf8", 20, end));
	const bin = bytes.subarray(end + 8);
	assert.deepEqual(json.buffers, [{ byteLength: bin.length }]);
	assert.equal(bytes.readUInt32LE(end), bin.length);
	const view = (index: number) => {
		const { byteOffset, byteLength } = json.bufferViews[index];
		assert.equal(byteOffset % 4, 0);
		assert(byteOffset + byteLength <= bin.length);
		return bin.subarray(byteOffset, byteOffset + byteLength);
	};
	const floats = (index: number): number[] => {
		const { bufferView, componentType } = json.accessors[index];
		assert.equal(componentType, 5126);
		const bytes = view(bufferView);
		return Array.from({ length: bytes.length / 4 }, (_, i) =>
			bytes.readFloatLE(i * 4)
		);
	};
	const lo = [Infinity, Infinity, Infinity],
		hi = [-Infinity, -Infinity, -Infinity];
	const faces = new Map<
		string,
		{ points: number[]; uv: number[]; normal: number[]; alpha: number }
	>();
	for (const primitive of json.meshes[0].primitives) {
		const { POSITION, NORMAL, TEXCOORD_0 } = primitive.attributes;
		const points = floats(POSITION),
			normal = floats(NORMAL);
		assert.equal(normal.length, points.length);
		const index = json.accessors[primitive.indices];
		assert.equal(index.componentType, 5123);
		assert.equal(index.count % 3, 0);
		const data = view(index.bufferView);
		for (let i = 0; i < index.count; i++)
			assert(data.readUInt16LE(i * 2) < points.length / 3);
		points.forEach((v, i) => {
			lo[i % 3] = Math.min(lo[i % 3], v);
			hi[i % 3] = Math.max(hi[i % 3], v);
		});
		const mat = json.materials[primitive.material];
		const { baseColorFactor, baseColorTexture } = mat.pbrMetallicRoughness;
		if (!baseColorTexture) continue;
		const image = json.images[json.textures[baseColorTexture.index].source];
		const print = mat.name.startsWith("front")
			? "front"
			: mat.name.startsWith("back")
			? "back"
			: "spine";
		assert.equal(image.mimeType, "image/jpeg");
		assert.equal(image.uri, undefined);
		assert.deepEqual(view(image.bufferView), textures[print]);
		const uv = floats(TEXCOORD_0);
		assert.equal(uv.length / 2, points.length / 3);
		assert(uv.every(t => t >= 0 && t <= 1));
		assert.equal(
			mat.alphaMode,
			baseColorFactor[3] === 1 ? "OPAQUE" : "BLEND"
		);
		faces.set(mat.name, { points, uv, normal, alpha: baseColorFactor[3] });
	}
	close(lo[1], 0);
	[spec.widthMm, spec.thicknessMm, spec.heightMm].forEach((mm, i) =>
		close(hi[i] - lo[i], mm / 1000)
	);
	return faces;
}

test("Closed packages rest on the table at copy scale, with upright covers and a left spine", async () => {
	for (const spec of [
		jacket,
		{ ...jacket, kind: "gatefold" },
		jewel,
		...["slim", "double", "digipak", "box"].map(kind => ({
			...jewel,
			kind
		}))
	]) {
		const faces = await glb(spec);
		const front = faces.get("front")!,
			back = faces.get("back")!,
			spine = faces.get("spine")!;
		for (const face of [front, back, spine]) {
			assert.deepEqual(face.uv, [0, 0, 1, 0, 1, 1, 0, 1]);
			assert.equal(face.alpha, 1);
			assert(face.points[2] < face.points[8]);
		}
		assert(
			front.points[0] < front.points[3] && back.points[0] > back.points[3]
		);
		close(front.normal[1], 1);
		close(back.normal[1], -1);
		close(spine.normal[0], -1);
		close(spine.points[0], -spec.widthMm / 2000);
		assert(spine.points[1] < spine.points[4]);
	}
});

test("The LP keeps the spindle hole and opaque centre labels on independent translucent faces", async () => {
	const faces = await glb(lp);
	for (const side of ["front", "back"]) {
		const direction = side === "front" ? 1 : -1;
		for (const band of ["Label", "Vinyl"]) {
			const { alpha, points, normal, uv } = faces.get(side + band)!;
			assert.equal(alpha, band === "Label" ? 1 : 0.61);
			const radii = [];
			for (let i = 0; i < uv.length / 2; i++) {
				const [x, , z] = points.slice(3 * i, 3 * i + 3);
				radii.push(Math.hypot(x, z));
				assert(normal[3 * i + 1] * direction > 0.9);
				close(uv[2 * i], 0.5 + (direction * x) / 0.3016);
				close(uv[2 * i + 1], 0.5 + z / 0.3016);
			}
			close(Math.min(...radii), band === "Label" ? 0.00365 : 0.05);
			close(Math.max(...radii), band === "Label" ? 0.05 : 0.1508);
		}
	}
});

test("USDZ layers bind only embedded JPEGs, with aligned, uncompressed members and intact checksums", async () => {
	const textures = await prints;
	for (const spec of [lp, jacket, jewel]) {
		const bytes = buildModel(spec, textures, "usdz");
		const files = new Map<string, Buffer>();
		let i = 0;
		while (bytes.readUInt32LE(i) === 0x04034b50) {
			assert.equal(bytes.readUInt16LE(i + 8), 0);
			const size = bytes.readUInt32LE(i + 18);
			assert.equal(size, bytes.readUInt32LE(i + 22));
			const nameEnd = i + 30 + bytes.readUInt16LE(i + 26);
			const name = bytes.toString("utf8", i + 30, nameEnd);
			const offset = nameEnd + bytes.readUInt16LE(i + 28);
			assert.equal(offset % 64, 0);
			const data = bytes.subarray(offset, offset + size);
			assert.equal(crc32(data), bytes.readUInt32LE(i + 14));
			files.set(name, data);
			i = offset + size;
		}
		assert.equal(bytes.readUInt32LE(i), 0x02014b50);
		assert.equal(bytes.readUInt32LE(bytes.length - 22), 0x06054b50);
		assert.equal(bytes.readUInt16LE(bytes.length - 12), files.size);
		assert.equal(bytes.readUInt32LE(bytes.length - 6), i);
		assert.equal(files.keys().next().value, "Copy.usda");
		const layer = files.get("Copy.usda")!.toString();
		assert.match(layer, /metersPerUnit = 1/);
		assert.match(layer, /upAxis = "Y"/);
		assert.match(layer, /sourceColorSpace = "sRGB"/);
		assert.doesNotMatch(layer, /https?:|NaN|Infinity/);
		const roles =
			spec === lp
				? (["front", "back"] as const)
				: (["front", "back", "spine"] as const);
		assert.equal(files.size, roles.length + 1);
		for (const role of roles) {
			assert(layer.includes("@" + role + ".jpg@"));
			assert.deepEqual(files.get(role + ".jpg"), textures[role]);
		}
		if (spec !== lp) assert(layer.includes("[(0,1),(1,1),(1,0),(0,0)]"));
	}
});

test("Missing dimensions, noncircular LPs and nonfinite opacity fail before serialization", async () => {
	const textures = await prints;
	for (const spec of [
		{ ...lp, widthMm: 297 },
		{ ...jacket, heightMm: 0 },
		{ ...jewel, thicknessMm: NaN }
	]) {
		assert.throws(() => buildModel(spec, textures, "glb"));
	}
	assert.throws(() =>
		buildModel(lp, { ...textures, opacity: Infinity }, "usdz")
	);
});
