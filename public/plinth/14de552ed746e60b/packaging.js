import {readFinish} from './pressing-finish.js';
// Optional, additive projection. Never changes the membership or order of the verified feed.
const presets={
  jewel:[125,142,10.4],slim:[125,142,5.2],double:[125,142,24],digipak:[125,140,7],
  single:[315,315,3.5],gatefold:[315,315,6]
};
const validId=s=>typeof s==='string'&&/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(s);
const allowed=['spine','front','back','disc','disc2','labelA','labelB','labelC','labelD','insideLeft','insideRight','obi','obiSpine','obiBack','insertFront','insertBack'];
export function dimensions(row,d){
  if(!d)return row.package;
  const cd=row.format==='cd',kind=d.kind==='auto'?row.package.kind:d.kind;
  if(!(cd?['jewel','slim','double','digipak','box']:row.format==='vinyl'?['single','gatefold','box']:[]).includes(kind))return row.package;
  const defaults=kind==='box'?(cd?[130,145,34]:[318,318,29]):presets[kind];
  const values=[d.heightMm,d.depthMm,d.thicknessMm];
  if(!values.every((n,i)=>n==null||Number.isFinite(n)&&n>=(i===2?.5:40)&&n<=(i===2?160:500)))return row.package;
  const [heightMm,depthMm,thicknessMm]=values.map((n,i)=>n??defaults[i]);
  const count=(kind==='gatefold'&&d.discCount===2)||kind==='double'?{discCount:2}:{};
  return {kind,heightMm,depthMm,thicknessMm,...count,basis:values.every(n=>n!=null)?'measured':'estimated'};
}
const rgb=v=>'#'+v.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
const lum=([r,g,b])=>.2126*r+.7152*g+.0722*b;
export function palette(pixels,override){
  const groups=new Map();
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]<192)continue;
    const c=[pixels[i],pixels[i+1],pixels[i+2]];
    const key=c.map(n=>n>>5).join('');
    const g=groups.get(key)||[0,0,0,0];g[3]++;
    for(let n=0;n<3;n++)g[n]+=c[n];groups.set(key,g);
  }
  const sorted=[...groups.values()].sort((a,b)=>b[3]-a[3]).map(g=>g.slice(0,3).map(v=>v/g[3]));
  const bg=override?override.slice(1).match(/../g).map(x=>parseInt(x,16)):sorted[0];
  if(!bg)return {};
  const L=lum(bg.map(n=>((n/255+.055)/1.055)**2.4));
  const ink=L>.178?'#10100f':'#fffef7';
  const accent=sorted.slice(0,22).find(c=>Math.abs(lum(c)-lum(bg))>64&&Math.max(...c)-Math.min(...c)>40);
  return {color:rgb(bg),ink,accent:accent?rgb(accent):ink};
}
function sample(image){
  if(!image)return [];
  const c=document.createElement('canvas');c.width=44;c.height=36;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,44,36);
  return g.getImageData(0,0,44,36).data;
}
export async function decodePrint(blob,spec,role,limit=1152){
  if(!blob||!['image/png','image/webp'].includes(blob.type)||!blob.size||blob.size>4000000)throw Error('Invalid printed surface');
  const img=await createImageBitmap(blob);
  try{
    if(img.width!==spec.width||img.height!==spec.height)throw Error('Unexpected artwork size');
    const scale=Math.min(1,limit/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas;
  }finally{img.close()}
}
// "manifest" contains only descriptors from the approved, read-only packaging projection.
// Asset reads are bounded. Missing artwork degrades to labels, never stale copies.
function descriptor(s){
  return s&&validId(s.assetId)&&validId(s.revision)&&[s.width,s.height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=2048);
}
function surfaceKey(copy,role,s){
  return [copy,role,s.assetId,s.revision,s.width,s.height].join('.');
}
export async function withPackaging(feed,manifest,load,{signal,decode=decodePrint,previous=new Map(),sampleImage=sample,shelfOnly=false,priority,until=Infinity,onProgress}={}){
  if(manifest?.schemaVersion!==1||!Array.isArray(manifest.items))throw Error('Packaging unavailable');
  const rows=new Map(feed.items.map(r=>[r.copyId,r]));
  const layout=Array.isArray(manifest.layout)?manifest.layout.filter(h=>rows.has(h?.copyId))
    .map(({copyId,bay,pose})=>({copyId,bay,pose})):null;
  const data=new Map(),work=[],cache=new Map();
  for(const p of manifest.items){
    const row=rows.get(p?.copyId);if(!row)continue;
    if(data.has(p.copyId))throw Error('Duplicate package');
    const color=p.details?.spineColor;
    const entry={pack:dimensions(row,p.details),color:typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)?color:null,art:{},keys:{},specs:{}};
    if(row.format==='vinyl'){
      const d=p.details;
      entry.pack={...entry.pack,vinyl:readFinish(d?.vinyl),
        vinyl2:entry.pack.discCount===2?readFinish(d?.vinyl2):undefined,
        discColor:typeof d?.discColor==='string'&&/^#[a-f0-9]{6}$/i.test(d.discColor)?d.discColor:undefined};
    }
    for(const role of allowed){
      if(role.startsWith('label')&&(row.format!=='vinyl'||'CD'.includes(role.at(-1))&&entry.pack.discCount!==2))continue;
      if(role==='disc2'&&entry.pack.kind!=='double'&&entry.pack.discCount!==2)continue;
      if(role.startsWith('inside')&&!['gatefold','digipak'].includes(entry.pack.kind))continue;
      const s=p.surfaces?.[role];
      if(descriptor(s))entry.specs[role]=s;
    }
    data.set(row.copyId,entry);
    // Keep detail buffers local to one inspection. Never retain full-size backs and discs across a collection.
    if(shelfOnly)entry.inspect=async (cancel,only)=>{
      const result={};
      await Promise.all(Object.entries(entry.specs).map(async([role,s])=>{
        if(cancel.aborted||only&&!only.includes(role))return;
        if(entry.art[role]&&(role==='spine'||role==='obiSpine'||Math.max(s.width,s.height)<=384)){
          result[role]=entry.art[role];return;
        }
        try{
          const bytes=await load(row.copyId,role,s,cancel);
          if(!cancel.aborted)result[role]=await decode(bytes,s,role,role.startsWith('label')?1024:role.startsWith('insert')||role.startsWith('obi')||role.startsWith('inside')?2048:1440);
        }catch{/* Leave the smaller print or generated label in place. */}
      }));
      return cancel.aborted?{}:result;
    };
  }
  let budget=64000000;
  for(const role of shelfOnly?['spine','front','obiSpine','obi']:allowed){
    for(const [copy,entry] of data){
      const spec=entry.specs[role];if(!spec)continue;
      const limit=role==='spine'||role==='obiSpine'?1152:shelfOnly?384:role==='front'?600:480;
      const scale=Math.min(1,limit/Math.max(spec.width,spec.height));
      const size=Math.ceil(spec.width*scale)*Math.ceil(spec.height*scale);
      if(size>budget)continue;
      budget-=size;
      const key=surfaceKey(copy,role,spec)+'.'+limit;
      const add=image=>{cache.set(key,image);entry.art[role]=image;entry.keys[role]=key};
      if(previous.has(key)){add(previous.get(key));continue}
      work.push(async()=>{
        try{
          const decoded=await decode(await load(copy,role,spec,signal),spec,role,limit);
          if(!signal?.aborted&&decoded)add(decoded);
        }catch{/* fall through to generated label */}
      });
    }
  }
  // The initial text shelf already exists. Publish small, immutable batches while
  // a large approved collection downloads so no late row starves behind a page reload.
  function snapshot(){
    const packages=new Map();
    for(const [id,entry] of data){
      const source=entry.art.spine||entry.art.front;
      if(entry.sampled!==source||!entry.palette){
        entry.sampled=source;
        entry.palette=palette(sampleImage(source),entry.color);
      }
      const basis=entry.art.spine?'Approved scan':entry.color?'Custom colour':source?'Cover palette':'Plinth label';
      packages.set(id,{pack:entry.pack,art:{...entry.art},palette:entry.palette,inspect:entry.inspect,roles:Object.keys(entry.specs),basis});
    }
    const version=JSON.stringify([...data].map(([id,e])=>[id,e.pack,e.color,e.specs,e.keys]));
    return {cache:new Map(cache),snapshot:{...feed,revision:feed.revision+':'+version+(layout?JSON.stringify(layout):''),packages,...(layout?{layout}:{})}};
  }
  let i=0,lastBatch=Date.now(),delay=2200;
  const large=work.length>12;
  // A direct link needs its inspector immediately. For a small thumbnail
  // queue, let fast downloads finish in a single paint. A slow image must
  // never block browsing the already verified collection.
  if(onProgress&&work.length&&(large||priority))onProgress(snapshot());
  const finished=Promise.all(Array.from({length:4},async()=>{
    while(i<work.length&&!signal?.aborted&&Date.now()<until){
      await work[i++]();
      if(large&&onProgress&&!signal?.aborted&&i<work.length&&Date.now()-lastBatch>delay){
        lastBatch=Date.now();delay=6000;onProgress(snapshot());
      }
    }
  }));
  if(onProgress&&work.length&&!large&&!priority){
    let timer;
    try{
      const slow=new Promise(resolve=>{timer=setTimeout(()=>resolve(true),250)});
      if(await Promise.race([finished.then(()=>false),slow])&&!signal?.aborted)onProgress(snapshot());
    }finally{clearTimeout(timer)}
  }
  await finished;
  if(signal?.aborted)throw Error('Cancelled');
  return snapshot();
}
export function attachPackage(item,p){
  if(!p)return;
  const d=p.pack,roles=new Set([...(p.roles||[]),...Object.keys(p.art)]);
  if(item.format==='vinyl')Object.assign(item,{vinyl:d.vinyl,vinyl2:d.vinyl2,discColor:d.discColor});
  Object.assign(item,p.palette,{trial:p.trial,art:p.art,
    obi:['obi','obiSpine','obiBack'].some(k=>roles.has(k)),hasInsert:roles.has('insertFront')||roles.has('insertBack'),
    inspectArt:p.inspect,printRoles:p.roles,kind:d.kind,heightMm:d.heightMm,depthMm:d.depthMm,thickness:d.thicknessMm,
    gatefold:d.kind==='gatefold',discCount:d.kind==='double'||d.kind==='gatefold'&&d.discCount===2?2:1,measured:d.basis==='measured',spineSource:p.basis,missing:!p.art.front});
}
export function drawPrint(g,image,side,w,h,paper){
  g.save();g.fillStyle=paper;g.fillRect(0,0,w,h);
  g.imageSmoothingQuality='high';
  if(side==='spine'&&image.width>image.height){
    g.translate(w,0);g.rotate(Math.PI/2);g.drawImage(image,0,0,h,w);
  }else if(side==='spine')g.drawImage(image,0,0,w,h);
  else{
    const k=Math.min(w/image.width,h/image.height),cw=image.width*k,ch=image.height*k;
    g.drawImage(image,(w-cw)/2,(h-ch)/2,cw,ch);
  }
  g.restore();
}

// A disc selection belongs to a visit. Keep the two original prints on the
// copy, never write the selected surface back into the shelf or its cache.
export function mediaCount(item){
  return item?.kind==='double'||item?.gatefold&&item.discCount===2?2:1;
}
export function selectMedium(copy,n){
  if(mediaCount(copy)===1)return copy;
  const medium=n===2?2:1,art=copy.art||{};
  return {...copy,medium,otherDisc:medium===2?art.disc:art.disc2,art:{...art,disc:medium===2?art.disc2:art.disc}};
}

// Only the copy identifier and the selected object cross into the AR page.
// The server checks publication and resolves the actual artwork independently.
export function tabletopHref(item,part='package'){
  if(!item?.public||item.tabletop!==true||item.trial||typeof item.id!=='string'||
    !/^[a-zA-Z0-9_-]{1,256}$/.test(item.id))return null;
  const vinyl=item.format==='vinyl';
  if(!(vinyl?['single','gatefold','box']:item.format==='cd'?['slim','jewel','double','digipak','box']:[]).includes(item.kind))return null;
  if(part!=='package'&&(!vinyl||!(mediaCount(item)===2?['a','b','c','d']:['a','b']).includes(part)))return null;
  return 'https://www.nigol.ee/plinth/ar/copy?copy='+item.id+'&part='+part;
}
