import {PLAYER} from './bay-anchors.js';
import {projectPoint} from './bay-layout.js';
import {mm,playerPoint} from './dimensions.js';
import {PIVOT_X,PIVOT_Y,PIVOT_Z} from './needle-drop.js';
import {CLEAR,PARK,SWEEP} from './mechanics.js';

// Soundbox and tube centreline in model/reproducer.py. The stationary
// bearing is deliberately excluded. The fourth coordinate is the grip radius.
const HEAD=[1.54,-1.02,2.532,.285];
const GRIPS=[HEAD,[1.40,-.764,2.55,.105],[1.52,-.66,2.56,.105],
  [1.55,-.505,2.58,.105],[1.584,-.35,2.603,.105],[1.593,-.225,2.62,.105],
  [1.602,-.101,2.64,.11],[1.616,.10,2.665,.12],[1.63,.30,2.69,.13],
  [1.66,.505,2.72,.14],[1.69,.71,2.75,.15]];

export function armPoint(angle,lift,[x,y,z]=HEAD){
  const c=Math.cos(angle),s=Math.sin(angle),cp=Math.cos(lift),sp=Math.sin(lift);
  const dx=x-PIVOT_X,dy=y-PIVOT_Y,dz=z-PIVOT_Z;
  const tilted=cp*dy+sp*dz;
  return playerPoint([PIVOT_X+c*dx-s*tilted,PIVOT_Y+s*dx+c*tilted,PIVOT_Z+cp*dz-sp*dy]);
}

function project(rig,rect,grip,angle,lift){
  const point=armPoint(angle,lift,grip),pixel=projectPoint(rig,point);
  if(!pixel)return null;
  const z=rig.front.reduce((sum,n,i)=>sum+n*(rig.eye[i]-point[i]),0);
  const scale=(rig.perspective?rig.focal/z:rig.scale)*PLAYER*rect.width/rig.width;
  const u=pixel[0]/rig.width,v=pixel[1]/rig.height;
  return {x:rect.left+u*rect.width,y:rect.top+v*rect.height,scale,u,v,z,point};
}

function pick({rig,arm,lift,walk},rect,e,blocked){
  if(!rect.width||!rect.height||rig.front[2]<.06)return null;
  const padding=e.pointerType==='touch'?12:4;
  for(const grip of GRIPS){
    const p=project(rig,rect,grip,arm,lift);
    if(!p||p.u<0||p.u>=1||p.v<0||p.v>=1||p.z>=rig.far)continue;
    if(Math.hypot(p.x-e.clientX,p.y-e.clientY)>grip[3]*p.scale+padding)continue;
    const back=rig.eye.map((v,i)=>v-p.point[i]);
    if(walk&&Math.hypot(...back)>1500*mm)continue;
    if(blocked){
      const origin=rig.perspective?rig.eye.map((v,i)=>v-back[i]*rig.near/p.z):
        p.point.map((v,i)=>v+rig.front[i]*(p.z-rig.near));
      if(blocked(origin,p.point,p.u,p.v,p.z))continue;
    }
    return grip;
  }
  return null;
}

// Project the real raised sweep into the current camera. Nearest point on
// each short arc chord works even at grazing angles where intersecting a
// horizontal plane amplifies small finger movements. Keep the grab offset.
function sweep(rig,rect,hold,e){
  const origin=project(rig,rect,hold.grip,hold.start,CLEAR);
  if(!origin)return null;
  const x=origin.x+e.clientX-hold.x,y=origin.y+e.clientY-hold.y;
  let a=project(rig,rect,hold.grip,PARK,CLEAR),best=null;
  const steps=36,increment=(SWEEP-PARK)/steps;
  for(let i=1;i<=steps;i++){
    const b=project(rig,rect,hold.grip,PARK+increment*i,CLEAR);
    if(a&&b){
      const dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
      const distance=Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
      if(!best||distance<best.distance)best={distance,angle:PARK+increment*(i-1+t),scale:b.scale};
    }
    a=b;
  }
  if(!best)return null;
  const {distance,angle,scale}=best;
  // A release between the rest and the lead-in, past the label or
  // well away from the swing path cancels without changing transport.
  const inside=e.clientX>=rect.left&&e.clientX<rect.left+rect.width&&
    e.clientY>=rect.top&&e.clientY<rect.top+rect.height;
  const valid=inside&&distance<=.38*scale+(e.pointerType==='touch'?14:6)&&(angle<=.03||angle>=.145);
  return {angle,valid,drop:angle>.03?null:Math.max(0,Math.min(1,angle/SWEEP))};
}

