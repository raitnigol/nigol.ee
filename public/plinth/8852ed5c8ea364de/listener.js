// Local millimetres. Body axes are right, forward, up. A held copy instead
// supplies the three physical axes of its cover, including eye relief.
import {mm} from './dimensions.js';
import {PARQUET} from './bay-anchors.js';
import {casePose} from './carry.js';
import {listenerMesh} from './listener-mesh.js';
import {handMeshes} from './listener-hand.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const vertical=[0,0,1];

function normals(points,indices){
  const n=new Float32Array(points.length);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const x=points[b]-points[a],y=points[b+1]-points[a+1],z=points[b+2]-points[a+2];
    const u=points[c]-points[a],v=points[c+1]-points[a+1],w=points[c+2]-points[a+2];
    const dx=y*w-z*v,dy=z*u-x*w,dz=x*v-y*u;
    for(const j of [a,b,c]){n[j]+=dx;n[j+1]+=dy;n[j+2]+=dz}
  }
  for(let j=0;j<n.length;j+=3){
    const d=Math.hypot(n[j],n[j+1],n[j+2])||1;
    n[j]/=d;n[j+1]/=d;n[j+2]/=d;
  }
  return n;
}

// Batch the materials into one indexed draw per limb. The two poses share
// vertices. The same scratch space can be reused after each synchronous draw.
function batch(parts){
  const size=parts.reduce((s,p)=>s+p.positions.length,0);
  const base=new Float32Array(size),seat=new Float32Array(size),color=new Uint8Array(size);
  const indices=new Uint16Array(parts.reduce((s,p)=>s+p.indices.length,0));
  const vertices=new Float32Array(size*3);
  let at=0,k=0;
  for(const p of parts){
    base.set(p.positions,at);seat.set(p.seated||p.positions,at);
    // Keep the weave fixed to the garment as elbows and knees flex.
    const skin=/^(skin|nail)/.test(p.name),scale=skin ? .007 : .0034;
    for(let i=0;i<p.positions.length;i+=3){
      color.set(p.color,at+i);
      const k=(at+i)*3;
      vertices[k+6]=(base[at+i]+base[at+i+1]*.32)*scale;
      vertices[k+7]=(base[at+i+2]+base[at+i+1]*.56)*scale;
      vertices[k+8]=skin ? .035 : p.name.startsWith('shoe') ? .13 : .21;
    }
    for(const i of p.indices)indices[k++]=i+at/3;
    at+=p.positions.length;
  }
  return {base,seat,color,indices,norm:normals(base,indices),bent:normals(seat,indices),vertices};
}

let outfit,grip;
function footprint(){
  const indices=[];
  for(let i=0;i<24;i++){
    const a=1+i,b=1+(i+1)%24;
    indices.push(0,a,b,a,a+24,b,b,a+24,b+24);
  }
  return {indices:new Uint16Array(indices),vertices:new Float32Array(49*9),shadow:true};
}
function body(){
  if(!outfit){
    const parts=listenerMesh(),torso=p=>p.name.startsWith('torso');
    const rest=handMeshes('rest');
    const arm=handMeshes('hang').map((p,i)=>({...p,seated:rest[i].positions}));
    outfit={leg:batch(parts.filter(p=>!torso(p))),torso:batch(parts.filter(torso)),arm:batch(arm),shade:footprint()};
  }
  return outfit;
}

export function holdPoint(rig,part){
  const {depthMm:w=part.front?part.width:part.depth,heightMm:h=part.height,thickness}=part.item;
  const pose=casePose(rig,part,rig.motion);
  const {right,up,normal,center,relief}=pose;
  // Contact on the right edge, measured from the bottom of the printed face.
  const point=center.map((v,i)=>v+(relief?.[i]||0)+mm*(right[i]*w/2+up[i]*(Math.min(45,h*.34)-h/2)));
  return {point,right,up,normal,thickness,foreground:pose.foreground};
}

// In the first half of a take the sleeve is still between its neighbours.
// Bring the wrist up from outside the frame only after it clears the shelf.
function approach({kind,progress:t=1}={}){
  if(kind==='take'||kind==='return')return smooth(clamp(((kind==='take'?t:1-t)-.73)/.23));
  if(kind==='lift'||kind==='place')return smooth(clamp(((kind==='lift'?t:1-t)-.57)/.36));
  if(kind==='stow')return smooth(clamp((t-.34)/.22));
  return 1;
}

