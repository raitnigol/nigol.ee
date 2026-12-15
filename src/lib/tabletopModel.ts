import { crc32 } from "node:zlib";
import type { ModelSpec, ModelTextures } from "./tabletopTypes";

type Point = [number, number, number];
type UV = [number, number];
type Print = "front" | "back" | "spine";
type Finish = {
	name: string;
	print?: Print;
	color?: Point;
	opacity?: number;
	roughness: number;
};

// Coordinates are metres, Y up. Both covers read upright toward -Z when
// the case is rolled over its spine. UVs here use glTF's upper-left origin.
const full: UV[] = [
	[0, 0],
	[1, 0],
	[1, 1],
	[0, 1]
];
class Part {
	points: number[] = [];
	normals: number[] = [];
	st: number[] = [];
	indices: number[] = [];
	min = [Infinity, Infinity, Infinity];
	max = [-Infinity, -Infinity, -Infinity];

	constructor(readonly finish: Finish) {}

	// Supply four corners clockwise from the outside, starting at top left.
	quad(a: Point, b: Point, c: Point, d: Point, uv = full) {
		const first = this.points.length / 3;
		const u = d.map((x, i) => x - a[i]),
			v = b.map((x, i) => x - a[i]);
		const n = [
			u[1] * v[2] - u[2] * v[1],
			u[2] * v[0] - u[0] * v[2],
			u[0] * v[1] - u[1] * v[0]
		];
		const length = Math.hypot(...n);
		if (!length) throw Error("Degenerate tabletop face");
		for (const p of [a, b, c, d]) {
			this.points.push(...p);
			for (let i = 0; i < 3; i++) {
				this.min[i] = Math.min(this.min[i], p[i]);
				this.max[i] = Math.max(this.max[i], p[i]);
				this.normals.push(n[i] / length);
			}
		}
		if (this.finish.print) for (const pair of uv) this.st.push(...pair);
		this.indices.push(
			first,
			first + 2,
			first + 1,
			first,
			first + 3,
			first + 2
		);
	}
}

function pressing(radius: number, height: number, opacity: number) {
	// Match Plinth's 7.3 mm spindle hole and 100 mm centre prints.
	// Paper stays opaque even when the pressing is translucent.
	const hole = 0.00365,
		label = 0.05,
		bevel = Math.min(height * 0.14, 0.00022);
	const parts: Part[] = [];
	const rim = new Part({
		name: "Rim",
		color: [0.012, 0.011, 0.014],
		roughness: 0.27,
		opacity
	});
	const slices = 128;
	const point = (r: number, y: number, i: number): Point => {
		const angle = ((i % slices) * 2 * Math.PI) / slices;
		return [r * Math.cos(angle), y, r * Math.sin(angle)];
	};
	for (const print of ["front", "back"] as const) {
		const wax = new Part({
			name: print + "Vinyl",
			print,
			opacity,
			roughness: 0.32
		});
		const paper = new Part({
			name: print + "Label",
			print,
			roughness: 0.78
		});
		parts.push(wax, paper);
		const top = print === "front";
		const map = ([x, , z]: Point): UV => [
			0.5 + (top ? x : -x) / (2 * radius),
			0.5 + z / (2 * radius)
		];
		function ring(
			part: Part,
			inner: number,
			outer: number,
			cut1: number,
			cut2: number
		) {
			const h1 = top ? height - cut1 : cut1,
				h2 = top ? height - cut2 : cut2;
			for (let i = 0; i < slices; i++) {
				const a = top ? i : i + 1,
					b = top ? i + 1 : i;
				const corners: [Point, Point, Point, Point] = [
					point(inner, h1, a),
					point(outer, h2, a),
					point(outer, h2, b),
					point(inner, h1, b)
				];
				part.quad(...corners, corners.map(map));
			}
		}
		ring(paper, hole, label, 0, 0);
		ring(wax, label, label + 0.001, 0, bevel * 0.4);
		ring(wax, label + 0.001, radius - 0.003, bevel * 0.4, bevel * 0.4);
		ring(wax, radius - 0.003, radius - 0.00055, bevel * 0.4, 0);
		ring(wax, radius - 0.00055, radius, 0, bevel);
	}
	for (let i = 0; i < slices; i++) {
		rim.quad(
			point(radius, bevel, i),
			point(radius, bevel, i + 1),
			point(radius, height - bevel, i + 1),
			point(radius, height - bevel, i)
		);
		rim.quad(
			point(hole, 0, i + 1),
			point(hole, 0, i),
			point(hole, height, i),
			point(hole, height, i + 1)
		);
	}
	return [...parts, rim];
}

