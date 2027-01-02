import {mm,deskPoint} from './dimensions.js';

// All deck parts, collision bounds and picking share the same millimetre space.
// The origin is the centre of the front edge, on the walnut cabinet.
// The deck and speaker form the left section of the sideboard. Reference
// its real front corner so the veneer seams stay closed as the room moves.
const corner=deskPoint([-8.3,-4.3,0]);
export const cdStand=Object.freeze({left:-214,right:214,front:-26,
  back:(deskPoint([0,4.3,0])[1]-corner[1])/mm-26});
export const cdOrigin=[corner[0]-cdStand.right*mm,corner[1]-cdStand.front*mm,corner[2]];
export const cdPoint=p=>p.map((n,i)=>cdOrigin[i]+mm*n);
export const cdFrame=(x=0,y=0,z=0)=>({center:cdPoint([x,y,z]),right:[1,0,0],up:[0,1,0],normal:[0,0,1]});
export const cdButtons=[
  {x:-165,width:28,label:'OPEN / CLOSE',action:'advance'},
  {x:54,width:26,label:'PREV',action:'previous'},
  {x:85,width:26,label:'NEXT',action:'next'},
  {x:119,width:26,label:'STOP',action:'stop'},
  {x:160,width:46,label:'PLAY / PAUSE',action:'toggle'}
];
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
export function cdLayout(item){
  // Box sets use a single removable carrier on the deck.
  const w=Math.min(170,Math.max(126,item.depthMm||142));
  const h=Math.min(165,Math.max(124,item.heightMm||125));
  const d=Math.min(34,Math.max(item.kind==='double'?8:5.2,item.thickness||10.4));
  return {w,h,d,x:item.kind==='digipak'?w/2:Math.min(w-62,w/2+6),y:107,hinge:102+(item.kind==='double'?.5:.76)*d};
}
export function cdParkedCase(item){
  const {w,y,d}=cdLayout(item);
  return cdFrame(w/2,y,102+d/2);
}

// The very same path runs backwards on eject and return. First clear the
// spindle, then travel above the chassis, then lower inside the drawer lip.
export function cdPose(item,position,book){
  const {x,y,hinge}=cdLayout(item);
  const drawerOpen=ease(position)*(1-ease(position-2));
  // A listener can open the jewel case without touching the transport.
  const open=Math.max(drawerOpen,book?.lid||0);
  const swing=open*Math.PI*.993,c=Math.cos(swing),s=Math.sin(swing);
  // Clear the hub in its own plane before tipping the disc. Level it
  // again before the final vertical drop into the 120 mm recess.
  const slide=ease((position-1.14)/.59),rise=ease((position-1)/.32),fall=ease((position-1.67)/.33);
  const lean=ease((position-1.085)/.28)*(1-ease((position-1.53)/.22));
  const pitch=.48*lean;
  const trayY=74-157*drawerOpen;
  const lid={...cdFrame(0,y,hinge),right:[c,0,s],normal:[-s,0,c]};
  // Slide along the guides until the trailing edge clears the inner
  // clips. Then lift above the spindle, still within the desk camera.
  const p=book?.slide||0,dx=-116*p,dz=-.35*p-14*ease((p-.83)/.17);
  const paper={...lid,center:cdPoint([c*dx-s*dz,y,hinge+s*dx+c*dz])};
  // The left disc sits face-in on the lid. Rotate with that lid all
  // the way to its stop, then lift vertically free of the retaining hub.
  const twin=item.kind==='double',left=twin&&item.medium!==2;
  const onLid={...cdFrame(x*c-1.5*s,y,hinge+x*s+1.5*c),right:[-c,0,-s],normal:[s,0,-c]};
  const onBase=cdFrame(x,y,hinge-1.5);
  const rest=left?onLid:onBase;
  const other=twin?(left?onBase:onLid):null;
  if(position<=1)return {lid,paper,disc:rest,other,base:cdFrame(0,y,102),drawer:cdFrame(-54,trayY,60),open};
  const disc=cdFrame(mix(left?x*c-1.5*s:x,-54,slide),mix(y,trayY,slide),
    mix(mix(left?hinge+x*s+1.5*c:hinge-1.5,209,rise),60,fall));
  disc.up=[0,Math.cos(pitch),Math.sin(pitch)];
  disc.normal=[0,-Math.sin(pitch),Math.cos(pitch)];
  const bank=(left?(Math.PI-swing)*(1-ease((position-1.07)/.23)):0)+(left?-.065:.095)*lean;
  if(bank){
    const ca=Math.cos(bank),sa=Math.sin(bank);
    disc.right=[ca,0,-sa];
    for(const v of [disc.up,disc.normal]){v[0]=sa*v[2];v[2]*=ca}
  }
  return {lid,paper,disc,other,base:cdFrame(0,y,102),drawer:cdFrame(-54,trayY,60),open};
}

export function cdDigits(state){
  if(!state||state.position!==3)return null;
  const seconds=Math.min(5999,Math.max(0,Math.floor(state.seconds||0)));
  const two=n=>String(n).padStart(2,'0');
  return two(Math.min(99,Math.max(1,state.number||1)))+two(Math.floor(seconds/60))+two(seconds%60);
}

// Only project onto the actual visible surfaces. The side and rear are inert.
export function cdHit(rig,x,y,state){
  if(!rig?.perspective||!state)return null;
  const origin=rig.eye.map((v,i)=>(v-cdOrigin[i])/mm);
  const ray=rig.front.map((v,i)=>-v+(rig.right[i]*(x-rig.ox)+rig.up[i]*(rig.oy-y))/rig.focal);
  const at=(axis,plane)=>{
    const t=(plane-origin[axis])/ray[axis];
    return t>0&&Number.isFinite(t)?origin.map((v,i)=>v+t*ray[i]):[];
  };
  if(origin[1]<0){
    const [u,,z]=at(1,-4);
    if(z>=17&&z<=43){
      const key=cdButtons.find(b=>Math.abs(u-b.x)<=b.width/2+2);
      if(key)return key.action;
    }
    if(u>=-136&&u<=28&&z>=46&&z<=70)return 'advance';
  }
  if(origin[2]>102){
    const {w,h,d,y:mid}=cdLayout(state.item);
    const [u,v]=at(2,102+d);
    if(Math.abs(v-mid)<=h/2&&u<=w&&u>=(state.position===1||state.position===2?-w:0))return 'advance';
    const [a,b]=at(2,60);
    if((state.position===1||state.position===2)&&a>=-132&&a<=24&&b>=-158&&b<=0)return 'advance';
  }
  return null;
}
