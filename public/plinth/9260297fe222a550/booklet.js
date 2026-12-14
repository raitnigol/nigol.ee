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
  let metadata,pool,reader,timer,checking,pocket,prepare,paint;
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
    const dock=prepare?.()||{target:display||anchor.closest('.bs-detail')?.querySelector('.bs-mini')};
    reader=openReader(pool,item,metadata,dock,()=>{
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
  detach.read=read;
  detach.available=()=>!!metadata;
  return detach;
}

function openReader(pool,item,book,dock,finished,withdraw,onPage){
  const node=document.createElement('dialog');
  node.className='pr-reader pr-travel';
  node.setAttribute('aria-label','Booklet · '+item.title);
  node.innerHTML=`
    <div class="pr-top">
      <div class="pr-name"><strong></strong><span></span></div>
      <div class="pr-tools">
        <button data-do="layout"></button>
        <button data-do="out" aria-label="Zoom out">−</button>
        <button data-do="fit" title="Reset zoom">Fit</button>
        <button data-do="in" aria-label="Zoom in">+</button>
      </div>
      <button data-do="close" autofocus>Return booklet</button>
    </div>
    <div class="pr-window" tabindex="0" aria-label="Booklet pages">
      <div class="pr-sheet"></div>
    </div>
    <div class="pr-loading" hidden role="status">Loading pages…</div>
    <div class="pr-nav">
      <button data-do="prev" aria-label="Previous page">Previous</button>
      <div class="pr-position"><label><b>Page</b> <select aria-label="Go to page"></select></label><span></span></div>
      <button data-do="next" aria-label="Next page">Next</button>
    </div>`;
  const q=s=>node.querySelector(s),btn=k=>q('[data-do="'+k+'"]');
  const win=q('.pr-window'),sheet=q('.pr-sheet'),select=q('select'),status=q('.pr-loading');
  q('.pr-name strong').textContent=item.title;
  q('.pr-name span').textContent=item.artist;
  const total=book.pages.length;
  for(let n=1;n<=total;n++)select.add(new Option(String(n),String(n)));
  const life=new AbortController();
  const {signal}=life,reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const factors=[1,1.35,1.75,2.25,3,4];
  let focus=1,current=[],target=[1],zoom=1,paired=total>2&&innerWidth>=760;
  let phase='taking',version=0,drag,motion,flight,frame;
  const keyOf=numbers=>numbers.join();
  function stop(){
    version++;drag=null;
    cancelAnimationFrame(frame);motion?.remove();motion=null;
    flight?.cancel();flight=null;status.hidden=true;
  }
  function close(){
    if(signal.aborted)return;
    life.abort();resize.disconnect();stop();
    dock.target?.classList.remove('pr-away');
    node.close();node.remove();finished();
  }
  function fit(){
    if(!current.length)return;
    const b=pageBox(current,book.pages,win.clientWidth,win.clientHeight,win.clientWidth<580);
    sheet.style.setProperty('--binding',100*b.first/b.width+'%');
    sheet.style.height=b.height*zoom+'px';sheet.style.width=b.width*zoom+'px';
    win.classList.toggle('pr-zoomed',zoom>1);
    btn('out').disabled=zoom===1;btn('in').disabled=zoom===4;
    btn('fit').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%';
  }
  function scale(next){
    if(phase!=='reading'||motion||!status.hidden)return;
    const x=(win.scrollLeft+win.clientWidth/2)/win.scrollWidth;
    const y=(win.scrollTop+win.clientHeight/2)/win.scrollHeight;
    zoom=next;fit();
    win.scrollTo(x*win.scrollWidth-win.clientWidth/2,y*win.scrollHeight-win.clientHeight/2);
  }
  function zoomBy(d){scale(factors[Math.max(0,Math.min(factors.length-1,factors.indexOf(zoom)+d))])}
  const neighbor=(set,d)=>d>0?set.at(-1)+1:set[0]-1;
  function show(numbers){
    current=target=numbers;zoom=1;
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
  // Match the projected lid rectangle at one end and the actual fitted
  // cover at the other. The reverse side faces out under the lid clips.
  async function travel(returning){
    const from=dock.target?.getBoundingClientRect(),to=sheet.getBoundingClientRect();
    const back=pool.get(total),front=pool.get(1);
    if(!from?.width||!to.width||reduce.matches||!front||!back)return;
    const fly=document.createElement('div');
    fly.className='pr-flying';fly.setAttribute('aria-hidden','true');
    fly.style.width=to.width+'px';fly.style.height=to.height+'px';
    fly.append(front.cloneNode(),back.cloneNode());node.append(fly);
    const x=from.left+from.width/2-to.width/2,y=from.top+from.height/2-to.height/2;
    const k=from.width/to.width,l=from.height/to.height;
    const pose=(x,y,w,h,angle,tilt)=>'translate('+x+'px,'+y+'px) perspective(1800px) rotateZ('+tilt+'deg) rotateY('+angle+'deg) scale('+w+','+h+')';
    const inLid=dock.target.classList.contains('pr-pocket');
    flight=fly.animate([
      {transform:pose(x,y,k,l,inLid?180:0,0)},
      {offset:.29,transform:pose(x-from.width*.17,y-from.height*.09,k*1.05,l*1.05,inLid?165:12,-5)},
      {offset:.7,transform:pose(x*.32+to.left*.68,y*.32+to.top*.68-24,k*.32+.68,l*.32+.68,inLid?34:7,3)},
      {transform:pose(to.left,to.top,1,1,0,0)}
    ],{duration:610,easing:'cubic-bezier(.36,.03,.24,1)',fill:'both',direction:returning?'reverse':'normal'});
    await flight.finished.catch(()=>{});
    fly.remove();flight=null;
  }
  async function take(){
    status.hidden=false;status.textContent='Taking out booklet…';
    try{
      await Promise.all([dock.settle?.(),pool.load(1),dock.target?.classList.contains('pr-pocket')?pool.load(total):null]);
      if(signal.aborted)return;
      show([1]);dock.target?.classList.add('pr-away');
      await travel(false);
      if(signal.aborted)return;
      node.classList.remove('pr-travel');phase='reading';onPage();
      status.textContent='Loading pages…';
    }catch{if(!signal.aborted)withdraw()}
  }
  function settle(start,end,then){
    const startTime=performance.now(),duration=420*Math.abs(end-start);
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
    phase='returning';stop();zoom=1;fit();win.scrollTo(0,0);
    async function slide(){
      show([1]);node.classList.add('pr-travel');onPage();
      await travel(true);close();
    }
    if(!reduce.matches&&current[0]!==1){
      motion=startTurn(win,book.pages,current,[1],pool.get);
      settle(0,1,slide);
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
      zoom=1;fit();win.scrollTo(0,0);
      motion=startTurn(win,book.pages,current,numbers,pool.get);
      settle(0,1,commit);
    }catch{if(token===version)withdraw()}
  }
  const step=d=>turn(neighbor(target,d));
  btn('close').onclick=giveBack;
  btn('next').onclick=()=>step(1);
  btn('prev').onclick=()=>step(-1);
  btn('layout').onclick=()=>{if(phase==='reading'){paired=!paired;turn(focus,false)}};
  btn('in').onclick=()=>zoomBy(1);
  btn('out').onclick=()=>zoomBy(-1);
  btn('fit').onclick=()=>scale(1);
  select.onchange=()=>turn(Number(select.value));
  node.oncancel=e=>{e.preventDefault();giveBack()};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.target===select&&e.key!=='Escape')return;
    const actions={Escape:giveBack,ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),Home:()=>turn(1),End:()=>turn(total),'+':()=>zoomBy(1),'=':()=>zoomBy(1),'-':()=>zoomBy(-1),'0':()=>scale(1)};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
  },{capture:true,signal});
  win.onpointerdown=e=>{
    if(e.button||!e.isPrimary||phase!=='reading'||motion||!status.hidden)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:win.scrollLeft,top:win.scrollTop};
    win.setPointerCapture(e.pointerId);
  };
  win.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    if(zoom!==1)return win.scrollTo(drag.left+dx,drag.top+dy);
    if(!motion){
      if(reduce.matches||Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;
      const d=Math.sign(dx),page=neighbor(current,d);
      if(page<1||page>total)return;
      const numbers=spread(page,total,paired);
      if(!numbers.every(pool.get))return;
      const rect=sheet.getBoundingClientRect();
      motion=startTurn(win,book.pages,current,numbers,pool.get,Math.min(1,Math.max(0,(drag.y-rect.top)/rect.height)));
      Object.assign(drag,{d,numbers,page,width:Math.max(100,rect.width/current.length)});
    }
    drag.progress=Math.max(0,Math.min(1,dx*drag.d/drag.width));
    motion.draw(drag.progress);
  };
  function release(e,cancel){
    if(drag?.id!==e.pointerId)return;
    const last=drag,dx=last.x-e.clientX,dy=last.y-e.clientY;drag=null;
    const moved=!cancel&&zoom===1&&Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.25;
    if(motion){
      const commit=moved&&dx*last.d>0;
      if(commit)target=last.numbers;
      settle(last.progress,commit?1:0,()=>{if(commit){focus=last.page;show(target);onPage()}});
    }else if(moved)step(Math.sign(dx));
  }
  win.onpointercancel=e=>release(e,true);
  win.onpointerup=e=>release(e,false);
  win.ondblclick=()=>scale(zoom===1?2.25:1);
  const resize=new ResizeObserver(fit);
  (document.fullscreenElement||document.body).append(node);
  node.showModal();resize.observe(win);take();
  return {close};
}
