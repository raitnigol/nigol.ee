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
  return {base,seat,color,indices,norm:normals(base,indices),bent:normals(seat,indices),vertices,flex:parts.at(-1).flex};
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

// The back of the forearm points towards the viewer. Keep it clear of the
// shelf below the case, the edge of the desk and the top of the CD deck.
const elbows={closed:[125,-230,160],spine:[430,-360,38],face:[160,-154,555],disc:[240,-510,98]};
function gripMesh(thickness,reach){
  if(grip?.thickness!==thickness)grip={thickness,parts:handMeshes('grip',thickness)};
  if(!reach)return grip.closed??=batch(grip.parts);
  if(!grip[reach]){
    const arm=handMeshes('grip',thickness,elbows[reach]);
    grip[reach]=batch(grip.parts.map((p,i)=>({...p,seated:arm[i].positions,flex:arm[i].flex})));
  }
  return grip[reach];
}

// Evaluate the same path backwards on a return. A spine exposes the left
// edge of the cover. The left hand supports it until the right edge is free.
function transfer({kind,progress=1,contact}={},part){
  const shelf=kind==='take'||kind==='return';
  if(!shelf&&kind!=='lift'&&kind!=='place'&&kind!=='stow')return;
  const t=kind==='stow'?Math.min(1,progress/.6):kind==='return'||kind==='place'?1-progress:progress;
  const spine=shelf&&!part.front,disc=!shelf&&part.item.format==='cd';
  const left=shelf&&(spine||part.angle>0);
  return {t,contact,spine,disc,left,face:shelf&&part.front||disc};
}

function reachHand(draw,rig,part,p,move,side){
  const {t,spine,disc,left,contact,face}=move;
  const stage=(start,end)=>smooth(clamp((t-start)/(end-start)));
  const supporting=side<0,joining=left&&!supporting;
  const travel=joining?stage(.56,.68):smooth(contact)*(supporting?1-stage(.78,.93):1);
  if(!travel)return;
  const {depthMm:w=part.front?part.width:part.depth,heightMm:h=part.height,thickness:d}=part.item;
  const {right,up,normal}=p;
  const bend=joining?0:1-stage(.28,.85);
  const rise=(Math.min(130,h*.56)-Math.min(45,h*.34))*bend;
  // Touch the spine with the middle fingertip, then curl the fingers
  // around the edge only after the case is past its neighbours. For a flat
  // case first touch the upper face, then clear the rim before closing.
  const slide=joining?stage(.68,.74):disc?stage(.22,.48):stage(.13,.31);
  const outside=face&&!joining?stage(.015,.095):1;
  const release=supporting?stage(.72,.78):0;
  const x=mix(43,63.1,outside)*(1-slide+release);
  const z=joining?215*(1-stage(.62,.68)):
    face?(d+17.85)*(1-stage(.095,disc ? .22 : .13)):(d/2+8)*(1-stage(0,.1));
  const point=p.point.map((v,i)=>v+mm*(right[i]*(side<0?-w:0)+up[i]*rise));
  // Start below the view. Travel out over the desktop before descending.
  const start=rig.eye.map((v,i)=>v+mm*(rig.right[i]*side*251-rig.front[i]*260-rig.up[i]*436));
  const origin=point.map((v,i)=>mix(start[i],v,travel));
  origin[2]+=Math.sin(Math.PI*travel)*(disc?162:144)*mm;
  // Keep the open hand outside the edge until the fingers align.
  if(joining||release){
    const across=right.reduce((sum,n,i)=>sum+n*(origin[i]-point[i]),0);
    if(side*across<0)for(let i=0;i<3;i++)origin[i]-=across*right[i];
  }
  const type=joining?null:spine?'spine':disc?'disc':'face';
  const [a,b,c]=elbows.closed.map((n,i)=>mix(n,elbows[type||'closed'][i],bend));
  const tail=rig.eye.map((v,i)=>{
    const shoulder=v+mm*(rig.right[i]*side*277-rig.front[i]*170-rig.up[i]*337);
    const end=origin[i]+mm*(side*right[i]*(a+x)+up[i]*b+normal[i]*(c+z));
    return (shoulder-end)*(supporting?1:1-stage(.75,1));
  });
  draw(gripMesh(d,type),origin,right,up,normal,side,side*x,0,z,bend,0,0,tail);
}

export function drawListener(rig,bay,holding,night,sun,golden,emit){
  if(!rig.listener&&!(holding&&rig.motion)||bay?.focus)return;
  const {seat,yaw}=rig.listener||{};
  const held=bay?.heldId&&bay.collection?.lookup.get(bay.heldId);
  if(holding&&(!held||held.overflow))return;
  const move=held&&transfer(rig.motion,held);
  // Keep the normal forward view free of work and geometry.
  if(!holding&&Math.asin(rig.front[2])+Math.atan(rig.h)<(seat ? .68 : 1.04))return;
  const tint=golden?[1.03,.86,.69]:night?[.63,.49,.39]:sun?[1,.99,.96]:[.91,.86,.83];
  const eye=rig.eye;
  function draw(mesh,origin,r,f,u,side,tx,ty,tz,bend=0,swing=0,lift=0,tail){
    const {base,seat:target,norm,bent,color,vertices,flex}=mesh;
    const arm=tail?base.length-flex.length*3:Infinity;
    for(let i=0,j=0;i<base.length;i+=3,j+=9){
      const z=mix(base[i+2],target[i+2],bend);
      const foot=smooth(clamp((875-z)/660));
      const a=side*mix(base[i],target[i],bend)+tx,b=mix(base[i+1],target[i+1],bend)+ty+swing*foot;
      const d=z+tz+lift*foot;
      const end=i>=arm?flex[(i-arm)/3]:0;
      const x=vertices[j]=origin[0]+mm*(r[0]*a+f[0]*b+u[0]*d)+(end?end*tail[0]:0);
      const y=vertices[j+1]=origin[1]+mm*(r[1]*a+f[1]*b+u[1]*d)+(end?end*tail[1]:0);
      const h=vertices[j+2]=origin[2]+mm*(r[2]*a+f[2]*b+u[2]*d)+(end?end*tail[2]:0);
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
    const p=holdPoint(rig,held);
    if(move&&move.contact!=null&&move.t<1){
      if(move.left)reachHand(draw,rig,held,p,move,-1);
      reachHand(draw,rig,held,p,move,1);
      return;
    }
    if(!p.foreground)return;
    draw(gripMesh(p.thickness),p.point,p.right,p.up,p.normal,1,0,0,0);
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
    if(held&&(side===1||move?.left&&move.contact!=null&&move.t<.93))continue;
    draw(listener.arm,origin,r,f,vertical,side,side*mix(218,125,seat),
      mix(38-side*step*forward*66,143,seat),mix(800,607,seat)+Math.sin(Math.PI*seat)*130,seat);
  }
  draw(listener.torso,origin,r,f,vertical,1,0,0,0,seat);
}
