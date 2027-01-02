// Decode the three local sheets in parallel. Missing assets fall back to
// the line-art prints or a neutral walnut base.
const plates=new Map();
export const photoPlate=key=>plates.get(key);
if(typeof Image==='function' && typeof document!=='undefined'){
  const keys=document.documentElement?.hasAttribute('data-public-shelves')?['wood']:['lp','cd','wood'];
  await Promise.all(keys.map(async key=>{
    const file=key==='wood'?'veneer':'album-'+key;
    try{
      const plate=new Image();
      plate.src=new URL('cafe-textures/'+file+'.webp',import.meta.url).href;
      await plate.decode();
      if(plate.width&&plate.height)plates.set(key,plate);
    }catch{ /* The standalone print paths and veneer fallback work offline. */ }
  }));
}
