// Shared positions of the turned table lamp and pendant in the Blender room.
import {DESK_X,DESK_Y} from './bay-anchors.js';
import {deskPoint} from './dimensions.js';
export const tableLamp=deskPoint([6.01,2.13,4.32]);
// The listening key follows the desk while the room fixtures stay fixed.
export const listeningLight=[DESK_X-4,DESK_Y-4,10.05];
export const listeningPool=[DESK_X+.4,DESK_Y+1];
export const bedroomLight=[3,-23,12.85];
export const pendant=[-5,5,12.18];

// Lighting response of authored architectural surfaces, independent of the camera.
export function roomLightClass(name) {
  if (/television glass/i.test(name)) return 8;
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

// Leave existing startup and fallback textures untouched. The window waits for
// these optional layers before committing a sky change. A missing plate uses
// live geometry, while a missing reflection can borrow the daylight probe.
export function goldenLight(load,probes,loadProbe=load,dispose=()=>{}){
  let pending,stopped=false;
  const layers={};
  const owned=[];
  async function fetchLayer(key){
    const isProbe=key.endsWith('-probe');
    const texture=await (isProbe?loadProbe:load)('cafe-textures/'+key+'-golden.webp');
    if(!texture)return;
    if(stopped){dispose(texture);return}
    owned.push(texture);
    if(isProbe)probes[key.split('-')[0]][3]=texture;
    else layers[key]=texture;
  }
  return {
    prepare(){
      if(!stopped) return pending??=Promise.allSettled(['light','record','room-probe','cabinet-probe'].map(fetchLayer));
    },
    plate(perspective){return perspective?layers.light:layers.record},
    destroy(){
      stopped=true;
      for(const texture of owned)dispose(texture);
      owned.length=0;
      delete layers.light;delete layers.record;
      probes.room.length=probes.cabinet.length=3;
    }
  };
}
export function reflection(group,sun,night,golden){
  return golden&&group[3]||group[sun?2:+night];
}
