import {byId,slots,occupiedBay} from './bay-layout.js';
import {BAYS} from './bay-anchors.js';

// Every update handed to either renderer describes one coherent snapshot.
// A live collection with zero rows never falls back to the studio fixture.
export function createBaySession(setBay,collection=null){
  let mode='room',selectedId=null,deskId=null,zoom=null,bay=0,heldId=null,walkInspect=false;
  // During revalidation keep only the opaque desk ID and media type. No published art
  // or title may survive a withdrawal, timeout or suspended page.
  let pendingLP=null;
  const physical=id=>id&&collection?.lookup.has(id)&&!collection.lookup.get(id).overflow;
  const snapshot=()=>({mode,selectedId,deskId,zoom,...(heldId?{heldId}:{}),...(walkInspect?{walkInspect}:{}),...(collection?{bay}:{})});
  function send(loading=false){
    if(collection){
      // Keep the preferred bay across a transient empty loading snapshot.
      const {placed}=collection;
      const next=loading&&!placed.length?bay:occupiedBay(placed,bay);
      if(next!==bay||zoom&&!placed.some(s=>s.bay===next&&s.item.format===zoom))zoom=null;
      bay=next;
    }
    setBay({enabled:true,selectedId,deskId,zoom,...(pendingLP?{waitingFor:pendingLP.id}:{}),...(heldId?{heldId}:{}),focus:walkInspect?'walk':mode==='room'?false:mode==='desk'?'desk':true,
      ...(collection?{collection,bay}:{})});
    return snapshot();
  }
  function focusOn(part){
    if(zoom&&(part.front||zoom!==part.item.format||bay!==(part.bay??0)))zoom=null;
    bay=part.bay??0;
  }
  send();
  return {
    snapshot,
    enter(index){
      walkInspect=false;selectedId=deskId;
      mode=deskId?'desk':'browse';
      if(collection&&!deskId&&Number.isInteger(index)&&BAYS[index]){bay=index;zoom=null}
      return send();
    },
    replace(next,loading=false){
      if(!collection||!next)throw Error('Missing public collection');
      if(loading&&physical(deskId))pendingLP={id:deskId,format:collection.lookup.get(deskId).item.format};
      collection=next;
      if(!loading&&pendingLP){
        const {id,format}=pendingLP;pendingLP=null;
        if(!heldId&&!deskId&&physical(id)&&collection.lookup.get(id).item.format===format){
          deskId=id;
          if(mode!=='room'){selectedId=id;mode='desk'}
        }
      }
      if(!physical(heldId))heldId=null;
      if(!physical(deskId))deskId=null;
      if(!physical(selectedId))selectedId=null;
      const previous=selectedId||deskId;
      if(previous)focusOn(collection.lookup.get(previous));
      else {
        walkInspect=false;
        if(mode!=='room')mode='browse';
      }
      return send(loading);
    },
    resumeLP(id,format='vinyl'){
      if(mode==='browse'&&!deskId&&!heldId&&physical(id)&&collection.lookup.get(id).item.format===format){
        pendingLP=null;deskId=selectedId=id;mode='desk';focusOn(collection.lookup.get(id));
      }
      return send();
    },
    switchBay(index){
      if(collection&&mode==='browse'&&Number.isInteger(index)&&BAYS[index]){
        bay=index;zoom=null;
      }
      return send();
    },
    room(){walkInspect=false;if(mode!=='desk')selectedId=null;mode='room';zoom=null;return send()},
    zoom(value){
      if(mode==='browse'&&['cd','vinyl',null].includes(value))zoom=value;
      return send();
    },
    // One visitor can move one physical copy. The collection itself never changes.
    deliver(id,format){
      if(mode!=='room'||heldId||deskId||pendingLP||!physical(id))return snapshot();
      const part=collection.lookup.get(id);
      if(part.item.format!==format||!['cd','vinyl'].includes(format))return snapshot();
      focusOn(part);deskId=id;selectedId=null;
      return send();
    },
    handle(action,id){
      if(mode!=='room'||!physical(id))return snapshot();
      if(action==='take'&&!heldId&&(!deskId||deskId===id)){
        heldId=id;deskId=null;focusOn(collection.lookup.get(id));
      }else if(action==='drop'&&heldId===id){
        deskId=id;heldId=null;
      }else if(action==='return'&&(heldId===id||deskId===id)){
        heldId=deskId=null;
      }else return snapshot();
      selectedId=null;
      return send();
    },
    inspect(id,walking=false){
      const part=(collection?.lookup??byId).get(id);
      if(!part)throw Error('Unknown shelf copy');
      if(walking&&id!==heldId&&id!==deskId)return snapshot();
      walkInspect=walking;
      if(!walking)deskId=null;
      selectedId=id;mode='inspect';focusOn(part);
      return send();
    },
    place(){
      if(mode!=='inspect'||heldId||walkInspect)return snapshot();
      deskId=selectedId;mode='desk';return send();
    },
    putBack(){pendingLP=null;walkInspect=false;selectedId=deskId=null;mode='browse';return send()}
  };
}
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function searchBay(text='',format='all',source=slots){
  const terms=normal(text).trim().split(/\s+/);
  return source.filter(({item:i,bay,overflow})=>{
    if(format!=='all'&&i.format!==format)return false;
    const field=normal([i.artist,i.title,i.catalog,i.year,i.id,i.publicId,i.obi?'obi':'',i.hasInsert?'insert':'',i.kind==='digipak'?'digipak':'',i.gatefold?'gatefold':'',i.kind==='double'?'double 2cd':i.gatefold&&i.discCount===2?'2lp':'',
      overflow?'index only overflow':bay===undefined?'':'bay '+(bay+1)].join(' '));
    return terms.every(t=>field.includes(t));
  });
}

