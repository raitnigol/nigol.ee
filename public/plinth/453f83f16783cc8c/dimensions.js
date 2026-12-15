// Camera, interaction and renderer coordinates all share the cabinet's world.
// Only authored model-local points are converted. New objects use mm directly.
import {BAY,DESK_X,DESK_Y,DESK_Z,FURNITURE,PLAYER} from './bay-anchors.js';
export const mm=BAY.unitsPerMm;
export const deskPoint=([x,y,z])=>[DESK_X+x*FURNITURE,DESK_Y+y*FURNITURE,DESK_Z+z*FURNITURE];
export const playerPoint=([x,y,z])=>[DESK_X+x*PLAYER,DESK_Y+y*PLAYER,DESK_Z+z*PLAYER];
export const playerLocal=([x,y,z])=>[(x-DESK_X)/PLAYER,(y-DESK_Y)/PLAYER,(z-DESK_Z)/PLAYER];
export const spindle=playerPoint([0,-.30,2.14]);
export const eyeHeight=1650*mm;
