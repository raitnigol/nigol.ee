import {grainAt} from './surface-detail.js';
import {lacquer} from './cd-mesh.js';
import {lpPaper} from './lp-motion.js';
import {mediaCount,selectMedium} from './packaging.js';

const tau=2*Math.PI;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[r,s,t])=>[y*t-z*s,z*r-x*t,x*s-y*r];
const unit=v=>{const d=Math.hypot(...v);return v.map(n=>n/d)};
export const faceOn=()=>[[1,0,0],[0,1,0],[0,0,1]];

// Screen-relative axis/angle rotation, including roll. Re-orthogonalize
// after each turn so even thousands of pointer events preserve the hole.
export function turnDisc(frame,dx,dy,roll=0){
  const angle=Math.hypot(dx,dy,roll);
  if(!angle)return frame;
  const axis=[-dy/angle,dx/angle,roll/angle],c=Math.cos(angle),s=Math.sin(angle);
  const turn=v=>{
    const tangent=cross(axis,v),d=dot(axis,v)*(1-c);
    return v.map((n,i)=>n*c+tangent[i]*s+d*axis[i]);
  };
  const n=unit(turn(frame[2])),r=unit(cross(turn(frame[1]),n));
  return [r,cross(n,r),n];
}

function ring(g,r,w,color){
  g.beginPath();g.arc(0,0,r,0,tau);g.strokeStyle=color;g.lineWidth=w;g.stroke();
}
function gradient(g,stops){
  for(const [x,c] of stops)g.addColorStop(x,c);
  return g;
}
function vinyl(item,reverse){
  const c=document.createElement('canvas');
  c.width=c.height=2048;
  const g=c.getContext('2d');g.translate(1024,1024);
  g.fillStyle='#100f12';g.fillRect(-1024,-1024,2048,2048);
  // Cut the playing bands into the full-size texture once per face.
  // Vary the pitch, then let the view-dependent window move over the cut.
  for(let i=368;i<1012;i+=1.64+.24*Math.sin(i*.19)){
    const cut=grainAt(2,.23,i*1.63/1024,.0016);
    const l=15+Math.round(4*Math.sin(i*.27)*Math.cos(i*.083)+4*Math.sin(i*2.7)+15*cut);
    ring(g,i,1.12,'hsl(257 6% '+l+'%)');
  }
  g.beginPath();
  const turns=3.25;
  for(let i=0;i<=1300;i++){
    const t=i/1300,a=(reverse?.64:.2)+turns*t*tau,r=368-21*t;
    g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  g.lineWidth=1.2;g.strokeStyle='#696875';g.stroke();
  for(const r of reverse?[370,513,619,743,878,1009]:[370,457,583,690,803,903,1009]){
    ring(g,r,7,'#09080b');ring(g,r+3.4,1.4,'#615f67');ring(g,r-4,.9,'#66616a');
  }
  ring(g,347,1.55,'#57565c');ring(g,344,1,'#05040a');
  ring(g,1017,2.1,'#49464a');
  g.save();g.beginPath();g.arc(0,0,333,0,tau);g.clip();
  if(!reverse)g.drawImage(lpPaper(item,768),-333,-333,666,666);
  else{
    // Never mirror a face scan or borrow the second record for side B.
    g.fillStyle=item.color;g.fillRect(-334,-334,668,668);
    g.fillStyle=item.ink;g.textAlign='center';g.font='600 35px Arial';g.fillText(item.artist,0,-184,440);
    g.font='italic 29px Georgia';g.fillText(item.title,0,-137,505);
    g.font='56px Georgia';g.fillText(item.medium===2?'D':'B',0,169);
    g.font='18px Arial';g.fillText('P L I N T H',0,232);
    ring(g,308,2,item.ink);
  }
  g.restore();
  ring(g,331,3,'#0006');ring(g,310,1,'#fff5');ring(g,118,4,'#0002');ring(g,115,2,'#fff5');
  ring(g,28,5,'#262327aa');
  return c;
}

// At shelf scale the pitch of a groove is smaller than a screen pixel.
// Filter once per octave, retaining the original for close inspection.
export function vinylLevel(levels,diameter,cosine){
  const target=diameter*Math.max(.52,Math.sqrt(Math.abs(cosine)));
  let i=0;
  while(levels[i].width>256&&levels[i].width>target*1.52){
    const src=levels[i++];
    if(levels[i])continue;
    const c=document.createElement('canvas');
    c.width=c.height=src.width>>1;
    const g=c.getContext('2d');
    g.drawImage(src,0,0,c.width,c.height);
    levels[i]=c;
  }
  return levels[i];
}

function illuminate(g,cd,back,frame){
  const [r,d,n]=frame,side=back?-1:1;
  const light=[-.51,-.72,.47];
  const angle=Math.atan2(dot(light,d),side*dot(light,r))+.12;
  const incidence=Math.abs(n[2]);
  g.save();
  if(cd&&back){
    const metal=gradient(g.createConicGradient(angle+.5,0,0),[
      [0,'#93939a'],[.11,'#fcf8f2'],[.28,'#adb5b7'],[.38,'#60636c'],[.5,'#bbbabb'],
      [.64,'#eee8df'],[.72,'#b3bfc9'],[.88,'#595760'],[1,'#93939a']]);
    g.fillStyle=metal;g.fillRect(-1,-1,2,2);
    ring(g,.972,.031,'#fefaff50');ring(g,.943,.003,'#58535c');
    ring(g,.368,.035,'#ffffff3b');ring(g,.334,.022,'#3b3a43');ring(g,.276,.08,'#87868a');
    for(let i=0;i<210;i++){
      const a=i*.03;g.beginPath();g.arc(0,0,.329,a,a+.004+(i%4)*.002);
      g.lineWidth=.009;g.strokeStyle='#ededeb99';g.stroke();
    }
  }
  g.beginPath();g.arc(0,0,cd?.983:.994,0,tau);g.arc(0,0,cd?.352:.331,0,tau,true);g.clip();
  const spectrum=cd?[[0,'#fff0'],[.025,'#e42dfa11'],[.044,'#9275ff99'],[.063,'#33e0ffab'],[.077,'#3fff89ab'],
    [.092,'#fff5a9ae'],[.105,'#ff9944a8'],[.117,'#ff2b3c70'],[.157,'#fff0']]:
    [[0,'#fff0'],[.036,'#a4a8c220'],[.058,'#c3d6fc43'],[.069,'#e1edff78'],
      [.074,'#d7e4ff39'],[.081,'#fff4ee66'],[.095,'#efe5db30'],[.13,'#fff1'],[.21,'#fff0']];
  const beam=g.createConicGradient(angle-.7+.32*side*n[0],0,0);
  for(const k of [0,.5])for(const [v,col] of spectrum)beam.addColorStop(k+v,col);
  g.fillStyle=beam;g.globalAlpha=cd?(back?.91:.21):.68+.19*incidence;g.fillRect(-1,-1,2,2);
  g.restore();
  g.save();g.rotate(angle);g.translate(.48*side*n[1],0);
  g.fillStyle=gradient(g.createLinearGradient(-1.6,0,1.6,0),[[0,'#0005'],[.29,'#49486611'],[.61,'#fff0'],[.71,'#fffbee24'],[.78,'#fff3'],[.81,'#fff0'],[1,'#0004']]);
  g.fillRect(-1.6,-1.6,3.2,3.2);g.restore();
  if(cd&&back){
    ring(g,.234,.177,'#343234aa');ring(g,.23,.012,'#faf5ed');ring(g,.207,.007,'#0e1114');ring(g,.15,.035,'#c7c6c6');
  }
  ring(g,.995,.008,cd?'#fff9':'#585455');
}

// Orthographic projection of a solid annulus. Its wall is the span between
// the two rim ellipses. Only the overlap of both bores is transparent.
export function renderDisc(g,frame,cd,texture){
  const [r,d,n]=frame,back=n[2]<0,sign=back?-1:1;
  const hole=cd?7.5/60:3.65/150.8,half=cd?.6/60:.85/150.8;
  const angle=Math.atan2(sign*n[1],sign*n[0]);
  const depth=half*Math.hypot(n[0],n[1]),k=Math.abs(n[2]);
  g.save();g.rotate(angle);
  const ellipse=(x,r)=>{g.beginPath();g.ellipse(x,0,k*r,r,0,0,tau)};
  g.fillStyle=gradient(g.createLinearGradient(0,-1,0,1),[[0,'#cbc7bc'],[.13,cd?'#62636d':'#292730'],
    [.32,cd?'#fdfdfa':'#88868a'],[.5,cd?'#71717c':'#211f25'],[.83,cd?'#dededf':'#494751'],[1,'#17151c']]);
  ellipse(-depth,1);g.fill();g.fillRect(-depth,-1,depth*2,2);ellipse(depth,1);g.fill();
  g.save();ellipse(depth,hole);g.clip();g.fillStyle=cd?'#827e78':'#08070a';g.fillRect(-1,-1,2,2);
  g.globalCompositeOperation='destination-out';ellipse(-depth,hole);g.fill();g.restore();
  g.restore();
  if(k<.0005)return;
  g.save();
  g.transform(r[0]*sign,r[1]*sign,d[0],d[1],n[0]*half*sign,n[1]*half*sign);
  g.beginPath();g.arc(0,0,1,0,tau);g.arc(0,0,hole,0,tau,true);g.clip();
  if(texture)g.drawImage(texture,-1,-1,2,2);
  illuminate(g,cd,back,frame);
  g.restore();
}

export function inspectDisc(copy,number=1,changeMedium){
  const node=document.createElement('dialog'),cd=copy.format==='cd';
  const medium=cd?'CD':'LP',twin=mediaCount(copy)===2;
  node.className='dv';node.setAttribute('aria-label','Inspect disc');
  node.innerHTML=`<header><div><strong></strong><span></span></div>
    <button data-op="close" aria-label="Close disc view" autofocus>×</button></header>
    <div class="dv-stage"><canvas tabindex="0" role="img" aria-label="Drag to rotate. Arrow keys turn the disc, Q and E spin it, F flips it, and zero resets the view."></canvas></div>
    <footer><small></small><div class="dv-tools">
      <button data-op="medium" hidden></button>
      <button data-op="flip" aria-keyshortcuts="F">Flip disc</button>
      <button data-op="out" aria-label="Zoom out">−</button>
      <button data-op="in" aria-label="Zoom in">+</button>
      <button data-op="reset" aria-keyshortcuts="0">Reset</button>
    </div><span>Drag to turn · Scroll or pinch to zoom</span></footer>`;
  const el=q=>node.querySelector(q),btn=k=>el('[data-op="'+k+'"]');
  el('strong').textContent=copy.title;el('header span').textContent=copy.artist;
  const canvas=el('canvas'),g=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pointers=new Map(),events=new AbortController();
  const on=(t,k,f,opts={})=>t.addEventListener(k,f,{...opts,signal:events.signal});
  let item,front,back,frame=faceOn(),zoom=1,ox=0,oy=0,radius=1,anim=0,paint=0,last='',previous=null;
  function show(){
    paint=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||!node.open)return;
    const dpi=Math.min(devicePixelRatio||1,2.5,3000/Math.max(w,h));
    const W=Math.round(w*dpi),H=Math.round(h*dpi);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    radius=Math.min(w,h)*.462;
    const limit=radius*(zoom-1);
    ox=clamp(ox,-limit,limit);oy=clamp(oy,-limit,limit);
    const scale=radius*zoom*dpi;
    g.resetTransform();g.clearRect(0,0,W,H);
    g.setTransform(scale,0,0,scale,W/2+ox*dpi,H/2+oy*dpi);
    const reverse=frame[2][2]<0;
    const face=reverse?back:front;
    g.imageSmoothingQuality='high';
    renderDisc(g,frame,cd,cd?face:vinylLevel(face,scale*2,frame[2][2]));
    const side=cd?(reverse?'Playing surface':'Printed face'):'Side '+(item.medium===2?(reverse?'D':'C'):(reverse?'B':'A'));
    const label=medium+(twin?' '+item.medium:'')+'  /  '+side+'  ·  '+(cd?'120':'301.6')+' mm'+
      (reverse&&!cd||!reverse&&!item.art?.disc?'  ·  Plinth label':'');
    if(label!==last)el('small').textContent=last=label;
    btn('in').disabled=zoom>=3.5;btn('out').disabled=zoom<=1;
  }
  function draw(){if(!paint)paint=requestAnimationFrame(show)}
  function halt(){cancelAnimationFrame(anim);anim=0;previous=null}
  function reset(){
    halt();frame=faceOn();zoom=1;ox=oy=0;draw();
  }
  function load(n){
    item=selectMedium(copy,n);
    front=cd?item.art?.disc||lacquer(item):[vinyl(item,false)];
    back=cd?null:[vinyl(item,true)];
    btn('medium').hidden=!twin||!changeMedium;
    btn('medium').textContent='Use '+medium+' '+(n===2?1:2);
    reset();
  }
  function flip(){
    halt();
    const origin=frame,start=performance.now();
    function step(now){
      const t=reduced.matches?1:clamp((now-start)/430,0,1);
      frame=turnDisc(origin,Math.PI*t*t*(3-2*t),0);draw();
      if(t<1)anim=requestAnimationFrame(step);
    }
    step(start);
  }
  function magnify(factor,x=0,y=0){
    const next=clamp(zoom*factor,1,3.5);
    ox=x+(ox-x)*next/zoom;oy=y+(oy-y)*next/zoom;zoom=next;draw();
  }
  function close(){
    if(events.signal.aborted)return;
    events.abort();halt();cancelAnimationFrame(paint);observer.disconnect();pointers.clear();
    node.close();node.remove();canvas.width=0;front=back=item=copy=changeMedium=null;
  }
  on(node,'close',close);
  on(node,'click',e=>{
    switch(e.target.dataset.op){
      case 'close':close();break;
      case 'medium':load(item.medium===2?1:2);changeMedium?.(item.medium);break;
      case 'flip':flip();break;
      case 'reset':reset();break;
      case 'in':magnify(1.4);break;
      case 'out':magnify(1/1.4);break;
    }
  });
  const point=e=>{
    const b=canvas.getBoundingClientRect();
    return [e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2];
  };
  on(canvas,'wheel',e=>{
    e.preventDefault();magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-120,120)*.0028),...point(e));
  },{passive:false});
  on(canvas,'pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    halt();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));
  });
  on(canvas,'pointermove',e=>{
    const old=pointers.get(e.pointerId);
    if(!old)return;
    const [x,y]=point(e),dx=x-old[0],dy=y-old[1];
    pointers.set(e.pointerId,[x,y]);
    if(pointers.size===2){
      const [a,b]=[...pointers].find(([id])=>id!==e.pointerId)[1];
      ox+=dx/2;oy+=dy/2;previous=null;
      magnify(Math.hypot(x-a,y-b)/Math.max(1,Math.hypot(old[0]-a,old[1]-b)),(x+a)/2,(y+b)/2);
    }else if(e.shiftKey&&zoom>1){ox+=dx;oy+=dy;previous=null;draw()}
    else{
      const k=1.95/(radius*zoom),now=performance.now(),dt=clamp(now-(previous?.now??(now-16)),8,64);
      const v=e.shiftKey?[0,0,k*dx]:[k*dx,k*dy,0];
      frame=turnDisc(frame,...v);draw();
      previous={now,v:v.map((n,i)=>clamp(.65*n/dt+.35*(previous?.v[i]||0),-.006,.006))};
    }
  });
  function up(e){
    if(!pointers.delete(e.pointerId)||pointers.size||!previous||reduced.matches||e.type!=='pointerup')return;
    if(performance.now()-previous.now>70)return;
    let {v,now}=previous;
    function coast(time){
      const dt=clamp(time-now,0,40);now=time;
      v=v.map(n=>n*Math.exp(-dt/108));frame=turnDisc(frame,...v.map(n=>n*dt));draw();
      if(Math.hypot(...v)>.00008)anim=requestAnimationFrame(coast);
    }
    anim=requestAnimationFrame(coast);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(canvas,name,up);
  on(window,'keydown',e=>{
    if(!node.open||e.altKey||e.ctrlKey||e.metaKey)return;
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],KeyQ:[0,0,-1],KeyE:[0,0,1]}[e.code];
    if(dir){halt();frame=turnDisc(frame,...dir.map(n=>n*Math.PI/12));draw()}
    else if(e.key==='Escape')close();
    else if(e.code==='KeyF'&&!e.repeat)flip();
    else if(e.key==='0')reset();
    else if(e.key==='+'||e.key==='=')magnify(1.3);
    else if(e.key==='-')magnify(1/1.3);
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  },{capture:true});
  const observer=new ResizeObserver(draw);
  load(number);document.body.append(node);node.showModal();observer.observe(canvas);
  return close;
}
