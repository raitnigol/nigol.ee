import {paperRenderer,heldPose,orient,signature,projectBook,planeMatrix} from './paper.js';
import {pageBox,startTurn} from "./page-turn.js";
// The public adapter accepts only copy IDs and a numbered, approved edition.
// No remote page URLs, owner data or project archives cross this boundary.
const identifier=/^[a-zA-Z0-9_-]{1,256}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validSide=n=>Number.isInteger(n)&&n>0&&n<=2048;
function check(value){if(!value)throw Error('Booklet unavailable')}
export function checkBook(data,copy){
  check(data?.schemaVersion===1&&data.copyId===copy&&typeof data.revision==='string'&&uuid.test(data.revision));
  check(Array.isArray(data.pages)&&data.pages.length&&data.pages.length<=64);
  const pages=data.pages.map(p=>{
    check(validSide(p?.width)&&validSide(p.height));
    return {width:p.width,height:p.height};
  });
  return {copyId:copy,revision:data.revision,pages};
}

export function printSource(mode,fetcher=globalThis.fetch){
  check(mode==='embedded'||mode==='standalone');
  const endpoint=(mode==='embedded'?'':'https://www.nigol.ee')+'/api/shelves/booklet?';
  async function get(params,types,signal){
    check(typeof params.copy==='string'&&identifier.test(params.copy));
    const r=await fetcher(endpoint+new URLSearchParams(params),{
      signal:AbortSignal.any([signal,AbortSignal.timeout(14000)]),credentials:'omit',
      cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Accept:types.join(',')}
    });
    check(!signal.aborted&&r.status===200&&!r.redirected&&types.includes(r.headers.get('Content-Type')?.split(';')[0]));
    return r;
  }
  return {
    async book(copy,signal){
      const response=await get({copy},['application/json'],signal);
      return checkBook(await response.json(),copy);
    },
    async page(book,page,signal){
      check(uuid.test(book.revision)&&Number.isInteger(page)&&page>=1&&page<=book.pages.length);
      const r=await get({copy:book.copyId,revision:book.revision,page},['image/webp','image/png'],signal);
      const bytes=await r.blob();
      check(!signal.aborted&&bytes.size&&bytes.size<=4000000);
      return bytes;
    }
  };
}

// A closed cover, then 2–3, 4–5 and so on. Never pad a short or odd booklet.
export function spread(page,total,paired){
  const n=Math.max(1,Math.min(page,total));
  if(!paired||n===1)return [n];
  const left=n-(n%2);
  return left<total?[left,left+1]:[left];
}

// One decoded image per page, shared by the lid, moving leaf and reader.
// A retained set is bounded by the covers and three adjacent spreads.
export function pagePool(source,book,title){
  const entries=new Map();
  function drop(n){
    const row=entries.get(n);
    if(!row)return;
    entries.delete(n);row.request.abort();
    if(row.url)URL.revokeObjectURL(row.url);
  }
  function load(n){
    if(entries.has(n))return entries.get(n).ready;
    const row={request:new AbortController()};
    entries.set(n,row);
    const {signal}=row.request;
    row.ready=(async()=>{
      const data=await source.page(book,n,signal);
      signal.throwIfAborted();
      const img=new Image(),spec=book.pages[n-1];
      img.alt=title+' · Page '+n;img.draggable=false;
      img.src=row.url=URL.createObjectURL(data);
      await img.decode();signal.throwIfAborted();
      check(img.naturalWidth===spec.width&&img.naturalHeight===spec.height);
      return row.img=img;
    })().catch(err=>{if(entries.get(n)===row)drop(n);throw err});
    return row.ready;
  }
  return {load,get:n=>entries.get(n)?.img,
    retain(numbers){for(const key of entries.keys())if(!numbers.includes(key))drop(key)}
  };
}

