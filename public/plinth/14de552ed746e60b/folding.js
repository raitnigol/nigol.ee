import {interior,printSurface} from './pressings.js';
import {compactDisc} from './casework.js';
import {lacquer} from './cd-mesh.js';
import {mediaCount,selectMedium} from './packaging.js';

function part(parent,name,tag='div'){
  const node=document.createElement(tag);
  node.className=name;parent.append(node);return node;
}

function tray(node,copy){
  part(node,'pf-bed');
  const hub=part(node,'pf-hub');
  for(let i=0;i<12;i++)part(hub,'pf-tooth').style.rotate=i*30+'deg';
  compactDisc(node,copy.art?.disc||lacquer(copy),copy.art?.disc?1280:1024);
}

// Work in the projection of the case, even where an unfolded panel
// extends beyond the square rotation target. Reserve just the outside
// edge for the hinge so a drag across the artwork still rotates a CD.
export function caseGrip(open,panel,insert,x,y){
  const inside=r=>r?.width>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  if(!inside(panel))return;
  const edge=open?x-panel.left:panel.right-x;
  if(edge<=Math.max(open?18:32,panel.width*(open ? .08 : .18)))return open?'shut':'open';
  if(open&&inside(insert))return 'book';
}

export function lidPose(fraction,fit,yaw=0,pitch=0){
  // The edge travels on a circular arc. Interpolate projected distance,
  // not angular velocity, to keep the latch close to the pointer.
  const x=Math.min(1,Math.max(0,fraction));
  const angle=Math.acos(1-2*x)*180/Math.PI;
  const scale=1+(fit-1)*x;
  return {angle,scale,yaw:yaw*(1-x),pitch:pitch*(1-x)-5*x,offset:x*50};
}

