import {cdOrigin,cdButtons,cdFrame,cdPoint} from './cd-motion.js';
import {mm} from './dimensions.js';

export const inputs=['vinyl','cd','radio'];
export const dials={
  power:{x:-164,z:-107,r:10,y:-40},
  source:{x:51,z:-105,r:20,y:-52},
  level:{x:136,z:-99,r:33,y:-61}
};
const clamp=x=>Math.min(1,Math.max(0,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

// Compare against the actual front caps, in millimetres. Reject the back,
// grazing rays and controls hidden by an extended drawer.
export function stereoHit(rig,x,y,open=false){
  if(!rig?.perspective)return null;
  const eye=rig.eye.map((v,i)=>(v-cdOrigin[i])/mm);
  if(eye[1]>=-31||Math.hypot(eye[0],eye[1])>1200)return null;
  const ray=rig.front.map((v,i)=>-v+(rig.right[i]*(x-rig.ox)+rig.up[i]*(rig.oy-y))/rig.focal);
  if(ray[1]<=0)return null;
  if(open&&ray[2]<0&&eye[2]>50){
    const t=(50-eye[2])/ray[2],u=eye[0]+t*ray[0],v=eye[1]+t*ray[1];
    if(u>=-134&&u<=26&&v>=-158&&v<=0)return null;
  }
  for(const [key,d] of Object.entries(dials)){
    const t=(d.y-eye[1])/ray[1];
    if(t>0&&Math.hypot(eye[0]+t*ray[0]-d.x,eye[2]+t*ray[2]-d.z)<d.r+6)return key;
  }
  return null;
}
const centre=cdPoint([0,-40,-320]);
function visible(rig){
  if(!rig?.perspective||rig.eye[1]>=cdOrigin[1])return false;
  const v=centre.map((p,i)=>p-rig.eye[i]),z=-dot(v,rig.front),r=480*mm;
  return z+r>0&&Math.abs(dot(v,rig.right))<r+(z+r)*rig.width/(2*rig.focal)&&
    Math.abs(dot(v,rig.up))<r+(z+r)*rig.height/(2*rig.focal);
}
function dial(x,y,z,a){
  const c=Math.cos(a),s=Math.sin(a);
  return {...cdFrame(x,y,z),right:[c,0,-s],normal:[s,0,c]};
}
export function drawEquipment(draw,s){
  if(!s)return;
  for(const {action} of cdButtons)draw('key'+action,cdFrame(0,action===s.key?s.travel:0,0));
  const {source,level}=dials;
  draw('power',cdFrame(0,s.power?2:0,0));
  if(s.power)draw('backlight');
  draw('source',dial(source.x,source.y,source.z,(inputs.indexOf(s.source)-1)*.92));
  draw('level',dial(level.x,level.y,level.z,(s.level-.5)*4.7));
  for(let i=0;i<2;i++)draw('needle',dial(-99+76*i,-34,-119,-.76+s.vu[i]*1.52));
  draw('cone',cdFrame(0,-s.excursion,0));
}

// The analyser branches have no destination. No samples leave the graph.
export function meterTap(ctx,node){
  if(!ctx.createAnalyser||!ctx.createChannelSplitter)return null;
  let splitter;
  try{
    splitter=ctx.createChannelSplitter(2);
    const channels=[0,1].map(i=>{
      const a=ctx.createAnalyser();a.fftSize=1024;
      const data=new Float32Array(a.fftSize);
      splitter.connect(a,i);
      return ()=>{a.getFloatTimeDomainData(data);return data};
    });
    node.channelCount=2;node.channelCountMode='explicit';
    node.connect(splitter);
    return {
      read(){
        let bass=0;
        const rms=channels.map(sample=>{
          const data=sample();let energy=0,low=0;
          for(const x of data){energy+=x*x;low+=.018*(x-low)}
          bass+=low;
          return Math.sqrt(energy/data.length);
        });
        return {rms,bass};
      },
      destroy(){splitter.disconnect()}
    };
  }catch{splitter?.disconnect();return null}
}

export function createStereo({sound,wake,receiver,local,transport,opened}){
  let power=true,level=1,source='vinyl',key='',pressed=-Infinity,last=0,drag=null;
  const vu=[0,0],listeners=new Set();
  function update(){
    sound.amplify({power,level,source});
    const p=local();
    p?.setOutputGain(power&&source===transport()?.item.format?level:0);
    for(const fn of listeners)fn({power,level,source});
    wake();
  }
  function select(next,manual=false){
    if(!inputs.includes(next))return;
    if(manual&&next==='radio'&&!receiver(true))next='vinyl';
    if(manual&&next!=='radio')receiver(false);
    source=next;update();
  }
  function adjust(n){
    level=clamp(n);update();
  }
  function hit(rig,x,y){return stereoHit(rig,x,y,opened())}
  function use(id){
    if(!Object.hasOwn(dials,id))return false;
    sound.unlock();sound.play('button','cd');
    if(id==='power'){power=!power;update()}
    if(id==='source'){
      const next=inputs[(inputs.indexOf(source)+1)%3];
      select(next==='radio'&&transport()?.playing?'vinyl':next,true);
    }
    if(id==='level')adjust(level>=.999?0:Math.min(1,level+.1));
    return true;
  }
  function pointer(e,el,rig){
    if(drag||e.button!==0||e.isPrimary===false)return false;
    const rect=el.getBoundingClientRect();
    const id=hit(rig,e.clientX-rect.left,e.clientY-rect.top);
    if(!id)return false;
    e.preventDefault();sound.unlock();
    const start=level,x=e.clientX,y=e.clientY;
    const ctrl=new AbortController(),opts={capture:true,signal:ctrl.signal};
    let moved=false;
    const cancel=()=>{
      ctrl.abort();drag=null;
      if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
      if(moved&&id==='level')adjust(start);
    };
    drag=cancel;el.setPointerCapture(e.pointerId);
    window.addEventListener('pointermove',p=>{
      if(p.pointerId!==e.pointerId)return;
      const dx=p.clientX-x,dy=y-p.clientY;
      if(!moved&&Math.hypot(dx,dy)<3)return;
      moved=true;
      if(id==='level')adjust(start+(dx+dy)/Math.min(230,rect.width*.55));
    },opts);
    window.addEventListener('pointerup',p=>{
      if(p.pointerId!==e.pointerId)return;
      ctrl.abort();drag=null;
      if(!moved)use(id);
    },opts);
    for(const type of ['lostpointercapture','pointercancel'])el.addEventListener(type,p=>{
      if(p.pointerId===e.pointerId)cancel();
    },opts);
    window.addEventListener('blur',cancel,opts);
    window.addEventListener('keydown',p=>{if(p.key==='Escape')cancel()},opts);
    return true;
  }
  return {
    select,adjust,use,hit,pointer,update,
    restore(format){
      sound.unlock();sound.play('button','cd');
      power=true;
      if(!level)level=.6;
      select(format,true);
    },
    subscribe(fn){listeners.add(fn);fn({power,level,source});return ()=>listeners.delete(fn)},
    press(id){key=id;pressed=performance.now();wake()},
    frame(rig,now,reduced){
      if(!visible(rig))return null;
      const dt=Math.max(.001,Math.min(.2,(now-last)/1000));last=now;
      const signal=power&&level&&!reduced?sound.signal():null;
      for(let i=0;i<2;i++){
        const target=signal?clamp((20*Math.log10(signal.rms[i]+1e-6)+42)/36):0;
        vu[i]=reduced?0:target+(vu[i]-target)*Math.exp(-dt/(target>vu[i]?.059:.26));
        if(vu[i]<.001)vu[i]=0;
      }
      const t=clamp((now-pressed)/215),travel=reduced?0:2.9*Math.sin(Math.PI*Math.sqrt(t));
      const excursion=signal?2.6*Math.tanh(signal.bass*4):0;
      return {power,source,level,vu,key,travel,excursion,moving:!!(signal||vu[0]||vu[1]||!reduced&&t<1)};
    },
    destroy(){listeners.clear();drag?.()}
  };
}
