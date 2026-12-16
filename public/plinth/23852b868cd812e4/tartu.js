// The only forecast request is for the same point in Tartu for everyone.
const latitude=58.38,longitude=26.73;
const source='https://api.open-meteo.com/v1/forecast?latitude='+latitude+'&longitude='+longitude+
  '&current=temperature_2m,weather_code,cloud_cover,precipitation,snowfall,snow_depth&timeformat=unixtime&forecast_days=1';
const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Tallinn',hourCycle:'h23',
  hour:'2-digit',minute:'2-digit',month:'2-digit',day:'2-digit'});
const rad=Math.PI/180,minute=60000,day=1440*minute;

// NOAA General Solar Position Calculations. Work in UTC so the sun never
// skips or repeats an hour when the wall clock changes in Estonia.
export function tartuSky(now){
  const date=new Date(now),year=date.getUTCFullYear(),start=Date.UTC(year,0,1);
  const a=2*Math.PI*(now-start-day/2)/(Date.UTC(year+1,0,1)-start);
  const c=Math.cos,s=Math.sin;
  const eq=229.18*(.000075+.001868*c(a)-.032077*s(a)-.014615*c(2*a)-.040849*s(2*a));
  const decl=.006918-.399912*c(a)+.070257*s(a)-.006758*c(2*a)+.000907*s(2*a)-.002697*c(3*a)+.00148*s(3*a);
  const angle=((now%day/minute+eq)/4+longitude-180)*rad;
  const altitude=Math.asin(s(latitude*rad)*s(decl)+c(latitude*rad)*c(decl)*c(angle))/rad;
  const lighting=altitude>=6?'sun':altitude>=-.833?'golden':altitude>=-6?'dusk':'afterhours';
  const fields=Object.fromEntries(local.formatToParts(now).map(p=>[p.type,p.value]));
  const season=['winter','spring','summer','autumn'][Math.floor(+fields.month%12/3)];
  return {time:fields.hour+':'+fields.minute,season,altitude,lighting};
}

const rain=[51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99],snow=[71,73,75,77,85,86];
const valid=[0,1,2,3,45,48,...rain,...snow];
export function currentTartu(body,now){
  const data=body?.current;
  if(!data)return null;
  const {time,temperature_2m:temp,weather_code:code,cloud_cover:cover,interval,
    precipitation:water,snowfall:flakes,snow_depth:depth}=data;
  if(!Number.isInteger(time)||time*1000>now+5*minute||time*1000<now-45*minute||
    !valid.includes(code)||!Number.isFinite(temp)||Math.abs(temp)>75||
    !Number.isFinite(cover)||cover<0||cover>100)return null;
  const positive=n=>Number.isFinite(n)&&n>0?n:0;
  // WMO describes the present condition. Precipitation is a trailing sum.
  // Never start snow just because there is snow on the ground.
  const kind=snow.includes(code)?'snow':rain.includes(code)?'rain':
    code===3||code>=45||cover>=85?'overcast':'clear';
  const label=code===45||code===48?'Fog':code>=95?'Thunderstorm':
    kind==='snow'?'Snow':kind==='rain'?(code<60?'Drizzle':'Rain'):
    kind==='overcast'?'Overcast':code===2||cover>=40?'Partly cloudy':'Clear';
  const rate=positive(kind==='snow'?flakes:water)*3600/(positive(interval)||900);
  const amount=Math.min(1,.17+.36*Math.sqrt(rate));
  return {time:time*1000,temp,label,weather:{kind,amount,cover:cover/100,sun:1-cover/100,
    snowDepth:Math.min(3,positive(depth))}};
}

// Single in-flight request. Do not fetch in the background, and never write
// a provider response to storage. Old callbacks cannot overwrite a manual sky.
export function followTartu(report,{now=Date.now,request=fetch,page=document}={}){
  let pending,timer,reading,failed=false,due=0,stopped=false;
  function cancel(){
    clearTimeout(timer);
    if(pending){pending.abort();pending=null;due=0}
  }
  async function load(){
    const job=pending=new AbortController();
    const timeout=setTimeout(()=>job.abort(),9000);
    try{
      const response=await request(source,{signal:job.signal,credentials:'omit',
        referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
      const next=response.ok&&currentTartu(await response.json(),now());
      if(job!==pending)return;
      if(!next||job.signal.aborted)throw Error('Weather unavailable');
      reading=next;failed=false;
    }catch{
      if(job!==pending)return;
      failed=true;
    }finally{clearTimeout(timeout)}
    pending=null;
    const t=now();
    due=failed?t+5*minute:(Math.floor(t/(15*minute))+1)*15*minute+15000;
    tick();
  }
  function tick(){
    clearTimeout(timer);
    if(stopped||page.hidden){cancel();return}
    const t=now();
    if(reading&&(t-reading.time>45*minute||reading.time-t>5*minute))reading=null;
    const refresh=!pending&&(t>=due||due-t>16*minute);
    if(refresh)void load();
    report(tartuSky(t),reading,failed,!!pending);
    timer=setTimeout(tick,Math.min(minute-t%minute+25,pending?minute:due-t));
  }
  page.addEventListener('visibilitychange',tick);
  tick();
  return {
    retry(){if(!pending){due=0;tick()}},
    stop(){stopped=true;cancel();page.removeEventListener('visibilitychange',tick)}
  };
}
