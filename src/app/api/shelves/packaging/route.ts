import {headersFor} from "../../../../lib/recordRoomPublic";
import {approvedPrint, readPackageSnapshot} from "../../../../lib/publicPackaging";

export const dynamic = "force-dynamic";

export async function GET(request:Request){
  const headers=headersFor(request);
  headers.set("Content-Security-Policy","default-src 'none'");
  const gone=()=>new Response(null,{status:404,headers});
  const token=process.env.RECORD_ROOM_READ_TOKEN;
  if(process.env.PLINTH_SHELVES_ENABLED!=="1"||process.env.PLINTH_PACKAGING_ENABLED!=="1"||!token?.trim())return gone();
  try{
    const params=new URL(request.url).searchParams;
    if(!params.size)return Response.json((await readPackageSnapshot(token)).packaging,{headers});
    if(params.size!==4)return gone();
    const blob=await approvedPrint(token,params.get("copy"),params.get("role"),params.get("asset"),params.get("revision"));
    if(!blob)return gone();
    headers.set("Content-Type",blob.type);
    return new Response(blob,{headers});
  }catch{return new Response(null,{status:503,headers})}
}
