// Three fictional Tartu broadcasts. Each score is rendered once on first tune.
// A single looping source keeps the beat independent of rendering and timers.
export const stations=[
  {name:'Emajõgi',fm:'88.4',genre:'Estonian jazz'},
  {name:'Ööbuss',fm:'94.7',genre:'Lo-fi beats'},
  {name:'Kaja',fm:'103.2',genre:'Ambient electronic'}
];
const rate=16000,tau=2*Math.PI;
function noise(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1);
}

// The first note of each voicing is for the bass. Melodic phrases give
// the eighth-note position, MIDI pitch and length in eighths.
const jazz=[
  [41,57,60,64,67], [44,59,62,65,68], [43,58,62,65,69], [36,58,62,64,69],
  [45,55,60,64,71], [38,54,60,64,69], [43,53,58,62,69], [36,52,58,62,69],
  [34,53,57,60,62], [34,53,55,61,65], [33,52,55,60,64], [38,54,60,63,69],
  [43,53,58,62,69], [36,52,58,62,69], [41,52,57,62,67], [36,58,61,64,67]
];
const head=[
  [[1,72,1],[2,76,2],[5,79,1],[6,81,3]],
  [[2,80,1],[3,77,2],[6,74,1],[7,71,1]],
  [[0,70,2],[3,74,1],[4,77,3]],
  [[1,76,1],[2,74,1],[3,70,1],[4,69,2],[7,67,1]],
  [[0,72,2],[3,71,1],[4,76,2],[6,79,1]],
  [[0,78,3],[5,76,1],[6,72,1],[7,69,1]],
  [[0,70,3],[4,69,1],[5,67,1],[6,65,2]],
  [[2,64,1],[3,67,1],[4,69,2]],
  [[0,77,3],[3,74,1],[5,72,1],[6,69,2]],
  [[0,67,2],[2,73,3],[6,77,1],[7,79,1]],
  [[0,76,3],[4,72,1],[5,71,1],[6,69,2]],
  [[1,69,1],[2,72,2],[5,75,1],[6,78,2]],
  [[0,81,2],[3,79,1],[4,77,2],[6,74,1]],
  [[0,76,2],[2,70,3],[5,69,1],[6,67,2]],
  [[0,65,5],[6,69,1],[7,72,1]],
  [[0,73,1],[2,70,2],[5,67,2]]
];
function trio({bar,note,chord,drum,line}){
  const k=bar%16,j=bar>=16&&k>=4?k+8:k;
  const [root,...keys]=jazz[j];
  const next=jazz[bar===23?0:(j+1)%16][0];
  chord('felt',keys,bar%3===0?0:1,2.7,.28);
  if(bar%4!==2)chord('felt',keys,bar%2?5:6,1.5,.20);
  const walking=bar>=8&&bar<16;
  note('wood',root,0,walking?1.8:3.3,.74);
  if(walking)note('wood',keys[0]-12,2,1.7,.54);
  note('wood',root+(root>41?-5:7),4,2.1,.58);
  if(walking||bar%2)note('wood',next+(next>root?-1:1),6,1.8,.51);
  line('vibes',head[j],.44);
  for(const s of [0,2,3,4,6,7])drum('brush',s,s%4===2?.22:.11);
  for(const s of [2,6])drum('snare',s,.095);
}
const night=[
  [33,56,59,61,64], [32,54,59,63,68], [37,52,59,63,68], [35,54,57,61,64],
  [30,52,56,57,61], [32,54,59,63,66], [37,52,56,59,63], [40,54,57,61,64]
];
const refrain=[
  [[0,76,3],[3,73,1],[4,71,2],[7,68,1]],
  [[1,71,1],[2,75,3],[6,71,1]],
  [[0,68,4],[5,64,1],[6,63,1]],
  [[0,66,2],[3,69,1],[4,73,2]],
  [[1,68,1],[2,69,3],[6,73,2]],
  [[0,71,2],[2,68,1],[5,66,2]],
  [[0,64,3],[3,63,1],[4,59,3]],
  [[3,61,1],[4,64,1],[5,66,1],[6,69,1],[7,71,1]]
];
function nightBus({bar,note,chord,drum,line}){
  const j=bar%8,[root,...keys]=night[j];
  chord('tine',keys,0,4.7,.38);
  chord('tine',keys,5,2.4,.23);
  note('round',root,.06,3.8,.85);
  note('round',root+(bar%2?7:12),5,1.8,.59);
  if(bar<8||j>=4)line('felt',refrain[j],.56);
  else line('tine',refrain[(j+4)%8].slice(0,2),.39);
  for(const s of bar%2?[0,3,5]:[0,4,5])drum('kick',s,s===0?1:.74);
  if(j===7)return;
  for(const s of [2.08,6.08])drum('snare',s,.57);
  for(let i=0;i<8;i++)drum('hat',i,i%2?.13:.21);
  if(j===3)drum('snare',7.5,.19);
}
const river=[
  [40,55,59,64,66],[36,55,59,62,64],[43,55,59,62,69],[38,54,57,62,64],
  [33,55,59,60,64],[36,55,59,62,64],[40,55,59,62,66],[38,54,57,62,69],
  [36,55,59,62,64],[35,54,57,62,66]
];
function reflections({bar,note,chord}){
  const [root,...keys]=river[bar%10];
  chord('haze',keys,0,7,.21);
  note('round',root,0,6.7,.48);
  const pattern=bar<10?[0,2,3,1,2,3]:[1,3,2,0,3,1];
  pattern.forEach((v,i)=>{
    if(i===4||bar%5===4&&i>1)return;
    note('bell',keys[v]+12,i,3.9,i%3?.18:.32);
  });
  if(bar%2===0)note('haze',keys[bar%4]+12,1,8,.35);
}

