const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/gu,' ').trim();
const albumId=/^[a-zA-Z0-9]{22}$/;

export function parseAlbum(text){
  const s=text.trim();
  if(/^spotify:album:[a-zA-Z0-9]{22}$/.test(s))return s.split(':')[2];
  try{
    const url=new URL(s);
    if(url.origin!=='https://open.spotify.com'||url.username||url.password)return null;
    return /^\/(?:intl-[a-z]{2}\/)?album\/([a-zA-Z0-9]{22})\/?$/.exec(url.pathname)?.[1]??null;
  }catch{return null}
}

// Exact names are enough to preselect a single streaming release. Never
// silently decide between editions, remasters or same-title albums.
export function albumChoices(item,results){
  const unique=new Map();
  for(const a of results){
    if(!a||!albumId.test(a.id)||a.type!=='album'||a.restrictions?.reason||
      typeof a.name!=='string'||!a.name.trim()||!Array.isArray(a.artists)||!a.artists.length||
      a.artists.some(v=>typeof v?.name!=='string'))continue;
    const artist=a.artists.map(v=>v.name).join(', ');
    const exact=normalize(artist)===normalize(item.artist)&&normalize(a.name)===normalize(item.title);
    const description=[artist+' — '+a.name,a.release_date?.slice(0,4),a.total_tracks?a.total_tracks+' tracks':''].filter(Boolean).join(' · ');
    unique.set(a.id,{id:a.id,description,exact});
  }
  const choices=[...unique.values()].sort((a,b)=>Number(b.exact)-Number(a.exact));
  const exact=choices.filter(x=>x.exact);
  return {choices,selected:exact.length===1?exact[0].id:''};
}

// One object URL at a time. No form submission, storage, metadata upload or
// network fetch is involved, even when a whole album is selected.
export function localAlbum(item,files,change,fail,audio=new Audio(),route){
  const tracks=Array.from(files).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  if(!tracks.length)throw Error('Choose an audio file.');
  const disconnect=route?.(audio);
  let index=0,url=null,disposed=false,version=0;
  let volume=.72,output=1;
  audio.preload='metadata';audio.volume=volume;
  function snapshot(){
    const copy=typeof item==='function'?item():item;
    const total=Number.isFinite(audio.duration)?audio.duration*1000:0;
    return {connected:true,canControl:true,canSeek:total>0,canSetVolume:true,canNext:index<tracks.length-1,canPrevious:index>0,
      volume,positionMs:audio.currentTime*1000,playing:!audio.paused&&!audio.ended,
      track:{type:'track',id:(copy?.id||'local')+'/'+index,title:tracks[index].name.replace(/\.[^.]+$/,''),artist:copy?.artist||'Local audio',
        album:copy?.title||'',durationMs:total,local:true},index,count:tracks.length};
  }
  function report(){if(!disposed)change(snapshot())}
  const keys=['playing','pause','timeupdate','durationchange','loadedmetadata','volumechange','seeked'];
  for(const k of keys)audio.addEventListener(k,report);
  function open(n){
    version++;audio.pause();
    if(url)URL.revokeObjectURL(url);
    index=n;url=URL.createObjectURL(tracks[index]);
    audio.src=url;audio.load();report();
  }
  async function play(){
    if(disposed)return;
    if(audio.ended)open(0);
    const stamp=version;
    try{await audio.play()}catch{if(!disposed&&stamp===version)throw Error('Could not play this file. Try another audio format.')}
    if(!disposed&&stamp===version)report();
  }
  async function skip(n,run=!audio.paused){
    if(disposed||n<0||n>=tracks.length)return;
    open(n);if(run)await play();
  }
  audio.onended=()=>{
    if(index+1<tracks.length)skip(index+1,true).catch(fail);
    else report();
  };
  audio.onerror=()=>{if(!disposed){report();fail(Error('Audio unavailable. Choose a playable file.'))}};
  return {
    load:()=>open(0),refresh:report,play,pause(){audio.pause();report()},
    next:()=>skip(index+1),previous:()=>skip(index-1),
    seek(ms){if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(ms/1000,audio.duration));report()},
    setVolume(value){volume=Math.min(1,Math.max(0,value));audio.volume=volume*output;report()},
    setOutputGain(value){
      if(disconnect||output===value)return;
      output=value;audio.volume=volume*output;
    },
    destroy(){
      disposed=true;version++;
      for(const k of keys)audio.removeEventListener(k,report);
      audio.onended=audio.onerror=null;audio.pause();disconnect?.();audio.removeAttribute('src');audio.load();
      if(url)URL.revokeObjectURL(url);url=null;
    }
  };
}
