import {labelOf,sideOf,pressingMap} from './pressing-finish.js';
import {DESK_X,DESK_Y} from './bay-anchors.js';
import {mm,spindle} from './dimensions.js';
import {sleeve,standPoint} from './sleeve-display.js';

export const discRadius=150.8*mm;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const offset=(p,a,k)=>p.map((v,i)=>v+a[i]*k);
const yaw=Math.atan2(sleeve.right[1],sleeve.right[0]);
const lean=Math.asin(sleeve.normal[2]);
function pose(center,yaw,lean){
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(lean),b=Math.sin(lean);
  return {center,right:[c,s,0],up:[-s*b,c*b,a],normal:[s*a,-c*a,b]};
}

// A folded 307 mm paper sleeve clears the 301.6 mm pressing. Do not
// force this stock into smaller or unusually thin user-measured packages.
export const fitsInner=item=>item.depthMm>=309&&item.heightMm>=309&&item.thickness>=2.9;

// 0 is in the jacket, 1 is the free LP and 2 is seated on the spindle.
// Pinch the rim at the notch, pushing the empty paper back into the jacket
// while holding the record steady. Reverse that same path to put it away.
export function transferPose(item,t){
  const {depthMm:w,heightMm:h,thickness:d}=item;
  const start=standPoint(w,w/2,h/2,d/2);
  // Clear the enamel clock vertically before reaching across its face.
  const free=smooth((t-.76)/.24);
  function hold(u){
    const across=smooth(u/.24),forward=smooth((u-.09)/.15);
    // Offset the yaw-induced sideways travel so the mouth never catches
    // the free disc as the jacket moves behind the clock again.
    const x=1.23*across+1.47*Math.tan(yaw)*(forward-across);
    return [start[0]+x,start[1]-1.47*forward,start[2]+1.43*smooth(u/.135)];
  }
  const jacket=pose(hold(Math.min(t,1-t)),yaw,lean);
  const paper=fitsInner(item);
  const slide=smooth((t-.21)/(paper?.24:.5));
  const reach=(w/2+159)*mm*slide;
  const out=offset(hold(t),sleeve.right,reach);
  const inner=paper?pose(offset(jacket.center,sleeve.right,reach*(1-smooth((t-.51)/.24))),yaw,lean):null;
  const ready=[DESK_X-1.42,DESK_Y-1.92,1.18];
  // Lay the LP flat in front of the player. The horn hangs over the
  // spindle, so slide it under the bell, below the parked reproducer.
  const flat=smooth((t-1)/.39),approach=smooth((t-1.08)/.46);
  const across=smooth((t-1.46)/.32),lower=smooth((t-1.79)/.21);
  const over=offset(spindle,[0,0,1],.17);
  const edge=[DESK_X-.69,DESK_Y-1.89,over[2]];
  let center=mix(mix(mix(out,ready,free),edge,approach),over,across);
  center[2]+=.15*Math.sin(Math.PI*flat);
  center=mix(center,spindle,lower);
  // The wrist starts turning only after the trailing edge clears the sleeve.
  // Align the centre hole, then descend on the spindle axis alone.
  const wrist=.12*Math.sin(Math.PI*free)**2-.09*Math.sin(Math.PI*flat)**2;
  const disc=pose(center,yaw*(1-flat)+wrist,lean+(.49-lean)*free+(Math.PI/2-.49)*flat);
  return inner?{jacket,inner,disc}:{jacket,disc};
}

export const inTransit=lp=>lp?.position>0&&lp.position<2;
export const raisedJacket=lp=>lp?.position>0&&lp.position<1;
export const barePlatter=lp=>!!lp&&lp.position<2;
export function driveState(lp,playing,track,progress){
  if(!lp)return {playing,track,progress};
  return {playing:lp.position===2&&lp.playing,track:lp.track,progress:lp.progress};
}

