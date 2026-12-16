import {initialFixtures,lampOn} from './fixtures.js';
import {stations} from './broadcast.js';

// ERR owns the live players. Never fetch, embed or feed them into Web Audio.
const tartu=[
  ['Klassikaraadio','90.3','klassikaraadio'],
  ['Raadio 2','96.3','raadio2'],
  ['Vikerraadio','106.7','vikerraadio']
];

const art={
  turntable:'M2 5h20v14H2zM14 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M9.5 11v2M19 8v5l-3 3',
  stereo:'M2 5h20v14H2zM5 9h6v4H5zm15 3a3 3 0 1 1-6 0 3 3 0 1 1 6 0M17 9v2',
  sofa:'M4 10V7q0-3 3-3h10q3 0 3 3v3M5 18v2m14-2v2M6 14h12v-2a2 2 0 0 1 4 0v4q0 2-2 2H4q-2 0-2-2v-4a2 2 0 0 1 4 0Z',
  cabinet:'M3 4h18v14H3zM12 4v14M9 10v2m6-2v2M5 18v2m14-2v2',
  radio:'M3 7h18v12H3zM4 7l14-5M6 11h6m-6 3h6m7-1a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  workspace:'M2 12h20M4 13v7m16-7v7M6 4h12v5H6zM12 9v3',
  pc:'M3 4h18v12H3zM12 16v4m-5 0h10',
  tv:'M2 5h20v13H2zM7 18l-2 2m12-2 2 2M10 9l5 2.5L10 14z',
  bedroom:'M3 19V5m0 10h18v4m0-4v-3q0-3-3-3h-6v6M3 11h9M5 9V7h5v2',
  window:'M4 3h16v16H4zM2 21h20M12 3v16m-3-9v2',
  balcony:'M5 11V3h14v8M12 3v8M2 12h20M3 20h18M5 12v8m5-8v8m4-8v8m5-8v8',
  power:'M12 2v10M7 5a9 9 0 1 0 10 0',close:'M6 6l12 12M6 18 18 6'
};
const icon=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+art[key]+'"/></svg>';