// A descriptor belongs to the reviewed manifest even while its pixels are
// still loading. Transient Studio replacements never count as public scans.
export function hasPrint(item,role){
  return !!item.public&&!item.trial?.includes(role)&&
    (item.printRoles?.includes(role)||!!item.art?.[role]);
}
export const browseScopes={
  all:'All copies',front:'With covers',spine:'Spine scans',
  noFront:'No cover art',noSpine:'No spine scan',repeats:'Repeated titles',index:'Index only'
};
const names=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const year=s=>Number(/^\d{4}/.exec(s.item.year)?.[0])||0;
const artist=(a,b)=>names.compare(a.item.artist,b.item.artist)||names.compare(a.item.title,b.item.title);
const orders={
  artist,
  title:(a,b)=>names.compare(a.item.title,b.item.title)||artist(a,b),
  newest:(a,b)=>year(b)-year(a)||artist(a,b),
  shelf:(a,b)=>(a.bay??99)-(b.bay??99)||names.compare(a.item.format,b.item.format)||(a.rowIndex??0)-(b.rowIndex??0)
};
// Search and inspector navigation operate on a separate array. The physical
// slot order and the ordinals of identical titles never change with a filter.
export function browseIndex(source,text,format,scope='all',order='default',artKnown=true){
  const found=searchBay(text,format,source);
  const counts=Object.fromEntries(Object.keys(browseScopes).map(k=>[k,0]));
  const matches=[];
  for(const slot of found){
    const i=slot.item,keys=['all'];
    if(artKnown){
      keys.push(hasPrint(i,'front')?'front':'noFront',hasPrint(i,'spine')?'spine':'noSpine');
    }
    if(i.copyNo)keys.push('repeats');
    if(slot.overflow)keys.push('index');
    for(const k of keys)counts[k]++;
    if(keys.includes(scope))matches.push(slot);
  }
  if(Object.hasOwn(orders,order))matches.sort(orders[order]);
  return {matches,counts};
}