// Only publisher-approved art or the public title plate is printed on the LP.
export function lpPaper(item,size=512,reverse=false){
  const image=labelOf(item,reverse);
  if(image){
    const tile=document.createElement('canvas');tile.width=tile.height=size;
    const g=tile.getContext('2d');g.imageSmoothingQuality='high';
    g.fillStyle=item.color||'#fff';g.fillRect(0,0,size,size);
    g.drawImage(image,0,0,size,size);
    return tile;
  }
  // A published disc print covers the full pressing. Sample its centre
  // in source-pixel coordinates, including when both images are 512 px.
  if(!reverse&&item.art?.disc){
    const scan=item.art.disc,w=scan.naturalWidth||scan.width,h=scan.naturalHeight||scan.height;
    const label=document.createElement('canvas');label.width=label.height=size;
    const g=label.getContext('2d'),k=100/301.6;
    g.imageSmoothingQuality='high';
    g.drawImage(scan,w*(1-k)/2,h*(1-k)/2,w*k,h*k,0,0,size,size);
    return label;
  }
  // The sleeve, viewer and platter share one plate for an unscanned side.
  const tile=document.createElement('canvas');tile.width=tile.height=size;
  const c=tile.getContext('2d'),tau=2*Math.PI;
  c.translate(size/2,size/2);c.scale(size/396,size/396);
  c.fillStyle=item.color;c.fillRect(-198,-198,396,396);
  function circle(r,stroke,w){
    c.beginPath();c.arc(0,0,r,0,tau);
    c.lineWidth=w;c.strokeStyle=stroke;c.stroke();
  }
  function text(s,y,font,max,ink=item.ink,x=0){
    c.font=font;c.fillStyle=ink;c.textAlign='center';c.fillText(s,x,y,max);
  }
  function ringText(s,r,angle,step,font,ink){
    c.save();c.rotate(angle-step*(s.length-1)/2);
    for(const ch of s){text(ch,-r,font,step*r*1.35,ink);c.rotate(step)}
    c.restore();
  }
  circle(196,'#040405',3);
  circle(190,item.ink,.9);circle(169,item.ink,1.2);
  if(item.public===true){
    // Public data does not establish a manufacturer, mix, speed, side or
    // matrix code. Label this as Plinth stationery rather than a facsimile.
    ringText(item.discCount===2?'PLINTH    •    LP 0'+(item.medium||1):'PLINTH    •    SHELF LABEL',175,0,.068,'bold 11px sans-serif',item.ink);
    text(sideOf(item,reverse),10,'bold 25px sans-serif',40,item.ink,118);
    text(item.artist,-74,'bold 37px sans-serif',249);
    c.fillStyle=item.accent;
    c.fillRect(-127,-55,254,5);
    const lines=[];
    let current='';
    for(const word of item.title.split(/\s+/)){
      const next=current?current+' '+word:word;
      if(current&&next.length>22&&lines.length<2){lines.push(current);current=word}
      else current=next;
    }
    lines.push(current);
    const size=lines.length===1?32:lines.length===2?24:20;
    lines.forEach((s,n)=>text(s,[0,78,62,54][lines.length]+n*(size+2),
      'italic bold '+size+'px Georgia, serif',n===2?225:255));
    const line=[item.year,item.catalog].filter(Boolean).join('   /   ');
    if(line)text(line,126,'bold 15px monospace',184);
  }else{
    ringText(item.label+'  •  '+item.year+'  •  TARTU  •  '+item.catalog,175,0,.063,'bold 10px sans-serif',item.ink);
    ringText('STEREO   •   33 ⅓   •   LONG PLAY',182,Math.PI,.062,'bold 9px sans-serif',item.ink);
    text(item.label,-98,'900 55px Georgia, serif',177);
    c.fillStyle=item.ink;
    c.fillRect(-127,-84,254,1.4);
    text(item.title,-47,'bold 32px Georgia, serif',281);
    text('33 ⅓',6,'bold 16px sans-serif',58,item.ink,-115);
    text(sideOf(item,reverse),9,'bold 26px sans-serif',50,item.ink,123);
    text(item.artist.toUpperCase(),61,'bold 31px sans-serif',270);
    text(item.catalog,96,'bold 17px monospace',201);
    text('STEREO',124,'13px sans-serif',153);
  }
  return tile;
}

export function travelingPrint(item){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const map=pressingMap(item,1024);
  const g=c.getContext('2d',{alpha:!!map});
  g.translate(512,512);
  if(map){
    g.drawImage(map,-512,-512);map.width=0;
    g.globalCompositeOperation='source-atop';
  }else{g.fillStyle='#161518';g.fillRect(-512,-512,1024,1024)}
  const ring=(r,w,color)=>{
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.strokeStyle=color;g.lineWidth=w;g.stroke();
  };
  if(!map&&item.art?.disc){
    g.imageSmoothingQuality='high';
    g.drawImage(item.art.disc,-512,-512,1024,1024);
    ring(510,4,'#363037');
    if(!labelOf(item))return c;
  }else{
    for(let i=195;i<504;i+=2)ring(i,.9,'rgba(215,204,192,'+(.065+.025*Math.sin(i*.62))+')');
    for(const r of [197,229,306,354,412,466,502]){
      ring(r,4,map?'#230f1b3d':'#08070b');ring(r+2,1.2,map?'#fff9e355':'#817879');
    }
    const gloss=g.createConicGradient(.25,0,0);
    for(const t of [0,.5]){
      for(const [v,a] of [[0,0],[.12,.03],[.18,.22],[.19,.14],[.24,.035],[.39,0],[.45,.07],[.5,0]]){
        gloss.addColorStop(t+v,'rgba(236,223,202,'+a+')');
      }
    }
    g.fillStyle=gloss;g.fillRect(-512,-512,1024,1024);
    g.globalCompositeOperation='source-over';
    ring(508,4,map?'#1e1821a3':'#676065');ring(175,4,'#050508');
  }
  g.beginPath();g.arc(0,0,172,0,Math.PI*2);g.clip();
  g.drawImage(lpPaper(item),-172,-172,344,344);
  ring(16,3,'#201e1c');return c;
}

