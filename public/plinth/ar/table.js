import {phoneAction,url} from './launch.js';
const $=q=>document.querySelector(q);
const still=$('#still'),stage=$('.stage'),spin=$('#spin'),tip=$('#tip');
const angles={main:'33deg 71deg 92%',side:'97deg 77deg 92%',top:'0deg 24deg 92%'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let selected='main',model,live=false;
function phone(){
  let quickLook=false;
  try{quickLook=document.createElement('a').relList.supports('ar')}catch{}
  const {mode,href,text}=phoneAction({userAgent:navigator.userAgent,maxTouchPoints:navigator.maxTouchPoints,
    quickLook,fallback:location.hash==='#preview'});
  $('.phone').hidden=mode!=='qr';
  $('.help').hidden=mode!=='help';
  $('.launch').hidden=!href;
  if(href){
    const place=$('#place');
    if(mode==='apple')place.rel='ar';
    place.href=href;
    $('#instructions').textContent='Point your phone at a clear, well-lit table. '+
      (mode==='apple'?'Choose AR in Quick Look.':'If AR is unavailable, Scene Viewer may open in 3D.');
  }else if(text)$('.help p').textContent=text;
}
phone();
window.addEventListener('hashchange',phone);
for(const button of document.querySelectorAll('.copy')){
  button.hidden=false;
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(url);
      $('#feedback').textContent='Link copied.';
    }catch{
      const field=$('#url');field.hidden=false;field.focus();field.select();
      $('#feedback').textContent='Copy the selected link.';
    }
  };
}
function rotate(on){
  if(model)model.autoRotate=on;
  spin.setAttribute('aria-pressed',String(on));
}
function mark(view){
  for(const button of document.querySelectorAll('[data-view]'))
    button.setAttribute('aria-pressed',String(button.dataset.view===view));
}
function show(view){
  selected=view;mark(view);rotate(false);
  still.src='./victrola'+(view==='main'?'':'-'+view)+'.webp';
  still.alt='Victrola gramophone, '+(view==='main'?'three-quarter':view)+' view';
  if(!live)return;
  model.resetTurntableRotation();
  model.cameraOrbit=angles[view];
  model.cameraTarget='auto auto auto';
  model.fieldOfView='29deg';
  if(reduced.matches)model.jumpCameraToGoal();
}
$('.controls').hidden=false;
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>show(button.dataset.view);
spin.onclick=()=>{rotate(!model.autoRotate);mark(null)};
function fallback(){
  live=false;
  stage.classList.remove('live');
  spin.hidden=true;rotate(false);
  model?.remove();model=null;
  tip.textContent='Select a view below';
  mark(selected);
}
async function preview(){
  // The phone links and the three Cycles stills work without a WebGL context.
  if(!window.WebGL2RenderingContext)return fallback();
  const context=document.createElement('canvas').getContext('webgl2');
  if(!context)return fallback();
  context.getExtension('WEBGL_lose_context')?.loseContext();
  tip.textContent='Loading 3D view…';
  await import('./viewer-4.4.0.js');
  const viewer=model=document.createElement('model-viewer');
  viewer.alt='Victrola gramophone. Drag or use arrow keys to rotate.';
  for(const [attr,value] of Object.entries({
      'camera-controls':'','disable-pan':'','shadow-intensity':'.85','shadow-softness':'.8',
      'camera-orbit':angles[selected],'field-of-view':'29deg','interaction-prompt':'none',
      'auto-rotate-delay':'0','rotation-per-second':'20deg','loading':'eager',
      'environment-image':'neutral','exposure':'1.08','touch-action':'pan-y',
      'interpolation-decay':reduced.matches?'0':'65'
  }))viewer.setAttribute(attr,value);
  const timeout=setTimeout(()=>{if(!live&&model===viewer)fallback()},18000);
  viewer.addEventListener('error',()=>{clearTimeout(timeout);if(model===viewer)fallback()});
  viewer.addEventListener('load',()=>{
    clearTimeout(timeout);
    if(model!==viewer)return;
    live=true;show(selected);
    stage.classList.add('live');
    spin.hidden=false;
    tip.textContent=matchMedia('(pointer:coarse)').matches?'Drag to turn · Pinch to zoom':'Drag to turn · Scroll to zoom';
  },{once:true});
  viewer.addEventListener('camera-change',e=>{
    if(e.detail.source==='user-interaction'){rotate(false);mark(null)}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)rotate(false)});
  viewer.src='./victrola.glb';
  $('#mount').append(viewer);
}
preview().catch(fallback);
