// The reader only knows public copy IDs and a numbered, approved edition.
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

export function attachBooklet(source,item,anchor){
  const controller=new AbortController(),{signal}=controller;
  let metadata,reader,timer,checking;
  const launch=document.createElement('button');
  launch.className='pr-launch';
  launch.type='button';launch.hidden=true;
  launch.setAttribute('aria-haspopup','dialog');
  anchor.before(launch);
  function close(){
    reader?.close();
    reader=null;
  }
  // The left side of an open jewel case shows the back of the approved
  // booklet. Tie its pixels and object URL to the same lifetime as the reader.
  let insert,loading,visible,objectUrl;
  function clearInsert(){
    loading?.abort();loading=null;
    visible?.remove();visible=null;
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    objectUrl=null;
    insert?.classList.remove('pr-pending','pr-present');
    if(insert)insert.onclick=null;
  }
  async function showInsert(){
    if(!insert||loading||visible)return;
    const target=insert;
    if(!metadata){target.classList.toggle('pr-pending',!!checking);return}
    const request=loading=new AbortController();
    const edition=metadata,page=edition.pages.length;
    target.classList.add('pr-pending');
    try{
      const data=await source.page(edition,page,request.signal);
      if(request.signal.aborted)return;
      const image=new Image(),spec=edition.pages[page-1];
      image.alt='';image.src=objectUrl=URL.createObjectURL(data);
      await image.decode();
      if(request.signal.aborted)return;
      check(image.naturalWidth===spec.width&&image.naturalHeight===spec.height);
      target.append(image);visible=image;
      target.classList.add('pr-present');
      target.onclick=()=>launch.click();
    }catch{if(!request.signal.aborted)clearInsert()}
    finally{if(!request.signal.aborted){loading=null;target.classList.remove('pr-pending')}}
  }
  function forget(){
    clearInsert();close();metadata=null;launch.hidden=true;launch.textContent='';
  }
  async function refresh(){
    if(signal.aborted||document.hidden)return;
    clearTimeout(timer);
    checking?.abort();
    const request=checking=new AbortController();
    try{
      const data=await source.book(item.id,request.signal);
      if(request.signal.aborted||signal.aborted)return;
      if(data.revision!==metadata?.revision){clearInsert();close()}
      metadata=data;
      launch.textContent='Read booklet · '+data.pages.length+(data.pages.length===1?' page':' pages');
      launch.hidden=false;showInsert();
    }catch{if(!request.signal.aborted)forget()}
    finally{
      if(!signal.aborted&&!request.signal.aborted){checking=null;timer=setTimeout(refresh,45000)}
    }
  }
  launch.onclick=()=>{
    if(!metadata||reader)return;
    reader=openReader(source,item,metadata,()=>{reader=null},()=>{forget();refresh()},
      ()=>anchor.dispatchEvent(new Event('plinth-page',{bubbles:true})));
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearTimeout(timer);checking?.abort();forget()}
    else refresh();
  },{signal});
  refresh();
  function detach(){controller.abort();checking?.abort();clearTimeout(timer);forget();insert=null;launch.remove()}
  detach.insert=(target,lifetime)=>{
    if(signal.aborted||lifetime.aborted)return;
    clearInsert();insert=target;
    lifetime.addEventListener('abort',()=>{if(insert===target){clearInsert();insert=null}},{once:true});
    showInsert();
  };
  return detach;
}

