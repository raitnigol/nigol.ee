import {meterTap} from './equipment.js';
import {createRadio} from './broadcast.js';
import {mm,listenerZ} from './dimensions.js';
import {acousticPosition,outsideMix} from './acoustics.js';
export {acousticPosition};
import {sampleRate,synthesize,voices} from './room-foley.js';

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const metres=1000*mm;
const storageKey='plinth.sound.v1';
export const footstepGain=.5;
export const defaultMix=Object.freeze({muted:false,level:45,steps:true,vinyl:true,spatial:true,reflections:true});

export function readMix(data){
  const mix={...defaultMix};
  for(const key of ['muted','steps','vinyl','spatial','reflections'])if(typeof data?.[key]==='boolean')mix[key]=data[key];
  if(Number.isFinite(data?.level))mix.level=clamp(Math.round(data.level),0,100);
  return mix;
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

// Reflection paths are allocated once, only for audible sources in Walk.
// Keep the full stereo original on a separate bypass for focused listening.
function roomPath(ctx,output,music=false){
  const input=gain(ctx,1),level=gain(ctx,music?0:1),balance=pan(ctx);
  const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.Q.value=-3;tone.frequency.value=20000;
  const nodes=[input,tone,level,balance];
  input.connect(tone);tone.connect(level);level.connect(balance);balance.connect(output);
  const dry=music?gain(ctx,1):null;
  if(dry){input.connect(dry);dry.connect(output);nodes.push(dry)}
  let wet,taps,prior,resetAt=0,available=!!ctx.createDelay;
  function build(images){
    // Reflected sound is softer at the top end. Fold only this branch to
    // mono before panning each surface in the listener's frame.
    const soft=ctx.createBiquadFilter();
    soft.type='lowpass';soft.frequency.value=Math.min(6200,ctx.sampleRate*.4);soft.Q.value=-3;
    soft.channelCount=1;soft.channelCountMode='explicit';
    wet=gain(ctx,0);nodes.push(soft,wet);
    taps=images.map(({delay,pan:side,gain:amount})=>{
      const wall=ctx.createDelay(.05),stereo=pan(ctx),tap=gain(ctx,amount);
      wall.delayTime.value=delay;if(stereo.pan)stereo.pan.value=side;
      soft.connect(wall);wall.connect(stereo);stereo.connect(tap);tap.connect(wet);
      nodes.push(wall,stereo,tap);
      return {time:wall.delayTime,side:stereo.pan,amount:tap.gain};
    });
    wet.connect(output);level.connect(soft);
  }
  return {
    input,voices:0,
    move(pose,format,hidden,vent,reflect,door,fresh=false){
      const z=pose&&listenerZ(pose);
      if(prior&&prior.x===pose?.x&&prior.y===pose?.y&&prior.z===z&&prior.yaw===pose?.yaw&&
        prior.hidden===hidden&&prior.vent===vent&&prior.reflect===reflect&&prior.door===door)return;
      const p=acousticPosition(pose,format,hidden,vent,reflect,door);
      // Short mechanical sounds need their true direction on the first
      // sample. Only interpolate while a source is already sounding.
      function direct(param,value){
        if((!prior||fresh)&&param.setValueAtTime){
          param.cancelScheduledValues(ctx.currentTime);
          param.setValueAtTime(value,ctx.currentTime);
        }else smooth(param,value,ctx);
      }
      if(dry)direct(dry.gain,pose?0:1);
      direct(level.gain,music&&!pose?0:p.gain);
      direct(tone.frequency,Math.min(ctx.sampleRate*.48,p.cutoff));
      if(balance.pan)direct(balance.pan,p.pan);
      if(p.taps&&!taps&&available){
        const start=nodes.length;
        try{build(p.taps)}
        catch{
          // A partial implementation must leave the direct path available.
          for(const node of nodes.splice(start))node.disconnect();
          available=false;taps=null;
        }
      }
      if(taps){
        // A camera shortcut jumps metres in a frame. Fade the returns while
        // resetting delays, avoiding an audible pitch sweep across the room.
        const jump=p.taps&&prior?.images&&wet.gain.cancelScheduledValues&&
          p.taps.some((t,i)=>Math.abs(t.delay-prior.images[i].delay)>.003);
        const now=ctx.currentTime;
        // A second visit or a switch to dry audio can arrive before the
        // scheduled reset. Only the newest pose may bring the returns back.
        if(now<resetAt){
          wet.gain.cancelScheduledValues(now);
          for(const tap of taps)tap.time.cancelScheduledValues(now);
        }else resetAt=0;
        if(jump){
          wet.gain.setTargetAtTime(0,now,.002);
          resetAt=now+.012;
        }
        if(!p.taps)resetAt=0;
        if(resetAt)wet.gain.setTargetAtTime(p.reflections,resetAt,.025);
        else if(p.reflections!==prior?.reflections)smooth(wet.gain,p.reflections,ctx);
        if(p.taps)for(const [i,t] of p.taps.entries()){
          const {time,side,amount}=taps[i],old=prior?.images?.[i];
          if(resetAt)time.setValueAtTime(t.delay,resetAt);
          else if(old?.delay!==t.delay)smooth(time,t.delay,ctx,.023);
          if(side&&old?.pan!==t.pan)smooth(side,t.pan,ctx);
          if(old?.gain!==t.gain)smooth(amount,t.gain,ctx);
        }
      }
      prior={x:pose?.x,y:pose?.y,yaw:pose?.yaw,z,hidden,vent,reflect,door,images:p.taps,reflections:p.reflections};
    },
    destroy(){for(const node of nodes)node.disconnect()}
  };
}

export function createRoomSound({makeContext=()=>new (globalThis.AudioContext||globalThis.webkitAudioContext)(),saved,save}={}){
  if(!saved)try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{}
  let mix=readMix(saved),ctx,fx,ended=false,hidden=false;
  let removed=[],pose=null,focused=false,local=null,previous=null,speed=0,contact=false,rpm=100/3;
  let crackle=null,motor=null,wind=null,opening=0,rainfall=null,rainLevel=0,foot=0;
  let door=0,courtyard=null,courtyardLevel=0;
  let radio,station=-1,volume=.72,radioTap,amp,platter;
  function route(){
    if(!ctx||!amp)return;
    const gainFor=format=>amp.power&&format===amp.source?amp.level:0;
    if(local)smooth(local.path.input.gain,gainFor(local.format),ctx,.009);
    smooth(paths.radio.input.gain,gainFor('radio'),ctx,.009);
  }
  const step=gait(),paths=Object.create(null),cache=new Map(),active=new Set(),subscriptions=new Set();
  const effective=()=>mix.muted||hidden?0:mix.level*.006;
  const listener=()=>focused||!mix.spatial?null:pose;
  const canPlay=()=>ctx&&ctx.state==='running'&&!ended&&effective()>0;
  function position(){
    if(!ctx)return;
    const ear=listener();
    for(const format in paths){
      const path=paths[format];
      if(path.voices||format==='radio'&&station>=0)path.move(ear,format==='cd'?'tray':format,removed,opening,mix.reflections,door);
    }
    if(local)local.path.move(ear,local.format,removed,opening,mix.reflections,door);
    // Closing behind a listener on the balcony should muffle the album,
    // not the street. Indoors, only an open door admits courtyard sound.
    const outside=outsideMix(focused?null:pose);
    const amount=outside+(1-outside)*door*.42;
    if(canPlay()&&amount>0){
      if(!courtyard)courtyard=voice('courtyard','courtyard',amount,1/3,0,0,true);
      else if(courtyardLevel!==amount)smooth(courtyard.amp.gain,amount,ctx,.055);
    }else if(courtyard){courtyard.stop(.15);courtyard=null}
    courtyardLevel=amount;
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
    if(where==='balcony'||where==='courtyard')paths[where]??=roomPath(ctx,fx);
    const path=paths[where],out=path?.input||fx;
    if(path){
      path.move(listener(),where==='cd'?'tray':where,removed,opening,mix.reflections,door,!path.voices);
      path.voices++;
    }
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
      if(path)path.voices--;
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
      motor=platter=crackle=rainfall=wind=courtyard=null;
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
    tune(index,level){
      station=index;volume=level;
      if(index>=0){unlock();position()}
      radio?.set(canPlay()?station:-1,volume);return !!radio;
    },
    furnishings(hidden=[]){removed=hidden.slice();position()},
    balcony(value){
      const next=Number.isFinite(value)?clamp(value,0,1):0;
      if(next!==door){door=next;position()}
    },
    weather(value,vent=0){
      rainLevel=value;
      if(opening!==vent){opening=vent;position()}
      loops();
    },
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
