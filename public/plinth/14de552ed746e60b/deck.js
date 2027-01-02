import {lampOn,initialFixtures} from './fixtures.js';
import {createStereo} from './equipment.js';
import {createRoomSound} from './room-sound.js';
import {mountWeatherControls} from './weather-controls.js';
import {mountSoundControls} from './sound-controls.js';
import {mountLP} from './lp-player.js';
import {mountExplore} from './explore.js';
import {mountWalk} from './walk.js';
import {mountListeningDesk} from './listening-desk.js';
import {copyCameraSnapshot} from './listening-angle.js';
import {STUDIO, RECORD} from './victor-camera.js';

/* Choose acceleration once. Camera input never changes the active scene or renderer. */
export function createDeck(container,callbacks={}) {
  const values=new Map();
  const sound=createRoomSound(),controls=mountSoundControls(container.parentElement,sound);
  let disposed=false,active=null,backend='',generation=0,usedCpu=false;
  let explore,desk;
  const rain=()=>{
    const w=values.get('setWeather');
    const vent=explore?.state.vent||0;
    sound.weather(w?.kind==='rain'&&w.rainSound?w.amount*(.52+.48*vent):0,vent);
  };
  const playing=()=>explore?.playing(!!(values.get('setPlaying')||values.get('setTurntable')?.playing));
  const lights=new Set();
  const climate=mountWeatherControls(container.parentElement,value=>{
    values.set('setWeather',value);active?.setWeather?.(value);
    rain();
  },mode=>{
    if(values.get('setLighting')===mode)return;
    values.set('setLighting',mode);explore?.lighting(mode);active?.setLighting(mode);
    for(const paint of lights)paint(mode);
  },callbacks.privatePreview);
  let view='studio',orbit=false,rigState=null,phase=0;
  function discard(){
    if(active){
      rigState=copyCameraSnapshot(active.getCamera?.())||rigState;
      phase=active.getSpinAngle?.()??phase;
      active.destroy();active=null;
    }
  }
  async function boot(software=false){
    if(disposed)return;
    const ticket=++generation;
    discard();
    backend=software?'cpu':'gpu';
    if(software)usedCpu=true;
    const lost=()=>{
      if(disposed||ticket!==generation)return;
      if(!usedCpu)void boot(true);else callbacks.onRenderError?.();
    };
    try{
      const create=software?(await import('./victor-cpu.js')).createCpuDeck:(await import('./victor-render.js')).createLiveDeck;
      if(disposed||ticket!==generation)return;
      const renderer=await create(container,{
        ...callbacks,stereo,
        canGrabArm:()=>lp.id?lp.canGrabArm():callbacks.canGrabArm?.()??false,
        onArmDrop:n=>lp.id?lp.armDrop(n):callbacks.onArmDrop?.(n),
        onStylus:sound.stylus,onFixture:id=>explore?.use(id),
        onToggle:()=>lp.ready?lp.toggle():!lp.active()&&callbacks.onToggle?.(),
        initialLighting:values.get('setLighting'),onRendererLost:lost,onRenderError:lost,
        onOrbitChange(value){
          if(disposed||ticket!==generation)return;
          orbit=Boolean(value);callbacks.onOrbitChange?.(orbit);
        },
        onViewChange(value){
          if(disposed||ticket!==generation)return;
          if(value==='studio'||value==='overhead')view=value;
          callbacks.onViewChange?.(value);
        }
      });
      if(disposed||ticket!==generation){renderer.destroy();return}
      active=renderer;
      for(const [name,value] of values)renderer[name]?.(value);
      renderer.setView(view,false);if(rigState)renderer.setCamera?.(rigState);
      if(phase)renderer.setSpinAngle?.(phase);
      renderer.setOrbitEnabled(orbit,false);
      callbacks.onOrbitChange?.(orbit);
    }catch{if(!disposed&&ticket===generation){if(backend==='gpu')void boot(true);else callbacks.onRenderError?.()}}
  }
  const current=()=>values.get('setTurntable');
  const stereo=createStereo({
    sound,wake:()=>active?.wakeStereo?.(),transport:current,
    local:()=>lp.local,receiver:on=>explore?.receiver(on),
    opened:()=>lp.cd&&current()?.position>0&&current().position<3
  });
  const armPointer=(e,el)=>active?.armPointer?.(e,el);
  const armHit=(e,el)=>active?.armHit?.(e,el);
  let attached=null;
  const lp=mountLP(container,{
    sound,stereo,lighting:()=>api.bookLight(),pressKey:stereo.press,publish(value){
      const old=current();
      sound.transport(value);values.set('setTurntable',value);playing();
      if(value?.playing&&!old?.playing)stereo.select(value.item.format);
      if(value&&attached!==lp.local){attached=lp.local;stereo.update()}
      active?.setTurntable(value);
      desk?.update();
    },
    provider:callbacks.lpProvider,connect:callbacks.lpConnect,onLocal:callbacks.onLocal,
    onControls:callbacks.onLPControls,releaseLook:()=>walk?.releaseLook()
  });
  stereo.update();
  const walk=mountWalk(container,{
    stereo,armPointer,armHit,onDisplay:key=>desk?.open(key),
    lp,sound,
    fixtures:()=>explore?.state,use:id=>explore?.use(id),
    camera(pose){explore?.seated(!!pose?.seated);sound.walk(pose);values.set('setWalk',pose);active?.setWalk(pose)},
    bay:()=>values.get('setBay'),hidden:()=>values.get('setRoom')?.hidden??[],
    handle:(action,id)=>callbacks.onHandle?.(action,id),
    open:(bay,id)=>callbacks.onCabinet?.(bay,id),
    begin(){
      api.setOrbitEnabled(false);
      callbacks.onViewChange?.('walk');
    },
    end(){callbacks.onViewChange?.(api.getCamera()?.preset??view)}
  });
  explore=mountExplore(container.parentElement,{
    sound,walk,onDisplay:key=>desk?.open(key),hasStereo:()=>!!values.get('setBay')?.collection,hidden:()=>values.get('setRoom')?.hidden??[],
    quality:value=>api.setQuality(value),
    change(value){
      const prev=values.get('setFixtures');
      values.set('setFixtures',value);
      if(value.balcony!==(prev?.balcony??0))sound.balcony(value.balcony);
      if(value.station>=0&&value.station!==prev?.station)stereo.select('radio');
      active?.setFixtures(value);rain();
    }
  });
  explore?.lighting(values.get('setLighting'));
  const offMix=sound.subscribe(()=>active?.wakeStereo?.());
  void boot();
  const api={lp,sound,stereo,armPointer,armHit,mountSound:controls.mount,mountWeather:climate.mount,
    setLighting:climate.lighting,
    onLighting(paint){
      lights.add(paint);paint(values.get('setLighting')||'dusk');
      return ()=>lights.delete(paint);
    },
    bookLight(){
      const mode=values.get('setLighting')||'dusk',fixtures=values.get('setFixtures')||initialFixtures;
      return {mode,weather:values.get('setWeather'),ceiling:fixtures.ceiling,lamp:lampOn(fixtures,mode==='sun'||mode==='golden')};
    },
    visit(key){if(!disposed)walk?.visit(key)},
    findCopy(slot){if(!disposed)walk?.findCopy(slot)},
    startWalk(){if(!disposed)walk?.start()},
    endWalk(){if(!disposed)walk?.stop()},
    returnHeld(){if(!disposed)walk?.restore()},
    wind(){if(active?.wind())sound.play('crank','vinyl')},
    getCamera(){
      if(disposed)return null;
      const preset=view==='overhead'?RECORD:STUDIO;
      return copyCameraSnapshot(active?.getCamera?.())||copyCameraSnapshot(rigState)||
        {view,preset:view,yaw:preset.yaw,tilt:preset.tilt,target:preset.target.slice()};
    },
    restoreCamera(snapshot){
      const saved=copyCameraSnapshot(snapshot);
      if(disposed||!saved)return false;
      walk?.stop();
      view=saved.view;rigState=saved;orbit=false;
      active?.setCamera?.(copyCameraSnapshot(saved));active?.setOrbitEnabled?.(false,false);
      callbacks.onOrbitChange?.(false);callbacks.onViewChange?.(saved.preset);
      return true;
    },
    setView(next){
      walk?.stop();
      view=next==='overhead'?'overhead':'studio';rigState=null;orbit=false;
      active?.setOrbitEnabled?.(false,false);active?.setView?.(view,false);
      callbacks.onOrbitChange?.(false);callbacks.onViewChange?.(view);
    },
    resetView(){api.setView('studio')},
    setOrbitEnabled(value){if(value)walk?.stop();orbit=!!value;active?.setOrbitEnabled?.(orbit)},
    destroy(){offMix();desk.destroy();explore?.destroy();climate.destroy();controls.destroy();walk?.destroy();stereo.destroy();lp.destroy();disposed=true;generation++;discard();sound.destroy()}
  };
  for(const name of ['setScreens','setBay','setClock','setPressing','setRoom','setQuality','setCover','setRpm','setPitch','setPitchEnabled','setNeedleDropEnabled','setPlaying','setTrackKey','setCue','setProgress'])api[name]=value=>{
    if(values.has(name)&&Object.is(values.get(name),value))return;
    if(name==='setRpm'&&values.has(name))sound.play('button','vinyl');
    values.set(name,value);active?.[name]?.(value);
    if(name==='setBay'){sound.focus(value?.focus);lp.sync(value)}
    if(name==='setRoom')sound.furnishings(value?.hidden);
    if(name==='setProgress'){lp.progress(value);desk?.update()}
    if(name==='setPlaying')playing();
    if(name==='setBay'||name==='setRoom'){walk?.sync();explore?.sync()}
  };
  desk=api.desk=mountListeningDesk(container.parentElement,{
    walk,lp,current,show:api.setScreens,progress:()=>values.get('setProgress'),
    output:callbacks.output,history:callbacks.history
  });
  return api;
}
