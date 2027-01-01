import {attachBooklet,printSource} from './booklet.js';
import {createPublicFeed} from './public-feed.js';
import {withPackaging} from './packaging.js';

// The strict v1 membership contract stays unchanged. Packaging may fail independently.
export function syncArtwork({mode,onState,priority,fetcher=globalThis.fetch,decode,sampleImage,feedFactory=createPublicFeed}){
  const endpoint=(mode==='embedded'?'':'https://www.nigol.ee')+'/api/shelves/packaging';
  let active,last=null,cache=new Map(),fingerprint='',disposed=false;
  function clear(){last=null;cache.clear();fingerprint=''}
  // Never send an unadorned "ready" snapshot before we know which covers exist.
  const loading=()=>onState({status:'loading',snapshot:null,artwork:true});
  async function receive(state){
    if(disposed)return;
    active?.abort();
    active=null;
    const base=state.snapshot;
    if(state.status!=='ready'||!base?.items.length){clear();onState(state);return}
    const controller=new AbortController();active=controller;
    const signal=controller.signal;
    if(base.revision!==last){
      clear();last=base.revision;
      loading();
    }
    const get=async(suffix,accept,requestSignal=signal)=>{
      const r=await fetcher(endpoint+suffix,{redirect:'error',cache:'no-store',credentials:'omit',
        headers:{Accept:accept},referrerPolicy:'no-referrer',signal:requestSignal});
      const type=r.headers.get('Content-Type')?.split(';')[0];
      if(r.status!==200||r.redirected||!accept.split(',').includes(type))throw Error('No current surface');
      return r;
    };
    const unavailable=()=>{
      clear();onState({...state,artworkError:true});
    };
    const timer=setTimeout(()=>{if(active===controller&&!signal.aborted){controller.abort();unavailable()}},17000);
    try{
      const data=await (await get('','application/json')).json();
      if(signal.aborted)return;
      clearTimeout(timer);
      const key=JSON.stringify(data);
      if(fingerprint&&key!==fingerprint)loading();
      fingerprint=key;
      if(data?.schemaVersion!==1||!Array.isArray(data.items))throw Error('Missing artwork index');
      if(!data.items.length&&!Array.isArray(data.layout)){cache.clear();onState(state);return;}
      // A direct inspection and a shelf thumbnail may need the same file.
      // Share the in-flight response only, never cache a full collection of blobs.
      const pending=new Map();
      const load=async(copy,role,s,cancel)=>{
        const suffix='?'+new URLSearchParams({copy,role,asset:s.assetId,revision:s.revision});
        cancel.throwIfAborted();
        let task=pending.get(suffix);
        if(!task){
          const controller=new AbortController();
          task={controller,count:0};
          task.bytes=get(suffix,'image/webp,image/png',AbortSignal.any([controller.signal,AbortSignal.timeout(14000)]))
            .then(r=>r.blob()).finally(()=>{if(pending.get(suffix)===task)pending.delete(suffix)});
          pending.set(suffix,task);
        }
        task.count++;
        const release=()=>{if(!--task.count){task.controller.abort();if(pending.get(suffix)===task)pending.delete(suffix)}};
        cancel.addEventListener('abort',release,{once:true});
        try{const bytes=await task.bytes;cancel.throwIfAborted();return bytes}
        finally{cancel.removeEventListener('abort',release)}
      };
      const show=mounted=>{
        if(!signal.aborted){cache=mounted.cache;onState({status:'ready',snapshot:mounted.snapshot,edition:base.revision+'|'+key})}
      };
      show(await withPackaging(base,data,load,{signal,previous:cache,decode,sampleImage,shelfOnly:true,priority,onProgress:show}));
    }catch{if(!signal.aborted)unavailable()}
    finally{
      clearTimeout(timer);
      if(active===controller)active=null;
    }
  }
  const feed=feedFactory({mode,onState:receive,fetcher});
  return {
    refresh:()=>feed.refresh(),
    ensure(){
      // The collection is already verified while its artwork arrives.
      // Do not restart the same manifest or cancel in-flight thumbnails.
      if(!active||active.signal.aborted)return (feed.ensure??feed.refresh)();
    },
    destroy(){disposed=true;active?.abort();clear();feed.destroy()}
  };
}
export function publishedSource(mode){
  const prints=printSource(mode);
  return {records:'https://www.nigol.ee/records',tabletop:true,connect:(onState,priority)=>syncArtwork({mode,onState,priority}),
    booklet:(item,anchor)=>attachBooklet(prints,item,anchor)};
}
