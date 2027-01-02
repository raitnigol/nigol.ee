import {frustum,offscreen} from './visibility.js';
import {BAYS} from './bay-anchors.js';
import {reflection} from './victor-lighting.js';
import {bindDetail,detailShader} from './surface-detail.js';
import {gpuProbe,probeShader,glazingLight,glazingShader,windowTint,stock,setSurface} from './optics.js';
import {inTransit,transferPose,raisedJacket} from './lp-motion.js';
import {handRig,objectRig} from './carry.js';
import {shelfRig,deskRig,cabinetIntersect} from './bay-layout.js';
import {createPlayerMesh,createCDMesh} from './cd-mesh.js';
import {drawEquipment} from './equipment.js';
import {cdFrame,cdPose,cdDigits} from './cd-motion.js';
import {createBayMesh} from './bay-mesh.js';

// This camera temporarily supersedes the renderer rig. Never mutate the
// user's original camera, orbit flag, playback state or stored bookmarks.
export function bayRig(state,width,height) {
  if(state?.focus==='walk')return null;
  return state?.focus==='desk' ? deskRig(width,height,state.deskId,state.collection?.lookup)
    :state?.focus ? shelfRig(width,height,state.zoom,state.bay,state.collection?.placed) :null;
}

export function bayVisible(state,rig,decor) {
  return !!state?.enabled && rig.perspective && (
    (state.focus!==true && state.deskId) ||
    (state.focus!=='desk' && !decor.hidden.includes('wall unit'))
  );
}

// The unobstructed ray has to reach the front of the cabinet. Test slightly
// in front of the veneer to avoid counting the brass shelf lip as a blocker.
export function cabinetHit(state,rig,decor,canvas,event,blocked) {
  if(!state?.enabled||state.focus||!rig?.perspective||decor.hidden.includes('wall unit'))return null;
  const rect=canvas.getBoundingClientRect();
  const u=(event.clientX-rect.left)/rect.width,v=(event.clientY-rect.top)/rect.height;
  const hit=cabinetIntersect(rig,u*rig.width,v*rig.height);
  if(!hit||(!state.collection&&hit.bay>0))return null;
  if(!blocked)return hit;
  const ray=rig.front.map((n,k)=>-n+((u*2-1)*rig.w*rig.right[k]+(1-v*2)*rig.h*rig.up[k])/rig.distance);
  const reach=hit.depth+.15/ray[0];
  if(!Number.isFinite(reach)||reach<=rig.near)return false;
  const from=rig.eye.map((n,k)=>n+ray[k]*rig.near), to=rig.eye.map((n,k)=>n+ray[k]*reach);
  return blocked(from,to,u,v,reach)?null:hit;
}

// Each package has an immutable interval in the mesh. Collect adjacent visible
// intervals into a single draw. Removing a copy leaves its exact slot empty.
export function baySpans(ranges,state,hidden,emit,matrix) {
  const planes=matrix&&frustum(matrix);
  let start=0,end=0;
  const desk=state.deskId?'desk:'+state.deskId:null;
  for(const r of ranges){
    if(r.id.startsWith('desk:') ? (state.focus===true||r.id!==desk)
      : (hidden||state.focus==='desk'||(r.id&&(r.id===state.selectedId||r.id===state.heldId||r.id===state.deskId))))continue;
    if(planes&&r.box&&offscreen(r.box,planes))continue;
    if(r.start!==end){
      if(end>start)emit(start,end-start);
      start=r.start;
    }
    end=r.start+r.count;
  }
  if(end>start)emit(start,end-start);
}
// Cull before allocating the 2560×2048 texture, not just before drawing it.
// The moulding extends 18.6 mm below the opening. Leave a 25 mm margin
// around the whole unit, including its brass fittings and panel edges.
const cabinetBox={
  x0:Math.min(...BAYS.map(b=>b.backX)),x1:Math.max(...BAYS.map(b=>b.frontX)),
  y0:Math.min(...BAYS.map(b=>b.minY)),y1:Math.max(...BAYS.map(b=>b.maxY)),
  z0:Math.min(...BAYS.map(b=>b.vinylZ)),z1:Math.max(...BAYS.map(b=>b.cdCeilingZ))
};
const margin=25*Math.max(...BAYS.map(b=>b.unitsPerMm));
const inView=rig=>!rig?.matrix||!offscreen(cabinetBox,frustum(rig.matrix),margin);
const roomOnly=s=>s?.enabled&&s.collection&&!s.focus&&!s.deskId&&!s.heldId;

