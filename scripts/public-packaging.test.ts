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

test("vinyl finishes and individual labels respect public copy, format, count and approval", async t => {
  const env = {...process.env};
  t.after(() => { process.env = env; });
  Object.assign(process.env,{PLINTH_SHELVES_ENABLED:"1",PLINTH_PACKAGING_ENABLED:"1",RECORD_ROOM_READ_TOKEN:"fixture"});
  const art={assetId:crypto.randomUUID(),revision:crypto.randomUUID(),width:800,height:800};
  const vinyl={finish:"marble",base:"#1122bb",accent:"#eeeeee",translucency:24};
  const endpoint="https://www.nigol.ee/api/shelves/packaging";
  let format="vinyl",discCount=2,shared=true,visible=true;
  const row={copyId:"lp-1",id:"record",artist:"Artist",title:"LP",published:true};
  t.mock.method(globalThis,"fetch",async (url:string)=>{
    if(url.endsWith("/api/collection"))return Response.json([{...row,format,published:visible}]);
    if(url.endsWith("/v1"))return Response.json({schemaVersion:1,items:[{
      copyId:row.copyId,details:shared?{kind:"gatefold",discCount,discColor:"#888899",
        vinyl:{...vinyl,privateNote:"omit"},vinyl2:{...vinyl,finish:"clear",translucency:96}}:null,
      surfaces:{labelA:{...art,credit:"omit"},labelB:art,labelC:art,labelD:art,labelE:art}
    }]});
    assert.ok(url.endsWith("/labelC/"+art.assetId+"/"+art.revision));
    return new Response(new Uint8Array([5]),{headers:{"Content-Type":"image/png"}});
  });
  const get=async()=> (await (await GET(new Request(endpoint))).json()).items[0];
  const two=await get();
  assert.deepEqual(two.details.vinyl,vinyl);
  assert.equal(two.details.vinyl2.translucency,96);
  assert.equal(two.details.discColor,"#888899");
  assert.deepEqual(two.surfaces,{labelA:art,labelB:art,labelC:art,labelD:art});
  const url=endpoint+"?"+new URLSearchParams({copy:row.copyId,role:"labelC",asset:art.assetId,revision:art.revision});
  assert.equal((await GET(new Request(url))).status,200);
  discCount=1;
  const one=await get();
  assert.deepEqual(one.surfaces,{labelA:art,labelB:art});assert.equal(one.details.vinyl2,undefined);
  vinyl.translucency=125;assert.equal((await get()).details.vinyl,undefined);
  shared=false;assert.equal((await get()).details,null);
  shared=true;format="cd";
  const cd=await get();
  assert.deepEqual(cd.surfaces,{});assert.equal(cd.details.discColor,undefined);assert.equal(cd.details.vinyl,undefined);
  visible=false;assert.equal(await get(),undefined);
});

test("arrangements are ordered, visible-only and never carry editor metadata",async t=>{
  const env={...process.env};
  t.after(()=>{process.env=env});
  Object.assign(process.env,{PLINTH_SHELVES_ENABLED:"1",PLINTH_PACKAGING_ENABLED:"1",RECORD_ROOM_READ_TOKEN:"fixture"});
  const row={title:"Title",artist:"Artist",published:true,format:"cd",id:"same"};
  const first={copyId:"one",bay:2,pose:"left"},second={copyId:"two",bay:0,pose:"stack"};
  const layout=[{...second,draft:"private"},null,{...first,bay:-1},{...first,pose:"bad"},
    {...first,copyId:"unknown"},first,{...first,bay:1},{...second,copyId:"lp"}];
  t.mock.method(globalThis,"fetch",async (url:string)=>url.endsWith("/api/collection")
    ?Response.json([{...row,copyId:"one"},{...row,id:"t",copyId:"two"},{...row,id:"l",copyId:"lp",format:"vinyl"}])
    :Response.json({schemaVersion:1,items:[],layout,revision:"private"}));
  const result=await GET(new Request("https://www.nigol.ee/api/shelves/packaging"));
  assert.deepEqual(await result.json(),{schemaVersion:1,items:[],layout:[second,first]});
});

test("filtering the last home retains custom placement without exposing withdrawn IDs",async t=>{
  const env={...process.env};
  t.after(()=>{process.env=env});
  Object.assign(process.env,{PLINTH_SHELVES_ENABLED:"1",PLINTH_PACKAGING_ENABLED:"1",RECORD_ROOM_READ_TOKEN:"fixture"});
  const row={title:"Title",artist:"Artist",published:true,format:"vinyl",id:"new",copyId:"new"};
  let layout:unknown;
  t.mock.method(globalThis,"fetch",async (url:string)=>url.endsWith("/api/collection")
    ?Response.json([row]):Response.json({schemaVersion:1,items:[],layout,revision:"private"}));
  const read=async()=>await (await GET(new Request("https://www.nigol.ee/api/shelves/packaging"))).json();
  for(layout of [[],[{copyId:"withdrawn",bay:1,pose:"left",notes:"private"}],[{copyId:"new",bay:1,pose:"stack"}]])
    assert.deepEqual(await read(),{schemaVersion:1,items:[],layout:[]});
  for(layout of [null,undefined,"invalid"])assert.deepEqual(await read(),{schemaVersion:1,items:[]});
});
