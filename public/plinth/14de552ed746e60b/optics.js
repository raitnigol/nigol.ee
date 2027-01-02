import {DESK_X,DESK_Y} from './bay-anchors.js';
import {balconyGlass} from './balcony.js';
import {cdPoint} from './cd-motion.js';
import {grainAt} from './surface-detail.js';
import {tableLamp,pendant,bedroomLight,roomLighting,goldenLight} from './victor-lighting.js';
// Blender world space, Z up. A panorama for the table and one for the lower
// cabinet, with the same lighting index as the projected Cycles passes.
const origins=[[DESK_X,DESK_Y,.68],cdPoint([0,107.5,123])];
export async function loadProbes(load,modes=['dusk','night','sun']){
  const pair=await Promise.all(['room','cabinet'].map(area=>roomLighting(load,area+'-probe',modes)));
  return {room:pair[0],cabinet:pair[1]};
}
// Decode only the selected preset. The window owns the selection ticket:
// finishing a superseded request may warm a cache but cannot change the sky.
export function presetLighting(load,loadProbe=load,release=()=>{}){
  const lighting=[],closeups=[],probes={room:[],cabinet:[]};
  const gold=goldenLight(load,probes,loadProbe,release);
  const pending=new Map(),owned=[];
  let stopped=false,cloud,daylight;
  function keep(list,index,texture){
    if(texture){
      if(stopped){release(texture);return}
      owned.push(texture);
    }
    if(!stopped)list[index]=texture;
  }
  async function reflections(mode,i){
    const pair=await loadProbes(loadProbe,[mode]);
    for(const area of ['room','cabinet'])keep(probes[area],i,pair[area][0]);
  }
  const sunProbes=()=>daylight??=reflections('sun',2);
  async function prepareMode(mode){
    const tasks=[];
    if(mode==='sun'||mode==='golden'){
      cloud??=roomLighting(load,'light',['cloud']).then(([map])=>keep(lighting,3,map));
      tasks.push(cloud);
    }
    if(mode==='golden'){
      // Borrow the daylight probes only when an authored reflection failed.
      tasks.push(gold.prepare().then(()=>{
        if(!stopped&&(!probes.room[3]||!probes.cabinet[3]))return sunProbes();
      }));
    }else{
      const i=mode==='sun'?2:mode==='night'?1:0;
      tasks.push(roomLighting(load,'light',[mode]).then(([map])=>keep(lighting,i,map)),
        roomLighting(load,'record',[mode]).then(([map])=>keep(closeups,i,map)),
        i===2?sunProbes():reflections(mode,i));
    }
    await Promise.all(tasks);
  }
  return {
    lighting,closeups,probes,gold,
    prepare(value){
      if(stopped)return;
      const mode=value==='afterhours'?'night':value==='sun'||value==='golden'?value:'dusk';
      if(!pending.has(mode))pending.set(mode,prepareMode(mode));
      return pending.get(mode);
    },
    destroy(){
      if(stopped)return;
      stopped=true;gold.destroy();
      for(const texture of owned)release(texture);
      owned.length=lighting.length=closeups.length=probes.room.length=probes.cabinet.length=0;
      pending.clear();
    }
  };
}
export function materialClass(name){
  if(/brass|gilt|bronze|gold|aluminium|pewter|polished spoon|iron|metal|nickel|steel|chrome|copper/i.test(name))return 1;
  if(/walnut|parquet|oak|mahogany|rosewood|lacquer|veneer|birch|espresso$/i.test(name))return 2;
  if(/green glass|patterned glass|reeded glass|radio scale|mica|ceramic|enamel|porcelain|glaze|bakelite/i.test(name))return 3;
  return 0;
}
export function gpuProbe(gl,u,tex,cabinet,fallback){
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tex||fallback);
  gl.uniform1i(u.uProbe,5);gl.uniform1i(u.uHasProbe,tex?1:0);
  gl.uniform3fv(u.uProbeOrigin,origins[+cabinet]);gl.activeTexture(gl.TEXTURE0);
}
export const probeShader=`
uniform highp sampler2D uProbe;
uniform bool uHasProbe;
uniform vec3 uProbeOrigin;
vec3 probe(vec3 p,vec3 r,float rough){
  vec3 lo=vec3(-16.,-38.,-9.26),hi=vec3(23.,18.,14.04);
  vec3 farWall=mix(lo,hi,step(vec3(0.),r));
  vec3 t=abs(farWall-clamp(p,lo,hi))/max(abs(r),vec3(.000001));
  vec3 q=p+min(t.x,min(t.y,t.z))*r-uProbeOrigin;
  vec2 uv=vec2(.5+atan(q.x,abs(q.y)<1e-6?1e-6:q.y)/6.2831853,
               .5+asin(clamp(q.z/max(length(q),1e-5),-1.,1.))/3.14159265);
  return textureLod(uProbe,uv,.75+rough*5.4).rgb;
}
`;
// Box projection corrects parallax when the listener leaves the probe centre.
// Canvas textures have a top-left origin. Wrap the seam but clamp both poles.
function reach(p,d,lo,hi){
  return Math.abs((d<0?lo:hi)-Math.max(lo,Math.min(hi,p)))/Math.max(.000001,Math.abs(d));
}
export function probeSample(levels,x,y,z,rx,ry,rz,rough,cabinet=false){
  if(!levels?.length)return null;
  const t=Math.min(reach(x,rx,-16,23),reach(y,ry,-38,18),reach(z,rz,-9.26,14.04));
  const o=origins[+cabinet];
  x+=t*rx-o[0];y+=t*ry-o[1];z+=t*rz-o[2];
  const {w,h,data}=levels[Math.min(levels.length-1,Math.round(.75+rough*5.4))];
  const u=(.5+Math.atan2(x,y)/(2*Math.PI))*w-.5;
  const v=Math.max(0,Math.min(h-1,(.5-Math.atan2(z,Math.sqrt(x*x+y*y))/Math.PI)*h-.5));
  const i=Math.floor(u),j=Math.floor(v),a=(i+w)%w,b=(a+1)%w,c=j*w,d=Math.min(h-1,j+1)*w;
  const f=u-i,g=v-j;
  let rgb=0;
  for(let k=0;k<24;k+=8){
    const l=(data[c+a]>>k&255)*(1-f)+(data[c+b]>>k&255)*f;
    const r=(data[d+a]>>k&255)*(1-f)+(data[d+b]>>k&255)*f;
    rgb|=Math.round(l*(1-g)+r*g)<<k;
  }
  return rgb;
}

