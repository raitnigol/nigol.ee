import {BAY,FURNITURE,PARQUET} from './bay-anchors.js';
import {mm,eyeHeight} from './dimensions.js';
import {makeRig} from './victor-camera.js';
import {cabinetIntersect,hitSlot} from './bay-layout.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const clearance=220*mm,velocity=1300*mm;
const deskX=8.3*FURNITURE+clearance,deskY=4.36*FURNITURE+clearance;
export const entrance=Object.freeze({x:-4.4,y:-11.85,yaw:1.30,tilt:.43});

// The camera stays at eye level. Sweep each axis independently to slide
// along the sideboard without tunnelling through it on a slow frame.
export function stepWalk(p,forward,strafe,seconds,hidden=[]){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const distance=velocity*clamp(seconds,0,.1)/Math.max(1,Math.hypot(forward,strafe));
  const n=Math.max(1,Math.ceil(distance/(40*mm)));
  const dx=(strafe*c-forward*s)*distance/n,dy=(forward*c+strafe*s)*distance/n;
  let {x,y}=p;
  const sofa=!hidden.includes('sofa'),left=(hidden.includes('wall unit')?-15.7:-12.25)+clearance;
  const blocked=(u,v)=>Math.abs(u)<deskX&&Math.abs(v)<deskY;
  for(let i=0;i<n;i++){
    const u=clamp(x+dx,left,15.6-clearance);
    if(!blocked(u,y))x=u;
    const v=clamp(y+dy,-18.68+clearance,15.07-clearance);
    if(!blocked(x,v))y=v;
    if(sofa&&x>8.3-clearance&&y>3.1-clearance){
      if(x-8.3<y-3.1)x=8.3-clearance;
      else y=3.1-clearance;
    }
  }
  return {...p,x,y};
}

export function walkRig(p,w,h){
  if(!p)return null;
  const eye=[p.x,p.y,PARQUET+eyeHeight];
  return makeRig({eye,target:eye,distance:1,perspective:true,span:1.12,minWidth:.86,minTilt:-1.38},p.yaw,p.tilt,eye,w,h);
}

// Only the nearby, visible shelf is in reach. Use the same slot ray and
// published placement list as the full browser, including an empty collection.
export function walkPick(rig,bay,hidden,x=rig.ox,y=rig.oy){
  if(!bay?.enabled||bay.focus||hidden.includes('wall unit'))return null;
  const hit=cabinetIntersect(rig,x,y);
  if(!hit||(!bay.collection&&hit.bay!==0)||
    Math.hypot(BAY.frontX-rig.eye[0],hit.y-rig.eye[1])>1250*mm)return null;
  const part=hitSlot(rig,x,y,bay.deskId,bay.collection?.placed);
  return {bay:hit.bay,id:part&&(part.bay??0)===hit.bay?part.item.id:null};
}

