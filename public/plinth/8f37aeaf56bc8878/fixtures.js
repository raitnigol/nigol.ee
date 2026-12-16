import {stations} from './broadcast.js';
import {DESK_X,DESK_Y} from './bay-anchors.js';
import {deskPoint} from './dimensions.js';
import {cdPoint,cdStand} from './cd-motion.js';
import {balconyPose,doorHit} from './balcony.js';

// The 88–108 MHz span matches the tuner control, inset from the brass rim.
const tuning=stations.map(({fm})=>5.18*((Number(fm)-88)/20-.5));
const [lampX,lampY]=deskPoint([6.01,2.13,0]);
const [left,frontEdge]=cdPoint([cdStand.left,cdStand.front,0]);
const [rightEdge,back]=cdPoint([cdStand.right,cdStand.back,0]);

// Coordinates are the hinge pivots in model/annelinn.py, in Blender units.
export const initialFixtures=Object.freeze({lamp:null,ceiling:true,doors:Object.freeze([0,0,0,0,0,0]),vent:0,balcony:0,station:-1});
export const centres=[-3.65,-9.6,-15.55,2.12,7.53,12.94];
export const lampOn=(state,sunlit)=>state.lamp??!sunlit;
export function fixturePose(name,state){
  if(!name)return;
  if(name==='balcony')return balconyPose(state.balcony||0);
  if(name==='sash'&&state.vent){
    const t=.16*state.vent,c=Math.cos(t),s=Math.sin(t);
    return {pin:[0,17.58,-1.59],m:[1,0,0,0,c,s,0,-s,c]};
  }
  if(name==='tuner')return {pin:[0,0,0],m:[1,0,0,0,1,0,0,0,1],shift:tuning[state.station]||0};
  if(!name.startsWith('door'))return;
  const i=Number(name.slice(4)),j=i>>1,side=i%2?1:-1;
  if(!state.doors[j])return;
  const t=side*state.doors[j]*1.48,c=Math.cos(t),s=Math.sin(t);
  return {pin:[j<3?-12.43:-12.15,centres[j]+side*(j<3?2.805:2.535),0],m:[c,s,0,-s,c,0,0,0,1]};
}
export function liveSurface(tag,state,pose){
  return !!pose||tag==='loggia'||tag==='interior'||tag==='sash'||tag==='dial'||tag==='ceiling'&&!state.ceiling;
}
export function ventilate(air,state){
  air.vent=state.vent;
  air.balcony=state.balcony||0;
  // Both renderers use this indoor breeze. Preserve the fully open draft
  // and follow the moving sash all the way to a complete stop.
  air.breeze*=Math.max(2.1*state.vent,1.35*air.balcony);
  return air;
}

// Share the perspective ray for mouse, touch and locked-pointer Walk.
export function fixtureHit(rig,x,y,hidden,state){
  if(!rig?.perspective)return null;
  const {eye,right,up,front,ox,oy,focal}=rig;
  const dir=front.map((v,i)=>-v+(right[i]*(x-ox)+up[i]*(oy-y))/focal);
  let nearest=doorHit(eye,dir,state.balcony),result=nearest<Infinity?'balcony':null;
  if(eye[1]>=17.78)return result;
  function box(id,a,b,c,w,d,h){
    let lo=0,hi=nearest;
    const center=[a,b,c],half=[w,d,h];
    for(let i=0;i<3;i++){
      const delta=center[i]-eye[i],r=half[i];
      if(Math.abs(dir[i])<1e-8){if(Math.abs(delta)>r)return;continue}
      const u=(delta-r)/dir[i],v=(delta+r)/dir[i];
      lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
      if(lo>hi)return;
    }
    nearest=lo;result=id;
  }
  box(null,DESK_X,DESK_Y,-5.5,6.3,3.3,3.65);
  box(null,(left+rightEdge)/2,(frontEdge+back)/2,-5.13,(rightEdge-left)/2,(back-frontEdge)/2,4.15);
  box(null,DESK_X-.6,DESK_Y+1.2,1.7,1.66,1.15,1.7);
  box('lamp',lampX,lampY,1.45,1.32,1.32,1.01);
  box('lamp',lampX,lampY,-.43,.57,.57,.96);
  box('ceiling',1.43,-37.61,2.4,.46,.21,.49);
  box('ceiling',3,-23,13.58,1.74,1.74,.44);
  box('ceiling',-5,5,12.25,1.73,1.73,1.32);
  box('ceiling',-4,-4,10.05,1.58,1.58,1.22);
  box('window',-2.305,17.58-.78*state.vent,3.25,3.04,.17+.78*state.vent,4.87);
  if(!hidden.includes('sofa'))box('sofa',18.7,8.8,-5.4,3.3,5.63,3.25);
  if(!hidden.includes('wall unit')){
    box('radio',-13.9,2.98,.04,1.43,3.08,2.04);
    centres.forEach((v,i)=>{
      const reach=state.doors[i]*1.34;
      box('cabinet'+i,(i<3?-12.42:-12.17)+reach,v,i<3?-5.89:-5.66,.25+reach,i<3?2.84:2.58,i<3?2.7:3.1);
    });
  }
  return result;
}
export function fixtureAt(rig,cv,event,hidden,state){
  if(!rig?.perspective)return null;
  const rect=cv.getBoundingClientRect();
  return fixtureHit(rig,(event.clientX-rect.left)*rig.width/rect.width,(event.clientY-rect.top)*rig.height/rect.height,hidden,state);
}

// Load the opposite lamp exposure only on demand. A daylight pair must
// arrive together or the moving cloud shadows would reveal the old lamp.
export function lampPlates(load,dispose=()=>{}){
  const cache=new Map();
  let stopped=false;
  function release(pair){if(pair?.light){dispose(pair.light);if(pair.cloud)dispose(pair.cloud)}}
  return {
    get(state,sunlit,night,wake,golden=false){
      if(stopped||lampOn(state,sunlit)===!sunlit)return null;
      const key=golden?'golden':sunlit?'sun':night?'night':'dusk';
      if(!cache.has(key)){
        cache.set(key,null);
        const keys=sunlit?[key,'cloud']:[key];
        Promise.allSettled(keys.map(k=>load('cafe-textures/switch-'+k+'.webp'))).then(results=>{
          if(stopped||results.some(r=>!r.value)){
            for(const r of results)if(r.value)dispose(r.value);
            if(!stopped){cache.set(key,{unavailable:true});wake()}
            return;
          }
          cache.set(key,{light:results[0].value,cloud:results[1]?.value});wake();
        });
      }
      return cache.get(key);
    },
    retry(){for(const [key,pair] of cache)if(pair?.unavailable)cache.delete(key)},
    destroy(){stopped=true;cache.forEach(release);cache.clear()}
  };
}
