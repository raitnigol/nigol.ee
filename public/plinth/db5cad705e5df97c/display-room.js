import {createDeck} from './deck.js';
import {mountShelves} from './shelves.js';
export function mountDisplay(publicSource=null,sampleBooklet=null){
  const get=id=>document.getElementById(id);
  const scene=get('scene'),stage=get('stage');
  let shelves,light='dusk',orbit=false;
  const deck=createDeck(scene,{
    onHandle(action,id){shelves?.handle(action,id)},
    onCabinet(bay,id){shelves.open(bay,id)},
    onFrame(){shelves?.frame()},
    onRenderError(){shelves?.fault()},
    onOrbitChange(v){orbit=v;get('orbit').setAttribute('aria-pressed',String(v));get('orbit').textContent=v?'Lock view':'Orbit'},
    onViewChange(view){for(const id of ['studio','overhead'])get(id).setAttribute('aria-pressed',String(id===view))}
  });
  shelves=mountShelves({stage,scene,deck,publicSource,standalone:true,initial:true,sampleBooklet,lighting:()=>light,setLight(m){light=m;deck.setLighting(m)}});
  for(const id of ['studio','overhead'])get(id).onclick=()=>deck.setView(id);
  get('orbit').onclick=()=>deck.setOrbitEnabled(!orbit);
  deck.setClock(Date.now());
  const clock=setInterval(()=>{if(!document.hidden&&!shelves.isOpen())deck.setClock(Date.now())},1000);
  return ()=>{clearInterval(clock);shelves.destroy();deck.destroy()};
}
