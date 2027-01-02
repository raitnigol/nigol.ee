import {cdParkedCase,cdPoint} from './cd-motion.js';
import {BAY} from './bay-anchors.js';
import {mm} from './dimensions.js';
import {sleeve,standPoint} from './sleeve-display.js';
import {projectPoint} from './bay-layout.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const shift=(p,v,t)=>p.map((x,i)=>x+v[i]*t);
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(x,y,t)=>x+(y-x)*t;
const angle=(x,y,t)=>x+Math.atan2(Math.sin(y-x),Math.cos(y-x))*t;
const yawOf=v=>Math.atan2(v[1],v[0]);

// A rigid upright package with yaw and lean. Never interpolate the corners
// separately, which would collapse the sleeve during a quarter turn.
function frame(center,yaw,tilt,foreground=false){
  const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(tilt),v=Math.sin(tilt);
  return {center,right:[c,s,0],up:[-s*v,c*v,u],normal:[s*u,-c*u,v],foreground};
}

// Use the same landing plane for the hint, the reach check and the last
// frame of the move. A CD lies flat, while a jacket stands in the rack.
function landing(item){
  const cd=item.format==='cd',w=item.depthMm??315,h=item.heightMm??315;
  return cd?cdParkedCase(item):{...sleeve,center:standPoint(w,w/2,h/2,(item.thickness??4)/2)};
}
export function deskOutline(item){
  const {center,right,up,normal}=landing(item);
  const face=shift(center,normal,item.thickness*mm/2);
  return [[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>
    shift(shift(face,right,x*item.depthMm*mm/2),up,y*item.heightMm*mm/2));
}
export function deskReach(rig,format,item={format}){
  const cd=format==='cd',base=cd?cdPoint([15,64,102]):sleeve.base;
  const [x,y]=base.map((n,i)=>n-rig.eye[i]);
  const distance=Math.hypot(x,y);
  const ahead=dot([x,y,0],cd?[0,-1,0]:sleeve.normal)<0;
  if(!ahead)return 'Walk around the desk';
  const center=landing(item).center;
  const target=projectPoint(rig,center);
  // Wide screens include both players. Match the zone to the direction
  // of gaze rather than letting an extra-wide viewport extend the reach.
  const side=dot(shift(center,rig.eye,-1),rig.right);
  if(!target||Math.abs(target[0]-rig.ox)>=Math.min(rig.ox,.43*rig.focal))
    return side>0?'Turn right':'Turn left';
  if(Math.abs(target[1]-rig.oy)>=Math.min(rig.oy,.45*rig.focal))
    return target[1]>rig.oy?'Look down':'Look up';
  if(distance<=1070*mm)return 'place';
  return 'Walk closer';
}

// Follow the measured camera motion, including drag, taps and wall slides.
// Integrate the same exponential lag over a whole frame at any refresh rate.
export function followGrip(last,pose,now){
  const {x,y,yaw,tilt}=pose;
  const dt=last?(now-last.now)/1000:0;
  if(!last||dt>.35)return {x,y,yaw,tilt,now,stride:0,turn:0,nod:0,side:0,pace:0,active:false};
  if(dt<=0)return last;
  const dx=x-last.x,dy=y-last.y,travel=Math.hypot(dx,dy);
  const alpha=-Math.expm1(-dt/.085);
  const filter=(v,delta,rate)=>{
    const next=mix(v,Math.max(-1,Math.min(1,delta/(rate*dt))),alpha);
    return Math.abs(next)<.002?0:next;
  };
  const turn=filter(last.turn,angle(last.yaw,yaw,1)-last.yaw,2.4);
  const nod=filter(last.nod,tilt-last.tilt,2);
  const side=filter(last.side,dx*Math.cos(yaw)+dy*Math.sin(yaw),1850*mm);
  const forward=filter(last.forward||0,dy*Math.cos(yaw)-dx*Math.sin(yaw),1850*mm);
  const pace=filter(last.pace,travel,1850*mm);
  // One weight shift per 710 mm footfall, in step with the room sound.
  const stride=last.stride+travel*Math.PI/(710*mm);
  return {x,y,yaw,tilt,now,stride,turn,nod,side,forward,pace,active:!!(turn||nod||side||pace)};
}

// Half-extent of a rigid package along an arbitrary (possibly unnormalised)
// axis. This includes the far corners and the actual thickness of this copy.
function extent(p,axis,w,h,d){
  return .5*mm*(w*Math.abs(dot(p.right,axis))+h*Math.abs(dot(p.up,axis))+d*Math.abs(dot(p.normal,axis)));
}

function grip(rig,w,h,d,cd,motion){
  const {stride=0,turn=0,nod=0,side=0,pace=0,screenHeight=rig.height,screenWidth=rig.width}=motion;
  const sway=Math.sin(stride)*pace,step=Math.sin(2*stride)*pace;
  const yaw=yawOf(rig.right)+.24+.022*sway-.06*turn+.032*side;
  // The wrist stops short of folding flat against the face. In particular
  // an LP's horizontal diagonal must fit inside the 220 mm body clearance
  // with 20 mm to spare on either side, including on thick box sets.
  const maxDepth=Math.sqrt(Math.max(0,400**2-w*w));
  const stop=Math.max(0,Math.asin(Math.min(1,maxDepth/Math.hypot(h,d)))-Math.atan2(d,h));
  const tilt=Math.max(-stop,Math.min(stop,Math.asin(rig.front[2])-.085-.055*nod+.013*step));
  const body=frame(null,yaw,tilt,true);
  const radius=v=>extent(body,v,w,h,d);
  // Fit the tilted box to the four planes of the unobstructed view. CSS
  // pixels are independent of the canvas backing resolution on both paths.
  const short=screenHeight<=510,phone=(screenWidth<=760||motion.touch)&&!short;
  const top=Math.min(.37,(phone?188:64)/screenHeight),bottom=Math.min(.4,(phone?174:124)/screenHeight);
  const horiz=rig.w/rig.distance,vert=rig.h/rig.distance;
  const left=(short ? .01 : phone ? -.22 : -.03)*horiz,right=.925*horiz;
  const low=(2*bottom-1)*vert,high=(1-2*top)*vert;
  const x0=radius(shift(rig.right,rig.front,left)),x1=radius(shift(rig.right,rig.front,right));
  const y0=radius(shift(rig.up,rig.front,low)),y1=radius(shift(rig.up,rig.front,high));
  const fit=Math.max((x0+x1)/(right-left),(y0+y1)/(high-low));
  const reach=Math.max((cd?365:590)*mm,fit);
  // Reserve some freedom to draw the package closer before the edges hit
  // a control. Tight portrait layouts can already be at this limit.
  const minimum=Math.max(.80,fit/reach);
  const x=reach*Math.min(.48*horiz,.49)+(sway*8+turn*23-side*13)*mm;
  const y=-reach*.22*vert+(step*5+nod*17-pace*3)*mm;
  const u=Math.max(left*reach+x0/minimum,Math.min(right*reach-x1/minimum,x));
  const v=Math.max(low*reach+y0/minimum,Math.min(high*reach-y1/minimum,y));
  const ray=shift(shift(rig.front.map(n=>-n*reach),rig.right,u),rig.up,v);
  const limit=rig.gripLimit?.(rig.eye,ray,radius,motion)??1;
  body.center=shift(rig.eye,ray,limit);
  // Tuck the case against the body in tight quarters. The existing hand
  // pass uses extra eye relief here so a full-size LP cannot fill the whole
  // phone or intersect the near plane. Keep the room camera untouched.
  if(limit<minimum)body.relief=ray.map(n=>(minimum-limit)*n);
  return {body,yaw,tilt};
}

export function casePose(rig,part,motion={}){
  let {kind,progress=1}=motion;
  const {depthMm:w=part.front?part.width:part.depth,heightMm:h=part.height,thickness:d}=part.item;
  const {body,yaw,tilt}=grip(rig,w,h,d,part.item.format==='cd',motion);
  const {center,relief}=body;
  function transfer(start,angle0,tilt0,t,rise,pull=0){
    if(t===1)return body;
    const p=start.map((x,i)=>mix(x,center[i],t));
    const arc=Math.sin(Math.PI*t)*mm;
    p[2]+=arc*rise;p[1]-=arc*pull;
    const pose=frame(p,angle(angle0,yaw,t),mix(tilt0,tilt,t),t>.45);
    if(relief&&t>0)pose.relief=relief.map(v=>v*t);
    return pose;
  }
  if(kind==='stow'){
    kind=progress<.6?'lift':'lower';
    progress=progress<.6?progress/.6:(progress-.6)/.4;
  }
  if(kind==='lower'&&progress>0){
    // A remote return goes below the frame. Sweep the downward motion too,
    // so the physical case stays in front of the desk even on that path.
    const delta=center.map((n,i)=>n-rig.eye[i]);
    const ray=shift(delta,rig.up,smooth(progress)*dot(rig.front,delta)*1.85*rig.h/rig.distance);
    const limit=rig.gripLimit?.(rig.eye,ray,v=>extent(body,v,w,h,d),motion)??1;
    body.center=shift(rig.eye,ray,limit);
    if(relief){
      const offset=shift(relief,rig.up,smooth(progress)*dot(rig.front,relief)*1.85*rig.h/rig.distance);
      body.relief=offset.map((v,i)=>v+(1-limit)*ray[i]);
    }
  }
  if(kind==='take'||kind==='return'){
    const t=kind==='take'?progress:1-progress;
    const start=part.point(part.width/2,h/2,part.depth/2);
    const clear=BAY.frontX+(Math.hypot(w,d)/2+12)*mm;
    // Slide straight out past the neighbours before rotating the cover.
    const slide=smooth(t/.36),turn=smooth((t-.36)/.64);
    start[0]=mix(start[0],Math.min(clear,rig.eye[0]-.45),slide);
    const pose=transfer(start,part.angle+(part.front?Math.PI/2:Math.PI),part.roll||0,turn,45);
    if(turn>0&&turn<1){
      const edge=extent(pose,[1,0,0],w,h,d);
      pose.center[0]=Math.max(pose.center[0],BAY.frontX+edge+6*mm);
    }
    return pose;
  }
  if(kind==='lift'||kind==='place'){
    const t=kind==='lift'?progress:1-progress;
    const cd=part.item.public&&part.item.format==='cd';
    const start=landing(part.item).center;
    // Lift cleanly out of the lip before turning. Reverse the identical
    // path on placement, with zero speed at the final contact.
    const lift=smooth(t/.32)*(1-smooth(t));
    start[2]+=lift*(cd?40:66)*mm;
    if(!cd)start[1]-=lift*66*mm;
    // Approaching from the right, carry the sleeve around the front of the
    // Victrola instead of sweeping it sideways through the record and horn.
    const pull=cd?38:105+Math.max(0,center[0]-start[0])*21;
    return transfer(start,cd?0:yawOf(sleeve.right),cd?Math.PI/2:Math.asin(sleeve.normal[2]),smooth((t-.15)/.85),cd?50:100,pull);
  }
  return body;
}

// Express the eye and camera axes in package coordinates for the software
// rasterizer. The GPU gets the equivalent column-major view-projection matrix.
export function handRig(rig,part){
  return objectRig(rig,casePose(rig,part,rig.motion),'hand');
}

export function objectRig(rig,pose,part){
  const axes=[pose.right,pose.up,pose.normal],m=rig.matrix;
  const local=v=>axes.map(axis=>dot(axis,v));
  const origin=pose.relief?shift(pose.center,pose.relief,1):pose.center;
  const matrix=new Float32Array(16);
  for(const [j,v] of [...axes,origin].entries()){
    for(let i=0;i<4;i++)matrix[4*j+i]=v[0]*m[i]+v[1]*m[i+4]+v[2]*m[i+8]+(j===3?m[i+12]:0);
  }
  const front=local(rig.front);
  return {...rig,eye:local(shift(rig.eye,origin,-1)),right:local(rig.right),up:local(rig.up),
    front,forward:front,matrix,worldEye:rig.eye,objectPose:pose,inHand:true,meshPart:part,foreground:pose.foreground};
}