export function attachBooklet(source,item,anchor){
  const controller=new AbortController(),{signal}=controller;
  let metadata,pool,reader,timer,checking,pocket,prepare,paint,player;
  let lighting=()=>({mode:anchor.closest('.bs')?.dataset.light||'dusk'});
  const launch=document.createElement('button');
  launch.className='pr-launch';
  launch.type='button';launch.hidden=true;
  launch.setAttribute('aria-haspopup','dialog');
  anchor.before(launch);
  function empty(){
    pocket?.replaceChildren();
    pocket?.classList.remove('pr-pending','pr-present','pr-away');
  }
  async function showInsert(){
    if(!pocket||!metadata||pocket.childElementCount)return;
    const target=pocket,cache=pool;
    target.classList.add('pr-pending');
    try{
      const image=await cache.load(metadata.pages.length);
      if(cache!==pool||pocket!==target)return;
      const back=image.cloneNode();back.alt='';
      target.replaceChildren(back);
      target.classList.add('pr-present');
    }catch{ /* The cover underneath stays visible if this scan fails. */ }
    finally{if(cache===pool)target.classList.remove('pr-pending')}
  }
  function forget(){
    reader?.close();pool?.retain([]);pool=null;empty();
    metadata=null;launch.hidden=true;launch.textContent='';paint?.();
  }
  async function refresh(){
    if(signal.aborted||document.hidden)return;
    clearTimeout(timer);
    checking?.abort();
    const request=checking=new AbortController();
    try{
      const data=await source.book(item.id,request.signal);
      if(request.signal.aborted||signal.aborted)return;
      if(data.revision!==metadata?.revision){
        forget();metadata=data;pool=pagePool(source,data,item.title);
      }
      launch.textContent='Take out booklet · '+data.pages.length+(data.pages.length===1?' page':' pages');
      launch.hidden=false;showInsert();paint?.();
    }catch{if(!request.signal.aborted)forget()}
    finally{
      if(!signal.aborted&&!request.signal.aborted){checking=null;timer=setTimeout(refresh,45000)}
    }
  }
  function read(){
    if(!metadata||reader||signal.aborted)return;
    const display=anchor.closest('.bs')?.querySelector('.bs-object:not([hidden]) .pc-body');
    const dock=prepare?.()||player?.bookDock?.(item.id)||{target:display||anchor.closest('.bs-detail')?.querySelector('.bs-mini')};
    reader=openReader(pool,item,metadata,dock,lighting,()=>{
      reader=null;pool?.retain(pocket?[metadata.pages.length]:[]);
      dock.restore?.();
    },()=>{forget();refresh()},()=>anchor.dispatchEvent(new Event('plinth-page',{bubbles:true})));
  }
  launch.onclick=read;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearTimeout(timer);checking?.abort();forget()}
    else refresh();
  },{signal});
  refresh();
  function detach(){controller.abort();checking?.abort();clearTimeout(timer);forget();pocket=null;launch.remove()}
  detach.insert=target=>{empty();pocket=target;showInsert()};
  detach.dock=(open,update)=>{prepare=open;paint=update;paint()};
  detach.room=(light,transport)=>{lighting=light;player=transport};
  detach.read=read;
  detach.available=()=>!!metadata;
  return detach;
}