export function mountExplore(stage,{walk,sound,change,hidden,hasStereo,quality,onDisplay}){
  const anchor=stage.querySelector('#overhead');
  if(!anchor||!walk)return;
  const abort=new AbortController(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const toggle=document.createElement('button'),panel=document.createElement('section');
  toggle.type='button';toggle.textContent='Explore';toggle.className='ex-toggle';
  toggle.setAttribute('aria-controls','ex-room');toggle.setAttribute('aria-expanded','false');
  anchor.parentElement.append(toggle);
  panel.id='ex-room';panel.className='sound-panel ex-room';panel.hidden=true;
  panel.setAttribute('aria-label','Explore the room');panel.setAttribute('role','dialog');
  panel.innerHTML=`
    <div class="snd-head"><strong>Explore the room</strong><button class="snd-close" aria-label="Close room controls">${icon('close')}</button></div>
    <div class="ex-visit">${Object.entries({sofa:'Sit down',window:'Window',cabinet:'Cabinets',radio:'Radio',bedroom:'Bedroom',workspace:'Office',pc:'Desk',tv:'TV',turntable:'Victrola',stereo:'Stereo'}).map(([id,label])=>
       '<button data-visit="'+id+'">'+icon(id)+'<span>'+label+'</span></button>').join('')}</div>
    <div class="ex-balcony">
      <button data-visit="balcony">${icon('balcony')}<span>Balcony</span></button>
      <label><span>Open door</span><input aria-label="Balcony door" type="checkbox" data-use="balcony"></label>
    </div>
    <a class="ex-ar" href="https://www.nigol.ee/plinth/ar/victrola" target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/></svg>
      View Victrola in AR</a>
    <label class="ex-quality">Quality<select data-quality autocomplete="off">
      <option value="auto">Auto</option><option value="performance">Performance</option><option value="detail">Detail</option>
    </select></label>
    <div class="ex-switches"><label>Desk lamp<input type="checkbox" data-use="lamp"></label><label>Ceiling lights<input type="checkbox" data-use="ceiling"></label>
    <label>Open window<input type="checkbox" data-use="window"></label></div>
    <div class="ex-wall"><div class="ex-doors"><span>Cabinet doors</span><button class="ex-shut">Close all</button></div>
    <div class="ex-pairs">${[2,1,0,3,4,5].map((id,i)=>'<button data-use="cabinet'+id+'" aria-label="Cabinet '+(i+1)+'">'+(i+1)+'</button>').join('')}</div>
    <div class="ex-radio">
      <div class="ex-glass"><div class="ex-tuning"><b>FM</b><span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108</span></div>
      <div class="ex-scale"><i></i></div><div class="ex-now" aria-live="polite"></div></div>
      <button class="ex-power" aria-label="Radio power">${icon('power')}</button>
    </div>
    <div class="ex-presets" role="group" aria-label="Offline presets">${stations.map(({name,fm},i)=>'<button data-fm="'+i+'" title="'+fm+' FM">'+name+'</button>').join('')}</div>
    <label class="ex-volume">Volume<input type="range" min="0" max="100" step="1" value="72" aria-label="Radio volume"><output>72%</output></label>
    <p class="ex-status" role="status"></p>
    <details class="ex-live"><summary>Tartu radio <span>Live on ERR</span></summary>
      ${tartu.map(([name,fm,path])=>'<a href="https://eestiraadio.err.ee/'+path+'" target="_blank" rel="noopener noreferrer" aria-label="'+name+', '+fm+' FM on ERR, opens in a new tab"><span>'+name+'</span><small>'+fm+' FM</small><span aria-hidden="true">↗</span></a>').join('')}
      <p>Opens ERR in a new tab. If live audio is unavailable, choose an offline preset above.</p>
    </details></div>`;
  stage.append(panel);
  const el=q=>panel.querySelector(q),all=q=>panel.querySelectorAll(q);
  for(const b of all('button'))b.type='button';
  const displays=all('[data-visit=pc],[data-visit=tv]');
  for(const b of displays){
    b.hidden=!onDisplay;
    b.setAttribute('aria-haspopup','dialog');
  }
  let state=initialFixtures,mode='dusk',index=0,volume=.72,playing=false,failed=false,frame=0;
  let doors=state.doors,vent=0,balcony=0,seat=false;
  const balconyDoor=el('[data-use=balcony]');
  const active=()=>state.station>=0;
  const light=()=>lampOn(state,mode==='sun'||mode==='golden');
  const power=el('.ex-power'),closeButton=el('.snd-close');
  function publish(patch){state={...state,...patch};change(state)}
  function refresh(){
    toggle.classList.toggle('ex-on',active());
    if(panel.hidden)return;
    const wall=hidden().includes('wall unit');
    el('.ex-wall').hidden=wall;
    el('[data-visit=stereo]').hidden=!hasStereo?.();
    for(const b of displays){
      b.disabled=!walk.canSit;
      b.title=b.disabled?'Finish handling the copy first':'';
    }
    el('[data-visit=sofa]').disabled=hidden().includes('sofa');
    el('[data-visit=sofa] span').textContent=seat?'Stand up':'Sit down';
    el('[data-visit=cabinet]').disabled=el('[data-visit=radio]').disabled=wall;
    el('[data-use=lamp]').checked=light();el('[data-use=ceiling]').checked=state.ceiling;
    el('[data-use=window]').checked=!!vent;
    el('[data-visit=balcony] span').textContent=walk.outside?'Go inside':'Balcony';
    balconyDoor.checked=!!balcony;balconyDoor.disabled=!walk.canSwing();
    balconyDoor.previousElementSibling.textContent=balconyDoor.disabled?'Step clear':'Open door';
    for(const b of all('.ex-pairs button'))b.setAttribute('aria-pressed',String(!!doors[+b.dataset.use.slice(7)]));
    el('.ex-shut').disabled=!doors.some(Boolean);
    const on=active(),tuned=stations[index];
    power.setAttribute('aria-pressed',String(on));power.disabled=playing;
    for(const b of all('[data-fm]')){
      b.setAttribute('aria-pressed',String(on&&+b.dataset.fm===index));b.disabled=playing;
    }
    el('.ex-radio').classList.toggle('ex-lit',on);
    el('.ex-scale i').style.left=((+tuned.fm-88)*5)+'%';
    el('.ex-now').textContent=on?tuned.fm+'  ·  '+tuned.genre:'Radio off';
    const status=el('.ex-status'),mix=sound.mix;
    status.textContent=playing?'Pause the player to listen to the radio.':failed?'Radio audio is unavailable in this browser.':
      on&&(mix.muted||!mix.level)?'Room sound is muted.':on&&!volume?'Radio volume is at zero.':on?'Original music · Simulated FM':'Choose an offline preset to listen here.';
  }
  function show(open,focus=false){
    panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(open){walk.releaseLook();refresh()}
    if(focus)(open?closeButton:toggle).focus({preventScroll:true});
  }
  function animate(){
    cancelAnimationFrame(frame);
    const start=performance.now(),from=state;
    const movingDoors=doors.some((d,i)=>d!==from.doors[i]),swing=balcony!==from.balcony;
    function tick(time){
      const t=reduced.matches?1:Math.max(0,Math.min(1,(time-start)/(swing?540:435))),u=t*t*(3-2*t);
      // Reserve the swing immediately, even before the next animation frame.
      const angle=t===1||!swing?balcony:Math.min(.999999,Math.max(.000001,from.balcony+(balcony-from.balcony)*u));
      publish({vent:from.vent+(vent-from.vent)*u,balcony:angle,doors:doors.map((d,i)=>from.doors[i]+(d-from.doors[i])*u)});
      if(t<1){
        // A stationary listener has no input frames to update clearance.
        if(movingDoors&&t>0)walk.sync('swing');
        frame=requestAnimationFrame(tick);
      }else{
        if(swing&&!balcony)sound.play('latch','balcony',.68);
        walk.sync();
      }
    }
    tick(start);
  }
  function tune(next){
    if(playing)next=-1;
    if(next>=0)index=next;
    failed=!sound.tune(next,volume)&&next>=0;
    publish({station:failed?-1:next});refresh();
  }
  function use(id){
    if(id==='radio'){show(true);power.focus();return}
    if(id==='sofa'){if(!walk.seated)walk.visit('sofa');return}
    sound.unlock();
    if(id==='balcony'){
      if(!walk.canSwing()){refresh();return}
      balcony=1-balcony;
      if(balcony)sound.play('latch','balcony',.64);
      sound.play('hinge','balcony',.62);animate();refresh();return;
    }
    if(id==='window')sound.play('latch','window',.7);
    else if(id==='shut'||id.startsWith('cabinet'))sound.play('hinge','hands',.84);
    else sound.play('button','hands',.62);
    if(id==='lamp')publish({lamp:!light()});
    else if(id==='ceiling')publish({ceiling:!state.ceiling});
    else if(id==='window'){vent=1-vent;animate()}
    else if(id.startsWith('cabinet')||id==='shut'){
      doors=doors.map((value,i)=>id==='shut'?0:i===+id.slice(7)?1-value:value);animate();
    }
    refresh();
  }
  toggle.onclick=()=>show(panel.hidden,true);
  closeButton.onclick=()=>show(false,true);
  el('[data-quality]').onchange=e=>quality(e.target.value);
  el('.ex-shut').onclick=()=>use('shut');
  for(const b of all('[data-use]'))b.onclick=()=>use(b.dataset.use);
  for(const b of all('[data-visit]'))b.onclick=()=>{
    const id=b.dataset.visit;
    if(id==='pc'||id==='tv'){show(false,true);onDisplay(id);return}
    show(false);
    if(id==='balcony'){
      sound.unlock();
      walk.visit(walk.outside?'doorway':'balcony');
      if(!balcony)use('balcony');
      return;
    }
    walk.visit(id==='sofa'&&seat?'stand':id);
  };
  power.onclick=()=>tune(active()?-1:index);
  const live=el('.ex-live');
  live.ontoggle=()=>{if(live.open&&!panel.hidden)panel.scrollTop=panel.scrollHeight};
  for(const a of all('.ex-live a'))a.onclick=()=>{if(active())tune(-1)};
  for(const b of all('[data-fm]'))b.onclick=()=>tune(+b.dataset.fm);
  el('input[type=range]').oninput=e=>{
    volume=+e.target.value/100;el('output').textContent=e.target.value+'%';
    if(active()){sound.tune(index,volume);refresh()}
  };
  const capture={capture:true,signal:abort.signal};
  for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
    if(!panel.hidden&&e.target!==toggle&&!panel.contains(e.target))show(false);
  },capture);
  window.addEventListener('keydown',e=>{
    if(!panel.hidden&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();show(false,true)}
  },capture);
  const unsubscribe=sound.subscribe(refresh);
  return {
    receiver(on){
      if(on&&(playing||hidden().includes('wall unit')))return false;
      if(on!==active())tune(on?index:-1);
      return active()===on;
    },
    use,get state(){return state},
    seated(value){if(value!==seat){seat=value;refresh()}},
    lighting(value){if(value!==mode){mode=value;publish({lamp:null});refresh()}},
    playing(value){if(value!==playing){playing=value;if(playing&&active())tune(-1);else refresh()}},
    sync(){
      if(active()&&hidden().includes('wall unit'))tune(-1);
      if(stage.classList.contains('bay-open'))show(false);
      refresh();
    },
    destroy(){unsubscribe();abort.abort();cancelAnimationFrame(frame);toggle.remove();panel.remove()}
  };
}