// Keep the room panorama for broad reflections. Resolve nearby fixtures at
// their actual distance so a glint travels with the eye or the lid hinge.
export function glazingLight(probes,sun,night,air=probes.air){
  const lamp=+(probes.lamp??!sun),ceiling=+(probes.ceiling??true);
  const {clouds=0,direct=1}=air||{};
  const sky=night?.14:sun?.50+.50*direct:.65;
  return [lamp,ceiling,sky*(1-.35*clouds),(.54+.17*lamp+.29*ceiling)*(1-.18*clouds)];
}
// Shared by varnish, glazing and an LP in transit. Overcast skies lose
// the warm component of the low sun even with the golden probe selected.
const daylight=[.70,.83,1],warm=[1,.72,.40];
const defaultGlazing=glazingLight({},false,false);
export function windowTint({golden,air}){
  const direct=golden?(air?.direct??1):0;
  return direct?daylight.map((v,i)=>v+(warm[i]-v)*direct):daylight;
}
// Squared distance from a fixture to the reflected half-ray. The smooth
// edge represents the finite area of the shade, not a point light.
function glint(x,y,z,rx,ry,rz,radius2){
  const t=x*rx+y*ry+z*rz;
  if(t<=0)return 0;
  x-=t*rx;y-=t*ry;z-=t*rz;
  const q=radius2/(radius2+x*x+y*y+z*z);
  return q*q;
}
export function fixtureGlint(light,x,y,z,rx,ry,rz){
  let g=0;
  if(light[0])g=glint(tableLamp[0]-x,tableLamp[1]-y,tableLamp[2]-z,rx,ry,rz,1.8);
  if(light[1]){
    g+=glint(pendant[0]-x,pendant[1]-y,pendant[2]-z,rx,ry,rz,2.4);
    g+=glint(bedroomLight[0]-x,bedroomLight[1]-y,bedroomLight[2]-z,rx,ry,rz,2.7);
  }
  return Math.min(1,g);
}
// Positive inside a pane, negative on timber or plaster. The rotating door
// uses coordinates taken back into its closed frame before clipping.
export function doorEdge(x,z){
  return Math.min(x-balconyGlass.left,balconyGlass.right-x,z-balconyGlass.bottom,balconyGlass.top-z);
}
export function paneEdge(x,z){
  return Math.max(Math.min(x+11.735,6.995-x,z+1.63,10.74-z,
    Math.abs(x+5.49)-.125,Math.abs(x-.88)-.125,Math.abs(z-8.22)-.07),doorEdge(x,z));
}
export const glazingShader=`
uniform vec4 uGlazing;
float glint(vec3 delta,vec3 r,float radius2){
  float t=dot(delta,r);
  if(t<=0.)return 0.;
  delta-=t*r;
  float q=radius2/(radius2+dot(delta,delta));
  return q*q;
}
float fixtureGlint(vec3 p,vec3 r){
  float g=uGlazing.x*glint(vec3(${tableLamp.join(',')})-p,r,1.8);
  g+=uGlazing.y*(glint(vec3(${pendant.join(',')})-p,r,2.4)+glint(vec3(${bedroomLight.join(',')})-p,r,2.7));
  return min(1.,g);
}
float doorEdge(vec2 p){
  vec2 low=p-vec2(${balconyGlass.left},${balconyGlass.bottom});
  vec2 high=vec2(${balconyGlass.right},${balconyGlass.top})-p;
  return min(min(low.x,high.x),min(low.y,high.y));
}
float paneEdge(vec2 p){
  float e=min(min(p.x+11.735,6.995-p.x),min(p.y+1.63,10.74-p.y));
  e=min(e,min(abs(p.x+5.49),abs(p.x-.88))-.125);
  e=min(e,abs(p.y-8.22)-.07);
  return max(e,doorEdge(p));
}
`;
// GGX normal distribution with Schlick-Smith visibility, including N.L.
export function ggx(nv,nl,nh,rough){
  if(nl<=0||nv<=0)return 0;
  const a2=Math.max(.16,rough)**4,k=(rough+1)**2/8;
  const d=1+nh*nh*(a2-1);
  return Math.min(3,a2*nl/(4*Math.PI*d*d*(nv*(1-k)+k)*(nl*(1-k)+k)));
}
export const stock={matte:0,wood:1,paper:2,plastic:3,metal:4,disc:5,glass:6,shadow:7,vinyl:8};

