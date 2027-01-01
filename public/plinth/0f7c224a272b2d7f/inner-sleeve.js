// Display coordinates are jacket widths. The room uses the same 307 mm
// inner, 103 mm window and 301.6 mm pressing. A small jacket scales the set.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sleevePose(copy,t,open=false,medium=1){
  const w=copy.depthMm||315,h=copy.heightMm||315;
  const unit=Math.min(1,Math.min(w,h)/313)/w;
  const paper=307*unit,lp=301.6*unit,window=103*unit;
  // Both pieces travel together until the trailing corner has cleared
  // the jacket. The left hand then draws the paper back towards the jacket.
  const a=clamp(t,0,1),b=clamp(t-1,0,1),exit=.5+paper/2+.033;
  const direction=open&&copy.discCount===2&&medium===1?-1:1;
  const slot=direction<0?-1:0;
  const inner=exit*a-.67*paper*b;
  const record=inner+b*((lp+paper)/2+.049);
  const reach=Math.max(inner+paper/2,record+lp/2,.5)-.5;
  return {paper,lp,window,direction,sleeveX:slot+direction*inner,discX:slot+direction*record,
    span:(open?2:1)+reach,shift:(open?.5:0)-direction*reach/2};
}

// Continuous grabs have discrete seats. Cancelling leaves the last
// committed seat intact even when a pointer intercepts a button animation.
export function sleeveStop(from,delta,travel){
  if(Math.abs(delta)<5)return from===2?1:from+1;
  const step=Math.abs(delta)/Math.max(1,travel);
  return clamp(from+Math.sign(delta)*(step>=.42?1:0),0,2);
}

function hit(box,x,y,round=false){
  if(!box?.width||!box?.height)return false;
  const dx=(x-box.left)/box.width-.5,dy=(y-box.top)/box.height-.5;
  return round?dx*dx+dy*dy<=.25:Math.max(Math.abs(dx),Math.abs(dy))<=.5;
}

