import {splitStaticDraws,frustum,offscreen} from './visibility.js';
import {bar,createScreens,screenDraws} from './screens.js';
import {fixtureAt,fixturePose,initialFixtures,lampOn,liveSurface,lampPlates,ventilate} from './fixtures.js';
import {surfaceType,grainAt} from './surface-detail.js';
import {loadBounce,receiverMask} from './indirect.js';
import {ggx,stock,glazingLight,fixtureGlint,materialClass,presetLighting,probeSample,shadeStock} from './optics.js';
import {PLAYER,DESK_X,DESK_Y,DESK_Z} from './bay-anchors.js';
import {projectPoint} from './bay-layout.js';
import {playerLocal,playerPoint,spindle,playerEnvelope} from './dimensions.js';
import {cpuBay,bayVisible,bayRig,cabinetHit,createBayCache} from './bay-draw.js';
import {fetchMesh} from './mesh-data.js';
import {createDeskMotion,deskHit,pressings} from './desk.js';
import {createTonearm} from './tonearm.js';
import {createMechanism} from './mechanics.js';
import {roomMaterial} from './room-materials.js';
import {atmosphere,goldenSun,defaultWeather,sceneDelay,clothOffset,fabricKind,sunlight,windowBeam} from './atmosphere.js';
import {cpuWindow,windowBounds} from './window-view.js';
import {createNeedleInput,pickGroove} from './needle-drop.js';
/* Software Z-buffer used for free orbit when WebGL is unavailable. The indexed
   geometry, camera and articulated transforms are the same as the GPU renderer. */
import {lpPaper,barePlatter,raisedJacket,driveState,inTransit,discRadius} from './lp-motion.js';
import {platterMap,platterLabel,platterPigment} from './pressing-finish.js';
import {walkRig} from './walk.js';
import {drawListener} from './listener.js';
import {STUDIO, RECORD as TOP, listeningRig,projectionForRoom,projectionForRecord, planeAt} from './victor-camera.js';
import {renderSize,printLevel,printSample,resolveCorners} from './scene-finish.js';
import {roomLightClass,tableLamp,listeningLight,listeningPool,bedroomLight,pendant,reflection,grooveSources} from './victor-lighting.js';
import {sleeveFaces,sleeveMotion,createSleeveSwap} from './sleeve-display.js';
const TAU = Math.PI * 2;
const SPINDLE = spindle, LABEL_RADIUS = .64*PLAYER, PAPER_SIZE = 512;
const ARM=playerPoint([1.74,1.35,2.24]), SPEED=playerPoint([2.28,-1.37,0]),
      BRAKE=playerPoint([-2.36,-.08,0]);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const saturate=n=>clamp(n,0,1);
