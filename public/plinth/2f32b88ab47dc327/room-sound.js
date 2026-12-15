import {meterTap} from './equipment.js';
import {createRadio} from './broadcast.js';
import {mm,spindle} from './dimensions.js';
import {cdPoint} from './cd-motion.js';
import {sampleRate,synthesize,voices} from './room-foley.js';

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const cdSpeaker=cdPoint([0,-27,-335]);
const metres=1000*mm;
const storageKey='plinth.sound.v1';
export const footstepGain=.5;
export const defaultMix=Object.freeze({muted:false,level:45,steps:true,vinyl:true,spatial:true});

export function readMix(data){
  const mix={...defaultMix};
  for(const key of ['muted','steps','vinyl','spatial'])if(typeof data?.[key]==='boolean')mix[key]=data[key];
  if(Number.isFinite(data?.level))mix.level=clamp(Math.round(data.level),0,100);
  return mix;
}

// Keep the original stereo master outside Walk. In Walk, project the vector
// to the speaker onto the same right/forward axes as the Z-up room camera.
export function acousticPosition(pose,format){
  if(!pose)return {pan:0,gain:1,cutoff:20000,reflections:0};
  const source=format==='window'?[-2.3,17.58,3.2]:format==='radio'?[-12.4,2.98,0]:format==='cd'?cdSpeaker:spindle;
  const x=(source[0]-pose.x)/metres,y=(source[1]-pose.y)/metres;
  const d=Math.hypot(x,y),range=Math.max(.56,d);
  const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
  const right=(x*c+y*s)/range,behind=Math.max(0,(x*s-y*c)/range);
  const distance=clamp((d-.58)/3.3,0,1);
  return {pan:.81*right,gain:(.88-.49*distance)*(1-.13*behind),
    cutoff:17600-6800*distance-5900*behind,reflections:.085+.135*distance};
}

// A footfall follows ground travelled, independent of key repeat, frame
// rate and camera bob. Pushing against a wall or looking around is silent.
export function gait(){
  let remain=.14,side=-1,last=-Infinity;
  return (units,now)=>{
    if(units<=0)return 0;
    if(now-last>580)remain=.14;
    last=now;remain-=units/metres;
    if(remain>0)return 0;
    remain+=.71;
    side=-side;
    return side;
  };
}

// Thresholds in the reversible transport timeline, rather than a second
// set of wall-clock delays. Reverse playback visits each crossing once.
const cdCues=[
  [.023,'latch','close'],[.96,'brake','button'],
  [1.046,'hub','hub'],[1.968,'seat','hub'],
  [2.022,'button','brake'],[2.955,'close','latch']
];
const lpCues=[[.22,'sleeve','land'],[.90,'paper','sleeve'],[1.95,'land','case']];
export function motionSounds(format,from,to){
  if(!Number.isFinite(from)||!Number.isFinite(to)||from===to)return [];
  const table=format==='cd'?cdCues:lpCues;
  const forward=from<to,events=[];
  for(const [at,out,back] of table){
    if(forward&&from<at&&to>=at)events.push(out);
    if(!forward&&from>at&&to<=at)events.unshift(back);
  }
  // An immediate reduced-motion transition needs just the arrival sound.
  return Math.abs(to-from)>.58?events.slice(-1):events;
}
export function traySpeed(p){
  if(!(p>0&&p<1||p>2&&p<3))return 0;
  const t=p%1;
  return 4*t*(1-t);
}

function smooth(param,value,ctx,period=.032){
  param.setTargetAtTime(value,ctx.currentTime,period);
}
function gain(ctx,level){
  const node=ctx.createGain();node.gain.value=level;return node;
}
function pan(ctx){
  return ctx.createStereoPanner?.()||gain(ctx,1);
}

// Two short wall reflections, no feedback, no audio worklets or downloads.
// The source's dry signal never goes through the effects volume or mute.
function roomPath(ctx,output,music=false){
  const input=gain(ctx,1),level=gain(ctx,music?0:1),balance=pan(ctx);
  const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.Q.value=-3;tone.frequency.value=20000;
  const early=gain(ctx,0),nodes=[input,tone,level,balance,early];
  input.connect(tone);tone.connect(level);level.connect(balance);balance.connect(output);
  level.connect(early);
  for(const [delay,side,strength] of [[.017,-.62,.76],[.031,.54,.51]]){
    const wall=ctx.createDelay(.05),stereo=pan(ctx),tap=gain(ctx,strength);
    wall.delayTime.value=delay;if(stereo.pan)stereo.pan.value=side;
    early.connect(wall);wall.connect(stereo);stereo.connect(tap);tap.connect(output);
    nodes.push(wall,stereo,tap);
  }
  const dry=music?gain(ctx,1):null;
  if(dry){input.connect(dry);dry.connect(output);nodes.push(dry)}
  return {
    input,
    move(pose,format){
      const p=acousticPosition(pose,format);
      if(dry)smooth(dry.gain,pose?0:1,ctx);
      smooth(level.gain,music&&!pose?0:p.gain,ctx);
      smooth(tone.frequency,Math.min(ctx.sampleRate*.48,p.cutoff),ctx);
      if(balance.pan)smooth(balance.pan,p.pan,ctx);
      smooth(early.gain,p.reflections,ctx);
    },
    destroy(){for(const node of nodes)node.disconnect()}
  };
}

