import {homeLight,homeShader} from './atmosphere.js';
import {balcony,balconyGlass,balconyPose} from './balcony.js';
import {gpuPrecipitation,makePrecipitation,paintPrecipitation} from './precipitation.js';
import {buildFacades,seasonalSurfaces} from './facades.js';
import {rasterFacades,facadeSun,lowSun,goldenPower} from './facade-raster.js';
import {reflection} from './victor-lighting.js';
import {gpuProbe,probeShader,probeSample,glazingLight,glazingShader,fixtureGlint,paneEdge,doorEdge} from './optics.js';

// Z-up listening camera. UVs have their origin at top left.
const tau=2*Math.PI;
// In the Belfast panorama the brightest cloud break is centred at (2642,951).
// Place it on the low sun, keeping the photographed horizon below the roofs.
const sunset=[2642/4096-Math.atan2(lowSun[0],lowSun[1])/tau,
  (1024-951)*tau/4096-.5*Math.atan(lowSun[2]),.5];
const lights={
  // panorama heading (turns), horizon lift and elevation scale (radians)
  dusk: {sky:[.633,.031,1.58], facade:[.99,.926,.864],leaves:[.88,.81,.76]},
  sun:  {sky:[.944,.115,1.59], facade:[1,1.04,1.11],leaves:[1.03,1.07,1.10]},
  golden:{sky:sunset,facade:[.72,.765,.935],leaves:[.72,.80,.95]},
  night:{sky:[.651,.191,1.58], facade:[1.13,1.12,1.10],leaves:[.081,.153,.28]}
};
export const sceneMode=lighting=>lighting==='afterhours'?'night':lighting==='sun'||lighting==='golden'?lighting:'dusk';
export function viewFiles(mode){
  return ['sky-'+(mode==='golden'?'dusk':mode),'surfaces-'+(mode==='night'?'night':'day'),'birches'].map(file=>'view/'+file+'.webp');
}

async function decode(src){
  const image=new Image();
  image.src=new URL(src,import.meta.url).href;
  await image.decode();
  return image;
}

// Change only the green component of the birches, preserving their bark.
const foliage={spring:[.19,.28,.09],autumn:[.86,.11,-.16]};

// In winter the apartments are visible through the bare branches. Draw
// these once into the same cylindrical projection as the leafy cutout.
// The seed fixes the twig positions across camera and renderer changes.
function winterBirches(){
  const c=document.createElement('canvas');
  c.width=1536;c.height=768;
  const g=c.getContext('2d');
  let seed=137;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const wood='#483d37';
  g.lineCap='round';
  function branch(x,y,angle,length,level){
    for(let i=0;i<3;i++){
      const u=x+Math.sin(angle)*length,v=y-Math.cos(angle)*length;
      g.moveTo(x,y);g.lineTo(u,v);
      if(level)branch(u,v,angle+(rand()<.5?-1:1)*(.35+rand()*.65),length*.52,level-1);
      angle+=(rand()-.5)*.51+Math.sign(angle)*(level?.05:.28);
      x=u;y=v;
    }
  }
  for(const [root,top] of [[221,148],[770,337],[588,294],[998,171],[1372,132],
    [61,75],[352,225],[511,364],[891,245],[1099,116],[1465,182],[1241,40]]){
    // The compressed bottom of the panorama meets the ground near v=.934.
    let x=root,y=717+3*Math.sin(7*((root/c.width-.5)/.682-.032));
    const height=y-top,lean=(rand()-.5)*4,limbs=[];
    for(let j=0;j<28;j++){
      const u=x+lean+(rand()-.5)*6,v=y-height/28;
      const width=(1-j/28)*height*.015+.8;
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);
      g.lineWidth=width;g.strokeStyle=wood;g.stroke();
      if(width>2){
        g.beginPath();g.moveTo(x-width*.07,y);g.lineTo(u-width*.07,v+rand()*3);
        g.lineWidth=width*.66;g.strokeStyle=j<6?'#807267':'#c6c1af';g.stroke();
      }
      if(j>=5){
        const side=j%2?1:-1;
        limbs.push([u,v,side*(.35+rand()*.94),Math.min(1,(28-j)/8)*height*(.027+.038*rand())]);
      }
      x=u;y=v;
    }
    g.beginPath();
    for(const limb of limbs)branch(...limb,3);
    g.strokeStyle=wood;g.lineWidth=.85;g.stroke();
  }
  return c;
}

