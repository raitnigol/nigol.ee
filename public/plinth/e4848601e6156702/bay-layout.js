import {cdPoint,cdLayout} from './cd-motion.js';
import {makeRig} from './victor-camera.js';
import {deskPoint} from './dimensions.js';
import {BAY,BAYS,FURNITURE} from './bay-anchors.js';
import {PRESSINGS} from './pressings.js';

// Slot origins are the lower left of the visible edge, in the Blender model.
// U goes right on the facing, V goes toward the viewer. Depth grows away.
const scale=BAY.unitsPerMm;
export function bayPoint(x,y,z=0,bay=0){
  const b=BAYS[bay];
  return [b.frontX-y*scale,b.centerY+(x-b.usableMm/2)*scale,z];
}
function slot(item,left,setback,width,angle,front,bay=0){
  const cd=item.format==='cd',b=BAYS[bay],z=cd?b.cdZ:b.vinylZ;
  const base=bayPoint(left,setback,z+.002,bay);
  const c=Math.cos(angle),s=Math.sin(angle);
  const depth=front?item.thickness:(item.depthMm??(cd?142:315));
  const height=item.heightMm??(cd?125:315);
  const point=(u,h,d=0)=>[base[0]-scale*(u*s+d*c),base[1]+scale*(u*c-d*s),base[2]+scale*h];
  return {item,front,width,depth,height,point,left,setback,angle,base,
    corners:[point(0,height),point(width,height),point(width,0),point(0,0)]};
}
export function arrangeBay(items){
  const result=[], ids=new Set();
  const next={cd:188,vinyl:307};
  // Separate cradle and edge positions. Removing one never renumbers another.
  const features={
    'cd-01':[18,23,.046],'cd-03':[324,27,-.025],'cd-12':[482,23,-.055],
    'lp-01':[6,5,.405],'lp-02':[344.5,130,-.405]
  };
  for(const item of items){
    if(ids.has(item.id)||!Object.hasOwn(next,item.format)||!Number.isFinite(item.thickness)||item.thickness<=0)
      throw Error('Invalid sample copy');
    ids.add(item.id);
    const cd=item.format==='cd';
    const face=features[item.id];
    const part=face?slot(item,...face.slice(0,2),item.depthMm||(cd?142:315),face[2],true):
      slot(item,next[item.format],cd?9+result.length%4*1.5:5+result.length%3,item.thickness,0,false);
    if(!face)next[item.format]=Math.round((next[item.format]+item.thickness+1)*10)/10;
    for(const d of [0,part.depth])for(const w of [0,part.width]){
      const [x,y,z]=part.point(w,part.height,d);
      if(x<BAY.backX||x>BAY.frontX||y<BAY.minY||y>BAY.maxY||z>(cd?BAY.cdCeilingZ:BAY.vinylCeilingZ))throw Error('Sample exceeds the cabinet');
    }
    result.push(part);
  }
  return result;
}
// The three bays have identical clearances. Work in tenths of a millimetre
// until the final rigid transform. Round mounted footprints outwards.
const gap=10,capacity=Math.min(...BAYS.map(b=>Math.floor(10*b.usableMm)));
const depthLimit=Math.min(...BAYS.map(b=>(b.frontX-b.backX)/scale))-1;
const footprint=item=>Math.ceil(item.thickness*10);
function fits(item){
  const cd=item.format==='cd';
  if(cd?!['jewel','double','slim','box','digipak'].includes(item.kind):item.format!=='vinyl'||!['single','gatefold','box'].includes(item.kind))return false;
  const {depthMm:d,heightMm:h,thickness:t}=item;
  if(![d,h,t].every(n=>Number.isFinite(n)&&n>0)||d>depthLimit-1||footprint(item)>capacity)return false;
  return BAYS.every(b=>h*scale+.002<(cd?b.cdCeilingZ-b.cdZ:b.vinylCeilingZ-b.vinylZ));
}

// First establish how many fit edge-on. The display stands may use spare
// space only. Never remove a copy from a row in order to showcase another.
function pack(items,limit=capacity){
  const rows=[];
  let used=0;
  for(const item of items){
    const width=footprint(item);
    if(!used||used+gap+width>limit){
      if(rows.length===BAYS.length)break;
      rows.push([]);
      used=0;
    }
    rows.at(-1).push(item);
    used+=width+(used?gap:0);
  }
  return rows;
}

