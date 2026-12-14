import {byId,slots} from './bay-layout.js';
import {BAYS} from './bay-anchors.js';

// Every update handed to either renderer describes one coherent snapshot.
// A live collection with zero rows never falls back to the studio fixture.
export function createBaySession(setBay,collection=null){
  let mode='room',selectedId=null,deskId=null,zoom=null,bay=0;
  const snapshot=()=>({mode,selectedId,deskId,zoom,...(collection?{bay}:{})});
  function send(){
    setBay({enabled:true,selectedId,deskId,zoom,focus:mode==='room'?false:mode==='desk'?'desk':true,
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
      mode=deskId?'desk':'browse';
      if(collection&&!deskId&&Number.isInteger(index)&&BAYS[index]){bay=index;zoom=null}
      return send();
    },
    replace(next){
      if(!collection||!next)throw Error('Missing public collection');
      collection=next;
      const previous=selectedId||deskId;
      if(previous&&collection.lookup.has(previous))focusOn(collection.lookup.get(previous));
      else {
        selectedId=deskId=null;
        if(mode!=='room')mode='browse';
        if(!collection.placed.some(s=>s.bay===bay)){bay=0;zoom=null}
      }
      return send();
    },
    switchBay(index){
      if(collection&&mode==='browse'&&Number.isInteger(index)&&BAYS[index]){
        bay=index;zoom=null;
      }
      return send();
    },
    room(){if(mode!=='desk')selectedId=null;mode='room';zoom=null;return send()},
    zoom(value){
      if(mode==='browse'&&['cd','vinyl',null].includes(value))zoom=value;
      return send();
    },
    inspect(id){
      const part=(collection?.lookup??byId).get(id);
      if(!part)throw Error('Unknown shelf copy');
      selectedId=id;deskId=null;mode='inspect';focusOn(part);
      return send();
    },
    place(){
      if(mode!=='inspect')return snapshot();
      deskId=selectedId;mode='desk';return send();
    },
    putBack(){selectedId=deskId=null;mode='browse';return send()}
  };
}
const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function searchBay(text='',format='all',source=slots){
  const terms=normal(text).trim().split(/\s+/);
  return source.filter(({item:i,bay,overflow})=>{
    if(format!=='all'&&i.format!==format)return false;
    const field=normal([i.artist,i.title,i.catalog,i.year,i.id,i.publicId,i.obi?'obi':'',i.gatefold?'gatefold':'',
      overflow?'index only overflow':bay===undefined?'':'bay '+(bay+1)].join(' '));
    return terms.every(t=>field.includes(t));
  });
}