// A two-sided pressed disc with an actual centre hole, pressed faces and outer wall.
export function discMesh(quad,uv,solid){
  const p=(a,r,z)=>[Math.cos(a)*r*mm,Math.sin(a)*r*mm,z*mm];
  const tex=(a,r)=>[.5+.5*Math.cos(a)*r/150.8,.5-.5*Math.sin(a)*r/150.8]
    .map((v,i)=>uv[0][i]+v*(uv[2][i]-uv[0][i]));
  for(let i=0;i<160;i++){
    const a=2*Math.PI*i/160,b=2*Math.PI*(i+1)/160;
    const face=[tex(a,3.65),tex(a,150.8),tex(b,150.8),tex(b,3.65)];
    for(const z of [.85,-.85])quad(p(a,3.65,z),p(a,150.8,z),p(b,150.8,z),p(b,3.65,z),face,[1,1,1]);
    for(const r of [3.65,150.8])quad(p(a,r,.85),p(b,r,.85),p(b,r,-.85),p(a,r,-.85),solid,[.075,.066,.07],[1,1,.46,.46]);
  }
}

// Both sides and their turned edges are geometry. A real hole in each
// sheet reveals the selected label and later the room behind it. The
// two faces bow away from the vinyl a little between the glued seams.
export function innerMesh(quad,solid){
  const n=96,half=153.5,cut=51.5;
  const paper=[.984,.943,.853],edge=[.71,.62,.48];
  const point=(x,y,z)=>[x*mm,y*mm,z*mm];
  function spoke(i,front){
    const a=2*Math.PI*(i%n)/n,x=Math.cos(a),y=Math.sin(a);
    const reach=half/Math.max(Math.abs(x),Math.abs(y));
    const open=x>0&&Math.abs(x)>Math.abs(y);
    const notch=open&&front?11*Math.max(0,1-(y*reach/34)**2):0;
    const z=front?1:-1;
    const ripple=.032*Math.sin(5*a)+.019*Math.cos(13*a);
    const tint=.982+.027*y-.012*x+ripple*.28;
    const limit=point(x*reach-notch,y*reach,z*1.04);
    // A restrained ring impression just inside the folded edges.
    const r=Math.min(reach-5,144);
    return {limit,tint,rim:point(x*cut,y*cut,.94*z),ring:[
      point(x*cut,y*cut,1.05*z),point(x*52.4,y*52.4,1.09*z),
      point(x*r,y*r,(1.085+ripple)*z),limit
    ]};
  }
  for(let i=0;i<n;i++){
    const [a,b,c,d]=[spoke(i,true),spoke(i+1,true),spoke(i,false),spoke(i+1,false)];
    for(const [u,v] of [[a,b],[d,c]]){
      const k=[.68,.98,1,.87];
      for(let j=0;j<3;j++)quad(u.ring[j],u.ring[j+1],v.ring[j+1],v.ring[j],solid,paper,
        [u.tint*k[j],u.tint*k[j+1],v.tint*k[j+1],v.tint*k[j]]);
    }
    quad(a.ring[0],b.ring[0],b.rim,a.rim,solid,edge);
    quad(c.ring[0],d.ring[0],d.rim,c.rim,solid,edge);
    if(i>=n/8&&i<7*n/8)quad(b.limit,a.limit,c.limit,d.limit,solid,edge);
  }
  // Mitred flaps with a thin contact line and a highlight on the crease.
  for(const sign of [-1,1]){
    const flap=(x,y)=>point(x*(half-1-(half-y)*.85),sign*y,1.22);
    const bands=[[139,.7],[140,.78],[140.5,1.02],[151,.94],[152.9,.81]];
    for(let i=1;i<bands.length;i++){
      const [a,l]=bands[i-1],[b,h]=bands[i];
      quad(flap(-1,a),flap(1,a),flap(1,b),flap(-1,b),solid,paper,[l,l,h,h]);
    }
  }
}