// Minimise the widest row without reordering. A row is a contiguous range
// of one format. If the second format is shorter, use the same open bays.
function balanced(items,count){
  if(!items.length||count<=1)return items.length?[items]:[];
  let low=Math.max(...items.map(footprint)),high=capacity;
  while(low<high){
    const limit=Math.floor((high+low)/2);
    const rows=pack(items,limit);
    const fits=rows.length<=count && rows.at(-1).at(-1)===items.at(-1);
    if(fits)high=limit;else low=limit+1;
  }
  return pack(items,low);
}

function displayRow(row,bay){
  const cd=row[0].format==='cd';
  const ends=cd?[.04]:row.length>1?[.405,.44,.47]:[];
  const plans=ends.map(turn=>[turn,!cd?-turn:0]);
  if(!cd)plans.push([.02,0]);
  plans.push([0,0]);
  for(const [first,last] of plans){
    const poses=row.map((item,i)=>{
      const angle=i===0?first:i===row.length-1?last:0;
      const front=!!angle, c=Math.cos(angle),s=Math.sin(angle);
      const width=front?item.depthMm:item.thickness;
      const depth=front?item.thickness:item.depthMm;
      const span=Math.ceil(10*(c*width+Math.abs(s)*depth));
      const reach=Math.abs(s)*width+c*depth;
      const setback=Math.min(depthLimit-reach,cd?(front?6:9+i%4*1.1):5+i%3);
      return {angle,front,width,span,dx:Math.max(0,depth*s),dy:setback+Math.max(0,-width*s),setback};
    });
    if(poses.some(p=>p.setback<1))continue;
    // Leave room for a bookend between a display and its neighbouring spines.
    // A dense row of spines uses the standard one millimetre throughout.
    const spacing=poses.map((p,i)=>i===0?0:p.front||poses[i-1].front?70:gap);
    const used=poses.reduce((n,p,i)=>n+p.span+spacing[i],0);
    if(used>capacity)continue;
    let x=Math.floor((capacity-used)/2);
    return row.map((item,i)=>{
      const p=poses[i];
      x+=spacing[i];
      const minX=x/10;
      const part=slot(item,minX+p.dx,p.dy,p.width,p.angle,p.front,bay);
      x+=p.span;
      return {...part,bay,rowIndex:i,minX,maxX:x/10};
    });
  }
  throw Error('Unable to allocate an edge-on shelf row');
}

export function arrangePublic(items){
  const ids=new Set(),formats={cd:[],vinyl:[]};
  for(const item of items){
    if(item?.public!==true||typeof item.id!=='string'||!item.id.trim()||ids.has(item.id))
      throw Error('Invalid public copy');
    ids.add(item.id);
    if(fits(item))formats[item.format].push(item);
  }
  const compact=Object.values(formats).map(list=>pack(list));
  const count=Math.max(...compact.map(rows=>rows.length));
  const map=new Map();
  for(const rows of compact){
    balanced(rows.flat(),count).forEach((row,bay)=>{
      for(const part of displayRow(row,bay))map.set(part.item.id,part);
    });
  }
  const placed=[],overflow=[];
  for(const item of items){
    const part=map.get(item.id);
    if(part)placed.push(part);
    else overflow.push({item,overflow:true,bay:null});
  }
  return {placed,overflow};
}

