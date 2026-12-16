import {readWeather,weatherKinds} from './atmosphere.js';
import {followTartu,tartuSky} from './tartu.js';

const key='plinth.weather.v1';
const names={clear:'Clear',overcast:'Overcast',rain:'Rain',snow:'Snow'};
const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 18.5h10a3.7 3.7 0 1 0-1.1-7.2A5.2 5.2 0 0 0 6 11a3.8 3.8 0 0 0 1.5 7.5Z"/><path d="M11 5.2a4 4 0 0 1 7 3M15 1.7v1m5.3 1-1 1m3 4H21"/></svg>';

// Miniature rooflines echo the stepped skyline opposite the listening room.
function skyline(mode){
  const wet=mode==='rain',snow=mode==='snow',sun=mode==='clear';
  let s=sun?'<circle cx="92" cy="17" r="13" fill="#ffdda5" opacity=".26"/><circle cx="92" cy="17" r="9" fill="#fff1bc"/>':
    '<path d="M-1 17Q5 9 23 10T58 7T94 10T126 2V0H-1Z" fill="#142134" opacity=".24"/><path d="M-1 23Q12 15 37 19T75 16T126 11V0H-1Z" fill="#34404f" opacity=".22"/>';
  for(const [x,y,w,alpha] of [[48,34,80,.53],[0,19,29,.83],[29,24,24,.88],[53,29,25,.91],[84,38,44,1]]){
    s+='<g transform="translate('+x+' '+y+')" opacity="'+alpha+'"><path fill="#202327" d="M0 0h'+w+'v34H0zM5 0v-3h8v3Z"/>';
    if(snow)s+='<path stroke="#f8fafc" stroke-width="1.7" d="M0 0h'+w+'"/>';
    for(let i=0;i<Math.floor(w/6)*3;i++){
      const n=(x*31+i*481)%113;
      s+='<rect x="'+(3+i%4*6)+'" y="'+(3+Math.floor(i/4)*6)+'" width="3" height="3" fill="'+(n<40?'#ffd090':'#798384')+'" opacity="'+(n<40?1:.42)+'"/>';
    }
    s+='</g>';
  }
  if(wet||snow)for(let i=0;i<46;i++){
    const x=(i*41+5)%125,y=(i*17+i*i*3)%47;
    s+=wet?'<path d="M'+x+' '+y+'l-3 7" stroke="#d4e5f4" stroke-width=".8" opacity=".6"/>':
      '<circle cx="'+x+'" cy="'+y+'" r="'+(.6+(i%4)*.3)+'" fill="white" opacity=".9"/>';
  }
  return '<svg viewBox="0 0 124 48" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+s+'</svg>';
}