function openReader(pool,item,book,dock,lighting,finished,withdraw,onPage){
  const node=document.createElement('dialog');
  node.className='pr-reader pr-travel';
  node.setAttribute('aria-label','Booklet · '+item.title);
  node.innerHTML=`
    <div class="pr-top">
      <div class="pr-name"><strong></strong><span></span></div>
      <div class="pr-tools">
        <button data-do="mode" title="Switch between a physical booklet and the original scans"></button>
        <button data-do="rotate" aria-pressed="false" title="Drag to rotate · R">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6M9 10l6-3v9l-6 2z"/></svg>Rotate
        </button>
        <button data-do="layout"></button>
        <div class="pr-zoom">
          <button data-do="out" aria-label="Zoom out">−</button>
          <button data-do="fit" title="Reset zoom and rotation · 0">Fit</button>
          <button data-do="in" aria-label="Zoom in">+</button>
        </div>
      </div>
      <button data-do="close" autofocus>Return booklet</button>
    </div>
    <div class="pr-window" tabindex="0" aria-label="Booklet pages" aria-describedby="pr-hint">
      <div class="pr-sheet"></div>
    </div>
    <div class="pr-loading" hidden role="status">Loading pages…</div>
    <div class="pr-nav">
      <div class="pr-hint" id="pr-hint"></div>
      <div class="pr-steps">
        <button data-do="prev" aria-label="Previous page">Previous</button>
        <div class="pr-position"><label><b>Page</b> <select aria-label="Go to page"></select></label><span aria-live="polite"></span></div>
        <button data-do="next" aria-label="Next page">Next</button>
      </div>
      <span class="pr-light"></span>
    </div>`;
  const q=s=>node.querySelector(s),btn=k=>q('[data-do="'+k+'"]');
  const win=q('.pr-window'),sheet=q('.pr-sheet'),select=q('select'),status=q('.pr-loading');
  q('.pr-name strong').textContent=item.title;
  q('.pr-name span').textContent=item.artist;
  const total=book.pages.length;
  for(let n=1;n<=total;n++)select.add(new Option(String(n),String(n)));
  const life=new AbortController();
  const {signal}=life,reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const factors=[1,1.35,1.75,2.25,3,4],pose=heldPose(),pointers=new Map();
  const paper=paperRenderer(win,pool.get,book.pages,lighting);
  let held=!!paper&&item.format==='cd',rotate=false,pinch;
  let focus=1,current=[],target=[1],zoom=1,paired=total>2&&innerWidth>=620;
  let phase='taking',version=0,drag,motion,flight,frame,slideFrame;
  const keyOf=numbers=>numbers.join();
  const stage=document.querySelector('.stage.bay-open');
  const inLid=dock.target?.classList.contains('pr-pocket')||!!dock.bounds;
  const lightNames={sun:'Sunlight',golden:'Golden hour',dusk:'Dusk',afterhours:'After hours'};
  const rectPoints=({left:x,top:y,width:w,height:h})=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  function clearGrab(){
    drag=null;pinch=null;
    for(const id of pointers.keys())if(win.hasPointerCapture(id))win.releasePointerCapture(id);
    pointers.clear();
  }
  function stop(){
    version++;clearGrab();
    cancelAnimationFrame(frame);motion?.remove();motion=null;
    flight?.cancel();flight=null;status.hidden=true;
  }
  function close(){
    if(signal.aborted)return;
    life.abort();resize.disconnect();stop();cancelAnimationFrame(slideFrame);
    paper?.destroy();stage?.classList.remove('pr-behind');
    dock.target?.classList.remove('pr-away');
    node.close();node.remove();finished();
  }
  function updateTools(){
    const light=lighting();
    node.dataset.light=light.mode;
    node.classList.toggle('pr-held',held);
    node.classList.toggle('pr-rotate',rotate);
    stage?.classList.toggle('pr-behind',held&&phase!=='taking');
    btn('mode').hidden=!paper;
    btn('mode').textContent=held?'Flat scan':'In hand';
    btn('rotate').hidden=!held;
    btn('rotate').setAttribute('aria-pressed',String(rotate));
    q('.pr-hint').textContent=rotate?'Drag to rotate · 0 to reset':zoom>1?'Drag to pan · 0 to reset':
      held?'Drag to turn · Shift-drag to rotate':'Drag to turn a page';
    q('.pr-light').textContent=held?lightNames[light.mode]||'Room light':'Original scan';
    btn('out').disabled=zoom<=1;btn('in').disabled=zoom>=4;
    btn('fit').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%';
    btn('fit').setAttribute('aria-label',zoom===1?'Fit':'Fit · '+Math.round(zoom*100)+'%');
  }
  function render(){
    if(!held||!current.length)return;
    const model=signature(book.pages,current);
    const projected=projectBook(model,pose,win.clientWidth,win.clientHeight);
    const x=Math.max(0,(projected.scale*model.span-win.clientWidth)/2+18);
    const y=Math.max(0,(projected.scale*(projected.cb+Math.abs(projected.sa*projected.sb)*model.span)-win.clientHeight)/2+18);
    pose.x=Math.max(-x,Math.min(x,pose.x));pose.y=Math.max(-y,Math.min(y,pose.y));
    paper.draw(pose,current);
  }
  function fit(){
    if(!current.length)return;
    const b=pageBox(current,book.pages,win.clientWidth,win.clientHeight,win.clientWidth<580);
    sheet.style.setProperty('--binding',100*b.first/b.width+'%');
    const k=held?1:zoom;
    sheet.style.height=b.height*k+'px';sheet.style.width=b.width*k+'px';
    win.classList.toggle('pr-zoomed',zoom>1);
    updateTools();if(!motion)render();
  }
  function scale(next,reset=false){
    if(phase!=='reading'||motion||!status.hidden)return;
    const x=(win.scrollLeft+win.clientWidth/2)/win.scrollWidth;
    const y=(win.scrollTop+win.clientHeight/2)/win.scrollHeight;
    if(reset)Object.assign(pose,heldPose());
    const ratio=next/zoom;
    pose.x*=ratio;pose.y*=ratio;
    zoom=pose.zoom=next;
    if(zoom===1)pose.x=pose.y=0;
    fit();
    if(!held)win.scrollTo(x*win.scrollWidth-win.clientWidth/2,y*win.scrollHeight-win.clientHeight/2);
  }
  function zoomBy(d){
    const choices=d>0?factors:factors.slice().reverse();
    scale(choices.find(n=>(n-zoom)*d>0)??zoom);
  }
  const neighbor=(set,d)=>d>0?set.at(-1)+1:set[0]-1;
  function show(numbers){
    current=target=numbers;zoom=pose.zoom=1;pose.x=pose.y=0;
    sheet.replaceChildren(...numbers.map(pool.get));
    sheet.classList.toggle('pr-pair',numbers.length===2);
    fit();win.scrollTo(0,0);
    status.hidden=true;select.value=String(numbers[0]);
    btn('layout').textContent=paired?'Single page':'Two pages';
    btn('layout').hidden=total<3;
    btn('prev').disabled=numbers[0]===1;
    btn('next').disabled=numbers.at(-1)===total;
    q('.pr-position b').textContent=numbers.length===2?'Pages':'Page';
    q('.pr-position span').textContent=(numbers.length===2?'–'+numbers[1]+' ':'')+'of '+total;
    node.setAttribute('aria-label',item.title+' · '+(numbers.length===2?'Pages ':'Page ')+numbers.join('–')+' of '+total);
    if(phase==='returning')return;
    const adjacent=[-1,1].flatMap(d=>spread(neighbor(numbers,d),total,paired));
    pool.retain([1,total,...numbers,...adjacent]);
    for(const n of new Set(adjacent))pool.load(n).catch(()=>{});
  }
  function hidePrint(value){
    dock.target?.classList.toggle('pr-away',value);dock.hide?.(value);
  }
  function glide(move,start,end,duration){
    if(!move||start===end||signal.aborted)return;
    if(reduce.matches){move(end);return}
    const begin=performance.now();
    return new Promise(resolve=>{
      function tick(now){
        if(signal.aborted)return resolve();
        const t=Math.max(0,Math.min(1,(now-begin)/duration));
        move(start+(end-start)*t*t*(3-2*t));
        if(t===1)return resolve();
        slideFrame=requestAnimationFrame(tick);
      }
      slideFrame=requestAnimationFrame(tick);
    });
  }
  // Match all four corners, including the perspective of the desk. Flip
  // the two-sided cover only after the trailing edge clears the last tab.
  async function travel(returning){
    const rect=dock.target?.getBoundingClientRect(),to=sheet.getBoundingClientRect();
    const corners=dock.bounds?.()?.corners||(rect?.width?rectPoints(rect):null);
    const back=pool.get(total),front=pool.get(1);
    if(!corners||!to.width||reduce.matches||!front||!back||signal.aborted)return;
    const fly=document.createElement('div'),pivot=document.createElement('div');
    fly.className='pr-flying';fly.setAttribute('aria-hidden','true');
    const w=to.width,h=to.height;
    fly.style.width=w+'px';fly.style.height=h+'px';
    pivot.append(front.cloneNode(),back.cloneNode());fly.append(pivot);node.append(fly);
    const view=win.getBoundingClientRect();
    const {parts,...model}=signature(book.pages,[1]);
    const {project}=projectBook(model,pose,view.width,view.height);
    const dest=held?parts[0].path.filter((_,i,a)=>!i||i===a.length-1):null;
    const end=held?[0,1,1,0].map((j,i)=>{
      const p=project(dest[j].x,i<2?-.5:.5,dest[j].z);
      return [view.left+p.x,view.top+p.y];
    }):rectPoints(to);
    const matrix=pts=>'matrix3d('+planeMatrix(pts,w,h).join(',')+')';
    const timing={duration:540,easing:'cubic-bezier(.36,.03,.24,1)',fill:'both',direction:returning?'reverse':'normal'};
    const middle=rectPoints({left:to.left+.16*w,top:to.top+.09*h,width:.68*w,height:.68*h});
    flight=fly.animate([matrix(corners),matrix(middle),matrix(end)].map(transform=>({transform})),timing);
    pivot.animate([{transform:'perspective(2200px) rotateY('+(inLid?180:0)+'deg) rotateZ(0deg)'},
      {transform:'perspective(2200px) rotateY('+(inLid?78:13)+'deg) rotateZ(-6deg)'},
      {transform:'perspective(2200px) rotateY(0deg) rotateZ(0deg)'}],timing);
    await flight.finished.catch(()=>{});fly.remove();flight=null;
  }
  async function take(){
    status.hidden=false;status.textContent='Taking out booklet…';
    try{
      await Promise.all([dock.settle?.(),pool.load(1),inLid?pool.load(total):null]);
      if(signal.aborted)return;
      dock.print?.(pool.get(total));
      await glide(dock.lid,0,1,460);
      if(signal.aborted)return;
      const start=dock.progress?.()||0;
      await glide(dock.slide,start,1,355*(1-start));
      if(signal.aborted)return;
      show([1]);hidePrint(true);
      await travel(false);
      if(signal.aborted)return;
      node.classList.remove('pr-travel');phase='reading';updateTools();onPage();
      status.textContent='Loading pages…';
    }catch{if(!signal.aborted)withdraw()}
  }
  function start(numbers,grab=.5){
    if(!held)return startTurn(win,book.pages,current,numbers,pool.get,grab);
    return {draw:t=>paper.draw(pose,current,numbers,t,grab),remove:render};
  }
  function settle(start,end,then){
    const startTime=performance.now(),duration=(held?590:420)*Math.abs(end-start);
    function tick(now){
      const t=duration?Math.min(1,Math.max(0,(now-startTime)/duration)):1;
      if(reduce.matches||t===1){motion.remove();motion=null;then();return}
      motion.draw(start+(end-start)*t*t*(3-2*t));frame=requestAnimationFrame(tick);
    }
    tick(startTime);
  }
  function giveBack(){
    if(phase==='returning')return;
    if(phase==='taking')return close();
    phase='returning';stop();zoom=1;Object.assign(pose,heldPose());fit();win.scrollTo(0,0);
    async function slide(){
      show([1]);node.classList.add('pr-travel');stage?.classList.remove('pr-behind');onPage();
      await travel(true);
      if(signal.aborted)return;
      hidePrint(false);
      await glide(dock.slide,1,0,355);
      await glide(dock.lid,1,0,460);
      close();
    }
    if(!reduce.matches&&current[0]!==1){
      motion=start([1]);settle(0,1,slide);
    }else slide();
  }
  async function turn(page,animate=true){
    if(page<1||page>total||phase!=='reading')return;
    stop();const token=version;
    const numbers=target=spread(page,total,paired);
    focus=page;
    if(keyOf(current)===keyOf(numbers)){show(numbers);return}
    pool.retain([1,total,...current,...numbers]);
    status.hidden=numbers.every(pool.get);
    try{
      await Promise.all(numbers.map(pool.load));
      if(token!==version)return;
      status.hidden=true;
      const commit=()=>{show(numbers);onPage()};
      if(!animate||reduce.matches)return commit();
      zoom=pose.zoom=1;pose.x=pose.y=0;fit();win.scrollTo(0,0);
      motion=start(numbers);settle(0,1,commit);
    }catch{if(token===version)withdraw()}
  }
  const step=d=>turn(neighbor(target,d));
  const idle=()=>phase==='reading'&&!motion&&status.hidden;
  function toggleRotation(){
    if(!held||!idle())return;
    rotate=!rotate;clearGrab();updateTools();
  }
  btn('close').onclick=giveBack;
  btn('next').onclick=()=>step(1);
  btn('prev').onclick=()=>step(-1);
  btn('layout').onclick=()=>{if(phase==='reading'){paired=!paired;turn(focus,false)}};
  btn('mode').onclick=()=>{
    if(!idle())return;
    held=!held;rotate=false;clearGrab();paper.clear();win.scrollTo(0,0);
    scale(1,true);
  };
  btn('rotate').onclick=toggleRotation;
  btn('in').onclick=()=>zoomBy(1);
  btn('out').onclick=()=>zoomBy(-1);
  btn('fit').onclick=()=>scale(1,true);
  select.onchange=()=>turn(Number(select.value));
  node.oncancel=e=>{e.preventDefault();giveBack()};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.target===select&&e.key!=='Escape')return;
    if(held&&idle()&&(rotate||e.shiftKey)&&/^Arrow/.test(e.key)){
      e.preventDefault();
      orient(pose,pose.yaw+(e.key==='ArrowRight'?6:e.key==='ArrowLeft'?-6:0),
        pose.pitch+(e.key==='ArrowUp'?6:e.key==='ArrowDown'?-6:0));
      render();return;
    }
    const actions={Escape:giveBack,ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),Home:()=>turn(1),End:()=>turn(total),'+':()=>zoomBy(1),'=':()=>zoomBy(1),'-':()=>zoomBy(-1),'0':()=>scale(1,true),r:toggleRotation,R:toggleRotation};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
  },{capture:true,signal});
  const distance=()=>{
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  };
  win.onpointerdown=e=>{
    if(e.button||phase!=='reading'||!status.hidden||pointers.size>=2)return;
    if(!idle()&&!drag)return;
    if(pointers.size===0&&!e.isPrimary)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});win.setPointerCapture(e.pointerId);
    if(pointers.size===2){
      motion?.remove();motion=null;drag=null;
      pinch={span:distance(),zoom};return;
    }
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:win.scrollLeft,top:win.scrollTop,
      orbit:held&&(rotate||e.shiftKey),view:{...pose}};
  };
  win.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch)return scale(Math.min(4,Math.max(1,pinch.zoom*distance()/pinch.span)));
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    if(drag.orbit){
      orient(pose,drag.view.yaw-dx*.29,drag.view.pitch+dy*.29);render();return;
    }
    if(zoom!==1){
      if(!held)return win.scrollTo(drag.left+dx,drag.top+dy);
      pose.x=drag.view.x-dx;pose.y=drag.view.y-dy;render();return;
    }
    if(!motion){
      if(reduce.matches||Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;
      const d=Math.sign(dx),page=neighbor(current,d);
      if(page<1||page>total)return;
      const numbers=spread(page,total,paired);
      if(!numbers.every(pool.get))return;
      const rect=sheet.getBoundingClientRect();
      motion=start(numbers,Math.min(1,Math.max(0,(drag.y-rect.top)/rect.height)));
      Object.assign(drag,{d,numbers,page,width:Math.max(100,rect.width/current.length)});
    }
    drag.progress=Math.max(0,Math.min(1,dx*drag.d/drag.width));
    motion.draw(drag.progress);
  };
  function release(e,cancel){
    if(!pointers.delete(e.pointerId))return;
    if(pinch){clearGrab();return}
    if(drag?.id!==e.pointerId)return;
    const last=drag,dx=last.x-e.clientX,dy=last.y-e.clientY;drag=null;
    const moved=!cancel&&!last.orbit&&zoom===1&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25;
    if(motion){
      const commit=moved&&dx*last.d>0;
      if(commit)target=last.numbers;
      settle(last.progress,commit?1:0,()=>{if(commit){focus=last.page;show(target);onPage()}});
    }else if(moved)step(Math.sign(dx));
  }
  win.onpointercancel=win.onlostpointercapture=e=>release(e,true);
  win.onpointerup=e=>release(e,false);
  win.ondblclick=()=>scale(zoom===1?2.25:1);
  win.addEventListener('wheel',e=>{
    if(!held||e.ctrlKey||!e.deltaY||pointers.size)return;
    e.preventDefault();scale(Math.min(4,Math.max(1,zoom*Math.exp(-.002*e.deltaY))));
  },{passive:false});
  const resize=new ResizeObserver(fit);
  (document.fullscreenElement||document.body).append(node);
  node.showModal();resize.observe(win);take();
  return {close};
}