// The three bays and their prints form one immutable batch per revision.
// A placed copy uses a separate, short-lived desk texture. Ordinary selection,
// camera changes and returning a copy never regenerate the cabinet.
export function createBayCache(build){
  let player=null,carrier=null,printed=null,travelPrint=null;
  let shelf=null,display=null,edition=null,displayId=null;
  function update(state){
    const collection=state?.enabled?state.collection:undefined;
    const next=collection?.revision??collection;
    const changed=next!==edition;
    if(changed||!state?.enabled){
      shelf?.destroy?.();shelf=null;edition=next;
    }
    const deskId=collection?state.heldId||state.deskId:null;
    if(changed||deskId!==displayId){
      carrier?.destroy?.();carrier=printed=null;
      display?.destroy?.();display=null;travelPrint=null;displayId=deskId;
    }
    return changed;
  }
  return {
    update,
    // A feed refresh behind the listener cannot change the image. Never
    // skip a withdrawal if the old shelf or a carried copy was drawn.
    unseen(rig,previous,next){
      return !shelf&&!displayId&&roomOnly(previous)&&roomOnly(next)&&!inView(rig);
    },
    shelfBounds(id){return shelf?.bounds?.(id)},
    draw(rig,state,hidden,...args){
      if(!state.collection||(!hidden&&state.focus!=='desk'&&inView(rig))){
        shelf??=build(state.collection);
        shelf.draw(rig,state,hidden,...args);
      }
      const parked=state.collection?.lookup.get(state.deskId)?.item;
      if(displayId&&state.deskId&&!(parked?.public&&parked.format==='cd')&&!state.raised&&state.focus!==true&&state.focus!=='walk'){
        display??=build(state.collection,displayId);
        display.draw(rig,state,hidden,...args);
      }
    },
    drawPlayer(rig,state,cd,pass,...args){
      if(!rig.perspective||state?.focus===true||!state?.collection)return;
      // Software caches the static chassis in the room depth buffer. The
      // drawer, print and illuminated digits use the dynamic pass.
      player??=build(null,null,createPlayerMesh);
      const draw=(name,frame=cdFrame(),mesh=player)=>mesh.draw(objectRig(rig,frame,name),state,false,...args);
      if(pass!=='moving'){draw('deck');draw('receiver');draw('deckShade')}
      if(pass!=='static')drawEquipment(draw,rig.stereo);
      const current=cd&&state.deskId===cd.item.id&&displayId===cd.item.id;
      if(pass==='static'&&current)return;
      // The glass covers both displays. Composite it once after the
      // backlights and moving needles, even when the drawer is empty.
      if(pass==='moving'&&!current){
        if(rig.stereo)draw('window');
        return;
      }
      if(!current||cd.awaitingPrint){
        draw('drawer',cdFrame(-54,74,60));draw('empty');
        if(pass!=='static'||!rig.stereo)draw('window');
        return;
      }
      if(cd.item!==printed){
        carrier?.destroy?.();carrier=build(cd.item,null,createCDMesh);printed=cd.item;
      }
      const pose=cdPose(cd.item,cd.position,cd.book);
      draw('drawer',pose.drawer);
      draw('base',pose.base,carrier);
      if(!cd.book?.away)draw('lid',pose.paper,carrier);
      draw('guides',pose.lid,carrier);
      if(pose.other)draw('other',pose.other,carrier);
      if(cd.position<3)draw('disc',pose.disc,carrier);
      draw('shade',pose.base,carrier);
      if(pose.open>.66)draw('lidShade',{...pose.base,opacity:.67*((pose.open-.66)/.34)**3},carrier);
      draw('glaze',pose.lid,carrier);
      const digits=cdDigits(cd);
      if(!digits){draw('empty');draw('window');return}
      draw('colon');draw(cd.playing?'play':'pause');
      [65,78,107,120,140,153].forEach((x,i)=>draw('digit'+digits[i],cdFrame(x,0,63)));
      draw('window');
    },
    drawTransfer(rig,state,lp,...args){
      if(!inTransit(lp)||state?.deskId!==lp.item.id||lp.item.id!==displayId||state.focus===true)return;
      // Rebuild only the movable carrier when a different LP is selected.
      if(lp.item!==travelPrint){
        const part=state.collection.lookup.get(displayId);
        if(part&&(part.item!==lp.item||travelPrint)){
          display?.destroy?.();
          display=build({...state.collection,lookup:new Map([[displayId,{...part,item:lp.item}]])},displayId);
        }
        travelPrint=lp.item;
      }
      display??=build(state.collection,displayId);
      const {jacket,inner,disc}=transferPose(lp.item,lp.position);
      if(raisedJacket(lp)){
        display.draw(objectRig(rig,jacket,'hand'),state,false,...args);
        if(inner)display.draw(objectRig(rig,inner,'inner'),state,false,...args);
      }
      display.draw(objectRig(rig,disc,'disc'),state,false,...args);
    },
    drawHand(rig,state,...args){
      if(!state?.heldId||state.focus||displayId!==state.heldId)return;
      const part=state.collection.lookup.get(displayId);
      if(!part||part.overflow)return;
      display??=build(state.collection,displayId);
      display.draw(handRig(rig,part),state,false,...args);
    },
    destroy(){update(null);player?.destroy?.();player=null}
  };
}