export function createRoomSound({makeContext=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),saved,save}={}){
  if(!saved)try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{}
  let mix=readMix(saved),ctx,fx,ended=false,hidden=false;
  let pose=null,focused=false,local=null,previous=null,speed=0,contact=false,rpm=100/3;
  let crackle=null,motor=null,wind=null,opening=0,rainfall=null,rainLevel=0,foot=0;
  let radio,station=-1,volume=.72,radioTap,amp,platter;
  function route(){
    if(!ctx||!amp)return;
    const gainFor=format=>amp.power&&format===amp.source?amp.level:0;
    if(local)smooth(local.path.input.gain,gainFor(local.format),ctx,.009);
    smooth(paths.radio.input.gain,gainFor('radio'),ctx,.009);
  }
  const step=gait(),paths={},cache=new Map(),active=new Set(),subscriptions=new Set();
  const effective=()=>mix.muted||hidden?0:mix.level*.006;
  const listener=()=>focused||!mix.spatial?null:pose;
  const canPlay=()=>ctx&&ctx.state==='running'&&!ended&&effective()>0;
  function position(){
    if(!ctx)return;
    for(const format of ['cd','vinyl','radio','window'])paths[format].move(listener(),format);
    if(local)local.path.move(listener(),local.format);
  }
  function sample(name,variant){
    const id=name+variant;
    if(!cache.has(id)){
      const data=synthesize(name,variant),b=ctx.createBuffer(1,data.length,sampleRate);
      b.getChannelData(0).set(data);cache.set(id,b);
    }
    return cache.get(id);
  }
  function voice(name,where,volume=1,rate=1,side=0,variant=0,loop=false){
    if(!canPlay()||!voices.includes(name)||active.size>=24)return null;
    const source=ctx.createBufferSource(),amp=gain(ctx,loop?0:volume);
    const out=paths[where]?.input||fx;
    const stereo=side&&ctx.createStereoPanner?pan(ctx):null;
    source.buffer=sample(name,variant);source.loop=loop;source.playbackRate.value=rate;
    source.connect(amp);
    if(stereo){stereo.pan.value=side;amp.connect(stereo);stereo.connect(out)}
    else amp.connect(out);
    const entry={source,amp,stop(fade=.012){
      smooth(amp.gain,0,ctx,fade/3);
      source.stop(ctx.currentTime+fade);
    }};
    source.onended=()=>{
      active.delete(entry);source.disconnect();amp.disconnect();stereo?.disconnect();
    };
    active.add(entry);source.start();
    if(loop)smooth(amp.gain,volume,ctx,.017);
    return entry;
  }
  function play(name,where='hands',strength=1){
    voice(name,where,strength,.965+Math.random()*.07);
  }
  function loops(){
    if(canPlay()&&opening>0){
      if(!wind)wind=voice('breeze','window',opening*.69,1,0,0,true);
      else smooth(wind.amp.gain,opening*.69,ctx,.12);
    }else if(wind){wind.stop(.24);wind=null}
    if(canPlay()&&rainLevel>0){
      if(!rainfall)rainfall=voice('rain','window',rainLevel,1,0,0,true);
      else smooth(rainfall.amp.gain,rainLevel,ctx,.12);
    }else if(rainfall){rainfall.stop(.25);rainfall=null}
    if(canPlay()&&mix.vinyl&&contact){
      const speed=rpm/(100/3);
      if(!platter)platter=voice('motor','vinyl',.045,.24*speed,0,0,true);
      else smooth(platter.source.playbackRate,.24*speed,ctx,.16);
      if(!crackle)crackle=voice('surface','vinyl',.93,speed,0,0,true);
      else smooth(crackle.source.playbackRate,speed,ctx,.13);
    }else{crackle?.stop(.03);platter?.stop(.18);platter=crackle=null}
    if(canPlay()&&speed>.01){
      const pitch=.48+.60*speed;
      if(!motor)motor=voice('motor','cd',.75,pitch,0,0,true);
      if(motor){
        smooth(motor.source.playbackRate,pitch,ctx,.021);
        smooth(motor.amp.gain,.23+.61*speed,ctx,.014);
      }
    }else if(motor){motor.stop(.025);motor=null}
  }
  function apply(){
    if(!ctx)return;
    smooth(fx.gain,effective(),ctx,.008);
    if(!effective()){
      for(const entry of active)entry.stop();
      motor=platter=crackle=rainfall=wind=null;
    }
    position();loops();radio?.set(canPlay()?station:-1,volume);
  }
  // Create or resume only during a local user gesture. A missing or blocked
  // Web Audio implementation must leave ordinary media-element playback intact.
  function unlock(){
    if(ended||hidden)return;
    if(!ctx){
      try{
        ctx=makeContext();
        fx=gain(ctx,effective());fx.connect(ctx.destination);
        for(const format of ['cd','vinyl','radio','window'])paths[format]=roomPath(ctx,fx);
        radio=createRadio(ctx,paths.radio.input);
        radioTap=meterTap(ctx,paths.radio.input);route();
        ctx.onstatechange=()=>{if(!ended&&ctx.state==='running')apply()};
        position();loops();
      }catch{ctx?.close?.().catch(()=>{});ctx=null;return}
    }
    if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  }
  function releaseLocal(){
    if(!local)return;
    local.tap?.destroy();local.source.disconnect();local.path.destroy();local=null;
  }
  return {
    get mix(){return {...mix}},
    subscribe(fn){subscriptions.add(fn);fn(mix);return ()=>subscriptions.delete(fn)},
    configure(patch){
      mix=readMix({...mix,...patch});
      try{if(save)save(mix);else localStorage.setItem(storageKey,JSON.stringify(mix))}catch{}
      apply();for(const fn of subscriptions)fn(mix);
    },
    unlock,play,
    amplify(value){amp=value;route()},
    signal(){
      if(!ctx||ctx.state!=='running'||hidden||!amp?.power||!amp.level)return null;
      if(amp.source==='radio')return station>=0&&volume&&effective()?radioTap?.read():null;
      return local?.format===amp.source&&!local.audio.paused&&!local.audio.ended&&local.audio.volume?local.tap?.read():null;
    },
    tune(index,level){station=index;volume=level;if(index>=0)unlock();radio?.set(canPlay()?station:-1,volume);return !!radio},
    weather(value,vent=0){rainLevel=value;opening=vent;loops()},
    walk(next){pose=next;position()},
    focus(value){if(focused!==!!value){focused=!!value;position()}},
    travel(distance,now){
      const side=step(distance,now);
      if(side&&mix.steps)voice('step','hands',footstepGain,.97+Math.random()*.07,side*.19,foot++%4);
    },
    transport(value){
      const item=value?.item,p=value?.position;
      const format=item?.format;
      const velocity=format==='cd'?traySpeed(p):0;
      if(velocity!==speed){speed=velocity;loops()}
      if(item&&previous?.id===item.id&&previous.format===format&&previous.position!==p){
        for(const name of motionSounds(format,previous.position,p))play(name,format);
      }
      previous=item?{id:item.id,format,position:p}:null;
    },
    stylus(down,rate){
      if(contact===down&&rpm===rate)return;
      if(down!==contact)play(down?'needle':'lift','vinyl');
      contact=down;rpm=rate;loops();
    },
    // Only the visitor's temporary local element is eligible. A Spotify SDK
    // element, account or remote output never enters this graph.
    attach(audio,format){
      if(ended||ctx?.state!=='running'||!ctx.createMediaElementSource)return;
      let path,source;
      try{
        path=roomPath(ctx,ctx.destination,true);
        source=ctx.createMediaElementSource(audio);
        releaseLocal();
        source.connect(path.input);local={path,source,format,audio,tap:meterTap(ctx,path.input)};route();position();
        return ()=>{if(local?.source===source)releaseLocal()};
      }catch{
        // After createMediaElementSource succeeds the element has no native
        // output of its own. Preserve the dry signal if routing later fails.
        if(source){
          if(local?.source===source)local=null;
          source.disconnect();source.connect(ctx.destination);
        }
        path?.destroy();
        if(source)return ()=>source.disconnect();
      }
    },
    visibility(value){
      hidden=!!value;
      if(hidden){speed=0;previous=null}
      apply();
    },
    destroy(){
      ended=true;subscriptions.clear();releaseLocal();
      if(!ctx)return;
      ctx.onstatechange=null;
      for(const entry of active)entry.source.stop();
      radioTap?.destroy();radio?.destroy();
      for(const path of Object.values(paths))path.destroy();
      fx.disconnect();cache.clear();ctx.close().catch(()=>{});
    }
  };
}
