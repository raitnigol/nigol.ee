// A finish is an explicit choice on a single LP. A cover palette is never
// evidence of a pressing colour. Surfaces are keyed by this physical copy.
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
const finishes={solid:'Solid',clear:'Clear',marble:'Marbled',splatter:'Splatter'};
export function readFinish(v){
  if(!v||Array.isArray(v)||typeof v.finish!=='string'||!Object.hasOwn(finishes,v.finish)||
     !hex(v.base)||!hex(v.accent)||!Number.isInteger(v.translucency)||v.translucency<0||v.translucency>100||
     v.finish==='solid'&&v.translucency!==0)return;
  return {finish:v.finish,base:v.base,accent:v.accent,translucency:v.translucency};
}
export function resin(item){
  if(item.format==='cd')return;
  if(item.medium===2)return readFinish(item.vinyl2);
  return readFinish(item.vinyl)||(!item.art?.disc&&hex(item.discColor)?
    {finish:'solid',base:item.discColor,accent:item.discColor,translucency:0}:undefined);
}
export function finishName(item){
  const v=resin(item);
  if(!v)return item.art?.disc?'Disc scan':item.public?'Black · estimated':'Black';
  return finishes[v.finish]+(v.translucency&&v.finish!=='clear'?' · translucent':'');
}
export const sideOf=(item,reverse=false)=>item.medium===2?(reverse?'D':'C'):(reverse?'B':'A');
export const labelOf=(item,reverse=false)=>item.art?.['label'+sideOf(item,reverse)];
export const samples=[
  ['Solid','#c42142','#faf4cb',0],
  ['Clear','#c7eaf0','#fefefe',96],
  ['Marble','#2c183f','#e9bbeb',22],
  ['Splatter','#ffc249','#971527',34]
].map(([name,base,accent,translucency])=>({name,material:{finish:name.toLowerCase(),base,accent,translucency}}));

export function samplePressing(item,material){
  if(!material)return item;
  return {...item,[item.medium===2?'vinyl2':'vinyl']:material};
}
const clamp=v=>Math.min(1,Math.max(0,v));
const ease=t=>t*t*(3-2*t);
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function copySeed(item){
  let seed=21387;
  for(const ch of (item.id||item.edition||'')+'/'+(item.medium||1))seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  return seed;
}
function generator(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
// Pigment flowing out from a biscuit is stretched and folded by the press.
// Warp the coordinates of the veins, not the finished artwork or the label.
function flow(random){
  const lut=Float32Array.from({length:65536},()=>random()*2-1);
  function n(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=ease(x-a),v=ease(y-b);
    const i=(a+256*b)&65535;
    return (lut[i]*(1-u)+lut[(i+1)&65535]*u)*(1-v)+
      (lut[(i+256)&65535]*(1-u)+lut[(i+257)&65535]*u)*v;
  }
  return (x,y)=>{
    const a=x*2.35,b=y*2.35;
    const dx=n(a,b)+.27*n(a*2.6,b*2.6)+.074*n(14*a,14*b);
    const dy=n(b+116,a)+.26*n(b*3,a*3)+.052*n(15*b,15*a);
    const p=a+.61*dx,q=b+.7*dy;
    const stream=n(p,q)+.35*n(2.4*p,2.4*q)+.103*n(6*p,6*q)+.042*n(19*p,19*q);
    const w=stream*12+1.6*n(4*p,4*q);
    const streak=Math.abs(Math.sin(w));
    return clamp(.08+.74*ease(clamp(.48+.99*stream))+.16*Math.cos(w)+
      .21*(1-streak)**6+.09*Math.sin(w*4.4)+.065*n(65*p,65*q));
  };
}
function marble(g,size,v,random){
  const fill=flow(random),base=rgb(v.base),accent=rgb(v.accent);
  const image=g.createImageData(size,size),data=image.data;
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    const t=fill(x*2/size-1,y*2/size-1);
    const grain=(random()-.5)*5;
    for(let k=0;k<3;k++)data[i+k]=base[k]+(accent[k]-base[k])*t+grain;
    data[i+3]=255-v.translucency*1.86*(1-.79*t);
  }
  g.putImageData(image,0,0);
}
function flecks(g,size,v,rand){
  const tau=Math.PI*2;
  g.save();g.translate(size/2,size/2);g.scale(size/1000,size/1000);
  g.fillStyle=v.accent;
  // Irregular islands with a narrow tail, a ragged front and small satellite
  // chips share a direction. Distribute islands in loose clusters.
  const clusters=Array.from({length:23},()=>rand()*tau);
  for(let i=0;i<620;i++){
    const a=i<460?clusters[i%clusters.length]+(rand()-.5)*.24:rand()*tau;
    const r=130+rand()*380,length=i<42?35+rand()**2*207:1.9+rand()**4*42;
    const w=(.6+rand()**2*5.7)*(i<42?2.45:1);
    g.save();g.rotate(a);g.translate(r,0);g.rotate((rand()-.5)*.17);
    g.scale(length,w);g.globalAlpha=.52+.48*rand();
    g.beginPath();g.moveTo(-.7,0);
    for(let j=1;j<=9;j++)g.lineTo(j*.1-.7,Math.sin(j*.31)*(.44+.6*rand()));
    g.quadraticCurveTo(.49,0,.2,-.44);
    for(let j=8;j>=1;j--)g.lineTo(j*.1-.7,-Math.sin(j*.31)*(.34+.68*rand()));
    g.closePath();g.fill();g.restore();
  }
  g.restore();
}