export function drawListener(rig,bay,holding,night,sun,golden,emit){
  if(!rig.listener||bay?.focus)return;
  const {seat,yaw}=rig.listener;
  const held=bay?.heldId&&bay.collection?.lookup.get(bay.heldId);
  if(holding&&(!held||held.overflow))return;
  // Keep the normal forward view free of work and geometry.
  if(!holding&&Math.asin(rig.front[2])+Math.atan(rig.h)<(seat ? .68 : 1.04))return;
  const tint=golden?[1.03,.86,.69]:night?[.63,.49,.39]:sun?[1,.99,.96]:[.91,.86,.83];
  const eye=rig.eye;
  function draw(mesh,origin,r,f,u,side,tx,ty,tz,bend=0,swing=0,lift=0){
    const {base,seat:target,norm,bent,color,vertices}=mesh;
    for(let i=0,j=0;i<base.length;i+=3,j+=9){
      const z=mix(base[i+2],target[i+2],bend);
      const foot=smooth(clamp((875-z)/660));
      const a=side*mix(base[i],target[i],bend)+tx,b=mix(base[i+1],target[i+1],bend)+ty+swing*foot;
      const d=z+tz+lift*foot;
      const x=vertices[j]=origin[0]+mm*(r[0]*a+f[0]*b+u[0]*d);
      const y=vertices[j+1]=origin[1]+mm*(r[1]*a+f[1]*b+u[1]*d);
      const h=vertices[j+2]=origin[2]+mm*(r[2]*a+f[2]*b+u[2]*d);
      const nx=side*mix(norm[i],bent[i],bend),ny=mix(norm[i+1],bent[i+1],bend),nz=mix(norm[i+2],bent[i+2],bend);
      const l=r[0]*nx+f[0]*ny+u[0]*nz,m=r[1]*nx+f[1]*ny+u[1]*nz,n=r[2]*nx+f[2]*ny+u[2]*nz;
      // Soft window key, overhead bounce and a narrow grazing highlight.
      const facing=Math.abs((eye[0]-x)*l+(eye[1]-y)*m+(eye[2]-h)*n)/Math.max(.01,Math.hypot(eye[0]-x,eye[1]-y,eye[2]-h));
      const rim=12*(1-clamp(facing))**3;
      const key=.48+.22*n+.48*Math.max(0,.69*m+.65*n-.30*l)+.13*facing;
      let gain=key*(.56+.44*clamp((h-PARQUET)/(82*mm)));
      if(mesh===outfit?.leg){
        // Occlusion between the knees and under the resting palms.
        gain*=.71+.29*clamp(Math.abs(a)/74);
        if(bend&&(!held||side<0)){
          const dx=(Math.abs(a)-125)/60,dy=(b-222)/126;
          gain*=1-.56*bend*clamp(1.35-dx*dx-dy*dy);
        }
      }
      for(let c=0;c<3;c++)vertices[j+3+c]=Math.min(255,(color[i+c]*gain+rim)*tint[c]);
    }
    emit(mesh);
  }
  if(holding){
    const t=approach(rig.motion);
    if(!t)return;
    const p=holdPoint(rig,held);
    if(!p.foreground)return;
    if(grip?.thickness!==p.thickness)grip={thickness:p.thickness,mesh:batch(handMeshes('grip',p.thickness))};
    draw(grip.mesh,p.point,p.right,p.up,p.normal,1,(1-t)*145,-(1-t)*180,0);
    return;
  }
  const listener=body(),c=Math.cos(yaw),s=Math.sin(yaw);
  // The head is slightly left of the lap centre when facing the console.
  // Leave room for the left arm beside the raised end of the sofa.
  const r=[c,s,0],f=[-s,c,0],origin=[eye[0],eye[1]+Math.min(1,seat*4)*61*mm,PARQUET];
  const {stride=0,pace=0,side:lateral=0,forward=0}=rig.motion||{};
  const step=Math.sin(stride),weight=Math.cos(stride)*pace;
  for(const side of [-1,1]){
    const swing=side*step*forward*115,shift=side*step*lateral*35,lift=Math.max(0,side*weight)*46;
    // Soft sole contact on parquet, following each foot independently.
    const v=listener.shade.vertices;
    for(let i=0;i<49;i++){
      const outer=i>24,t=(i-1)*Math.PI/12,k=i*9;
      const dx=side*mix(111,128,seat)+shift+(i?Math.cos(t)*(outer?119:49):0);
      const dy=mix(44,449,seat)+swing+(i?Math.sin(t)*(outer?202:109):0);
      v[k]=origin[0]+mm*(c*dx-s*dy);v[k+1]=origin[1]+mm*(s*dx+c*dy);
      v[k+2]=PARQUET+.074;v[k+3]=(outer?0:i?112:158)*(1-lift/75);
    }
    emit(listener.shade);
    draw(listener.leg,origin,r,f,vertical,side,shift,0,0,seat,swing,lift);
    if(held&&side===1)continue;
    draw(listener.arm,origin,r,f,vertical,side,side*mix(218,125,seat),
      mix(38-side*step*forward*66,143,seat),mix(800,607,seat)+Math.sin(Math.PI*seat)*130,seat);
  }
  draw(listener.torso,origin,r,f,vertical,1,0,0,0,seat);
}