function jacket(kind: string, x: number, z: number, h: number) {
	const jewel = ["jewel", "slim", "double"].includes(kind);
	const roughness = jewel ? 0.18 : 0.58;
	const face = (print: Print) => new Part({ name: print, print, roughness });
	const front = face("front"),
		back = face("back"),
		spine = face("spine");
	const edge = new Part({
		name: "Edge",
		color: jewel ? [0.4, 0.43, 0.45] : [0.42, 0.37, 0.31],
		roughness: jewel ? 0.19 : 0.85
	});
	const seam = new Part({
		name: "Seam",
		color: [0.011, 0.01, 0.009],
		roughness: 0.48
	});
	const parts = [front, back, spine, edge, seam];
	const lip = Math.min(h * 0.0625, jewel ? 0.00055 : 0.00024);
	const w = x - lip,
		d = z - lip;
	back.quad([w, 0, -d], [-w, 0, -d], [-w, 0, d], [w, 0, d]);
	if (jewel) {
		// A square cover set into the lid, with ribbed hinge and narrow rails.
		const panel = Math.min(2 * d - 0.003, 1.74 * w);
		const right = w - 0.18 * (2 * w - panel),
			left = right - panel;
		const top = (part: Part, x0: number, x1: number, z0 = -d, z1 = d) => {
			part.quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]);
		};
		top(front, left, right, -panel / 2, panel / 2);
		top(edge, left, right, -d, -panel / 2);
		top(edge, left, right, panel / 2, d);
		top(edge, right, w);
		const hinge = new Part({
			name: "Hinge",
			color: [0.044, 0.045, 0.047],
			roughness: 0.23
		});
		parts.push(hinge);
		const pitch = (left + w) / 16;
		for (let i = 0; i < 16; i++) {
			const start = -w + pitch * i;
			top(hinge, start, start + pitch * 0.64);
			top(seam, start + pitch * 0.64, start + pitch);
		}
	} else front.quad([-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]);

	// Taper both covers into the binding, preserving the measured outer bounds.
	function band(
		outer: Part,
		bottom: number,
		top: number,
		lo: number,
		hi: number,
		binding?: Part
	) {
		const a = x - lo,
			b = x - hi,
			c = z - lo,
			d = z - hi;
		if (binding)
			binding.quad(
				[-a, bottom, -c],
				[-b, top, -d],
				[-b, top, d],
				[-a, bottom, c]
			);
		outer.quad([b, top, -d], [a, bottom, -c], [a, bottom, c], [b, top, d]);
		outer.quad(
			[b, top, -d],
			[-b, top, -d],
			[-a, bottom, -c],
			[a, bottom, -c]
		);
		outer.quad([-b, top, d], [b, top, d], [a, bottom, c], [-a, bottom, c]);
	}
	band(edge, 0, lip, lip, 0, edge);
	band(edge, h - lip, h, 0, lip, edge);
	spine.quad(
		[-x, lip, -z],
		[-x, h - lip, -z],
		[-x, h - lip, z],
		[-x, lip, z]
	);
	const gap = Math.min(h * 0.09, 0.00032);
	const split =
		kind === "gatefold" || kind === "double" || kind === "digipak";
	const line = split ? h / 2 : jewel ? h * 0.63 : h / 2;
	band(edge, lip, line - gap, 0, 0);
	band(seam, line - gap, line + gap, 0, 0);
	band(edge, line + gap, h - lip, 0, 0);
	return parts;
}

