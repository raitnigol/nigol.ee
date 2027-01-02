import {selectMedium,mediaCount} from './packaging.js';
import {inspectDisc} from './disc-view.js';
import {gripSeat} from './disc-handling.js';
import {cdHit,cdLayout,cdPose} from './cd-motion.js';
import {projectPoint,deskRig} from './bay-layout.js';
import {mm} from './dimensions.js';
import {albumChoices,parseAlbum,localAlbum} from './lp-source.js';

const deckPrint=(item,k)=>k==='disc'||k==='disc2'||item.format==='vinyl'&&/^label[A-D]$/.test(k)||item.kind==='digipak'&&(k==='insideLeft'||k==='insideRight');
const clamp=x=>Math.min(1,Math.max(0,x));
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const time=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');

// A single transient transport follows the physical desk reservation. The
// embedded display has no streaming provider, tokens or access to the owner.
export function mountLP(scene,{sound,lighting,publish,stereo,pressKey,provider,connect,onLocal,onControls,releaseLook}){
  const stage=scene.parentElement,ui=document.createElement('section');
  ui.className='lp-controls';ui.setAttribute('aria-label','Turntable');
  ui.innerHTML=`
    <div class="lp-caption"><b></b><small></small></div>
    <div class="lp-main">
      <button type="button" class="lp-move" aria-keyshortcuts="V"></button>
      <button type="button" class="lp-needle" aria-keyshortcuts="N"></button>
      <button type="button" class="lp-switch" hidden></button>
      <button type="button" class="lp-study" aria-haspopup="dialog" hidden>Inspect disc</button>
      <button type="button" class="lp-back">Re-sleeve</button>
    </div>
    <p class="lp-guide" hidden></p>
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
      <button type="button" class="lp-restore" hidden></button>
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
  let primed=null,printing=null,original=null,printError=false;
  let paired=null,choice=null,grip=null;
  const moving=()=>!!grip||!!flight;
  const mediumFor=id=>choice?.id===id?choice.n:1;
  const switchDisc=el('.lp-switch'),study=el('.lp-study'),guide=el('.lp-guide');
  let closeDisc,reading;
  let demoCue=0,demoTime=0,demoStart=0,timer=0;
  const cd=()=>item?.format==='cd';
  const end=()=>cd()?3:2;
  const connected=()=>!!provider&&remote.connected;
  const active=()=>!!item&&(phase!==0||moving());
  const same=()=>!!selected&&remote.track?.albumId===selected&&started;
  const playing=()=>!!(view?.playing||silent||(same()&&remote.playing));
  const top=()=>bay?.focus==='desk';
  function demo(run=false,reset=false){
    if(timer){clearInterval(timer);timer=0;demoTime+=performance.now()-demoStart}
    if(reset)demoCue=demoTime=0;
    silent=run;
    if(run&&cd()){demoStart=performance.now();timer=setInterval(paint,1000)}
  }
  function paint(){
    if(!item||(!cd()&&!active()&&remote.playing)){publish(null);return}
    const track=view?.track?.id||(same()?remote.track.id:'')||item.id;
    const elapsed=view?.positionMs??(same()?progress*remote.track.durationMs:
      demoTime+(timer?performance.now()-demoStart:0));
    const number=view?view.index+1:same()?remote.track.trackNumber:1;
    const book=reading?.source===item?reading:null;
    publish({item:book?.carrier||item,book:book&&{lid:book.lid,slide:book.slide,away:book.away},position,awaitingPrint:!!printing||printError,playing:playing(),track,number,seconds:elapsed/1000,progress:view?.track?.durationMs?
      clamp(view.positionMs/view.track.durationMs):same()?progress:demoCue});
  }
  function relocate(){
    const available=!!item&&(!bay.focus||top())&&(!walk||near||active()||top());
    ui.hidden=!available;
    const target=available&&(top()?stage.querySelector('.bs-detail'):walk?stage.querySelector('.walk-copy'):stage);
    if(!target){ui.remove();return}
    ui.inert=false;
    if(target!==ui.parentElement){
      if(top())target.insertBefore(ui,target.querySelector('.bs-direct'));
      else target.append(ui);
    }
  }
  const ready=()=>phase===end()&&!moving()&&!printing&&!printError;
  const controls=()=>!active()||ready()&&!!(local||same());
  const restore=el('.lp-restore');
  let amp;
  function warning(){
    const issue=!amp||!item||!view?'':!amp.power?'Amplifier off':!amp.level?'Amplifier muted':
      amp.source!==item.format?'Other input selected':'';
    restore.hidden=!issue;
    if(issue)text(restore,issue+' · Restore sound');
  }
  const offAmp=stereo?.subscribe(s=>{amp=s;warning()});
  on(restore,'click',()=>{if(item&&view)stereo?.restore(item.format)});
  function render(){
    warning();
    if(wasDown&&!playing())liftedAt=performance.now();
    wasDown=playing();
    const flags=[cd(),active(),ready(),controls(),wasDown].join(':');
    if(onControls&&flags!==lastControls){lastControls=flags;onControls()}
    stage.classList.toggle('lp-out',active());
    relocate();
    if(!item)return;
    const disc=cd(),down=playing(),loaded=phase===end(),lock=moving()||busy||!!printing;
    ui.setAttribute('aria-label',disc?'CD player':'Turntable');
    const account=connected(),waiting=account&&!same()&&remote.playing;
    const status=disc?(printError?'Artwork unavailable':printing?'Loading artwork…':moving()?'Moving…':phase===0?'On CD player':
      phase===1?'Case open':phase===2?'CD on tray':down?'Playing':'CD loaded'):moving()?'Moving record…':phase===0?'On the stand':phase===1?'Out of sleeve':
      down?'Needle down':'On the platter';
    text(el('b'),item.title);const twin=mediaCount(item)===2,unit=disc?'CD ':'LP ';
    text(el('small'),(twin?unit+item.medium+' · ':'')+status);
    switchDisc.hidden=!twin||!!phase&&!(disc&&phase===1);
    switchDisc.disabled=lock||printError||down;
    study.hidden=lock||down||printError||phase===0||disc&&loaded;
    guide.hidden=!top()||down||waiting||printError||!!printing||!!flight||disc&&(phase===0||loaded);
    text(guide,grip?'Release to settle · Esc to cancel':disc?
      (phase===1?'Drag the CD onto the tray':'Drag the CD back to its case'):
      ['Drag the sleeve to the right','Drag to the platter or back to the sleeve',canGrabArm()?'Drag the tonearm to cue or the LP left to lift it':'Drag the LP to the left to lift it'][phase]);
    if(twin)text(switchDisc,'Use '+unit+(item.medium===2?'1':'2'));
    text(primary,printing?'Loading…':printError?'Retry artwork':moving()?'Moving…':waiting?'Pause Spotify':
      disc?[item.kind==='digipak'?'Open digipak':'Open case','Load CD','Close tray','Eject'][phase]:phase===0?'Slide out LP':phase===1?'Place on platter':'Re-sleeve');
    primary.hidden=!disc&&loaded&&down;
    primary.disabled=lock;
    needle.hidden=!loaded||moving();
    text(needle,busy?'Waiting…':disc?(down?'Pause CD':'Play CD'):down?'Lift needle':'Lower needle');
    needle.disabled=lock||printError||(!down&&account&&(waiting||!local&&(!selected||searching)));
    text(back,disc?'Put CD away':'Re-sleeve');
    back.hidden=lock||!(phase===1||disc&&phase===2);
    el('.lp-source').hidden=!active()||moving();
    el('.lp-connect').hidden=!provider||!!local||down;el('.lp-connect').disabled=lock;
    text(el('.lp-connect'),account?'Spotify output':'Connect Spotify');
    el('.lp-file').hidden=down||waiting;el('.lp-file').disabled=lock;
    text(el('.lp-file'),view?'Change files':twin?'Audio for '+unit+item.medium:'Choose audio');
    pick.hidden=!!local||!account||!choices.length;pick.disabled=lock||down;
    el('.lp-retry').hidden=!!local||!account||searching||!!choices.length;
    el('.lp-manual').hidden=!!local||!account||down;
    text(el('.lp-manual'),manual?'Cancel link':'Use album link');
    el('.lp-link').hidden=!!local||!account||!manual||down;
    el('a').hidden=!!local||!account||!selected;
    if(selected)el('a').href='https://open.spotify.com/album/'+selected;
    else el('a').removeAttribute('href');
    const stream=disc&&!view&&same()&&ready();
    el('.lp-track').hidden=!view&&!stream;
    scrub.hidden=el('.lp-mix label').hidden=!view;
    for(const [b,name] of [[prev,'Previous'],[next,'Next']]){
      b.title=name+(view?' file':' track');b.setAttribute('aria-label',b.title);
    }
    if(stream){
      text(el('.lp-track span'),remote.track.title+' · '+time(progress*remote.track.durationMs));
      prev.hidden=next.hidden=false;
      prev.disabled=lock||remote.pending||!remote.canPrevious;
      next.disabled=lock||remote.pending||!remote.canNext;
    }
    if(view){
      text(el('.lp-track span'),(view.count>1?(view.index+1)+' / '+view.count+' · ':'')+view.track.title+' · '+time(view.positionMs));
      scrub.disabled=!view.canSeek;
      prev.disabled=!view.canPrevious||lock;next.disabled=!view.canNext||lock;
      prev.hidden=next.hidden=view.count<2;
      volume.value=Math.round(view.volume*100);
      scrub.value=Math.round(1000*clamp(view.positionMs/(view.track.durationMs||1)));
    }
    const message=view&&waiting?'Pause Spotify before resuming local audio.':view?'Local playback · Files stay on this device':silent?(disc?'Demo · No music':'Spinning without music'):
      account?(searching?'Looking up this album…':waiting?'Pause the current track to switch records.':
      !selected?(choices.length?'Choose a matching Spotify release.':'No release selected. Paste a Spotify album link.'):
      (remote.deviceName||'Spotify')+' · '+(down?'Playing':started?'Paused':'Ready')):
      'Choose audio for music or try a silent demo.';
    text(el('.lp-info'),message);
    text(el('.lp-error'),printError?'Could not load the reviewed disc. Retry artwork.':error);
    el('.lp-error').hidden=!error&&!printError;
  }
  function fail(e){error=e?.message||'Playback unavailable.';render()}
  function refresh(){paint();render()}
  function clearLocal(){
    if(!local)return;
    local.destroy();local=null;view=null;onLocal?.(null);
  }
  function clearSource(){
    query?.abort();query=null;demo(false,true);searching=manual=started=busy=false;
    choices=[];selected=error=url.value=files.value='';pick.replaceChildren();
    clearLocal();
  }
  function dismissDisc(){closeDisc?.();closeDisc=null}
  on(study,'click',()=>{
    if(!item||study.hidden)return;
    releaseLook?.();dismissDisc();closeDisc=inspectDisc(paired,item.medium,undefined,{lighting});
  });
  function reset(){
    reading=null;dismissDisc();
    printing?.abort();printing=null;original=paired=null;printError=false;
    grip=null;life?.abort();cancelAnimationFrame(flight);flight=position=phase=0;
    moveEnd=afterCommand=null;ref=undefined;item=null;clearSource();refresh();
  }
  async function loadPrint(){
    if(!original?.inspectArt||printing)return;
    const source=original,ctrl=printing=new AbortController();
    printError=false;render();
    try{
      const roles=source.printRoles.filter(k=>deckPrint(source,k));
      const extra=await source.inspectArt(ctrl.signal,roles);
      if(ctrl.signal.aborted)return;
      const art={...source.art,...extra};
      if(roles.some(k=>!art[k]))throw Error();
      paired={...source,art};
      item=selectMedium(paired,mediumFor(source.id));
    }catch{if(!ctrl.signal.aborted)printError=true}
    finally{if(!ctrl.signal.aborted){printing=null;refresh()}}
  }
  function remember(id,n){
    if(n!==1&&n!==2)return;
    const seated=item?.id===id;
    if(seated&&(busy||moving()||playing()||phase!==0&&!(cd()&&phase===1)))return;
    choice={id,n};
    if(!seated||mediaCount(item)!==2||n===item.medium)return;
    clearSource();item=selectMedium(paired,n);
    sound?.play(cd()?'hub':'sleeve');
    refresh();
    if(phase===1&&connected())void search();
  }
  on(switchDisc,'click',()=>{if(item&&mediaCount(item)===2)remember(item.id,item.medium===2?1:2)});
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
  function move(to,done,from=phase){
    if(!item||busy||moving()||playing())return;
    error='';moveEnd=done;
    const wait=cd()||!liftedAt?0:Math.max(0,liftedAt+780-performance.now());
    const inside=Math.abs(Math.min(to,1)-Math.min(from,1));
    const distance=Math.abs(to-from);
    const duration=cd()?distance*(from===1&&to===2?1280:880):
      inside*1580+(distance-inside)*(to<from?875:1080);
    const start=performance.now()+wait;
    function tick(now){
      const t=reduce.matches||!duration?1:clamp((now-start)/duration);
      position=from+(to-from)*t;
      if(t<1){flight=requestAnimationFrame(tick);paint();return}
      flight=0;phase=position=to;
      const callback=moveEnd;moveEnd=null;
      if(!phase)clearSource();
      refresh();callback?.();
    }
    flight=requestAnimationFrame(tick);
    if(phase===0&&to!==0&&connected())void search();
    refresh();
  }
  async function command(fn,done){
    if(!item||busy||moving())return;
    const token=life;
    error='';busy=true;render();
    try{
      await fn();
      if(token.signal.aborted)return;
      busy=false;refresh();done?.();
      if(afterCommand){const callback=afterCommand;afterCommand=null;release(callback)}
    }catch(e){if(!token.signal.aborted){busy=false;afterCommand=null;fail(e)}}
  }
  function advance(){
    if(!item||moving()||busy||printing)return;
    if(printError)return void loadPrint();
    if(cd())pressKey?.('advance');
    if(cd()&&ready()&&playing())return toggle(()=>move(2));
    if(playing())return;
    if(connected()&&remote.playing)return command(()=>provider().pause());
    move(phase===end()?(cd()?2:0):phase+1);
  }
  function toggle(done){
    if(!item||!ready()||busy)return;
    const down=playing();
    if(!down&&connected()&&(remote.playing||!local&&(!selected||searching))){
      fail(Error('Select a release and pause other playback first.'));return;
    }
    if(cd()){if(!done)pressKey?.('toggle');sound?.play('button','cd')}
    return command(async()=>{
      if(down)liftedAt=performance.now();
      if(local)return down?local.pause():local.play();
      if(silent||!connected()){demo(!down);return}
      if(!remote.canControl){releaseLook();connect();return}
      if(same())return provider().setAlbumPlaying(selected,!down,life.signal);
      // The first drop starts the selected album. Never resume the last
      // unrelated Spotify context as a fallback for a failed command.
      const current=life;
      await provider().playAlbum(selected,current.signal,item.medium||1);
      if(!current.signal.aborted)started=true;
    },done);
  }
  function canGrabArm(){
    return !!item&&!cd()&&ready()&&!busy&&!remote.pending&&
      (!!local&&!remote.playing||!connected()||same()&&remote.canControl===true);
  }
  function armDrop(fraction){
    if(!canGrabArm())return false;
    if(fraction===undefined)return toggle();
    if(fraction===null)return playing()?toggle():false;
    if(!Number.isFinite(fraction))return false;
    const cue=clamp(fraction);
    if(local){
      if(!view?.canSeek)return false;
      local.seek(Math.min(view.track.durationMs-1,cue*view.track.durationMs));
      return playing()?true:toggle();
    }
    if(!connected()){demoCue=cue;paint();return silent?true:toggle()}
    if(!same()||!remote.canSeek||!remote.track?.durationMs)return false;
    const id=remote.track.id,album=selected,signal=life.signal;
    return command(async()=>{
      await provider().albumCommand(album,'seek',signal,Math.min(remote.track.durationMs-1,Math.round(cue*remote.track.durationMs)));
      if(!signal.aborted&&same()&&remote.track.id===id&&!remote.playing)
        await provider().setAlbumPlaying(album,true,signal);
    });
  }
  function grippable(){
    if(!item||!top()||playing()||remote.playing||moving()||busy||printing||printError||
      cd()&&(phase===0||phase===3)||!cd()&&phase===2&&liftedAt&&performance.now()<liftedAt+780)return null;
    return {item,phase};
  }
  function grab(copy,start){
    if(copy!==item||start!==phase||!grippable())return;
    // Keep the last seated phase until release. A stale pointer can never
    // settle a new copy, or resume a transport after teardown.
    const token=grip={
      seek(p){
        if(grip!==token||!Number.isFinite(p))return;
        position=Math.min(2,phase+1,Math.max(cd()?1:0,phase-1,p));paint();
      },
      drop(cancel){
        if(grip!==token)return;
        grip=null;
        const to=gripSeat(phase,position,cancel);
        if(to===phase&&position===phase){refresh();return}
        move(to,undefined,position);
      }
    };
    refresh();
    return token;
  }
  function release(done){
    grip?.drop(true);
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
    if(!files.files.length||!item||!active()||moving()||busy||remote.playing||playing())return;
    // FileList is live. Resetting the chooser in clearSource empties it.
    const chosen=Array.from(files.files);
    clearSource();
    try{
      local=localAlbum(()=>item,chosen,s=>{view=s;onLocal?.(s);refresh()},fail,undefined,a=>sound?.attach(a,item.format));
      local.load();
    }catch{clearLocal();fail(Error('Could not open this audio selection. Try another file.'))}
  });
  function skip(action){
    if((action==='previous'?prev:next).disabled)return;
    if(cd()&&ready()&&(local||same())){pressKey?.(action);sound?.play('button','cd')}
    if(local)return command(()=>local[action]());
    if(cd()&&ready()&&same())return command(()=>provider().albumCommand(selected,action,life.signal));
  }
  function stop(){
    if(!ready()||busy)return;
    if(cd()){pressKey?.('stop');sound?.play('button','cd')}
    if(local){local.pause();local.seek(0);return}
    if(same())return command(async()=>{
      const signal=life.signal;
      if(remote.playing)await provider().setAlbumPlaying(selected,false,signal);
      if(!signal.aborted&&remote.canSeek)await provider().albumCommand(selected,'seek',signal,0);
    });
    demo(false,true);refresh();
  }
  on(prev,'click',()=>skip('previous'));
  on(next,'click',()=>skip('next'));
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
  // The turntable receives an independent presentation pose. Never advance
  // the drawer, seek the track or clear the source while the reader is open.
  function bookDock(id){
    if(!item||item.id!==id||!cd()||!['jewel','slim'].includes(item.kind)||
       !top()||moving()||busy||printing||printError||reading)return;
    const r=reading={source:item,lid:0,slide:0,away:false};
    const valid=()=>reading===r&&r.source===item;
    function set(key,value){
      if(!valid()||r[key]===value)return;
      r[key]=value;paint();
    }
    const closed=phase===0||phase===3;
    return {
      print(img){if(valid()){r.carrier={...item,readerBack:img};paint()}},
      lid:closed?value=>set('lid',value):null,
      slide:value=>set('slide',value),progress:()=>r.slide,
      hide:value=>set('away',value),
      bounds(){
        if(!valid())return;
        const rect=scene.getBoundingClientRect();
        const rig=deskRig(rect.width,rect.height,id,bay.collection.lookup);
        const {paper}=cdPose(item,position,r),{w,h}=cdLayout(item);
        // Corners in the order of the visible back print at full extension.
        const corners=[[w-2,1],[2,1],[2,-1],[w-2,-1]].map(([x,s])=>{
          const p=paper.center.map((v,i)=>v+mm*(paper.right[i]*x+paper.up[i]*s*(h/2-2)-.12*paper.normal[i]));
          const [u,v]=projectPoint(rig,p);
          return [u+rect.left,v+rect.top];
        });
        return {corners};
      },
      restore(){if(reading===r){reading=null;paint()}}
    };
  }
  return {
    active,release,toggle,grab,canGrabArm,armDrop,bookDock,
    get grippable(){return grippable()},
    tapRecord(copy,start){
      if(copy===item&&start===phase&&!cd()&&grippable())move(phase===2?1:phase+1);
    },
    get cd(){return cd()},
    mediumFor,remember,
    prime(copy,n){primed=copy;if(n)choice={id:copy.id,n}},
    hit(rig,x,y){return cd()&&!moving()&&!busy?cdHit(rig,x,y,{item,position}):null},
    press(action){
      if(!cd()||!action||moving()||busy||ui.hidden)return;
      if(action==='advance')advance();
      else if(action==='toggle')toggle();
      else if(action==='stop')stop();
      else if(ready()&&(action==='previous'||action==='next'))skip(action);
    },
    get local(){return local},
    get ready(){return ready()},
    get controls(){return controls()},
    get playing(){return playing()},
    listening(){
      return {track:view?.track||(same()?remote.track:null),local:!!view,
        source:view?'Local audio':same()?'Spotify':connected()?'Choose a release':'Silent demo',
        canToggle:ready()&&!busy&&(playing()||!connected()||!remote.playing&&(!!local||!!selected&&!searching)&&remote.canControl),error};
    },
    get id(){return item?.id},
    resume(){
      // A login redirect must never start music. Only the exact public copy
      // confirmed by the freshly loaded shelf can come back to this desk.
      if(item&&connected()&&!active()&&!remote.playing){
        phase=position=end();refresh();void search();
      }
    },
    sync(state){
      bay=state;
      if(!top())grip?.drop(true);
      const part=state?.collection?.lookup.get(state.deskId);
      const next=part&&!part.overflow&&(part.item.format==='vinyl'||part.item.public&&part.item.format==='cd')?part.item:null;
      const inspected=primed;primed=null;
      // Sampler copies have no collection map. Keep their LP selection
      // between the shelf and display stand, only for this visit.
      if(choice&&!state?.waitingFor&&(state?.collection?!state.collection.lookup.has(choice.id):
          state?.selectedId!==choice.id&&state?.deskId!==choice.id))choice=null;
      if(ref&&state?.waitingFor===ref){
        reading=null;
        dismissDisc();
        if(grip){grip=null;position=phase}
        printing?.abort();printing=null;original=paired=null;printError=false;
        item=null;text(el('b'),'');local?.refresh();refresh();return;
      }
      const restored=!item&&ref&&next?.id===ref;
      if(next?.id!==ref||original&&next?.format!==original.format){
        reset();ref=next?.id;life=new AbortController();
      }
      // An incremental cover batch for a different slot retains this copy's
      // inspection loader. Never refetch or briefly downgrade an open disc.
      const unchanged=next?.inspectArt&&original?.inspectArt===next.inspectArt&&
        original.id===next.id&&item&&mediaCount(next)===mediaCount(original)&&
        (printing||Object.keys(item.art||{}).some(k=>deckPrint(item,k)&&item.art[k]));
      if(original!==next&&!unchanged){
        dismissDisc();printing?.abort();printing=null;printError=false;original=next;
        paired=next&&inspected?.id===next.id?inspected:next;
        item=next?selectMedium(paired,mediumFor(next.id)):null;
        if(paired?.printRoles?.some(k=>deckPrint(paired,k)&&!paired.art?.[k]))void loadPrint();
      }
      if(restored)local?.refresh();
      if(item)refresh();else relocate();
    },
    location(walking,close){
      if(walk===walking&&near===close)return;
      walk=walking;near=close;relocate();
    },
    remote(s){
      const was=connected();if(s.playing)grip?.drop(true);remote=s;
      if(was&&!connected()&&!local)clearSource();
      if(local&&remote.playing){local.pause();error='Spotify playback is active.'}
      if(!item)return;
      if(connected()&&!was&&active()){clearLocal();demo(false,true);void search()}
      if(started&&!s.pending&&s.track?.albumId!==selected)started=false;
      refresh();
    },
    progress(n){progress=n;if(same()&&active())paint()},
    destroy(){offAmp?.();events.abort();reset();ui.remove()}
  };
}