export function mountWeatherControls(stage,change,setLight,privatePreview=false){
  const events=new AbortController(),{signal}=events;
  const toolbar=stage.querySelector('.top-controls'),panels=new Set();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let raw,current,lighting,service,sky,reading,failed,busy,weather;
  try{raw=JSON.parse(localStorage.getItem(key))}catch{}
  let prefs=readWeather(raw),following=!privatePreview&&raw?.tartu===true;
  let manual=following&&['sun','golden','dusk','afterhours'].includes(raw.light)?raw.light:'dusk';
  function refresh(){for(const panel of panels)panel.refresh()}
  function save(){
    try{localStorage.setItem(key,JSON.stringify({...prefs,...(following?{tartu:true,light:manual}:{})}))}catch{}
  }
  function apply(){
    lighting=following?sky.lighting:manual;
    setLight(lighting);
    const next=following?{...prefs,...reading?.weather,season:sky.season}:prefs;
    // Keep the baked lighting direction. Scale its strength with the low
    // winter sun, in small steps so the static scene can stay cached.
    if(following&&reading&&next.kind==='clear'){
      const height=Math.max(0,Math.sin(sky.altitude*Math.PI/180));
      next.sun*=Math.min(1,.48+Math.round(16*height)/20);
    }
    // The clock ticks every minute. Only a change to the actual sky needs
    // to invalidate the renderer or adjust the weather audio.
    if(!weather||next.cover!==weather.cover||next.season!==weather.season||Object.keys(next).some(k=>next[k]!==weather[k])){
      weather=next;change(next);
    }
    refresh();
  }
  function start(){
    sky=tartuSky(Date.now());reading=null;failed=false;busy=true;
    service=followTartu((local,data,error,loading)=>{
      sky=local;reading=data;failed=error;busy=loading;apply();
    });
    if(document.hidden)apply();
  }
  function stop(){
    service?.stop();service=null;following=false;
  }
  function update(patch){
    if(patch.kind)stop();
    prefs=readWeather({...prefs,...patch});
    save();apply();
  }
  function dismiss(e){
    if(current&&!current.panel.contains(e.target)&&!current.toggle.contains(e.target))current.close();
  }
  for(const event of ['pointerdown','focusin','click'])document.addEventListener(event,dismiss,{capture:true,signal});
  reduced.addEventListener?.('change',refresh,{signal});
  window.addEventListener('keydown',e=>{
    if(!current)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();current.close(true)}
    else if(current.panel.contains(e.target))e.stopPropagation();
  },{capture:true,signal});
  function mount(host){
    const toggle=document.createElement('button'),panel=document.createElement('section');
    toggle.type='button';toggle.className='sound-toggle weather-toggle'+(host===toolbar?' glass square':'');
    toggle.setAttribute('aria-label','Weather');toggle.setAttribute('aria-expanded','false');
    toggle.innerHTML=icon;
    panel.className='sound-panel weather-panel';panel.hidden=true;
    panel.setAttribute('aria-label','Weather settings');
    const shelf=host.closest('.bs');
    panel.innerHTML=`
      <div class="snd-head"><strong>Weather</strong><button type="button" class="snd-close" aria-label="Close weather settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 6 18 18M6 18 18 6"/></svg></button></div>
      ${privatePreview?'':`<div class="tartu">
        <label><span>Follow Tartu <time class="tartu-time"></time></span><input type="checkbox" name="tartu"></label>
        <div class="tartu-status" role="status"></div>
        <div class="tartu-credit"><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Weather by Open-Meteo</a><button type="button" class="tartu-retry">Retry</button></div>
      </div>`}
      <div class="weather-grid" role="group" aria-label="Sky">
        ${weatherKinds.map(mode=>'<button type="button" data-weather="'+mode+'">'+skyline(mode)+'<span>'+names[mode]+'</span></button>').join('')}
      </div>
      <div class="weather-amount"><div><span></span><output></output></div><input type="range" min="0" max="100" step="1"></div>
      <label class="rain-audio">Rain sound<input type="checkbox" name="rainSound"></label>
      <label><span>Room motion</span><input type="checkbox" name="motion"></label>
      ${shelf?'<button class="weather-room" type="button">View room <span aria-hidden="true">→</span></button>':''}`;
    host.insertBefore(toggle,host.querySelector('.sound-toggle'));toggle.after(panel);
    const buttons=panel.querySelectorAll('[data-weather]'),motion=panel.querySelector('[name=motion]');
    const sound=panel.querySelector('[name=rainSound]'),amount=panel.querySelector('.weather-amount');
    const slider=amount.querySelector('input'),room=panel.querySelector('.weather-room');
    const follow=panel.querySelector('[name=tartu]'),retry=panel.querySelector('.tartu-retry');
    if(follow){
      follow.onchange=()=>{
        if(follow.checked){following=true;start()}
        else{stop();apply()}
        save();
      };
      retry.onclick=()=>service?.retry();
    }
    function close(refocus=false){
      panel.hidden=true;toggle.setAttribute('aria-expanded','false');
      if(current===view)current=null;
      if(refocus)toggle.focus({preventScroll:true});
    }
    function render(){
      const {kind}=weather;
      toggle.title=(following?'Tartu · '+sky.time:'Weather')+' · '+names[kind];
      toggle.classList.toggle('has-weather',following||kind!=='clear');
      if(follow){
        follow.checked=following;
        const status=panel.querySelector('.tartu-status'),time=panel.querySelector('.tartu-time');
        time.textContent=following?sky.time:'';
        retry.hidden=!following||!failed;retry.disabled=busy;
        if(following){
          const season=sky.season[0].toUpperCase()+sky.season.slice(1);
          const summary=reading?reading.label+' · '+reading.temp+' °C'+(failed?' · Last update '+tartuSky(reading.time).time:''):
            busy?'Checking weather…':'Weather unavailable · Manual sky';
          const text=season+' · '+summary;
          if(status.textContent!==text)status.textContent=text;
        }else status.textContent='Local daylight, seasons and weather';
      }
      for(const b of buttons)b.setAttribute('aria-pressed',String(kind===b.dataset.weather));
      sound.checked=prefs.rainSound;sound.parentElement.hidden=kind!=='rain';
      motion.disabled=reduced.matches;motion.checked=prefs.motion&&!motion.disabled;
      motion.previousElementSibling.textContent=motion.disabled?'Reduced motion is on':'Room motion';
      const sun=kind==='clear';
      amount.hidden=following||kind==='overcast'||(sun&&lighting!=='sun'&&lighting!=='golden');
      const field=sun?'Sun strength':kind==='snow'?'Snowfall':'Rainfall';
      amount.querySelector('span').textContent=field;slider.setAttribute('aria-label',field);
      slider.value=Math.round(100*(sun?prefs.sun:prefs.amount));
      slider.style.setProperty('--fill',slider.value+'%');
      amount.querySelector('output').textContent=slider.value+'%';
      if(room)room.hidden=shelf.dataset.view==='room'||shelf.dataset.view==='walk';
    }
    toggle.onclick=()=>{
      if(!panel.hidden)return close();
      current?.close();current=view;render();panel.hidden=false;toggle.setAttribute('aria-expanded','true');
    };
    panel.querySelector('.snd-close').onclick=()=>close(true);
    for(const b of buttons)b.onclick=()=>update({kind:b.dataset.weather});
    for(const input of [sound,motion])input.onchange=()=>update({[input.name]:input.checked});
    slider.oninput=()=>update({[prefs.kind==='clear'?'sun':'amount']:+slider.value/100});
    if(room)room.onclick=()=>{close();shelf.querySelector('[data-go=room]')?.click()};
    function detach(){close();toggle.remove();panel.remove();panels.delete(view)}
    const view={toggle,panel,close,refresh:render,detach};
    panels.add(view);render();return detach;
  }
  if(following)start();else apply();
  if(toolbar)mount(toolbar);
  return {mount,lighting(value,manualChange=true){
    manual=value;
    if(following&&manualChange){stop();save()}
    apply();
  },destroy(){stop();events.abort();for(const p of panels)p.detach()}};
}
