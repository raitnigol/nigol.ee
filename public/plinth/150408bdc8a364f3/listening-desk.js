import {searchBay} from './bay-session.js';
import {locationLabel} from './public-collection.js';
import {printSurface} from './pressings.js';

// Keep references to copies only in the current snapshot. The queue remembers
// opaque identities while revalidating and never retargets a different edition.
export function createQueue(){
  let ids=[],byId=new Map();
  const valid=entry=>byId.get(entry.id)?.item.format===entry.format;
  return {
    replace(slots,status,loaded){
      byId=new Map();
      if(status==='ready')for(const s of slots)if(!s.overflow)byId.set(s.item.id,s);
      if(status!=='loading')ids=ids.filter(e=>valid(e)&&e.id!==loaded);
    },
    has:id=>ids.some(e=>e.id===id),
    list:()=>ids.filter(valid).map(e=>byId.get(e.id)),
    get:id=>byId.get(id),
    add(id){
      const slot=byId.get(id);
      if(!slot||this.has(id))return;
      ids.push({id,format:slot.item.format});
    },
    remove(id){ids=ids.filter(e=>e.id!==id)},
    move(id,delta){
      const i=ids.findIndex(e=>e.id===id),j=i+delta;
      if(i<0||!valid(ids[i])||Math.abs(delta)!==1||!ids[j])return;
      [ids[i],ids[j]]=[ids[j],ids[i]];
    }
  };
}
const normal=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
export function matchingCopies(slots,{artist,album}){
  if(!artist||album==='')return [];
  return slots.filter(({item})=>normal(item.artist)===normal(artist)&&
    (album===undefined||normal(item.title)===normal(album)));
}
const paths={
  music:'M3 19V5m4 14V5m4 14V5m4 1 4-1 3 13-4 1z',
  queue:'M3 6h17M3 12h10M3 18h10M17 11l5 4-5 4z',
  history:'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5m4 0v5l3 2',
  on:'M12 2v10M6 5a9 9 0 1 0 12 0',close:'M5 5l14 14m0-14L5 19',
  find:'M12 21S5 14 5 9a7 7 0 1 1 14 0c0 5-7 12-7 12Zm3-12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  plus:'M4 12h16M12 4v16',check:'m4 12 5 5L20 6',
  up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',
  player:'M3 5h18v14H3zM14 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0m4-4v5l-2 2',
  play:'M6 4v16l13-8z',pause:'M8 5v14m8-14v14',
  back:'M4 10h11a5 5 0 0 1 0 10h-4M9 5l-5 5 5 5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6'
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
function node(tag,text,cls){
  const n=document.createElement(tag);if(cls)n.className=cls;
  if(text)n.textContent=text;
  return n;
}
function button(key,label,fn,glyph=key,visible=false){
  const b=node('button');b.type='button';b.dataset.cmd=key;
  b.title=label;b.setAttribute('aria-label',label);
  if(glyph)b.innerHTML=icon(glyph);
  if(visible)b.append(node('span',label));
  b.onclick=fn;return b;
}
const count=n=>n+(n===1?' copy':' copies');
const format=item=>item.format==='cd'?'CD':'LP';
const locationOf=s=>s.item.public?locationLabel(s):format(s.item)+' · Sample';
const copy=i=>i.copyNo?' · Copy '+i.copyNo:'';
const text=(el,s)=>{if(el.textContent!==s)el.textContent=s};

export function mountListeningDesk(stage,{walk,lp,current,show,output,history,progress}){
  const q=createQueue();
  let library,slots=[],status='ready',loaded=null,view='',pc=false,tv=false;
  let page='music',term='',kind='all',match=null,limit=24,queued=[];
  let cover=null,print=null,frame=0,lastArt,nowKey='',rowKey='',dialog,body,rows,tools,more,now,remote;
  const thumbs=new WeakMap();
  function playback(){
    const external=output?.(),value=current(),item=q.get(loaded)?.item;
    if(item&&value?.item.id===item.id){
      const state=lp.listening();
      if(external?.playing&&!state.track)return {...external,progress:progress()};
      if(cover!==item){cover=item;print=printSurface(item,'front',384)}
      return {track:state.track||item,art:print,playing:value.playing,progress:value.progress,
        source:format(item)+copy(item)+' · '+(lp.active()?state.source:'At player'),
        canToggle:state.canToggle,toggle:()=>lp.toggle(),error:state.error};
    }
    return external?{...external,progress:progress()}:{};
  }
  function update(){
    if(!pc&&!tv)return;
    if(!frame)frame=requestAnimationFrame(paint);
  }
  function paint(){
    cancelAnimationFrame(frame);frame=0;
    if(!pc&&!tv){show(null);return}
    const p=playback(),{track,art,playing,source}=p;
    const title=track?.title||'',artist=track?.artist||'',fraction=p.progress||0;
    show({pc,tv,title,artist,art,playing,source,progress:fraction,queue:queued.slice(0,3).map(s=>s.item)});
    if(!view||view==='tv'&&!tv)return;
    const item=q.get(loaded)?.item;
    const key=JSON.stringify([view,pc,tv,title,artist,playing,source,!!p.canToggle,p.error,loaded,queued[0]?.item.id]);
    if(key!==nowKey||art!==lastArt){
      const focused=dialog.contains(document.activeElement)?document.activeElement.dataset.cmd:null;
      nowKey=key;lastArt=art;
      const controls=node('div',null,'ld-controls');
      const toggle=button('toggle',playing?'Pause':'Play',()=>playback().toggle?.(),playing?'pause':'play');
      toggle.disabled=!p.canToggle;
      if(track&&p.canToggle)controls.append(toggle);
      if(item){
        controls.append(button('player','Player',()=>{close();walk.visit(item.format==='cd'?'stereo':'turntable')},'player',true));
        controls.append(button('return','Return to shelf',()=>library?.putBack(loaded),'back',true));
      }else if(queued.length){
        if(library?.physical)controls.append(button('next','Take next',()=>deliver(queued[0]?.item.id),'player',true));
        else controls.append(button('next','Inspect next',()=>{
          const id=queued[0]?.item.id;
          if(!q.get(id))return;
          q.remove(id);refreshQueue();close();library?.find(id);
        },'find',true));
      }
      if(view==='tv'){
        remote.replaceChildren(button('power',tv?'TV off':'TV on',()=>{tv=!tv;paintRemote()},'on',true));
        remote.append(controls);
        remote.append(button('close','Leave',close,'close',true));
        remote.setAttribute('aria-label',tv?(title?[title,artist,source].join(' · '):'Ready to listen'):'TV off');
      }else{
        const sleeve=node('div',null,'ld-art');
        if(art){
          const c=node('canvas');c.width=c.height=160;c.getContext('2d').drawImage(art,0,0,160,160);sleeve.append(c);
        }
        const lines=node('div',null,'ld-track');
        const next=queued[0]?.item;
        lines.append(node('small',source||(next?'Up next':slots.length?'Choose a copy':'Listening room')),
          node('strong',title||next?.title||'Ready to listen'),
          node('span',p.error||artist||(next?next.artist+copy(next):slots.length?'Use + to queue a copy.':'Start playback in the room.')));
        now.replaceChildren(sleeve,lines,controls,node('progress'));
      }
      if(focused&&!dialog.contains(document.activeElement))
        dialog.querySelector('[data-cmd="'+focused+'"]:enabled')?.focus({preventScroll:true});
    }
    if(view==='pc')now.lastElementChild.value=fraction;
  }
  function paintRemote(){
    if(!tv){
      remote.replaceChildren(button('power','TV on',()=>{tv=true;paintRemote()},'on',true),button('close','Leave',close,'close',true));
      remote.setAttribute('aria-label','TV off');remote.firstChild.focus();nowKey='';
    }
    paint();
    remote.firstChild.focus();
  }
  function deliver(id){
    const s=q.get(id);
    if(!s||loaded||!library?.physical)return;
    close();library.deliver(id,s.item.format);
  }
  function refreshQueue(){
    queued=q.list();
    if(view==='pc'){
      text(dialog.querySelector('[data-cmd=queue] span'),'Queue · '+queued.length);
    }
    update();
  }
  function renderRows(reset=false){
    if(view!=='pc'||page==='history')return;
    if(reset){limit=24;body.scrollTop=0}
    const list=page==='queue'?queued:match?matchingCopies(slots,match):searchBay(term,kind,slots);
    const focus=document.activeElement,old=focus.closest('[data-copy]'),command=focus.dataset.cmd;
    const index=old?[...rows.children].indexOf(old):-1;
    const summary=tools.querySelector('output');
    text(summary,page==='queue'?count(list.length)+' · This visit':count(list.length));
    const key=JSON.stringify([page,status,loaded,limit,list.length,list.slice(0,limit).map(s=>s.item.id),queued.map(s=>s.item.id)]);
    if(key===rowKey)return;
    rowKey=key;
    const fragment=document.createDocumentFragment();
    if(!list.length){
      const empty=status==='loading'?'Checking the shelves…':status==='error'?'Collection unavailable. Try again from the shelves.':
        page==='queue'?'Add copies from Collection to line them up for this visit.':
        !slots.length?'No copies on the shelves.':'No copies match this search.';
      fragment.append(node('p',empty,'ld-empty'));
    }
    for(const [i,s] of list.slice(0,limit).entries()){
      const {item}=s,id=item.id,active=loaded===id,queuedHere=q.has(id);
      const li=node('li'),lines=node('div',null,'ld-lines'),buttons=node('div',null,'ld-buttons');
      li.dataset.copy=id;
      const place=locationOf(s)+copy(item),desc=item.title+' · '+place;
      lines.append(node('strong',item.title),node('span',item.artist),node('small',place+(active?' · At player':'')));
      lines.title=desc;
      const find=button('find',(library?.physical?'Find on shelf':'Inspect')+' · '+desc,()=>{close();library?.find(id)});
      find.disabled=!!loaded&&library?.physical;
      if(page==='queue'){
        const up=button('up','Move up · '+desc,()=>change(()=>q.move(id,-1)));
        const down=button('down','Move down · '+desc,()=>change(()=>q.move(id,1)));
        up.disabled=i===0;down.disabled=i===list.length-1;
        buttons.append(up,down,button('remove','Remove · '+desc,()=>change(()=>q.remove(id)),'close'));
      }else{
        const add=button('add',(queuedHere?'Remove from queue':'Add to queue')+' · '+desc,
          ()=>change(()=>queuedHere?q.remove(id):q.add(id)),queuedHere?'check':'plus');
        add.disabled=active;add.setAttribute('aria-pressed',String(queuedHere));buttons.append(add);
      }
      buttons.append(find);
      if(library?.physical){
        const take=button('take','Take to '+(item.format==='cd'?'CD player':'turntable')+' · '+desc,()=>deliver(id),'player');
        take.append(node('span','Take'));
        take.disabled=!!loaded;buttons.append(take);
      }
      if(!thumbs.has(item))thumbs.set(item,printSurface(item,'front',112));
      li.append(thumbs.get(item),lines,buttons);fragment.append(li);
    }
    const scroll=body.scrollTop;
    rows.replaceChildren(fragment);more.hidden=list.length<=limit;body.scrollTop=scroll;
    if(old){
      const target=[...rows.children].find(r=>r.dataset.copy===old.dataset.copy)||rows.children[Math.min(index,rows.children.length-1)];
      const next=target?.querySelector('[data-cmd="'+command+'"]:enabled')||target?.querySelector('button:enabled')||dialog.querySelector('[data-cmd='+page+']');
      next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});
    }
  }
  function change(fn){fn();refreshQueue();renderRows()}
  function select(key){
    page=key;history?.close();body.replaceChildren();body.scrollTop=0;rowKey='';
    for(const b of dialog.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.cmd===key));
    if(page==='history'){
      history.open(body,{matches:args=>matchingCopies(slots,args).length,showMatches:args=>{
        const item=matchingCopies(slots,args)[0]?.item;
        if(item){match={artist:item.artist,album:args.album?item.title:undefined};select('music')}
      }});
      return;
    }
    tools=node('div',null,'ld-tools');rows=node('ol',null,'ld-rows');
    more=button('more','Show more',()=>{limit+=24;renderRows();rows.children[limit-24]?.querySelector('button:enabled')?.focus()},null,true);
    if(page==='music'){
      if(match){
        tools.append(button('clear','All copies',()=>{match=null;select('music')},'back',true),node('strong',match.album||match.artist));
      }else{
        const label=node('label'),search=node('input'),filter=node('select');
        search.type='search';search.placeholder='Search artist, album or catalogue';search.value=term;
        search.setAttribute('aria-label','Search the collection');
        search.oninput=()=>{term=search.value;renderRows(true)};
        label.innerHTML=icon('search');label.append(search);
        filter.setAttribute('aria-label','Format');
        for(const [value,name] of [['all','All formats'],['vinyl','LP'],['cd','CD']])filter.add(new Option(name,value));
        filter.value=kind;filter.onchange=()=>{kind=filter.value;renderRows(true)};
        tools.append(label,filter);
      }
    }else tools.append(node('strong','Up next'));
    tools.append(node('output'));body.append(tools,rows,more);renderRows(true);
  }
  function open(key){
    if(view||!walk?.sitAt(key))return;
    view=key;dialog=node('dialog',null,'ld ld-'+key);
    dialog.setAttribute('aria-label',key==='pc'?'Listening desk':'Television');
    dialog.oncancel=e=>{e.preventDefault();close()};
    dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close()}};
    dialog.onclose=()=>{if(dialog&&!dialog.open)close()};
    stage.classList.add('ld-seated');stage.append(dialog);
    if(key==='pc'){
      pc=true;
      const nav=node('nav'),head=node('header');
      nav.append(button('music','Collection',()=>{match=null;select('music')},'music',true),button('queue','Queue',()=>select('queue'),'queue',true));
      if(history)nav.append(button('history','History',()=>select('history'),'history',true));
      head.append(node('h2','Listening desk'),nav,button('power','Turn monitor off',()=>{pc=false;close()},'on'),button('close','Leave desk',close));
      now=node('footer',null,'ld-now');body=node('div',null,'ld-body');
      dialog.append(head,body,now);
      select('music');refreshQueue();
    }else{
      tv=true;remote=node('div',null,'ld-remote');remote.setAttribute('role','group');dialog.append(remote);
    }
    nowKey='';paint();dialog.showModal();
  }
  function close(){
    if(!view)return;
    view='';history?.close();match=null;lastArt=null;
    dialog.close();dialog.remove();dialog=body=rows=tools=now=remote=more=null;
    stage.classList.remove('ld-seated');walk.leaveSeat();paint();
  }
  return {open,close,update,get active(){return !!view},
    clearMatch(){
      if(!match)return;
      match=null;
      if(view==='pc'&&page==='music')select('music');
    },
    attach(adapter){library=adapter},
    supply(next,state,id){
      if(slots===next&&status===state&&loaded===id)return;
      if(slots!==next||loaded!==id)cover=print=null;
      slots=state==='ready'?next:[];status=state;loaded=id;
      q.replace(slots,status,loaded);
      if(match&&!matchingCopies(slots,match).length)this.clearMatch();
      rowKey=nowKey='';refreshQueue();renderRows();history?.sync();
      if(pc||tv)paint();
    },
    detach(){library=null;this.supply([],'ready',null)},
    destroy(){pc=tv=false;close();cancelAnimationFrame(frame);show(null)}
  };
}