const tone=new Uint8Array(4097);
for(let i=0;i<tone.length;i++){
  const v=i/1024;
  tone[i]=Math.round(255*Math.pow(saturate(v*(2.51*v+.03)/(v*(2.43*v+.59)+.14)),1/2.2));
}
const channel=n=>tone[clamp(Math.round(n*1024),0,4096)];
const rgb=(r,g,b,a=255)=>(a<<24)|(b<<16)|(g<<8)|r;
function family(name){
  if(/walnut|mahogany|oak/i.test(name))return 1;
  if(/vinyl|shellac/i.test(name))return 2;
  return 0;
}
const textureCache = new Map();
function imageLevels(image,limit=1024){
  const aspect=(image.naturalWidth||image.width)/(image.naturalHeight||image.height);
  let w=Math.min(limit,image.naturalWidth||image.width),h=Math.max(1,Math.round(w/aspect));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});const levels=[];
  while(true){
    g.clearRect(0,0,w,h);g.drawImage(image,0,0,w,h);
    levels.push({data:new Uint32Array(g.getImageData(0,0,w,h).data.buffer),w,h});
    if(w===1&&h===1)return levels;
    w=Math.max(1,w>>1);h=Math.max(1,h>>1);
  }
}
function loadTexture(path){
  if(!textureCache.has(path)){
    textureCache.set(path,new Promise((resolve,reject)=>{
      const image=new Image();
      image.onerror=()=>reject(new Error('Could not load the room materials.'));
      image.onload=()=>resolve(imageLevels(image));
      image.src=new URL(path,import.meta.url).href;
    }).catch(e=>{textureCache.delete(path);throw e}));
  }
  return textureCache.get(path);
}
async function loadPart(prefix){
  const [data,bytes]=await Promise.all([
    fetch(new URL(prefix+'.json',import.meta.url)).then(r=>{
      if(!r.ok)throw Error('Cannot load the listening room.');
      return r.json();
    }),
    fetchMesh(prefix)
  ]);
  const n=data.vertices,indexBytes=data.indices*4,aoStart=n*12+indexBytes,rawEnd=aoStart+(data.ao?n:0);
  const uvStart=Math.ceil(rawEnd/4)*4,expected=data.uv?uvStart+n*8:rawEnd;
  if(bytes.byteLength!==expected)throw new Error('Invalid room geometry.');
  if(prefix==='cafe-model')data.draws=screenDraws(data,bytes);
  const raw=new Int16Array(bytes,0,n*6),indices=new Uint32Array(bytes,n*12,data.indices);
  const p=new Float32Array(n*3),norm=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    p[i*3+j]=raw[i*6+j]/data.scale;norm[i*3+j]=raw[i*6+j+3]/32767;
  }
  // Pre-transform the rigid assembly once, before computing bounds and shadows.
  if(prefix==='victor-model')for(let i=0;i<p.length;i+=3){
    p[i]=p[i]*PLAYER+DESK_X;p[i+1]=p[i+1]*PLAYER+DESK_Y;p[i+2]=p[i+2]*PLAYER+DESK_Z;
  }
  const ao=data.ao?new Uint8Array(bytes,aoStart,n):new Uint8Array(n).fill(255);
  const uv=data.uv?new Float32Array(bytes,uvStart,n*2):new Float32Array(n*2);
  const materials=await Promise.all(data.materials.map(async m=>({...m,kind:family(m.name),fabric:fabricKind(m.name),finish:materialClass(m.name),lightClass:roomLightClass(m.name),cutout:roomLightClass(m.name)===7,levels:m.texture?await loadTexture(m.texture):null})));
  for(const mat of materials){
    mat.profile=surfaceType(mat.name,mat.finish);
    mat.fibre=[0,2,0,1,3,0,1,1,0][mat.profile];
    mat.contrast=[0,.089,0,.016,.18,0,.096,.105,0][mat.profile];
  }
  const draws=data.draws.filter(d=>!materials[d.material].name.toLowerCase().includes('blank groove bands'));
  return {n,p,norm,uv,indices,draws,materials,ao};
}
let loading;
function loadModel(){
  if(!loading)loading=Promise.all([loadPart('victor-model'),loadPart('cafe-model')]).then(([model,room])=>{
    const n=model.n+room.n,combined={n,instrumentVertices:model.n,draws:model.draws.slice(),materials:[...model.materials,...room.materials]};
    for(const [key,width,Type] of [['p',3,Float32Array],['norm',3,Float32Array],['uv',2,Float32Array],['ao',1,Uint8Array]]){
      combined[key]=new Type(n*width);combined[key].set(model[key]);combined[key].set(room[key],model.n*width);
    }
    combined.indices=new Uint32Array(model.indices.length+room.indices.length);
    combined.indices.set(model.indices);
    for(let i=0;i<room.indices.length;i++)combined.indices[model.indices.length+i]=room.indices[i]+model.n;
    for(const d of room.draws)combined.draws.push({...d,start:d.start+model.indices.length,material:d.material+model.materials.length,group:d.group});
    // Retain original material batches and skip static chunks outside the
    // camera. Animated groups must be checked only after their transforms.
    combined.visibleBatches=splitStaticDraws(combined);
    return combined;
  }).catch(error=>{loading=undefined;throw error});
  return loading;
}
function blankTexture(){
  const c=document.createElement('canvas');c.width=c.height=PAPER_SIZE;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.scale(PAPER_SIZE/256,PAPER_SIZE/256);
  const enamel=g.createLinearGradient(0,0,256,256);
  enamel.addColorStop(0,'#482026');enamel.addColorStop(1,'#673139');
  g.fillStyle=enamel;g.fillRect(0,0,PAPER_SIZE,PAPER_SIZE);
  for(const r of [.46,.45,.18]){
    g.beginPath();g.arc(128,128,256*r,0,TAU);g.lineWidth=1;g.strokeStyle='#d8c49e';g.stroke();
  }
  g.fillStyle='#f0dfbf';g.font='italic 38px Georgia,serif';g.textAlign='center';g.fillText('$.pohhu¥',128,96);
  return new Uint32Array(g.getImageData(0,0,PAPER_SIZE,PAPER_SIZE).data.buffer);
}
function labelLevels(first,size=PAPER_SIZE){
  let data=first;
  const levels=[{data,size}];
  while(size>1){
    const half=size>>1,smaller=new Uint32Array(half*half);
    for(let j=0;j<half;j++)for(let i=0;i<half;i++){
      const at=(2*j)*size+2*i;
      const a=data[at],b=data[at+1],c=data[at+size],d=data[at+size+1];
      // The pair masks hold independent channels without overflow across bytes.
      const rb=((((a&0xff00ff)+(b&0xff00ff)+(c&0xff00ff)+(d&0xff00ff))>>>2)&0xff00ff);
      const ga=((((a>>>8&0xff00ff)+(b>>>8&0xff00ff)+(c>>>8&0xff00ff)+(d>>>8&0xff00ff))>>>2)&0xff00ff);
      smaller[j*half+i]=rb|(ga<<8);
    }
    data=smaller;size=half;levels.push({data,size});
  }
  return levels;
}
export function pressingLevels(source){
  if(!source)return null;
  const size=source.width;
  let bytes;
  try{bytes=source.getContext('2d').getImageData(0,0,size,size).data}
  catch{return null}
  // Match the GPU's premultiplied filtering at clear/opaque boundaries.
  for(let i=0;i<bytes.length;i+=4){
    const coverage=bytes[i+3]/255;
    bytes[i]*=coverage;bytes[i+1]*=coverage;bytes[i+2]*=coverage;
  }
  return labelLevels(new Uint32Array(bytes.buffer),size).map(({data,size})=>({data,w:size,h:size}));
}
export function stampPressing(levels,points,base,output,kind,ca,sa,texel){
  for(let j=0;j<points.length;j+=7){
    const i=points[j];
    if(kind[i]!==2)continue;
    const dx=points[j+1],dy=points[j+2],level=levels[points[j+3]],margin=.5/level.w;
    const u=clamp(.5+ca*dx-sa*dy,margin,1-margin),v=clamp(.5-sa*dx-ca*dy,margin,1-margin);
    printSample(level,u,v,texel,0,1);
    const felt=points[j+4],gain=points[j+5],through=(1-texel[3])*points[j+6];
    const p=base[i],r=p&255,g=p>>>8&255,b=p>>>16&255;
    output[i]=rgb(Math.min(255,r+texel[0]*gain*(255-.6*r)+(felt&255)*through)|0,
      Math.min(255,g+texel[1]*gain*(255-.6*g)+(felt>>>8&255)*through)|0,
      Math.min(255,b+texel[2]*gain*(255-.6*b)+(felt>>>16&255)*through)|0);
  }
}
// Intersect a scanline with the three barycentric half-planes. Long thin
// triangles can span most of the canvas but cover only a few pixels per row.
// Round outwards and keep the original pixel-centre coverage test below.
export function scanSpan(span,width,u,v,du,dv){
  let left=0,right=width;
  const pad=.0000101;
  if(du>0)left=Math.max(left,(-pad-u)/du);
  else if(du<0)right=Math.min(right,(-pad-u)/du);
  if(dv>0)left=Math.max(left,(-pad-v)/dv);
  else if(dv<0)right=Math.min(right,(-pad-v)/dv);
  const dw=du+dv;
  if(dw>0)right=Math.min(right,(1+pad-u-v)/dw);
  else if(dw<0)left=Math.max(left,(1+pad-u-v)/dw);
  span[0]=Math.floor(left);
  span[1]=Math.ceil(right);
}
function project(rig,x,y,z){
  const t=rig.target;x-=t[0];y-=t[1];z-=t[2];
  const d=x*rig.front[0]+y*rig.front[1]+z*rig.front[2],inv=1/(rig.distance-d);
  const sc=rig.perspective?rig.focal*inv:rig.scale;
  return [rig.ox+sc*(x*rig.right[0]+y*rig.right[1]),rig.oy-sc*(x*rig.up[0]+y*rig.up[1]+z*rig.up[2]),rig.perspective?inv:d];
}
function plane(rig,x,y,z){
  const onPlane=planeAt(rig,(x-rig.ox)/rig.ox,(rig.oy-y)/rig.oy,z);
  if(!onPlane)return null;
  const t=rig.target,f=rig.front,d=(onPlane[0]-t[0])*f[0]+(onPlane[1]-t[1])*f[1]+(z-t[2])*f[2];
  return [onPlane[0],onPlane[1],rig.perspective?1/(rig.distance-d):d];
}
// Each vertex lit in world coordinates. Broad, directional studio panels give
// brass and nickel distinct curved reflections as the observer orbits the horn.
const lamps=[[...pendant,18],[...tableLamp,14],[...listeningLight,10],[...bedroomLight,50]];
const softColor=[1,.96,.83],rimColor=[.78,.92,1.10],practicalColor=[1,.584,.273];
const ambientLow=[.215,.163,.131],ambientHigh=[.52,.51,.51],sunColor=[1.15,.885,.648];
const roomLow=[.13,.092,.063],roomHigh=[.275,.233,.202],windowColor=[.42,.48,.58],poolColor=[.48,.36,.23];
const nightAmbient=[[.028,.024,.035],[.067,.064,.095]],nightWindow=[.029,.053,.116];
const nightFill=[.30,.195,.125],nightSoft=[.82,.43,.17],nightRim=[.17,.32,.68],nightSky=[.11,.205,.37];
const goldFill=[.79,.63,.60],goldRay=[2.45,1.08,.32];
function vertexColor(colors,index,mat,nx,ny,nz,ao,ex,ey,ez,room,x,y,z,afterhours,sunlit=false,probe,fixtures=initialFixtures,tag,gold=0){
  let nv=nx*ex+ny*ey+nz*ez;
  if(nv<0){nx=-nx;ny=-ny;nz=-nz;nv=-nv}
  const rx=2*nv*nx-ex,ry=2*nv*ny-ey,rz=2*nv*nz-ez;
  const key=Math.max(0,gold?(nx*goldenSun[0]+ny+nz*goldenSun[2])*.891:nx*-.43+ny*-.41+nz*.805);
  const sky=.5+.5*nz,rough=mat.roughness,metal=mat.metallic;
  const soft=Math.max(0,(rx*-.69+ry*-.45+rz*.57-.44)/.56);
  const rim=Math.max(0,(rx*.70+ry*.55+rz*.45-.67)/.33);
  const darkFlag=saturate((rx*.90-ry*.43+rz*.08-.88)/.12);
  const gloss=(.99-.15*rough)*(1-.49*darkFlag);
  const edge=1-nv,edge2=edge*edge;
  const f0Fresnel=.038+.35*edge2*edge2*edge;
  const diffuseScale=(1-metal)*(room?.09+.91*ao**1.55:.25+.75*ao);
  const highlightScale=(.35+.65*ao)*gloss;
  const windowLight=Math.max(0,-nx*.79+ny*.47+nz*.40);
  const pool=room?.29+1.8*Math.exp(-.024*((x-listeningPool[0])**2+(y-listeningPool[1])**2)):0;
  let practical=0,globeReflection=0;
  const table=lampOn(fixtures,sunlit),lit=tag==='lamp'?table:tag==='ceiling'?fixtures.ceiling:tag!=='dial'||fixtures.station>=0;
  for(const lamp of lamps){
    if(!(lamp===lamps[1]?table:fixtures.ceiling))continue;
    const dx=lamp[0]-x,dy=lamp[1]-y,dz=lamp[2]-z;
    const ds=Math.max(.3,dx*dx+dy*dy+dz*dz);
    const invLen=1/Math.sqrt(ds);
    practical+=lamp[3]*Math.max(0,(nx*dx+ny*dy+nz*dz)*invLen)/(1.2+ds);
    if(metal>.10){
      // A visible globe subtends a larger angle on nearby curved metal.
      const align=Math.max(0,(rx*dx+ry*dy+rz*dz)*invLen);
      globeReflection+=lamp[3]*Math.pow(align,10+55*(1-rough)**2)/(1+ds*.13);
    }
  }
  let focusSpot=0,focusSpec=0;
  if(afterhours){
    const dx=listeningLight[0]-x,dy=listeningLight[1]-y,dz=listeningLight[2]-z,ds=dx*dx+dy*dy+dz*dz;
    const invLen=1/Math.sqrt(Math.max(.001,ds));
    const aim=(-.407*dx-.407*dy+.818*dz)*invLen;
    const cone=saturate((aim-.73)/.23);
    const lit=cone*cone*(3-2*cone)*86/(6+ds);
    focusSpot=lit*Math.max(0,(nx*dx+ny*dy+nz*dz)*invLen);
    focusSpec=lit*1.65*Math.max(0,(rx*dx+ry*dy+rz*dz)*invLen)**(4+21*(1-rough));
  }
  const bounce=mat.finish?probeSample(probe,x,y,z,rx,ry,rz,rough):null;
  const halfLen=gold?Math.hypot(ex-.41,ey+.89,ez+.192)||1:Math.sqrt((ex-.43)**2+(ey-.41)**2+(ez+.805)**2)||1;
  const spec=bounce===null?0:ggx(nv,key,Math.min(1,(nv+key)/halfLen),rough);
  const k=index*3;
  for(let c=0;c<3;c++){
    const ambient=room?roomLow[c]+(roomHigh[c]-roomLow[c])*sky:
      ambientLow[c]+(ambientHigh[c]-ambientLow[c])*sky;
    const light=room?ambient+windowColor[c]*windowLight+practicalColor[c]*practical*1.7+poolColor[c]*pool*key:
      ambient+sunColor[c]*key+practicalColor[c]*practical;
    const tint=mat.color[c],f0=metal*tint+(1-metal)*f0Fresnel;
    const reflection=.19+.18*rz+2.4*soft*soft*softColor[c]+1.14*rim*rim*rimColor[c];
    let radiance=tint*light*diffuseScale+f0*reflection*highlightScale+((!lit||mat.lightClass===4||mat.lightClass===6)?0:(mat.emission?.[c]||0));
    if(gold){
      radiance*=1+gold*(goldFill[c]-1);
      // The room receives its moving beam per pixel after rasterization.
      if(!room)radiance+=tint*diffuseScale*key*goldRay[c]*gold;
    }else if(sunlit){
      radiance+=tint*diffuseScale*Math.max(0,-.34*nx+.86*ny+.38*nz)*sunColor[c]*1.18;
    }
    if(afterhours){
      const external=mat.lightClass===1||mat.lightClass===5;
      const distantWindow=mat.lightClass===2;
      const ambientNight=nightAmbient[0][c]+(nightAmbient[1][c]-nightAmbient[0][c])*sky;
      const lantern=practicalColor[c]*practical*(room?2.65:3.1);
      const base=ambientNight+nightWindow[c]*windowLight;
      const returnedLight=room?0:(.128+.105*sky)*softColor[c];
      let illumination=base+lantern+returnedLight+nightFill[c]*(key*(room?.12:.57)+focusSpot*2.8);
      let nightReflection=.085+.035*rz+1.6*nightSoft[c]*soft*soft+.90*nightRim[c]*rim*rim;
      nightReflection+=(globeReflection*1.82+focusSpec)*practicalColor[c];
      let emission=lit?(mat.emission?.[c]||0):0;
      if(external){
        illumination=nightSky[c]*(.38+.40*sky);
        nightReflection*=.18;emission*=nightSky[c];
      }else if(distantWindow){
        illumination=.03;nightReflection*=.21;emission*=.88;
      }else if(mat.lightClass===4||mat.lightClass===6){
        emission*=1.08;
      }
      radiance=tint*illumination*diffuseScale+f0*nightReflection*highlightScale+emission;
    }
    if(bounce!==null){
      const light=(bounce>>(8*c)&255)/255;
      const weight=mat.finish===1?.46:.64;
      const fres=f0+(1-f0)*edge**5;
      radiance+=weight*highlightScale*(fres*light*light*(2.35-rough*1.49)-f0*(afterhours?0:reflection))
        +spec*(gold?goldRay[c]*gold:sunColor[c])*fres*(afterhours?.08:.72)*ao;
    }
    if(!afterhours&&globeReflection>0)radiance+=.47*globeReflection*practicalColor[c]*f0*highlightScale;
    if(!fixtures.ceiling&&tag!=='lamp')radiance*=sunlit?.74:.46;
    if(tag==='dial'&&!lit)radiance*=.32;
    colors[k+c]=channel(Math.max(0,radiance));
  }
}
// Store the nearest instrument face from the cafe window's direction. The map
// is measured on a world-space plane, so shadows stay put as the camera orbits.
function instrumentShadows(model,afterhours=false,golden=false){
  const side=576,low=(golden?-18:-5)*PLAYER,high=(golden?13:9)*PLAYER,scale=side/(high-low);
  const dx=golden?goldenSun[0]/goldenSun[2]:afterhours?-4/6.8:-.52/.74;
  const dy=golden?1/goldenSun[2]:afterhours?-4/6.8:-.42/.74;
  const points=new Float32Array(model.instrumentVertices*3),field=new Float32Array(side*side).fill(-Infinity);
  const {p,indices}=model;
  for(let i=0;i<model.instrumentVertices;i++){
    const n=i*3,z=p[n+2]-DESK_Z;
    points[n]=(p[n]-DESK_X-z*dx-low)*scale;points[n+1]=(p[n+1]-DESK_Y-z*dy-low)*scale;points[n+2]=z;
  }
  for(const draw of model.draws){
    if(draw.group!==0&&draw.group!==1&&draw.group!==3)continue;
    for(let i=draw.start,stop=i+draw.count;i<stop;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const ax=points[a],ay=points[a+1],bx=points[b]-ax,by=points[b+1]-ay,cx=points[c]-ax,cy=points[c+1]-ay;
      const det=bx*cy-cx*by;if(Math.abs(det)<.005)continue;
      const r=1/det;
      const xmin=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)-.5)),xmax=Math.min(side-1,Math.floor(ax+Math.max(0,bx,cx)-.5));
      const ymin=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)-.5)),ymax=Math.min(side-1,Math.floor(ay+Math.max(0,by,cy)-.5));
      const za=points[a+2],zb=points[b+2]-za,zc=points[c+2]-za;
      for(let y=ymin;y<=ymax;y++){
        const sy=y+.5-ay;
        let u=((xmin+.5-ax)*cy-sy*cx)*r,v=(bx*sy-by*(xmin+.5-ax))*r;
        for(let x=xmin,index=y*side+x;x<=xmax;x++,index++,u+=cy*r,v-=by*r){
          if(u<0||v<0||u+v>1)continue;
          const z=za+u*zb+v*zc;if(z>field[index])field[index]=z;
        }
      }
    }
  }
  const offsets=[[-.78,-.51],[.13,-.93],[-.04,.62],[.82,-.22],[.61,.75],[-.85,.54],[0,0]];
  return (wx,wy,wz)=>{
    wx-=DESK_X;wy-=DESK_Y;wz-=DESK_Z;
    const sx=(wx-wz*dx-low)*scale,sy=(wy-wz*dy-low)*scale;
    if(sx<6||sy<6||sx>side-7||sy>side-7)return 1;
    const h=field[(sy|0)*side+(sx|0)]-wz;
    const radius=1.25+Math.min(4,Math.max(0,h)*.92);
    let blocked=0;
    for(let j=0;j<7;j++){
      const u=(sx+offsets[j][0]*radius)|0,v=(sy+offsets[j][1]*radius)|0;
      blocked+=saturate((field[v*side+u]-wz-.072*PLAYER)/(.22*PLAYER));
    }
    return 1-blocked/7;
  };
}