// Timbres have a sustained body and a brighter, independently decaying
// attack. The close second oscillator in the pad beats against the first.
const voices={
//        onset, decay, release, partial, strength, attack decay
  wood:  [.009,.42,.09,2.01,.71,.18],
  felt:  [.011,.69,.15,2.003,.37,.31],
  vibes: [.006,.86,.27,3.997,.39,.14],
  round: [.022,1.3,.19,2,.48,.54],
  tine:  [.008,.91,.26,5.01,.23,.17],
  bell:  [.012,.54,.39,2.76,.29,.12],
  haze:  [.46,4,.72,1.005,.92,3.5]
};
function programme(index){
  const [score,bpm,bars,steps,swing]=[
    [trio,111,24,8,.24],[nightBus,79,16,8,.13],[reflections,83,20,6,0]
  ][index];
  const beat=30/bpm,frames=Math.round(rate*beat*steps*bars);
  const mix=new Float32Array(frames),random=noise(613+index);
  const wave=new Float32Array(4096);
  for(let i=0;i<wave.length;i++)wave[i]=Math.sin(i*tau/wave.length);
  let bar=0;
  function onset(s){
    const shift=(Math.floor(s)%2?swing:0)*beat+.005*random();
    return Math.round(rate*((bar*steps+s)*beat+shift)+frames)%frames;
  }
  function note(voice,pitch,s,length,level){
    const [rise,decay,tail,ratio,bright,fall]=voices[voice];
    const start=onset(s),hold=Math.round(length*beat*rate),end=hold+Math.round(tail*rate);
    const step=wave.length*440*2**((pitch-69)/12)/rate*(1+.0008*random());
    const fade=Math.exp(-1/(rate*decay)),loss=Math.exp(-1/(rate*fall));
    let body=level*(1+.067*random()),edge=body*bright;
    for(let i=0;i<end;i++){
      const attack=Math.min(1,i/(rise*rate)),release=i<hold?1:(end-i)/(end-hold);
      const phase=i*step;
      const tone=body*wave[phase&4095]+edge*wave[(phase*ratio)&4095];
      mix[(start+i)%frames]+=tone*attack*release*release;
      body*=fade;edge*=loss;
    }
  }
  function chord(voice,keys,s,len,level){
    keys.forEach((pitch,i)=>note(voice,pitch,s+.023*i,len,level));
  }
  function line(voice,phrase,level){
    for(const [s,pitch,len] of phrase)note(voice,pitch,s,len,level*(s%2?.87:1));
  }
  function drum(kind,s,level){
    const start=onset(s),kick=kind==='kick',snare=kind==='snare';
    const seconds=kick?.33:snare?.24:kind==='brush'?.32:.105;
    const end=Math.round(seconds*rate);
    let low=0;
    for(let i=0;i<end;i++){
      const t=i/rate,x=random();
      low+=.51*(x-low);
      const v=kick?Math.sin(tau*(62*t+1.6*(1-Math.exp(-49*t)))) :
        snare?low+.31*Math.sin(tau*177*t)*Math.exp(-25*t):x-low;
      const env=Math.min(1,i/(kind==='brush'?540:29))*(1-i/end)**3;
      mix[(start+i)%frames]+=v*level*env;
    }
  }
  for(;bar<bars;bar++)score({bar,note,chord,line,drum});

  // Circular tape echoes, a little slow pitch drift and a small mono cabinet.
  const echoes=index===2?[[1.5,.42],[3,.22],[4.5,.13]]:[[.073,.17],[.13,.09],[1.5,.08]];
  const wet=mix.slice();
  for(const [time,gain] of echoes){
    const offset=Math.round(time*beat*rate);
    for(let i=0;i<frames;i++)wet[i]+=gain*mix[(i+frames-offset)%frames];
  }
  let dc=0,body=0,power=0;
  const turns=Math.round(.62*frames/rate),depth=index===1?10:4;
  for(let i=-500;i<frames;i++){
    const t=i+frames+depth*Math.sin(tau*i*turns/frames);
    const k=Math.floor(t),a=wet[k%frames],x=a+(t-k)*(wet[(k+1)%frames]-a);
    dc+=.021*(x-dc);body+=.68*(x-body);
    if(i<0)continue;
    const v=Math.tanh(.94*(body-dc));
    mix[i]=v;power+=v*v;
  }
  const scale=.07*Math.sqrt(frames/power);
  for(let i=0;i<frames;i++)mix[i]*=scale;
  return mix;
}