// Only the selected sky and matching facade are resident. Change all three
// samplers atomically, even when several lamp changes overtake image decode.
export async function windowLayers(initial,prepare,release=()=>{},read=decode){
  let loaded=new Map(),current=null,seq=0,stopped=false,winter;
  const placeholders=new Set();
  function placeholder(mode,i){
    const c=document.createElement('canvas');
    c.width=c.height=16;
    if(i!==2){
      const ctx=c.getContext('2d');
      ctx.fillStyle=i===1?'#aab0b9':mode==='night'?'#557299':mode==='sun'?'#bdd6e9':'#f6c995';
      ctx.fillRect(0,0,16,16);
    }
    return c;
  }
  async function select(lighting,changed,interior){
    if(stopped)return;
    const mode=sceneMode(lighting),ticket=++seq;
    if(current?.mode===mode&&!placeholders.size){
      if(interior)await interior;
      if(!stopped&&ticket===seq)changed?.();
      return;
    }
    const files=viewFiles(mode);
    const ready=src=>loaded.has(src)&&!placeholders.has(src);
    const images=await Promise.all(files.map(async src=>{
      if(ready(src))return null;
      try{return await read(src)}catch{
        if(stopped||ticket!==seq)return null;
        return read(src).catch(()=>null);
      }
    }));
    if(interior)await interior;
    if(stopped||ticket!==seq)return;
    // Keep an intact panorama when a lighting change loses its network
    // connection. A failed layer on first boot gets a neutral placeholder.
    const missing=files.filter((src,i)=>!ready(src)&&!images[i]);
    if(missing.length&&current&&!placeholders.size)return;
    const next=new Map();
    try{
      files.forEach((src,i)=>{
        if(ready(src))next.set(src,loaded.get(src));
        else next.set(src,prepare(images[i]||placeholder(mode,i),i));
      });
    }catch(error){
      for(const [src,value] of next)if(loaded.get(src)!==value)release(value);
      throw error;
    }
    for(const [src,value] of loaded)if(next.get(src)!==value)release(value);
    placeholders.clear();
    for(const src of missing)placeholders.add(src);
    loaded=next;
    current={mode,...lights[mode],maps:files.map(src=>loaded.get(src))};
    changed?.();
  }
  await select(initial);
  return {
    select,get frame(){return current},
    maps(season){
      if(season!=='winter')return current.maps;
      winter??=prepare(winterBirches(),2);
      return [current.maps[0],current.maps[1],winter];
    },
    destroy(){
      stopped=true;for(const value of loaded.values())release(value);
      if(winter)release(winter);
      loaded.clear();current=winter=null;
    }
  };
}

// The scissor moves to the parapet as we step through the door. While
// straddling the jamb the near plane can cross the opening, so let the
// depth-tested room clip the full view. Clip before perspective division.
export function windowBounds(rig){
  if(!rig.perspective)return null;
  const {matrix:m,near,width:w,height:h,eye}=rig;
  const {inside,outside,left,right,north,west,east}=balcony;
  const beyond=eye[1]>=outside;
  const wall=beyond?north-.25:inside;
  if(wall-eye[1]<=near*Math.hypot(1,rig.w/rig.distance,rig.h/rig.distance))return {x0:0,y0:0,x1:w,y1:h};
  const opening=beyond?
    [[west-.2,-1],[east+.2,-1],[east+.2,14.4],[west-.2,14.4]]:
    [[-12.3,-2.2],[left-.2,-2.2],[left-.2,-9.5],[right+.2,-9.5],[right+.2,11.1],[-12.3,11.1]];
  const points=opening.map(([x,z])=>
    [0,1,3].map(i=>m[i]*x+m[i+4]*wall+m[i+8]*z+m[i+12]));
  let x0=w,y0=h,x1=0,y1=0;
  function include(x,y,d){
    const u=(1+x/d)*w*.5,v=(1-y/d)*h*.5;
    x0=Math.min(x0,Math.floor(u)-2);x1=Math.max(x1,Math.ceil(u)+2);
    y0=Math.min(y0,Math.floor(v)-2);y1=Math.max(y1,Math.ceil(v)+2);
  }
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length];
    if(p[2]>=near)include(...p);
    if((p[2]<near)!==(q[2]<near)){
      const a=(near-p[2])/(q[2]-p[2]);
      include(p[0]+a*(q[0]-p[0]),p[1]+a*(q[1]-p[1]),near);
    }
  });
  x0=Math.max(0,x0);x1=Math.min(w,x1);
  y0=Math.max(0,y0);y1=Math.min(h,y1);
  return x1>x0&&y1>y0?{x0,y0,x1,y1}:null;
}

