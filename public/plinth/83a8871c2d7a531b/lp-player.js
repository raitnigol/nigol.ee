import {albumChoices,parseAlbum,localAlbum} from './lp-source.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const time=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');

// A single transient transport follows the physical desk reservation. The
// embedded display has no streaming provider, tokens or access to the owner.
export function mountLP(scene,{publish,provider,connect,onLocal,onControls,releaseLook}){
  const stage=scene.parentElement,ui=document.createElement('section');
  ui.className='lp-controls';ui.setAttribute('aria-label','Turntable');
  ui.innerHTML=`
    <div class="lp-caption"><b></b><small></small></div>
    <div class="lp-main">
      <button type="button" class="lp-move" aria-keyshortcuts="V"></button>
      <button type="button" class="lp-needle" aria-keyshortcuts="N"></button>
      <button type="button" class="lp-back">Re-sleeve</button>
    </div>
    <div class="lp-source">
      <select aria-label="Spotify album"></select>
      <div class="lp-links">
        <button type="button" class="lp-connect">Connect Spotify</button>
        <button type="button" class="lp-file">Choose audio</button>
        <input hidden type="file" accept="audio/*,.flac,.m4a,.mp3,.ogg,.wav" multiple>
        <button type="button" class="lp-retry">Search again</button>
        <button type="button" class="lp-manual">Use album link</button>
        <a target="_blank" rel="noopener noreferrer">Open Spotify</a>
      </div>
      <div class="lp-link"><input type="url" aria-label="Spotify album link" placeholder="Spotify album link"><button type="button">Use link</button></div>
      <div class="lp-track">
        <span></span><input type="range" min="0" max="1000" value="0" aria-label="Local audio position">
        <div class="lp-mix">
          <button type="button" class="lp-prev" aria-label="Previous file" title="Previous file"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h2v12H2zm12 0v12L5 8z"/></svg></button>
          <button type="button" class="lp-next" aria-label="Next file" title="Next file"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12 2h2v12h-2zM2 2v12l9-6z"/></svg></button>
          <label>Volume <input type="range" min="0" max="100" value="72" aria-label="Local audio volume"></label>
        </div>
      </div>
      <p class="lp-info" role="status"></p>
    </div>
    <p class="lp-error" role="alert"></p>`;
  const el=q=>ui.querySelector(q);
  const primary=el('.lp-move'),needle=el('.lp-needle'),back=el('.lp-back'),pick=el('select');
  const files=el('[type=file]'),url=el('[type=url]'),scrub=el('[type=range]');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),events=new AbortController();
  const on=(node,k,fn)=>node.addEventListener(k,fn,{signal:events.signal});
  const volume=el('.lp-mix input'),prev=el('.lp-prev'),next=el('.lp-next');
  let ref,item=null,bay,walk=false,near=false,position=0,phase=0,flight=0,busy=false;
  let life,query,searching=false,manual=false,choices=[],selected='',started=false;
  let local=null,view=null,remote={},silent=false,error='',liftedAt=0,progress=0;
  let moveEnd=null,afterCommand=null,lastControls='',wasDown=false;
  const connected=()=>!!provider&&remote.connected;
  const active=()=>!!item&&(phase!==0||!!flight);
  const same=()=>!!selected&&remote.track?.albumId===selected&&started;
  const playing=()=>!!(view?.playing||silent||(same()&&remote.playing));
  const top=()=>bay?.focus==='desk';
  function paint(){
    if(!item||(!active()&&remote.playing)){publish(null);return}
    const track=view?.track?.id||(same()?remote.track.id:'')||item.id;
    publish({item,position,playing:playing(),track,progress:view?.track?.durationMs?
      clamp(view.positionMs/view.track.durationMs):same()?progress:0});
  }
  function relocate(){
    const available=!!item&&(!bay.focus||top())&&(!walk||near||active()||top());
    ui.hidden=!available;
    const target=available&&(top()?stage.querySelector('.bs-detail'):walk?stage.querySelector('.walk-copy'):stage);
    if(!target){ui.remove();return}
    ui.inert=false;
    if(target!==ui.parentElement){
      if(top())target.insertBefore(ui,target.querySelector('.bs-data'));
      else target.append(ui);
    }
  }
  const ready=()=>phase===2&&!flight;
  const controls=()=>!active()||ready()&&!!(local||same());
  function render(){
    if(wasDown&&!playing())liftedAt=performance.now();
    wasDown=playing();
    const flags=[active(),ready(),controls(),wasDown].join(':');
    if(onControls&&flags!==lastControls){lastControls=flags;onControls()}
    stage.classList.toggle('lp-out',active());
    relocate();
    if(!item)return;
    const down=playing(),loaded=phase===2,lock=!!flight||busy;
    const account=connected(),waiting=account&&!same()&&remote.playing;
    const status=flight?'Moving record…':phase===0?'On the stand':phase===1?'Out of sleeve':
      down?'Needle down':'On the platter';
    text(el('b'),item.title);text(el('small'),status);
    text(primary,flight?'Moving…':waiting?'Pause Spotify':phase===0?'Slide out LP':phase===1?'Place on platter':'Re-sleeve');
    primary.hidden=loaded&&down;
    primary.disabled=lock;
    needle.hidden=!loaded||!!flight;
    text(needle,busy?'Waiting…':down?'Lift needle':'Lower needle');
    needle.disabled=lock||(!down&&account&&(waiting||!local&&(!selected||searching)));
    back.hidden=phase!==1||lock;
    el('.lp-source').hidden=!active()||!!flight;
    el('.lp-connect').hidden=!provider||!!local||down;el('.lp-connect').disabled=lock;
    text(el('.lp-connect'),account?'Spotify output':'Connect Spotify');
    el('.lp-file').hidden=down||waiting;el('.lp-file').disabled=lock;
    text(el('.lp-file'),view?'Change files':'Choose audio');
    pick.hidden=!!local||!account||!choices.length;pick.disabled=lock||down;
    el('.lp-retry').hidden=!!local||!account||searching||!!choices.length;
    el('.lp-manual').hidden=!!local||!account||down;
    text(el('.lp-manual'),manual?'Cancel link':'Use album link');
    el('.lp-link').hidden=!!local||!account||!manual||down;
    el('a').hidden=!!local||!account||!selected;
    if(selected)el('a').href='https://open.spotify.com/album/'+selected;
    else el('a').removeAttribute('href');
    el('.lp-track').hidden=!view;
    if(view){
      text(el('.lp-track span'),(view.count>1?(view.index+1)+' / '+view.count+' · ':'')+view.track.title+' · '+time(view.positionMs));
      scrub.disabled=!view.canSeek;
      prev.disabled=!view.canPrevious||lock;next.disabled=!view.canNext||lock;
      prev.hidden=next.hidden=view.count<2;
      volume.value=Math.round(view.volume*100);
      scrub.value=Math.round(1000*clamp(view.positionMs/(view.track.durationMs||1)));
    }
    const message=view&&waiting?'Pause Spotify before resuming local audio.':view?'Local playback · Files stay on this device':silent?'Spinning without audio':
      account?(searching?'Looking up this album…':waiting?'Pause the current track to switch records.':
      !selected?(choices.length?'Choose a matching Spotify release.':'No release selected. Paste a Spotify album link.'):
      (remote.deviceName||'Spotify')+' · '+(down?'Playing':started?'Paused':'Ready')):
      'Choose music for this LP or lower the needle for a silent spin.';
    text(el('.lp-info'),message);
    text(el('.lp-error'),error);el('.lp-error').hidden=!error;
  }
  function fail(e){error=e?.message||'Playback unavailable.';render()}
  function refresh(){paint();render()}
  function clearLocal(){
    if(!local)return;
    local.destroy();local=null;view=null;onLocal?.(null);
  }
  function clearSource(){
    query?.abort();query=null;searching=manual=started=silent=busy=false;
    choices=[];selected=error=url.value=files.value='';pick.replaceChildren();
    clearLocal();
  }
  function reset(){
    life?.abort();cancelAnimationFrame(flight);flight=position=phase=0;
    moveEnd=afterCommand=null;ref=undefined;item=null;clearSource();refresh();
  }
  async function search(link){
    if(!item||!connected()||playing())return;
    if(link===null)return fail(Error('Paste an open.spotify.com album link.'));
    query?.abort();
    const ctrl=query=new AbortController();
    searching=true;error='';render();
    try{
      const data=link?[await provider().lookupAlbum(link,ctrl.signal)]:
        await provider().findAlbums(item.artist,item.title,ctrl.signal);
      if(ctrl.signal.aborted)return;
      const result=albumChoices(item,data);
      choices=result.choices;selected=link?(choices.find(a=>a.id===link)?.id||''):result.selected;
      started=false;
      pick.replaceChildren(new Option('Choose Spotify release',''),...choices.map(x=>new Option(x.description,x.id)));
      pick.value=selected;
      if(link&&!selected)throw Error('This album is unavailable.');
      manual=false;url.value='';
    }catch(e){if(!ctrl.signal.aborted)error=e.message}
    finally{if(!ctrl.signal.aborted){searching=false;render()}}
  }
  function move(to,done){
    if(!item||busy||flight||playing())return;
    error='';moveEnd=done;
    const from=phase,wait=Math.max(0,liftedAt+780-performance.now());
    const duration=Math.abs(to-from)*(to<from?875:1080);
    const start=performance.now()+wait;
    function tick(now){
      const t=reduce.matches?1:clamp((now-start)/duration);
      position=from+(to-from)*t;
      if(t<1){flight=requestAnimationFrame(tick);paint();return}
      flight=0;phase=position=to;
      const callback=moveEnd;moveEnd=null;
      if(!phase)clearSource();
      refresh();callback?.();
    }
    flight=requestAnimationFrame(tick);
    if(from===0&&connected())void search();
    refresh();
  }
  async function command(fn,done){
    if(!item||busy||flight)return;
    const token=life;
    error='';busy=true;render();
    try{
      await fn();
      if(token.signal.aborted)return;
      busy=false;refresh();done?.();
      if(afterCommand&&!flight){const callback=afterCommand;afterCommand=null;release(callback)}
    }catch(e){if(!token.signal.aborted){busy=false;afterCommand=null;fail(e)}}
  }
  function advance(){
    if(!item||flight||busy||playing())return;
    if(connected()&&remote.playing)return command(()=>provider().pause());
    move(phase===2?0:phase+1);
  }
  function toggle(done){
    if(!item||phase!==2||flight||busy)return;
    const down=playing();
    if(!down&&connected()&&(remote.playing||!local&&(!selected||searching))){
      fail(Error('Select a release and pause other playback first.'));return;
    }
    return command(async()=>{
      if(down)liftedAt=performance.now();
      if(local)return down?local.pause():local.play();
      if(silent||!connected()){silent=!down;return}
      if(!remote.canControl){releaseLook();connect();return}
      if(same())return provider().setAlbumPlaying(selected,!down,life.signal);
      // The first drop starts the selected album. Never resume the last
      // unrelated Spotify context as a fallback for a failed command.
      const current=life;
      await provider().playAlbum(selected,current.signal);
      if(!current.signal.aborted)started=true;
    },done);
  }
  function release(done){
    if(!active()){done();return}
    if(flight){moveEnd??=()=>release(done);return}
    if(busy){afterCommand??=done;return}
    if(playing())return toggle(()=>move(0,done));
    move(0,done);
  }
  on(primary,'click',advance);on(needle,'click',()=>toggle());
  on(back,'click',()=>move(0));
  on(el('.lp-connect'),'click',()=>{releaseLook();connect?.()});
  on(el('.lp-file'),'click',()=>{releaseLook();files.click()});
  on(files,'change',()=>{
    if(!files.files.length||!item||!active()||remote.playing||playing())return;
    // FileList is live. Resetting the chooser in clearSource empties it.
    const chosen=Array.from(files.files);
    clearSource();
    try{
      local=localAlbum(()=>item,chosen,s=>{view=s;onLocal?.(s);refresh()},fail);
      local.load();
    }catch{clearLocal();fail(Error('Could not open this audio selection. Try another file.'))}
  });
  on(prev,'click',()=>command(()=>local.previous()));
  on(next,'click',()=>command(()=>local.next()));
  on(volume,'input',()=>local?.setVolume(+volume.value/100));
  on(scrub,'input',()=>{if(view)local.seek(scrub.value/1000*view.track.durationMs)});
  on(el('.lp-retry'),'click',()=>search());
  on(el('.lp-manual'),'click',()=>{manual=!manual;render();if(manual)url.focus()});
  on(el('.lp-link button'),'click',()=>search(parseAlbum(url.value)));
  on(url,'keydown',e=>{if(e.key==='Enter'){e.preventDefault();search(parseAlbum(url.value))}});
  on(pick,'change',()=>{pick.blur();selected=choices.find(a=>a.id===pick.value)?.id||'';started=false;error='';refresh()});
  document.addEventListener('keydown',e=>{
    if(!item||ui.hidden||!['KeyN','KeyV'].includes(e.code)||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||
      e.isComposing||e.target.closest('input:not([type=range]),textarea,select,dialog,[role=dialog],[contenteditable]')||document.querySelector('dialog[open]'))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(e.code==='KeyV')advance();else toggle();
  },{capture:true,signal:events.signal});
  return {
    active,release,toggle,
    get local(){return local},
    get ready(){return ready()},
    get controls(){return controls()},
    get playing(){return playing()},
    get id(){return item?.id},
    resume(){
      // A login redirect must never start music. Only the exact public LP
      // confirmed by the freshly loaded shelf can come back to this desk.
      if(item&&connected()&&!active()&&!remote.playing){
        phase=position=2;refresh();void search();
      }
    },
    sync(state){
      bay=state;
      const part=state?.collection?.lookup.get(state.deskId);
      const next=part?.item.format==='vinyl'?part.item:null;
      if(ref&&state?.waitingFor===ref){
        item=null;text(el('b'),'');local?.refresh();refresh();return;
      }
      const restored=!item&&ref&&next?.id===ref;
      if(next?.id!==ref){
        reset();ref=next?.id;life=new AbortController();
      }
      item=next;
      if(restored)local?.refresh();
      if(item)refresh();else relocate();
    },
    location(walking,close){
      if(walk===walking&&near===close)return;
      walk=walking;near=close;relocate();
    },
    remote(s){
      const was=connected();remote=s;
      if(was&&!connected()&&!local)clearSource();
      if(local&&remote.playing){local.pause();error='Spotify playback is active.'}
      if(!item)return;
      if(connected()&&!was&&active()){clearLocal();silent=false;void search()}
      if(started&&!s.pending&&s.track?.albumId!==selected)started=false;
      refresh();
    },
    progress(n){progress=n;if(same()&&active())paint()},
    destroy(){events.abort();reset();ui.remove()}
  };
}