export function createTonearm(callbacks,state,wake,blocked){
  let hold=null,pending=null;
  function ready(s){
    return callbacks.onArmDrop&&!s.disabled&&s.rig&&!s.cd&&(!s.lp||s.lp.position===2)&&
      s.mode!==true&&(!callbacks.canGrabArm||callbacks.canGrabArm());
  }
  function matches(s,source){
    // Rebuilding a rig at the same camera is normal. Changing views or
    // walking away with the button held must not leave a remote grip.
    return s.rig&&s.mode===source.mode&&!!s.walk===source.walk&&
      s.rig.eye.every((n,i)=>Math.abs(n-source.eye[i])<.01)&&
      s.rig.front.every((n,i)=>Math.abs(n-source.front[i])<.01)&&
      s.lp?.item===source.item&&(s.lp?.track??s.track)===source.track;
  }
  function release(){
    const {events,element,id,cursor}=hold;
    hold=null;events.abort();
    element.style.cursor=cursor;
    if(element.hasPointerCapture?.(id))element.releasePointerCapture(id);
  }
  function cancel(){
    if(!hold&&!pending)return;
    if(hold)release();
    pending=null;wake();
  }
  function key(e){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel()}
  }
  function update(e){
    if(e.pointerId!==hold?.id)return;
    e.stopImmediatePropagation();
    if(e.type==='pointercancel'||e.type==='lostpointercapture'){cancel();return}
    const s=state();
    if(!ready(s)||!matches(s,hold.source)){cancel();return}
    const {element,x,y}=hold;
    const moved=hold.moved||Math.hypot(x-e.clientX,y-e.clientY)>(e.pointerType==='touch'?6:3);
    const target=moved?sweep(s.rig,element.getBoundingClientRect(),hold,e):null;
    if(moved){
      hold.moved=true;
      if(target)hold.angle=target.angle;
      element.style.cursor=target?.valid?'grabbing':'not-allowed';
      wake();
    }
    if(e.type!=='pointerup')return;
    if(moved&&!target?.valid){cancel();return}
    const drop={angle:hold.angle,source:hold.source};
    release();pending=drop;wake();
    const done=()=>{if(pending===drop){pending=null;wake()}};
    // Commit one command only on release. Hold the pickup clear while a
    // selected file or external transport confirms the seek.
    try{
      const result=callbacks.onArmDrop(target?.drop);
      if(result?.then)Promise.resolve(result).then(done,done);else done();
    }catch(error){done();throw error}
  }
  function pointer(e,element){
    if(hold||pending||e.button!==0||e.isPrimary===false)return false;
    const s=state();
    if(!ready(s))return false;
    const grip=pick(s,element.getBoundingClientRect(),e,blocked);
    if(!grip)return false;
    const events=new AbortController(),options={capture:true,signal:events.signal};
    hold={element,events,grip,id:e.pointerId,x:e.clientX,y:e.clientY,start:s.arm,angle:s.arm,
      cursor:element.style.cursor,source:{eye:s.rig.eye,front:s.rig.front,mode:s.mode,
        walk:!!s.walk,item:s.lp?.item,track:s.lp?.track??s.track}};
    for(const name of ['pointermove','pointerup','pointercancel'])window.addEventListener(name,update,options);
    element.addEventListener('lostpointercapture',update,options);
    window.addEventListener('blur',cancel,options);
    window.addEventListener('keydown',key,options);
    document.addEventListener('visibilitychange',cancel,options);
    element.setPointerCapture?.(e.pointerId);
    element.style.cursor='grabbing';e.preventDefault();wake();
    return true;
  }
  function hit(e,element){
    if(hold||pending)return false;
    const s=state();
    return !!(ready(s)&&pick(s,element.getBoundingClientRect(),e));
  }
  return {pointer,hit,cancel,get angle(){
    if(hold||pending){
      const s=state();
      if(!matches(s,(hold||pending).source)||hold&&!ready(s))cancel();
    }
    return hold?.angle??pending?.angle??null;
  }};
}