function glazing(mode,air,probes){
  if(!probes?.room)return null;
  const night=mode==='night',sun=mode==='sun'||mode==='golden';
  const probe=reflection(probes.room,sun,night,mode==='golden');
  if(!probe)return null;
  const tilt=.16*(air.vent||0);
  const door=balconyPose(air.balcony||0).m;
  return {probe,light:glazingLight(probes,sun,night,air),c:Math.cos(tilt),s:Math.sin(tilt),door};
}

export const windowVertex=`#version 300 es
precision highp float;
uniform vec3 forward, across, up;
out vec3 ray;
void main(){
  vec2 p=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);
  ray=forward+p.x*across+p.y*up;
  gl_Position=vec4(p,1.,1.);
}`;
export const windowFragment=`#version 300 es
precision highp float;
in vec3 ray;
uniform vec3 eye, sky, leaves, foliage;
uniform float cloud,golden;
uniform sampler2D clouds, trees;
uniform bool night, sun, foreground;
uniform vec2 sash,door;
${probeShader}
${glazingShader}
out vec4 color;
// Compose over premultiplied leaves and the depth-tested courtyard in one
// pass. The centre light rotates around the bottom hinge with the timber.
vec4 reflectPane(vec4 scene){
  if(!uHasProbe||ray.y<=0.)return scene;
  float facing=dot(ray.yz,sash);
  float t=dot(vec2(17.58,-1.59)-eye.yz,sash)/max(facing,.00001);
  vec3 p=eye+ray*t,n=vec3(0.,sash);
  if(t<=0.||facing<=0.||abs(p.x+2.305)>2.9225||abs((p.z+1.59)/sash.x-4.8375)>4.71){
    t=(${balcony.inside}-eye.y)/ray.y;
    p=eye+ray*t;
    if(t>0.&&p.x<${balcony.left}){
      if(paneEdge(p.xz)<0.||(abs(p.x+2.305)<3.06&&p.z<8.15))return scene;
      n=vec3(0.,1.,0.);
    }else{
      vec2 pin=vec2(${balcony.hinge},${balcony.outside});
      n=vec3(-door.y,door.x,0.);
      float incidence=dot(ray,n);
      if(incidence<=0.)return scene;
      t=(dot(pin-eye.xy,n.xy)+(${balconyGlass.y}-pin.y))/incidence;
      p=eye+ray*t;
      if(t<=0.||doorEdge(vec2(pin.x+dot(p.xy-pin,door),p.z))<0.)return scene;
    }
  }
  vec3 d=normalize(ray),r=reflect(d,n);
  float q=1.-clamp(dot(d,n),0.,1.);
  float lamp=fixtureGlint(p,r);
  vec3 room=probe(p,r,.17)*vec3(.94,.985,1.)*uGlazing.w;
  float alpha=min(.29,.045+.09*(1.-uGlazing.z)+.24*q*q*q*q*q+.14*lamp);
  vec3 shine=min(vec3(1.),room+vec3(1.,.72,.39)*lamp);
  return mix(scene,vec4(shine,1.),alpha);
}
void main(){
  vec3 d=ray/max(length(ray.xy),.0001);
  vec3 deltaSun=d-vec3(${lowSun.join(',')});
  float radius2=dot(deltaSun,deltaSun);
  float halo=golden/(1.+8.*radius2);
  if(foreground){
    vec3 o=(eye-vec3(0.,0.,6.6))/185.;
    float b=dot(d.xy,o.xy);
    float t=sqrt(1.-dot(o.xy,o.xy)+b*b)-b;
    float a=atan(o.x+t*d.x,o.y+t*d.y),u=.5+(a+.032)*.682;
    float v=.049-(o.z+t*d.z)/.815+sin(7.*a)*.059;
    if(v>.72)v=1.-.28/(1.+(v-.72)/.28);
    vec4 leaf=texture(trees,vec2(1.-abs(1.-abs(u)),v));
    leaf.rgb=clamp(leaf.rgb+foliage*max(0.,leaf.g-leaf.b),vec3(0.),vec3(leaf.a));
    vec3 canopy=leaves*mix(vec3(1),vec3(.69,.78,.88),cloud);
    canopy+=vec3(.98,.37,.04)*halo*clamp(1.14-1.6*v,0.,1.);
    color=reflectPane(vec4(leaf.rgb*canopy,leaf.a));
    return;
  }
  float elevation=sky.y+atan(d.z)*sky.z;
  vec2 uv=vec2(sky.x+atan(d.x,d.y)/${tau},1.-elevation/1.570796327);
  vec3 light=texture(clouds,uv).rgb;
  if(sun)light*=vec3(.94,1.01,1.12);
  if(golden>0.){
    float core=golden/(1.+950.*radius2);
    light+=halo*(vec3(.037,.01,0.)-light*vec3(0.,.105,.28))+core*vec3(.11,.18,.45);
  }
  if(night){
    vec2 delta=vec2(uv.x-.6002,1.-uv.y-.15289)*vec2(360.,90./sky.z);
    light=pow(light,vec3(2.4))*vec3(.31,.44,.60)+exp(-5.*dot(delta,delta))*vec3(.85,.72,.54);
  }
  float lum=dot(light,vec3(.25,.65,.1));
  vec3 storm=night?vec3(.09,.125,.18)+(lum-.13)*.28:(sun?vec3(.53,.59,.65):vec3(.36,.405,.49))+(lum-.54)*.5;
  color=vec4(mix(light,storm,cloud),1.);
}`;

