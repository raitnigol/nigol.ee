// A metre is 8.65 Blender units. Dust-sized beads sit on the glass. Falling
// water and flakes have their own depth, speed, wind and perspective.
import {mm} from './dimensions.js';
import {balcony,balconyGlass,balconyPose} from './balcony.js';
const pane=17.88,fract=v=>v-Math.floor(v);
const filament=1,bead=2,flake=3,trail=4;
const capacity=6400;
export function makePrecipitation(){
  let seed=32762;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const scatter=Array.from({length:3000},()=>[rand(),rand(),rand(),rand(),rand(),rand()]);
  const points=new Float32Array(8*capacity);
  let length=0,glass=false;
  function collect(rig,bounds,sky,night){
    length=0;glass=false;
    if(!bounds||sky.amount<=0||(!sky.rain&&!sky.snow))return 0;
    const {front:f,right:r,up:u,eye:e,ox,oy,near,focal}=rig;
    const {time:t,amount:power}=sky;
    const {x0,y0,x1,y1}=bounds;
    const door=sky.rain&&balconyPose(sky.balcony||0).m;
    function put(x,y,z,rad,h,type,opacity,angle,seed){
      if(y===pane){
        if(x>7){
          // Reuse the right side of the droplet field on the door glass.
          // Both the runners and their trails rotate with the leaf.
          x+=balconyGlass.left-7;
          if(x>balconyGlass.right||z>balconyGlass.top||z<balconyGlass.bottom)return;
          const dx=x-balcony.hinge,dy=balconyGlass.y-balcony.outside;
          x=balcony.hinge+dx*door[0]-dy*door[1];
          y=balcony.outside+dx*door[1]+dy*door[0];
        }else if(sky.vent&&x>=-5.3&&x<=.69&&z>-1.59&&z<8.05){
          const angle=.16*sky.vent;
          y=17.64-(z+1.59)*Math.sin(angle);z=-1.59+(z+1.59)*Math.cos(angle);
        }
      }else if(y<balcony.north&&x>balcony.west&&x<balcony.east){
        // The loggia is roofed. Keep the precipitation beyond the rail.
        return;
      }
      const vx=x-e[0],vy=y-e[1],vz=z-e[2];
      const d=-f[0]*vx-f[1]*vy-f[2]*vz;
      if(d<near||vy<.01)return;
      const scale=focal/d;
      const x2=ox+scale*(r[0]*vx+r[1]*vy),y2=oy-scale*(u[0]*vx+u[1]*vy+u[2]*vz);
      const w=Math.min(16,Math.max(type===bead?.69:.52,rad*scale)),height=Math.max(w,h*scale);
      if(x2<x0-height||y2<y0-height||x2>x1+height||y2>y1+height||length>=capacity)return;
      const k=length++*8;
      if(type===bead)glass=true;
      points[k]=x2;points[k+1]=y2;points[k+2]=w;points[k+3]=height;
      points[k+4]=type;points[k+5]=opacity*(night&&type!==bead?.76:1);
      points[k+6]=angle;points[k+7]=seed;
    }
    const rain=sky.rain;
    // Fade in one more 3 m band as the listener approaches the rail.
    // Both bands stay fixed in the world while the camera turns.
    const count=Math.floor((rain?1570:2290)*Math.sqrt(power));
    const outside=clamp((e[1]-balcony.inside)/(balcony.north-balcony.inside-2),0,1);
    for(let i=0;i<(outside?2:1)*count;i++){
      const far=i>=count,[a,b,c,k,v,s]=scatter[far?i-count:i];
      const layer=1+(c+far)*2.7;
      const y=pane+26*(c+far)+1.5;
      const speed=(rain?31+15*s:3.1+4*s);
      const z=4+layer*(22*fract(b-t*speed/(22*layer))-11);
      const wind=rain?.29:.7;
      const x=42*layer*(fract(a+t*speed*wind/(42*layer))-.5)+(rain?0:1.55*Math.sin(1.11*t+19*k+z*.17));
      const gain=far?outside:1;
      if(rain)put(x,y,z,.009,.32+.43*v,filament,(.10+.29*k)*gain,.24+.12*s,s);
      else put(x,y,z,mm*(2+v*5.7),mm*(2.5+v*6.2),flake,(.34+.61*k)*gain,.1,s);
    }
    if(!rain||e[1]>=balcony.outside+balcony.hinge-balconyGlass.left)return length;
    // Gravity occasionally overcomes surface tension. A sliding bead leaves
    // a tapered wake and smaller satellites on its own pane.
    const runners=Math.ceil(56*power);
    for(let i=0;i<runners;i++){
      const [a,b,c,k,v,s]=scatter[2930+i];
      const cycle=t/(6+17*s)+c,phase=fract(cycle);
      const z=10.63-12.5*(phase*.34+phase*phase*.66)+.07*Math.sin(phase*39+k*7);
      const x=-11.7+23.4*fract(a+.618*Math.floor(cycle));
      const size=.032+.037*k;
      const side=.035*Math.sin(z*1.94+17*v);
      for(let j=7;j>=1;j--){
        const height=.14*j;
        put(x+.035*Math.sin((z+height)*1.94+17*v),pane,z+height,.017+size*(8-j)/23,.098,
          trail,(8-j)*.048,.013,s);
      }
      put(x+side,pane,z,size,size*(1.34+.5*b),bead,.92,.07,v);
    }
    for(let i=0;i<Math.sqrt(power)*2470;i++){
      const [a,b,c,k,v,s]=scatter[i];
      const age=t/(18+33*v)+s,life=fract(age);
      const x=-11.76+23.7*fract(a+Math.floor(age)*.73);
      const z=10.78-12.42*b-life*life*.19*k;
      const radius=mm*(1.1+4.4*c**3);
      put(x,pane,z,radius,radius*(1+.35*k),bead,(.53+.47*c)*Math.min(1,life*12,(1-life)*9),.12*v,v);
    }
    return length;
  }
  return {points,collect,get glass(){return glass}};
}

