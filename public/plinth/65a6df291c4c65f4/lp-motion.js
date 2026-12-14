import {mm,spindle} from './dimensions.js';
import {sleeve,standPoint} from './sleeve-display.js';
import {printSurface} from './pressings.js';

export const discRadius=150.8*mm;
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const offset=(p,a,k)=>p.map((v,i)=>v+a[i]*k);
const vertical=[0,0,1];
const yaw=Math.atan2(sleeve.right[1],sleeve.right[0]);
const lean=Math.asin(sleeve.normal[2]);
function pose(center,yaw,lean){
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(lean),b=Math.sin(lean);
  return {center,right:[c,s,0],up:[-s*b,c*b,a],normal:[s*a,-c*a,b]};
}

// One reversible path. 0 is inside the jacket, 1 is clear of the pocket,
// 2 is seated. Both pieces rise together until the edge clears the woodwork.
export function transferPose(item,t){
  const {depthMm:w,heightMm:h,thickness:d}=item;
  const start=standPoint(w,w/2,h/2,d/2);
  const rise=smooth(t/.27),slide=smooth((t-.21)/.52),free=smooth((t-.73)/.27);
  const raised=offset(offset(start,vertical,1.67),[0,-1,0],.83);
  const jacket=pose(mix(start,raised,rise*(1-free)),yaw,lean);
  const out=offset(mix(start,raised,rise),sleeve.right,((w/2+156)*mm)*slide);
  const ready=[-1.42,-1.92,1.18];
  // Lay the LP flat in front of the player. The horn hangs over the
  // spindle, so slide it under the bell, below the parked reproducer.
  const flat=smooth((t-1)/.39),approach=smooth((t-1.08)/.46);
  const across=smooth((t-1.46)/.32),lower=smooth((t-1.79)/.21);
  const over=offset(spindle,vertical,.17);
  const edge=[-.69,-1.89,over[2]];
  let center=mix(mix(mix(out,ready,free),edge,approach),over,across);
  center[2]+=.15*Math.sin(Math.PI*flat);
  center=mix(center,spindle,lower);
  // The wrist starts turning only after the trailing edge clears the sleeve.
  // Align the centre hole, then descend on the spindle axis alone.
  const wrist=.12*Math.sin(Math.PI*free)**2-.09*Math.sin(Math.PI*flat)**2;
  const disc=pose(center,yaw*(1-flat)+wrist,lean+(.49-lean)*free+(Math.PI/2-.49)*flat);
  return {jacket,disc};
}

export const inTransit=lp=>lp?.position>0&&lp.position<2;
export const raisedJacket=lp=>lp?.position>0&&lp.position<1;
export const barePlatter=lp=>!!lp&&lp.position<2;
export function driveState(lp,playing,track,progress){
  if(!lp)return {playing,track,progress};
  return {playing:lp.position===2&&lp.playing,track:lp.track,progress:lp.progress};
}

// Only publisher-approved art or the public title plate is printed on the LP.
export function lpPaper(item,size=512){
  if(item.medium&&!item.art?.disc){
    const c=document.createElement('canvas');c.width=c.height=size;
    const g=c.getContext('2d');g.scale(size/512,size/512);
    g.fillStyle=item.color;g.fillRect(0,0,512,512);
    g.strokeStyle=item.ink;g.lineWidth=4;g.beginPath();g.arc(256,256,230,0,Math.PI*2);g.stroke();
    g.fillStyle=item.ink;g.textAlign='center';g.font='bold 34px Arial';g.fillText(item.artist,256,127,310);
    g.font='italic 29px Georgia';g.fillText(item.title,256,173,352);
    g.font='bold 56px Arial';g.fillText('LP 0'+item.medium,256,382,256);
    return c;
  }
  const paper=item.art?.disc||printSurface(item,'front',size);
  if(paper.getContext&&paper.width===size&&paper.height===size)return paper;
  const tile=document.createElement('canvas');tile.width=tile.height=size;
  tile.getContext('2d').drawImage(paper,0,0,size,size);
  return tile;
}

export function travelingPrint(item){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const g=c.getContext('2d',{alpha:false});
  g.translate(512,512);g.fillStyle='#161518';g.fillRect(-512,-512,1024,1024);
  const ring=(r,w,color)=>{
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.strokeStyle=color;g.lineWidth=w;g.stroke();
  };
  for(let i=195;i<504;i+=2)ring(i,.9,'rgba(215,204,192,'+(.065+.025*Math.sin(i*.62))+')');
  for(const r of [197,229,306,354,412,466,502]){
    ring(r,4,'#08070b');ring(r+2,1.2,'#817879');
  }
  const gloss=g.createConicGradient(.25,0,0);
  for(const t of [0,.5]){
    for(const [v,a] of [[0,0],[.12,.03],[.18,.22],[.19,.14],[.24,.035],[.39,0],[.45,.07],[.5,0]]){
      gloss.addColorStop(t+v,'rgba(236,223,202,'+a+')');
    }
  }
  g.fillStyle=gloss;g.fillRect(-512,-512,1024,1024);
  ring(508,4,'#676065');ring(175,4,'#050508');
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
