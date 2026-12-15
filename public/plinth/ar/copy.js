import {phoneAction} from './launch.js';

const $=q=>document.querySelector(q);
const main=$('main'),stage=$('.stage'),still=$('#still'),place=$('#place'),spin=$('#spin');
const controls=$('.controls'),status=$('#status'),retry=$('#retry');
const info=$('.info'),more=$('#more');
const parts=[...document.querySelectorAll('[data-part]')],angles=[...document.querySelectorAll('[data-view]')];
const names={single:'LP jacket',gatefold:'Gatefold jacket',slim:'Slim CD case',double:'Double CD case',jewel:'Jewel case',digipak:'Digipak',box:'Box set'};
const views={angle:'-22deg 38deg 92%',top:'0deg 0deg 85%',back:'180deg 180deg 85%'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const origin='https://www.nigol.ee';
const query=new URLSearchParams(location.search);
const id=query.get('copy');
let part=query.get('part')??'package';
const validId=typeof id==='string'&&/^[a-zA-Z0-9_-]{1,256}$/.test(id)&&query.getAll('copy').length===1&&query.getAll('part').length<=1;
const known=value=>parts.some(b=>b.dataset.part===value);
const pageLink=()=>origin+'/plinth/ar/copy?copy='+id+'&part='+part;
const base=()=>'/api/shelves/ar/'+id+'/'+part+'/';
const asset=(item,ext)=>base()+item.revision+'.'+ext;
let current=null,viewer=null,blobUrl=null,request=null,timer;
let quickLook=false;
try{quickLook=document.createElement('a').relList.supports('ar')}catch{}

// The native viewer receives only a validated physical ID, a part and the
// current revision. Never forward a tab URL, arbitrary query or preview host.
function launch(){
  if(!current)return;
  const {mode,text}=phoneAction({userAgent:navigator.userAgent,maxTouchPoints:navigator.maxTouchPoints,
    quickLook,fallback:location.hash==='#preview'});
  place.hidden=true;place.removeAttribute('href');place.removeAttribute('rel');
  let hint=text||'Open this link on your phone in Safari or Chrome to place it on a table.';
  if(mode==='apple'){
    place.rel='ar';
    place.href=origin+asset(current,'usdz')+'#allowsContentScaling=0';
    hint='Choose AR in Quick Look and point your phone at a well-lit table.';
  }else if(mode==='android'){
    const file=encodeURIComponent(origin+asset(current,'glb'));
    const back=encodeURIComponent(pageLink()+'#preview');
    place.href='intent://arvr.google.com/scene-viewer/1.0?file='+file+
      '&mode=ar_preferred&resizable=false#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url='+back+';end;';
    hint='Point your phone at a well-lit table. Scene Viewer may open in 3D if AR is unavailable.';
  }
  place.hidden=!place.hasAttribute('href');
  $('#instructions').textContent=hint;
}
window.addEventListener('hashchange',launch);
$('.copy').onclick=async()=>{
  if(!current)return;
  const item=current;
  try{
    await navigator.clipboard.writeText(pageLink());
    if(item===current)$('#feedback').textContent='Link copied.';
  }catch{
    if(item!==current)return;
    const field=$('#url');field.value=pageLink();field.hidden=false;field.focus();field.select();
    $('#feedback').textContent='Copy the selected link.';
  }
};
function fitTitle(){
  if(info.hidden||info.classList.contains('expanded'))return;
  // A serif descender can extend a few pixels below the line box.
  more.hidden=![$('#title'),$('#artist')].some(n=>n.scrollHeight-n.clientHeight>parseFloat(getComputedStyle(n).lineHeight)/2);
}
more.onclick=()=>{
  const open=info.classList.toggle('expanded');
  more.setAttribute('aria-expanded',String(open));
  more.textContent=open?'Show less':'Show full title';
  fitTitle();
};
new ResizeObserver(fitTitle).observe(info);

function rotate(on){
  if(viewer)viewer.autoRotate=on;
  spin.setAttribute('aria-pressed',String(on));
}
function mark(name){
  for(const button of angles)button.setAttribute('aria-pressed',String(button.dataset.view===name));
}
function view(name){
  if(!viewer)return;
  rotate(false);mark(name);viewer.resetTurntableRotation();viewer.cameraOrbit=views[name];
  if(reduced.matches)viewer.jumpCameraToGoal();
}
for(const button of angles)button.onclick=()=>view(button.dataset.view);
spin.onclick=()=>{if(viewer){rotate(!viewer.autoRotate);mark(null)}};
reduced.addEventListener('change',()=>rotate(false));

function clearPreview(){
  rotate(false);controls.hidden=true;stage.classList.remove('live');
  if(viewer){viewer.removeAttribute('src');viewer.remove();viewer=null}
  still.hidden=true;still.removeAttribute('src');still.alt='';
  if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}
}
function clear(changing=false){
  current=null;clearPreview();
  place.hidden=true;place.removeAttribute('href');place.removeAttribute('rel');
  $('#url').value='';$('#url').hidden=true;
  for(const key of ['notes','size','piece','instructions','feedback'])$('#'+key).replaceChildren();
  retry.hidden=true;status.textContent='Opening the tabletop view…';
  if(changing){main.dataset.state='changing';return}
  $('#title').replaceChildren();$('#artist').replaceChildren();
  $('.room').href='/physical-media?shelf=~';
  info.hidden=true;main.dataset.state='loading';
}
function unavailable(){
  clear();main.dataset.state='unavailable';retry.hidden=false;
  status.textContent='This copy is unavailable. It may have left the collection.';
}