const mixPixel=(base,r,g,b,a)=>0xff000000|
  Math.min(255,(base&255)*(1-a)+r*a)|
  Math.min(255,(base>>8&255)*(1-a)+g*a)<<8|
  Math.min(255,(base>>16&255)*(1-a)+b*a)<<16;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Only write fragments whose ray escaped the opaque apartment. Clip even
// the edge of a drop against the live depth of the horn and moving pickup.
export function paintPrecipitation(field,rig,bounds,sky,night,output,depth,background){
  const n=field.collect(rig,bounds,sky,night);if(!n)return;
  const {width:W}=rig,v=field.points;
  for(let i=0;i<n*8;i+=8){
    const x=v[i],y=v[i+1],w=v[i+2],h=v[i+3],type=v[i+4],gain=v[i+5],slope=v[i+6];
    const y0=Math.max(bounds.y0,Math.floor(y-h)),y1=Math.min(bounds.y1,Math.ceil(y+h));
    for(let row=y0;row<y1;row++){
      const dv=row+.5-y,b=dv/h,cx=x+dv*slope;
      const left=Math.max(bounds.x0,Math.floor(cx-w)),right=Math.min(bounds.x1,Math.ceil(cx+w));
      for(let col=left;col<right;col++){
        const idx=row*W+col;
        if(depth[idx]!==-Infinity)continue;
        const a=(col+.5-cx)/w,q=a*a+b*b;
        if(q>=1)continue;
        const original=output[idx];
        if(type===bead){
          const dx=clamp(Math.round(col-a*w*2.8),bounds.x0,bounds.x1-1);
          const dy=clamp(Math.round(row+(1-b)*h*2.2),bounds.y0,bounds.y1-1);
          const j=dy*W+dx;
          const source=depth[j]===-Infinity?background[j]:original;
          const glint=225*Math.max(0,1-7*((a+.31)**2+(b+.45)**2))+96*Math.max(0,b)*q;
          const body=.65+.22*b-.19*q;
          output[idx]=mixPixel(original,(source&255)*body+glint+6,(source>>8&255)*body+glint+10,
            (source>>16&255)*body+glint+17,gain*Math.min(1,(1-q)*4));
        }else{
          const alpha=gain*(1-q);
          output[idx]=mixPixel(original,type===flake?239:196,type===flake?245:217,249,alpha);
        }
      }
    }
  }
}

export const particleVertex=`#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in vec4 detail;
uniform vec2 viewport;
out vec2 uv;
flat out vec4 meta;
flat out vec2 size;
void main(){
  vec2 p=vec2((gl_VertexID&1)==0?-1.:1.,gl_VertexID<2?-1.:1.);
  vec2 offset=p*rect.zw;
  offset.x+=offset.y*detail.z;
  gl_Position=vec4((rect.xy+offset)/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  uv=p;meta=detail;size=rect.zw;
}`;
export const particleFragment=`#version 300 es
precision highp float;
in vec2 uv;
flat in vec4 meta;
flat in vec2 size;
uniform sampler2D pane;
uniform vec2 corner;
out vec4 color;
void main(){
  float q=dot(uv,uv);
  if(q>=1.)discard;
  if(meta.x==2.){
    vec2 shift=vec2(-uv.x*2.8,(uv.y-1.)*2.2)*size;
    vec2 st=(gl_FragCoord.xy-corner+shift)/vec2(textureSize(pane,0));
    vec3 refracted=texture(pane,st).rgb;
    vec2 d=uv+vec2(.31,.45);
    float glint=.88*max(0.,1.-7.*dot(d,d))+.377*max(0.,uv.y)*q;
    color=vec4(refracted*(.65+.22*uv.y-.19*q)+glint+vec3(.024,.039,.067),meta.y*min(1.,(1.-q)*4.));
  }else color=vec4(meta.x==3.?vec3(.937,.96,.976):vec3(.768,.85,.976),meta.y*(1.-q));
}`;
export function gpuPrecipitation(gl,link){
  const field=makePrecipitation(),{program,uniforms:u}=link(gl,particleVertex,particleFragment);
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),texture=gl.createTexture();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bufferData(gl.ARRAY_BUFFER,field.points.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const T=gl.TEXTURE_2D;
  gl.bindTexture(T,texture);gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  let tw=0,th=0;
  return {
    draw(rig,bounds,sky,night){
      const n=field.collect(rig,bounds,sky,night);if(!n)return;
      const {x0,y0,x1,y1}=bounds,w=field.glass?x1-x0:1,h=field.glass?y1-y0:1;
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T,texture);
      if(w!==tw||h!==th){
        gl.texImage2D(T,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);tw=w;th=h;
      }
      if(field.glass)gl.copyTexSubImage2D(T,0,0,0,x0,rig.height-y1,w,h);
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,field.points,0,n*8);
      gl.uniform2f(u.viewport,rig.width,rig.height);gl.uniform2f(u.corner,x0,rig.height-y1);
      gl.uniform1i(u.pane,0);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);gl.depthMask(true);
      gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
    },
    destroy(){gl.deleteTexture(texture);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteProgram(program)}
  };
}