function glb(parts: Part[], textures: ModelTextures) {
	const data: Buffer[] = [];
	const bufferViews: {
		buffer: number;
		byteLength: number;
		byteOffset: number;
	}[] = [];
	let size = 0;
	function put(bytes: Buffer) {
		const index =
			bufferViews.push({
				buffer: 0,
				byteLength: bytes.length,
				byteOffset: size
			}) - 1;
		const padding = (4 - (bytes.length % 4)) % 4;
		data.push(bytes, Buffer.alloc(padding));
		size += bytes.length + padding;
		return index;
	}
	const images: { mimeType: string; bufferView: number }[] = [];
	const used = new Map<Print, number>();
	function texture(print: Print) {
		if (!used.has(print)) {
			const bufferView = put(textures[print]);
			used.set(
				print,
				images.push({ mimeType: "image/jpeg", bufferView }) - 1
			);
		}
		return { index: used.get(print) };
	}
	const materials = parts.map(({ finish: f }) => ({
		name: f.name,
		alphaMode: (f.opacity ?? 1) < 1 ? "BLEND" : "OPAQUE",
		pbrMetallicRoughness: {
			baseColorFactor: [...(f.color ?? [1, 1, 1]), f.opacity ?? 1],
			baseColorTexture: f.print && texture(f.print),
			metallicFactor: 0,
			roughnessFactor: f.roughness
		}
	}));
	const accessors: object[] = [];
	function accessor(values: number[], dims: number, bounds?: Part) {
		const array =
			dims === 1 ? Uint16Array.from(values) : Float32Array.from(values);
		return (
			accessors.push({
				bufferView: put(Buffer.from(array.buffer)),
				componentType: dims === 1 ? 5123 : 5126,
				count: values.length / dims,
				type: dims === 1 ? "SCALAR" : "VEC" + dims,
				min: bounds?.min.map(Math.fround),
				max: bounds?.max.map(Math.fround)
			}) - 1
		);
	}
	const primitives = parts.map((p, material) => ({
		attributes: {
			POSITION: accessor(p.points, 3, p),
			NORMAL: accessor(p.normals, 3),
			TEXCOORD_0: p.st.length ? accessor(p.st, 2) : undefined
		},
		indices: accessor(p.indices, 1),
		material
	}));
	const raw = Buffer.from(
		JSON.stringify({
			asset: { version: "2.0" },
			scene: 0,
			scenes: [{ nodes: [0] }],
			nodes: [{ mesh: 0 }],
			meshes: [{ primitives }],
			materials,
			images,
			textures: images.map((_, source) => ({ sampler: 0, source })),
			samplers: [{ wrapS: 33071, wrapT: 33071 }],
			buffers: [{ byteLength: size }],
			bufferViews,
			accessors
		})
	);
	const json = Buffer.concat([
		raw,
		Buffer.alloc((4 - (raw.length % 4)) % 4, 32)
	]);
	const head = Buffer.alloc(20),
		bin = Buffer.alloc(8);
	head.write("glTF");
	head.writeUInt32LE(2, 4);
	head.writeUInt32LE(28 + json.length + size, 8);
	head.writeUInt32LE(json.length, 12);
	head.write("JSON", 16);
	bin.writeUInt32LE(size);
	bin.write("BIN", 4);
	return Buffer.concat([head, json, bin, ...data]);
}

// USDZ stores every member uncompressed, starting on a 64-byte boundary.
// Names are fixed by the writer; no visitor strings enter paths or shaders.
function pack(files: Map<string, Buffer>) {
	const archive: Buffer[] = [],
		directory: Buffer[] = [];
	let offset = 0;
	for (const [name, bytes] of files) {
		const path = Buffer.from(name);
		const extra = 4 + ((64 - ((offset + 30 + path.length + 4) % 64)) % 64);
		const local = Buffer.alloc(30 + path.length + extra);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(20, 4);
		local.writeUInt16LE(33, 12); // 1980-01-01
		local.writeUInt32LE(crc32(bytes), 14);
		local.writeUInt32LE(bytes.length, 18);
		local.writeUInt32LE(bytes.length, 22);
		local.writeUInt16LE(path.length, 26);
		local.writeUInt16LE(extra, 28);
		path.copy(local, 30);
		local.writeUInt16LE(0x1986, 30 + path.length);
		local.writeUInt16LE(extra - 4, 32 + path.length);
		archive.push(local, bytes);
		const entry = Buffer.alloc(46 + path.length);
		entry.writeUInt32LE(0x02014b50, 0);
		entry.writeUInt16LE(20, 4);
		local.copy(entry, 6, 4, 28);
		entry.writeUInt32LE(offset, 42);
		path.copy(entry, 46);
		directory.push(entry);
		offset += local.length + bytes.length;
	}
	const index = Buffer.concat(directory),
		end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(files.size, 8);
	end.writeUInt16LE(files.size, 10);
	end.writeUInt32LE(index.length, 12);
	end.writeUInt32LE(offset, 16);
	return Buffer.concat([...archive, index, end]);
}