function valid(item){
  return item?.copyId===id&&item.part===part&&typeof item.revision==='string'&&/^[a-f0-9]{64}$/.test(item.revision)&&
    ['cd','vinyl'].includes(item.format)&&typeof item.title==='string'&&typeof item.artist==='string'&&
    (part==='package'?Object.hasOwn(names,item.kind):item.format==='vinyl'&&item.kind==='lp')&&
    [item.widthMm,item.heightMm,item.thicknessMm].every(n=>Number.isFinite(n)&&n>0&&n<=500)&&
    typeof item.estimated==='boolean'&&(item.finish===null||typeof item.finish==='string')&&
    Array.isArray(item.notes)&&item.notes.every(s=>typeof s==='string')&&
    Array.isArray(item.parts)&&item.parts.includes(part)&&item.parts.every(k=>known(k)&&(k==='package'||item.format==='vinyl'));
}
function describe(item){
  const disc=part!=='package';
  $('.room').href='/physical-media?shelf='+id;
  $('#title').textContent=item.title;$('#artist').textContent=item.artist;
  stage.classList.toggle('disc',disc);
  $('#parts').hidden=item.parts.length<2;
  for(const button of parts){
    const value=button.dataset.part;
    if(value==='package')button.textContent=item.format==='cd'?'Case':'Jacket';
    button.hidden=!item.parts.includes(value);
    button.setAttribute('aria-pressed',String(value===part));
  }
  const lp=item.parts.includes('c')?('cd'.includes(part)?'LP 2':'LP 1'):'LP';
  const unit=disc?lp+' · Side '+part.toUpperCase():names[item.kind];
  $('#piece').textContent=[unit,item.finish].filter(Boolean).join(' · ');
  const cm=mm=>Number((mm/10).toFixed(2));
  const size=disc?cm(item.widthMm)+' cm diameter':
    [item.widthMm,item.heightMm,item.thicknessMm].map(cm).join(' × ')+' cm';
  $('#size').textContent=size+(item.estimated?' · Estimated':'');
  $('#notes').replaceChildren(...item.notes.map(s=>{
    const li=document.createElement('li');li.textContent=s;return li;
  }));
  info.hidden=false;main.dataset.state='ready';fitTitle();
  launch();
}