// Only skip an explicitly transient Browse snapshot. A settled empty
// collection still gets a real shelf, as do the Walk and player cameras.
export function pendingShelf(state){
  return state?.enabled===true&&state.focus===true&&state.loading===true&&state.collection?.all?.length===0;
}

// Project the entire mesh range, including the shadow beneath a jacket.
// If the near plane cuts a box, fall back to the full shelf pass.
export function shelfRect(rig,box){
  if(!box)return null;
  let left=rig.width,right=0,top=rig.height,bottom=0;
  for(const x of [box.x0,box.x1])for(const y of [box.y0,box.y1])for(const z of [box.z0,box.z1]){
    const p=projectPoint(rig,[x,y,z]);
    if(!p)return null;
    left=Math.min(left,p[0]);right=Math.max(right,p[0]);
    top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1]);
  }
  return {left:Math.max(0,Math.floor(left)-2),right:Math.min(rig.width,Math.ceil(right)+2),
    top:Math.max(0,Math.floor(top)-2),bottom:Math.min(rig.height,Math.ceil(bottom)+2)};
}

export async function createCpuDeck(container, callbacks={}){
  const decode=async path=>{
      const image=new Image();image.src=new URL(path,import.meta.url).href;await image.decode();return image;
  };
  const lights=presetLighting(decode,loadTexture);
  const {lighting,closeups,probes,gold}=lights;
  const [model,exterior,bounceMap]=await Promise.all([
    loadModel(),cpuWindow(callbacks.initialLighting),loadBounce(),lights.prepare(callbacks.initialLighting)
  ]);
  const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{alpha:true});
  if(!ctx)throw new Error('Canvas rendering unavailable.');
  cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label','Three-dimensional gramophone. Drag or use arrow keys to orbit. Space toggles playback.');
  cv.style.cssText='display:block;width:100%;height:100%;user-select:none;outline-offset:-3px';
  let view=STUDIO,yaw=view.yaw,tilt=view.tilt,target=view.target.slice(),preset='studio',orbit=false,rig;
  let suspended=false,playing=false,cue=0,progress=0,rpm=100/3,pitch=0,pitchEnabled=true;
  const mechanism=createMechanism(),desk=createDeskMotion();
  let sunlit=false,golden=false,pigment=pressings.black.pigment;
  let track='',selector=-.57,brake=0;
  let angle=0,armPose=.23,armLift=.019;
  let lastArm=NaN,lastLift=NaN,lastBrake=NaN,lastSelector=NaN,needsScene=true,started=0,raf=0,timer=0,ended=false;
  let buffer,output,base,depth,kind,staticColor,staticDepth,coverDepth,planeMap,drag=null,sizeX=0,sizeY=0,coverRequest=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const texBlank=labelLevels(blankTexture()),shadowDay=instrumentShadows(model);
  let afterhours=false,shadowNight,shadowGolden,visibility=shadowDay,texture=texBlank,labelLevel=0;
  let sleeveLift=0,sleeveLevels=texBlank.map(({data,size})=>({data,w:size,h:size}));
  const coverSwap=createSleeveSwap(next=>{texture=next;sleeveLevels=next.map(({data,size})=>({data,w:size,h:size}));wake()});
  const slots=model.n+12+sleeveFaces.length*4;
  const projected=new Float32Array(slots*3),cameraSpace=new Float32Array(slots*3),colors=new Uint8Array(slots*3),stamps=new Uint32Array(model.n);
  const uv=new Float32Array(slots*2);uv.set(model.uv);
  const relief=new Float32Array(slots*2);
  const clipping=[];
  let pass=0;
  let fixtures=initialFixtures;
  const alternate=lampPlates(decode);
  let weather=defaultWeather,air=atmosphere(weather,0);
  let indirect=null,sunspots=null,walkSun=null;
  const offset=new Float32Array(3);
  let roomPixels=null,staticKind,runout=new Float32Array(0),grain=new Float32Array(0);
  let decor={finish:'walnut',hidden:[]},bay=null,walk=null;
  const bayDraw=createBayCache((...args)=>cpuBay(probes,...args));
  const progressPixels=[];
  const screens=createScreens(image=>imageLevels(image,image.width),levels=>levels.length=0);
  function setScreens(value){
    if(ended)return;
    const change=screens.update(value);
    if(!change)return;
    if(change.wipe&&buffer){
      progressPixels.length=0;
      base.fill(0);output.fill(0);staticColor.fill(0);present();
    }
    if(change.repaint)needsScene=true;
    wake();
  }
  let cd=null,lp=null,albumPaper=null,pressing=null,pressingPixels=null,covered=0;
  function setTurntable(next){
    const player=next?.item.format==='cd'?next:null;
    if(!!cd!==!!player)needsScene=true;
    cd=player;
    if(cd)next=null;
    if(lp?.item!==next?.item){
      const ctx=next?platterLabel(next.item,item=>lpPaper(item,PAPER_SIZE)).getContext('2d'):null;
      albumPaper=ctx?labelLevels(new Uint32Array(ctx.getImageData(0,0,PAPER_SIZE,PAPER_SIZE).data.buffer)):null;
      const levels=next?pressingLevels(platterMap(next.item)):null;
      if(pressing||levels||!!lp!==!!next)needsScene=true;
      pressing=levels;pressingPixels=null;
    }
    if(barePlatter(lp)!==barePlatter(next)||raisedJacket(lp)!==raisedJacket(next))needsScene=true;
    lp=next;wake();
  }
  function setRoom(value){decor=value;refreshCamera()}
  let bayDirty=false,lastSelection,patch=null;
  function refreshCamera(){
    rig=bayRig(bay,sizeX||1,sizeY||1)||walkRig(walk,sizeX||1,sizeY||1)||listeningRig(view,yaw,tilt,target,sizeX||1,sizeY||1);
    needsScene=true;wake();
  }
  function setBay(next){
    const unseen=bayDraw.unseen(rig,bay,next);
    const changed=bayDraw.update(next);
    if(unseen){bay=next;return}
    // In Browse the static pass contains only the apartment. Reuse it
    // across artwork updates when the bay, lens and framing still match.
    const sameShelf=bay?.focus===true&&next?.enabled&&next.focus===true&&
      bay.zoom===next.zoom&&bay.bay===next.bay&&(!changed||(
        !needsScene&&bay.collection&&next.collection&&
        bayRig(next,sizeX,sizeY).matrix.every((v,i)=>v===rig.matrix[i])));
    const waiting=pendingShelf(next);
    if(changed||!sameShelf||waiting)lastSelection=undefined;
    if(buffer&&(waiting||(changed&&bay?.collection))){
      // A suspended or hidden renderer may have no animation frame pending.
      // Wipe both the visible frame and the cached static pixels immediately.
      base.fill(0);output.fill(0);
      if(!sameShelf)staticColor.fill(0);
      present();
    }
    const detail=bay?.focus===true||bay?.focus==='desk';
    if(next?.focus){clearTimeout(settle);motionResolution(false)}
    bay=next?.enabled?next:null;
    drag=null;
    if((bay?.focus===true||bay?.focus==='desk')!==detail)resize();
    if(sameShelf){
      // A pull-out at the same camera reuses the room and depth buffers.
      bayDirty=true;wake();
    }else refreshCamera();
  }
  function restoreSelection(){
    if(lastSelection===undefined||bay?.focus!==true||bay.deskId||bay.heldId)return false;
    const rects=[lastSelection,bay.selectedId].filter(Boolean).map(id=>shelfRect(rig,bayDraw.shelfBounds(id)));
    if(!rects.length||rects.includes(null))return false;
    // The existing colour buffer already has the rest of the shelf. Reject
    // those fragments before texture filtering, reflections and grain.
    patch={left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right)),
      top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom))};
    depth.fill(Infinity);
    for(const {left,right,top,bottom} of rects){
      if(left>=right)continue;
      for(let y=top;y<bottom;y++){
        const start=y*sizeX+left,end=y*sizeX+right;
        base.set(staticColor.subarray(start,end),start);
        depth.set(staticDepth.subarray(start,end),start);
        kind.set(staticKind.subarray(start,end),start);
      }
    }
    return true;
  }
  function drawBay(){
    bayDraw.drawPlayer(rig,bay,cd,'static',afterhours,sunlit,model.n+6,place,uv,colors,raster,clipNear);
    if(!bayVisible(bay,rig,decor))return;
    bayDraw.draw(rig,raisedJacket(lp)?{...bay,raised:true}:bay,decor.hidden.includes('wall unit'),afterhours,sunlit,model.n+6,place,uv,colors,raster,clipNear);
  }
  let walkMoving=false,settle=0,quality='auto',slowFrames=0,slowWalk=false;
  function motionResolution(next){
    // Apply a measured reduction on the next camera change, never clear
    // the frame we just finished. Keep the decision for this visit.
    const adapt=next&&!slowWalk&&slowFrames>=2;
    if(adapt)slowWalk=true;
    if(walkMoving===next&&!adapt)return;
    if(!next)slowFrames=0;
    walkMoving=next;
    resize();
    if(!next){needsScene=true;wake()}
  }
  function resize(){
    const w=container.clientWidth||container.getBoundingClientRect().width,h=container.clientHeight||container.getBoundingClientRect().height;
    if(!w||!h)return;
    // Bound pixel work on software-only devices, including full-screen displays.
    const moving=walkMoving||Boolean(orbit&&drag?.moved);
    // The cabinet and desk are static. Give single-density displays subpixel
    // sampling on the trim and ribs, within the same software pixel budget.
    const ratio=(bay?.focus===true||bay?.focus==='desk')?Math.max(1.6,window.devicePixelRatio||1):window.devicePixelRatio;
    const [rw,rh]=renderSize(w,h,walkMoving?1:ratio,true,moving,quality,walkMoving&&slowWalk);
    if(rw===sizeX&&rh===sizeY)return;
    sizeX=rw;sizeY=rh;buffer=ctx.createImageData(rw,rh);output=new Uint32Array(buffer.data.buffer);
    base=new Uint32Array(rw*rh);depth=new Float32Array(rw*rh);kind=new Uint8Array(rw*rh);
    staticColor=new Uint32Array(base.length);staticDepth=new Float32Array(depth.length);
    coverDepth=new Float32Array(depth.length);
    refreshCamera();
  }
  function present(){
    // Resizing clears the visible canvas. Do it only when the replacement
    // frame (or an immediate withdrawal wipe) is ready in the same task.
    if(cv.width!==sizeX)cv.width=sizeX;
    if(cv.height!==sizeY)cv.height=sizeY;
    ctx.putImageData(buffer,0,0);
  }
  // Reuse fixed world-space vertex lighting during turns. The eye, room
  // finish, emitter settings and sky determine it independently of the lens.
  const shaded=new Uint32Array(model.n);
  let epoch=0,lightKey='';
  const texel=new Float32Array(4);
  const span=[0,0];
  function raster(a,b,c,mat,materialKind,pixels=base,zBuffer=depth,kinds=kind){
    const ua=a*2,ub=b*2,uc=c*2;
    a*=3;b*=3;c*=3;
    const v=projected;
    const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(Math.abs(det)<.00001)return;
    const mapped=materialKind===2&&pressing;
    if(mapped&&det>0)return; // Only the front surface transmits the felt.
    const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));
    const maxX=Math.min(sizeX-1,Math.floor(Math.max(ax,bx,cx)-.5));
    const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5));
    const maxY=Math.min(sizeY-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(minX>maxX||minY>maxY)return;
    if(patch&&(maxX<patch.left||minX>=patch.right||maxY<patch.top||minY>=patch.bottom))return;
    const inv=1/det,ubx=(cy-ay)*inv,uby=(ax-cx)*inv,ucx=(ay-by)*inv,ucy=(bx-ax)*inv;
    const z0=v[a+2],z1=v[b+2],z2=v[c+2],zb=z1-z0,zc=z2-z0;
    let level=null,coarse=null,fade=0,ut=0,us=0,uz=0,vt=0,vs=0,vz=0;
    const pc=rig.perspective;
    if(materialKind!==5&&mat.levels){
      const u0=uv[ua],u1=uv[ub],u2=uv[uc],v0=uv[ua+1],v1=uv[ub+1],v2=uv[uc+1];
      const uDelta1=u1-u0,uDelta2=u2-u0,vDelta1=v1-v0,vDelta2=v2-v0;
      const tex0=mat.levels[0];
      const footprint=Math.max(Math.abs(ubx*uDelta1+ucx*uDelta2)*tex0.w,
        Math.abs(uby*uDelta1+ucy*uDelta2)*tex0.w,
        Math.abs(ubx*vDelta1+ucx*vDelta2)*tex0.h,Math.abs(uby*vDelta1+ucy*vDelta2)*tex0.h,1);
      const lod=printLevel(footprint,mat.levels.length-1),lo=Math.floor(lod);
      level=mat.levels[lo];fade=lod-lo;coarse=mat.levels[lo+1];
      ut=pc?u0*z0:u0;uz=(pc?u1*z1:u1)-ut;us=(pc?u2*z2:u2)-ut;
      vt=pc?v0*z0:v0;vz=(pc?v1*z1:v1)-vt;vs=(pc?v2*z2:v2)-vt;
    }
    // Gradients of the object-space surface map share the perspective
    // correction and clip edges of the albedo, including baked cameras.
    let hu=0,hv=0,du=0,dv=0,eu=0,ev=0,foot=0,contrast=mat.contrast;
    if(mat.profile){
      if(mat.fibre===0){
        const along=rig.front[mat.profile===5?2:mat.profile===8?1:0];
        contrast=.69*(.36-.16*along*along);
      }
      const ru=relief[ua],rv=relief[ua+1],su=relief[ub],sv=relief[ub+1],tu=relief[uc],tv=relief[uc+1];
      hu=pc?ru*z0:ru;hv=pc?rv*z0:rv;
      du=(pc?su*z1:su)-hu;dv=(pc?sv*z1:sv)-hv;eu=(pc?tu*z2:tu)-hu;ev=(pc?tv*z2:tv)-hv;
      foot=Math.max(Math.abs(ubx*(su-ru)+ucx*(tu-ru)),Math.abs(uby*(su-ru)+ucy*(tu-ru)),
        Math.abs(ubx*(sv-rv)+ucx*(tv-rv)),Math.abs(uby*(sv-rv)+ucy*(tv-rv)));
    }
    const xs=minX+.5-ax,ys=minY+.5-ay,width=maxX-minX;
    let lb=ubx*xs+uby*ys,lc=ucx*xs+ucy*ys;
    for(let y=minY;y<=maxY;y++,lb+=uby,lc+=ucy){
      let skip=0,last=maxX;
      if(width>=32){
        scanSpan(span,width,lb,lc,ubx,ucx);
        skip=span[0];last=minX+span[1];
        if(minX+skip>last)continue;
      }
      let u=lb+skip*ubx,t=lc+skip*ucx,idx=y*sizeX+minX+skip;
      for(let x=minX+skip;x<=last;x++,idx++,u+=ubx,t+=ucx){
        if(u<-.00001||t<-.00001||u+t>1.00001)continue;
        const z=z0+u*zb+t*zc;
        if(z<zBuffer[idx])continue;
        let finishGain=1;
        if(mat.profile&&foot<.25&&(!walkMoving||foot<.025)){
          const correct=pc?1/z:1;
          finishGain+=contrast*grainAt(mat.fibre,(hu+du*u+eu*t)*correct,(hv+dv*u+ev*t)*correct,foot);
        }
        // The projected colour is already composited over the courtyard.
        // Keep real room depth so moving parts and picking still clip correctly.
        if(materialKind===5){
          const src=roomPixels[idx];if(!rig.perspective&&(src>>>24)<45)continue;
          let pixel=src|0xff000000;
          if(mat.finish){
            for(let k=0;k<3;k++){
              const amount=colors[a+k]*(1-u-t)+colors[b+k]*u+colors[c+k]*t;
              pixel+=Math.round((255-(src>>(8*k)&255))*amount/255)<<(8*k);
            }
          }
          if(finishGain!==1){
            const r=pixel&255,g=pixel>>8&255,b=pixel>>16&255;
            const gain=finishGain-Math.abs(1-finishGain)*saturate((Math.max(r,g,b)-184)/71);
            pixel=rgb(Math.min(255,r*gain+.5)|0,Math.min(255,g*gain+.5)|0,Math.min(255,b*gain+.5)|0);
          }
          pixels[idx]=pixel;zBuffer[idx]=z;kinds[idx]=5;continue;
        }
        const p=1-u-t;
        if(mat.contact){
          const shade=(colors[a]*p+colors[b]*u+colors[c]*t)/255,bg=pixels[idx];
          pixels[idx]=rgb(((bg&255)*(1-shade)+6*shade)|0,(((bg>>>8)&255)*(1-shade)+3*shade)|0,
            (((bg>>>16)&255)*(1-shade)+2*shade)|0);
          continue;
        }
        let r=colors[a]*p+colors[b]*u+colors[c]*t,
          g=colors[a+1]*p+colors[b+1]*u+colors[c+1]*t,bv=colors[a+2]*p+colors[b+2]*u+colors[c+2]*t;
        let opacity=1,tx=0,ty=0;
        if(level){
          const correction=pc?1/z:1;
          tx=(ut+uz*u+us*t)*correction;ty=1-(vt+vz*u+vs*t)*correction;
          if(materialKind===9&&ty>=bar.top&&ty<bar.bottom&&tx>=bar.left&&tx<bar.right)progressPixels.push(idx,tx);
          printSample(level,tx,ty,texel,0,1-fade);
          if(fade)printSample(coarse,tx,ty,texel,1,fade);
          if(materialKind===7&&mat.fabric===1){
            opacity=.88*texel[3];
            if(opacity<.055)continue;
          }else if(mat.cutout&&texel[3]<(mat.lightClass===7?.42:.32))continue;
          if(materialKind===6&&mat.finish===stock.vinyl)opacity=texel[3];
          r*=texel[0];g*=texel[1];bv*=texel[2];
        }
        r*=finishGain;g*=finishGain;bv*=finishGain;
        if(opacity<1){
          const bg=pixels[idx];
          r=r*opacity+(bg&255)*(1-opacity);
          g=g*opacity+((bg>>>8)&255)*(1-opacity);
          bv=bv*opacity+((bg>>>16)&255)*(1-opacity);
        }
        if(materialKind===6&&mat.finish&&(!walkMoving||mat.pose||mat.finish>=stock.plastic)){
          pixels[idx]=shadeStock(mat,rig,x,y,z,r,g,bv,pixels[idx],tx,ty);
          if(!mat.clear){zBuffer[idx]=z;if(kinds)kinds[idx]=materialKind}
          continue;
        }
        // The output scratch buffer is unused during the static pass.
        // Preserve the actual platter colour before vinyl replaces it.
        if(mapped&&kinds[idx]!==2){output[idx]=pixels[idx];covered++}
        zBuffer[idx]=z;if(kinds)kinds[idx]=materialKind;
        const gain=mat.gain||1;
        pixels[idx]=rgb(Math.min(255,r*gain)|0,Math.min(255,g*gain)|0,Math.min(255,bv*gain)|0);
      }
    }
  }
  function place(i,vx,vy,dist){
    const n=i*3,sc=rig.perspective?rig.focal/dist:rig.scale;
    cameraSpace[n]=vx;cameraSpace[n+1]=vy;cameraSpace[n+2]=dist;
    projected[n]=rig.ox+sc*vx;projected[n+1]=rig.oy-sc*vy;
    projected[n+2]=rig.perspective?1/dist:rig.distance-dist;
  }
  function clipNear(a,b,c,mat,materialKind,pixels=base,zBuffer=depth,kinds=kind){
    clipping.length=0;const tri=[a,b,c];let virtual=model.n;
    for(let i=0;i<3;i++){
      const current=tri[i],previous=tri[(i+2)%3],cn=current*3,pn=previous*3;
      const distance=cameraSpace[cn+2],before=cameraSpace[pn+2];
      if((distance<rig.near)!==(before<rig.near)){
        const f=(rig.near-before)/(distance-before),id=virtual++,next=id*3;
        place(id,cameraSpace[pn]+f*(cameraSpace[cn]-cameraSpace[pn]),cameraSpace[pn+1]+f*(cameraSpace[cn+1]-cameraSpace[pn+1]),rig.near);
        for(let j=0;j<3;j++)colors[next+j]=colors[pn+j]+f*(colors[cn+j]-colors[pn+j]);
        if(mat.profile)for(let j=0;j<2;j++)relief[id*2+j]=relief[previous*2+j]+f*(relief[current*2+j]-relief[previous*2+j]);
        for(let j=0;j<2;j++)uv[id*2+j]=uv[previous*2+j]+f*(uv[current*2+j]-uv[previous*2+j]);
        clipping.push(id);
      }
      if(distance>=rig.near)clipping.push(current);
    }
    for(let i=1;i+1<clipping.length;i++)raster(clipping[0],clipping[i],clipping[i+1],mat,materialKind,pixels,zBuffer,kinds);
  }
  function surfaces(articulated,fabric=false){
    const target=fabric?output:base,screen=fabric?coverDepth:depth,types=fabric?null:kind;
    const clothLight=golden?[255+22*air.direct,250-41*air.direct,247-96*air.direct]:afterhours?[168,125,99]:sunlit?[255,250,247]:[217,194,172];
    const netLight=afterhours?[158,145,135]:clothLight;
    const tint=[1-.18*air.clouds,1-.12*air.clouds,1-.055*air.clouds],braid=[.71,.43,.19];
    const {p,norm,ao,indices}=model,{right,up,front,target:t}=rig;
    const tiltCos=Math.cos(armLift),tiltSin=Math.sin(armLift);
    const planes=frustum(rig.matrix);
    // The full throw of the pickup, selector and winding crank stays inside
    // this envelope. The clock hands elsewhere in the room remain independent.
    const outside=articulated&&offscreen(playerEnvelope,planes);
    for(const draw of (articulated?model.draws:model.visibleBatches)){
      if(!!model.materials[draw.material].fabric!==fabric)continue;
      if(draw.ceilingFixture&&!rig.perspective)continue;
      if((draw.group===2||draw.group>=6)!==articulated||draw.layer&&decor.hidden.includes(draw.layer))continue;
      if(outside&&(draw.group<8||draw.group===11))continue;
      if(!articulated&&offscreen(draw,planes,fabric?1.8:0)&&!fixturePose(draw.fixture,fixtures))continue;
      if(draw.fixture==='tuner'&&fixtures.station<0)continue;
      const room=draw.group===4,display=draw.screen&&screens.texture(draw.screen);
      const mat=display?{levels:display}:room?roomMaterial(model.materials[draw.material],decor.finish):model.materials[draw.material];
      if(draw.group===1&&mat.kind===2&&barePlatter(lp))continue;
      const pose=fixturePose(draw.fixture,fixtures),shaft=pose||desk.poses[draw.group];
      const pin=draw.group===11?playerPoint(shaft.pin):shaft?.pin;
      const pivot=draw.group===6?SPEED:draw.group===7?BRAKE:ARM;
      const phi=draw.group===6?selector:draw.group===7?brake:armPose;
      const cs=Math.cos(phi),sn=Math.sin(phi);
      const fixed=(room&&rig.perspective&&!liveSurface(draw.fixture,fixtures,pose))||draw.group===0||draw.group===3;
      const materialKind=display?9:fabric?7:roomPixels&&fixed?5:mat.lightClass===8?8:room?3:(mat.kind||4);
      const stamp=++pass,end=draw.start+draw.count;
      for(let k=draw.start;k<end;k+=3){
        for(let j=k;j<k+3;j++){
          const i=indices[j];if(stamps[i]===stamp)continue;stamps[i]=stamp;
          const n=i*3;let x=p[n],y=p[n+1],z=p[n+2],nx=norm[n],ny=norm[n+1],nz=norm[n+2];
          if(mat.profile){
            const mx=room?x:x-DESK_X,my=room?y:y-DESK_Y;
            const mz=room?z:z-DESK_Z,u=mx+.71*my,v=mz+.63*my,mode=mat.profile;
            const scale=mode===4?1.27:mode===6?.66:0;
            relief[i*2]=mode===5?mz*.21:mode===8?my*.21:u*(mode===2?.21:scale||.96);
            relief[i*2+1]=mode===5?(mx+.85*my)*.76:mode===8?(mz+.63*mx)*.76:v*(mode===2?.76:scale||1.56);
          }
          if(fabric){
            clothOffset(offset,x,z,mat.fabric,air);
            x+=offset[0];y+=offset[1];z+=offset[2];
          }
          if(shaft){
            const {m}=shaft;
            const a=x-pin[0],b=y-pin[1],c=z-pin[2],u=nx,v=ny;
            x=pin[0]+m[0]*a+m[3]*b+m[6]*c;
            y=pin[1]+m[1]*a+m[4]*b+m[7]*c+(shaft.shift||0);
            z=pin[2]+m[2]*a+m[5]*b+m[8]*c;
            nx=m[0]*u+m[3]*v+m[6]*nz;ny=m[1]*u+m[4]*v+m[7]*nz;nz=m[2]*u+m[5]*v+m[8]*nz;
          }else if(articulated){
            const ox=x-pivot[0],on=nx;
            let oy=y-pivot[1];
            if(draw.group===2){
              const oz=z-ARM[2],ny0=ny;
              z=ARM[2]+tiltCos*oz-tiltSin*oy;oy=tiltCos*oy+tiltSin*oz;
              ny=tiltCos*ny0+tiltSin*nz;nz=tiltCos*nz-tiltSin*ny0;
            }
            x=pivot[0]+cs*ox-sn*oy;y=pivot[1]+sn*ox+cs*oy;
            nx=cs*nx-sn*ny;ny=sn*on+cs*ny;
          }
          x-=t[0];y-=t[1];z-=t[2];
          place(i,right[0]*x+right[1]*y,up[0]*x+up[1]*y+up[2]*z,
            rig.distance-(front[0]*x+front[1]*y+front[2]*z));
          if(display){
            shaded[i]=0;colors[n]=colors[n+1]=colors[n+2]=255;continue;
          }
          if(fabric){
            const fold=Math.abs(ny),lace=mat.fabric===1;
            let gain=(lace?.86+.14*fold:.44+.5*fold)*(.66+.34*ao[i]/255);
            if(sunlit)gain*=.89+.11*sunlight(x+t[0],y+t[1],z+t[2],air);
            const light=lace?netLight:clothLight;
            for(let c=0;c<3;c++){
              const yarn=mat.fabric===2?Math.sqrt(mat.color[c]):mat.fabric===3?braid[c]:1;
              colors[n+c]=Math.min(255,light[c]*gain*yarn*tint[c]);
            }
            continue;
          }
          if(walk&&!articulated&&!roomPixels&&!draw.fixture){
            if(shaded[i]===epoch)continue;
            shaded[i]=epoch;
          }else shaded[i]=0;
          if(materialKind===8){colors[n]=colors[n+1]=colors[n+2]=0;continue}
          if(materialKind===5&&!mat.finish)continue;
          let vx=front[0],vy=front[1],vz=front[2];
          if(rig.perspective){
            const veX=front[0]*rig.distance-x,veY=front[1]*rig.distance-y,veZ=front[2]*rig.distance-z;
            const length=Math.sqrt(veX*veX+veY*veY+veZ*veZ)||1;
            vx=veX/length;vy=veY/length;vz=veZ/length;
          }
          const probe=reflection(probes.room,sunlit,afterhours,golden);
          if(materialKind===5){
            const d=nx*vx+ny*vy+nz*vz;
            const light=probeSample(probe,x+t[0],y+t[1],z+t[2],2*d*nx-vx,2*d*ny-vy,2*d*nz-vz,mat.roughness)??0;
            const gleam=mat.finish===1?.24*fixtureGlint(probes.glazing,x+t[0],y+t[1],z+t[2],2*d*nx-vx,2*d*ny-vy,2*d*nz-vz):0;
            const coat=(mat.finish===1?.17:mat.finish===2?.048:.105)+.21*(1-Math.abs(d))**5;
            for(let c=0;c<3;c++)colors[n+c]=Math.round(ao[i]*(coat*((light>>(8*c)&255)/255)**2+gleam*practicalColor[c]));
            continue;
          }
          vertexColor(colors,i,mat,nx,ny,nz,ao[i]/255,vx,vy,vz,room,x+t[0],y+t[1],z+t[2],afterhours,sunlit,probe,fixtures,draw.fixture,golden?air.direct:0);
          if(room&&rig.perspective&&bounceMap&&mat.lightClass===0)
            bounceMap.tint(colors,n,x+t[0],y+t[1],z+t[2]);
        }
        const a=indices[k],b=indices[k+1],c=indices[k+2];
        if(Math.min(cameraSpace[a*3+2],cameraSpace[b*3+2],cameraSpace[c*3+2])<rig.near){
          if(Math.max(cameraSpace[a*3+2],cameraSpace[b*3+2],cameraSpace[c*3+2])>=rig.near)clipNear(a,b,c,mat,materialKind,target,screen,types);
        }else raster(a,b,c,mat,materialKind,target,screen,types);
      }
    }
  }
  // Screen-space contact falloff under the moving soundbox. Only shade
  // the actual record plane, leaving the raised horn and spindle untouched.
  function contactShadow(pixels=base){
    const c=Math.cos(armPose),s=Math.sin(armPose);
    const x=ARM[0]+PLAYER*(-.17*c+2.42*s),y=ARM[1]+PLAYER*(-.17*s-2.42*c);
    const [cx,cy,depthAtTip]=project(rig,x,y,DESK_Z+2.135*PLAYER);
    const sc=rig.perspective?rig.focal*depthAtTip:rig.scale;
    if(sc<=0||!Number.isFinite(sc))return;
    const rx=sc*PLAYER*(.41+armLift*1.35),ry=rx*Math.max(.13,rig.front[2]);
    for(let i=Math.max(0,Math.floor(cy-ry));i<=Math.min(sizeY-1,cy+ry);i++){
      const v=(i-cy)/ry;
      for(let j=Math.max(0,Math.floor(cx-rx));j<=Math.min(sizeX-1,cx+rx);j++){
        const k=i*sizeX+j;
        if(kind[k]!==2)continue;
        const u=(j-cx)/rx,d=1-u*u-v*v;
        if(d<=0)continue;
        const a=1-(.52-4.1*armLift)*d*d,col=pixels[k];
        pixels[k]=rgb((col&255)*a|0,((col>>>8)&255)*a|0,((col>>>16)&255)*a|0);
      }
    }
  }
  function bake(){
    const {front,right,up,target:t,ox,oy,scale:sc}=rig;
    if(needsScene){
      const key=[...rig.eye,sunlit,golden,afterhours,air.direct,air.clouds,decor.finish,probes.lamp,probes.ceiling].join('/');
      if(!walk||key!==lightKey){lightKey=walk?key:'';epoch++}
      const receivers=receiverMask(decor,bay),tv=reflection(probes.room,sunlit,afterhours,golden);
      bounceMap?.update(sunlit,afterhours,air,probes.lamp,probes.ceiling);
      kind.fill(0);base.fill(afterhours?rgb(21,23,35):rgb(77,62,45));depth.fill(-Infinity);

      const roomView=projectionForRoom(rig,decor);
      const swap=roomView&&alternate.get(fixtures,sunlit,afterhours,()=>{needsScene=true;wake()},golden);
      const diffuse=swap?.cloud||lighting[3];
      const projection=!swap?.unavailable&&(!sunlit||!rig.perspective||diffuse)&&(roomView||projectionForRecord(rig));
      const light=swap?.light||(golden?gold.plate(rig.perspective):(rig.perspective?lighting:closeups)[sunlit?2:+afterhours]);
      roomPixels=null;indirect=null;sunspots=null;walkSun=null;
      if(projection&&light){
        if(rig.perspective)exterior.draw(rig,base,depth,air,probes);
        // Only stationary surfaces use the projected lighting. Curtains are drawn after the weather.
        const layer=document.createElement('canvas');layer.width=sizeX;layer.height=sizeY;
        const g=layer.getContext('2d',{willReadFrequently:true});
        if(rig.perspective)g.putImageData(new ImageData(new Uint8ClampedArray(base.buffer),sizeX,sizeY),0,0);
        const w=sizeX/projection.x,h=sizeY/projection.y;
        if(sunlit&&rig.perspective&&diffuse&&bay?.focus!==true){
          g.drawImage(diffuse,(sizeX-w)/2,(sizeY-h)/2,w,h);
          indirect=new Uint32Array(g.getImageData(0,0,sizeX,sizeY).data.buffer);
          g.putImageData(new ImageData(new Uint8ClampedArray(base.buffer),sizeX,sizeY),0,0);
        }
        g.drawImage(light,(sizeX-w)/2,(sizeY-h)/2,w,h);
        roomPixels=new Uint32Array(g.getImageData(0,0,sizeX,sizeY).data.buffer);
        if(rig.perspective)base.set(roomPixels);
      }
      if(roomPixels&&!fixtures.ceiling){
        const scale=sunlit?.85:.67;
        for(const buffer of [roomPixels,indirect])if(buffer)for(let i=0;i<buffer.length;i++){
          const p=buffer[i];buffer[i]=rgb((p&255)*scale|0,(p>>>8&255)*scale|0,(p>>>16&255)*scale|0);
        }
      }
      covered=0;
      screens.begin();progressPixels.length=0;
      surfaces(false);
      // During orbit, opaque surfaces reject distant samples before texture filtering.
      if(rig.perspective&&!roomPixels)exterior.draw(rig,base,depth,air,probes);
      const pigmentMap=[],runoutMap=[],tinted=platterPigment(lp,pigment)[0]>0;
      let written=0;
      if(pressing)pressingPixels=new Float32Array(covered*7);
      // Sample adjacent pixels on the same surface together when walking.
      // Keep the full resolution texture underneath the broad beam.
      const movingBeam=rig.perspective&&sunlit&&!roomPixels&&air.kind==='clear'&&(!bay?.focus||bay.focus==='walk');
      const footprint=movingBeam?new Uint32Array(Math.ceil(sizeX/4)*sizeY):null;
      let samplesUsed=0;
      const {window:sky,lamp,pendant:over}=grooveSources(rig,probes,sunlit,afterhours);
      for(let y=0;y<sizeY;y++){
        const screenY=oy-y-.5;
        for(let x=0,i=y*sizeX;x<sizeX;x++,i++){
          const type=kind[i],bufferZ=depth[i];if(!type||type===5||type===9||bufferZ===-Infinity)continue;
          const d=rig.perspective?1/bufferZ:rig.distance-bufferZ;
          const factor=rig.perspective?d/rig.focal:1/sc;
          const horizontally=(x+.5-ox)*factor,vertically=screenY*factor,z=rig.distance-d;
          const wx=t[0]+right[0]*horizontally+up[0]*vertically+front[0]*z;
          const wy=t[1]+right[1]*horizontally+up[1]*vertically+front[1]*z;
          const wz=t[2]+up[2]*vertically+front[2]*z;
          if(type===8){
            // The TV pane is a single uninterrupted plane facing east.
            const dx=rig.eye[0]-wx,dy=wy-rig.eye[1],dz=wz-rig.eye[2];
            const inv=1/Math.sqrt(dx*dx+dy*dy+dz*dz+.000001);
            const rx=dx*inv,ry=dy*inv,rz=dz*inv;
            const color=probeSample(tv,wx,wy,wz,rx,ry,rz,.105)??0;
            const gain=(.29+.34*(1-Math.abs(rx))**4)*probes.glazing[3];
            const g=fixtureGlint(probes.glazing,wx,wy,wz,rx,ry,rz);
            base[i]=rgb(5+gain*(color&255)+92*g|0,7+gain*(color>>8&255)+66*g|0,10+gain*(color>>16&255)+42*g|0);
            continue;
          }
          if(footprint&&type===3&&x%4===0){
            const d=17.78-wy,u=wx+(golden?air.sunSlope:-.36)*d,v=wz+(golden?air.sunHeight:.414)*d;
            if(d>=0&&u>=-12.1-.08*d&&u<=7.3+.08*d&&v>=-2-.04*d&&v<=11.1+.04*d)footprint[samplesUsed++]=i;
          }
          const windowLight=type===3&&(Math.abs(wz-DESK_Z)>.12||Math.abs(wx-DESK_X)>8||Math.abs(wy-DESK_Y)>8)?1:visibility(wx,wy,wz);
          const shadow=(1-windowLight)*(type===3?.30:type===4?.19:.26);
          if(type===2&&(pressing||wz>DESK_Z+2.12*PLAYER)){
            const qx=wx-SPINDLE[0],qy=wy-SPINDLE[1],r=(Math.sqrt(qx*qx+qy*qy)||1e-8)/PLAYER;
            const theta=tinted||r<.755?Math.atan2(qy,qx):0;
            if(tinted&&r>.632&&r<1.90){
              const arc=theta*3+r*5+.42*Math.sin(r*9);
              const vein=theta*9+r*11+Math.sin(r*13);
              pigmentMap.push(i,Math.sin(arc),Math.cos(arc),Math.sin(vein),Math.cos(vein));
            }
            // Project the pixel onto the record plane. Fade groove frequencies
            // before Nyquist, especially on the foreshortened side of the disc.
            const rx=qx/(r*PLAYER),ry=qy/(r*PLAYER);
            const vx=rig.perspective?rig.eye[0]-wx:front[0],vy=rig.perspective?rig.eye[1]-wy:front[1],vz=rig.perspective?rig.eye[2]-wz:front[2];
            const dx=rx*right[0]+ry*right[1],dy=rx*up[0]+ry*up[1]-up[2]*(rx*vx+ry*vy)/Math.max(.05,vz);
            const aa=Math.max(.001,factor/PLAYER*Math.sqrt(dx*dx+dy*dy));
            const lands=Math.min(Math.abs(.856-r),Math.abs(.934-r),Math.abs(1.116-r),Math.abs(1.286-r),Math.abs(1.558-r),Math.abs(1.735-r));
            const gap=saturate(.5+(.006-lands)/aa)*Math.min(1,.012/aa);
            const music=saturate(.5+Math.min(r-.755,1.846-r)/aa)*(1-gap);
            const score=Math.min(Math.abs(.652-r),Math.abs(.755-r),Math.abs(1.846-r),Math.abs(1.883-r),Math.abs(.006-lands));
            const glint=saturate(1-score/(.002+aa))*(.003/(.003+aa));
            const low=saturate((.54-30*aa)*4),mid=saturate((.54-54*aa)*4),high=saturate((.54-115*aa)*4);
            const rings=.22*grainAt(2,.23,r*.86,aa*.86)+(low?low*.092*Math.sin(r*185+1.6*Math.sin(r*35)):0)
              +(mid?mid*.19*Math.sin(r*339+1.3*Math.sin(r*39)):0)
              +(high?high*.24*Math.cos(r*722+.8*Math.sin(r*87)):0);
            // The broad window lobes and fine mullion reflections stay fixed
            // in the room. Only the runout spiral and marbling turn with the label.
            const s=ry*sky[0]-rx*sky[1],c=rx*sky[0]+ry*sky[1];
            const side=s-.153,desk=ry*lamp[0]-rx*lamp[1],ceiling=ry*over[0]-rx*over[1];
            // Same footprint as dFdx/dFdy of the unit radial in WebGL.
            const tx=rx*right[1]-ry*right[0],ty=rx*up[1]-ry*up[0]-up[2]*(rx*vy-ry*vx)/Math.max(.05,vz);
            const blur=.25*(tx*tx+ty*ty)*(factor/(r*PLAYER))**2;
            const lobe=1/(1+9*(s*s+blur));
            const window=(.91+.18*c)*(35*lobe*lobe+56/(1+255*(s*s+blur))+24/(1+880*(side*side+blur)));
            const play=(.19+.81*music)*(1+music*rings);
            const edge=glint*(35+window)+saturate(.5+(.012-Math.abs(r-1.883))/aa)*(8+52*lobe);
            const cool=(window*play+edge)*sky[2];
            const amber=lamp[2]*(10+35*play)/(1+67*(desk*desk+blur));
            const overhead=over[2]*(8+30*play)/(1+18*(ceiling*ceiling+blur));
            const matte=9+music*(8+13*rings)+4*lobe*sky[2];
            const light=(1-shadow)*(afterhours?.82:sunlit?1.1:1);
            if(pressing){
              // Cache inverse-projection coordinates, footprint and lighting,
              // leaving only rotation and a filtered colour read per frame.
              const slope=Math.abs(vz)/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1);
              const footprint=factor*pressing[0].w/(2*discRadius*Math.max(.2,Math.sqrt(slope)));
              const t=saturate((r-1.885)/.022),bevel=t*t*(3-2*t);
              pressingPixels[written++]=i;
              pressingPixels[written++]=qx/(2*discRadius);
              pressingPixels[written++]=qy/(2*discRadius);
              pressingPixels[written++]=Math.round(printLevel(footprint,pressing.length-1));
              pressingPixels[written++]=output[i]&0xffffff;
              pressingPixels[written++]=light*(.74+music*(.055+.14*rings))*(1-.39*bevel);
              pressingPixels[written++]=(1-shadow)*(.89-.38*bevel);
            }
            const bounce=probeSample(reflection(probes.room,sunlit,afterhours,golden),wx,wy,wz,-vx,-vy,vz,.13+.14*music)??0;
            const gloss=(.13+.44*(1-Math.abs(vz)/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1))**4)/255;
            base[i]=rgb(Math.min(255,(matte+gloss*(bounce&255)**2+cool*(golden?.94+.35*air.direct:.94)+amber*1.14+overhead)*light)|0,
              Math.min(255,(matte+gloss*(bounce>>8&255)**2+cool*(golden?1-.11*air.direct:1)+amber*.88+overhead*.96)*light)|0,
              Math.min(255,(matte+2+gloss*(bounce>>16&255)**2+cool*(golden?1.07-.53*air.direct:1.07)+amber*.62+overhead*.89)*light)|0);
            if(r>.652&&r<.755&&aa<.025){
              const a=theta+145*r,amp=(6+window*.17*sky[2])*saturate((.025-aa)*60)*light;
              runoutMap.push(i,amp*Math.sin(a),amp*Math.cos(a));
            }
          }else{
            let factor=1;
            if(type===1){
              const mx=wx-DESK_X,my=wy-DESK_Y,board=Math.abs(mx)>2.42?my:mx;
              const grain=wz*12+(Math.abs(mx)>2.42?mx:my)*3.9+.32*Math.sin(board*2+wz*4);
              const pore=.5+.5*Math.sin(grain*6.24+.8*Math.sin(grain*1.23));
              factor=1.06-.22*pore**3+.063*Math.sin(board*.7+grain*2.6)+.047*Math.sin(grain*17+.69*Math.sin(board*5));
            }else if(type===3&&bounceMap){
              factor=bounceMap.contact(wx,wy,wz,receivers);
            }else if(type===3&&Math.abs(wz-DESK_Z)<.085){
              const dx=Math.max(0,Math.abs((wx-DESK_X)/PLAYER-.14)-2.33),dy=Math.max(0,Math.abs((wy-DESK_Y)/PLAYER-.2)-1.8),ds=dx*dx+dy*dy;
              if(ds<6)factor=1-.26*Math.exp(-ds*2)-.05*Math.exp(-ds*.45);
            }
            factor*=1-shadow;
            // Glossy reflection of the shade in the veneered top.
            let sheen=0;
            if(type===3&&Math.abs(wz-DESK_Z)<.012&&rig.eye[2]>DESK_Z+.1){
              const slope=(tableLamp[2]-DESK_Z)/(rig.eye[2]-DESK_Z);
              const dx=wx+(wx-rig.eye[0])*slope-tableLamp[0];
              const dy=wy+(wy-rig.eye[1])*slope-tableLamp[1];
              sheen=+lampOn(fixtures,sunlit)*Math.exp(-.19*(dx*dx+dy*dy));
            }
            if(factor!==1||sheen>.005){
              const pixel=base[i];
              base[i]=rgb(clamp((pixel&255)*factor+sheen*58|0,0,255),
                clamp(((pixel>>>8)&255)*factor+sheen*31|0,0,255),clamp(((pixel>>>16)&255)*factor+sheen*12|0,0,255));
            }
          }
        }
      }
      if(samplesUsed)walkSun=footprint.subarray(0,samplesUsed);
      if(pressing)pressingPixels=pressingPixels.subarray(0,written);
      // Skip pixels with no measurable beam. Avoid another room raster while
      // clouds pass over the desk. A single position per pixel stays stable.
      if(rig.perspective&&!afterhours&&(indirect||air.clouds)&&bay?.focus!==true){
        const k=air.clouds,selected=[];
        for(let i=0;i<base.length;i++){
          if(!kind[i]||kind[i]===9||depth[i]===-Infinity)continue;
          const c=base[i];
          if(k){
            const p=indirect&&kind[i]===5?indirect[i]:c;
            base[i]=rgb((p&255)*(1-.18*k)|0,(p>>>8&255)*(1-.12*k)|0,(p>>>16&255)*(1-.055*k)|0);
          }else if(indirect&&kind[i]===5){
            const p=indirect[i];
            if(Math.abs((p&255)-(c&255))+Math.abs((p>>>8&255)-(c>>>8&255))+Math.abs((p>>>16&255)-(c>>>16&255))>24)selected.push(i);
          }
        }
        if(selected.length)sunspots=new Uint32Array(selected);
      }
      roomPixels=null;
      grain=new Float32Array(pigmentMap);
      runout=new Float32Array(runoutMap);
      if(bay?.focus!==true)drawBay();
      staticColor.set(base);
      if(walk&&rig.perspective&&!bay?.focus){
        resolveCorners(staticColor,base,depth,sizeX,sizeY);
        base.set(staticColor);
      }
      staticDepth.set(depth);staticKind=kind.slice();needsScene=false;
    }else if(!restoreSelection()){base.set(staticColor);depth.set(staticDepth);kind.set(staticKind)}
    lastArm=armPose;lastLift=armLift;lastBrake=brake;lastSelector=selector;
    if(bay?.focus===true){
      drawBay();patch=null;bayDirty=false;
      lastSelection=bay.deskId||bay.heldId?undefined:bay.selectedId??null;
      planeMap=new Float32Array(0);
      return;
    }
    if(!pressing)contactShadow();
    surfaces(true);
    if(barePlatter(lp)){planeMap=new Float32Array(0);return}
    let minX=sizeX,maxX=0,minY=sizeY,maxY=0;
    for(let i=0;i<40;i++){
      const a=i/40*TAU,p=project(rig,SPINDLE[0]+LABEL_RADIUS*Math.cos(a),SPINDLE[1]+LABEL_RADIUS*Math.sin(a),SPINDLE[2]);
      minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);
    }
    const x1=clamp(Math.floor(minX-1),0,sizeX-1),x2=clamp(Math.ceil(maxX+1),0,sizeX-1);
    const y1=clamp(Math.floor(minY-1),0,sizeY-1),y2=clamp(Math.ceil(maxY+1),0,sizeY-1);
    labelLevel=clamp(Math.floor(Math.log2(PAPER_SIZE/Math.max(1,Math.sqrt((x2-x1+1)*(y2-y1+1))))) ,0,8);
    const samples=[];
    for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
      const point=plane(rig,x+.5,y+.5,SPINDLE[2]);if(!point)continue;
      const dx=point[0]-SPINDLE[0],dy=point[1]-SPINDLE[1],i=y*sizeX+x;
      if(dx*dx+dy*dy<=LABEL_RADIUS*LABEL_RADIUS&&point[2]+1e-7>=depth[i])samples.push(i,dx/LABEL_RADIUS,dy/LABEL_RADIUS,(afterhours?.88:1)*(.81+.19*visibility(point[0],point[1],SPINDLE[2])));
    }
    planeMap=new Float32Array(samples);
  }
  function drawLimb({vertices:v,indices,shadow}){
    const {front:f,right:r,up:u,eye,near}=rig;
    const offset=model.n+6,mat={profile:shadow?0:4,fibre:3,contact:shadow};
    for(let i=0;i<indices.length;i+=3){
      let inside=0;
      for(let j=0;j<3;j++){
        const k=indices[i+j]*9,id=offset+j;
        const x=v[k]-eye[0],y=v[k+1]-eye[1],z=v[k+2]-eye[2];
        const d=-f[0]*x-f[1]*y-f[2]*z;
        if(d>=near)inside++;
        place(id,r[0]*x+r[1]*y+r[2]*z,u[0]*x+u[1]*y+u[2]*z,d);
        for(let c=0;c<3;c++)colors[id*3+c]=Math.round(v[k+3+c]);
        relief[id*2]=v[k+6];relief[id*2+1]=v[k+7];mat.contrast=v[k+8];
      }
      if(inside)(inside===3?raster:clipNear)(offset,offset+1,offset+2,mat,0,output,coverDepth,null);
    }
  }
  function drawSleeve(){
    // The moving jacket shares the scene's depth without rebaking the apartment.
    coverDepth.set(depth);
    const {right,up,front,target:t}=rig,coords=[[0,0],[1,0],[1,1],[0,1]];
    sleeveFaces.forEach((face,f)=>{
      const start=model.n+12+f*4;
      const mat={color:face.art?[1,1,1]:[.60,.56,.47],roughness:.88,metallic:0,levels:face.art?sleeveLevels:null};
      face.points.forEach((point,j)=>{
        const i=start+j,p=point.map((v,k)=>v+sleeveMotion[k]*sleeveLift),x=p[0]-t[0],y=p[1]-t[1],z=p[2]-t[2];
        place(i,right[0]*x+right[1]*y,up[0]*x+up[1]*y+up[2]*z,rig.distance-(front[0]*x+front[1]*y+front[2]*z));
        const eye=rig.perspective?[front[0]*rig.distance-x,front[1]*rig.distance-y,front[2]*rig.distance-z]:front;
        const length=Math.hypot(...eye)||1;
        vertexColor(colors,i,mat,...face.normal,.96,...eye.map(v=>v/length),false,...p,afterhours);
        uv.set(coords[j],i*2);
      });
      for(const tri of [[start,start+1,start+2],[start,start+2,start+3]]){
        if(Math.min(...tri.map(i=>cameraSpace[i*3+2]))<rig.near)clipNear(...tri,mat,0,output,coverDepth,null);
        else raster(...tri,mat,0,output,coverDepth,null);
      }
    });
  }
  function passSun(){
    const {front,right,up,target:t,ox,oy}=rig;
    const points=sunspots||walkSun;
    for(let j=0;j<points.length;j++){
      const i=points[j];if(kind[i]!== (walkSun?3:5))continue;
      const d=1/depth[i],factor=d/rig.focal;
      const x=(i%sizeX+.5-ox)*factor,y=(oy-Math.floor(i/sizeX)-.5)*factor,z=rig.distance-d;
      const wx=t[0]+right[0]*x+up[0]*y+front[0]*z,wy=t[1]+right[1]*x+up[1]*y+front[1]*z,wz=t[2]+up[2]*y+front[2]*z;
      const a=sunlight(wx,wy,wz,air);
      if(walkSun){
        const beam=a*windowBeam(wx,wy,wz,air);
        if(beam>.005)for(let k=i;k<i+Math.min(4,sizeX-i%sizeX);k++){
          if(kind[k]!==3||Math.abs(depth[k]-depth[i])>.0015)continue;
          const p=base[k],r=p&255,g=p>>>8&255,b=p>>>16&255;
          output[k]=golden?rgb(r+.56*beam*(255-r)|0,g+.25*beam*(255-g)|0,b+.062*beam*(255-b)|0)
            :rgb(r+.34*beam*(255-r)|0,g+.26*beam*(255-g)|0,b+.15*beam*(255-b)|0);
        }
        continue;
      }
      const c=base[i],p=indirect[i];
      output[i]=rgb((c&255)*a+(p&255)*(1-a)|0,(c>>>8&255)*a+(p>>>8&255)*(1-a)|0,
        (c>>>16&255)*a+(p>>>16&255)*(1-a)|0);
    }
  }
  function stamp(){
    output.set(base);
    // Only the narrow, depth-tested progress strip changes between tracks.
    // Avoid re-rasterizing the room or rebuilding the texture for each tick.
    const end=bar.left+screens.progress*(bar.right-bar.left);
    for(let i=0;i<progressPixels.length;i+=2){
      const index=progressPixels[i];
      if(kind[index]===9&&progressPixels[i+1]<end)output[index]=rgb(255,186,119);
    }
    if(sunspots||walkSun)passSun();
    if(rig.perspective){
      exterior.animate(rig,air,afterhours,output,depth,base);
      if(!decor.hidden.includes('curtain')){coverDepth.set(depth);surfaces(false,true)}
    }
    // Inverse rotor transform from the world-space label point to square image UV.
    const ca=Math.cos(angle),sa=Math.sin(angle);
    if(pressingPixels){
      stampPressing(pressing,pressingPixels,base,output,kind,ca,sa,texel);
      contactShadow(output);
    }
    if(grain.length){
      const [red,green,blue]=pigment;
      const s3=Math.sin(3*angle),c3=Math.cos(3*angle),s9=Math.sin(9*angle),c9=Math.cos(9*angle);
      const light=afterhours?.75:sunlit?1.13:1;
      for(let j=0;j<grain.length;j+=5){
        const i=grain[j];
        if(kind[i]!==2)continue;
        const arc=grain[j+1]*c3+grain[j+2]*s3,vein=grain[j+3]*c9+grain[j+4]*s9;
        const ripple=arc*.36+vein*.22;
        const tint=light*(136+55*ripple+44*Math.max(0,1-Math.abs(ripple+.16)*10));
        const p=base[i];
        output[i]=rgb(Math.min(255,(p&255)+red*tint)|0,Math.min(255,((p>>>8)&255)+green*tint)|0,Math.min(255,((p>>>16)&255)+blue*tint)|0);
      }
    }
    for(let j=0;j<runout.length;j+=3){
      const i=runout[j];
      if(kind[i]!==2)continue;
      const spiral=Math.max(0,runout[j+1]*ca+runout[j+2]*sa),p=output[i];
      const add=spiral*Math.min(1,spiral/9)|0;
      output[i]=rgb(Math.min(255,(p&255)+add),Math.min(255,((p>>>8)&255)+add),Math.min(255,((p>>>16)&255)+add));
    }
    const {data,size}=(albumPaper||texture)[labelLevel];
    for(let j=0;j<planeMap.length;j+=4){
      const dx=planeMap[j+1],dy=planeMap[j+2],light=planeMap[j+3];
      const u=clamp((1+ca*dx-sa*dy)*(.5*size)-.5,0,size-1),v=clamp((1-sa*dx-ca*dy)*(.5*size)-.5,0,size-1);
      const x=u|0,y=v|0,nx=Math.min(size-1,x+1),ny=Math.min(size-1,y+1);
      const a=data[y*size+x],b=data[y*size+nx],c=data[ny*size+x],d=data[ny*size+nx];
      const fx=u-x,fy=v-y,wa=(1-fx)*(1-fy)*light,wb=fx*(1-fy)*light,wc=(1-fx)*fy*light,wd=fx*fy*light;
      output[planeMap[j]]=rgb(
        ((a&255)*wa+(b&255)*wb+(c&255)*wc+(d&255)*wd)|0,
        (((a>>>8)&255)*wa+((b>>>8)&255)*wb+((c>>>8)&255)*wc+((d>>>8)&255)*wd)|0,
        (((a>>>16)&255)*wa+((b>>>16)&255)*wb+((c>>>16)&255)*wc+((d>>>16)&255)*wd)|0);
    }
    if(!bay?.deskId&&!bay?.heldId)drawSleeve();
    if(cd||inTransit(lp)||rig.stereo){
      coverDepth.set(depth);
      const paint=fn=>(a,b,c,mat,k)=>fn(a,b,c,mat,k,output,coverDepth,null);
      if(cd||rig.stereo)bayDraw.drawPlayer(rig,bay,cd,'moving',afterhours,sunlit,model.n+6,place,uv,colors,paint(raster),paint(clipNear),coverDepth);
      if(inTransit(lp))bayDraw.drawTransfer(rig,bay,lp,afterhours,sunlit,model.n+6,place,uv,colors,paint(raster),paint(clipNear),coverDepth);
    }
    let copied=false;
    drawListener(rig,bay,false,afterhours,sunlit,golden,mesh=>{
      if(!copied){coverDepth.set(depth);copied=true}
      drawLimb(mesh);
    });
    if(bay?.heldId&&!bay.focus){
      if(!copied)coverDepth.set(depth);
      const paint=fn=>(a,b,c,mat,k)=>fn(a,b,c,mat,k,output,coverDepth,null);
      bayDraw.drawHand(rig,bay,afterhours,sunlit,model.n+6,place,uv,colors,paint(raster),paint(clipNear),coverDepth);
      drawListener(rig,bay,true,afterhours,sunlit,golden,drawLimb);
    }
    present();callbacks.onFrame?.();
  }
  function frame(now){
    raf=0;if(ended||suspended||document.hidden||!buffer)return;
    // Measure real work on consecutive camera frames, excluding time
    // spent waiting for input, a hidden tab or the weather timer.
    const sample=quality==='auto'&&walkMoving&&needsScene&&!slowWalk&&sizeX*sizeY>361000;
    const before=sample?performance.now():0;
    air=ventilate(atmosphere(weather,now,reduced.matches,golden),fixtures);
    probes.air=air;probes.lamp=lampOn(fixtures,sunlit);probes.ceiling=fixtures.ceiling;
    probes.glazing=glazingLight(probes,sunlit,afterhours);
    const dt=started?Math.min(.22,(now-started)/1000):1/60;started=now;
    const swap=coverSwap.step(now,reduced.matches);sleeveLift=swap.lift;
    const drive=mechanism.step(dt,{...driveState(lp,cd?.position>0?false:playing,track,progress),manual:armInput.angle,rpm,pitch:pitchEnabled?pitch:0,cue,reduced:reduced.matches});
    callbacks.onStylus?.(drive.contact,rpm*(1+(pitchEnabled?pitch/100:0)));
    const wind=desk.step(dt,reduced.matches,playing);
    angle=(angle+drive.turn+wind.turn)%TAU;
    armPose=drive.arm;armLift=drive.lift;selector=drive.selector;brake=drive.brake;
    if(bay?.focus===true){
      if((needsScene||bayDirty)&&!pendingShelf(bay)){
        bake();output.set(base);present();callbacks.onFrame?.();
      }
    }else{
      rig.stereo=bay?.collection?callbacks.stereo?.frame(rig,now,reduced.matches):null;
      if(needsScene||wind.changed||Math.abs(lastArm-armPose)>.0012||Math.abs(lastLift-armLift)>.001||
        Math.abs(lastBrake-brake)>.012||Math.abs(lastSelector-selector)>.012)bake();
      stamp();
    }
    if(sample)slowFrames=performance.now()-before>100?slowFrames+1:0;
    if(swap.active||drive.moving||wind.active||rig.stereo?.moving){
      timer=setTimeout(()=>{timer=0;wake()},35);
    }else{
      started=0;
      const outdoor=rig.perspective&&(!bay?.focus||bay.focus==='walk');
      const ms=outdoor&&sceneDelay(air,!!windowBounds(rig),!decor.hidden.includes('curtain'),!!(sunspots||walkSun),afterhours,true);
      if(ms)timer=setTimeout(()=>{timer=0;wake()},ms);
    }
  }
  function wake(){
    if(!raf&&!ended&&!suspended&&!document.hidden){if(timer){clearTimeout(timer);timer=0}raf=requestAnimationFrame(frame)}
  }
  function setCover(url){
    const id=++coverRequest;
    if(!url){coverSwap.clear(texBlank);sleeveLift=0;wake();return;}
    const img=new Image();if(/^https?:/i.test(url))img.crossOrigin='anonymous';
    img.onload=()=>{
      if(ended||id!==coverRequest)return;
      try{
        const c=document.createElement('canvas');c.width=c.height=PAPER_SIZE;const g=c.getContext('2d',{willReadFrequently:true});
        const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,s=Math.min(w,h);
        g.fillStyle='#b99b70';g.fillRect(0,0,PAPER_SIZE,PAPER_SIZE);
        g.drawImage(img,(w-s)/2,(h-s)/2,s,s,0,0,PAPER_SIZE,PAPER_SIZE);
        const next=labelLevels(new Uint32Array(g.getImageData(0,0,PAPER_SIZE,PAPER_SIZE).data.buffer));
        coverSwap.queue(next,!reduced.matches);wake();
      }catch{/* Retain the last good texture; the artwork loader owns fallback. */}
    };img.src=url;
  }
  function applyLighting(mode){
    golden=probes.golden=mode==='golden';
    sunlit=golden||mode==='sun';
    afterhours=mode==='afterhours';
    if(afterhours&&!shadowNight)shadowNight=instrumentShadows(model,true);
    if(golden&&!shadowGolden)shadowGolden=instrumentShadows(model,false,true);
    visibility=golden?shadowGolden:afterhours?shadowNight:shadowDay;
    needsScene=true;wake();
  }
  function setLighting(mode){
    exterior.select(mode,()=>applyLighting(mode),lights.prepare(mode)).catch(()=>callbacks.onRenderError?.());
  }
  function setView(v,notify=true){
    preset=v==='overhead'?'overhead':'studio';view=preset==='overhead'?TOP:STUDIO;
    yaw=view.yaw;tilt=view.tilt;target=view.target.slice();refreshCamera();
    if(notify)callbacks.onViewChange?.(preset);
  }
  const needle=createNeedleInput(cv,callbacks,event=>pickGroove(rig,cv,event,(_from,_to,u,v,z)=>{
    if(needsScene||!depth)return true;
    const idx=Math.floor(v*sizeY)*sizeX+Math.floor(u*sizeX),sample=depth[idx];
    if(!Number.isFinite(sample))return true;
    const visible=rig.perspective?1/sample:rig.distance-sample;
    // Allow for pixel-center quantization of the groove plane at grazing angles.
    return z-visible>.007+.009/Math.max(.18,Math.abs(rig.front[2]));
  }),()=>orbit);
  const armInput=createTonearm(callbacks,()=>({
    rig,arm:armPose,lift:armLift,lp,cd,track,walk,mode:bay?.focus,
    disabled:ended||suspended||needle.enabled||orbit||!!drag
  }),wake,(_from,_to,u,v,z)=>{
    if(needsScene||!depth)return true;
    const sample=depth[Math.floor(v*sizeY)*sizeX+Math.floor(u*sizeX)];
    // Ignore the depth of the metal itself, but not objects in front.
    return Number.isFinite(sample)&&z-(rig.perspective?1/sample:rig.distance-sample)>.33*PLAYER;
  });
  function setOrbitEnabled(enabled,notify=true){
    armInput.cancel();
    orbit=Boolean(enabled);drag=null;cv.style.cursor=needle.cursor();cv.style.touchAction=orbit?'none':'pan-y';
    if(notify)callbacks.onOrbitChange?.(orbit);
  }
  function orbitBy(dx,dy){
    yaw-=dx;tilt=clamp(tilt+dy,.14,Math.PI/2-.004);
    if(preset!=='custom'){preset='custom';callbacks.onViewChange?.(preset)}
    refreshCamera();
  }
  function eventPlane(e,z){
    const b=cv.getBoundingClientRect();
    const point=planeAt(rig,2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height,DESK_Z+z*PLAYER);
    return point?playerLocal(point):[Infinity,Infinity,0];
  }
  function setPitch(v,notify=false){if(Number.isFinite(+v)){pitch=clamp(+v,-8,8);wake();if(notify)callbacks.onPitch?.(pitch)}}
  function blockedBay(from,to,u,v,z){
    if(needsScene||!depth)return true;
    const sample=depth[Math.floor(v*sizeY)*sizeX+Math.floor(u*sizeX)];
    return Number.isFinite(sample)&&sample>1/z;
  }
  function down(e){
    if(bay?.focus)return;
    if(e.button!==0||!e.isPrimary||!rig)return;
    if(armInput.pointer(e,cv))return;
    const p=eventPlane(e,2.04);
    drag={id:e.pointerId,initialX:e.clientX,initialY:e.clientY,x:e.clientX,y:e.clientY,control:!needle.enabled&&Math.hypot(p[0]-2.4,p[1]+1.37)<.29,pitch,moved:false};
    cv.setPointerCapture?.(e.pointerId);if(orbit)cv.style.cursor='grabbing';
  }
  function move(e){
    if(bay?.focus)return;
    if(!drag){
      if(armInput.hit(e,cv)){cv.style.cursor='grab';return}
      needle.hover(e);
      if(!needle.enabled&&!orbit&&rig)cv.style.cursor=deskHit(rig,cv,e)||fixtureAt(rig,cv,e,decor.hidden,fixtures)||
        (callbacks.onCabinet&&cabinetHit(bay,rig,decor,cv,e))?'pointer':'default';
      return;
    }
    if(e.pointerId!==drag.id)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.initialX,e.clientY-drag.initialY)<(e.pointerType==='touch'?12:6))return;
    if(!drag.moved){needle.leave();drag.moved=true;if(orbit&&!drag.control)resize()}
    if(drag.control&&pitchEnabled)setPitch(Math.round((drag.pitch+(drag.initialY-e.clientY)*.1)*10)/10,true);
    else if(orbit)orbitBy((e.clientX-drag.x)*.009,(e.clientY-drag.y)*.008);
    drag.x=e.clientX;drag.y=e.clientY;
  }
  function up(e){
    if(bay?.focus)return;
    if(!drag||e.pointerId!==drag.id)return;
    const tap=!drag.moved&&e.type==='pointerup',control=drag.control;drag=null;
    if(cv.hasPointerCapture?.(e.pointerId))cv.releasePointerCapture(e.pointerId);
    cv.style.cursor=needle.cursor();
    if(orbit&&!tap)resize();
    if(!tap||needle.tap(e))return;if(control){callbacks.onRpm?.(rpm<40?45:100/3);return}
    const hit=deskHit(rig,cv,e);
    const fixture=hit==='light'?'lamp':!hit&&fixtureAt(rig,cv,e,decor.hidden,fixtures);
    if(fixture&&callbacks.onFixture){callbacks.onFixture(fixture);return}
    if(hit&&callbacks.onDesk){callbacks.onDesk(hit);return}
    const opening=callbacks.onCabinet&&cabinetHit(bay,rig,decor,cv,e,blockedBay);
    if(opening){callbacks.onCabinet(opening.bay);return}
    const p=eventPlane(e,2.14),b=eventPlane(e,2.06);
    if(Math.hypot(p[0],p[1]+.3)<1.9||Math.hypot(b[0]+2.35,b[1]+.30)<.39)callbacks.onToggle?.();
  }
  function key(e){
    if(bay?.focus)return;
    if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat&&!needle.enabled)callbacks.onToggle?.();return}
    if(e.key==='Home'){e.preventDefault();setOrbitEnabled(false);setView('studio');return}
    if(e.shiftKey||!orbit||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();orbitBy(e.key==='ArrowLeft'?.10:e.key==='ArrowRight'?-.10:0,e.key==='ArrowUp'?.075:e.key==='ArrowDown'?-.075:0);
  }
  const events=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['pointerleave',needle.leave],['keydown',key]];
  for(const [k,f] of events)cv.addEventListener(k,f);
  function visible(){if(!document.hidden){started=0;wake()}}
  applyLighting(callbacks.initialLighting);
  const observer=new ResizeObserver(resize);container.append(cv);resize();observer.observe(container);
  document.addEventListener('visibilitychange',visible);reduced.addEventListener?.('change',wake);setOrbitEnabled(false,false);
  return {setCover,setView,setOrbitEnabled,setPitch,setLighting,
    wakeStereo(){wake()},
    setQuality(value){quality=value;resize()},
    setFixtures(value){if(fixtures.lamp!==value.lamp)alternate.retry();fixtures=value;needsScene=true;wake()},
    setRoom,setBay,setScreens,setWeather(value){
      // A focused shelf has no outside pixels. Its next camera change
      // invalidates the static scene and applies the saved conditions.
      if(bay?.focus!==true){
        needsScene ||= value.kind!==weather.kind||(sunlit&&value.sun!==weather.sun)||
          value.season!==weather.season||value.snowDepth!==weather.snowDepth||value.cover!==weather.cover;
        wake();
      }
      weather=value;
    },
    setTurntable,armPointer:armInput.pointer,armHit:armInput.hit,
    setWalk(pose){
      drag=null;
      if(walk&&pose&&rig&&!bay?.focus&&walk.seated===pose.seated&&walk.stereo===pose.stereo&&walk.x===pose.x&&walk.y===pose.y&&walk.yaw===pose.yaw&&walk.tilt===pose.tilt){
        walk=pose;rig.motion=pose.motion;wake();return;
      }
      // Restore native resolution once the camera settles.
      clearTimeout(settle);
      if(pose&&walk&&!bay?.focus){
        motionResolution(true);
        settle=setTimeout(()=>{if(!ended)motionResolution(false)},325);
      }else motionResolution(false);
      walk=pose;refreshCamera();
    },
    getCamera(){return {view:view===TOP?'overhead':'studio',preset,yaw,tilt,target:target.slice()}},
    setCamera(snapshot){
      if(!snapshot||!Number.isFinite(snapshot.yaw)||!Number.isFinite(snapshot.tilt)||
          !Array.isArray(snapshot.target)||snapshot.target.length!==3||!snapshot.target.every(Number.isFinite))return;
      view=snapshot.view==='overhead'?TOP:STUDIO;
      preset=snapshot.preset==='custom'?'custom':view===TOP?'overhead':'studio';
      yaw=snapshot.yaw;tilt=snapshot.tilt;target=snapshot.target.slice();refreshCamera();
    },
    getSpinAngle(){return angle},
    setSpinAngle(value){
      if(!Number.isFinite(value))return;
      angle=((value%TAU)+TAU)%TAU;
      if(!suspended&&!document.hidden)wake();
    },
    setSuspended(v){suspended=!!v;if(suspended){armInput.cancel();clearTimeout(timer);cancelAnimationFrame(raf);raf=timer=started=0}else wake()},
    setPitchEnabled(v){pitchEnabled=!!v;wake()},
    setRpm(v){if(Number.isFinite(+v)&&v>0){rpm=+v;wake()}},
    setPlaying(v){playing=!!v;wake()},setCue(v){cue=saturate(+v||0);wake()},
    setPressing(value){
      pigment=pressings[value]?.pigment||pressings.black.pigment;
      needsScene=true;wake();
    },
    setClock(ms){desk.sync(ms);if(rig?.perspective&&bay?.focus!==true)wake()},
    wind(){const started=desk.wind();wake();return started},
    setTrackKey(value){track=value;wake()},
    setProgress(v){const p=saturate(+v||0);if(p!==progress){progress=p;if(playing)wake()}},
    setNeedleDropEnabled(v){armInput.cancel();drag=null;needle.setEnabled(v)},
    resetView(){setOrbitEnabled(false);setView('studio')},
    destroy(){ended=true;pressing=pressingPixels=null;clearTimeout(settle);armInput.cancel();alternate.destroy();lights.destroy();bayDraw.destroy();bay=null;exterior.destroy();coverRequest++;clearTimeout(timer);cancelAnimationFrame(raf);observer.disconnect();
      for(const [k,f] of events)cv.removeEventListener(k,f);document.removeEventListener('visibilitychange',visible);
      screens.destroy();reduced.removeEventListener?.('change',wake);cv.remove();}
  };
}
