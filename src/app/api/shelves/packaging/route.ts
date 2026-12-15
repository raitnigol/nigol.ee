import {headersFor, recordRoom, requestOptions, readPublishedRows} from "../../../../lib/recordRoomPublic";
import {projectShelves} from "../../../../lib/projectShelves";

export const dynamic = "force-dynamic";
const id = /^[a-zA-Z0-9_-]{1,256}$/;
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const roles = ["front","spine","back","disc","insideLeft","insideRight","disc2","labelA","labelB","labelC","labelD","obi","obiSpine","obiBack","insertFront","insertBack"];
const kinds = ["auto","slim","jewel","double","digipak","box","single","gatefold"];
function check(value: unknown): asserts value {
  if (!value) throw new Error("Packaging unavailable");
}
function match(value:unknown,pattern:RegExp):value is string {
  return typeof value==="string" && pattern.test(value);
}
function number(n:unknown,max:number,min:number){
  if(n==null)return null;
  check(typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max);
  return n;
}
type Fields=Record<string,unknown>;
function object(v:unknown):Fields{
  check(v&&typeof v==="object"&&!Array.isArray(v));
  return v as Fields;
}
const hex=/^#[a-f0-9]{6}$/i;
function pressing(value:unknown){
  if(!value||typeof value!=="object"||Array.isArray(value))return;
  const {finish,base,accent,translucency}=value as Fields;
  if(typeof finish!=="string"||!["solid","clear","marble","splatter"].includes(finish)||
      !match(base,hex)||!match(accent,hex)||typeof translucency!=="number"||
      !Number.isInteger(translucency)||translucency<0||translucency>100||
      (finish==="solid"&&translucency!==0))return;
  return {finish,base,accent,translucency};
}
function project(raw:unknown,visible:Map<string,string>){
  const payload=object(raw), seen=new Set<string>();
  check(payload.schemaVersion===1&&Array.isArray(payload.items));
  const items=[];
  for(const candidate of payload.items){
    const row=object(candidate),copyId=row.copyId;
    if(!match(copyId,id)||!visible.has(copyId))continue;
    check(!seen.has(copyId));seen.add(copyId);
    const d=row.details?object(row.details):null;
    const lp=visible.get(copyId)==="vinyl";
    const twin=lp&&d?.kind==="gatefold"&&d.discCount===2;
    const details=d&&typeof d.kind==="string"&&kinds.includes(d.kind)?{
      kind:d.kind,
      ...(d.kind==="gatefold"&&(d.discCount===1||d.discCount===2)||d.kind==="double"&&d.discCount===2?{discCount:d.discCount}:{}),
      heightMm:number(d.heightMm,500,40),depthMm:number(d.depthMm,500,40),
      thicknessMm:number(d.thicknessMm,160,.5),spineColor:match(d.spineColor,hex)?d.spineColor:null,
      ...(lp&&match(d.discColor,hex)?{discColor:d.discColor}:{}),
      ...(lp?{vinyl:pressing(d.vinyl)}:{}),
      ...(twin?{vinyl2:pressing(d.vinyl2)}:{})
    }:null;
    const surfaces:Fields={},source=object(row.surfaces);
    for(const role of roles){
      if(!Object.hasOwn(source,role))continue;
      if(role.startsWith("label")&&(!lp||(!twin&&(role==="labelC"||role==="labelD"))))continue;
      const s=object(source[role]);
      check(match(s.assetId,uuid)&&match(s.revision,uuid));
      check([s.width,s.height].every(n=>typeof n==="number"&&Number.isInteger(n)&&n>0&&n<=2048));
      surfaces[role]={assetId:s.assetId,revision:s.revision,width:s.width,height:s.height};
    }
    if(details||Object.keys(surfaces).length)items.push({copyId,details,surfaces});
  }
  // Positions attach only to separately verified public copies. Keep the
  // manifest usable if an optional arrangement is incomplete or malformed.
  const layout=[],placed=new Set<string>();
  if(Array.isArray(payload.layout))for(const home of payload.layout){
    if(!home||typeof home!=="object")continue;
    const {copyId,bay,pose}=home as Fields;
    if(!match(copyId,id)||placed.has(copyId)||!["cd","vinyl"].includes(visible.get(copyId)??"")||
      typeof bay!=="number"||!Number.isInteger(bay)||bay<0||bay>2||
      typeof pose!=="string"||!["spine","face","left","right","stack"].includes(pose)||
      (pose==="stack"&&visible.get(copyId)!=="cd"))continue;
    layout.push({copyId,bay,pose});placed.add(copyId);
  }
  // An empty array keeps the saved layout active after the last home is filtered.
  return {schemaVersion:1,items,...(Array.isArray(payload.layout)?{layout}:{})};
}
export async function GET(request:Request){
  const headers=headersFor(request);
  headers.set("Content-Security-Policy","default-src 'none'");
  const gone=()=>new Response(null,{status:404,headers});
  const token=process.env.RECORD_ROOM_READ_TOKEN;
  if(process.env.PLINTH_SHELVES_ENABLED!=="1"||process.env.PLINTH_PACKAGING_ENABLED!=="1"||!token?.trim())return gone();
  const base=recordRoom+"/api/packaging/v1";
  try{
    const params=new URL(request.url).searchParams;
    if(!params.size){
      const [published,res]=await Promise.all([readPublishedRows(token),fetch(base,requestOptions(token,"application/json"))]);
      check(res.status===200&&res.headers.get("Content-Type")?.split(";")[0]==="application/json");
      const ids=new Map<string,string>(projectShelves(published).items.map(row=>[row.copyId,row.format] as const));
      return Response.json(project(await res.json(),ids),{headers});
    }
    const copy=params.get("copy"),role=params.get("role"),asset=params.get("asset"),rev=params.get("revision");
    if(params.size!==4||!match(copy,id)||!role||!roles.includes(role)||!match(asset,uuid)||!match(rev,uuid))return gone();
    // Record Room validates membership, publication, role and both revisions on either side of the R2 read.
    const res=await fetch([base,copy,role,asset,rev].join("/"),requestOptions(token,"image/webp,image/png"));
    const type=res.headers.get("Content-Type");
    if(res.status!==200||res.redirected||(type!=="image/png"&&type!=="image/webp"))return gone();
    check(Number(res.headers.get("Content-Length")||0)<=4000000);
    const blob=await res.blob();check(blob.size>0&&blob.size<=4000000);
    headers.set("Content-Type",type);
    return new Response(blob,{headers});
  }catch{return new Response(null,{status:503,headers})}
}
