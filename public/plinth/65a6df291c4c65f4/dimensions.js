// Camera, interaction and renderer coordinates all share the cabinet's world.
// Only authored model-local points are converted. New objects use mm directly.
import {BAY,DESK_Z,FURNITURE,PLAYER} from './bay-anchors.js';
export const mm=BAY.unitsPerMm;
export const deskPoint=([x,y,z])=>[x*FURNITURE,y*FURNITURE,DESK_Z+z*FURNITURE];
export const playerPoint=([x,y,z])=>[x*PLAYER,y*PLAYER,DESK_Z+z*PLAYER];
export const playerLocal=([x,y,z])=>[x/PLAYER,y/PLAYER,(z-DESK_Z)/PLAYER];
export const spindle=playerPoint([0,-.30,2.14]);
export const eyeHeight=1650*mm;
