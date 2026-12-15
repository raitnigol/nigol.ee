import {deskPoint,playerPoint} from './dimensions.js';
import {FURNITURE,PLAYER} from './bay-anchors.js';
import {sleeve,sleevePoint} from './sleeve-display.js';

// Linear parts are expressed in the same coordinates as the Blender meshes.
export const clockCenter=deskPoint([-6.96,-3.04,.93]), crankCenter=[3.09,-.58,1.155];
const clockAxis=[-Math.sin(.51),Math.cos(.51),0], TAU=2*Math.PI;
export const pressings={
  black:{label:'Black',pigment:[0,0,0],chip:'#22211f'},
  cherry:{label:'Cherry',pigment:[.69,.041,.088],chip:'#a01f35'},
  amber:{label:'Amber',pigment:[.84,.39,.046],chip:'#db8130'},
  jade:{label:'Jade',pigment:[.065,.51,.405],chip:'#259982'}
};
const localTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Tallinn',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
export const clockTime=ms=>localTime.format(ms);
// Rodrigues rotation, column-major for both vertex paths.
function shaft(pin,[x,y,z],angle){
  const c=Math.cos(angle),s=Math.sin(angle),v=1-c;
  return {pin,m:[c+x*x*v,x*y*v+z*s,x*z*v-y*s,x*y*v-z*s,c+y*y*v,y*z*v+x*s,x*z*v+y*s,y*z*v-x*s,c+z*z*v]};
}
export function clockHands(ms){
  const [h,m,s]=clockTime(ms).split(':').map(Number);
  const minutes=m+s/60;
  return {8:shaft(clockCenter,clockAxis,TAU*(h+minutes/60)/12),
    9:shaft(clockCenter,clockAxis,TAU*minutes/60),10:shaft(clockCenter,clockAxis,TAU*s/60)};
}
export function createDeskMotion(){
  let poses=clockHands(Date.now()),winding=0,previous=0,dirty=false;
  poses[11]=shaft(crankCenter,[1,0,0],0);
  return {
    poses,
    sync(time){Object.assign(poses,clockHands(time));dirty=true},
    wind(){if(winding)return false;winding=.00001;return true},
    step(dt,reduced,playing){
      const changed=dirty||winding>0;
      dirty=false;
      let turn=0;
      if(winding){
        winding=reduced?1:Math.min(1,winding+dt/1.48);
        const t=winding*winding*(3-2*winding);
        poses[11]=shaft(crankCenter,[1,0,0],-2*TAU*t);
        if(!playing&&!reduced)turn=(t-previous)*1.75*TAU;
        previous=t;
        if(winding===1)winding=previous=0;
      }
      return {turn,changed,active:winding>0};
    }
  };
}

// Use the active camera so a hit follows the actual object when the view changes.
function screen(rig,p){
  const dot=d=>d.reduce((sum,n,i)=>sum+n*(p[i]-rig.eye[i]),0);
  const depth=-dot(rig.front);
  if(depth<=rig.near)return null;
  const scale=rig.perspective?rig.focal/depth:rig.scale;
  return [rig.ox+scale*dot(rig.right),rig.oy-scale*dot(rig.up),scale];
}
export function deskHit(rig,canvas,event){
  const rect=canvas.getBoundingClientRect();
  const x=(event.clientX-rect.left)*rig.width/rect.width,y=(event.clientY-rect.top)*rig.height/rect.height;
  const near=(p,r)=>{
    const q=screen(rig,p);
    return q && Math.hypot(x-q[0],y-q[1])<=Math.max(r*q[2],11*rig.width/rect.width);
  };
  if(rig.front[0]>-.08&&(near(playerPoint([3.52,-.89,.66]),.36*PLAYER)||near(playerPoint([3.12,-.66,1.08]),.27*PLAYER)))return 'wind';
  if(!rig.perspective)return '';
  if(near(clockCenter,.83*FURNITURE))return 'timer';
  if(near(deskPoint([6.01,2.13,4.35]),1.48*FURNITURE)||near(deskPoint([6.01,2.13,1.19]),.65*FURNITURE)||near(deskPoint([4.97,1.27,2.31]),.32*FURNITURE))return 'light';
  const face=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>screen(rig,sleevePoint((u-.5)*sleeve.width,v*sleeve.height)));
  if(face.every(Boolean)){
    const cross=face.map(([a,b],i)=>{
      const [c,d]=face[(i+1)%4];return (x-a)*(d-b)-(y-b)*(c-a);
    });
    if(cross.every(f=>f>=0)||cross.every(f=>f<=0))return 'vinyl';
  }
  return '';
}

export function createSleepTimer({pause,onChange,now=Date.now}){
  let deadline=0,timer;
  function cancel(){
    clearTimeout(timer);deadline=0;onChange(0);
  }
  function check(){
    if(!deadline)return;
    const remaining=deadline-now();
    if(remaining>0){
      clearTimeout(timer);
      timer=setTimeout(check,Math.min(remaining,30000));
      return;
    }
    cancel();
    pause();
  }
  function start(minutes){
    if(![15,30,45,60].includes(minutes))throw new Error('Choose a timer duration.');
    deadline=now()+minutes*60000;onChange(deadline);check();
  }
  return {start,cancel,check,get deadline(){return deadline}};
}
