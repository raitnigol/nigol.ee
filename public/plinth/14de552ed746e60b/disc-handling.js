import {cdPose} from './cd-motion.js';
import {mm} from './dimensions.js';
import {discRadius,transferPose} from './lp-motion.js';
import {projectPoint} from './bay-layout.js';

const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const minus=(a,b)=>a.map((v,i)=>v-b[i]);

// Intersect the actual carrier or disc plane. A screen-space circle would
// also grab the empty air above the foreshortened platter and the drawer.
export function gripPath(rig,item,phase,x,y){
  const cd=item.format==='cd',cover=phase===0;
  if(!rig.perspective||phase>2||cd&&cover)return null;
  const frame=n=>(cd?cdPose:transferPose)(item,n).disc;
  const f=frame(phase);
  const ray=rig.front.map((v,i)=>-v+(rig.right[i]*(x-rig.ox)+rig.up[i]*(rig.oy-y))/rig.focal);
  const t=dot(minus(f.center,rig.eye),f.normal)/dot(ray,f.normal);
  if(!Number.isFinite(t)||t<=0)return null;
  const p=ray.map((v,i)=>rig.eye[i]+v*t-f.center[i]);
  if(cover){
    if(Math.abs(dot(p,f.right))>item.depthMm*mm/2||Math.abs(dot(p,f.up))>item.heightMm*mm/2)return null;
  }else if(Math.hypot(...p)>(cd?60*mm:discRadius))return null;
  const start=projectPoint(rig,f.center);
  if(!start)return null;
  const targets=cd?[3-phase]:cover?[1]:phase===2?[1]:[2,0];
  const routes=[];
  for(const n of targets){
    const target=projectPoint(rig,frame(n).center);
    if(!target)continue;
    const axis=minus(target,start),distance=Math.hypot(...axis);
    if(distance<4)continue;
    routes.push({n,axis,distance});
  }
  return routes.length?{phase,routes}:null;
}

// A grab at the edge travels as far as a grab at the hub. Pointer movement
// drives only the distance, leaving height, tilt and clearance to the rig.
export function gripPosition({phase,routes},dx,dy){
  let value=phase,best=0;
  for(const {n,axis,distance} of routes){
    const along=(axis[0]*dx+axis[1]*dy)/distance;
    if(along<=best)continue;
    best=along;
    value=phase+(n-phase)*Math.min(1,along/distance);
  }
  return value;
}
export function gripSeat(phase,position,cancel){
  if(cancel||Math.abs(position-phase)<.53)return phase;
  return phase+Math.sign(position-phase);
}

export function bindHandling(face,player,rigForDesk){
  const abort=new AbortController();
  const on=(target,name,fn,capture=false)=>target.addEventListener(name,fn,{capture,signal:abort.signal});
  let active=null,suppress=false;
  function hit(e){
    const source=player.grippable;
    if(!source)return;
    const b=face.getBoundingClientRect(),rig=rigForDesk(b);
    if(!rig)return;
    const path=gripPath(rig,source.item,source.phase,e.clientX-b.left,e.clientY-b.top);
    return path&&{...source,path};
  }
  on(face,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||active)return;
    suppress=false;
    const pick=hit(e);
    if(!pick)return;
    active={...pick,id:e.pointerId,x:e.clientX,y:e.clientY};
    face.setPointerCapture(e.pointerId);
  });
  function drag(e){
    if(active?.id!==e.pointerId)return;
    const dx=e.clientX-active.x,dy=e.clientY-active.y;
    if(!active.token&&Math.hypot(dx,dy)<5)return;
    suppress=true;
    active.token??=player.grab(active.item,active.phase);
    if(!active.token){finish();return}
    face.style.cursor='grabbing';
    active.token.seek(gripPosition(active.path,dx,dy));
  }
  on(face,'pointermove',drag);
  function finish(cancel=true){
    if(!active)return false;
    const {id,token,item,phase}=active;
    active=null;
    if(face.hasPointerCapture(id))face.releasePointerCapture(id);
    face.style.cursor='';
    if(token)token.drop(cancel);
    else if(!cancel&&item.format==='vinyl'){
      player.tapRecord(item,phase);
    }
    return true;
  }
  on(face,'pointerup',e=>{if(active?.id===e.pointerId){drag(e);finish(false)}});
  for(const name of ['pointercancel','lostpointercapture'])on(face,name,e=>{if(active?.id===e.pointerId)finish()});
  on(face,'click',e=>{if(suppress&&e.detail){suppress=false;e.stopImmediatePropagation();e.preventDefault()}},true);
  on(window,'blur',()=>finish());
  on(document,'visibilitychange',()=>{if(document.hidden)finish()});
  return {hit,cancel:()=>finish(),get dragging(){return !!active?.token},destroy(){finish();abort.abort()}};
}