// Keep the layer small enough to leave room for both JPEG faces.
function tuples(values: number[], stride = 3) {
	const out = [];
	for (let i = 0; i < values.length; i += stride) {
		const tuple = values.slice(i, i + stride);
		if (stride === 2) tuple[1] = 1 - tuple[1]; // USD uses the lower left.
		out.push("(" + tuple.map(n => Number(n.toFixed(7))).join(",") + ")");
	}
	return out.join(",");
}

function usdz(parts: Part[], textures: ModelTextures) {
	const files = new Map<string, Buffer>();
	const materials = parts.map(({ finish: f }) => {
		const path = "/Copy/Looks/" + f.name;
		const color = f.print
			? "color3f inputs:diffuseColor.connect = <" +
			  path +
			  "/Print.outputs:rgb>"
			: "color3f inputs:diffuseColor = (" + f.color!.join(",") + ")";
		return `def Material "${f.name}" {
    token outputs:surface.connect = <${path}/Surface.outputs:surface>
    def Shader "Surface" {
        uniform token info:id = "UsdPreviewSurface"
        ${color}
        float inputs:metallic = 0
        float inputs:roughness = ${f.roughness}
        float inputs:opacity = ${f.opacity ?? 1}
        token outputs:surface
    }
    ${
		!f.print
			? ""
			: `def Shader "UV" {
        uniform token info:id = "UsdPrimvarReader_float2"
        string inputs:varname = "st"
        float2 outputs:result
    }
    def Shader "Print" {
        uniform token info:id = "UsdUVTexture"
        asset inputs:file = @${f.print}.jpg@
        token inputs:sourceColorSpace = "sRGB"
        token inputs:wrapS = "clamp"
        token inputs:wrapT = "clamp"
        float2 inputs:st.connect = <${path}/UV.outputs:result>
        float3 outputs:rgb
    }`
	}
}`;
	});
	const meshes = parts.map(
		(p, i) => `def Mesh "Part_${i}" (
    prepend apiSchemas = ["MaterialBindingAPI"]
) {
    rel material:binding = </Copy/Looks/${p.finish.name}>
    uniform token subdivisionScheme = "none"
    float3[] extent = [${tuples([...p.min, ...p.max])}]
    point3f[] points = [${tuples(p.points)}]
    normal3f[] normals = [${tuples(p.normals)}] (interpolation = "vertex")
    ${
		p.st.length
			? `texCoord2f[] primvars:st = [${tuples(
					p.st,
					2
			  )}] (interpolation = "vertex")`
			: ""
	}
    int[] faceVertexCounts = [${Array(p.indices.length / 3)
		.fill(3)
		.join(",")}]
    int[] faceVertexIndices = [${p.indices.join(",")}]
}`
	);
	files.set(
		"Copy.usda",
		Buffer.from(`#usda 1.0
(
    defaultPrim = "Copy"
    metersPerUnit = 1
    upAxis = "Y"
)
def Xform "Copy" {
    def Scope "Looks" {
${materials.join("\n")}
    }
${meshes.join("\n")}
}
`)
	);
	for (const {
		finish: { print }
	} of parts)
		if (print) files.set(print + ".jpg", textures[print]);
	return pack(files);
}

export function buildModel(
	spec: ModelSpec,
	textures: ModelTextures,
	format: "glb" | "usdz"
): Buffer {
	const { widthMm: w, heightMm: d, thicknessMm: t, kind } = spec,
		opacity = textures.opacity ?? 1;
	if (
		![w, d, t, opacity].every(Number.isFinite) ||
		w < 40 ||
		d < 40 ||
		w > 500 ||
		d > 500 ||
		t < 0.5 ||
		t > 160 ||
		opacity < 0 ||
		opacity > 1 ||
		(kind === "lp" && (w !== d || w < 120))
	)
		throw Error("Invalid tabletop dimensions or opacity");
	const parts =
		kind === "lp"
			? pressing(w / 2000, t / 1000, opacity)
			: jacket(kind, w / 2000, d / 2000, t / 1000);
	return format === "glb" ? glb(parts, textures) : usdz(parts, textures);
}
