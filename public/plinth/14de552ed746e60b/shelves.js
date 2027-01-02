import {publicCollection,locationLabel} from './public-collection.js';
import {slots as samples,byId as sampleLookup,hitSlot,shelfRig,deskRig,projectPoint} from './bay-layout.js';
import {createBaySession,browseIndex,browseScopes,hasPrint} from './bay-session.js';
import {binding} from './bay-stock.js';
import {bindExtras} from './extras.js';
import {printSurface,dressCover} from './pressings.js';
import {attachBooklet} from './booklet.js';
import {bindSleeve} from './inner-sleeve.js';
import {bindFold} from './folding.js';
import {mediaCount,selectMedium,tabletopHref} from './packaging.js';
import {inspectDisc} from './disc-view.js';
import {bindHandling} from './disc-handling.js';
import {createCase} from './casework.js';

const glyph={
  external:'M6 18 18 6M6 6h12v12',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  dusk:'M2 18h20m-16 3h12M4 14h12a6 6 0 0 0-12 0ZM18 2l1.2 3.8L23 7l-3.8 1.2L18 12l-1.2-3.8L13 7l3.8-1.2Z',
  golden:'M2 17h20M6 21h12m-12-8a6 6 0 0 1 12 0M12 2v2M2.8 6.4l1.5 1.5m15.4 0 1.5-1.5',
  afterhours:'M20 15a9.3 9.3 0 0 1-11-11 9.4 9.4 0 1 0 11 11Z',
  shelves:'M3 19h18M4 16V4h4v12m3 0V4m3 1 4-1 3 11-4 1Z',
  walk:'M15 5a1.6 1.6 0 1 1 0-3.2A1.6 1.6 0 0 1 15 5ZM5 13l3-5 5-1 3 5 4 1M13 7l-3 7 5 3 2 5M10 14l-2 5-5 2',
  cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10',
  room:'M3 20V4h18v16zm7-16v16m0-7h11M5 15h2',
  strips:'M3 4h18v6H3zM3 14h18v6H3zM7 4v6M17 14v6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  desk:'M3 11h18v3H3zM5 14v6m14-6v6M7 11V3h10v8',
  back:'M3 19h18M4 16V4m4 12V4m4 12V4m5 6 5-5m-5 0 5 5',
  prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
  rotate:'M4 9a9 9 0 1 1-.2 6M4 4v5h5',
  zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6M10 7v6m-3-3h6',
  disc:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-8 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  cross:'M5 5l14 14m0-14L5 19'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph[k]+'"/></svg>';
const logo='<svg class="bs-logo" viewBox="0 0 44 44" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.6" transform="rotate(-27 22 22)"><ellipse cx="22" cy="22" rx="20" ry="14.1"/><ellipse cx="22" cy="22" rx="15.3" ry="10.6"/><ellipse cx="22" cy="22" rx="10.5" ry="7.1"/><ellipse cx="22" cy="22" rx="5.5" ry="3.7" fill="#e1a16a" stroke="none"/></g></svg>';
const label=i=>i.format==='cd'?'CD':i.format==='vinyl'?'LP':'Set';
const matchCopy=i=>samples.filter(s=>s.item.edition===i.edition);
const copySuffix=i=>i.public?(i.copyNo?' · Copy '+i.copyNo:''):matchCopy(i).length>1?' · Copy '+(matchCopy(i).findIndex(s=>s.item.id===i.id)+1):'';
const at=(n,min,max)=>Math.max(min,Math.min(max,n));
const turn=(deg)=>((deg%360)+360)%360;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pressed=(b,active)=>b.setAttribute('aria-pressed',String(!!active));
const skin=() => `
<header class="bs-header">
  <div class="bs-brand">${logo}Plinth<span>Nõlvaku</span></div>
  <div class="bs-tabset" aria-label="View" role="group">
    <button data-go="room">${icon('room')}Room</button>
    <button data-go="walk">${icon('walk')}Walk</button>
    <button data-go="shelves">${icon('shelves')}Browse</button>
  </div>
  <div class="bs-tools">
    <button class="bs-light-toggle" aria-label="Room lighting" aria-expanded="false"></button>
    <div class="bs-lights" role="group" aria-label="Room lighting">
    ${['sun','golden','dusk','afterhours'].map((m,i)=>'<button data-light="'+m+'" aria-label="'+['Sunlight','Golden hour','Dusk','After hours'][i]+'">'+icon(m)+'</button>').join('')}
  </div></div>
</header>
<div class="bs-stage" aria-label="Cabinet">
  <div class="bs-dimmer"></div>
  <svg class="bs-mark" aria-hidden="true"></svg>
  <div class="bs-note" hidden></div>
  <div class="bs-object" hidden tabindex="0" role="group" aria-label="Use arrow keys to rotate the package"></div>
  <div class="bs-macro" hidden></div>
  <div class="bs-print-wait" role="status" hidden><span>Loading artwork…</span><button hidden>Retry artwork</button></div>
  <p class="bs-loading" role="status">Opening the room…</p>
</div>
<footer class="bs-controls">
  <div class="bs-bays" role="group" aria-label="Cabinet bay" hidden>
    <span>Bay</span>
    <button data-bay="0" aria-label="Bay 1">1</button>
    <button data-bay="1" aria-label="Bay 2">2</button>
    <button data-bay="2" aria-label="Bay 3">3</button>
  </div>
  <div class="bs-zooms" role="group" aria-label="Shelf camera">
    <button data-zoom="all" aria-label="Full shelf">${icon('shelves')}<span>Full shelf</span></button>
    <button data-zoom="cd" aria-label="CD spines">${icon('zoom')}<span>CD spines</span></button>
    <button data-zoom="vinyl" aria-label="LP spines">${icon('zoom')}<span>LP spines</span></button>
  </div>
  <div class="bs-angles" role="group" aria-label="Inspect surfaces" hidden>
    <button data-angle="0">Front</button><button data-angle="90">Spine</button><button data-angle="270" hidden>Left spine</button><button data-angle="180">Back</button>
    <button data-go="vinyl" title="Slide the record out of its sleeve" hidden>${icon('disc')}Vinyl</button>
  </div>
  <div class="bs-on-desk" hidden>${icon('desk')}On the desk</div>
</footer>
<aside class="bs-panel" aria-label="Collection">
  <div class="bs-browse">
    <div class="bs-intro">
      <div class="bs-heading"><h2>Collection</h2><span class="bs-count"></span></div>
      <p class="bs-hint">Select a copy to inspect</p>
      <label class="bs-search">${icon('search')}<input type="search" aria-label="Search collection" placeholder="Search artist or release" autocomplete="off"></label>
      <div class="bs-formats" role="group" aria-label="Collection view">
        <button data-format="all">All <small></small></button>
        <button data-format="cd">CDs <small></small></button>
        <button data-format="vinyl">Vinyl <small></small></button>
        <button data-go="strips" aria-pressed="false" title="Read the spines horizontally" hidden>${icon('strips')}Spines</button>
      </div>
    </div>
    <div class="bs-refine" hidden>
      <label><select class="bs-scope" aria-label="Filter copies" autocomplete="off">
        ${Object.entries(browseScopes).map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')}
      </select></label>
      <label><select class="bs-order" aria-label="Sort copies" autocomplete="off">
        <option value="default">Default order</option><option value="shelf">Shelf order</option>
        <option value="artist">Artist A–Z</option><option value="title">Title A–Z</option>
        <option value="newest">Newest first</option>
      </select></label>
    </div>
    <div class="bs-source" hidden><span role="status"></span><button data-go="reset" hidden>Clear filters</button><a target="_blank" rel="noopener noreferrer">Record index</a></div>
    <div class="bs-message" role="status" hidden><p></p><button data-go="retry">Retry</button></div>
    <div class="bs-list" role="group" aria-label="Copies"></div>
    <div class="bs-empty" hidden><p>No matching copies</p><button data-go="clear">Clear filters</button></div>
  </div>
  <div class="bs-detail" hidden>
    <div class="bs-eyebrow"><span class="bs-number"></span><button data-go="return" title="Put back" aria-label="Return to collection">${icon('cross')}</button></div>
    <div class="bs-summary">
      <div class="bs-mini"></div>
      <div><h2 class="bs-title"></h2><div class="bs-artist"></div></div>
    </div>
    <div class="bs-direct">
      <button class="bs-primary" data-go="resume" hidden>Back to walk</button>
      <button class="bs-primary" data-go="place">${icon('desk')}Place on desk</button>
      <button class="bs-primary" data-go="inspect">${icon('rotate')}Inspect</button>
      <button data-go="study" aria-haspopup="dialog" hidden>${icon('disc')}Inspect disc</button>
      <button class="bs-secondary" data-go="return">Put back</button>
    </div>
    <div class="bs-tabletop" role="group" aria-label="Tabletop AR" hidden>
      <a target="_blank" rel="noopener noreferrer">${icon('cube')}View in AR</a>
      <a target="_blank" rel="noopener noreferrer" hidden>${icon('disc')}LP in AR</a>
    </div>
    <dl class="bs-data"></dl>
    <label class="bs-wear" hidden><input type="checkbox" name="wear" autocomplete="off">Simulated wear</label>
    <a class="bs-permalink" target="_blank" rel="noopener noreferrer" hidden>Open record ${icon('external')}</a>
    <div class="bs-fold" role="group" aria-label="Package" hidden></div>
    <div class="bs-sleeve" role="group" aria-label="Inner sleeve" hidden></div>
    <div class="bs-extras bs-fold-controls" role="group" aria-label="Loose prints" hidden></div>
    <div class="bs-book" hidden></div>
    <div class="bs-cycle">
      <button data-go="prev" aria-label="Previous copy">${icon('prev')}</button><span class="bs-context"></span>
      <button data-go="next" aria-label="Next copy">${icon('next')}</button>
    </div>
  </div>
</aside>
<div class="bs-announce" role="status" aria-live="polite"></div>`;

export function mountShelves({stage,scene,deck,trigger,standalone=false,initial=false,publicSource=null,sampleBooklet,setLight=m=>deck.setLighting(m),beforeOpen=()=>{},canOpen=()=>true}){
  let collection=publicSource?publicCollection():null;
  let slots=collection?.placed??samples,byId=collection?.lookup??sampleLookup;
  let returningLP=null;
  let status=publicSource?'loading':'ready',feed,preferred=publicSource?.copy;
  const session=createBaySession(v=>{
    // Let software Browse defer its empty cabinet until the first verified
    // response. A confirmed empty library and a failed read both draw normally.
    deck.setBay(status==='loading'&&collection&&!slots.length?{...v,loading:true}:v);
    deck.desk?.supply(slots,status,v.deskId);
  },collection);
  const root=document.createElement('section');
  root.className='bs';root.setAttribute('aria-label','Plinth listening room');
  root.innerHTML=skin();
  stage.append(root);
  if(standalone)stage.querySelector('#studio').textContent='Wide';
  const detachMix=deck.mountSound?.(root.querySelector('.bs-tools'));
  const detachWeather=deck.mountWeather?.(root.querySelector('.bs-tools'));
  root.addEventListener('plinth-page',()=>deck.sound?.play('paper'));
  const el=k=>root.querySelector('.bs-'+k),all=selector=>[...root.querySelectorAll(selector)];
  const face=el('stage'),host=el('object'),search=el('search').querySelector('input'),list=el('list');
  const go=k=>root.querySelector('[data-go="'+k+'"]');
  const rows=new Map(),initialFocus=()=>go('shelves');
  const scope=el('scope'),order=el('order');
  let strips=false,renderedOrder='default';
  const filtering=()=>search.value.trim()||filter!=='all'||scope.value!=='all';
  const rowPart=id=>byId.get(id)??collection?.overflow.find(s=>s.item.id===id);
  const inerted=[];
  let state=session.snapshot(),filter='all',matches=slots,selection=null,hover=null,previousFocus=null;
  let inspected=null,inspection=null,pulled=false,yaw=0,pitch=0,turnFrame=0,drag=null,returning=false,flight=null,ready=false;
  const lights=all('[data-light]');
  // Keep the effect in this viewer only, separate from the copy and its grade.
  const wear=el('wear').querySelector('input');
  wear.onchange=()=>selection?.setWear(wear.checked);
  if(publicSource){
    root.dataset.collection='public';
    el('source').hidden=false;
    go('strips').hidden=el('refine').hidden=false;
    el('source').querySelector('a').href=publicSource.records;
  }
  function horizontal(bar){
    const canvas=document.createElement('canvas');
    canvas.width=bar.height;canvas.height=bar.width;
    const g=canvas.getContext('2d');g.translate(0,canvas.height);g.rotate(-Math.PI/2);g.drawImage(bar,0,0);
    return canvas;
  }
  function drawThumbnail(row,item){
    // Show the actual binding under a removable obi. The 3D case keeps
    // its wrap, so both faces remain inspectable without extra downloads.
    const art=strips?horizontal(binding(item.obi?{...item,obi:false}:item,720)):
      dressCover(printSurface(item,'front',100),item);
    art.setAttribute('aria-hidden','true');row.firstElementChild.replaceWith(art);
  }
  function describeRow(row,part){
    const i=part.item,role=strips?'spine':'front';
    const source=artworkError?'Unavailable':i.trial?.includes(role)?'Preview':
      hasPrint(i,role)?i.art?.[role]?(strips?'Scan':'Cover'):'On file':'Label';
    const location=locationLabel(part);
    const code=[i.year,i.catalog].filter(Boolean).join(' · ');
    const extra=i.copyNo?code:'';
    const caption=row.querySelector('em');
    caption.textContent=extra;
    caption.hidden=!extra;
    const print=row.querySelector('b');
    print.textContent=source;print.hidden=!strips&&source==='Label';
    print.classList.toggle('bs-scan',source==='Scan'||source==='Cover');
    const desc=[i.artist,i.title+copySuffix(i),code,location,(strips?'Spine':'Front')+' · '+source].filter(Boolean);
    row.title=(part.overflow?'':'Inspect ')+desc.join(' · ');
    row.setAttribute('aria-label',(part.overflow?'':'Inspect ')+desc.join(', '));
  }
  function toggleStrips(){
    // Keep the first visible copy in place when row heights change.
    const y=list.scrollTop;
    const anchor=matches.map(s=>rows.get(s.item.id)).find(row=>row.offsetTop+row.offsetHeight>y);
    strips=!strips;pressed(go('strips'),strips);
    list.classList.toggle('bs-strips',strips);
    for(const part of collection.all){
      const row=rows.get(part.item.id);
      describeRow(row,part);
      if(row.firstElementChild.width)drawThumbnail(row,part.item);
    }
    if(anchor)list.scrollTop=anchor.offsetTop;
  }
  // Release offscreen thumbnails instead of keeping a full collection of
  // decoded canvases when navigating a thousand-copy library.
  const thumbs=typeof IntersectionObserver!=='undefined'&&publicSource?new IntersectionObserver(entries=>{
    for(const entry of entries){
      const row=entry.target;
      if(rows.get(row.dataset.id)!==row)continue;
      const canvas=row.firstElementChild;
      if(entry.isIntersecting&&!canvas.width){
        const part=rowPart(row.dataset.id);
        if(!part)continue;
        drawThumbnail(row,part.item);
      }else if(!entry.isIntersecting&&canvas.width)canvas.width=0;
    }
  },{root:list,rootMargin:'240px 0px'}):null;
  const lightMenu=el('light-toggle');
  const closeLights=()=>lightMenu.setAttribute('aria-expanded','false');
  function dismissLights(e){
    if(lightMenu.getAttribute('aria-expanded')!=='true')return;
    if(e.type==='keydown'){
      if(e.key!=='Escape')return;
      e.preventDefault();e.stopImmediatePropagation();lightMenu.focus();
    }else if(lightMenu.contains(e.target)||el('lights').contains(e.target))return;
    closeLights();
  }
  lightMenu.onclick=()=>lightMenu.setAttribute('aria-expanded',String(lightMenu.getAttribute('aria-expanded')!=='true'));
  for(const type of ['pointerdown','focusin','keydown'])window.addEventListener(type,dismissLights,true);
  const detachLights=deck.onLighting(paintLights);
  function paintLights(mode=deck.bookLight().mode){
    for(const b of lights){
      pressed(b,b.dataset.light===mode);b.title=b.getAttribute('aria-label');
    }
    root.dataset.light=mode;
    lightMenu.innerHTML=icon(mode);
  }
  function frame(){
    stage.classList.remove('bs-refresh');
    if(!ready){ready=true;el('loading').hidden=true}
    if(standalone){
      const canvas=scene.querySelector('canvas');
      if(canvas&&!canvas.dataset.sampler){
        canvas.dataset.sampler='true';
        canvas.setAttribute('aria-label','Nõlvaku room. Enable orbit and drag or use the arrow keys to look around.');
      }
    }}
  function fault(){el('loading').hidden=false;el('loading').textContent='3D unavailable. Use the collection to inspect a copy.'}
  function addCopy(part){
    const {item,overflow}=part;
    const id=item.id;
    const row=document.createElement(overflow?'a':'button');
    row.className='bs-row';row.dataset.id=item.id;
    const art=thumbs?document.createElement('canvas'):dressCover(printSurface(item,'front',112),item);
    if(thumbs){art.width=0;art.style.backgroundColor=item.color}
    art.setAttribute('aria-hidden','true');
    const names=document.createElement('span'),title=document.createElement('strong'),artist=document.createElement('span');
    title.textContent=item.title;artist.textContent=item.artist+copySuffix(item);
    const kind=document.createElement('small');kind.textContent=label(item);
    names.append(title,artist);row.append(art,names,kind);
    if(item.public){
      kind.textContent=overflow?'Index':label(item)+' · '+(part.bay+1);
      names.append(document.createElement('em'));kind.append(document.createElement('b'));
      describeRow(row,part);
      if(strips&&!thumbs)drawThumbnail(row,item);
    }else if(!overflow){
      row.title='Inspect '+(row.title||item.title);
      row.setAttribute('aria-label','Inspect '+(row.getAttribute('aria-label')||item.artist+', '+item.title+copySuffix(item)));
    }
    if(overflow){
      row.href=publicSource.records+'/'+encodeURIComponent(item.publicId);
      row.rel='noopener noreferrer';row.target='_blank';
      list.append(row);rows.set(item.id,row);thumbs?.observe(row);return;
    }
    row.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')highlight(id)});
    row.addEventListener('pointerleave',()=>highlight(null));
    row.addEventListener('focus',()=>highlight(id));row.addEventListener('blur',()=>highlight(null));
    row.addEventListener('click',()=>inspect(id,true,false,strips));
    list.append(row);rows.set(item.id,row);if(!overflow)thumbs?.observe(row);
  }
  const browseMode=()=>state.mode==='browse';
  function rig(){
    // Same field of view as the model, expressed in CSS pixels.
    return shelfRig(face.clientWidth,face.clientHeight,state.zoom,state.bay,slots);
  }
  function points(slot,r=rig()){return slot.corners.map(p=>projectPoint(r,p))}
  function highlight(id){
    if(hover)rows.get(hover)?.classList.remove('bs-active');
    hover=browseMode()?id:null;
    const mark=el('mark');mark.replaceChildren();
    const note=el('note');note.hidden=true;
    if(!browseMode())return;
    if(hover)rows.get(hover)?.classList.add('bs-active');
    const marked=hover?[byId.get(hover)]:(filtering()?matches:[]);
    const view=rig();
    for(const slot of marked){
      if(!slot||slot.overflow||collection&&slot.bay!==state.bay)continue;
      const ps=points(slot,view);
      if(ps.some(p=>!p))continue;
      const poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');
      poly.setAttribute('points',ps.map(p=>p.join(',')).join(' '));
      poly.setAttribute('class',hover?'is-hot':'is-match');mark.append(poly);
      if(!hover)continue;
      const i=slot.item;
      note.textContent=i.artist+' · '+i.title+copySuffix(i);
      note.hidden=false;
      const w=note.offsetWidth,h=note.offsetHeight;
      note.style.left=at((ps[0][0]+ps[1][0]-w)/2,8,face.clientWidth-w-8)+'px';
      note.style.top=at(Math.min(ps[0][1],ps[1][1])-h-10,8,face.clientHeight-h-8)+'px';
    }
  }
  function updateList(followSearch=false){
    const source=collection?.all??slots;
    const verified=status==='ready';
    if(!rows.size){source.forEach(addCopy);renderedOrder='default'}
    // Sort only the rail. Reorder once per sort change, never on a keystroke.
    if(renderedOrder!==order.value){
      const sorted=browseIndex(source,'','all','all',order.value).matches;
      const fragment=document.createDocumentFragment();
      for(const part of sorted)fragment.append(rows.get(part.item.id));
      list.append(fragment);renderedOrder=order.value;
    }
    const result=browseIndex(source,search.value,filter,scope.value,order.value,!artworkError);
    matches=result.matches;
    const visible=new Set(matches);
    for(const part of source)rows.get(part.item.id).hidden=!visible.has(part);
    all('[data-format]').forEach(b=>{
      pressed(b,b.dataset.format===filter);
      b.querySelector('small').textContent=!verified?'':b.dataset.format==='all'?source.length:source.filter(s=>s.item.format===b.dataset.format).length;
    });
    const first=matches.find(s=>!s.overflow);
    if(collection&&followSearch&&first&&browseMode()&&first.bay!==state.bay){
      state=session.switchBay(first.bay);markButtons();
    }
    el('empty').hidden=matches.length>0||!source.length;
    const n=source.length;
    el('count').textContent=!verified?'':matches.length===n?n+(collection?(n===1?' copy':' copies'):' samples'):matches.length+' of '+n;
    if(collection){
      const counts=result.counts;
      const usesArt=k=>['front','spine','noFront','noSpine'].includes(k);
      for(const option of scope.options){
        const k=option.value,unknown=artworkError&&usesArt(k);
        option.disabled=unknown;
        option.textContent=browseScopes[k]+(verified&&!unknown?' ('+counts[k]+')':'');
      }
      const total=matches.length;
      scope.disabled=order.disabled=go('strips').disabled=!verified||!n;
      const countText=(m,unit)=>m+' '+unit+(m===1?'':'s');
      const coverage=countText(counts.front,'cover')+' · '+countText(counts.spine,'spine');
      const reset=go('reset');
      reset.hidden=!verified||!n||!filtering()||!total||!!publicSource.caption;
      el('source').querySelector('span').textContent=publicSource.caption||(!verified?'':artworkError?'Artwork unavailable':
        filtering()?total+' of '+n:coverage);
      if(!reset.hidden)el('count').textContent=n+(n===1?' copy':' copies');
      el('empty').querySelector('p').textContent=artworkError&&usesArt(scope.value)?'Artwork filter unavailable':'No matching copies';
      el('message').hidden=n>0;
      el('message').querySelector('p').textContent=status==='error'?'Couldn’t verify the collection.':status==='loading'?'Checking the collection…':'No published copies.';
      go('retry').hidden=status!=='error';
      for(const b of all('[data-bay]')){
        const count=matches.filter(s=>s.bay===Number(b.dataset.bay)).length;
        b.title='Bay '+(Number(b.dataset.bay)+1)+' · '+count+(count===1?' copy':' copies');
        b.disabled=!slots.some(s=>s.bay===Number(b.dataset.bay));
      }
    }
    list.scrollTop=0;highlight(null);
  }
  function changeBay(index){
    if(!collection||!browseMode())return;
    state=session.switchBay(index);markButtons();
    const first=matches.find(s=>s.bay===index);
    if(first)rows.get(first.item.id)?.scrollIntoView({block:'start'});
    announce('Bay '+(index+1));
  }
  let edition,artworkError=false;
  const wait=el('print-wait');
  function loading(active,error=false){
    wait.hidden=!active;
    wait.querySelector('span').textContent=error?'Some artwork couldn’t load.':'Loading artwork…';
    wait.querySelector('button').hidden=!error;
    host.setAttribute('aria-busy',String(active&&!error));
    go('place').disabled=active;
    el('angles').inert=active;
  }
  wait.querySelector('button').onclick=()=>{
    if(!artworkError)return inspect(state.selectedId,false,state.walkInspect,strips&&!state.walkInspect);
    preferred=state.selectedId;loading(true);feed?.refresh();
  };
  function resumeLP(id,format='vinyl'){
    if(!id||!collection||state.heldId||state.deskId||state.mode==='inspect')return;
    if(status==='loading'){returningLP={id,format};return}
    const slot=byId.get(id);
    if(!slot||slot.item.format!==format||slot.overflow||!canOpen())return;
    if(state.mode==='room')enter(slot.bay);
    state=session.resumeLP(id,format);
    if(state.deskId!==id)return;
    markButtons();details();deck.lp.resume();
  }
  function replaceFeed(next){
    if(next.status==='ready'&&collection.revision===next.snapshot.revision&&status==='ready'&&
       !!next.artworkError===artworkError&&!artworkError)return;
    artworkError=!!next.artworkError;
    status=next.status;
    let replacement;
    try{replacement=publicCollection(status==='ready'?next.snapshot:null,
      publicSource?.tabletop===true&&!publicSource.studio&&!artworkError)}
    catch{status='error';replacement=publicCollection()}
    const wasOpen=state.mode==='inspect'||state.mode==='desk';
    // A thumbnail finishing elsewhere must not tear down the open case, reset
    // the reader or kick off a second set of high-resolution requests.
    const incremental=next.edition&&next.edition===edition&&status==='ready';
    edition=next.edition;
    // Same membership, dimensions, order, approved surfaces and shelf plan.
    // Keep focus, scroll, the active reader and the existing observed rows.
    if(incremental&&(!wasOpen||replacement.lookup.has(state.selectedId))){
      for(const part of replacement.all){
        const {item}=part,old=rowPart(item.id)?.item,row=rows.get(item.id);
        if(!row||!old)continue;
        if(old.art?.front===item.art?.front&&old.art?.spine===item.art?.spine&&
           old.art?.obi===item.art?.obi)continue;
        describeRow(row,part);
        const canvas=row.firstElementChild;
        if(canvas.width)drawThumbnail(row,item);
        else canvas.style.backgroundColor=item.color;
      }
      collection=replacement;slots=collection.placed;byId=collection.lookup;
      matches=browseIndex(collection.all,search.value,filter,scope.value,order.value).matches;
      state=session.replace(collection);
      return;
    }
    // Drop old DOM text, decoded art, links and mesh references together.
    if(wasOpen&&next.artwork&&!state.deskId)preferred=state.selectedId;
    const oldPose={yaw,pitch,pulled,sleeve:sleeve?.target},scroll=list.scrollTop;
    stop();thumbs?.disconnect();rows.clear();hover=null;matches=[];
    for(const canvas of root.querySelectorAll('canvas'))canvas.width=0;
    for(const key of ['list','title','artist','mini','number','data','context','note','announce','mark'])el(key).replaceChildren();
    el('book').hidden=true;el('book').replaceChildren();
    el('permalink').hidden=true;el('permalink').removeAttribute('href');
    collection=replacement;slots=collection.placed;byId=collection.lookup;
    state=session.replace(collection,status==='loading');markButtons();updateList();
    list.scrollTop=scroll;
    if(next.artwork)el("message").querySelector("p").textContent="Loading artwork…";
    if(returningLP&&status!=='loading'){
      const {id,format}=returningLP;returningLP=null;
      if(status==='ready')resumeLP(id,format);
    }else if(preferred&&status==='ready'&&browseMode()){
      const id=preferred;preferred=null;
      if(byId.has(id))inspect(id,false);
    }else if(state.mode==='inspect'){
      inspect(state.selectedId,false);
      pulled=oldPose.pulled&&!go('vinyl').hidden;
      if(sleeve)sleeve.go(oldPose.sleeve||0);else selection?.setPulled(pulled);
      pose(oldPose.yaw,oldPose.pitch);
    }
    else if(state.mode==='desk')details();
    else if(wasOpen&&browseMode()){
      announce('Collection updated.');(status==='error'?go('retry'):search).focus({preventScroll:true});
    }
  }
  function announce(s){el('announce').textContent=s}
  const walking=()=>stage.classList.contains('walking');
  function navigation(){
    const room=state.mode==='room',walk=room&&walking();
    pressed(go('room'),room&&!walk);pressed(go('walk'),walk);pressed(go('shelves'),browseMode());
    go('walk').lastChild.textContent=walk?'Exit walk':'Walk';
    const label=state.mode==='desk'||room&&state.heldId?'Put back':room&&state.deskId&&collection?'Listen':'Browse';
    go('shelves').lastChild.textContent=label;
    go('shelves').hidden=!!state.walkInspect;
    if(trigger){
      trigger.lastChild.textContent=label;
      trigger.title=label==='Browse'?'Browse the public collection':label;
    }
  }
  stage.addEventListener('plinth-walk',navigation);
  function markButtons(){
    const room=state.mode==='room',desk=state.mode==='desk',detail=state.mode==='inspect';
    stage.dataset.bay=state.mode;
    if(root.dataset.view!==state.mode&&ready&&!reduced()&&
      (state.mode==='room'||state.mode==='desk'||['room','desk'].includes(root.dataset.view))){
      stage.classList.add('bs-refresh');
    }
    root.dataset.view=state.mode;
    root.hidden=room&&!standalone;
    stage.classList.toggle('bay-open',!room);
    stage.classList.toggle('bay-room',room&&standalone);
    closeLights();navigation();
    for(const b of all('[data-zoom]'))pressed(b,(state.zoom||'all')===b.dataset.zoom);
    el('bays').hidden=!collection||!browseMode()||!slots.length;
    for(const b of all('[data-bay]'))pressed(b,+b.dataset.bay===state.bay);
    el('zooms').hidden=!browseMode()||!slots.length;
    for(const b of all('[data-zoom]'))b.disabled=!!collection&&b.dataset.zoom!=='all'&&!slots.some(s=>s.bay===state.bay&&s.item.format===b.dataset.zoom);
    el('angles').hidden=!detail;el('on-desk').hidden=!desk;
    el('browse').hidden=!browseMode();el('detail').hidden=room||browseMode();
    go('resume').hidden=!state.walkInspect;
    go('return').title=state.walkInspect?'Back to walk':'Put back';
    go('return').setAttribute('aria-label',state.walkInspect?'Back to walk':'Return to collection');
    root.querySelector('.bs-direct [data-go="return"]').hidden=!!state.walkInspect;
    go('place').hidden=!detail||!!state.heldId||!!state.walkInspect;go('inspect').hidden=!desk;
    el('cycle').hidden=desk||!!state.walkInspect;el('macro').hidden=true;
    if(trigger)trigger.setAttribute('aria-pressed',String(!room));
    paintLights();highlight(null);
  }
  function handle(action,id){
    if(state.mode!=='room'||!id)return;
    if(action==='inspect'){
      if((state.heldId===id||state.deskId===id)&&byId.has(id))enter(byId.get(id).bay,id,true);
    }else {state=session.handle(action,id);navigation()}
  }
  deck.desk?.attach({
    physical:!!collection,
    find(id){
      const part=byId.get(id);
      if(state.mode!=='room'||!part||part.overflow||!canOpen())return;
      if(collection)deck.findCopy(part);
      else enter(0,id);
    },
    deliver(id,format){
      if(!canOpen())return;
      state=session.deliver(id,format);navigation();
      if(state.deskId===id)deck.visit(format==='cd'?'stereo':'turntable');
    },
    putBack(id){
      // Re-read the reservation after an asynchronous lift, pause or eject.
      deck.lp.release(()=>{
        if(state.deskId===id&&state.mode==='room')handle('return',id);
      });
    }
  });
  function browse(){
    if(state.mode==='room'&&state.heldId)deck.returnHeld();
    else enter();
  }
  function enter(index,copyId,walking=false){
    if(!walking&&!canOpen())return;
    if(state.mode!=='room'){
      if(fold?.open)fold.escape();
      else if(!browseMode())putBack();
      return;
    }
    if(!walking&&state.heldId)return;
    previousFocus=document.activeElement;beforeOpen();
    scene.inert=true;
    if(!standalone){
      document.body.classList.add('has-bay');
      for(const node of [...stage.parentNode.children,...stage.children]){
        if(node===stage||node===root||node===scene||node.inert)continue;
        inerted.push(node);node.inert=true;
      }
    }
    const checkFeed=()=>feed?.ensure ? feed.ensure() : feed?.refresh();
    if(walking){inspect(copyId,false,true);checkFeed();return}
    state=session.enter(index);markButtons();updateList();
    checkFeed();
    if(state.mode==='desk')details();
    else if(typeof copyId==='string'&&byId.has(copyId))inspect(copyId,false);
    if(state.mode!=='inspect'&&(!initial||previousFocus!==document.body))initialFocus().focus({preventScroll:true});
  }
  face.addEventListener('pointerdown',e=>{
    if(state.mode!=='desk'||e.target.closest('button,input,select,a'))return;
    const b=face.getBoundingClientRect();
    if(deck.armPointer?.(e,face)||deck.lp.cd&&deck.stereo?.pointer(e,face,deskRig(b.width,b.height,state.deskId,byId)))
      e.stopImmediatePropagation();
  },true);
  const hand=bindHandling(face,deck.lp,b=>state.mode==='desk'?deskRig(b.width,b.height,state.deskId,byId):null);
  let detachBook,fold,extras,closeDisc,sleeve;
  function stop(){
    tabletop();hand.cancel();closeDisc?.();closeDisc=null;
    loading(false);
    extras?.destroy();extras=null;
    detachBook?.();detachBook=null;
    sleeve?.destroy();sleeve=null;fold?.destroy();fold=null;
    inspection?.abort();inspection=null;inspected=null;
    cancelAnimationFrame(turnFrame);drag=null;
    flight?.cancel();flight=null;returning=false;
    selection?.destroy();selection=null;host.hidden=true;
    host.style.transform='';el('macro').replaceChildren();el('macro').hidden=true;
  }
  function leave(){
    if(state.mode==='room')return;
    stop();state=session.room();markButtons();
    scene.inert=false;
    document.body.classList.remove('has-bay');
    for(const n of inerted.splice(0))n.inert=false;
    (walking()?scene.querySelector('canvas'):standalone?go('room'):trigger||previousFocus)?.focus({preventScroll:true});
  }
  let twin=false,barSide='';
  function drawSpine(item,side){
    const src=item.art?.[side];
    const bar=(side!=='left'&&extras?.spine())||printSurface(src?{...item,art:{...item.art,spine:src}}:item,'spine',1200);
    el('macro').replaceChildren(horizontal(bar));barSide=side;
  }
  function pose(a,p){
    yaw=a;pitch=p;selection?.pose(a,p);
    const d=turn(a);
    const level=Math.cos(pitch*Math.PI/180)>.98;
    const left=twin&&level&&Math.abs(d-270)<3,isSpine=level&&Math.abs(d-90)<3||left;
    if(twin&&isSpine&&barSide!==(left?'left':'right'))drawSpine(inspected||byId.get(state.selectedId).item,left?'left':'right');
    const front=(d<=40||d>=320)&&Math.cos(pitch*Math.PI/180)>.76;
    if(!go('vinyl').hidden)pressed(go('vinyl'),front&&(sleeve?sleeve.target===2:pulled));
    for(const b of all('[data-angle]')){
      const n=+b.dataset.angle;
      pressed(b,n===270?left:n===90?(isSpine&&!left):n===0?(front&&!pulled):level&&Math.abs(d-180)<40);
    }
    el('macro').hidden=!isSpine||state.mode!=='inspect'||returning;
  }
  function rotate(target){
    if(!selection||returning)return;
    cancelAnimationFrame(turnFrame);
    const a=yaw,p=pitch,delta=((target-turn(yaw)+540)%360)-180;
    if(reduced())return pose(target,0);
    const start=performance.now();
    function step(time){
      const k=1-(1-at((time-start)/380,0,1))**3;
      pose(a+k*delta,p*(1-k));
      if(k<1)turnFrame=requestAnimationFrame(step);
    }
    turnFrame=requestAnimationFrame(step);
  }
  function discControl(i){
    const button=go('vinyl'),cd=i.format==='cd';
    button.hidden=state.mode!=='inspect'||!(cd?!['double','digipak'].includes(i.kind)&&i.art?.disc:i.format==='vinyl');
    button.title=cd?'Show disc face':'Slide the record out or put it away';
    button.lastChild.textContent=cd?'Disc':'Vinyl';
  }
  function placeLabel(i,n){
    const button=go('place'),disc=i.format==='cd';
    button.lastChild.textContent=i.public?
      (n?'Listen to '+(disc?'CD ':'LP ')+n:disc?'Listen on CD player':'Listen on turntable'):
      n?'Place LP '+n+' on desk':'Place on desk';
    button.title=i.public?(disc?'Place the case on the CD player':'Place the sleeve beside the turntable'):'Place on desk';
  }
  function tabletop(item,medium=1){
    const group=el('tabletop'),[box,disc]=group.children;
    const link=tabletopHref(item),second=medium===2;
    const lp=tabletopHref(item,second?'c':'a');
    group.hidden=!link;disc.hidden=!lp;
    if(link){
      box.href=link;
      box.lastChild.textContent=item.format==='cd'?'Case in AR':item.kind==='box'?'Box in AR':'Jacket in AR';
    }else box.removeAttribute('href');
    if(lp){
      disc.href=lp;
      disc.lastChild.textContent=mediaCount(item)===2?'LP '+medium+' in AR':'LP in AR';
    }else disc.removeAttribute('href');
  }
  function details(copy,pending=false){
    const part=byId.get(state.selectedId),i=copy||part.item;
    pulled=false;
    const player=i.public&&i.format==='cd';
    el('on-desk').lastChild.textContent=player?'CD player':'On the desk';
    placeLabel(i);
    discControl(i);
    tabletop(!pending&&state.mode==='inspect'?i:null,deck.lp.mediumFor(i.id));
    go('study').hidden=pending||state.mode!=='inspect';
    el('wear').hidden=go('study').hidden;
    const bridge=publicSource?.studio,book=el('book');
    book.replaceChildren();book.hidden=true;
    if(bridge?.actions&&i.id===bridge.id){
      for(const [key,name] of [['read','Read booklet'],['unfold','Open case']]){
        if(!bridge.actions[key]||key==='read'&&bridge.bookletSource||key==='unfold'&&i.kind!=='box')continue;
        const btn=document.createElement('button');btn.textContent=name;
        btn.onclick=()=>{bridge.close();bridge.actions[key]()};
        book.append(btn);book.hidden=false;
      }
    }
    el('title').textContent=i.title;el('artist').textContent=i.artist+copySuffix(i);
    el('mini').replaceChildren(...(pending?[]:[dressCover(printSurface(i,'front',154),i)]));
    el('mini').hidden=pending;
    el('number').textContent=(state.mode==='desk'?(player?'CD player':'On the desk'):'Inspect')+'  /  '+(i.public?locationLabel(part):i.id.toUpperCase());
    const cycleRows=cycleOptions();
    el('context').textContent=(cycleRows.indexOf(part)+1)+' of '+cycleRows.length+(filtering()&&matches.includes(part)?' in results':' on shelf');
    go('prev').disabled=go('next').disabled=cycleRows.length<2;
    detachBook?.();detachBook=null;
    if(!pending){
      const privateBook=bridge?.id===i.id&&bridge.bookletSource;
      if(privateBook)detachBook=attachBooklet(privateBook,i,book);
      else if(!i.public)detachBook=sampleBooklet?.(i,book);
      else if(!bridge)detachBook=publicSource.booklet?.(i,book);
      detachBook?.room?.(()=>deck.bookLight(), state.mode==='desk'?deck.lp:null);
    }
    if(i.public&&!bridge&&!pending){
      el('permalink').hidden=false;
      el('permalink').href=publicSource.records+'/'+encodeURIComponent(i.publicId);
    }
    const data=el('data');data.replaceChildren();
    if(pending){el('permalink').hidden=true;announce('Loading artwork for '+i.artist+', '+i.title);return}
    for(const [k,v] of [['Format',i.format==='cd'?'Compact disc':i.public?'Vinyl':'12″ vinyl'],['Year',i.year],
      ['Edition',i.public&&i.format==='vinyl'&&typeof i.editionConfirmed==='boolean'?(i.editionConfirmed?'Confirmed':'Unconfirmed'):null],
      ['Catalogue',i.catalog],
      ['Package',(({'double':'Double jewel case · 2 CDs','box':'Box set','slim':'Slim jewel case','digipak':'Digipak'})[i.kind]|| (i.gatefold?(mediaCount(i)===2?'Gatefold · 2 LPs':'Gatefold'):i.format==='cd'?'Jewel case':'Single jacket'))+(i.obi?' · Obi':'')+(i.hasInsert?' · Insert':'')],
      ['Spine',i.trial?.includes('spine')?'Unsaved preview':i.spineSource||(i.public?'Plinth label':null)],['Front cover',i.trial?.includes('front')?'Unsaved preview':i.art?.front?'Approved image':i.public?'Plinth label':i.missing?'Title label':'Original sample']]){
      if(!v)continue;
      const key=document.createElement('dt'),value=document.createElement('dd');
      key.textContent=k;
      if(v==='Unsaved preview'){
        value.classList.add('bs-trial');
        value.dataset.preview=k==='Spine'?'Spine preview':'Cover preview';
      }
      value.textContent=(v==='Unsaved preview'?'Private scan':v)+(k==='Package'&&i.public&&!i.measured&&!i.gatefold?' · est.':'');data.append(key,value);
    }
    announce(i.artist+', '+i.title+', '+(i.public?locationLabel(part):i.id));
  }
  function moveCase(out,readSpine=false){
    const slot=byId.get(state.selectedId),ps=points(slot);
    if(ps.some(p=>!p)){if(!out)finishReturn();return}
    const cx=ps.reduce((a,p)=>a+p[0],0)/4,cy=ps.reduce((a,p)=>a+p[1],0)/4;
    const dx=cx-face.clientWidth/2,dy=cy-face.clientHeight/2;
    const scale=at((ps[2][1]-ps[1][1])/(host.clientWidth*(slot.item.format==='cd'?.88:1)),.06,1);
    const start='translate('+dx+'px,'+dy+'px) scale('+scale+')';
    const frames=[{transform:start,opacity:0},{transform:start,opacity:1,offset:.12},
      {transform:'translate('+dx*.78+'px,'+dy*.78+'px) scale('+Math.min(1,scale*1.24)+')',opacity:1,offset:.32},
      {transform:'translate(0px,0px) scale(1)',opacity:1}];
    const duration=reduced()?0:out?490:365;
    flight=host.animate(frames,{duration,easing:'cubic-bezier(.27,.15,.25,1)',direction:out?'normal':'reverse',fill:'both'});
    const angle=slot.front?0:88;
    const from=out?angle:yaw,to=out?(readSpine?90:14):yaw+((angle-turn(yaw)+540)%360)-180;
    const time=performance.now(),p=pitch;
    function step(t){
      const k=duration?at((t-time)/duration,0,1):1,e=k*k*(3-2*k);
      pose(from+(to-from)*e,out?(readSpine?0:-4)*e:p*(1-e));
      if(k<1)turnFrame=requestAnimationFrame(step);
    }
    step(time);
    const current=flight;
    current.onfinish=()=>{
      if(flight!==current)return;
      current.cancel();flight=null;if(!out)finishReturn();
    };
  }
  function inspect(id,animate=true,walking=!!state.walkInspect,readSpine=false){
    if(returning||!byId.has(id))return;
    stop();
    state=session.inspect(id,walking);markButtons();host.hidden=false;el('detail').scrollTop=0;
    const i=byId.get(id).item;
    twin=!!(i?.art?.left&&i?.art?.right);
    root.querySelector('[data-angle="90"]').textContent=twin?'Right spine':'Spine';
    root.querySelector('[data-angle="270"]').hidden=!twin;
    function reveal(copy){
      inspected=copy;
      loading(false);details(copy);
      const medium=mediaCount(copy)===2?deck.lp.mediumFor(copy.id):1;
      if(copy.gatefold&&mediaCount(copy)===2)placeLabel(copy,medium);
      selection=createCase(host,selectMedium(copy,medium));
      selection.setWear(wear.checked);
      fold=bindFold(host,el('fold'),copy,{
        medium,sound:deck.sound,announce,
        onFold(open){sleeve?.reset();sleeve?.update(open)},
        front(){
          flight?.cancel();flight=null;cancelAnimationFrame(turnFrame);
          pulled=false;selection.setPulled(false);pose(0,0);
        },
        select(n,keepOut){
          deck.lp.remember?.(copy.id,n);tabletop(copy,n);
          if(copy.gatefold){
            if(!keepOut)sleeve?.reset();
            selection.changeRecord(selectMedium(copy,n));
            sleeve?.update();
          }
          if((copy.public||copy.gatefold)&&!state.walkInspect){
            placeLabel(copy,n);
          }
        }
      });
      if(copy.format==='vinyl'){
        sleeve=bindSleeve(host,el('sleeve'),copy,{fold,model:selection,sound:deck.sound,announce,study,
          faceFront(){
            flight?.cancel();flight=null;cancelAnimationFrame(turnFrame);
            pose(0,0);
          },
          notify(target){pulled=target>0;pose(yaw,pitch)}
        });
      }
      extras=bindExtras(host,el('extras'),copy,deck.sound,()=>drawSpine(copy,barSide));
      fold?.bindBook(detachBook);
      host.dataset.printed=copy.art?.front?'yes':'no';
      selection.setPulled(pulled);
      drawSpine(copy,twin?'right':'spine');
      pose(readSpine?90:yaw,readSpine?0:pitch);
      if(animate&&ready){
        deck.sound?.play(copy.format==='cd'?'case':'sleeve');
        moveCase(true,readSpine);
      }
    }
    if(artworkError){details(i,true);loading(true,true);announce('Artwork unavailable. Retry artwork.')}
    else if(i.inspectArt&&i.printRoles?.length){
      // No temporary case. The first visible frame uses the reviewed prints.
      details(i,true);loading(true);pose(14,-4);
      const controller=inspection=new AbortController();
      i.inspectArt(controller.signal).then(extra=>{
        if(controller.signal.aborted||returning)return;
        const art={...i.art,...extra};
        if(i.printRoles.some(role=>!art[role]))return loading(true,true);
        reveal({...i,art,spineSource:art.spine?'Approved scan':i.spineSource,missing:!art.front});
      }).catch(()=>{if(!controller.signal.aborted)loading(true,true)});
    }else{yaw=14;pitch=-4;reveal(i)}
    if(document.activeElement?.matches(':focus-visible'))host.classList.add('bs-key');
    else host.classList.remove('bs-key');
    host.focus({preventScroll:true});
  }
  function finishReturn(){
    if(selection)deck.sound?.play('land','hands',.55);
    const old=state.selectedId;stop();state=session.putBack();markButtons();
    const row=rows.get(old);
    if(row&&!row.hidden){
      row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});
      if(!row.matches(':focus-visible'))highlight(null);
    }else search.focus({preventScroll:true});
    announce('Returned to '+(collection?locationLabel(byId.get(old)):old));
  }
  function putBack(){
    if(state.mode==='desk'&&deck.lp.active()){
      return deck.lp.release(()=>{if(state.mode==='desk')putBack()});
    }
    if(state.walkInspect)return leave();
    if(returning)return;
    if(state.mode==='desk'||reduced()||!selection)return finishReturn();
    sleeve?.reset();fold?.close();inspection?.abort();returning=true;selection.setPulled(false);flight?.cancel();cancelAnimationFrame(turnFrame);moveCase(false);
  }
  function place(){
    if(state.mode!=='inspect'||state.heldId||state.walkInspect||returning||!selection)return;
    if(inspected?.public){
      // Only a digipak displays its two inner prints on the player.
      const copy=byId.get(inspected.id).item;
      deck.lp.prime({...copy,art:{...copy.art,disc:inspected.art?.disc,disc2:inspected.art?.disc2,
        ...(copy.format==='vinyl'?Object.fromEntries(['labelA','labelB','labelC','labelD'].map(k=>[k,inspected.art?.[k]])):{}),
        ...(copy.kind==='digipak'?{insideLeft:inspected.art?.insideLeft,insideRight:inspected.art?.insideRight}:{})}},fold?.selected());
    }
    deck.sound?.play('land',inspected.format);
    stop();state=session.place();markButtons();details();el('detail').scrollTop=0;
    (el('detail').querySelector('.lp-move:enabled')||go('inspect')).focus({preventScroll:true});
  }
  function cycleOptions(){
    const filtered=matches.filter(s=>!s.overflow);
    return filtered.includes(byId.get(state.selectedId))?filtered:slots;
  }
  function cycle(n){
    if(state.walkInspect||returning||state.mode!=='inspect')return;
    const items=cycleOptions();
    if(items.length>1)inspect(items[(items.indexOf(byId.get(state.selectedId))+n+items.length)%items.length].item.id,false,false,strips&&Math.abs(turn(yaw)-90)<3);
  }
  const pick=e=>{
    const b=face.getBoundingClientRect();
    return hitSlot(rig(),e.clientX-b.left,e.clientY-b.top,state.heldId,slots)?.item.id;
  };
  function panelHit(e){
    if(state.mode!=='desk'||!deck.lp.cd)return null;
    const b=face.getBoundingClientRect();
    const r=deskRig(b.width,b.height,state.deskId,byId);
    return deck.stereo?.hit(r,e.clientX-b.left,e.clientY-b.top)||deck.lp.hit(r,e.clientX-b.left,e.clientY-b.top);
  }
  face.addEventListener('click',e=>{
    if(!e.target.closest('button,input,a,select'))deck.lp.press(panelHit(e));
  });
  face.addEventListener('pointermove',e=>{
    if(state.mode==='desk'){
      face.style.cursor=hand.dragging?'grabbing':hand.hit(e)||deck.armHit?.(e,face)?'grab':panelHit(e)?'pointer':'default';return;
    }
    if(browseMode()){
      if(e.pointerType!=='touch'){
        const id=pick(e);if(hover!==(id||null))highlight(id);
        face.style.cursor=id?'pointer':'default';
      }
      return;
    }
    if(!drag||drag.id!==e.pointerId||returning)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(drag.moved)pose(drag.yaw+dx*240/host.offsetWidth,drag.pitch-dy*220/host.offsetWidth);
  });
  face.addEventListener('pointerleave',()=>{if(browseMode())highlight(null)});
  face.addEventListener('pointerdown',e=>{
    host.classList.remove('bs-key');
    if(!returning&&!flight&&sleeve?.grab(e,yaw,pitch))return;
    if(!returning&&!flight&&!pulled&&fold?.grab(e,yaw,pitch)){
      cancelAnimationFrame(turnFrame);
      return;
    }
    if(fold?.open&&e.button===0&&e.isPrimary&&!returning){
      const rect=host.getBoundingClientRect();
      if(e.target.closest('.pr-pocket.pr-present')&&!host.querySelector('.pf-up-1,.pf-up-2,.pf-zoom-1')){
        detachBook?.read();return;
      }
      if(host.querySelector('.pf-up-1,.pf-up-2'))fold.escape();
      else if(sleeve?.target)sleeve.go(0);
      else fold.panel(e.clientX<rect.left+rect.width/2?1:2);
      return;
    }
    if(e.button!==0||!e.isPrimary||returning||!browseMode()&&e.target!==host)return;
    if(sleeve?.target){sleeve.go(0);return}
    cancelAnimationFrame(turnFrame);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};
    face.setPointerCapture(e.pointerId);
  });
  for(const name of ['pointercancel','lostpointercapture'])face.addEventListener(name,e=>{if(drag?.id===e.pointerId)drag=null});
  face.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const click=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7;drag=null;
    if(browseMode()){
      if(click){const id=pick(e);if(id)inspect(id)}
    }else if(selection&&click&&!returning)rotate(Math.abs(turn(yaw)-180)<85?0:180);
  });
  function study(){
    if(!inspected||returning||state.mode!=='inspect')return;
    const show=()=>{
      if(!inspected||returning||state.mode!=='inspect'||document.querySelector('dialog[open]'))return;
      closeDisc=inspectDisc(inspected,fold?.selected(),n=>fold?.useMedium(n,true),{
        lighting:()=>deck.bookLight(),origin:()=>host.querySelector('.pc-disc')?.getBoundingClientRect(),
        reseat:()=>sleeve?.go(1)
      });
    };
    if(sleeve)sleeve.go(2,show);else show();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const {zoom,angle,format,light,go:action}=b.dataset;
    if(b.dataset.bay!==undefined){changeBay(Number(b.dataset.bay));return}
    if(zoom){
      state=session.zoom(zoom==='all'?null:zoom);
      if(zoom!=='all'&&filter!=='all'&&filter!==zoom){filter=zoom;updateList()}
      markButtons();
    }
    if(angle!==undefined||action==='vinyl'){
      if(!selection||returning)return;
      if(sleeve&&action==='vinyl'){sleeve.go(sleeve.target===2?0:2);return}
      sleeve?.reset();fold?.close();
      const before=pulled;
      pulled=action==='vinyl'&&!(pulled&&(turn(yaw)<=40||turn(yaw)>=320));
      if(before!==pulled)deck.sound?.play(inspected.format==='cd'?'hub':'sleeve');
      selection.setPulled(pulled);
      rotate(+(angle||0));
    }
    if(format){
      if(state.zoom&&format!==state.zoom){state=session.zoom(null);markButtons()}
      filter=format;updateList(true);
    }
    if(light){
      setLight(light);
      if(lightMenu.getAttribute('aria-expanded')==='true'){closeLights();lightMenu.focus()}
    }
    switch(action){
      case 'strips':toggleStrips();break;
      case 'reset':
      case 'clear':filter='all';scope.value='all';search.value='';updateList();search.focus();break;
      case 'retry':feed?.refresh();break;
      case 'resume':leave();break;
      case 'room':leave();deck.endWalk();break;
      case 'walk':
        if(state.mode==='room'&&walking())deck.endWalk();
        else {leave();deck.startWalk()}
        break;
      case 'shelves':browse();break;
      case 'study':study();break;
      case 'inspect':if(!deck.lp.active())inspect(state.deskId,false);break;
      case 'place':place();break;
      case 'return':putBack();break;
      case 'prev':cycle(-1);break;
      case 'next':cycle(1);break;
    }
  });
  scope.onchange=order.onchange=()=>{
    if(state.zoom){state=session.zoom(null);markButtons()}
    updateList(true);
  };
  search.addEventListener('input',()=>{
    if(state.zoom){state=session.zoom(null);markButtons()}
    updateList(true);
  });
  const resize=new ResizeObserver(()=>{if(browseMode())highlight(hover)});resize.observe(face);
  function keydown(e){
    if(e.key==='Tab')host.classList.add('bs-key');
    if(document.querySelector('dialog[open]')||state.mode==='room'||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.target===scope||e.target===order)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(hand.cancel()||fold?.cancel()||sleeve?.cancel())return;
      if(sleeve?.target){sleeve.go(sleeve.target-1);return}
      if(fold?.open)fold.escape();
      else if(!browseMode())putBack();
      else if(search.value){search.value='';updateList()}
      else if(scope.value!=='all'){scope.value='all';updateList()}
      else if(state.zoom){state=session.zoom(null);markButtons()}
      else leave();
    }else if(e.target===host&&state.mode==='inspect'&&!fold?.open&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();e.stopImmediatePropagation();cancelAnimationFrame(turnFrame);
      if(sleeve?.target)sleeve.reset();
      pose(yaw,pitch+(e.key==='ArrowUp'?15:-15));
    }else if(e.target!==search&&state.mode==='inspect'&&['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();e.stopImmediatePropagation();
      const direction=e.key==='ArrowRight'?1:-1;
      if(!e.shiftKey&&sleeve?.target){sleeve.go(Math.min(2,sleeve.target+direction));return}
      if(fold?.open&&!e.shiftKey)fold.panel(direction===1?2:1);
      else if(e.shiftKey)cycle(direction);else rotate((Math.round(yaw/90)+direction)*90);
    }else if(e.target===host&&[' ','Enter'].includes(e.key)){
      e.preventDefault();if(sleeve?.target)return study();if(fold?.open)return fold.escape();rotate(Math.abs(turn(yaw)-180)<85?0:180);
    }
  }
  document.addEventListener('keydown',keydown,true);
  trigger?.addEventListener('click',browse);
  if(publicSource)feed=publicSource.connect(replaceFeed,preferred);
  if(initial)enter();else{markButtons();feed?.refresh()}
  return {open:enter,close:leave,handle,frame,fault,resumeLP,isOpen:()=>state.mode!=='room',snapshot:()=>session.snapshot(),
    destroy(){
      stage.removeEventListener('plinth-walk',navigation);
      for(const type of ['pointerdown','focusin','keydown'])window.removeEventListener(type,dismissLights,true);
      hand.destroy();detachLights();detachWeather?.();detachMix?.();feed?.destroy();leave();stop();resize.disconnect();thumbs?.disconnect();
      trigger?.removeEventListener('click',browse);document.removeEventListener('keydown',keydown,true);
      rows.clear();root.remove();deck.desk?.detach();deck.setBay(null);
    }};

}
