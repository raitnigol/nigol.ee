import {attachBooklet,printSource} from './booklet.js';
import {createPublicFeed} from './public-feed.js';
import {withPackaging} from './packaging.js';

// The strict v1 membership contract stays unchanged. Packaging may fail independently.
export function syncArtwork({mode,onState,fetcher=globalThis.fetch,decode,sampleImage,feedFactory=createPublicFeed}){
  const endpoint=(mode==='embedded'?'':'https://www.nigol.ee')+'/api/shelves/packaging';
  let active,last=null,cache=new Map(),fingerprint='',disposed=false;
  function clear(){last=null;cache.clear();fingerprint=''}
  async function receive(state){
    if(disposed)return;
    active?.abort();
    const base=state.snapshot;
    if(state.status!=='ready'||!base?.items.length){clear();onState(state);return}
    const controller=new AbortController();active=controller;
    const signal=controller.signal;
    if(base.revision!==last){
      clear();last=base.revision;
      onState(state);
    }
    const get=async(suffix,accept,requestSignal=signal)=>{
      const r=await fetcher(endpoint+suffix,{redirect:'error',cache:'no-store',credentials:'omit',
        headers:{Accept:accept},referrerPolicy:'no-referrer',signal:requestSignal});
      const type=r.headers.get('Content-Type')?.split(';')[0];
      if(r.status!==200||r.redirected||!accept.split(',').includes(type))throw Error('No current surface');
      return r;
    };
    const timer=setTimeout(()=>{if(active===controller&&!signal.aborted){controller.abort();clear();onState(state)}},17000);
    try{
      const data=await (await get('','application/json')).json();
      if(signal.aborted)return;
      clearTimeout(timer);
      const key=JSON.stringify(data);
      if(fingerprint&&key!==fingerprint)onState(state);
      fingerprint=key;
      if(!data?.items?.length){cache.clear();onState(state);return;}
      const load=async(copy,role,s,cancel)=>(await get('?'+new URLSearchParams({copy,role,asset:s.assetId,revision:s.revision}),'image/webp,image/png',AbortSignal.any([cancel,AbortSignal.timeout(8500)]))).blob();
      const show=mounted=>{
        if(!signal.aborted){cache=mounted.cache;onState({status:'ready',snapshot:mounted.snapshot})}
      };
      show(await withPackaging(base,data,load,{signal,previous:cache,decode,sampleImage,shelfOnly:true,onProgress:show}));
    }catch{if(!signal.aborted){clear();onState(state)}}
    finally{clearTimeout(timer)}
  }
  const feed=feedFactory({mode,onState:receive,fetcher});
  return {refresh:()=>feed.refresh(),destroy(){disposed=true;active?.abort();clear();feed.destroy()}};
}
export function publishedSource(mode){
  const prints=printSource(mode);
  return {records:'https://www.nigol.ee/records',connect:onState=>syncArtwork({mode,onState}),
    booklet:(item,anchor)=>attachBooklet(prints,item,anchor)};
}