function tuning(){
  const data=new Float32Array(rate*.33),random=noise(4489);
  let grain=0;
  for(let i=0;i<data.length;i++){
    const t=i/data.length;
    grain+=.68*(random()-grain);
    data[i]=Math.sin(Math.PI*t)**2*(grain*.067+.009*Math.sin(tau*t*(489-181*t)));
  }
  return data;
}

// This same module doubles as a short-lived renderer, so a first tune
// needn't block the room. A restricted host can still synthesize locally.
if(typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope){
  self.onmessage=({data})=>{
    const pcm=programme(data);
    self.postMessage(pcm,[pcm.buffer]);
  };
}

export function createRadio(ctx,target){
  const buffers=new Map(),active=new Set(),origins=new Map();
  let selected=-1,volume=0,destroyed=false,worker=null;
  function store(id,pcm){
    const b=ctx.createBuffer(1,pcm.length,rate);
    b.getChannelData(0).set(pcm);buffers.set(id,b);
  }
  function tune(id){
    if(!buffers.has(-1))store(-1,tuning());
    const at=ctx.currentTime;
    start(-1,at);
    if(buffers.has(id)){start(id,at+.135);return}
    const finish=pcm=>{
      worker?.terminate();worker=null;
      store(id,pcm||programme(id));
      start(id,Math.max(ctx.currentTime,at+.135));
    };
    if(typeof Worker!=='undefined'){
      try{
        const job=new Worker(import.meta.url,{type:'module'});
        worker=job;
        job.onmessage=e=>{if(worker===job)finish(e.data)};
        job.onerror=e=>{e.preventDefault();if(worker===job)finish()};
        job.postMessage(id);
        return;
      }catch{}
    }
    finish();
  }
  function start(id,at){
    const source=ctx.createBufferSource(),amp=ctx.createGain();
    const entry={source,amp,retiring:false};
    source.buffer=buffers.get(id);source.loop=id>=0;
    amp.gain.value=0;
    amp.gain.setTargetAtTime(volume,at,id<0?.005:.065);
    source.connect(amp);amp.connect(target);
    source.onended=()=>{
      source.disconnect();amp.disconnect();active.delete(entry);
    };
    active.add(entry);
    if(!origins.has(id))origins.set(id,at);
    const offset=id<0?0:(at-origins.get(id))%(source.buffer.length/rate);
    source.start(at,offset);
  }
  return {
    set(index,value){
      if(destroyed)return;
      const level=Number.isFinite(value)?Math.min(1,Math.max(0,value)):0;
      const next=level&&Number.isInteger(index)&&stations[index]?index:-1;
      if(next===selected&&level===volume)return;
      volume=level;
      const now=ctx.currentTime;
      for(const entry of active){
        if(entry.retiring)continue;
        const {source,amp}=entry;
        amp.gain.cancelScheduledValues?.(now);
        if(next===selected)amp.gain.setTargetAtTime(level,now,.018);
        else{
          entry.retiring=true;
          amp.gain.setTargetAtTime(0,now,.009);source.stop(now+.05);
        }
      }
      if(next!==selected){
        worker?.terminate();worker=null;
        selected=next;
        if(next>=0)tune(next);
      }
    },
    destroy(){
      if(destroyed)return;
      destroyed=true;worker?.terminate();worker=null;
      for(const {source,amp} of active){
        source.onended=null;source.stop();source.disconnect();amp.disconnect();
      }
      active.clear();buffers.clear();origins.clear();
    }
  };
}
