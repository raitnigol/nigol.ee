// Camera, interaction and renderer coordinates all share the cabinet's world.
// Only authored model-local points are converted. New objects use mm directly.
import {BAY,DESK_X,DESK_Y,DESK_Z,FURNITURE,PLAYER,PARQUET} from './bay-anchors.js';
export const mm=BAY.unitsPerMm;
export const deskPoint=([x,y,z])=>[DESK_X+x*FURNITURE,DESK_Y+y*FURNITURE,DESK_Z+z*FURNITURE];
export const playerPoint=([x,y,z])=>[DESK_X+x*PLAYER,DESK_Y+y*PLAYER,DESK_Z+z*PLAYER];
export const playerLocal=([x,y,z])=>[(x-DESK_X)/PLAYER,(y-DESK_Y)/PLAYER,(z-DESK_Z)/PLAYER];
export const spindle=playerPoint([0,-.30,2.14]);
// Include the full throw of the pickup, selector and winding crank. The
// sleeve, clock hands and equipment elsewhere on the desk are independent.
export const playerEnvelope=Object.freeze({x0:DESK_X-4,x1:DESK_X+4,y0:DESK_Y-4,y1:DESK_Y+4,z0:DESK_Z-.1,z1:DESK_Z+6});
export const eyeHeight=1650*mm;
// The sound field and camera share height through the full sitting transition.
export function listenerZ(p){
  if(p.display)return PARQUET+1235*mm;
  const sit=p.seated?(p.sit??1):0;
  return PARQUET+(p.stereo?(p.stereo==='case'?1250:1000)*mm:eyeHeight-sit*470*mm);
}
