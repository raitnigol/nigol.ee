// The same world clock, aperture and material inputs drive both renderers.
// Manual presets and optional Tartu conditions share this local simulation.
export const weatherKinds=['clear','overcast','rain','snow'];
export function readWeather(raw){
  const level=(key,start)=>Number.isFinite(raw?.[key])?Math.min(1,Math.max(0,raw[key])):start;
  return {kind:weatherKinds.includes(raw?.kind)?raw.kind:'clear',motion:raw?.motion!==false,
    rainSound:raw?.rainSound!==false,amount:level('amount',.68),sun:level('sun',1)};
}
export const defaultWeather=readWeather(null);

// Same sun vector as the fixed studio view in model/room-light.py.
export const goldenSun=Object.freeze([-.46,1,.215]);
export function atmosphere(options,now,reduce=false,golden=false){
  const {kind,amount,sun,season,snowDepth}=options;
  const motion=options.motion&&!reduce;
  const time=motion?now*.001:0;
  const rain=kind==='rain',snow=kind==='snow',cloud=kind!=='clear';
  const air=rain?.82+.18*amount:snow?.50:cloud?.59:.39;
  const breeze=motion?air*(.77+.23*Math.sin(time*.49+1)):0;
  return {kind,amount,season,snowDepth,time,motion,breeze,rain:rain&&amount>0,snow:snow&&amount>0,
    clouds:rain?.968:snow?.84:cloud?.68:.68*(options.cover||0),
    direct:cloud?0:sun,golden,
    sunSlope:golden?goldenSun[0]:-.36+.075*Math.sin(time*.057),sunHeight:golden?goldenSun[2]:.414+.035*Math.sin(time*.037)};
}

// The directional and diffuse-only Cycles passes share a camera. Advect
// broad cloud edges in world space, independently of the observer.
export function sunlight(x,y,z,sky){
  if(!sky.direct)return 0;
  const a=.192*x+.071*y-.046*z-sky.time*.28;
  const q=.55+.35*Math.cos(a)+.21*Math.sin(a*.52-.153*y+sky.time*.095);
  const t=Math.max(0,Math.min(1,(q-.08)*1.6));
  const floor=sky.golden?.68:.24;
  return sky.direct*(floor+(1-floor)*t*t*(3-2*t));
}
// For free cameras, intersect the sun ray with the actual window wall
// and its three timber lights. The edge widens with distance from the glass.
export function windowBeam(x,y,z,sky){
  const d=17.78-y;if(d<0)return 0;
  const u=x+d*sky.sunSlope,v=z+d*sky.sunHeight;
  const edge=Math.min(u+11.735,6.995-u,v+1.63,10.74-v,
    Math.abs(u+5.49)-.125,Math.abs(u-.88)-.125,Math.abs(v-8.22)-.07);
  return sat(.5+edge/(.085+.018*d));
}
export const sunShader=`
uniform vec4 uAir;
uniform vec2 uSlope;
float windowBeam(vec3 p){
  float d=17.78-p.y;
  if(d<0.)return 0.;
  vec2 hit=p.xz+d*uSlope;
  float edge=min(min(hit.x+11.735,6.995-hit.x),min(hit.y+1.63,10.74-hit.y));
  edge=min(edge,min(abs(hit.x+5.49),abs(hit.x-.88))-.125);
  edge=min(edge,abs(hit.y-8.22)-.07);
  return clamp(.5+edge/(.085+.018*d),0.,1.);
}
float daylight(vec3 p){
  float a=dot(p,vec3(.192,.071,-.046))-uAir.x*.28;
  float q=.55+.35*cos(a)+.21*sin(a*.52-.153*p.y+uAir.x*.095);
  return uAir.z*mix(mix(.24,.68,uAir.w),1.,smoothstep(.08,.705,q));
}`;

// The track, rings and valance stay fixed. The tie sits at row 20 of the
// authored 48-row damask mesh. Netting moves freely above the sill.
export function fabricKind(name){
  return name.endsWith(' / lace net')?1:/ \/ (linen|velvet) brocade$/.test(name)?2:name.endsWith(' / curtain braid')?3:0;
}
const sat=x=>Math.min(1,Math.max(0,x));
export function clothOffset(out,x,z,kind,sky){
  const net=kind===1,top=net?11.39:11.65;
  const hang=sat((top-z)/(net?12.02:20.45));
  const tie=net?1:sat((Math.abs(z+.28)-.37)*.32);
  const wave=sky.time*1.14+.39*x+.28*z;
  const push=sky.breeze*hang*tie*(net?.61:.29);
  out[0]=push*(.58*Math.sin(wave)+.25*Math.sin(1.63*wave+.63*x));
  out[1]=-push*(.68+.54*Math.sin(wave+.35)+.14*Math.sin(wave*2.7));
  out[2]=.34*out[1]*out[1];
  return out;
}
export const clothShader=`
uniform highp int uCloth;
uniform vec2 uWind;
vec3 drape(vec3 p){
  bool net=uCloth==1;
  float hang=clamp(((net?11.39:11.65)-p.z)/(net?12.02:20.45),0.,1.);
  float tie=net?1.:clamp((abs(p.z+.28)-.37)*.32,0.,1.);
  float wave=uWind.x*1.14+.39*p.x+.28*p.z;
  float push=uWind.y*hang*tie*(net?.61:.29);
  float x=push*(.58*sin(wave)+.25*sin(1.63*wave+.63*p.x));
  float y=-push*(.68+.54*sin(wave+.35)+.14*sin(wave*2.7));
  return p+vec3(x,y,.34*y*y);
}`;

// A lamp belongs to one glazed quad. Never seed it from a screen pixel or
// from wall-clock seconds. A slow staggered fade avoids synchronous blinking.
export function homeLight(key,time){
  const hash=(Math.imul(key,1597)+983)&4095;
  if(hash>1670)return 0;
  const phase=time/(46+hash%91)+hash*.00197;
  const t=sat((.36-Math.abs(phase-Math.floor(phase)-.5))*85);
  return t*t*(3-2*t)*(.54+(hash%29)*.016);
}
export const homeShader=`
float homeLight(int key,float time){
  int h=(key*1597+983)&4095;
  if(h>1670)return 0.;
  float phase=time/float(46+h%91)+float(h)*.00197;
  float d=.36-abs(fract(phase)-.5);
  return smoothstep(0.,1./85.,d)*(.54+float(h%29)*.016);
}`;

// No idle loops for the catalogue, desk closeups or orthographic player.
// Hidden tabs and reduced-motion listeners do not advance the weather.
export function sceneDelay(sky,visible,cloth,sun,night,soft){
  if(!sky.motion)return 0;
  if(visible&&(sky.rain||sky.snow))return soft?64:32;
  if(visible&&cloth&&sky.breeze)return soft?109:54;
  if(sun&&sky.direct)return soft?225:120;
  if(visible&&night)return 320;
  return 0;
}
