import {footstepGain} from './room-sound.js';

const speaker='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="snd-on" d="M15.5 9a5 5 0 0 1 0 6M18 5.5a9.5 9.5 0 0 1 0 13"/><path class="snd-off" d="m16 10 5 5m0-5-5 5"/></svg>';

export function mountSoundControls(stage,sound){
  const events=new AbortController(),{signal}=events;
  const toolbar=stage.querySelector('.top-controls');
  const panels=new Set();
  let current;
  // Unlock ahead of deck and shelf handlers, including keyboard navigation.
  function activate(e){if(e.isTrusted&&!e.repeat)sound.unlock()}
  for(const name of ['pointerdown','keydown','click'])document.addEventListener(name,activate,{capture:true,signal});
  document.addEventListener('visibilitychange',()=>sound.visibility(document.hidden),{signal});
  window.addEventListener('pagehide',()=>sound.visibility(true),{signal});
  window.addEventListener('pageshow',()=>sound.visibility(document.hidden),{signal});
  function dismiss(e){
    if(current&&!current.panel.contains(e.target)&&!current.toggle.contains(e.target))current.close();
  }
  for(const name of ['pointerdown','focusin','click'])document.addEventListener(name,dismiss,{capture:true,signal});
  window.addEventListener('keydown',e=>{
    if(!current)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();current.close(true);
    }else if(current.panel.contains(e.target))e.stopPropagation();
  },{capture:true,signal});
  function mount(host){
    const toggle=document.createElement('button'),panel=document.createElement('section');
    toggle.type='button';toggle.title='Room sound';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.setAttribute('aria-expanded','false');
    toggle.className='sound-toggle'+(host===toolbar?' glass square':'');
    toggle.innerHTML=speaker;
    panel.className='sound-panel';panel.hidden=true;
    panel.setAttribute('aria-label','Room sound settings');
    panel.innerHTML=`
      <div class="snd-head"><strong>Room sound</strong><button type="button" class="snd-close" aria-label="Close sound settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6 18 18M6 18 18 6"/></svg></button></div>
      <div class="snd-level"><button type="button" class="snd-mute">${speaker}</button>
      <input type="range" min="0" max="100" step="1" aria-label="Effects volume"><output></output></div>
      <label>Footsteps<input type="checkbox" name="steps"></label>
      <label>Vinyl crackle<input type="checkbox" name="vinyl"></label>
      <label class="snd-space">Spatial audio in Walk<input type="checkbox" name="spatial"></label>
      <label class="snd-reflect">Room reflections<input type="checkbox" name="reflections"></label>
      <p>Local files and offline radio follow your position in Walk. Mute silences effects and radio.${toolbar?' Spotify keeps its own output.':''}</p>`;
    host.insertBefore(toggle,host.querySelector('#expand'));
    toggle.after(panel);
    const mute=panel.querySelector('.snd-mute'),volume=panel.querySelector('[type=range]');
    const switches=panel.querySelectorAll('input[type=checkbox]');
    function close(refocus=false){
      panel.hidden=true;toggle.setAttribute('aria-expanded','false');
      if(current?.toggle===toggle)current=null;
      if(refocus)toggle.focus({preventScroll:true});
    }
    toggle.onclick=()=>{
      if(!panel.hidden)return close();
      current?.close();
      current={panel,toggle,close};panel.hidden=false;
      toggle.setAttribute('aria-expanded','true');
    };
    panel.querySelector('.snd-close').onclick=()=>close(true);
    mute.onclick=()=>{
      const mix=sound.mix;
      sound.configure({muted:!mix.muted&&mix.level>0,level:mix.level||45});
      sound.play('button');
    };
    volume.oninput=()=>sound.configure({level:+volume.value,muted:false});
    volume.onchange=()=>sound.play('button');
    for(const box of switches)box.onchange=()=>{
      sound.configure({[box.name]:box.checked});
      if(box.name==='steps'&&box.checked)sound.play('step','hands',footstepGain);
    };
    const unsubscribe=sound.subscribe(mix=>{
      const quiet=mix.muted||mix.level===0;
      for(const b of [toggle,mute])b.classList.toggle('snd-quiet',quiet);
      mute.title=quiet?'Unmute effects':'Mute effects';mute.setAttribute('aria-label',mute.title);
      volume.value=mix.level;volume.style.setProperty('--fill',mix.level+'%');
      panel.querySelector('output').textContent=quiet?'Off':mix.level+'%';
      for(const box of switches)box.checked=mix[box.name];
      panel.querySelector('[name=reflections]').disabled=!mix.spatial;
    });
    function detach(){close();unsubscribe();toggle.remove();panel.remove();panels.delete(detach)}
    panels.add(detach);
    return detach;
  }
  if(toolbar)mount(toolbar);
  return {mount,destroy(){events.abort();for(const detach of panels)detach()}};
}
