import { strict as assert } from "node:assert";
import { test } from "node:test";
import { GET } from "../src/app/api/shelves/packaging/route";

test("only approved public surfaces and revision-checked image bytes reach Plinth", async t => {
	const old = { ...process.env };
	t.after(() => { process.env = old; });
	const origin = "https://plinth-listening-deck.nixol.chatgpt.site";
	const endpoint = "https://www.nigol.ee/api/shelves/packaging";
	const request = (query = "", site = origin) => GET(new Request(endpoint + query, {
		headers: { Origin: site }
	}));
	const row = { copyId:"copy", id:"album", title:"Album", artist:"Artist", format:"cd" };
	const art = { assetId:crypto.randomUUID(), revision:crypto.randomUUID(), width:702, height:710 };
	const surfaces = { front:art, spine:art, back:art, disc:art, disc2:art, insideLeft:art, insideRight:art, obi:art, obiSpine:art, obiBack:art, insertFront:art, insertBack:art };
	let visible = true;
	const f = t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
		assert.equal(init.cache,"no-store");
		assert.equal(init.redirect,"error");
		assert.equal(new Headers(init.headers).get("OAI-Sites-Authorization"), "Bearer fixture");
		if(input.endsWith("/api/collection")) return Response.json([
			{ ...row, published:visible }, { ...row, copyId:"hidden", published:false }
		]);
		if(input.endsWith("/api/packaging/v1")) return Response.json({
			schemaVersion:1, items:[
				{ copyId:"hidden", surfaces },
				{ copyId:"copy", details:{kind:"gatefold",discCount:2,secret:"private"}, notes:"private", surfaces:{
					...surfaces, disc:{...art, credit:"private"}, inside:art, booklet:art, insertSource:art
				} }
			]
		});
		assert.ok(input.endsWith(["", "copy", "disc", art.assetId, art.revision].join("/")));
		return visible ? new Response(new Uint8Array([0x89,0x50]), {headers:{"Content-Type":"image/png"}})
			: new Response(null,{status:404});
	});
	Object.assign(process.env, {
		PLINTH_SHELVES_ENABLED:"1", PLINTH_ORIGIN:origin, RECORD_ROOM_READ_TOKEN:"fixture"
	});
	delete process.env.PLINTH_PACKAGING_ENABLED;
	assert.equal((await request()).status,404);
	process.env.PLINTH_PACKAGING_ENABLED = "1";
	const args = {copy:"copy", role:"disc", asset:art.assetId, revision:art.revision};
	const url = (overrides = {}) => "?" + new URLSearchParams({...args, ...overrides});
	for (const bad of [{copy:"../x"},{role:"booklet"},{role:"insertSource"},{asset:"bad"},{revision:"none"}])
		assert.equal((await request(url(bad))).status,404);
	assert.equal(f.mock.callCount(),0);
	const manifest = await request();
	assert.equal(manifest.headers.get("Access-Control-Allow-Origin"),origin);
	assert.deepEqual(await manifest.json(),{schemaVersion:1,items:[{copyId:"copy",details:{kind:"gatefold",discCount:2,heightMm:null,depthMm:null,thicknessMm:null,spineColor:null},surfaces}]});
	const img = await request(url(),origin+".invalid");
	assert.equal(img.status,200);
	assert.equal(img.headers.has("Access-Control-Allow-Origin"),false);
	assert.match(img.headers.get("cache-control")!,/no-store/);
	visible = false;
	assert.deepEqual(await (await request()).json(), {schemaVersion:1,items:[]});
	assert.equal((await request(url())).status,404);
});
