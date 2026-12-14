// Shared positions of the turned table lamp and pendant in the Blender room.
import {deskPoint} from './dimensions.js';
export const tableLamp=deskPoint([6.01,2.13,4.32]);
export const bedroomLight=[3,-23,12.85];
export const pendant=[-5,5,12.18];

// Lighting response of authored architectural surfaces, independent of the camera.
export function roomLightClass(name) {
  if (/lace net/i.test(name)) return 7;
  if (/^CE_neon_(glass|core)$/i.test(name)) return 4;
  if (/counter spotlight diffuser/i.test(name)) return 6;
  if (/lit opal glass|lower glass diffuser|warm layered opal|espresso pilot/i.test(name)) return 3;
  if (/CE_window (amber|linen)/i.test(name)) return 2;
  if (/reeded glass|wire reflections/i.test(name)) return 5;
  if (/^CE_(street |sky |distant roofs|bluegrey stone|hazy silvery limestone|mauve stone)/i.test(name)) return 1;
  return 0;
}

// The Cycles pass contains just fixed furnishings. Keep the normal material
// renderer available if the optional higher-fidelity maps fail to decode.
export async function roomLighting(load,layer='light'){
  return Promise.all((layer==='light'?['dusk','night','sun','cloud']:['dusk','night','sun']).map(async mode=>{
    try{return await load('cafe-textures/'+layer+'-'+mode+'.webp')}catch{return null}
  }));
}
