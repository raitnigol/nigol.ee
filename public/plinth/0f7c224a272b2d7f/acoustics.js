import {PARQUET} from './bay-anchors.js';
import {mm,spindle,listenerZ} from './dimensions.js';
import {cdPoint} from './cd-motion.js';
import {balcony} from './balcony.js';

// Blender Z-up coordinates. One continuous room, including the sleeping area.
// Reflect each source across the six inner planes from model/annelinn.py.
const metre=1000*mm;
const threshold=[(balcony.left+balcony.right)/2,balcony.inside,1];
const sources={vinyl:spindle,cd:cdPoint([0,-35,-335]),tray:cdPoint([-54,-30,49]),
  window:[-2.3,17.58,3.2],radio:[-12.43,2.98,.91],balcony:threshold,courtyard:threshold};
const clamp=x=>Math.min(1,Math.max(0,x));
export const outsideMix=pose=>pose?clamp((pose.y-balcony.inside)/(.38*metre)):0;
const band=(v,a,b)=>clamp(Math.min(v-a,b-v)+.5);
const speed=343; // metres per second, nominal indoor air
const planes=[-16,23,-38,18,PARQUET,14.04];

// Relative amplitudes are listening estimates, not measured absorption data.
// Blend across textile edges to avoid a click as a reflection moves past one.
function returnLevel(face,x,y,z,hidden,vent,door){
  switch(face){
    case 0: // hanging carpet on the west wall
      return .68-(hidden.includes('wall unit')?0:.36*band(y,-.26,15.84)*band(z,-1.1,10.42));
    case 1:return .69;
    case 2:return .62;
    case 3:{ // the moving centre sash and curtain wall
      const glass=band(x,-12,12)*band(z,-1.8,10.88);
      const curtain=hidden.includes('curtain')?0:.26*glass;
      const timber=.74-curtain-.27*clamp(vent)*glass*band(x,-5.285,.675)*band(z,-1.53,8.025);
      return timber*(1-door*band(x,balcony.left,balcony.right)*band(z,PARQUET,10.88));
    }
    case 4: // seating group follows the seven-unit eastward translation
      return .78-(hidden.includes('sofa')?0:.47*band(x,8.6,17.4)*band(y,.7,13.3));
    default:return .72;
  }
}

export function acousticPosition(pose,format,hidden=[],vent=0,reflect=true,door=0){
  if(!pose)return {pan:0,gain:1,cutoff:20000,reflections:0};
  const source=sources[format]||spindle;
  const ear=[pose.x,pose.y,listenerZ(pose)];
  const x=source[0]-ear[0],y=source[1]-ear[1],z=source[2]-ear[2];
  const direct=Math.hypot(x,y,z),range=Math.max(.56*metre,Math.hypot(x,y));
  const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
  const behind=Math.max(0,(x*s-y*c)/range);
  const distance=clamp((direct/metre-.58)/5.5);
  const pan=.81*(x*c+y*s)/range;
  const gain=.87*(1-.13*behind)/(1+1.6*distance);
  const cutoff=17600-7200*distance-5900*behind;
  // The courtyard reaches a listener inside through the opening. Beyond the
  // threshold it surrounds them, while the latch stays at the door.
  const outside=outsideMix(pose);
  if(format==='balcony')return {pan,gain,cutoff,reflections:0};
  if(format==='courtyard'||outside&&format==='window'){
    return {pan:pan*(1-outside),gain:gain+outside*(.95-gain),
      cutoff:cutoff+outside*(16000-cutoff),reflections:0};
  }
  if(outside){
    // Inside sources now reach the balcony through the doorway. Keep the
    // physical player distance, steering the last part of the path to the
    // opening. Shutting the door attenuates the high end most strongly.
    const dx=threshold[0]-ear[0],dy=threshold[1]-ear[1];
    const atDoor=.81*(dx*c+dy*s)/Math.max(.56*metre,Math.hypot(dx,dy));
    return {pan:pan+outside*(atDoor-pan),gain:gain*(1-outside*(.88-.48*door)),
      cutoff:cutoff+outside*(900+3400*door-cutoff),reflections:0};
  }
  // Fade the returns to zero over the last 28 cm indoors. Image sources
  // reflected across an interior wall have no valid path on its far side.
  const reflections=reflect ? (.078+.145*distance)*clamp((balcony.inside-ear[1])/(.28*metre)) : 0;
  if(!reflections)return {pan,gain,cutoff,reflections};
  const taps=planes.map((wall,i)=>{
    const axis=i>>1;
    const image=source.slice();
    image[axis]=2*wall-source[axis];
    const dx=image[0]-ear[0],dy=image[1]-ear[1],dz=image[2]-ear[2];
    const travel=Math.hypot(dx,dy,dz);
    const along=(wall-ear[axis])/(image[axis]-ear[axis]);
    const amplitude=returnLevel(i,ear[0]+along*dx,ear[1]+along*dy,ear[2]+along*dz,hidden,vent,door);
    return {
      // Only the extra distance becomes latency. Keep the direct path in sync
      // with the stylus, drawer and local media element.
      delay:Math.max(0,travel-direct)/(metre*speed),
      pan:.92*(dx*c+dy*s)/travel,
      gain:amplitude*(direct+metre)/(travel+metre)
    };
  });
  // Bound the combined reflection energy even at a corner or next to a wall.
  const norm=Math.max(1,Math.hypot(...taps.map(t=>t.gain)));
  for(const tap of taps)tap.gain/=norm;
  return {pan,gain,cutoff,reflections,taps};
}