function tint(night,sun,golden) {
  return golden?[1.05,.904,.765]:night?[.85,.68,.52]:sun?[1,.99,.96]:[1,1,1];
}
// Shelf and held cases carry the print in the opaque batch. The hinged
// clear lid and the glass over the stereo readout have their own passes.
const jewelFinish=factory=>factory===createBayMesh?stock.plastic:factory===createCDMesh?stock.glass:-1;

const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
layout(location=2) in vec3 color;
layout(location=3) in float surface;
uniform mat3 basis;
uniform vec3 origin;
out vec3 pos;
out vec3 localPos;
flat out highp int finish;
out vec2 texcoord;
out vec3 lit;
uniform mat4 camera;
uniform vec3 tint;
void main(){
  texcoord=uv;
  finish=int(surface);
  pos=basis*position+origin;
  localPos=position;
  lit=color*tint;
  gl_Position=camera*vec4(position,1.);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D atlas;
${probeShader}
${glazingShader}
${detailShader}
uniform int uJewel;
uniform vec3 uWindowTint;
uniform mat3 basis;
uniform vec3 eye;
uniform float opacity;
in vec3 pos;
in vec3 localPos;
flat in highp int finish;
in vec2 texcoord;
in vec3 lit;
out vec4 outColor;
void main(){
  vec4 stockColor=texture(atlas,texcoord);
  vec3 ink=stockColor.rgb*lit;
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  if(finish==${stock.shadow}){outColor=vec4(.04,.023,.013,lit.r*opacity);return;}
  if(finish==0){outColor=vec4(ink,1.);return;}
  vec3 v=normalize(eye-pos);
  vec2 panel=vec2(localPos.x+.81*localPos.y,localPos.z+.57*localPos.y);
  vec4 field=fibres(finish==1?texcoord*vec2(3.2,6.45):panel*vec2(1.25,1.52));
  float h=finish==1?field.r:finish==2?field.a:finish==4?.8*field.b+.2*field.g:field.g;
  n=relief(pos,n,h,finish==1?.00078:finish==4?.00035:.00011);
  ink*=1.+h*(finish==1?.16:finish==2?.09:finish==4?.14:.022);
  float q=1.-min(1.,abs(dot(n,v))),rim=q*q*q*q*q;
  float rough=finish==1?.44:finish==2?.59:finish==3?.17:finish==4?.31:finish==8?.19:.075;
  rough=clamp(rough-h*(finish==1?.15:finish==4?.125:.056),.06,.85);
  vec3 ray=reflect(-v,n);
  vec3 light=uHasProbe?probe(pos,ray,rough):vec3(.39,.43,.47);
  if(finish==uJewel||finish==${stock.glass}||finish==${stock.wood}){
    float sky=0.;
    if(ray.y>.001&&pos.y<17.78){
      float t=(17.78-pos.y)/ray.y;
      float spread=finish==${stock.wood}?.22+rough*.36*t:.09+.017*t;
      sky=uGlazing.z*clamp(.5+paneEdge(pos.xz+ray.xz*t)/spread,0.,1.);
    }
    float lamp=fixtureGlint(pos,ray);
    if(finish==${stock.wood}){
      float coat=(.068+.26*rim)*(1.-.66*rough);
      ink+=(1.-ink)*coat*(uWindowTint*sky+vec3(1.,.68,.34)*lamp);
    }else{
      light*=uGlazing.w;
      float peak=max(light.r,max(light.g,light.b));
      float haze=max(0.,field.b-.24)*(.04+.12*peak);
      float alpha=min(finish==uJewel?.27:.21,.055+.19*rim+.09*peak*peak+.066*sky+.13*lamp+haze);
      vec3 shine=min(vec3(1.),light*vec3(.94,.985,1.)+.025+haze
        +.53*uWindowTint*sky+vec3(.97,.68,.34)*lamp);
      outColor=finish==${stock.glass}?vec4(shine,alpha):vec4(mix(ink,shine,alpha),1.);
      return;
    }
  }
  float k=finish==1?.065:finish==2?.038:finish==3?.14:finish==4?.24:.19;
  ink+=(1.-ink)*light*light*(k+(.44-.48*rough)*rim);
  if(finish==${stock.vinyl}){
    vec2 localXY=localPos.xy;
    float radius=length(localXY);
    vec2 ray=normalize(localXY);
    vec2 window=(transpose(basis)*(v+vec3(.33,.86,.27))).xy;
    float angle=dot(ray,window/max(.001,length(window)));
    float width=max(.0001,fwidth(radius));
    float cut=fibres(vec2(.23,radius*1.25)).b;
    float play=smoothstep(.43,.48,radius)*(1.-smoothstep(1.266,1.30,radius));
    float groove=1.+.26*cut+.18*sin(495.*radius)*(1.-smoothstep(.002,.006,width));
    float pane=.115*pow(abs(angle),10.)+.27*pow(abs(angle),86.);
    ink+=uWindowTint*(1.-ink)*pane*play*groove*uGlazing.z;
  }
  if(finish==${stock.disc}){
    vec2 localXY=localPos.xy;
    float angle=atan(localXY.y,localXY.x)-atan(v.y,v.x);
    vec3 spectrum=.5+.5*cos(vec3(0.,2.094,4.189)+angle*10.+v.z*18.);
    ink+=spectrum*pow(abs(cos(angle+.32)),12.)*.24*(1.-ink);
  }
  outColor=vec4(ink,finish==${stock.vinyl}?stockColor.a:1.);
}`;

// Preserve normalized UVs on devices with a smaller texture limit. Resize
// only at upload time so the inspector and software renderer keep full detail.
export function fitBayAtlas(source,limit){
  if(source.width<=limit && source.height<=limit)return source;
  const canvas=source.ownerDocument.createElement('canvas');
  canvas.width=Math.min(source.width,limit);
  canvas.height=Math.min(source.height,limit);
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  return canvas;
}

export function gpuBay(gl,linkedProgram,probes,collection,deskId,factory=createBayMesh){
  const {program,uniforms}=linkedProgram(gl,vertex,fragment);
  const mesh=factory(collection,deskId),{ranges}=mesh;
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),tex=gl.createTexture();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
  for(const [index,n,byteOffset] of [[0,3,0],[1,2,12],[2,3,20]]){
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,n,gl.FLOAT,false,32,byteOffset);
  }
  const fb=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,fb);
  gl.bufferData(gl.ARRAY_BUFFER,mesh.finishes,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.UNSIGNED_BYTE,false,1,0);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tex);
  const flipped=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const image=fitBayAtlas(mesh.atlas,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  if(image!==mesh.atlas)image.width=image.height=1;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flipped);
  mesh.destroy?.();
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return {
    draw(rig,state,hidden,night,sun){
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(uniforms.atlas,4);
      const p=rig.objectPose,cabinet=factory!==createBayMesh;
      const jewel=jewelFinish(factory);
      gl.uniform1i(uniforms.uJewel,jewel);
      gl.uniform4fv(uniforms.uGlazing,glazingLight(probes,sun,night));
      gl.uniform3fv(uniforms.uWindowTint,windowTint(probes));
      bindDetail(gl,uniforms,probes.detail);
      gpuProbe(gl,uniforms,reflection(cabinet?probes.cabinet:probes.room,sun,night,probes.golden),cabinet,tex);
      gl.uniform3fv(uniforms.eye,rig.worldEye||rig.eye);
      gl.uniform3fv(uniforms.origin,p?.center||[0,0,0]);
      gl.uniformMatrix3fv(uniforms.basis,false,p?[...p.right,...p.up,...p.normal]:[1,0,0,0,1,0,0,0,1]);
      gl.uniform1f(uniforms.opacity,p?.opacity??1);
      gl.uniformMatrix4fv(uniforms.camera,false,rig.matrix);
      gl.uniform3fv(uniforms.tint,tint(night,sun,probes.golden));
      if(rig.inHand){
        if(rig.foreground)gl.clear(gl.DEPTH_BUFFER_BIT);
        const part=mesh[rig.meshPart];
        const layer=mesh.finishes[part.start];
        const clear=layer===stock.glass||layer===stock.shadow;
        if(clear||layer===stock.vinyl){
          gl.enable(gl.BLEND);if(clear)gl.depthMask(false);
          gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        }
        gl.drawArrays(gl.TRIANGLES,part.start,part.count);
        if(clear)gl.depthMask(true);
        if(clear||layer===stock.vinyl)gl.disable(gl.BLEND);
      }else baySpans(ranges,state,hidden,(start,count)=>gl.drawArrays(gl.TRIANGLES,start,count),rig.matrix);
      gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);
    },
    destroy(){
      gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(fb);gl.deleteProgram(program);
    }
  };
}

// Read the atlas once. Build a short mip chain, retaining the gutters around
// narrow spines in distant views. All UVs in the source use a top-left origin.
function mipLevels(atlas){
  const w=atlas.width,h=atlas.height;
  const pixels=atlas.getContext('2d').getImageData(0,0,w,h);
  const levels=[{data:new Uint32Array(pixels.data.buffer),w,h}];
  const tmp=document.createElement('canvas');
  tmp.width=Math.max(1,w>>1);tmp.height=Math.max(1,h>>1);
  const g=tmp.getContext('2d',{willReadFrequently:true});
  g.globalCompositeOperation='copy';
  g.imageSmoothingQuality='high';
  for(let i=1;i<=5 && (w>>i)>0 && (h>>i)>0;i++){
    const width=w>>i,height=h>>i;
    g.drawImage(atlas,0,0,width,height);
    levels.push({data:new Uint32Array(g.getImageData(0,0,width,height).data.buffer),w:width,h:height});
  }
  tmp.width=tmp.height=1;
  return levels;
}

export function cpuBay(probes,collection,deskId,factory=createBayMesh){
  const mesh=factory(collection,deskId),{vertices:v,ranges}=mesh;
  const material={levels:mipLevels(mesh.atlas),jewel:jewelFinish(factory)};
  mesh.destroy?.();
  // Use three scratch slots above the existing near-plane clip vertices.
  // Reuse the room's perspective-correct, depth-tested texture rasterizer.
  function draw(rig,state,hidden,night,sun,offset,place,uv,colors,raster,clipNear,handDepth){
    if(rig.foreground)handDepth.fill(-Infinity);
    const {front:f,right:r,up:u,eye,near}=rig;
    const light=tint(night,sun,probes.golden);
    material.cabinet=factory!==createBayMesh;
    material.glazing=glazingLight(probes,sun,night);
    material.windowTint=windowTint(probes);
    material.probe=reflection(material.cabinet?probes.cabinet:probes.room,sun,night,probes.golden);
    material.pose=rig.objectPose;
    const drawRange=(start,count)=>{
      for(let j=start*8,end=(start+count)*8;j<end;j+=24){
        let inside=0;
        for(let i=offset,k=j;i<offset+3;i++,k+=8){
          const x=v[k]-eye[0],y=v[k+1]-eye[1],z=v[k+2]-eye[2];
          const d=-f[0]*x-f[1]*y-f[2]*z;
          if(d>=near)inside++;
          place(i,r[0]*x+r[1]*y+r[2]*z,u[0]*x+u[1]*y+u[2]*z,d);
          uv[i*2]=v[k+3];uv[i*2+1]=1-v[k+4];
          for(let c=0;c<3;c++)colors[i*3+c]=Math.min(255,Math.round(v[k+5+c]*light[c]*255));
        }
        if(inside)setSurface(material,mesh.finishes[j/8],v,j);
        if(inside===3)raster(offset,offset+1,offset+2,material,6);
        else if(inside)clipNear(offset,offset+1,offset+2,material,6);
      }
    };
    if(rig.inHand){const part=mesh[rig.meshPart];drawRange(part.start,part.count)}
    else baySpans(ranges,state,hidden,drawRange,rig.matrix);
  }
  return {draw,bounds:id=>ranges.find(r=>r.id===id)?.box};
}