export const facadeVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec2 uv;
layout(location=2) in vec3 dayTint;
layout(location=3) in vec3 nightTint;
layout(location=4) in float glass;
layout(location=5) in float sunWeight;
uniform vec3 eye,front,right,up,exposure;
uniform bool night;
uniform float uTime,golden;
${homeShader}
flat out float glow;
out vec3 tint;
out vec2 st;
out float shine;
void main(){
  vec3 p=point-eye;
  float d=-dot(p,front);
  // Same perspective as the listening lens, with a separate 10..1500 depth
  // range. This resolves the 12 mm offset between the glass and its frames.
  float z=(1510.*d-30000.)/1490.;
  gl_Position=vec4(dot(p,right),dot(p,up),z,d);
  glow=night&&glass>0.?homeLight(gl_VertexID/4,uTime):0.;
  tint=(night?nightTint:dayTint)*(exposure+golden*sunWeight*vec3(1.48,.67,.12));
  shine=glass*(night?.025:.09)*(.15+.45*abs(normalize(p).x)+.40*clamp((point.z+180.)/180.,0.,1.));
  st=uv;
}`;
export const facadeFragment=`#version 300 es
precision highp float;
uniform sampler2D surfaces;
in vec3 tint;
flat in float glow;
uniform float cloud;
in vec2 st;
in float shine;
out vec4 color;
void main(){
  vec3 base=texture(surfaces,st,-.32).rgb*tint+shine*vec3(.54,.77,1.);
  float l=dot(base,vec3(.25,.65,.1));
  base=mix(base,base*.46+l*.26+vec3(.045,.072,.11),cloud);
  color=vec4(base+glow*vec3(.89,.54,.24)*(.46+.54*l)*(1.-base),1.);
}`;

function uploadFacades(gl,link){
  const scene=buildFacades(),count=scene.indices.length;
  const season=seasonalSurfaces(scene);
  const {program,uniforms:u}=link(gl,facadeVertex,facadeFragment);
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),eb=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bufferData(gl.ARRAY_BUFFER,scene.vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,scene.indices,gl.STATIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,2,12],[2,3,20],[3,3,32],[4,1,44]]){
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,offset);gl.enableVertexAttribArray(i);
  }
  const sunlight=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sunlight);
  gl.bufferData(gl.ARRAY_BUFFER,facadeSun(scene),gl.STATIC_DRAW);
  gl.vertexAttribPointer(5,1,gl.FLOAT,false,4,0);gl.enableVertexAttribArray(5);
  gl.bindVertexArray(null);
  function upload(data){
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferSubData(gl.ARRAY_BUFFER,data.byteOffset,data);
  }
  return {
    draw(rig,frame,air,power){
      season(air,upload);
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniform1f(u.golden,power);
      gl.uniform3fv(u.eye,rig.eye);gl.uniform3fv(u.front,rig.front);
      gl.uniform3fv(u.right,rig.right.map(v=>v*rig.distance/rig.w));
      gl.uniform3fv(u.up,rig.up.map(v=>v*rig.distance/rig.h));
      gl.uniform1f(u.uTime,air.time);gl.uniform1f(u.cloud,air.clouds);
      gl.uniform3fv(u.exposure,frame.facade);gl.uniform1i(u.night,frame.mode==='night'?1:0);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,frame.maps[1]);gl.uniform1i(u.surfaces,1);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
      gl.bindVertexArray(null);
    },
    destroy(){gl.deleteProgram(program);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(eb);gl.deleteBuffer(sunlight)}
  };
}

// Premultiplied mipmaps keep tiny chimneys and leaves free of dark fringes.
export async function gpuWindow(gl,link,lighting){
  const {program,uniforms:u}=link(gl,windowVertex,windowFragment);
  const target=gl.TEXTURE_2D,buildings=uploadFacades(gl,link);
  function prepare(image,index){
    const tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(target,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,index===0?gl.REPEAT:gl.CLAMP_TO_EDGE);
    if(index===1)gl.texParameteri(target,gl.TEXTURE_MAX_LEVEL,3);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(target);
    return tex;
  }
  const particles=gpuPrecipitation(gl,link);
  const sources=await windowLayers(lighting,prepare,tex=>gl.deleteTexture(tex));
  return {
    select:sources.select,
    draw(rig,air,probes){
      const bounds=windowBounds(rig);if(!bounds)return;
      const {x0,y0,x1,y1}=bounds,{mode,sky,leaves}=sources.frame,maps=sources.maps(air.season);
      const power=goldenPower(mode,air);
      gl.enable(gl.SCISSOR_TEST);gl.scissor(x0,rig.height-y1,x1-x0,y1-y0);
      gl.useProgram(program);gl.bindVertexArray(null);
      const pane=glazing(mode,air,probes);
      gpuProbe(gl,u,pane?.probe,false,maps[0]);
      if(pane){
        gl.uniform4fv(u.uGlazing,pane.light);
        gl.uniform2f(u.sash,pane.c,pane.s);
        gl.uniform2f(u.door,pane.door[0],pane.door[1]);
      }
      gl.uniform3fv(u.forward,rig.front.map(v=>-v));
      gl.uniform3fv(u.across,rig.right.map(v=>v*rig.w/rig.distance));
      gl.uniform3fv(u.up,rig.up.map(v=>v*rig.h/rig.distance));
      gl.uniform3fv(u.eye,rig.eye);gl.uniform3fv(u.sky,sky);
      gl.uniform3fv(u.leaves,leaves);gl.uniform1f(u.cloud,air.clouds);
      gl.uniform3fv(u.foliage,foliage[air.season]||[0,0,0]);
      gl.uniform1i(u.sun,mode==='sun'?1:0);
      gl.uniform1f(u.golden,power);
      gl.uniform1i(u.night,mode==='night'?1:0);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(target,maps[0]);gl.uniform1i(u.clouds,0);
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(target,maps[2]);gl.uniform1i(u.trees,2);
      gl.depthMask(false);gl.uniform1i(u.foreground,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
      buildings.draw(rig,sources.frame,air,power);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);gl.uniform1i(u.foreground,1);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
      gl.disable(gl.BLEND);particles.draw(rig,bounds,air,mode==='night');gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE0);
    },
    destroy(){sources.destroy();buildings.destroy();particles.destroy();gl.deleteProgram(program)}
  };
}

// The software deck only evaluates these rays on a full scene change. The
// record and all its moving parts keep using the cached room between changes.
function preparePixels(image){
  const c=document.createElement('canvas'),levels=[];
  let w=c.width=image.naturalWidth||image.width,h=c.height=image.naturalHeight||image.height;
  const g=c.getContext('2d',{willReadFrequently:true});
  // One full-resolution level for monitors and two smaller levels for phones.
  for(let i=0;i<3;i++){
    g.clearRect(0,0,w,h);g.drawImage(image,0,0,w,h);
    const data=g.getImageData(0,0,w,h).data;
    for(let k=3;k<data.length;k+=4)if(data[k]!==255){
      const a=data[k]/255;data[k-3]*=a;data[k-2]*=a;data[k-1]*=a;
    }
    levels.push({data,w,h});w>>=1;h>>=1;
  }
  c.width=c.height=1;
  return levels;
}
function mip(levels,focal,pixelsPerRadian){
  return levels[Math.min(2,Math.max(0,Math.floor(Math.log2(pixelsPerRadian/focal)+.25)))];
}
function sample(out,{data,w,h},u,v){
  const x=Math.max(0,Math.min(w-1.001,u*w-.5)),y=Math.max(0,Math.min(h-1.001,v*h-.5));
  const i=x|0,j=y|0,a=x-i,b=y-j,k=(j*w+i)*4,l=k+w*4;
  for(let c=0;c<4;c++){
    const p=data[k+c],q=data[l+c];
    out[c]=(p+(data[k+c+4]-p)*a)*(1-b)+(q+(data[l+c+4]-q)*a)*b;
  }
}

function reflectPane({probe,light,c,s,door},eye,rx,ry,rz,row,i){
  if(ry<=0)return;
  let facing=ry*c+rz*s,nx=0;
  let t=((17.58-eye[1])*c-(1.59+eye[2])*s)/Math.max(facing,.00001);
  let x=eye[0]+rx*t,y=eye[1]+ry*t,z=eye[2]+rz*t;
  if(t<=0||facing<=0||Math.abs(x+2.305)>2.9225||Math.abs((z+1.59)/c-4.8375)>4.71){
    y=balcony.inside;t=(y-eye[1])/ry;x=eye[0]+rx*t;z=eye[2]+rz*t;
    if(t>0&&x<balcony.left){
      if(paneEdge(x,z)<0||(Math.abs(x+2.305)<3.06&&z<8.15))return;
      c=1;s=0;facing=ry;
    }else{
      // Intersect the actual door plane. Its projected footprint shrinks
      // toward the hinge as it opens, leaving the passage clear.
      const {hinge,outside}=balcony;
      nx=-door[1];c=door[0];s=0;
      facing=rx*nx+ry*c;
      if(facing<=0)return;
      t=((hinge-eye[0])*nx+(outside-eye[1])*c+(balconyGlass.y-outside))/facing;
      x=eye[0]+rx*t;y=eye[1]+ry*t;z=eye[2]+rz*t;
      if(t<=0||doorEdge(hinge+(x-hinge)*c+(y-outside)*door[1],z)<0)return;
    }
  }
  const inv=1/Math.sqrt(rx*rx+ry*ry+rz*rz),dot=facing*inv;
  rx=rx*inv-2*dot*nx;ry=ry*inv-2*dot*c;rz=rz*inv-2*dot*s;
  const q=1-Math.min(1,dot);
  const lamp=fixtureGlint(light,x,y,z,rx,ry,rz);
  const room=probeSample(probe,x,y,z,rx,ry,rz,.17);
  const a=Math.min(.29,.045+.09*(1-light[2])+.24*q*q*q*q*q+.14*lamp);
  const r=Math.min(255,(room&255)*.94*light[3]+255*lamp);
  const g=Math.min(255,(room>>8&255)*.985*light[3]+255*.72*lamp);
  const b=Math.min(255,(room>>16&255)*light[3]+255*.39*lamp);
  row[i]=a;row[i+1]=r*a;row[i+2]=g*a;row[i+3]=b*a;
}

// A filtered room probe has much lower angular resolution than the sky.
// Interpolate its premultiplied reflection between two short scanlines.
// Keep exterior colour and indoor occlusion at full resolution.
function reflectPanes(rig,bounds,pane,bytes,depth){
  const {x0,y0,x1,y1}=bounds,{right,up,front,eye,focal,ox,oy}=rig;
  const step=Math.max(1,Math.min(12,Math.floor(focal/120)));
  const size=4*(1+Math.ceil((x1-x0)/step));
  let a=new Float32Array(size),b=new Float32Array(size);
  function scan(row,y){
    row.fill(0);
    const sy=oy-y-.5;
    let rx=sy*up[0]-focal*front[0]+(x0+.5-ox)*right[0];
    let ry=sy*up[1]-focal*front[1]+(x0+.5-ox)*right[1];
    const rz=sy*up[2]-focal*front[2];
    for(let i=0;i<size;i+=4,rx+=step*right[0],ry+=step*right[1])reflectPane(pane,eye,rx,ry,rz,row,i);
  }
  scan(a,y0);
  for(let y=y0;y<y1;y+=step){
    scan(b,y+step);
    const bottom=Math.min(y1,y+step);
    for(let j=y;j<bottom;j++){
      const v=(j-y)/step,u=1-v;
      let alpha=a[0]*u+b[0]*v,r=a[1]*u+b[1]*v,g=a[2]*u+b[2]*v,blue=a[3]*u+b[3]*v;
      for(let x=x0,i=4;x<x1;x+=step,i+=4){
        const aa=a[i]*u+b[i]*v,rr=a[i+1]*u+b[i+1]*v,gg=a[i+2]*u+b[i+2]*v,bb=a[i+3]*u+b[i+3]*v;
        if(alpha||aa){
          const da=(aa-alpha)/step,dr=(rr-r)/step,dg=(gg-g)/step,db=(bb-blue)/step;
          const end=Math.min(x1,x+step);
          for(let k=x,p=j*rig.width+x;k<end;k++,p++,alpha+=da,r+=dr,g+=dg,blue+=db){
            if(depth[p]!==-Infinity)continue;
            const q=1-alpha;
            bytes[4*p]=bytes[4*p]*q+r;
            bytes[4*p+1]=bytes[4*p+1]*q+g;
            bytes[4*p+2]=bytes[4*p+2]*q+blue;
          }
        }
        alpha=aa;r=rr;g=gg;blue=bb;
      }
    }
    const tmp=a;a=b;b=tmp;
  }
}

export function paintWindow(rig,pixels,depth,frame,scene,probes){
  const bounds=windowBounds(rig);
  if(!bounds)return;
  const {x0,y0,x1,y1}=bounds,{right,up,front,eye,focal,ox,oy}=rig;
  const {mode,sky,leaves,maps}=frame;
  const k=frame.clouds||0;
  const power=goldenPower(mode,frame);
  const storm=mode==='night'?[23,32,46]:mode==='sun'?[135,150,166]:[92,103,125];
  const leaf=leaves.map((v,i)=>v*(1-k*[.31,.22,.12][i])),tint=foliage[frame.season];
  const clouds=mip(maps[0],focal,800),trees=mip(maps[2],focal,1080);
  const light=[0,0,0,0],tree=[0,0,0,0];
  const bytes=new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength);
  const ex=eye[0]/185,ey=eye[1]/185,ez=(eye[2]-6.6)/185;
  // Sky, depth-tested architecture, then the closer tree canopy.
  for(let pass=0;pass<2;pass++){
    if(pass)rasterFacades(rig,bounds,pixels,depth,frame,scene);
    for(let y=y0;y<y1;y++){
      const sy=oy-y-.5;
      let rx=sy*up[0]-focal*front[0]+(x0+.5-ox)*right[0];
      let ry=sy*up[1]-focal*front[1]+(x0+.5-ox)*right[1];
      const rz=sy*up[2]-focal*front[2];
      let idx=y*rig.width+x0;
      for(let x=x0;x<x1;x++,idx++,rx+=right[0],ry+=right[1]){
        if(depth[idx]!==-Infinity)continue;
        const len=Math.max(.0001,Math.sqrt(rx*rx+ry*ry)),slope=rz/len;
        const radius2=power?(rx/len-lowSun[0])**2+(ry/len-lowSun[1])**2+(slope-lowSun[2])**2:0;
        const halo=power/(1+8*radius2);
        if(pass){
          if(slope>.16)continue;
          const dx=rx/len,dy=ry/len,b=dx*ex+dy*ey,t=Math.sqrt(1-ex*ex-ey*ey+b*b)-b;
          const a=Math.atan2(ex+t*dx,ey+t*dy),u=.5+(a+.032)*.682;
          let v=.049-(ez+t*slope)/.815+Math.sin(7*a)*.059;
          if(v<0)continue;
          if(v>.72)v=1-.28/(1+(v-.72)/.28);
          sample(tree,trees,1-Math.abs(1-Math.abs(u)),v);
          if(tint){
            const green=Math.max(0,tree[1]-tree[2]);
            for(let c=0;c<3;c++)tree[c]=Math.max(0,Math.min(tree[3],tree[c]+tint[c]*green));
          }
          const visible=1-tree[3]/255;
          if(frame.homes&&visible<.58)frame.homes[(y-y0)*(x1-x0)+x-x0]=0;
          const rim=halo*Math.min(1,Math.max(0,1.14-1.6*v));
          bytes[idx*4]=tree[0]*(leaf[0]+.98*rim)+bytes[idx*4]*visible;
          bytes[idx*4+1]=tree[1]*(leaf[1]+.37*rim)+bytes[idx*4+1]*visible;
          bytes[idx*4+2]=tree[2]*(leaf[2]+.04*rim)+bytes[idx*4+2]*visible;
          continue;
        }
        const u=sky[0]+Math.atan2(rx,ry)/tau,alt=sky[1]+Math.atan(slope)*sky[2];
        sample(light,clouds,u-Math.floor(u),1-alt*4/tau);
        if(mode==='sun'){light[0]*=.94;light[1]*=1.01;light[2]*=1.12}
        if(power){
          const core=power/(1+950*radius2);
          light[0]+=255*(halo*.037+core*.11);
          light[1]+=halo*(255*.01-light[1]*.105)+255*core*.18;
          light[2]+=255*core*.45-halo*light[2]*.28;
        }
        if(mode==='night'){
          const du=(u-.6002)*360,dv=(alt*360/tau-13.7601)/sky[2],moon=255*Math.exp(-5.*(du*du+dv*dv));
          light[0]=255*.31*(light[0]/255)**2.4+moon*.85;
          light[1]=255*.44*(light[1]/255)**2.4+moon*.72;
          light[2]=255*.60*(light[2]/255)**2.4+moon*.54;
        }
        if(k){
          const l=.25*light[0]+.65*light[1]+.1*light[2],diff=mode==='night'?(l-33)*.28:(l-138)*.5;
          for(let c=0;c<3;c++)light[c]+=k*(storm[c]+diff-light[c]);
        }
        bytes[idx*4]=light[0];bytes[idx*4+1]=light[1];bytes[idx*4+2]=light[2];bytes[idx*4+3]=255;
      }
    }
  }
  const pane=glazing(mode,frame,probes);
  if(pane)reflectPanes(rig,bounds,pane,bytes,depth);
}

export async function cpuWindow(lighting){
  const scene=buildFacades(),season=seasonalSurfaces(scene);
  const sources=await windowLayers(lighting,preparePixels);
  const particles=makePrecipitation();
  let bounds,lamps=[];
  return {select:sources.select,destroy:sources.destroy,
    draw(rig,pixels,depth,air,probes){
      bounds=windowBounds(rig);lamps=[];
      if(!bounds)return;
      const {x0,y0,x1,y1}=bounds,pitch=x1-x0;
      const homes=sources.frame.mode==='night'?new Uint32Array(pitch*(y1-y0)):null;
      season(air);
      paintWindow(rig,pixels,depth,{...sources.frame,maps:sources.maps(air.season),season:air.season,
        clouds:air.clouds,direct:air.direct,vent:air.vent,balcony:air.balcony,homes},scene,probes);
      if(homes)for(let i=0;i<homes.length;i++){
        if(homes[i])lamps.push((y0+Math.floor(i/pitch))*rig.width+x0+i%pitch,homes[i]-1);
      }
    },
    animate(rig,air,night,output,depth,base){
      if(!bounds)return;
      if(night)for(let j=0;j<lamps.length;j+=2){
        const i=lamps[j];if(depth[i]!==-Infinity)continue;
        const p=output[i],r=p&255,g=p>>>8&255,b=p>>>16&255;
        const glow=homeLight(lamps[j+1],air.time)*(.46+.54*(.25*r+.65*g+.1*b)/255);
        output[i]=0xff000000|((b+glow*.24*(255-b))<<16)|((g+glow*.54*(255-g))<<8)|(r+glow*.89*(255-r));
      }
      paintPrecipitation(particles,rig,bounds,air,night,output,depth,base);
    }};
}
