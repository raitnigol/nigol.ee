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

export function deskReach(rig,format){
  const cd=format==='cd',base=cd?cdPoint([15,64,102]):sleeve.base;
  const [x,y]=base.map((n,i)=>n-rig.eye[i]);
  const distance=Math.hypot(x,y);
  const ahead=dot([x,y,0],cd?[0,-1,0]:sleeve.normal)<0;
  const target=projectPoint(rig,cd?base:shift(base,sleeve.up,100*mm));
  const visible=target&&target[0]>0&&target[0]<rig.width&&target[1]>0&&target[1]<rig.height;
  if(ahead&&visible&&distance<=1070*mm)return 'place';
  if(!ahead)return 'Walk around the desk';
  if(!visible){
    const side=dot([x,y,0],rig.right);
    if(!target||target[0]<=0||target[0]>=rig.width)return side>0?'Turn right':'Turn left';
    return target[1]>rig.height?'Look down':'Look up';
  }
  return 'Walk closer';
}

export function casePose(rig,part,{kind,progress=1,stride=0,screenHeight=rig.height}={}){
  const {depthMm:w,heightMm:h,thickness:d}=part.item;
  const yaw=yawOf(rig.right),tilt=Math.asin(rig.front[2]);
  const size=Math.max(w,h)*mm;
  const reach=Math.max((part.item.format==='cd'?365:590)*mm,size*rig.distance/(1.04*rig.w));
  // Leave the aim point and the lower controls clear even on a phone.
  const right=Math.min(.48,.89-size*rig.distance/(2*reach*rig.w));
  let center=shift(rig.eye,rig.front,-reach);
  center=shift(center,rig.right,reach*right*rig.w/rig.distance+Math.sin(stride)*5*mm);
  // Keep the bottom corner above the controls, including on short stages.
  const down=Math.max(-.18,Math.min(.22,.40-245/screenHeight+(h<200 ? .16 : 0)));
  center=shift(center,rig.up,-reach*down*rig.h/rig.distance+Math.sin(2*stride)*3*mm);
  const a=yaw+.24+.016*Math.sin(stride),b=tilt-.085;
  if(kind==='stow'){
    kind=progress<.6?'lift':'lower';
    progress=progress<.6?progress/.6:(progress-.6)/.4;
  }
  if(kind==='lower')center=shift(center,rig.up,-smooth(progress)*reach*1.6*rig.h/rig.distance);
  if(kind==='take'||kind==='return'){
    const t=kind==='take'?progress:1-progress;
    const start=part.point(part.width/2,h/2,part.depth/2);
    const clear=BAY.frontX+size/2+12*mm;
    // Slide straight out past the neighbours before rotating the cover.
    const slide=smooth(t/.36),turn=smooth((t-.36)/.64);
    start[0]=mix(start[0],Math.min(clear,rig.eye[0]-.45),slide);
    const p=start.map((x,i)=>mix(x,center[i],turn));
    p[2]+=Math.sin(Math.PI*turn)*45*mm;
    return frame(p,angle(part.angle+(part.front?Math.PI/2:Math.PI),a,turn),b*turn,turn>.35);
  }
  if(kind==='lift'||kind==='place'){
    const t=smooth(kind==='lift'?progress:1-progress);
    const cd=part.item.public&&part.item.format==='cd';
    const p=(cd?cdParkedCase(part.item).center:standPoint(w,w/2,h/2,d/2)).map((x,i)=>mix(x,center[i],t));
    p[2]+=Math.sin(Math.PI*t)*85*mm;
    return frame(p,angle(cd?0:yawOf(sleeve.right),a,t),mix(cd?Math.PI/2:Math.asin(sleeve.normal[2]),b,t),t>.55);
  }
  return frame(center,a,b,true);
}

// Express the eye and camera axes in package coordinates for the software
// rasterizer. The GPU gets the equivalent column-major view-projection matrix.
export function handRig(rig,part){
  return objectRig(rig,casePose(rig,part,rig.motion),'hand');
}

export function objectRig(rig,pose,part){
  const axes=[pose.right,pose.up,pose.normal],m=rig.matrix;
  const local=v=>axes.map(axis=>dot(axis,v));
  const matrix=new Float32Array(16);
  for(const [j,v] of [...axes,pose.center].entries()){
    for(let i=0;i<4;i++)matrix[4*j+i]=v[0]*m[i]+v[1]*m[i+4]+v[2]*m[i+8]+(j===3?m[i+12]:0);
  }
  const front=local(rig.front);
  return {...rig,eye:local(shift(rig.eye,pose.center,-1)),right:local(rig.right),up:local(rig.up),
    front,forward:front,matrix,worldEye:rig.eye,objectPose:pose,inHand:true,meshPart:part,foreground:pose.foreground};
}