// Front print, varnish and left interior move as one rigid leaf. Both
// hinges share the centre of the spine, regardless of measured thickness.
export function bindFold(host,controls,copy,{medium=1,select,front,sound,announce,onFold}){
  const digi=copy.kind==='digipak',twin=copy.kind==='double';
  const jewel=copy.format==='cd'&&['jewel','slim'].includes(copy.kind);
  if(!copy.gatefold&&!digi&&!twin&&!jewel)return;
  const shell=host.querySelector('.pc-case'),body=shell.querySelector('.pc-body');
  const single=digi||jewel,cd=twin||single,hinged=jewel||twin,count=mediaCount(copy);
  shell.classList.add('pf-shell');
  if(jewel)shell.classList.add('pf-jewel');
  const leaf=part(body,'pf-leaf');
  for(const node of body.querySelectorAll('.pc-front'))leaf.append(node);
  let open=false,zoom=0,raised=0,built=false,closing,pocket,book;
  let holding,fitScale=1,progress=0,reseat;
  const selected=()=>medium;
  // A masked CD can be clipped by the other leaf's compositing layer.
  // Move the actual print out of the hinged tree for the duration of a lift.
  let floating;
  function seat(){
    if(!floating)return;
    const {disc,panel}=floating;
    floating=null;
    disc.getAnimations().forEach(a=>a.cancel());
    disc.classList.remove('pf-held');
    panel.append(disc);
  }
  function lift(which){
    if(floating?.which===which)return;
    seat();
    if(!which)return;
    const panel=shell.querySelector(which===1?'.pf-left':'.pf-right');
    const disc=panel.querySelector('.pc-compact'),from=disc.getBoundingClientRect();
    floating={which,disc,panel};
    shell.append(disc);disc.classList.add('pf-held');
    shell.style.setProperty('--pf-direction',which===1?'1':'-1');
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const to=shell.getBoundingClientRect(),width=disc.offsetWidth||1;
    const x=from.left+from.width/2-to.left-to.width/2;
    const y=from.top+from.height/2-to.top-to.height/2;
    disc.animate([{transform:'translate('+x+'px,'+y+'px) scale('+from.width/width+')'},
      {transform:getComputedStyle(disc).transform}],{duration:420,easing:'cubic-bezier(.25,.68,.26,1)'});
  }
  const name=n=>single?'disc':(cd?'CD ':'LP ')+n;
  const key=(label,fn)=>{
    const b=part(controls,'pf-key','button');
    b.type='button';b.textContent=label;b.onclick=fn;return b;
  };
  const toggle=key('',()=>unfold(!open));
  const buttons=Array.from({length:count},(_,i)=>key(name(i+1),()=>choose(i+1)));
  const note=part(controls,'pf-note','span');
  controls.hidden=false;
  function fit(){
    const available=host.parentElement.clientWidth;
    fitScale=Math.min(.91,available*.94/(host.clientWidth*2||1));
    shell.style.setProperty('--pf-fit',String(fitScale));
    const offset=Math.min(.31,Math.max(0,available*.47/(host.clientWidth||1)-.445));
    shell.style.setProperty('--pf-offset',100*offset+'cqw');
  }
  const resize=new ResizeObserver(fit);resize.observe(host);resize.observe(host.parentElement);fit();
  function build(){
    if(built)return;
    built=true;
    for(const i of [0,1]){
      const panel=part(i?body:leaf,'pf-inside pf-'+(i?'right':'left'));
      if(twin)tray(panel,selectMedium(copy,i+1));
      else if(jewel){
        if(i)tray(panel,copy);
        else{
          const paper=part(panel,'pf-paper');
          paper.append(printSurface(copy,'front',1024));
          for(const corner of ['tl','tr','bl','br'])part(panel,'pf-clip pf-'+corner);
        }
      }else {
        const image=interior(copy,i);
        const canvas=part(panel,'pf-print','canvas');
        canvas.width=image.width;canvas.height=image.height;
        canvas.getContext('2d').drawImage(image,0,0);
        part(panel,'pc-cardgrain');
        if(digi&&i)tray(panel,copy);
      }
      if(single&&!i){
        pocket=part(panel,'pr-pocket');
        book?.insert(pocket);
      }
    }
    if(hinged){
      for(const side of ['top','end','bottom'])part(leaf,'pf-rim pf-rim-'+side);
      for(const side of ['top','bottom'])part(body,'pf-joint pf-joint-'+side);
    }
    void leaf.offsetWidth;
  }
  function paint(){
    // Once a real insert is known, never reveal the generated front
    // print behind it during extraction, revalidation or withdrawal.
    if(jewel&&book?.available())shell.classList.add('pf-has-book');
    toggle.textContent=(open?'Close ':'Open ')+(digi?'digipak':cd?'case':'gatefold');
    toggle.setAttribute('aria-expanded',String(open));
    shell.classList.toggle('pf-open',open);
    lift(raised&&single?2:raised);
    for(const n of [1,2]){
      shell.classList.toggle('pf-up-'+n,single?raised===1&&n===2:raised===n);
      shell.classList.toggle('pf-zoom-'+n,zoom===n);
    }
    for(const [i,b] of buttons.entries()){
      const n=i+1;
      b.hidden=cd&&!open||!cd&&count===1;
      b.textContent=cd?(raised===n?'Reseat ':'Lift ')+name(n):name(n);
      b.setAttribute('aria-pressed',String(cd?raised===n:medium===n));
    }
    note.hidden=!open&&!hinged;
    const scans=Number(!!copy.art?.insideLeft)+Number(!!copy.art?.insideRight);
    const role=medium===2?'disc2':'disc';
    const source=scans===2?'Inside scans':scans?'One scan · one Plinth panel':'Plinth artwork';
    const label=copy.trial?.includes(role)?'Private print':copy.art?.[role]?'Approved print':'Plinth label';
    note.textContent=hinged&&!open?'Drag the right edge left to open':
      jewel?label+(raised?' · Tap to reseat':zoom?' · Tap to fit':book?.available()?' · Slide booklet right':' · Drag left edge to close'):digi?source+' · '+(zoom?'Tap to fit':raised?'Tap to reseat':book?.available()?'Tap the booklet':'Tap left to zoom') :cd?name(medium)+' selected · '+label:
      source+' · '+(zoom?'Tap to fit':'Tap a panel to zoom');
  }
  function slide(value){
    reseat?.cancel();reseat=null;
    progress=Math.min(1,Math.max(value,0));
    // The clips end at 75.5% of the lid. Keep the 120 mm stack flat
    // under the tabs until its trailing edge has passed the last pair.
    const lift=.35+2.6*Math.max(0,(progress-.85)/.15)**2;
    pocket.style.transform=progress?'translate3d('+progress*100+'%,0,'+lift+'cqw)':'';
  }
  function returnPaper(){
    if(!progress)return;
    const start=pocket.style.transform;
    slide(0);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      reseat=pocket.animate([{transform:start},{transform:'translateZ(.35cqw)'}],{duration:210,easing:'ease-out'});
  }
  function closingLid(){
    clearTimeout(closing);
    shell.classList.add('pf-closing');
    closing=setTimeout(()=>shell.classList.remove('pf-closing'),660);
  }
  function release(cancel){
    if(!holding)return false;
    const {id,face,type,moved,amount,events}=holding;
    holding=null;events.abort();
    if(face.hasPointerCapture(id))face.releasePointerCapture(id);
    face.classList.remove('pf-grabbing');
    const commit=!cancel&&(!moved||amount>=.5);
    if(type==='book'){
      if(commit&&book?.available())book.read();
      else returnPaper();
    }else{
      shell.classList.remove('pf-hand');
      if(commit)unfold(type==='open');
      else if(moved&&!open)closingLid();
    }
    return true;
  }
  function grab(e,yaw,pitch){
    if(!(hinged||copy.gatefold)||raised||zoom||holding||e.button!==0||!e.isPrimary)return false;
    if(!open){
      if(Math.cos(yaw*Math.PI/180)<.8||Math.cos(pitch*Math.PI/180)<.93)return false;
      yaw=(yaw%360+540)%360-180;
      pitch=(pitch%360+540)%360-180;
    }
    const panel=shell.querySelector(open?'.pf-left':'.pc-front').getBoundingClientRect();
    const insert=open&&book?.available()&&pocket?.classList.contains('pr-present')&&pocket.getBoundingClientRect();
    const x=e.clientX,y=e.clientY,type=caseGrip(open,panel,insert,x,y);
    if(!type)return false;
    const id=e.pointerId,face=e.currentTarget,events=new AbortController(),{signal}=events;
    const width=type==='book'?insert.width:host.clientWidth*(.5+fitScale);
    const hand=holding={id,face,events,type,moved:false,amount:0};
    face.setPointerCapture(id);
    face.classList.add('pf-grabbing');
    function move(event){
      if(event.pointerId!==id)return;
      const dx=event.clientX-x;
      if(!hand.moved&&Math.hypot(dx,event.clientY-y)<5)return;
      hand.moved=true;
      hand.amount=Math.max(0,Math.min(1,(type==='open'?-dx:dx)/Math.max(1,width)));
      if(type==='book'){slide(hand.amount);return}
      build();
      const f=lidPose(open?1-hand.amount:hand.amount,fitScale,yaw,pitch);
      shell.classList.add('pf-hand');
      shell.style.setProperty('--pf-swing',-f.angle+'deg');
      shell.style.setProperty('--pf-body','scale3d('+f.scale+','+f.scale+','+f.scale+') rotateX('+f.pitch+'deg) rotateY('+f.yaw+'deg) translateX('+f.offset+'%)');
    }
    const cancel=event=>{if(event.pointerId===id)release(true)};
    face.addEventListener('pointermove',move,{signal});
    face.addEventListener('pointerup',event=>{if(event.pointerId===id){move(event);release(false)}},{signal});
    face.addEventListener('pointercancel',cancel,{signal});
    face.addEventListener('lostpointercapture',cancel,{signal});
    window.addEventListener('blur',()=>release(true),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)release(true)},{signal});
    return true;
  }
  function unfold(value){
    release(true);
    if(value===open)return;
    onFold?.(value);
    clearTimeout(closing);
    raised=zoom=0;
    if(value){
      front();build();shell.classList.remove('pf-closing');
    }else closingLid();
    open=value;
    sound?.play(cd?(open?'latch':'close'):'sleeve');
    paint();
    announce(open?(digi?'Digipak open. '+note.textContent:jewel?'Case open. '+note.textContent:cd?'Case open. Choose a disc.':'Gatefold open. '+note.textContent):'Closed');
  }
  function choose(n){
    release(true);
    if(cd){
      zoom=0;raised=raised===n?0:n;
      sound?.play(raised?'hub':'seat');
    }else if(zoom)zoom=0;
    medium=n;if(!single)select(n);paint();
    announce(name(n)+(raised?' lifted':' selected'));
  }
  paint();
  return {
    selected,grab,cancel:()=>release(true),get open(){return open},
    get zoomed(){return !!zoom},
    unzoom(){if(zoom){zoom=0;paint()}},
    useMedium(n,keepOut=false){
      if(count!==2||medium===n||![1,2].includes(n))return;
      raised=zoom=0;medium=n;select(n,keepOut);paint();
    },
    bindBook(controller){
      if(!single||!controller)return;
      book=controller;
      book.dock(()=>{
        release(true);
        const wasOpen=open;
        if(!open)unfold(true);
        else if(raised||zoom){raised=zoom=0;paint()}
        return {
          target:pocket,
          ...(jewel?{slide,progress:()=>progress}:{}),
          settle:()=>Promise.all([leaf,body].flatMap(el=>el.getAnimations().map(a=>a.finished.catch(()=>{})))),
          restore:()=>{if(jewel)slide(0);if(!wasOpen)unfold(false)}
        };
      },()=>{
        if(holding?.type==='book'&&!book.available())release(true);
        paint();
      });
    },
    close(){unfold(false)},
    escape(){
      if(raised){raised=0;sound?.play('seat');paint()}
      else if(zoom){zoom=0;paint()}
      else{unfold(false);toggle.focus({preventScroll:true})}
    },
    panel(n){
      if(single){
        if(raised||zoom)return this.escape();
        if(n===1&&jewel&&book?.available())book.read();
        else if(n===1){zoom=1;paint()}else choose(1);
      }else if(cd)choose(n);
      else{zoom=zoom?0:n;paint()}
    },
    destroy(){
      release(true);reseat?.cancel();seat();clearTimeout(closing);resize.disconnect();
      controls.replaceChildren();controls.hidden=true;
    }
  };
}
