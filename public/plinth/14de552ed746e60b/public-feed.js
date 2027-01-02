// Both viewers consume the same versioned public projection. Only the server
// speaks to Record Room. There is deliberately no local backup of real copies.
const route='/api/shelves/v1';
const interval=60_000, timeout=15_000, retryDelay=1_000;
const identifier=/^[a-zA-Z0-9_-]{1,256}$/;
const fields=['copyId','id','format','artist','title','year','catalogNumber',
  'editionConfirmed','package','front','spine','back'];
const dimensions={digipak:[125,140,7],double:[125,142,24],jewel:[125,142,10.4],single:[315,315,3.5],gatefold:[315,315,6],unknown:[0,0,0]};

function check(ok){
  if(!ok)throw new Error('Invalid public shelf snapshot');
}
function shape(row,keys){
  check(row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).length===keys.length&&
    keys.every(k=>Object.hasOwn(row,k)));
}
function text(value){
  return typeof value==='string'&&value.length>0&&value.length<=1000&&
    value.trim()===value&&!/\p{Cc}/u.test(value);
}
function packageSize(row){
  const p=row.package;
  shape(p,['kind','heightMm','depthMm','thicknessMm','basis']);
  check(p.basis==='estimated'&&typeof p.kind==='string'&&Object.hasOwn(dimensions,p.kind));
  check(p.kind==='unknown'||(row.format==='cd'&&(p.kind==='jewel'||row.editionConfirmed&&['double','digipak'].includes(p.kind)))||
    (row.format==='vinyl'&&(p.kind==='single'||(row.editionConfirmed&&p.kind==='gatefold'))));
  const [height,depth,thickness]=dimensions[p.kind];
  check(p.heightMm===height&&p.depthMm===depth&&p.thicknessMm===thickness);
}

export async function validateFeed(snapshot){
  shape(snapshot,['schemaVersion','revision','items']);
  const {schemaVersion,revision,items}=snapshot;
  check(schemaVersion===1&&typeof revision==='string'&&/^[a-f0-9]{64}$/.test(revision)&&Array.isArray(items));
  const copies=new Set(),links=new Set();
  for(const row of items){
    shape(row,fields);
    for(const [id,seen] of [[row.copyId,copies],[row.id,links]]){
      check(typeof id==='string'&&identifier.test(id)&&!seen.has(id));
      seen.add(id);
    }
    check(['cd','vinyl','mixed'].includes(row.format)&&text(row.artist)&&text(row.title)&&
      typeof row.editionConfirmed==='boolean'&&(row.year===null||text(row.year))&&
      (row.catalogNumber===null||(row.editionConfirmed&&text(row.catalogNumber))));
    packageSize(row);
    // Phase 2 allows labels only. A stale image URL isn't a valid substitute.
    shape(row.front,['kind']);shape(row.spine,['kind']);
    check(row.front.kind==='label'&&row.spine.kind==='label'&&row.back===null);
    Object.freeze(row.front);Object.freeze(row.spine);Object.freeze(row.package);Object.freeze(row);
  }
  Object.freeze(items);Object.freeze(snapshot);
  const bytes=new TextEncoder().encode(JSON.stringify(items));
  const digest=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
  check(revision===Array.from(digest,b=>b.toString(16).padStart(2,'0')).join(''));
  return snapshot;
}

const wallClock={
  now:()=>Date.now(),
  setTimeout:(fn,delay)=>setTimeout(fn,delay),
  clearTimeout:id=>clearTimeout(id)
};

export function createPublicFeed({mode,onState,fetcher=globalThis.fetch,doc=globalThis.document,
  win=globalThis.window,clock=wallClock}){
  if(mode!=='standalone'&&mode!=='embedded')throw new Error('Unknown shelf adapter');
  const url=mode==='standalone'?'https://www.nigol.ee'+route:route;
  let active=false,disposed=false,suspended=false,request=null,recheck=null,expires=0;
  const visible=()=>!doc?.hidden&&!suspended;
  function cancel(){
    clock.clearTimeout(recheck);
    recheck=null;
    request?.abort();
    request=null;
  }
  function clear(status){
    expires=0;
    onState({status,snapshot:null});
  }
  async function load(signal,attempt){
    const response=await fetcher(url,{
      method:'GET',headers:{Accept:'application/json'},cache:'no-store',credentials:'omit',
      redirect:'error',referrerPolicy:'no-referrer',signal
    });
    // Transport failures and a temporarily unavailable publisher may recover.
    // A bad projection, denial or redirect always requires a new user/poll check.
    attempt.transient=!response.redirected&&[500,502,503,504].includes(response.status);
    check(!signal.aborted&&response.status===200&&!response.redirected&&
      response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()==='application/json');
    const json=await response.json();
    check(!signal.aborted);
    return validateFeed(json);
  }
  async function refresh(retrying=false){
    if(disposed)return;
    active=true;
    cancel();
    if(!visible()){clear('loading');return}
    const start=clock.now();
    const current=request=new AbortController();
    const signal=current.signal;
    // Schedule relative to the request start. A retry or a slow read must
    // never extend an earlier snapshot's absolute withdrawal deadline.
    recheck=clock.setTimeout(refresh,interval);
    if(start>=expires)clear('loading');
    if(request!==current)return;
    const deadline=Math.min(start+timeout,expires||Infinity);
    const attempt={transient:true};
    const timer=clock.setTimeout(()=>current.abort(),Math.max(0,deadline-clock.now()));
    let snapshot;
    try{
      // Stop waiting even when a transport or a pending digest ignores abort.
      const aborted=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
      snapshot=await Promise.race([aborted,load(signal,attempt)]);
    }catch{
      // Never forward HTTP errors or upstream body details to the viewer.
    }finally{
      clock.clearTimeout(timer);
    }
    if(request!==current)return;
    request=null;
    if(!visible()){clear('loading');return}
    const late=signal.aborted||clock.now()>=deadline;
    if(!snapshot||late){
      // A slow first frame can starve the digest. Discard its result, never
      // extend its deadline. Only a separate verified read may repopulate it.
      if(!retrying&&(late||attempt.transient)){
        clock.clearTimeout(recheck);
        recheck=clock.setTimeout(()=>refresh(true),retryDelay);
      }
      clear('error');
      return;
    }
    expires=start+interval+timeout;
    onState({status:'ready',snapshot});
  }
  function visibility(){
    if(!active)return;
    if(visible())return refresh();
    cancel();
    clear('loading');
  }
  function hide(){suspended=true;visibility()}
  function show(){
    // Ignore the ordinary initial pageshow after the caller's first refresh.
    if(!suspended)return;
    suspended=false;
    visibility();
  }
  doc?.addEventListener('visibilitychange',visibility);
  win?.addEventListener('pagehide',hide);
  win?.addEventListener('pageshow',show);
  function destroy(){
    disposed=true;active=false;
    cancel();
    doc?.removeEventListener('visibilitychange',visibility);
    win?.removeEventListener('pagehide',hide);
    win?.removeEventListener('pageshow',show);
  }
  // Opening Browse during initial load shares that verification. Explicit
  // Retry, visibility changes and scheduled polls still supersede old work.
  function ensure(){if(!request)return refresh()}
  return {refresh:()=>refresh(),ensure,destroy};
}