// The software path uses the same part transform and reflection direction.
// Cache the flat world normal once per triangle, including near-plane clips.
const roughness=[1,.44,.59,.17,.31,.075,.075,1,.19];
const coat=[0,.065,.038,.14,.24,.19,0,0,.19];
export function setSurface(m,finish,v,j){
  m.finish=finish;
  m.clear=finish===stock.glass||finish===stock.shadow;
  if(!finish||finish===stock.shadow)return;
  const ax=v[j+8]-v[j],ay=v[j+9]-v[j+1],az=v[j+10]-v[j+2];
  const bx=v[j+16]-v[j],by=v[j+17]-v[j+1],bz=v[j+18]-v[j+2];
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,p=m.pose;
  const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
  m.nx=(p?x*p.right[0]+y*p.up[0]+z*p.normal[0]:x)*inv;
  m.ny=(p?x*p.right[1]+y*p.up[1]+z*p.normal[1]:y)*inv;
  m.nz=(p?x*p.right[2]+y*p.up[2]+z*p.normal[2]:z)*inv;
}
function pack(r,g,b){
  return 0xff000000|Math.min(255,r)|Math.min(255,g)<<8|Math.min(255,b)<<16;
}
function over(bg,r,g,b,a){
  return pack((bg&255)*(1-a)+r*a,(bg>>8&255)*(1-a)+g*a,(bg>>16&255)*(1-a)+b*a);
}
export function shadeStock(m,rig,x,y,invZ,r,g,b,bg,tx=0,ty=0){
  const k=m.finish;
  if(k===stock.shadow)return over(bg,10,6,3,r/255*(m.pose?.opacity??1));
  const sx=(x+.5-rig.ox)/rig.focal,sy=(rig.oy-y-.5)/rig.focal;
  let dx=rig.front[0]-sx*rig.right[0]-sy*rig.up[0];
  let dy=rig.front[1]-sx*rig.right[1]-sy*rig.up[1];
  let dz=rig.front[2]-sx*rig.right[2]-sy*rig.up[2];
  // The hand camera may shift the package for framing. Reflect at its
  // physical position, as the GPU does with the unshifted object basis.
  const relief=m.pose?.relief;
  if(relief){dx+=relief[0]*invZ;dy+=relief[1]*invZ;dz+=relief[2]*invZ}
  const dot=m.nx*dx+m.ny*dy+m.nz*dz;
  const invLen=1/Math.sqrt(dx*dx+dy*dy+dz*dz);
  const q=1-Math.min(1,Math.abs(dot)*invLen),rim=q*q*q*q*q;
  const px=rig.eye[0]-dx/invZ,py=rig.eye[1]-dy/invZ,pz=rig.eye[2]-dz/invZ;
  let ax=px,ay=py,az=pz;
  const pose=m.pose;
  if(pose?.center){
    const x=px-pose.center[0],y=py-pose.center[1],z=pz-pose.center[2];
    ax=x*pose.right[0]+y*pose.right[1]+z*pose.right[2];
    ay=x*pose.up[0]+y*pose.up[1]+z*pose.up[2];
    az=x*pose.normal[0]+y*pose.normal[1]+z*pose.normal[2];
  }
  const span=1/(rig.focal*invZ*Math.max(.2,1-q));
  const wood=k===stock.wood,metal=k===stock.metal;
  // Follow the veneer UVs even where a side panel turns the grain 90°.
  const u=wood?tx*3.2:(ax+.81*ay)*1.25,v=wood?ty*6.45:(az+.57*ay)*1.52;
  const h=grainAt(wood?0:metal?2:k===stock.paper?3:1,u,v,span*(wood?.79:1.52));
  const gain=1+h*(wood?.16:metal?.14:k===stock.paper?.09:.022);
  r*=gain;g*=gain;b*=gain;
  const rough=Math.max(.06,roughness[k]-h*(wood?.15:metal?.125:.056));
  const rx=(2*dot*m.nx-dx)*invLen,ry=(2*dot*m.ny-dy)*invLen,rz=(2*dot*m.nz-dz)*invLen;
  const light=probeSample(m.probe,px,py,pz,rx,ry,rz,rough,m.cabinet)??0x786e63;
  const lr=light&255,lg=light>>8&255,lb=light>>16&255;
  const skyColor=m.windowTint??daylight;
  if(k===m.jewel||k===stock.glass||wood){
    const lighting=m.glazing??defaultGlazing;
    let sky=0;
    if(ry>.001&&py<17.78){
      const t=(17.78-py)/ry;
      const spread=wood?.22+rough*.36*t:.09+.017*t;
      sky=lighting[2]*Math.max(0,Math.min(1,.5+paneEdge(px+rx*t,pz+rz*t)/spread));
    }
    const lamp=fixtureGlint(lighting,px,py,pz,rx,ry,rz);
    if(wood){
      // The clear coat pools between pores. Keep the reflected beam soft.
      const a=(.068+.26*rim)*(1-.66*rough);
      r+=(255-r)*a*(skyColor[0]*sky+lamp);
      g+=(255-g)*a*(skyColor[1]*sky+.68*lamp);
      b+=(255-b)*a*(skyColor[2]*sky+.34*lamp);
    }else{
      const display=k!==m.jewel;
      const peak=Math.max(lr,lg,lb)/255*lighting[3];
      const haze=Math.max(0,grainAt(2,u,v,span*1.52)-.24)*(.04+.12*peak);
      const alpha=Math.min(display?.21:.27,.055+.19*rim+.09*peak*peak+.066*sky+.13*lamp+haze);
      const base=lighting[3],veil=.025+haze;
      const red=Math.min(255,lr*base*.94+255*(veil+.53*skyColor[0]*sky+.97*lamp));
      const green=Math.min(255,lg*base*.985+255*(veil+.53*skyColor[1]*sky+.68*lamp));
      const blue=Math.min(255,lb*base+255*(veil+.53*skyColor[2]*sky+.34*lamp));
      return over(k===stock.glass?bg:pack(r,g,b),red,green,blue,alpha);
    }
  }
  const a=(coat[k]+(.44-.48*rough)*rim)/65025;
  r+=(255-r)*lr*lr*a;g+=(255-g)*lg*lg*a;b+=(255-b)*lb*lb*a;
  if(k===stock.vinyl&&pose){
    const rad=Math.sqrt(ax*ax+ay*ay);
    if(rad>.43&&rad<1.30){
      const wx=dx*invLen+.33,wy=dy*invLen+.86,wz=dz*invLen+.27;
      const ex=wx*pose.right[0]+wy*pose.right[1]+wz*pose.right[2];
      const ey=wx*pose.up[0]+wy*pose.up[1]+wz*pose.up[2];
      const a=(ex*ax+ey*ay)/(rad*Math.max(.001,Math.sqrt(ex*ex+ey*ey)));
      const groove=1+.26*grainAt(2,.23,rad*1.25,1.25*span)+.18*Math.sin(495*rad)*Math.max(0,Math.min(1,(.006-span)/.004));
      const pane=(.115*a**10+.27*a**86)*groove*Math.min(1,(rad-.43)/.05,(1.30-rad)/.034)*(m.glazing??defaultGlazing)[2];
      r+=(255-r)*pane*skyColor[0];g+=(255-g)*pane*skyColor[1];b+=(255-b)*pane*skyColor[2];
    }
  }
  if(k===stock.disc&&m.pose){
    const ang=Math.atan2(py-m.pose.center[1],px-m.pose.center[0])-Math.atan2(dy,dx);
    const phase=ang*10+dz*invLen*18;
    const gain=.12*Math.cos(ang+.32)**12;
    r+=(255-r)*gain*(1+Math.cos(phase));
    g+=(255-g)*gain*(1+Math.cos(phase+2.094));
    b+=(255-b)*gain*(1+Math.cos(phase+4.189));
  }
  return pack(r,g,b);
}