export function bindSleeve(host,controls,copy,{fold,model,announce,sound,faceFront,notify,study}){
  const shell=host.querySelector('.pc-case'),twin=copy.gatefold&&copy.discCount===2;
  const rect=q=>shell.querySelector(q)?.getBoundingClientRect();
  const selected=()=>fold?.selected()||1;
  const panel=host.parentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const button=(title,fn)=>{
    const b=document.createElement('button');b.type='button';b.className='pf-key';
    b.textContent=title;b.onclick=fn;controls.append(b);return b;
  };
  const sleeve=button('Pull sleeve',()=>go(target?0:1));
  const take=button('Slide out LP',()=>go(target===2?1:2));
  const note=document.createElement('span');note.className='pf-note';
  controls.append(note);controls.hidden=false;
  let pos=0,target=0,frame=0,hand=null,destroyed=false;
  function paint(value){
    pos=value;
    model.setTravel(value,!!fold?.open);
  }
  function update(open=fold?.open){
    const out=target===2,lp=twin?'LP '+selected():'LP';
    sleeve.textContent=target?'Stow sleeve':'Pull sleeve';
    take.textContent=out?'Re-sleeve '+lp:'Slide out '+lp;
    note.textContent=out?'Tap the LP to inspect · Drag it back to re-sleeve':
      target?'Drag the label or the exposed rim to slide out the LP':
      open?(twin?'Pull from either outer pocket':'Pull from the right pocket')+' · Tap a panel to zoom':
      copy.gatefold?'Drag the right edge left to open the gatefold':'Drag the right edge to pull out the sleeve';
    notify(target);
  }
  function release(){
    if(!hand)return;
    const {events,id}=hand;hand=null;events.abort();
    panel.classList.remove('pf-grabbing');
    if(panel.hasPointerCapture(id))panel.releasePointerCapture(id);
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;release();
  }
  function reset(){
    stop();target=0;paint(0);update();
  }
  function go(to,done){
    if(destroyed)return;
    stop();
    if(to>0){fold?.unzoom();faceFront()}
    const from=pos,start=performance.now(),length=Math.abs(to-from);
    target=to;update();
    let segment=-1;
    function tick(now){
      frame=0;
      const travel=reduced.matches?length:clamp((now-start)/565,0,length);
      // Give the paper a moment to settle before the second pull.
      const k=Math.floor(travel),f=travel-k;
      if(k!==segment&&travel<length){
        segment=k;sound?.play('sleeve','vinyl',.68);
      }
      if(travel>=length){
        paint(to);announce(['LP in jacket','Inner sleeve out','LP out of sleeve'][to]);done?.();return;
      }
      const distance=Number.isInteger(from)&&Number.isInteger(to)?k+f*f*(3-2*f):travel;
      paint(from+distance*Math.sign(to-from));
      frame=requestAnimationFrame(tick);
    }
    tick(start);
  }
  function grab(e,yaw,pitch){
    if(hand||e.button!==0||!e.isPrimary||fold?.zoomed)return false;
    const open=!!fold?.open,x=e.clientX,y=e.clientY;
    if(!open&&(Math.cos(yaw*Math.PI/180)<.8||Math.cos(pitch*Math.PI/180)<.93))return false;
    let lp=selected();
    const held=pos>.02;
    let disc=false;
    if(!held){
      const right=rect(open?'.pf-right':'.pc-front');
      if(open&&twin&&hit(rect('.pf-left'),x,y)){
        const left=rect('.pf-left');
        // Reserve the very outside strip for the gatefold hinge.
        if(x<left.left+Math.max(18,left.width*.08)||x>left.left+left.width*.34)return false;
        lp=1;
      }else{
        if(!hit(right,x,y)||x<right.right-Math.max(30,right.width*.21))return false;
        if(!open&&copy.gatefold)return false;
        if(open&&twin)lp=2;
      }
    }else{
      const paper=rect('.pc-inner-front'),circle=rect('.pc-disc');
      disc=hit(circle,x,y,true);
      if(!disc&&!hit(paper,x,y))return false;
      if(pos>1.92&&!disc&&hit(rect(open?(lp===1&&twin?'.pf-left':'.pf-right'):'.pc-front'),x,y))return false;
    }
    stop();
    if(lp!==selected())fold.useMedium(lp);
    faceFront();
    const dir=sleevePose(copy,pos,open,lp).direction;
    const width=Math.max(70,Math.min(panel.clientWidth/(open?3:2),host.clientWidth)*.66);
    const id=e.pointerId,events=new AbortController(),{signal}=events;
    const from=target,start=pos;
    hand={id,events};panel.setPointerCapture(id);panel.classList.add('pf-grabbing');
    let dx=0,moved=false;
    const move=ev=>{
      if(ev.pointerId!==id)return;
      dx=(ev.clientX-x)*dir;
      if(!moved&&Math.hypot(dx,ev.clientY-y)<5)return;
      if(!moved)sound?.play('sleeve','vinyl',.6);
      moved=true;paint(clamp(start+dx/width,Math.max(0,from-1),Math.min(2,from+1)));
    };
    const cancel=ev=>{if(ev.pointerId===id)go(from)};
    panel.addEventListener('pointermove',move,{signal});
    panel.addEventListener('pointercancel',cancel,{signal});
    panel.addEventListener('lostpointercapture',cancel,{signal});
    panel.addEventListener('pointerup',ev=>{
      if(ev.pointerId!==id)return;
      move(ev);release();
      if(!moved&&from===2&&disc){study();return}
      go(moved&&Math.abs(dx)<5?from:sleeveStop(from,dx,width));
    },{signal});
    window.addEventListener('blur',()=>go(from),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()},{signal});
    return true;
  }
  update();
  return {grab,go,reset,update,get target(){return target},
    cancel(){if(!hand&&!frame)return false;if(hand)go(target);else reset();return true},
    destroy(){destroyed=true;stop();sleeve.remove();take.remove();note.remove();controls.hidden=true}};
}