export function mountWalk(scene,{camera,open,bay,hidden,begin,end}){
  const stage=scene.parentElement,anchor=stage.querySelector('#overhead');
  if(!anchor)return;
  const abort=new AbortController();
  const on=(node,type,fn,capture=false)=>node.addEventListener(type,fn,{capture,signal:abort.signal});
  const toggle=document.createElement('button'),hud=document.createElement('div');
  toggle.type='button';toggle.textContent='Walk';toggle.setAttribute('aria-pressed','false');
  toggle.title='Walk around the room';anchor.after(toggle);
  hud.hidden=true;hud.className='walk-hud';
  hud.innerHTML='<span class="walk-guide glass"><span>WASD to move · Drag to look</span><button type="button" aria-label="Browse shelf" aria-keyshortcuts="E" hidden>Browse shelf</button></span>'+
    '<span class="walk-pad">'+['W','A','S','D'].map((k,i)=>'<button type="button" class="glass" data-key="Key'+k+'" aria-label="Move '+['forward','left','back','right'][i]+'">'+['↑','←','↓','→'][i]+'</button>').join('')+'</span>';
  stage.append(hud);
  const reach=hud.querySelector('.walk-guide button'),held=new Set();
  let pose=null,drag=null,frame=0,last=0;
  const enabled=()=>!!pose&&!bay()?.focus;
  function pick(event){
    const rect=scene.getBoundingClientRect();
    const rig=walkRig(pose,rect.width,rect.height);
    return walkPick(rig,bay(),hidden(),event?event.clientX-rect.left:undefined,event?event.clientY-rect.top:undefined);
  }
  function pause(){
    held.clear();drag=null;cancelAnimationFrame(frame);frame=0;
  }
  function render(){
    camera(pose);
    reach.hidden=!pick();
  }
  function sync(){
    if(!pose)return;
    if(!enabled()||document.hidden){pause();return}
    pose=stepWalk(pose,0,0,0,hidden());render();
  }
  function browse(e){
    if(!enabled())return;
    const target=pick(e);
    if(target)open(target.bay,e?target.id:null);
  }
  function stop(){
    if(!pose)return;
    pause();pose=null;camera(null);hud.hidden=true;
    stage.classList.remove('walking');toggle.setAttribute('aria-pressed','false');
    end();
  }
  on(toggle,'click',()=>{
    if(pose){stop();return}
    begin();pose={...entrance};stage.classList.add('walking');hud.hidden=false;
    toggle.setAttribute('aria-pressed','true');scene.querySelector('canvas')?.focus({preventScroll:true});render();
  });
  const rotate=(dx,dy)=>{pose={...pose,yaw:(pose.yaw+dx)%(2*Math.PI),tilt:clamp(pose.tilt+dy,-1.34,1.42)}};
  const axis=(a,b)=>Number(held.has(a))-Number(held.has(b));
  function step(now){
    frame=0;
    if(!enabled()||!held.size)return;
    const dt=clamp((now-last)/1000,0,.1);last=now;
    rotate(axis('ArrowLeft','ArrowRight')*dt*1.65,axis('ArrowDown','ArrowUp')*dt*1.35);
    pose=stepWalk(pose,axis('KeyW','KeyS'),axis('KeyD','KeyA'),dt,hidden());
    render();frame=requestAnimationFrame(step);
  }
  function press(key){
    held.add(key);
    // Give a quick tap a single, small step even between two slow renders.
    if(!frame){last=performance.now()-1000/60;step(last+1000/60)}
  }
  on(document,'keydown',e=>{
    if(!enabled()||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||
      e.target.closest('input,textarea,select,[contenteditable],dialog,[role=dialog]')||
      !/^(Key[WASDE]|Arrow(Up|Down|Left|Right)|Escape|Home)$/.test(e.code))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(e.code==='Escape'||e.code==='Home')stop();
    else if(e.code==='KeyE')browse();
    else press(e.code);
  },true);
  on(document,'keyup',e=>held.delete(e.code),true);
  on(window,'blur',pause);on(document,'visibilitychange',sync);on(window,'resize',sync);
  on(reach,'click',()=>browse());
  for(const b of hud.querySelectorAll('[data-key]')){
    on(b,'pointerdown',e=>{b.setPointerCapture(e.pointerId);press(b.dataset.key)});
    on(b,'lostpointercapture',()=>held.delete(b.dataset.key));
  }
  // Take over the canvas only for Walk. Other views retain their original
  // pitch, needle, and orbit controls, even after a renderer fallback.
  function pointer(e){
    if(!enabled())return;
    e.stopPropagation();
    if(e.type==='pointerdown'&&e.button===0&&!drag){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      e.target.setPointerCapture(e.pointerId);return;
    }
    if(!drag||drag.id!==e.pointerId)return;
    if(e.type==='pointermove'){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:true};
      const rate=2/Math.max(350,scene.clientHeight);
      rotate(dx*rate,-dy*rate);render();
    }else{
      const tap=!drag.moved&&e.type==='pointerup';drag=null;
      if(tap)browse(e);
    }
  }
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])on(scene,type,pointer,true);
  return {stop,sync,destroy(){stop();abort.abort();toggle.remove();hud.remove()}};
}
