import {shelfPlan} from './shelf-plan.js';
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
function slot(item,left,setback,width,angle,front,bay=0,roll=0,lift=0){
  const cd=item.format==='cd',b=BAYS[bay],z=cd?b.cdZ:b.vinylZ;
  const base=bayPoint(left,setback,z+.002+lift*scale,bay);
  const c=Math.cos(angle),s=Math.sin(angle);
  const depth=front?item.thickness:(item.depthMm??(cd?142:315));
  const height=item.heightMm??(cd?125:315);
  const point=(u,h,d=0)=>{
    const x=u*Math.cos(roll)-h*Math.sin(roll);
    return [base[0]-scale*(x*s+d*c),base[1]+scale*(x*c-d*s),base[2]+scale*(u*Math.sin(roll)+h*Math.cos(roll))];
  };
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
export function arrangePublic(items,plan){
  const {placed,overflow}=shelfPlan(items,plan);
  return {placed:placed.map(p=>({...p,...slot(p.item,p.left,p.setback,p.width,p.angle,p.front,p.bay,p.roll,p.lift)})),overflow};
}

// A custom layout can leave gaps anywhere. Fall back in cabinet order,
// independent of catalogue order. An empty shelf keeps the sampler framing.
export function occupiedBay(placed,preferred){
  const occupied=i=>placed.some(p=>p.bay===i);
  if(occupied(preferred))return preferred;
  return Math.max(0,BAYS.findIndex((_,i)=>occupied(i)));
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
      const left=Math.min(...target.map(s=>s.minX)),right=Math.max(...target.map(s=>s.maxX));
      const cd=zoom==='cd',rowHeight=Math.max(...target.map(s=>s.high!=null?s.high+s.bottom:s.height))*scale;
      const z=(cd?b.cdZ:b.vinylZ)+rowHeight/2;
      const minWidth=Math.max(cd?1.43:.54,(right-left+(cd?17:9))*scale);
      const span=cd?Math.max(1.48,rowHeight+.36):spines.length?.86:Math.max(3.04,rowHeight+.3);
      return view((left+right)/2,cd?8:5,z,cd?.016:0,span,minWidth,3.55);
    }
  }
  // Frame the music, leaving the book rows outside the close-up. Allow for
  // tall CD boxes, but keep the same framing when a row is empty.
  let cdHeight=125;
  for(const s of placed)if(s.bay===bay&&s.item.format==='cd')cdHeight=Math.max(cdHeight,s.high!=null?s.high+s.bottom:s.height);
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
    const across=((p[1]+d*ray[1])*c-(p[0]+d*ray[0])*s)/scale,up=(p[2]+d*ray[2])/scale;
    const r=part.roll||0,u=across*Math.cos(r)+up*Math.sin(r),h=up*Math.cos(r)-across*Math.sin(r);
    if(u>=0&&u<=part.width&&h>=0&&h<=part.height){nearest=d;match=part}
  }
  return match;
}
