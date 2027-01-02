/** Reverse model/pack-meshes.mjs after the browser verifies the gzip stream. */
export function unpackMesh(buffer){
  if(buffer.byteLength<16)throw Error('Missing mesh header');
  const [signature,start,n,count]=new Uint32Array(buffer,0,4);
  const offset=n*12;
  if(signature!==0x314d4c50||start!==0||!n||!count||count%3||
      offset+count*4>buffer.byteLength-16)throw Error('Invalid mesh data');
  const out=buffer.slice(16);
  const source=new Uint8Array(buffer,16,12*n);
  const verts=new Uint8Array(out,0,12*n);
  for(let lane=0;lane<12;lane++){
    const from=n*lane;
    for(let i=0;i<n;i++)verts[i*12+lane]=source[from+i];
  }
  const indices=new Uint32Array(out,offset,count);
  for(let i=1;i<count;i++)indices[i]+=indices[i-1];
  return out;
}

export async function fetchMesh(name){
  if(typeof DecompressionStream==='function'){
    try{
      const response=await fetch(new URL(name+'.mesh',import.meta.url));
      if(response.ok&&response.body){
        const decoded=response.body.pipeThrough(new DecompressionStream('gzip'));
        return unpackMesh(await new Response(decoded).arrayBuffer());
      }
    }catch{ /* Raw exports support hosts without streamed decompression. */ }
  }
  const raw=await fetch(new URL(name+'.bin',import.meta.url));
  if(!raw.ok)throw Error('Could not load '+name);
  return raw.arrayBuffer();
}
