// Pin Plinth's public display only. Never import the login, owner UI or a catalogue snapshot.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const projectId = "appgprj_6b05663709c481919c6e05051d3a85bd";
const root = fileURLToPath(new URL("../", import.meta.url));
const pin = path.join(root, "src/lib/plinthBuild.json");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => JSON.stringify(value, null, "\t") + "\n";
const load = file => JSON.parse(readFileSync(file, "utf8"));
const source = process.argv[2];
const verify = source === "--verify";
assert(source && process.argv.length === 3, "Use --verify or supply the Plinth checkout");
let commit;
if (verify) {
	const pinned = load(pin);
	assert.equal(pinned.projectId, projectId);
	commit = pinned.commit;
} else {
	const git = (...args) => execFileSync("git", ["-C", source, ...args], {encoding:"utf8"}).trim();
	const hosting = load(path.join(source,".openai/hosting.json"));
	assert.equal(hosting.project_id, projectId);
	assert.equal(hosting.static?.directory, "dist");
	assert.equal(git("status", "--porcelain", "--", "dist"), "", "Sync a clean Plinth release");
	commit = git("rev-parse","HEAD");
}
assert.match(commit,/^[0-9a-f]{40}$/);
const basePath = "/plinth/" + commit.slice(0,16);
const output = path.join(root, "public", basePath);
const input = verify ? output : path.join(source,"dist");
const read = name => readFileSync(path.join(input,name));
const modules = new Set(("acoustics atmosphere balcony bay-anchors bay-draw bay-layout bay-mesh bay-plates bay-session bay-stock booklet broadcast carry casework cd-motion cd-mesh deck desk desk-back dimensions disc-handling disc-view display-room equipment explore extras facade-ground facade-raster facade-roofs facades fixtures folding indirect inner-sleeve listener listener-hand listener-mesh listening-angle listening-desk lp-motion lp-player lp-source mechanics mesh-data needle-drop optics packaging page-turn paper precipitation pressing-finish pressings public-collection public-feed published-source room-foley room-materials room-sound scene-finish screens sound-controls shelves shelf-plan sleeve-display surface-detail tartu tonearm victor-camera victor-cpu victor-lighting victor-render visibility walk weather-controls window-view").split(" ").map(x=>x+".js"));
const files = new Set(["display-room.js","published-source.js"]);
for (const name of files) {
	assert(modules.has(name), "Review new display dependency " + name);
	const js = read(name).toString();
	// The local radio worker receives a station index and returns only PCM samples.
	// All other messaging, including child/parent window traffic, stays forbidden.
	const inspected = name === "broadcast.js"
		? js.replace("job.postMessage(id);","").replace("self.postMessage(pcm,[pcm.buffer]);","")
		: js;
	assert(!/access_token|refresh_token|Authorization|\/api\/manage|\/api\/collection\b|spotify\.js|postMessage\(/i.test(inspected), name);
	for (const match of js.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["']([^"']+)["']/g)) {
		assert.match(match[1],/^\.\/[a-z0-9-]+\.js$/);
		files.add(match[1].slice(2));
	}
}
assert.deepEqual(files,modules);
for (const css of ["style.css","shelves.css","casework.css"]) {
	assert(!/@import|url\(/i.test(read(css).toString()),"Check CSS imports");
	files.add(css);
}
for (const model of ["victor","cafe"]) {
	files.add(model+"-model.json");
	files.add(model+"-model.mesh");
	for (const {texture} of JSON.parse(read(model+"-model.json")).materials) {
		if (!texture) continue;
		assert.match(texture,/^cafe-textures\/[a-z0-9-]+\.webp$/);
		files.add(texture);
	}
}
files.add("cafe-textures/veneer.webp");
files.add("cafe-textures/bounce.webp");
files.add("cafe-textures/light-cloud.webp");
files.add("cafe-textures/switch-cloud.webp");
for (const mode of ["sun","dusk","night","golden"]) {
	for (const layer of ["light","switch","record","room-probe","cabinet-probe"]) files.add("cafe-textures/"+layer+"-"+mode+".webp");
	if (mode !== "golden") files.add("view/sky-"+mode+".webp");
}
for (const file of ["birches","surfaces-day","surfaces-night"]) files.add("view/"+file+".webp");
const hashes = {};
for (const name of [...files].sort()) {
	const bytes = read(name);
	assert(bytes.length, name);
	if (name.endsWith(".webp")) assert.equal(bytes.toString("ascii",8,12), "WEBP");
	hashes[name] = hash(bytes);
	if (!verify) {
		const destination = path.join(output,name);
		mkdirSync(path.dirname(destination),{recursive:true});
		writeFileSync(destination,bytes);
	}
}
const manifest = json(hashes);
const build = {projectId,commit,basePath,digest:hash(manifest)};
const manifestPath = path.join(output, "manifest.json");
if (verify) {
	assert.deepEqual(load(pin),build,"Unexpected renderer version or assets");
	assert.equal(readFileSync(manifestPath,"utf8"),manifest);
	for (const file of readdirSync(output,{recursive:true,withFileTypes:true})) {
		if (file.isDirectory()) continue;
		const name=path.relative(output,path.join(file.parentPath,file.name)).split(path.sep).join("/");
		assert(files.has(name)||["manifest.json","cafe-model.bin","victor-model.bin"].includes(name),"Unexpected file "+name);
	}
} else {
	writeFileSync(manifestPath,manifest);
	writeFileSync(pin,json(build));
}
// Build the browser fallback locally instead of storing a second 15 MB copy in Git.
const {unpackMesh} = await import("data:text/javascript;base64,"+read("mesh-data.js").toString("base64"));
for (const model of ["victor","cafe"]) {
	const bytes = gunzipSync(read(model+"-model.mesh"));
	const raw = Buffer.from(unpackMesh(Uint8Array.from(bytes).buffer));
	if (!verify) assert(raw.equals(read(model+"-model.bin")));
	writeFileSync(path.join(output,model+"-model.bin"),raw);
}
console.log("Plinth",commit.slice(0,9),files.size,"verified viewer assets");
// Tabletop AR is a standalone page and an opt-in download. No owner data
// or renderer credentials enter it. Keep native model URLs stable for QR.
const arNames=["victrola.html","victrola.glb","victrola.usdz","victrola.webp",
	"victrola-side.webp","victrola-top.webp","mark.svg","phone.svg","viewer-4.4.0.js",
	"table.js","launch.js","table.css","notices.txt","copy.html","copy.css","copy.js"];
const arRoot=path.join(root,"public/plinth/ar");
const arHashes={};
if (!verify) mkdirSync(arRoot,{recursive:true});
for(const file of arNames){
	const target=path.join(arRoot,file);
	const bytes=readFileSync(verify?target:path.join(input,"ar",file));
	assert(bytes.length>0&&bytes.length<5_000_000,file);
	if(file.endsWith(".glb"))assert.equal(bytes.toString("ascii",0,4),"glTF");
	if(file.endsWith(".usdz"))assert.equal(bytes.readUInt32LE(0),0x04034b50);
	if(/\.(?:html|css|js)$/.test(file)&&!file.startsWith("viewer-")){
		// The separate copy viewer may request only the public AR projection.
		const text=bytes.toString();
		const checked=file==="copy.js"?text.replace("'/api/shelves/ar/'","''"):text;
		assert(!/\/api\/|access_token|Authorization|getUserMedia|postMessage\(|localStorage|document\.cookie/i.test(checked),file);
	}
	arHashes[file]=hash(bytes);
	if (!verify) writeFileSync(target,bytes);
}
const arManifest=path.join(arRoot,"manifest.json");
if(verify){
	assert.equal(readFileSync(arManifest,"utf8"),json(arHashes),"Unexpected AR assets");
	assert.deepEqual(readdirSync(arRoot).sort(),[...arNames,"manifest.json"].sort());
}else writeFileSync(arManifest,json(arHashes));
console.log("Plinth tabletop",arNames.length,"verified files");