export const slots=arrangeBay(PRESSINGS);
export const byId=new Map(slots.map(s=>[s.item.id,s]));
function lens(width,height,target,yaw,tilt,span,minWidth,distance){
  return makeRig({target,yaw,tilt,span,minWidth,distance,perspective:true,minTilt:0},yaw,tilt,target,width,height);
}
export function shelfRig(width,height,zoom,bay=0,placed=slots){
  const b=BAYS[bay];
  const view=(x,d,z,tilt,span,minWidth,distance)=>({
    ...lens(width,height,bayPoint(x,d,z,bay),Math.PI/2,tilt,span,minWidth,distance),bay
  });
  if(placed===slots&&bay===0){
    if(zoom==='cd')return view(239,8,b.cdZ+125*scale/2,.016,1.58,1.43,3.55);
    if(zoom==='vinyl')return view(b.usableMm/2,5,b.vinylZ+315*scale/2,0,.86,.54,3.45);
  }
  if(zoom==='cd'||zoom==='vinyl'){
    const row=placed.filter(s=>s.bay===bay&&s.item.format===zoom);
    if(row.length){
      const spines=row.filter(s=>!s.front),target=spines.length?spines:row;
      const left=target[0].minX,right=target.at(-1).maxX;
      const cd=zoom==='cd',rowHeight=Math.max(...target.map(s=>s.height))*scale;
      const z=(cd?b.cdZ:b.vinylZ)+rowHeight/2;
      const minWidth=Math.max(cd?1.43:.54,(right-left+(cd?17:9))*scale);
      const span=cd?Math.max(1.48,rowHeight+.36):spines.length?.86:Math.max(3.04,rowHeight+.3);
      return view((left+right)/2,cd?8:5,z,cd?.016:0,span,minWidth,3.55);
    }
  }
  // Frame the music, leaving the book rows outside the close-up. Allow for
  // tall CD boxes, but keep the same framing when a row is empty.
  let cdHeight=125;
  for(const s of placed)if(s.bay===bay&&s.item.format==='cd')cdHeight=Math.max(cdHeight,s.height);
  const span=b.cdZ+cdHeight*scale-b.vinylZ;
  return view(b.usableMm/2,0,b.vinylZ+span/2+.07,.036,span+.76,b.usableMm*scale+.64,3.84);
}
export function deskRig(width,height,id,lookup=byId){
  const closeUp=(center,yaw,tilt,span,widthMin,distance)=>lens(width,height,deskPoint(center),
    yaw,tilt,span*FURNITURE,widthMin*FURNITURE,distance*FURNITURE);
  // A tighter lens clears the clock on the left and keeps the jewel case
  // legible even when the desk shares a portrait screen with the controls.
  if(lookup.get(id)?.item.format==='cd'){
    if(lookup.get(id).item.public){
      // Frame the highest corner of the moving lid as well as the open tray.
      const {hinge,w,h}=cdLayout(lookup.get(id).item);
      const extra=Math.max(0,hinge+w-252+.35*(h-125));
      return lens(width,height,cdPoint([0,38,47+extra*.53]),.105,.43,4.45+extra*.012,4.4,6.95);
    }
    return closeUp([-5.82,-1.34,.87],.102,.255,2.36,2.80,4.27);
  }
  // The sleeve stand has its own groove, separate from the record on the platter.
  if(lookup.get(id)?.item.public)return closeUp([-2.36,-.58,2.4],.13,.53,6.99,11.44,12.95);
  return closeUp([-4.82,-1.30,1.8],.26,.215,4.68,5.25,5.45);
}
export function projectPoint(rig,p){
  const d=axis=>axis.reduce((sum,v,i)=>sum+v*(p[i]-rig.eye[i]),0);
  const depth=-d(rig.front);
  if(depth<rig.near)return null;
  const k=rig.perspective?rig.focal/depth:rig.scale;
  return [rig.ox+d(rig.right)*k,rig.oy-d(rig.up)*k];
}
export function cabinetIntersect(rig,x,y){
  if(!rig.perspective)return null;
  const ray=rig.front.map((f,i)=>-f+(rig.right[i]*(x-rig.ox)+rig.up[i]*(rig.oy-y))/rig.focal);
  if(!(ray[0]<0))return null;
  for(const [bay,b] of BAYS.entries()){
    const depth=(b.frontX-rig.eye[0])/ray[0];
    if(depth<=0||!Number.isFinite(depth))continue;
    const y=rig.eye[1]+ray[1]*depth,z=rig.eye[2]+ray[2]*depth;
    if(y<b.minY||y>b.maxY)continue;
    if((z>=b.vinylZ&&z<=b.vinylCeilingZ)||(z>=b.cdZ&&z<=b.cdCeilingZ))return {depth,y,z,bay};
  }
  return null;
}
export function isCabinetHit(rig,canvas,event){
  const b=canvas.getBoundingClientRect();
  return !!cabinetIntersect(rig,(event.clientX-b.left)*rig.width/b.width,(event.clientY-b.top)*rig.height/b.height);
}
// Unproject each hit onto the front panel of its actual case, including the
// two turned display jackets. No oversized hit boxes hide neighbouring copies.
export function hitSlot(rig,x,y,selectedId=null,placed=slots){
  const ray=rig.front.map((f,i)=>-f+(rig.right[i]*(x-rig.ox)+rig.up[i]*(rig.oy-y))/rig.focal);
  let nearest=Infinity,match=null;
  for(const part of placed){
    if(part.item.id===selectedId||part.overflow)continue;
    const c=Math.cos(part.angle),s=Math.sin(part.angle);
    const p=rig.eye.map((v,i)=>v-part.base[i]);
    const d=-(p[0]*c+p[1]*s)/(ray[0]*c+ray[1]*s);
    if(!Number.isFinite(d)||d<rig.near||d>=nearest)continue;
    const u=((p[1]+d*ray[1])*c-(p[0]+d*ray[0])*s)/scale,h=(p[2]+d*ray[2])/scale;
    if(u>=0&&u<=part.width&&h>=0&&h<=part.height){nearest=d;match=part}
  }
  return match;
}