// Hold a single reusable master while this copy is selected. It contains
// only generated pigment. No scan or user-provided canvas enters the cache.
let cached;
export function pressingMap(item,size=768){
  const v=resin(item);
  if(!v)return null;
  const seed=copySeed(item),key=JSON.stringify([seed,v]);
  if(cached?.key!==key){
    const master=document.createElement('canvas'),n=896;
    master.width=master.height=n;
    const g=master.getContext('2d'),random=generator(seed);
    if(v.finish==='marble')marble(g,n,v,random);
    else{
      g.fillStyle=v.base;g.globalAlpha=1-.0074*v.translucency;
      g.fillRect(0,0,n,n);g.globalAlpha=1;
      if(v.finish==='splatter')flecks(g,n,v,random);
    }
    cached={key,master};
  }
  const tile=document.createElement('canvas');tile.width=tile.height=size;
  const g=tile.getContext('2d');g.imageSmoothingQuality='high';
  g.drawImage(cached.master,0,0,size,size);
  return tile;
}

// The deck's saved tint belongs to its idle/Spotify record. A physical
// copy with no usable artwork or finish keeps the plain black shellac.
const black=[0,0,0];
export const platterPigment=(lp,saved)=>lp?black:saved;

// selectMedium already supplies the correct full-face scan as art.disc.
// Flatten its unused transparency onto black, as on the travelling LP.
// Never cache a scan or infer transparent PVC from an image's alpha.
export function platterMap(item,size=768){
  if(!item||item.format==='cd')return null;
  const map=pressingMap(item,size);
  if(map)return map;
  const scan=item.art?.disc;
  if(!scan||!(scan.width>0&&scan.height>0))return null;
  try{
    const tile=document.createElement('canvas');tile.width=tile.height=size;
    const g=tile.getContext('2d',{alpha:false});
    g.fillStyle='#161518';g.fillRect(0,0,size,size);
    g.imageSmoothingQuality='high';
    g.drawImage(scan,0,0,size,size);
    return tile;
  }catch{return null}
}

// A disposed or unreadable scan must not prevent a copy from playing.
// Test the label before uploading it or reading software-renderer pixels.
export function platterLabel(item,draw){
  const side=labelOf(item),scan=item.art?.disc;
  if(!side&&!scan)return draw(item);
  for(const image of [side,scan]){
    if(!image||!(image.width>0&&image.height>0))continue;
    try{
      const label=draw(image===side?item:{...item,art:{disc:scan}});
      label.getContext('2d').getImageData(0,0,1,1);
      return label;
    }catch{/* Try the full-face centre, then generated stationery. */}
  }
  return draw({...item,art:null});
}