function openReader(source,item,book,finished,withdraw,onPage){
  const node=document.createElement('dialog');
  node.className='pr-reader';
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
      <button data-do="close" autofocus>Close</button>
    </div>
    <div class="pr-window" tabindex="0" aria-label="Booklet pages">
      <div class="pr-sheet"></div>
    </div>
    <div class="pr-loading" role="status">Loading pages…</div>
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
  const urls=new Set();
  let active,focus=1,current=[],zoom=1,paired=total>2&&innerWidth>=760,drag;
  const factors=[1,1.35,1.75,2.25,3,4];
  function reset(){
    active?.abort();
    sheet.replaceChildren();
    for(const url of urls)URL.revokeObjectURL(url);
    urls.clear();
  }
  function close(){
    if(life.signal.aborted)return;
    life.abort();resize.disconnect();reset();node.close();node.remove();finished();
  }
  function fit(){
    const ratio=current.reduce((sum,n)=>{const p=book.pages[n-1];return sum+p.width/p.height},0);
    if(current.length===2){
      const first=book.pages[current[0]-1];
      sheet.style.setProperty('--binding',(100*first.width/first.height/ratio)+'%');
    }
    const padding=innerWidth<580?18:54;
    const h=Math.min((win.clientWidth-padding)/ratio,win.clientHeight-padding);
    sheet.style.height=Math.max(1,Math.floor(h*zoom))+'px';
    sheet.style.width=Math.max(1,Math.floor(h*zoom*ratio))+'px';
    win.classList.toggle('pr-zoomed',zoom>1);
    btn('out').disabled=zoom===1;btn('in').disabled=zoom===4;
    btn('fit').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%';
  }
  function scale(next){
    const x=(win.scrollLeft+win.clientWidth/2)/win.scrollWidth;
    const y=(win.scrollTop+win.clientHeight/2)/win.scrollHeight;
    zoom=next;fit();
    win.scrollTo(x*win.scrollWidth-win.clientWidth/2,y*win.scrollHeight-win.clientHeight/2);
  }
  function zoomBy(d){scale(factors[Math.max(0,Math.min(factors.length-1,factors.indexOf(zoom)+d))])}
  async function turn(page){
    if(page<1||page>total||life.signal.aborted)return;
    const changed=page!==focus,numbers=spread(page,total,paired);
    focus=page;
    select.value=String(numbers[0]);
    btn('layout').textContent=paired?'Single page':'Two pages';
    btn('layout').hidden=total<3;
    btn('prev').disabled=numbers[0]===1;
    btn('next').disabled=numbers.at(-1)===total;
    q('.pr-position b').textContent=numbers.length===2?'Pages':'Page';
    q('.pr-position span').textContent=(numbers.length===2?'–'+numbers[1]+' ':'')+'of '+total;
    node.setAttribute('aria-label',item.title+' · '+(numbers.length===2?'Pages ':'Page ')+numbers.join('–')+' of '+total);
    if(numbers.join()===current.join())return;
    current=numbers;
    reset();zoom=1;
    sheet.classList.toggle('pr-pair',numbers.length===2);
    status.hidden=false;sheet.style.visibility='hidden';
    win.scrollTo(0,0);fit();
    const request=active=new AbortController();
    try{
      const images=await Promise.all(numbers.map(async n=>{
        const blob=await source.page(book,n,request.signal);
        if(request.signal.aborted)return;
        const url=URL.createObjectURL(blob);urls.add(url);
        const img=new Image();
        img.alt=item.title+' · Page '+n;img.draggable=false;img.src=url;
        await img.decode();
        const size=book.pages[n-1];
        check(img.naturalWidth===size.width&&img.naturalHeight===size.height);
        return img;
      }));
      if(request.signal.aborted)return;
      sheet.replaceChildren(...images);
      if(changed)onPage();
      sheet.style.visibility='';status.hidden=true;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        sheet.animate([{opacity:.3,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:155});
    }catch{if(!request.signal.aborted)withdraw()}
  }
  const step=d=>turn(d>0?current.at(-1)+1:Math.max(1,current[0]-(paired?2:1)));
  btn('close').onclick=close;
  btn('next').onclick=()=>step(1);
  btn('prev').onclick=()=>step(-1);
  btn('layout').onclick=()=>{paired=!paired;turn(focus)};
  btn('in').onclick=()=>zoomBy(1);
  btn('out').onclick=()=>zoomBy(-1);
  btn('fit').onclick=()=>scale(1);
  select.onchange=()=>turn(Number(select.value));
  node.oncancel=e=>{e.preventDefault();close()};
  // Own shortcuts while the dialog is open, including when the jewel case is open underneath it.
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();
    if(e.target===select&&e.key!=='Escape')return;
    const actions={Escape:close,ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),Home:()=>turn(1),End:()=>turn(total),'+':()=>zoomBy(1),'=':()=>zoomBy(1),'-':()=>zoomBy(-1),'0':()=>scale(1)};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
  },{capture:true,signal:life.signal});
  win.onpointerdown=e=>{
    if(e.button||!e.isPrimary)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:win.scrollLeft,top:win.scrollTop};
    win.setPointerCapture(e.pointerId);
  };
  win.onpointermove=e=>{
    if(drag?.id!==e.pointerId||zoom===1)return;
    win.scrollTo(drag.left+drag.x-e.clientX,drag.top+drag.y-e.clientY);
  };
  win.onpointercancel=()=>{drag=null};
  win.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;
    if(zoom===1&&Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx<0?1:-1);
  };
  win.ondblclick=()=>scale(zoom===1?2.25:1);
  const resize=new ResizeObserver(fit);
  (document.fullscreenElement||document.body).append(node);
  node.showModal();turn(1);resize.observe(win);
  return {close};
}
