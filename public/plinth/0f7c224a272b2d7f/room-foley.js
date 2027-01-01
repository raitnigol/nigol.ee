// Short, deterministic mono recordings synthesized at first use. Material
// resonances decay independently of the much shorter contact that excites them.
export const sampleRate=24000;
const tau=Math.PI*2;
const lengths={
  button:.103,latch:.18,close:.2,hub:.15,seat:.22,brake:.17,crank:1.49,
  needle:.24,lift:.14,land:.22,paper:.31,sleeve:.56,case:.30,step:.36,
  motor:.5,surface:3.6,rain:3.98,breeze:4,hinge:.45,sofa:.5,courtyard:4
};
export const voices=Object.keys(lengths);
export function synthesize(name,variant=0){
  if(!Object.hasOwn(lengths,name))throw RangeError('Unknown room sound');
  const rate=sampleRate,duration=lengths[name],n=Math.round(duration*rate);
  const a=new Float32Array(n);
  let seed=(0x1fd7509+variant*65537+voices.indexOf(name)*53101)>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const jitter=()=>rand()*2-1;
  function impact(at,volume,tones,decay){
    const first=Math.round(at*rate);
    for(let k=0;k<tones.length;k++){
      const w=tau*tones[k]*(1+.016*jitter())/rate;
      const loss=Math.exp(-1/(rate*decay/(1+k*.45)));
      let level=volume/(1+k*.35);
      // The short attack avoids a discontinuity at the first sample.
      for(let i=first;i<n&&level>.00004;i++,level*=loss)
        a[i]+=level*Math.sin(w*(i-first))*Math.min(1,(i-first)/5);
    }
  }
  // Two one-pole filters delimit the grain band. Random modulation at a
  // second timescale breaks a long drag into many small stick-slip bursts.
  function grain(at,length,amplitude,low,high,attack=.08,flutter=0){
    const first=Math.round(at*rate),samples=Math.round(length*rate);
    const l=1-Math.exp(-tau*low/rate),h=1-Math.exp(-tau*high/rate);
    let dark=0,light=0,ripple=1,goal=1;
    for(let j=0;j<samples&&j+first<n;j++){
      const t=j/samples,s=jitter();
      if(flutter&&j%137===0)goal=1+flutter*jitter();
      ripple+=(goal-ripple)*.09;
      dark+=(s-dark)*l;light+=(s-light)*h;
      const envelope=t<attack?t/attack:((1-t)/(1-attack))**2;
      a[first+j]+=(light-dark)*amplitude*envelope*ripple;
    }
  }
  function snap(t,v,scale=1){
    impact(t,v,[808*scale,1645*scale,2780*scale,3960*scale],.009);
    grain(t,.019,v*1.35,750,9500,.025);
  }
  function wood(t,v){
    impact(t,v,[109,179,311,624],.033);
    grain(t,.087,v*1.4,71,1200,.055,.5);
  }
  switch(name){
    case 'sofa':
      grain(0,.39,.38,120,1250,.3,.45);wood(.14,.08);
      grain(.24,.24,.13,140,2100,.18,.53);break;
    case 'hinge':
      wood(.002,.106);snap(.013,.113,.52);
      grain(.04,.37,.09,160,1030,.37,.66);
      impact(.15,.021,[327,660,979],.091);break;
    case 'breeze':{
      let low=0,high=0;
      for(let i=0;i<n;i++){
        const s=jitter(),t=i*tau/n;
        low+=.032*(s-low);high+=.31*(s-high);
        const gust=.8+.15*Math.sin(t)+.09*Math.sin(t*3);
        a[i]=gust*(low*.25+(high-low)*.042);
      }
      break;
    }
    case 'courtyard':{
      // Played at one third speed. Distant tyres swell and recede through
      // a softer bed of road noise, without a sharp repeating landmark.
      let rumble=0,road=0,air=0;
      for(let i=0;i<n;i++){
        const s=jitter(),t=tau*i/n;
        rumble+=.048*(s-rumble);road+=.24*(s-road);air+=.78*(s-air);
        const passing=.5-.5*Math.cos(t);
        a[i]=rumble*(.12+.10*passing)+(road-rumble)*(.055+.055*passing**3)+
          (air-road)*(.012+.006*Math.sin(3*t));
      }
      break;
    }
    case 'button':
      snap(.002,.25,.83);snap(.031,.14,1.3);break;
    case 'latch':
      grain(0,.084,.26,430,4800,.34,.65);snap(.033,.31,1.37);snap(.046,.16,.82);
      impact(.065,.065,[692,1487,3182],.019);break;
    case 'close':
      snap(.002,.22,.71);snap(.014,.42,1.16);impact(.014,.13,[348,645,1220],.025);break;
    case 'hub':
      snap(.003,.22,1.84);snap(.011,.19,1.13);impact(.018,.064,[575,1632,2926],.027);break;
    case 'seat':
      impact(0,.21,[285,583,959,1330],.023);snap(.004,.13,.91);snap(.029,.086,1.13);break;
    case 'brake':
      impact(.002,.19,[163,334,640],.025);snap(.005,.22,.56);snap(.026,.11,.73);break;
    case 'land':
      wood(.002,.22);snap(.009,.10,.53);grain(.031,.105,.18,115,3000,.23,.7);break;
    case 'case':
      grain(0,.21,.23,420,5900,.24,.71);snap(.015,.13,1.24);snap(.13,.08,.92);break;
    case 'sleeve':
      grain(0,.34,.44,310,3370,.41,.42);grain(.16,.33,.31,810,5940,.31,.52);
      grain(.24,.27,.15,175,2500,.68,.5);break;
    case 'paper':
      grain(.002,.14,.27,1120,7900,.4,.7);grain(.054,.22,.29,640,4400,.43,.58);
      grain(.179,.07,.29,230,1900,.1,.64);break;
    case 'step':{
      const k=.95+rand()*.1,roll=.058+rand()*.034;
      grain(0,.12,.17,530,4300,.24,.68);wood(.024,.23*k);
      impact(.023,.2,[62*k,87*k],.048);
      grain(roll,.19,.31,110,1710,.18,.72);
      grain(roll+.022,.16,.105,410,4700,.29,.85);
      impact(roll,.087,[147*k,256*k],.022);break;
    }
    case 'needle':
      impact(.004,.19,[84,142,393],.035);grain(.001,.036,.65,650,8400,.025);
      grain(.021,.18,.19,210,6300,.12,.7);break;
    case 'lift':
      grain(.002,.048,.3,425,8500,.13);impact(.019,.084,[231,548,2834],.014);break;
    case 'crank':
      for(let j=1;j<=28;j++){
        // Two turns with ease-in and ease-out, matching the crank shaft.
        const t=1.48*(.5-Math.sin(Math.asin(1-j/14)/3));
        snap(t,.058+rand()*.065,.56+rand()*.06);
        if(j%7===1)impact(t,.086,[226,448],.034);
      }
      break;
    case 'motor':{
      // All oscillators complete a whole number of cycles in half a second.
      let smooth=0;
      for(let i=0;i<n;i++){
        const w=i*tau/rate,p=w*192+.42*Math.sin(12*w)+.17*Math.sin(24*w);
        smooth+=.31*(jitter()-smooth);
        const wheel=1+.14*Math.cos(w*28)+.11*Math.sin(76*w);
        a[i]=wheel*(.055*Math.sin(p)+.037*Math.sin(2*p)+.017*Math.sin(5*p)+.093*smooth);
      }
      break;
    }
    case 'rain':{
      // Diffuse hiss behind a closed window, with a second layer of tiny
      // resonances where the drops strike the metal sill.
      let low=0,high=0;
      for(let i=0;i<n;i++){
        const s=jitter();
        low+=.032*(s-low);high+=.47*(s-high);
        a[i]=.29*(high-low)+.25*low;
      }
      for(let i=0;i<148;i++){
        const t=rand()*(duration-.045),v=.04+.14*rand()**3;
        grain(t,.009+.019*rand(),v,590,5700,.03);
        impact(t,v*.4,[620+rand()*1410,2900+rand()*500],.005+.008*rand());
      }
      break;
    }
    case 'surface':{
      // Two revolutions at 33 1/3 rpm. A few quiet recurring ticks plus a
      // different dust pattern in each groove, well below the music.
      let bass=0,mid=0;
      for(let i=0;i<n;i++){
        const r=jitter();bass+=(r-bass)*.025;mid+=(r-mid)*.65;
        a[i]=(.009*mid+.028*bass)*(1+.17*Math.sin(tau*i*2/n));
      }
      for(let j=0;j<142;j++){
        const at=rand()*(duration-.018),v=.016+.132*rand()**5;
        grain(at,.001+rand()*.006,v,370,9600,.05);
        if(v>.09)impact(at,v*.25,[347,1745],.0025);
      }
      for(const at of [.48,2.28])grain(at,.009,.12,650,8200,.015);
      break;
    }
  }
  // Smooth both edges, including the wrap of the looped sounds.
  const taper=name==='motor'||name==='surface'||name==='rain'?12:100;
  for(let i=0;i<n;i++)a[i]=Math.tanh(a[i])*Math.min(1,i/6,(n-1-i)/taper);
  return a;
}
