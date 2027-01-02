/*
 * The outdoor mesh has its own inverse depth buffer, clipped to the two
 * windows. It never writes indoor depth or paints over furniture. Coordinates
 * are in the same Z-up world as the record player, beyond the room far plane.
 */
import {goldenSun} from './atmosphere.js';
const cache=new WeakMap();
const stride=12;
const behind=16;

// The low sun is fixed in the same Z-up world as the room bake. The
// panorama and birch rays are divided by their horizontal length.
const [slope,,height]=goldenSun;
export const lowSun=goldenSun.map(v=>v/Math.hypot(slope,1));
export const goldenPower=(mode,{direct,clouds=0})=>mode==='golden'?(direct??(1-clouds)**2):0;

// The courtyard mesh consists of independent quads with two-sided materials.
// Face each normal into the court and project the north roof's shadow onto
// the return wings once. Both renderers use these same vertex weights.
const sunlight=new WeakMap();
export function facadeSun(scene){
  if(sunlight.has(scene))return sunlight.get(scene);
  const {vertices:v,indices,ranges}=scene,weights=new Float32Array(v.length/stride);
  const roof=ranges?.find(r=>r.name==='north · roof');
  const edge=roof?indices[roof.start]*stride:0;
  const length=Math.hypot(slope,1,height);
  for(let i=0;i<v.length;i+=stride*4){
    const a=i+stride,b=i+stride*3;
    const ax=v[a]-v[i],ay=v[a+1]-v[i+1],az=v[a+2]-v[i+2];
    const bx=v[b]-v[i],by=v[b+1]-v[i+1],bz=v[b+2]-v[i+2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    const side=nx*v[i]+ny*v[i+1]+nz*v[i+2]>0?-1:1;
    const cosine=Math.max(0,side*(nx*slope+ny+nz*height)/(length*Math.sqrt(nx*nx+ny*ny+nz*nz)||1));
    for(let j=i;j<i+stride*4;j+=stride){
      const x=v[j],y=v[j+1],z=v[j+2];
      const distance=roof?Math.max(0,v[edge+1]-y):0;
      const clearance=roof?z+distance*height-v[edge+2]:1;
      const lit=Math.max(0,Math.min(1,.5+clearance/(.2+.026*distance)));
      // The sky also gives high glazing a soft amber reflection in shade.
      const horizon=Math.max(0,Math.min(1,1+z/160));
      const facing=1/(1+7*((x-slope*y)**2/(x*x+y*y+1)));
      weights[j/stride]=cosine*lit+horizon*facing*(.076+.28*v[j+11]);
    }
  }
  sunlight.set(scene,weights);
  return weights;
}

function scratch(scene,area){
  let buffers=cache.get(scene);
  if(!buffers||buffers.p.length<scene.vertices.length+stride*2){
    // Leave room for two new vertices when a triangle straddles the near plane.
    const n=scene.vertices.length/stride;
    buffers={p:new Float32Array((n+2)*stride),flags:new Uint8Array(n),z:new Float32Array(area)};
    cache.set(scene,buffers);
  }
  if(buffers.z.length<area)buffers.z=new Float32Array(area);
  else buffers.z.fill(0,0,area);
  return buffers;
}

export function rasterFacades(rig,bounds,pixels,roomDepth,frame,scene){
  if(!bounds||!rig.perspective)return;
  const {vertices:v,indices}=scene,{x0,y0,x1,y1}=bounds;
  const pitch=x1-x0;
  if(pitch<=0||y1<=y0)return;
  const {p,flags,z}=scratch(scene,pitch*(y1-y0));
  const {eye,right,up,front,near,ox,oy,width,focal}=rig;
  const night=frame.mode==='night',rgb=night?8:5,light=frame.facade;
  const power=goldenPower(frame.mode,frame),sun=power?facadeSun(scene):null;
  const maps=frame.maps[1],atlas=maps[0];
  const left=x0-ox,rightEdge=x1-ox,top=y0-oy,bottom=y1-oy;

  // Project once per shared vertex. Keep the undivided x,y for clipping.
  // Outcodes in homogeneous space reject faces even with an eye behind them.
  for(let i=0,k=0;i<v.length;i+=stride,k++){
    const x=v[i]-eye[0],y=v[i+1]-eye[1],h=v[i+2]-eye[2];
    const sx=(x*right[0]+y*right[1]+h*right[2])*focal;
    const sy=-(x*up[0]+y*up[1]+h*up[2])*focal;
    const d=-(x*front[0]+y*front[1]+h*front[2]);
    flags[k]=(sx<left*d?1:0)|(sx>=rightEdge*d?2:0)|(sy<top*d?4:0)|(sy>=bottom*d?8:0)|(d<near?behind:0);
    if(d>=near){
      const q=1/d;
      p[i]=ox+sx*q;p[i+1]=oy+sy*q;p[i+2]=q;
    }
    p[i+3]=d;p[i+4]=v[i+3];p[i+5]=v[i+4];
    const warm=sun?power*sun[k]:0;
    p[i+6]=v[i+rgb]*(light[0]+1.48*warm);
    p[i+7]=v[i+rgb+1]*(light[1]+.67*warm);
    p[i+8]=v[i+rgb+2]*(light[2]+.12*warm);
    const glass=v[i+11];
    let reflection=0;
    if(glass>0){
      const incidence=Math.abs(x)/Math.sqrt(x*x+y*y+h*h);
      const elevation=Math.max(0,Math.min(1,(v[i+2]+180)/180));
      reflection=glass*(night?.025:.09)*(.15+.45*incidence+.40*elevation);
    }
    p[i+9]=reflection*255;p[i+10]=sx;p[i+11]=sy;
  }

  function triangle(a,b,c){
    const key=frame.homes&&p[a+9]>0?1+Math.floor(a/48):0;
    const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
    const xmin=Math.max(x0,Math.ceil(Math.min(ax,bx,cx)-.5));
    const xmax=Math.min(x1-1,Math.floor(Math.max(ax,bx,cx)-.5));
    const ymin=Math.max(y0,Math.ceil(Math.min(ay,by,cy)-.5));
    const ymax=Math.min(y1-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(xmin>xmax||ymin>ymax)return;
    const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(Math.abs(det)<.00001)return;
    const dbx=(cy-ay)/det,dby=(ax-cx)/det,dcx=(ay-by)/det,dcy=(bx-ax)/det;
    const qa=p[a+2],qb=p[b+2],qc=p[c+2],qba=qb-qa,qca=qc-qa;
    const u=p[a+4],ub=p[b+4]-u,uc=p[c+4]-u,v=p[a+5],vb=p[b+5]-v,vc=p[c+5]-v;
    const r=p[a+6],rb=p[b+6]-r,rc=p[c+6]-r,g=p[a+7],gb=p[b+7]-g,gc=p[c+7]-g;
    const baseBlue=p[a+8],blueB=p[b+8]-baseBlue,blueC=p[c+8]-baseBlue;
    const shine=p[a+9],shineB=p[b+9]-shine,shineC=p[c+9]-shine;
    // Select the level from screen derivatives. The small bias protects
    // window mullions when a narrow surface is seen almost edge-on.
    const footprint=Math.max(Math.abs(ub*dbx+uc*dcx)*atlas.w,Math.abs(ub*dby+uc*dcy)*atlas.w,
      Math.abs(vb*dbx+vc*dcx)*atlas.h,Math.abs(vb*dby+vc*dcy)*atlas.h,1);
    const level=Math.min(maps.length-1,Math.max(0,Math.floor(Math.log2(footprint)-.18)));
    const {w,h,data}=maps[level];
    const xs=xmin+.5-ax,ys=ymin+.5-ay;
    let rowB=dbx*xs+dby*ys,rowC=dcx*xs+dcy*ys;
    for(let y=ymin;y<=ymax;y++,rowB+=dby,rowC+=dcy){
      let lb=rowB,lc=rowC,idx=y*width+xmin,j=(y-y0)*pitch+xmin-x0;
      for(let x=xmin;x<=xmax;x++,idx++,j++,lb+=dbx,lc+=dcx){
        if(lb<-.000001||lc<-.000001||lb+lc>1.000001||roomDepth[idx]!==-Infinity)continue;
        const q=qa+lb*qba+lc*qca;
        if(q<z[j])continue;
        z[j]=q;if(frame.homes)frame.homes[j]=key;
        // Correct both the texel and its lighting for perspective.
        const d=1/q,B=lb*qb*d,C=lc*qc*d;
        const tx=Math.min(w-1,Math.max(0,(u+ub*B+uc*C)*w-.5));
        const ty=Math.min(h-1,Math.max(0,(v+vb*B+vc*C)*h-.5));
        const s=tx|0,t=ty|0,fx=tx-s,fy=ty-t;
        const i00=(s+t*w)*4,i10=s+1<w?i00+4:i00;
        const step=t+1<h?w*4:0,i01=i00+step,i11=i10+step;
        const k00=(1-fx)*(1-fy),k10=fx*(1-fy),k01=(1-fx)*fy,k11=fx*fy;
        const R=data[i00]*k00+data[i10]*k10+data[i01]*k01+data[i11]*k11;
        const G=data[i00+1]*k00+data[i10+1]*k10+data[i01+1]*k01+data[i11+1]*k11;
        const texBlue=data[i00+2]*k00+data[i10+2]*k10+data[i01+2]*k01+data[i11+2]*k11;
        const reflected=shine+B*shineB+C*shineC;
        const red=Math.min(255,R*(r+B*rb+C*rc)+.54*reflected+.5);
        const green=Math.min(255,G*(g+B*gb+C*gc)+.77*reflected+.5);
        const blue=Math.min(255,texBlue*(baseBlue+B*blueB+C*blueC)+reflected+.5);
        if(frame.clouds){
          const k=frame.clouds,l=.26*(.25*red+.65*green+.1*blue);
          pixels[idx]=0xff000000|((blue+k*(l+28-.54*blue))<<16)|((green+k*(l+18-.54*green))<<8)|(red+k*(l+11-.54*red));
        }else pixels[idx]=0xff000000|(blue<<16)|(green<<8)|red;
      }
    }
  }

  function intersect(out,a,b){
    const t=(near-p[a+3])/(p[b+3]-p[a+3]),q=1/near;
    p[out]=ox+(p[a+10]+(p[b+10]-p[a+10])*t)*q;
    p[out+1]=oy+(p[a+11]+(p[b+11]-p[a+11])*t)*q;
    p[out+2]=q;
    for(let i=4;i<=9;i++)p[out+i]=p[a+i]+(p[b+i]-p[a+i])*t;
  }
  // Rotate a clipped triangle so its one vertex on the other side is A.
  function clipped(a,b,c,oneInside){
    const ab=v.length,ac=ab+stride;
    intersect(ab,a,b);intersect(ac,a,c);
    if(oneInside)triangle(a,ab,ac);
    else{triangle(ab,b,c);triangle(ab,c,ac)}
  }
  for(let i=0;i<indices.length;i+=3){
    const ia=indices[i],ib=indices[i+1],ic=indices[i+2];
    const fa=flags[ia],fb=flags[ib],fc=flags[ic];
    if(fa&fb&fc)continue;
    const a=ia*stride,b=ib*stride,c=ic*stride;
    if(!((fa|fb|fc)&behind))triangle(a,b,c);
    else if(!((fb^fc)&behind))clipped(a,b,c,!(fa&behind));
    else if(!((fa^fc)&behind))clipped(b,c,a,!(fb&behind));
    else clipped(c,a,b,!(fc&behind));
  }
}