async function read(path,type,signal){
  const r=await fetch(path,{signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(r.status!==200||r.redirected||r.headers.get('content-type')?.split(';')[0]!==type)throw Error('Unavailable');
  return type==='application/json'?r.json():r.blob();
}
async function stillView(item,signal){
  signal.throwIfAborted();
  clearPreview();
  const file=await read(asset(item,'jpg'),'image/jpeg',signal);
  signal.throwIfAborted();
  blobUrl=URL.createObjectURL(file);
  still.src=blobUrl;
  await still.decode();
  signal.throwIfAborted();
  still.alt=item.title+' · '+$('#piece').textContent;
  still.hidden=false;status.textContent='';
}
async function preview(item,signal){
  const context=window.WebGL2RenderingContext&&document.createElement('canvas').getContext('webgl2');
  if(!context)return stillView(item,signal);
  context.getExtension('WEBGL_lose_context')?.loseContext();
  try{await import('./viewer-4.4.0.js')}catch{return stillView(item,signal)}
  signal.throwIfAborted();
  // The viewer's default model cache outlives a removed element. This page
  // displays revocable copies and must release even successful prior loads.
  const Viewer=customElements.get('model-viewer');
  if(!Viewer)return stillView(item,signal);
  if('modelCacheSize' in Viewer)Viewer.modelCacheSize=0;
  const file=await read(asset(item,'glb'),'model/gltf-binary',signal);
  signal.throwIfAborted();
  const model=viewer=document.createElement('model-viewer');
  model.alt=item.title+'. Drag or use arrow keys to rotate.';
  for(const [key,value] of Object.entries({
    'camera-controls':'','disable-pan':'','camera-orbit':views.angle,'max-camera-orbit':'auto 180deg auto',
    'field-of-view':'28deg','interaction-prompt':'none','loading':'eager','environment-image':'neutral',
    'shadow-intensity':'.7','shadow-softness':'.9','auto-rotate-delay':'0','rotation-per-second':'17deg',
    'touch-action':'pan-y','interpolation-decay':reduced.matches?'0':'65'
  }))model.setAttribute(key,value);
  model.addEventListener('camera-change',e=>{
    if(model===viewer&&e.detail.source==='user-interaction'){rotate(false);mark(null)}
  });
  const loaded=await new Promise(resolve=>{
    const timeout=setTimeout(()=>done(false),15000);
    function done(ok){clearTimeout(timeout);resolve(ok)}
    model.addEventListener('error',()=>done(false),{once:true});
    model.addEventListener('load',()=>done(true),{once:true});
    signal.addEventListener('abort',()=>done(false),{once:true});
    blobUrl=URL.createObjectURL(file);model.src=blobUrl;
    $('#mount').append(model);
  });
  signal.throwIfAborted();
  if(!loaded)return stillView(item,signal);
  status.textContent='';stage.classList.add('live');
  $('[data-view=back]').hidden=part!=='package';
  controls.hidden=false;mark('angle');
}

// Keep only the current scene in memory. An invalid refresh, a part change
// or a backgrounded tab immediately discards its native links and blob URL.
function suspend(changing=false){
  clearTimeout(timer);request?.abort();request=null;clear(changing);
}
async function refresh(){
  if(document.hidden||request)return;
  if(!validId||!known(part))return unavailable();
  const controller=request=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),30000);
  try{
    const item=await read(base()+'info.json','application/json',controller.signal);
    controller.signal.throwIfAborted();
    if(!valid(item))throw Error('Unavailable');
    if(current?.revision===item.revision)return;
    if(current)clear();
    current=item;describe(item);
    await preview(item,controller.signal);
  }catch{
    if(request===controller)unavailable();
  }finally{
    clearTimeout(timeout);
    if(request===controller){
      request=null;
      if(current)timer=setTimeout(refresh,60000);
    }
  }
}
for(const button of parts)button.onclick=()=>{
  const next=button.dataset.part;
  if(info.hidden||button.hidden||part===next)return;
  suspend(true);part=next;
  for(const b of parts)b.setAttribute('aria-pressed',String(b===button));
  history.replaceState(null,'','?copy='+id+'&part='+part+(location.hash==='#preview'?'#preview':''));
  refresh();
};
retry.onclick=refresh;
document.addEventListener('visibilitychange',()=>document.hidden?suspend():refresh());
window.addEventListener('pagehide',()=>suspend());
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
