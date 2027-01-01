import {fixtureAt,fixturePose,initialFixtures,lampOn,liveSurface,lampPlates,ventilate} from './fixtures.js';
import {bindDetail,detailTexture,detailShader,roomDetailShader,surfaceType} from './surface-detail.js';
import {splitStaticDraws,frustum,offscreen} from './visibility.js';
import {bar,createScreens,screenDraws} from './screens.js';
import {loadBounce,bindBounce,bounceShader,receiverMask} from './indirect.js';
import {gpuProbe,glazingLight,glazingShader,presetLighting,probeShader,materialClass} from './optics.js';
import {PLAYER,DESK_X,DESK_Y,DESK_Z,FURNITURE} from './bay-anchors.js';
import {playerLocal,playerPoint,spindle,playerEnvelope} from './dimensions.js';
import {gpuBay,bayVisible,bayRig,cabinetHit,createBayCache} from './bay-draw.js';
import {fetchMesh} from './mesh-data.js';
import {renderSize} from './scene-finish.js';
import {createDeskMotion,deskHit,pressings} from './desk.js';
import {createTonearm} from './tonearm.js';
import {createMechanism} from './mechanics.js';
import {roomMaterial} from './room-materials.js';
import {atmosphere,goldenSun,defaultWeather,sceneDelay,clothShader,fabricKind,sunShader} from './atmosphere.js';
import {gpuWindow,windowBounds} from './window-view.js';
import {createNeedleInput,makeNeedleOccluder,pickGroove} from './needle-drop.js';
import {lpPaper,barePlatter,raisedJacket,driveState,inTransit,discRadius} from './lp-motion.js';
import {platterMap,platterLabel,platterPigment} from './pressing-finish.js';
import {walkRig} from './walk.js';
import {drawListener} from './listener.js';
import {STUDIO,RECORD,listeningRig,projectionForRoom,projectionForRecord,planeAt} from './victor-camera.js';
import {roomLightClass,tableLamp,listeningLight,listeningPool,bedroomLight,pendant,reflection,grooveSources} from './victor-lighting.js';
import {sleeveFaces,sleeveMotion,createSleeveSwap} from './sleeve-display.js';
/* The mesh and its surface normals are authored in Blender's Z-up coordinate system.
   All passes share the same model transform, including the matching circular paper mesh. */
const TAU = Math.PI * 2;
const localSpindle=playerLocal(spindle);
const labelType=8;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const normalize = a => { const n=Math.hypot(...a)||1;return a.map(v=>v/n) };
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const lightDirection=normalize([-5.5,-5.3,10.4]);
const afterhoursDirection=normalize([-4,-4,6.8]);

function camera(target, direction, span, aspect) {
  const forward=normalize(direction);
  const right=normalize(cross([0,0,1],forward)),up=cross(forward,right);
  const h=span/2,w=h*aspect;
  // Symmetric clipping volume in front of and behind target; stable regardless of azimuth.
  const z=1/20;
  const matrix=new Float32Array([right[0]/w,up[0]/h,-forward[0]*z,0,
    right[1]/w,up[1]/h,-forward[1]*z,0,right[2]/w,up[2]/h,-forward[2]*z,0,
    -dot(target,right)/w,-dot(target,up)/h,dot(target,forward)*z,1]);
  return {matrix,forward,right,up,h,w,target};
}

const transform=`
uniform float uScale;
uniform int uGroup;
uniform float uRotor;
uniform vec2 uArm;
uniform vec2 uLevers;
uniform mat3 uShaft;
uniform vec3 uPin;
uniform float uSleeveLift;
vec3 swivel(vec3 p, vec3 center, float a) {
  vec3 q=p-center;float c=cos(a),s=sin(a);
  return center+vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z);
}
vec3 tilt(vec3 v) {
  float c=cos(uArm.y),s=sin(uArm.y);
  return vec3(v.x,c*v.y+s*v.z,c*v.z-s*v.y);
}
vec3 articulate(vec3 p) {
  if(uGroup>=8)return uPin+uShaft*(p-uPin);
  if(uGroup==1)return swivel(p,vec3(${localSpindle.join(",")}),uRotor);
  if(uGroup==2){
    vec3 hub=vec3(1.74,1.35,2.24);
    return hub+swivel(tilt(p-hub),vec3(0),uArm.x);
  }
  if(uGroup==6)return swivel(p,vec3(2.28,-1.37,0.),uLevers.x);
  if(uGroup==7)return swivel(p,vec3(-2.36,-.08,0.),uLevers.y);
  if(uGroup==5)return p+vec3(${sleeveMotion.join(',')})*uSleeveLift;
  return p;
}
vec3 modelPosition(vec3 p) {
  vec3 q=articulate(p);
  // Clock hands, apartment and sleeve are already in world space.
  if(uGroup==4||uGroup==5||(uGroup>=8&&uGroup<=10))return q;
  return q*${PLAYER}+vec3(${DESK_X},${DESK_Y},${DESK_Z});
}
`;
const meshVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aAo;
layout(location=3) in vec2 aUV;
uniform mat4 uCamera;
uniform mat4 uLight;
${transform}
${clothShader}
uniform bool uFixture;
uniform float uTune;
out vec3 wpos;
out vec3 mpos;
out vec3 normal;
out vec3 shadowPos;
out float ao;
out vec2 surfaceUV;
void main(){
  mpos=aPosition/uScale;
  wpos=modelPosition(mpos);if(uCloth!=0)wpos=drape(wpos);
  normal=uGroup>=8?uShaft*aNormal:aNormal;
  if(uFixture){wpos=uPin+uShaft*(wpos-uPin);normal=uShaft*normal;wpos.y+=uTune;}
  if(uGroup==1)normal=swivel(aNormal,vec3(0),uRotor);
  if(uGroup==2)normal=swivel(tilt(aNormal),vec3(0),uArm.x);
  if(uGroup==6||uGroup==7)normal=swivel(aNormal,vec3(0),uGroup==6?uLevers.x:uLevers.y);
  shadowPos=(uLight*vec4(wpos,1)).xyz*.5+.5;
  ao=aAo;surfaceUV=aUV;
  gl_Position=uCamera*vec4(wpos,1);
}`;
const depthVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
uniform mat4 uCamera;
${transform}
void main(){ gl_Position=uCamera*vec4(modelPosition(aPosition/uScale),1.); }`;
const depthFragment=`#version 300 es
precision highp float;
void main(){}`;

const meshFragment=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 wpos;
in vec3 mpos;
in vec3 normal;
in vec3 shadowPos;
in float ao;
in vec2 surfaceUV;
uniform vec3 uEye;
uniform vec3 uColor;
uniform vec3 uCameraPosition;
uniform int uPerspective;
uniform int uCafe;
uniform highp int uGroup;
uniform int uRoomClass;
uniform int uFinish;
uniform vec2 uArm;
${probeShader}
${glazingShader}
${bounceShader}
${detailShader}
${roomDetailShader}
${sunShader}
uniform bool uLive;
uniform vec3 uLights;
uniform highp int uFeature;
uniform highp int uCloth;
uniform sampler2D uDiffuseRoom;
uniform bool uCanMix;
uniform bool uAfterhours;
uniform bool uSunlit;
uniform vec3 uPigment;
uniform vec3 uGrooveWindow, uGrooveLamp, uGroovePendant;
uniform int uBaseTexture;
uniform float uScreenProgress;
uniform vec3 uEmission;
uniform sampler2D uPaint;
uniform sampler2D uRoomLight;
uniform vec4 uProjection;
uniform vec3 uSun;
uniform float uMetal;
uniform float uRough;
uniform int uType;
uniform int uArt;
uniform sampler2D uPaper;
uniform sampler2D uShadow;
uniform float uTexel;
uniform float uLabelRadius;
out vec4 outColor;
const float PI=3.14159265;
float hash(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p) {
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec3 displayColor(vec3 c){
  c=max(vec3(0),c);
  // A filmic shoulder holds detail in polished brass while dark lacquer remains saturated.
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  return pow(c,vec3(1./2.2));
}
float shadow(vec3 n,float spread){
  if(any(lessThan(shadowPos,vec3(.001)))||any(greaterThan(shadowPos,vec3(.999))))return 1.;
  float bias=.00025+.00085*(1.-max(0.,dot(n,uSun)));
  float receiver=shadowPos.z-bias;
  float sum=0.;
  for(int i=0;i<16;i++){
    float f=float(i)+.5;
    float theta=f*2.39996323;
    vec2 q=vec2(cos(theta),sin(theta))*sqrt(f/16.)*uTexel*spread;
    sum+=step(receiver,texture(uShadow,shadowPos.xy+q).r);
  }
  return sum/16.;
}
float softPanel(vec3 r,vec3 front,vec3 top,vec2 aperture,float rough) {
  vec3 f=normalize(front);float d=dot(r,f);
  if(d<.03)return 0.;
  vec3 t=normalize(cross(top,f));vec3 b=cross(f,t);
  vec2 uv=abs(vec2(dot(r,t),dot(r,b)))/d-aperture;
  float edge=max(uv.x,uv.y), softness=.03+rough*rough*2.4;
  return (1.-smoothstep(-softness,softness,edge))*smoothstep(.03,.20,d);
}
vec3 room(vec3 r,float rough){
  // Cool window reflections and warm pools cast by the café pendants.
  float sky=smoothstep(-.35,.9,r.z);
  if(uAfterhours){
    vec3 reflection=mix(vec3(.066,.027,.014),vec3(.063,.085,.139),sky);
    reflection+=vec3(.27,.40,.68)*softPanel(r,vec3(-.78,-.57,.95),vec3(0,0,1),vec2(.62,.72),rough);
    reflection+=vec3(1.95,1.05,.49)*softPanel(r,vec3(.85,.63,.58),vec3(0,0,1),vec2(.19,.60),rough);
    reflection+=vec3(1.55,.69,.29)*softPanel(r,vec3(-.52,.90,.35),vec3(0,0,1),vec2(.34,.27),rough);
    vec3 counterLamp=normalize(vec3(${listeningLight.join(",")})-wpos);
    reflection+=vec3(2.10,1.48,.93)*softPanel(r,counterLamp,vec3(0,0,1),vec2(.39,.36),rough);
    return reflection;
  }
  vec3 e=mix(vec3(.135,.075,.035),vec3(.205,.235,.265),sky);
  e+=vec3(.72,.84,1.)*1.67*softPanel(r,vec3(-.78,-.57,.95),vec3(0,0,1),vec2(.69,.77),rough);
  e+=vec3(1.,.68,.34)*1.92*softPanel(r,vec3(.85,.63,.58),vec3(0,0,1),vec2(.23,.88),rough);
  e+=vec3(1.,.71,.42)*1.24*softPanel(r,vec3(-.52,.90,.35),vec3(0,0,1),vec2(.47,.35),rough);
  float flag=softPanel(r,vec3(.91,-.43,.17),vec3(0,0,1),vec2(.20,.40),rough)*.69;
  return e*(1.-flag);
}
float timber(vec3 p,vec3 n){
  // Channel cut and long vessels follow the board continuously across beveled mouldings.
  float side=smoothstep(.55,.85,abs(n.x));
  float length=mix(p.x,p.y,side),crossboard=mix(p.y,p.x,side);
  float crown=noise3(vec3(length*.39,crossboard*.8,p.z*.75));
  float grain=11.*p.z+4.1*crossboard+1.2*crown+.24*sin(length*1.25+p.z);
  float ring=pow(.5+.5*sin(grain*6.28+1.1*sin(grain*1.7)),4.);
  float vessel=noise3(vec3(length*1.6,crossboard*34.,p.z*51.));
  float med=noise3(vec3(length*.54,crossboard*7.,p.z*9.));
  float damp=1.-smoothstep(.15,.67,fwidth(grain));
  float flame=noise3(vec3(length*.64,crossboard*4.7,p.z*6.4)+vec3(0,crown*1.8,0));
  float grainRipple=.5+.5*sin(grain*11.3+.85*sin(length*2.3+grain*.56));
  return .61+.31*med+.25*(vessel-.5)-(.18*ring-.035)*damp+.12*crown+.17*flame+.055*grainRipple*damp;
}
void main(){
  if(uBaseTexture==3){
    vec3 pixel=texture(uPaint,surfaceUV).rgb;
    vec2 p=vec2(surfaceUV.x,1.-surfaceUV.y);
    if(p.y>=${bar.top}&&p.y<${bar.bottom}&&p.x>=${bar.left}&&p.x<${bar.left}+uScreenProgress*${bar.right-bar.left})
      pixel=vec3(255,186,119)/255.;
    outColor=vec4(pixel,1.);
    return;
  }
  float micro=finishHeight(mpos*(uCafe==1?1.:${PLAYER}));
  // The cut fibres scatter more light across the board than along it.
  bool wood=uSurfaceType==2||uSurfaceType==5||uSurfaceType==8;
  float along=uSurfaceType==5?uEye.z:uSurfaceType==8?uEye.y:uEye.x;
  float amplitude=wood?.36-.16*along*along:uSurfaceType==4?.26:uSurfaceType==6?.13:uSurfaceType==3?.025:.135;
  float reliefDepth=wood?.00085:uSurfaceType==4?.0012:uSurfaceType==7?.00034:.00019;
  float textureGain=1.+micro*amplitude;
  float textureRoughness=-micro*(wood?.19:uSurfaceType==3?.028:.129);
  if(uCloth!=0){
    vec4 fiber=uBaseTexture==1?texture(uPaint,surfaceUV):vec4(.71,.43,.19,1.);
    if(fiber.a<.06)discard;
    bool lace=uCloth==1;
    float fold=abs(normalize(normal).y);
    float gain=(lace?.86+.14*fold:.44+.5*fold)*(.66+.34*ao);
    gain*=uSunlit?.89+.11*daylight(wpos):1.;
    vec3 light=uAfterhours?(lace?vec3(.62,.57,.53):vec3(.66,.49,.39)):uSunlit?vec3(1.,.98,.967):vec3(.85,.76,.675);
    if(uCloth==2)light*=sqrt(uColor);
    light*=mix(vec3(1.),vec3(1.09,.835,.61),uAir.w*uAir.z);
    light*=mix(vec3(1.),vec3(.82,.88,.945),uAir.y);
    // Velvet catches the window along the fold. Keep the lace holes clear.
    float nap=pow(1.-abs(dot(normalize(normal),normalize(uCameraPosition-wpos))),3.);
    vec3 silk=lace?vec3(0.):vec3(.105,.068,.093)*nap;
    outColor=vec4((fiber.rgb*gain*textureGain+silk)*light,lace?fiber.a*.88:1.);
    return;
  }
  if(!uLive&&((uGroup==4&&uPerspective==1)||uGroup==0||uGroup==3)&&uProjection.x>0.){
    vec2 st=(gl_FragCoord.xy*uProjection.xy-.5)*uProjection.zw+.5;
    if(any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.))))discard;
    vec4 lit=texture(uRoomLight,st,-.42);
    if(lit.a<.025)discard;
    if(uCanMix)lit=mix(texture(uDiffuseRoom,st,-.42),lit,daylight(wpos));
    if(uFeature!=1&&uLights.y<.5)lit.rgb*=uSunlit?vec3(.86,.85,.85):vec3(.69,.66,.64);
    if(uPerspective==1&&!uAfterhours)lit.rgb*=mix(vec3(1),vec3(.82,.88,.945),uAir.y);
    float bright=smoothstep(.72,1.,max(lit.r,max(lit.g,lit.b)));
    lit.rgb*=1.+.69*amplitude*(micro-bright*abs(micro));
    // Retain the photographed exposure of the Cycles pass. A thin
    // specular layer adds a view response without lighting the scene twice.
    if(uHasProbe&&uFinish>0){
      vec3 view=uPerspective==1?normalize(uCameraPosition-wpos):uEye;
      vec3 N=relief(wpos,normalize(normal),micro,reliefDepth);
      float rim=pow(1.-min(1.,abs(dot(N,view))),5.);
      vec3 shine=probe(wpos,reflect(-view,N),clamp(uRough+textureRoughness,.08,.92));
      float amount=(uFinish==1?.17:(uFinish==2?.048:.105))+.21*rim;
      lit.rgb+=amount*(1.-lit.rgb)*shine*shine*ao;
      if(uFinish==1)lit.rgb+=fixtureGlint(wpos,reflect(-view,N))*vec3(.24,.15,.075)*ao;
    }
    outColor=lit;
    return;
  }
  vec3 n=normalize(normal);
  if(!gl_FrontFacing)n=-n;
  vec3 albedo=uColor;float rough=clamp(uRough,.045,.95);
  float metal=uMetal;
  if(uBaseTexture==1){
    vec4 texel=texture(uPaint,surfaceUV);
    if(uRoomClass==7&&texel.a<.42)discard;
    albedo*=pow(max(texel.rgb,vec3(.001)),vec3(2.2));
    if(uFinish==2||uFinish==1){
      float grain=dot(texel.rgb,vec3(.25,.65,.1));
      rough=clamp(rough+.13*(.5-grain),.15,.88);
      vec3 tangent=cross(dFdy(wpos),n),bitangent=cross(n,dFdx(wpos));
      float det=dot(dFdx(wpos),tangent);
      vec3 slope=dFdx(grain)*tangent+dFdy(grain)*bitangent;
      n=normalize(n-sign(det)*slope*min(.0025/max(abs(det),.0000001),.085/max(length(slope),.00001)));
    }
  }
  if(uSurfaceType!=0){
    n=relief(wpos,n,micro,reliefDepth);
    albedo*=textureGain;
    rough=clamp(rough+textureRoughness,.065,.97);
  }
  if(uType==1){albedo*=timber(mpos,n);rough=clamp(rough,.24,.56);}
  if(uType==2){ // Brass retains tooling, patina and broad mirror reflections.
    float stain=noise3(mpos*2.3)*.7+noise3(mpos*10.6)*.3;
    albedo*=.88+.21*stain;rough=clamp(rough+.045*(stain-.5),.10,.62);
  }
  if(uType==3)rough=clamp(rough,.105,.37);
  if(uType==4){
    vec2 q=mpos.xy-vec2(${localSpindle.slice(0,2).join(",")});
    float rad=length(q);
    float aa=max(.001,length(vec2(dFdx(rad),dFdy(rad))));
    // Sample in the same unturned coordinates as the label. See the felt
    // through one layer of resin only, even where the underside is visible.
    bool mapped=uBaseTexture==2;
    vec4 resin=vec4(0.);
    if(mapped){
      resin=texture(uPaint,q/${2*discRadius/PLAYER}+.5);
      if(!gl_FrontFacing)discard;
    }
    metal=.17;rough=.23;
    if(abs(n.z)>.80||mapped){
      // The land positions follow the master. Each octave fades before its pitch
      // reaches two pixels so distant grooves and grazing views don't shimmer.
      float lands=min(min(abs(.856-rad),abs(.934-rad)),min(abs(1.116-rad),abs(1.286-rad)));
      lands=min(lands,min(abs(1.558-rad),abs(1.735-rad)));
      float gap=clamp(.5+(.006-lands)/aa,0.,1.)*min(1.,.012/aa);
      float music=clamp(.5+min(rad-.755,1.846-rad)/aa,0.,1.)*(1.-gap);
      float score=min(min(abs(.652-rad),abs(.755-rad)),min(abs(1.846-rad),abs(1.883-rad)));
      score=min(score,abs(.006-lands));
      float glint=max(0.,1.-score/(.002+aa))*(.003/(.003+aa));
      vec3 filtered=clamp((.54-vec3(30.,54.,115.)*aa)*4.,0.,1.);
      float rings=filtered.x*.092*sin(rad*185.+1.6*sin(rad*35.))
                 +filtered.y*.19*sin(rad*339.+1.3*sin(rad*39.))
                 +filtered.z*.24*cos(rad*722.+.8*sin(rad*87.));
      // World-space window and lamp reflections. Use local coordinates only
      // for effects that actually rotate with the platter.
      vec2 radial=normalize(wpos.xy-vec2(${spindle.slice(0,2).join(",")}));
      vec2 tangent=vec2(radial.y,-radial.x);
      float s=dot(tangent,uGrooveWindow.xy),c=dot(radial,uGrooveWindow.xy);
      float side=s-.153,desk=dot(tangent,uGrooveLamp.xy),ceiling=dot(tangent,uGroovePendant.xy);
      // Suppress sub-pixel streaks as the disc tilts away from the eye.
      vec2 dx=dFdx(radial),dy=dFdy(radial);
      float blur=.25*(dot(dx,dx)+dot(dy,dy));
      float lobe=1./(1.+9.*(s*s+blur));
      float pane=(.91+.18*c)*(35.*lobe*lobe+56./(1.+255.*(s*s+blur))+24./(1.+880.*(side*side+blur)));
      // Groove depth follows the cut. The off-axis window stays still
      // while the faint lacquer marks travel with the pressing.
      float cut=fibres(vec2(.23,rad*.86)).b;
      float scuff=fibres(q*vec2(.55,.78)).g;
      rings+=.22*cut;
      float play=(.19+.81*music)*(1.+music*rings+.16*scuff);
      float edge=glint*(35.+pane)+clamp(.5+(.012-abs(rad-1.883))/aa,0.,1.)*(8.+52.*lobe);
      float cool=(pane*play+edge)*uGrooveWindow.z;
      float amber=uGrooveLamp.z*(10.+35.*play)/(1.+67.*(desk*desk+blur));
      float overhead=uGroovePendant.z*(8.+30.*play)/(1.+18.*(ceiling*ceiling+blur));
      float matte=9.+music*(8.+13.*rings)+4.*lobe*uGrooveWindow.z;
      float theta=atan(q.y,q.x);
      float spiral=max(0.,sin(theta+145.*rad))*(6.+pane*.17*uGrooveWindow.z)*clamp((.025-aa)*60.,0.,1.);
      if(rad>.652&&rad<.755)matte+=spiral*min(1.,spiral/9.);
      vec3 shellac=(vec3(matte,matte,matte+2.)+cool*mix(vec3(.94,1.,1.07),vec3(1.29,.89,.54),uAir.w*uAir.z)
                    +amber*vec3(1.14,.88,.62)+overhead*vec3(1.,.96,.89))/255.;
      float light=uAfterhours?.82:(uSunlit?1.1:1.);
      shellac*=light;
      float transmission=0.;
      if(mapped){
        // The tint is premultiplied. Lacquer and reflections remain visible
        // across clear sections, with more absorption at the rolled edge.
        float bevel=smoothstep(1.885,1.907,rad);
        float gain=(.74+music*(.055+.14*rings))*(1.-.39*bevel);
        shellac+=resin.rgb*light*gain*(1.-.6*shellac);
        transmission=(1.-resin.a)*(.89-.38*bevel);
      }else if(uPigment.r>0.){
        float arc=sin(theta*3.+rad*5.+.42*sin(rad*9.));
        float vein=sin(theta*9.+rad*11.+sin(rad*13.));
        float ripple=arc*.36+vein*.22;
        shellac+=uPigment*(uAfterhours?.75:(uSunlit?1.13:1.))*(.53+.216*ripple+.173*max(0.,1.-abs(ripple+.16)*10.));
      }
      vec3 eye=uPerspective==1?normalize(uCameraPosition-wpos):uEye;
      if(uHasProbe){
        vec3 gloss=probe(wpos,reflect(-eye,n),.13+.14*music);
        shellac+=gloss*gloss*(.13+.44*pow(1.-min(1.,abs(dot(n,eye))),4.))*(1.-shellac);
      }
      vec2 pickup=vec2(1.74-.17*cos(uArm.x)+2.42*sin(uArm.x),1.35-.17*sin(uArm.x)-2.42*cos(uArm.x));
      vec2 delta=(wpos.xy-vec2(${DESK_X},${DESK_Y}))/${PLAYER}-pickup;
      float radius=.41+1.35*uArm.y;
      float contact=1.-.43*exp(-dot(delta,delta)/(radius*radius)-6.*uArm.y);
      shellac*=contact;
      shellac*=mix(.57,1.,ao)*mix(.72,1.,shadow(n,2.5));
      outColor=vec4(shellac,1.-transmission*contact);return;
    }
  }
  if(uType==8){
    vec2 uv=(mpos.xy-vec2(${localSpindle.slice(0,2).join(",")}))/(2.*uLabelRadius)+.5;
    if(uArt==1){albedo=pow(texture(uPaper,uv).rgb,vec3(2.2));}
    else {albedo=vec3(.54,.40,.19);}
    float r=length(uv-.5);
    float imprint=(1.-smoothstep(.002,.008,abs(r-.181)));
    albedo*=(1.-imprint*.085)*(1.+.145*fibres(uv*1.5).a);
    rough=.83;metal=0.;
  }
  if(uType==9){
    float tooth=fibres(surfaceUV*1.65).a;
    albedo=pow(texture(uPaper,surfaceUV).rgb,vec3(2.2))*(1.+.12*tooth);
    rough=.79-.10*tooth;metal=0.;
  }
  vec3 v=uPerspective==1?normalize(uCameraPosition-wpos):uEye,r=reflect(-v,n);
  if(uRoomClass==8){
    vec3 pane=uHasProbe?probe(wpos,r,.105):vec3(0.);
    float gain=(.29+.34*pow(1.-min(1.,abs(dot(v,n))),4.))*uGlazing.w;
    outColor=vec4((vec3(5,7,10)+fixtureGlint(wpos,r)*vec3(92,66,42))/255.+gain*pane,1.);
    return;
  }
  float nv=clamp(dot(n,v),.001,1.),nl=max(0.,dot(n,uSun));
  float shade=shadow(n,uCafe==1?6.0:2.6);
  vec3 diffuseLight=mix(vec3(.215,.163,.131),vec3(.52,.51,.51),clamp(n.z*.5+.5,0.,1.));
  diffuseLight+=vec3(1.15,.885,.648)*nl*shade;
  vec3 practical=vec3(0);
  for(int i=0;i<4;i++){
    vec3 lamp=i==3?vec3(${bedroomLight.join(",")}):i==0?vec3(${pendant.join(",")}):(i==1?vec3(${tableLamp.join(",")}):vec3(${listeningLight.join(",")}));
    vec3 ray=lamp-wpos;
    float d2=max(.3,dot(ray,ray));
    float ndl=max(0.,dot(n,ray*inversesqrt(d2)));
    practical+=(i==1?uLights.x:uLights.y)*(i==1?vec3(1.,.48,.17):vec3(1.,.62,.31))*ndl*(i==3?50.:i==2?10.:(i==1?14.:18.))/(1.2+d2);
  }
  diffuseLight+=practical;
  if(uCafe==1){
    // Close surfaces receive reflected light from the amber globes; the rest of
    // the room stays dusky enough for the instrument to remain the focal point.
    vec3 ambientRoom=mix(vec3(.13,.092,.063),vec3(.275,.233,.202),.5+.5*n.z);
    float window=max(0.,dot(n,normalize(vec3(-.79,.47,.40))));
    vec2 offset=wpos.xy-vec2(${listeningPool.join(",")});
    float pool=.29+1.8*exp(-.024*dot(offset,offset));
    diffuseLight=ambientRoom+vec3(.42,.48,.58)*window+practical*1.7+vec3(.48,.36,.23)*pool*nl*shade;
    if(!uHasBounce&&abs(wpos.z-(${DESK_Z}))<.06){
      vec2 edge=abs((wpos.xy-vec2(${DESK_X},${DESK_Y}))/${PLAYER}-vec2(0,.03))-vec2(2.44,1.87);
      float dist=length(max(edge,vec2(0)))+min(max(edge.x,edge.y),0.);
      diffuseLight*=1.-.32*exp(-max(0.,dist)*2.7);
    }
  }
  if(uAfterhours){
    vec3 toLamp=vec3(${listeningLight.join(",")})-wpos;
    float lampDistance2=max(dot(toLamp,toLamp),.05);
    vec3 lampRay=toLamp*inversesqrt(lampDistance2);
    float beam=smoothstep(.66,.94,dot(lampRay,normalize(vec3(-4.,-4.,8.05))));
    float counterLight=beam*max(0.,dot(n,lampRay))*76./(6.+lampDistance2)*shade;
    float window=max(0.,dot(n,normalize(vec3(-.79,.47,.40))));
    vec3 ambientRoom=mix(vec3(.058,.044,.058),vec3(.127,.109,.118),.5+.5*n.z);
    diffuseLight=ambientRoom+vec3(.056,.094,.181)*window+practical*2.05+vec3(1.13,.84,.58)*counterLight;
    if(uCafe==1){
      if(uRoomClass==1)diffuseLight=vec3(.068,.108,.208)*(.70+.30*window);
      else if(uRoomClass==2)diffuseLight=vec3(.21,.21,.26);
      else{
        if(!uHasBounce&&abs(wpos.z-(${DESK_Z}))<.06){
          vec2 edge=abs((wpos.xy-vec2(${DESK_X},${DESK_Y}))/${PLAYER}-vec2(0,.03))-vec2(2.44,1.87);
          float d=length(max(edge,vec2(0)))+min(max(edge.x,edge.y),0.);
          diffuseLight*=1.-.30*exp(-max(0.,d)*2.7);
        }
      }
    }
  }
  if(uCafe==1&&abs(wpos.z-(${DESK_Z}))<.012&&n.z>.96){
    // Reflected lampshade in the lacquer. Reflect the eye ray up to the shade plane.
    vec2 delta=wpos.xy+r.xy*${4.32*FURNITURE}/max(.06,r.z)-vec2(${tableLamp.slice(0,2).join(',')});
    float glint=exp(-dot(delta,delta)*.19);
    diffuseLight+=vec3(.89,.38,.103)*glint*uLights.x;
  }
  if(uPerspective==1&&!uAfterhours){
    diffuseLight*=mix(vec3(1),vec3(.68,.78,.9),uAir.y);
    if(uSunlit){
      float beam=daylight(wpos);
      diffuseLight*=.79+.21*beam;
      if(uAir.w>.5){
        diffuseLight*=mix(vec3(1.),vec3(.79,.63,.60),beam);
        diffuseLight+=vec3(2.45,1.08,.32)*nl*beam*windowBeam(wpos)*shade;
      }else if(uCafe==1)diffuseLight+=vec3(.62,.49,.30)*nl*beam*windowBeam(wpos);
    }
  }
  float ambient=uCafe==1?mix(.09,1.,pow(ao,1.55)):mix(.25,1.,pow(ao,.96));
  vec3 f0=mix(vec3(.038),albedo,metal);
  vec3 fres=f0+(max(vec3(1.-rough*.65),f0)-f0)*pow(1.-nv,5.);
  vec3 diffuse=albedo*(1.-metal)*(vec3(1)-fres)*diffuseLight*ambient;
  vec3 env=room(r,rough)*fres*mix(.965,.63,rough)*mix(.29,1.,ao);
  if(uHasProbe&&uFinish>0){
    vec3 bounced=pow(probe(wpos,r,rough),vec3(2.2));
    env=mix(env,bounced*fres*mix(2.35,.86,rough)*mix(.28,1.,ao),uFinish==1?.61:.75);
    if(uFinish==3)env+=bounced*fres*.58;
  }
  // Direct specular in linear light. Limit subpixel glints at low roughness.
  vec3 halfway=normalize(uSun+v+vec3(0.,0.,1.e-6));
  float nh=clamp(dot(n,halfway),0.,1.);
  // Filter narrow specular peaks by normal variation within this pixel.
  vec3 dx=dFdx(n),dy=dFdy(n);
  float variance=min(.12,.21*(dot(dx,dx)+dot(dy,dy)));
  float a2=pow(max(.16,rough),4.)+variance,k=(rough+1.)*(rough+1.)/8.;
  float d=1.+nh*nh*(a2-1.);
  float spec=min(3.,a2*nl/(4.*PI*d*d*mix(k,1.,nv)*mix(k,1.,nl)));
  vec3 F=f0+(1.-f0)*pow(1.-clamp(dot(v,halfway),0.,1.),5.);
  vec3 direct=F*vec3(1.16,1.08,.9)*spec*shade;
  if(uAir.w>.5)direct*=vec3(1.92,1.04,.52)*daylight(wpos)*windowBeam(wpos);
  vec3 emission=uEmission*(uBaseTexture==1?pow(texture(uPaint,surfaceUV).rgb,vec3(2.2)):vec3(1));
  if((uFeature==1&&uLights.x<.5)||(uFeature==2&&uLights.y<.5)||(uFeature==3&&uLights.z<.5))emission*=.012;
  if(uRoomClass==4&&!uAfterhours)emission*=.041;
  if(uRoomClass==6&&!uAfterhours)emission*=.16;
  if(uAfterhours){
    direct*=vec3(.97,.73,.56);
    if(uRoomClass==1){emission*=vec3(.080,.135,.25);env*=.31;direct*=.10;}
    if(uRoomClass==2)emission*=vec3(.92,.75,.68);
    if(uRoomClass==3)emission*=vec3(1.08,.97,.84);
    if(uRoomClass==5)emission*=vec3(.22,.32,.56);
  }
  vec3 radiance=(diffuse+env+direct)*mix(uSunlit?.74:.46,1.,uLights.y)+emission;
  if(uFeature==3&&uLights.z<.5)radiance*=.32;
  if(uCafe==1&&dot(uEmission,vec3(1))<.01)radiance*=mix(.97,.71,smoothstep(8.,25.,distance(wpos,uCameraPosition)));
  if(uFinish==1)radiance+=fixtureGlint(wpos,r)*vec3(1.,.61,.26)*fres*ao*(1.-rough)*1.8;
  vec3 color=displayColor(radiance);
  if(uCafe==1&&uHasBounce&&uRoomClass==0){
    if(uPerspective==1)color*=lightField(wpos);
    color*=contactAt(wpos);
  }
  outColor=vec4(color,1);
}`;

function linkedProgram(gl,vertex,fragment) {
  const shaders=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((type,i)=>{
    const shader=gl.createShader(type);gl.shaderSource(shader,i?fragment:vertex);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const error=new Error(gl.getShaderInfoLog(shader)||'3D shader unavailable');gl.deleteShader(shader);throw error}
    return shader;
  });
  const program=gl.createProgram();for(const shader of shaders)gl.attachShader(program,shader);
  gl.linkProgram(program);for(const shader of shaders)gl.deleteShader(shader);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'3D lighting unavailable');
  const uniforms={};
  const count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<count;i++){
    const {name}=gl.getActiveUniform(program,i);uniforms[name]=gl.getUniformLocation(program,name);
  }
  return {program,uniforms};
}
// A single stream for the listener. Upload only when looking down or holding
// a copy. The room and hand passes supply their own existing depth buffers.
function listenerStream(gl){
  const {program,uniforms}=linkedProgram(gl,`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 rgb;
    layout(location=2) in vec3 weave;
    uniform mat4 camera;
    out vec3 shade,thread;
    void main(){gl_Position=camera*vec4(point,1.);shade=rgb/255.;thread=weave;}`,
    `#version 300 es
    precision highp float;
    in vec3 shade,thread;
    uniform sampler2D uSurface;
    uniform bool contact;
    out vec4 color;
    void main(){
      float fibre=texture(uSurface,thread.xy).a*2.-1.;
      color=contact?vec4(.025,.013,.008,shade.r):vec4(shade*(1.+thread.z*fibre),1.);
    }`);
  const vao=gl.createVertexArray(),vb=gl.createBuffer(),eb=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12);
  }
  gl.bindVertexArray(null);
  return {
    draw(rig,{vertices,indices,shadow},detail){
      gl.useProgram(program);gl.uniformMatrix4fv(uniforms.camera,false,rig.matrix);
      bindDetail(gl,uniforms,detail);gl.uniform1i(uniforms.contact,+!!shadow);
      if(shadow){gl.depthMask(false);gl.enable(gl.BLEND)}
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STREAM_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STREAM_DRAW);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      if(shadow){gl.depthMask(true);gl.disable(gl.BLEND)}
      gl.bindVertexArray(null);
    },
    destroy(){gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(eb);gl.deleteProgram(program)}
  };
}
function family(name) {
  const n=name.toLowerCase();
  if(n.includes('walnut')||n.includes('mahogany')||n.includes('oak'))return 1;
  if(n.includes('brass')||n.includes('bronze')||n.includes('gold'))return 2;
  if(n.includes('nickel')||n.includes('silver')||n.includes('steel'))return 3;
  return /vinyl|shellac/.test(n)?4:0;
}

function textureCanvas(){
  const c=document.createElement('canvas');c.width=c.height=512;
  return c;
}
function blankPaper(c) {
  const g=c.getContext('2d'),w=c.width;
  g.fillStyle='#57252a';g.fillRect(0,0,w,w);
  const grad=g.createRadialGradient(w*.45,w*.40,0,w*.5,w*.5,w*.6);
  grad.addColorStop(0,'#673139');grad.addColorStop(1,'#482026');g.fillStyle=grad;g.fillRect(0,0,w,w);
  for(const [r,c,l] of [[.466,'#ceb88b',.003],[.453,'#ac8b5d',.002],[.180,'#79513e',.003]]){
    g.beginPath();g.arc(w/2,w/2,w*r,0,TAU);g.lineWidth=w*l;g.strokeStyle=c;g.stroke();
  }
  g.fillStyle='#ebd6ab';g.font='italic 62px Georgia,serif';g.textAlign='center';g.fillText('$.pohhu¥',w*.5,w*.375);
}
function drawImageSquare(image,c){
  const w=image.naturalWidth,h=image.naturalHeight,size=Math.min(w,h);
  if(!size)throw new Error('Empty record label');
  const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
  ctx.drawImage(image,(w-size)/2,(h-size)/2,size,size,0,0,c.width,c.height);
}

function paperMesh(gl) {
  const [x,y,z]=localSpindle,pts=[x,y,z],indices=[];
  for(let i=0;i<160;i++){const a=i/160*TAU;pts.push(x+.64*Math.cos(a),y+.64*Math.sin(a),z);indices.push(0,1+i,1+((i+1)%160));}
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.enableVertexAttribArray(0);
  const eb=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao,vb,eb,count:indices.length};
}
function sleeveMesh(gl){
  const vertices=[],indices=[];
  for(const face of sleeveFaces){
    const first=vertices.length/8;
    face.points.forEach((point,i)=>vertices.push(...point,...face.normal,...[[0,0],[1,0],[1,1],[0,1]][i]));
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,24);gl.enableVertexAttribArray(3);
  const eb=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindVertexArray(null);return {vao,vb,eb,count:indices.length};
}
function modelBuffers(gl,meta,bytes){
  const vlen=meta.vertices*12,ilen=meta.indices*4;
  const endAo=vlen+ilen+(meta.ao?meta.vertices:0),uvOffset=Math.ceil(endAo/4)*4;
  const expected=meta.uv?uvOffset+meta.vertices*8:endAo;
  if(!Number.isSafeInteger(expected)||bytes.byteLength!==expected)throw new Error('Invalid scene mesh');
  const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  // Keep the index stream exclusively in the element buffer. The trailing
  // occlusion and UV attributes move up by the same four-byte aligned range.
  gl.bufferData(gl.ARRAY_BUFFER,expected-ilen,gl.STATIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,new Uint8Array(bytes,0,vlen));
  if(expected>vlen+ilen)gl.bufferSubData(gl.ARRAY_BUFFER,vlen,new Uint8Array(bytes,vlen+ilen));
  const eb=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.vertexAttribPointer(0,3,gl.SHORT,false,12,0);gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(1,3,gl.SHORT,true,12,6);gl.enableVertexAttribArray(1);
  if(meta.ao){gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,true,1,vlen);gl.enableVertexAttribArray(2);}
  if(meta.uv){gl.vertexAttribPointer(3,2,gl.FLOAT,false,8,uvOffset-ilen);gl.enableVertexAttribArray(3);}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(bytes,vlen,ilen),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {vao,vb,eb};
}

async function loadGeometry(gl,stem){
  const [meta,bytes]=await Promise.all([
    fetch(new URL(stem+'.json',import.meta.url)).then(r=>{
      if(!r.ok)throw Error('Cannot load the listening room.');
      return r.json();
    }),
    fetchMesh(stem)
  ]);
  if(stem==='cafe-model')meta.draws=screenDraws(meta,bytes);
  const buffers=modelBuffers(gl,meta,bytes);
  const blocksNeedle=makeNeedleOccluder(meta,bytes);
  if(stem==='cafe-model'){
    const p=new Int16Array(bytes,0,meta.vertices*6),indices=new Uint32Array(bytes,meta.vertices*12,meta.indices);
    meta.batches=splitStaticDraws({draws:meta.draws,p,indices},6,meta.scale,6144);
  }
  return {buffers,meta,blocksNeedle};
}
async function loadRoomTextures(gl,materials) {
  const textures=new Map();
  await Promise.all([...new Set(materials.map(m=>m.texture).filter(Boolean))].map(async src=>{
    const image=new Image();image.src=new URL(src,import.meta.url).href;await image.decode();
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    const wrap=/\/(light|switch|record)-/.test(src)?gl.CLAMP_TO_EDGE:gl.REPEAT;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,src.includes("-probe-")?gl.CLAMP_TO_EDGE:wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    const ext=gl.getExtension('EXT_texture_filter_anisotropic');
    if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    textures.set(src,tex);
  }));
  return textures;
}
function printTexture(gl){
  const tex=gl.createTexture();
  if(!tex)return null;
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return tex;
}
export function pressingTexture(gl,source){
  if(!source)return null;
  const previous=gl.getParameter(gl.TEXTURE_BINDING_2D),flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  const premultiplied=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  let tex;
  try{
    tex=printTexture(gl);
    if(!tex)return null;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }catch{
    if(tex)gl.deleteTexture(tex);
    return null;
  }finally{
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiplied);
    gl.bindTexture(gl.TEXTURE_2D,previous);
  }
}
export async function createLiveDeck(container,callbacks={}){
  const cv=document.createElement('canvas');
  const gl=cv.getContext('webgl2',{alpha:true,antialias:true,depth:true,stencil:false,premultipliedAlpha:false,powerPreference:'default'});
  if(!gl)throw new Error('WebGL 2 unavailable');
  let main,depthProgram,instrument,cafe,roomTextures,label,shadowFbo,shadowTex,paper;
  try {
    const load=async src=>(await loadRoomTextures(gl,[{texture:src}])).get(src);
    const lights=presetLighting(load,load,tex=>gl.deleteTexture(tex));
    const room=loadGeometry(gl,'cafe-model');
    const [player,interior,surfaces,exterior,bounceMap]=await Promise.all([
      loadGeometry(gl,'victor-model'),room,
      room.then(scene=>loadRoomTextures(gl,scene.meta.materials)),
      gpuWindow(gl,linkedProgram,callbacks.initialLighting),loadBounce(gl),lights.prepare(callbacks.initialLighting)
    ]);
    instrument=player;cafe=interior;
    for(const m of cafe.meta.materials){m.lightClass=roomLightClass(m.name);m.fabric=fabricKind(m.name)}
    roomTextures=surfaces;
    roomTextures.probes=lights.probes;
    roomTextures.lights=lights;
    roomTextures.bounce=bounceMap;
    if(bounceMap)roomTextures.set('bounce',bounceMap.tex);
    lights.probes.detail=detailTexture(gl);
    roomTextures.set('surface-detail',lights.probes.detail);
    main=linkedProgram(gl,meshVertex,meshFragment);depthProgram=linkedProgram(gl,depthVertex,depthFragment);
    label=paperMesh(gl);
    shadowTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shadowTex);
    const shadowSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,shadowSize,shadowSize);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    shadowFbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowTex,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Shadow buffer unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    paper=printTexture(gl);
    if(!paper)throw new Error('Record label texture unavailable');
    return activate({gl,exterior,cv,container,callbacks,instrument,cafe,roomTextures,label,main,depthProgram,shadowSize,shadowFbo,shadowTex,paper});
  }catch(error){
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    throw error;
  }
}

function activate({gl,exterior,cv,container,callbacks,instrument,cafe,roomTextures,label,main,depthProgram,shadowSize,shadowFbo,shadowTex,paper}){
  const jacket=sleeveMesh(gl);let sleeveLift=0;
  let base=STUDIO,yaw=base.yaw,tilt=base.tilt,target=base.target.slice(),rig;
  let preset='studio',orbit=false,playing=false,cue=0,progress=0,rpm=100/3,pitch=0,pitchEnabled=true;
  let frameNotice=true,suspended=false,holdPhase=false,coverUrl;
  const mechanism=createMechanism(),desk=createDeskMotion();
  let sunlit=false,golden=false,pigment=pressings.black.pigment;
  let track='',selector=-.57,brake=0;
  let angle=0,armAngle=.23,armLift=.019,freshShadow=true;
  let raf=0,last=0,disposed=false,coverSeq=0,drag=null;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let afterhours=false,sun=lightDirection,shadowCamera=camera(playerPoint([0,0,2]),sun,11.5*PLAYER,1);
  let fixtures=initialFixtures;
  const load=async src=>(await loadRoomTextures(gl,[{texture:src}])).get(src);
  const release=t=>gl.deleteTexture(t);
  const screens=createScreens(source=>pressingTexture(gl,source),release);
  function setScreens(value){
    if(disposed)return;
    const change=screens.update(value);
    if(!change)return;
    if(change.wipe){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    }
    frameNotice=true;wake();
  }
  const alternate=lampPlates(load,release);
  const {lighting,closeups,gold}=roomTextures.lights;
  let weather=defaultWeather,air=atmosphere(weather,0),weatherTimer=0;
  function applyLighting(mode){
    golden=roomTextures.probes.golden=mode==='golden';
    sunlit=golden||mode==='sun';
    afterhours=mode==='afterhours';
    sun=golden?normalize(goldenSun):sunlit?normalize([-7.1,19.75,8.15]):afterhours?afterhoursDirection:lightDirection;
    shadowCamera=camera(playerPoint([0,0,2]),sun,11.5*PLAYER,1);freshShadow=true;wake();
  }
  function setLighting(mode){
    exterior.select(mode,()=>applyLighting(mode),roomTextures.lights.prepare(mode)).catch(()=>callbacks.onRenderError?.());
  }
  const paint=textureCanvas();
  let cd=null,lp=null,albumPaper=null,normalPaper=paint,pressing=null;
  function setTurntable(next){
    const player=next?.item.format==='cd'?next:null;
    cd=player;
    if(cd)next=null;
    const changed=lp?.item!==next?.item;
    if(barePlatter(next)!==barePlatter(lp))freshShadow=true;
    lp=next;
    if(changed){
      albumPaper=lp?platterLabel(lp.item,lpPaper):null;
      if(pressing)gl.deleteTexture(pressing);
      pressing=lp?pressingTexture(gl,platterMap(lp.item)):null;
      upload(normalPaper);
    }
    wake();
  }
  function upload(source=paint){
    normalPaper=source;source=albumPaper||source;
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,paper);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.generateMipmap(gl.TEXTURE_2D);wake();
  }
  function useBlank(){blankPaper(paint);upload()}
  const coverSwap=createSleeveSwap(source=>upload(source));
  function setCover(url){
    if(url===coverUrl)return;
    coverUrl=url;const seq=++coverSeq;
    // Keep the displayed texture during the final image decode, too. Only an
    // explicit clear (disconnect/no record) should reveal the blank label.
    if(!url){blankPaper(paint);coverSwap.clear(paint);sleeveLift=0;return;}
    const image=new Image();
    if(/^https?:/i.test(url))image.crossOrigin='anonymous';
    image.onload=()=>{
      if(disposed||seq!==coverSeq)return;
      try{
        const next=textureCanvas();drawImageSquare(image,next);
        coverSwap.queue(next,!reduce.matches);wake();
      }catch{/* Retain the last good texture; the artwork loader owns fallback. */}
    };
    image.src=url;
  }
  let decor={finish:'walnut',hidden:[]},bay=null,walk=null;
  const bayDraw=createBayCache((...args)=>gpuBay(gl,linkedProgram,roomTextures.probes,...args));
  let listener;
  const drawLimb=mesh=>(listener??=listenerStream(gl)).draw(rig,mesh,roomTextures.probes.detail);
  function setRoom(value){decor=value;refreshCamera();wake()}
  function refreshCamera(){
    rig=bayRig(bay,cv.width,cv.height)||walkRig(walk,cv.width,cv.height)||listeningRig(base,yaw,tilt,target,cv.width,cv.height);
  }
  function setBay(next){
    const unseen=bayDraw.unseen(rig,bay,next);
    const changed=bayDraw.update(next);
    if(unseen){bay=next;return}
    if(changed&&bay?.collection){
      // Remove stale pixels even when no render loop is running.
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    }
    bay=next?.enabled?next:null;
    drag=null;frameNotice=true;refreshCamera();wake();
  }
  function view(next,notify=true){
    base=next==='overhead'?RECORD:STUDIO;preset=next==='overhead'?'overhead':'studio';
    target=base.target.slice();yaw=base.yaw;tilt=base.tilt;
    refreshCamera();wake();if(notify)callbacks.onViewChange?.(preset);
  }
  let quality='auto';
  function resize(){
    const width=container.clientWidth,height=container.clientHeight;
    if(!width||!height)return;
    [cv.width,cv.height]=renderSize(width,height,window.devicePixelRatio,false,false,quality);
    refreshCamera();wake();
  }
  function transforms(program,cam){
    const u=program.uniforms;
    gl.useProgram(program.program);
    gl.uniformMatrix4fv(u.uCamera,false,cam.matrix);
    gl.uniform1f(u.uRotor,-angle);gl.uniform2f(u.uArm,armAngle,armLift);gl.uniform2f(u.uLevers,selector,brake);
    gl.uniform1f(u.uSleeveLift,sleeveLift);
  }
  function drawModel(program,shading,scene,isCafe,clothPass=false){
    const {meta,buffers:model}=scene,u=program.uniforms;
    if(shading)gl.uniform1i(u.uCafe,isCafe?1:0);
    gl.bindVertexArray(model.vao);
    gl.uniform1f(u.uScale,meta.scale);
    let previousGroup=-1,previousMaterial=-1,previousScreen;
    const planes=isCafe&&!clothPass?frustum(rig.matrix):null;
    const draws=planes?meta.batches:meta.draws;
    for(let i=0;i<draws.length;i++){
      const draw=draws[i];
      if(isCafe&&!!meta.materials[draw.material].fabric!==clothPass)continue;
      if(draw.ceilingFixture&&!rig.perspective)continue;
      if(planes&&draw.x0!==undefined&&offscreen(draw,planes))continue;
      if(draw.layer&&decor.hidden.includes(draw.layer))continue;
      // The source's hairline rings are subpixel at this scale. Use the filtered
      // radial bands in the shellac shader rather than overlapping coplanar faces.
      if(meta.materials[draw.material].name.toLowerCase().includes('blank groove bands'))continue;
      if(!isCafe&&barePlatter(lp)&&draw.group===1&&family(meta.materials[draw.material].name)===4)continue;
      if(draw.fixture==='tuner'&&fixtures.station<0)continue;
      if(shading){
        const tag=draw.fixture,pose=fixturePose(tag,fixtures);
        gl.uniform1i(u.uFixture,pose?1:0);
        gl.uniform1i(u.uLive,liveSurface(tag,fixtures,pose)?1:0);
        gl.uniform1i(u.uFeature,tag==='lamp'?1:tag==='ceiling'?2:tag==='dial'?3:0);
        if(pose){
          gl.uniform1f(u.uTune,pose.shift||0);
          gl.uniformMatrix3fv(u.uShaft,false,pose.m);gl.uniform3fv(u.uPin,pose.pin);
        }
      }
      if(draw.group!==previousGroup){
        gl.uniform1i(u.uGroup,draw.group);previousGroup=draw.group;
        const part=desk.poses[draw.group];
        if(part){gl.uniformMatrix3fv(u.uShaft,false,part.m);gl.uniform3fv(u.uPin,part.pin)}
      }
      if(shading&&(draw.material!==previousMaterial||draw.screen!==previousScreen)){
        const m=isCafe?roomMaterial(meta.materials[draw.material],decor.finish):meta.materials[draw.material];
        const finish=materialClass(m.name);
        gl.uniform1i(u.uSurfaceType,surfaceType(m.name,finish));
        gl.uniform1i(u.uFinish,finish);gl.uniform1i(u.uCloth,m.fabric||0);
        gl.uniform1i(u.uType,isCafe?0:family(m.name));gl.uniform3fv(u.uColor,m.color);
        gl.uniform1i(u.uRoomClass,m.lightClass||0);
        gl.uniform3fv(u.uEmission,m.emission||[0,0,0]);
        const display=draw.screen&&screens.texture(draw.screen);
        const texture=display||(isCafe&&m.texture&&roomTextures.get(m.texture));
        gl.uniform1i(u.uBaseTexture,display?3:texture?1:0);
        if(texture){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texture);}
        gl.uniform1f(u.uMetal,m.metallic);gl.uniform1f(u.uRough,m.roughness);
        previousMaterial=draw.material;previousScreen=draw.screen;
      }
      // Adjacent visible blocks of the same serialized draw cost one call.
      let count=draw.count;
      if(planes&&draw.x0!==undefined)while(i+1<draws.length){
        const next=draws[i+1];
        if(next.source!==draw.source||offscreen(next,planes))break;
        i++;count+=next.count;
      }
      // The felt has already been drawn. Only the record uses premultiplied
      // blending, retaining its depth for the paper and the tonearm.
      const mapped=pressing&&shading&&!isCafe&&draw.group===1&&family(meta.materials[draw.material].name)===4;
      if(mapped){
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,pressing);
        gl.uniform1i(u.uBaseTexture,2);gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,draw.start*4);
      if(mapped){
        gl.disable(gl.BLEND);gl.uniform1i(u.uBaseTexture,0);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.bindTexture(gl.TEXTURE_2D,paper);gl.activeTexture(gl.TEXTURE0);
      }
    }
  }
  function drawSimple(mesh,type,group){
    const u=main.uniforms;
    gl.bindVertexArray(mesh.vao);gl.vertexAttrib3f(1,0,0,1);gl.vertexAttrib1f(2,1);
    gl.uniform1i(u.uCafe,0);gl.uniform1i(u.uBaseTexture,0);gl.uniform3f(u.uEmission,0,0,0);
    gl.uniform1i(u.uFixture,0);gl.uniform1i(u.uLive,0);gl.uniform1i(u.uFeature,0);
    gl.uniform1i(u.uSurfaceType,0);gl.uniform1i(u.uCloth,0);gl.uniform1i(u.uFinish,0);gl.uniform1i(u.uRoomClass,0);
    gl.uniform1f(u.uScale,1);gl.uniform1i(u.uGroup,group);gl.uniform1i(u.uType,type);
    gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
  }
  function drawSleeve(){
    const u=main.uniforms;gl.bindVertexArray(jacket.vao);gl.vertexAttrib1f(2,.96);
    gl.uniform1i(u.uCafe,0);gl.uniform1i(u.uBaseTexture,0);gl.uniform3f(u.uEmission,0,0,0);
    gl.uniform1i(u.uFixture,0);gl.uniform1i(u.uLive,0);gl.uniform1i(u.uFeature,0);
    gl.uniform1i(u.uSurfaceType,0);gl.uniform1i(u.uCloth,0);gl.uniform1i(u.uFinish,0);gl.uniform1i(u.uRoomClass,0);gl.uniform1f(u.uScale,1);gl.uniform1i(u.uGroup,5);
    gl.uniform1f(u.uMetal,0);gl.uniform1f(u.uRough,.88);gl.uniform3f(u.uColor,.60,.56,.47);
    gl.uniform1i(u.uType,0);gl.drawElements(gl.TRIANGLES,30,gl.UNSIGNED_SHORT,0);
    gl.uniform1i(u.uType,9);gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,60);
  }
  function render(){
    if(freshShadow){
      gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.viewport(0,0,shadowSize,shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,1.8);
      transforms(depthProgram,shadowCamera);drawModel(depthProgram,false,instrument,false);
      gl.disable(gl.POLYGON_OFFSET_FILL);freshShadow=false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,cv.width,cv.height);
    gl.clearColor(.119,.097,.085,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    if(rig.perspective)exterior.draw(rig,air,roomTextures.probes);
    transforms(main,rig);
    const u=main.uniforms;
    screens.begin();
    gl.uniform1f(u.uScreenProgress,screens.progress);
    bindDetail(gl,u,roomTextures.probes.detail);
    bindBounce(gl,u,roomTextures.bounce,receiverMask(decor,bay),paper);
    gl.uniform4fv(u.uGlazing,glazingLight(roomTextures.probes,sunlit,afterhours));
    gpuProbe(gl,u,reflection(roomTextures.probes.room,sunlit,afterhours,golden),false,paper);
    gl.uniformMatrix4fv(u.uLight,false,shadowCamera.matrix);
    gl.uniform1i(u.uPerspective,rig.perspective?1:0);gl.uniform3fv(u.uCameraPosition,rig.eye);
    gl.uniform1i(u.uPaint,2);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,paper);
    gl.uniform3fv(u.uEye,rig.forward);gl.uniform3fv(u.uSun,sun);gl.uniform1i(u.uAfterhours,afterhours?1:0);
    gl.uniform1i(u.uSunlit,sunlit?1:0);gl.uniform3fv(u.uPigment,platterPigment(lp,pigment));
    const grooves=grooveSources(rig,roomTextures.probes,sunlit,afterhours);
    gl.uniform3fv(u.uGrooveWindow,grooves.window);
    gl.uniform3fv(u.uGrooveLamp,grooves.lamp);
    gl.uniform3fv(u.uGroovePendant,grooves.pendant);
    gl.uniform1f(u.uTexel,1/shadowSize);gl.uniform1f(u.uLabelRadius,.64);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.uniform1i(u.uShadow,1);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,paper);gl.uniform1i(u.uPaper,0);gl.uniform1i(u.uArt,1);
    gl.uniform3f(u.uLights,+lampOn(fixtures,sunlit),+fixtures.ceiling,+(fixtures.station>=0));
    const roomView=projectionForRoom(rig,decor);
    const swap=roomView&&alternate.get(fixtures,sunlit,afterhours,wake,golden);
    const diffuse=swap?.cloud||lighting[3];
    const light=swap?.light||(golden?gold.plate(rig.perspective):(rig.perspective?lighting:closeups)[sunlit?2:+afterhours]);
    const projection=light&&!swap?.unavailable&&(!sunlit||!rig.perspective||diffuse)&&(roomView||projectionForRecord(rig));
    gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,diffuse||paper);
    gl.uniform1i(u.uDiffuseRoom,6);
    gl.uniform1i(u.uCanMix,sunlit&&rig.perspective&&projection&&diffuse?1:0);
    gl.uniform2f(u.uSlope,air.sunSlope,air.sunHeight);
    gl.uniform4f(u.uAir,air.time,air.clouds,air.direct,+golden);gl.uniform2f(u.uWind,air.time,air.breeze);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,light||paper);gl.uniform1i(u.uRoomLight,3);
    if(projection)gl.uniform4f(u.uProjection,1/cv.width,1/cv.height,projection.x,projection.y);
    else gl.uniform4f(u.uProjection,0,0,0,0);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(projection)gl.enable(gl.BLEND);
    drawModel(main,true,cafe,true);
    if(!projection)gl.enable(gl.BLEND);
    drawModel(main,true,cafe,true,true);
    gl.disable(gl.BLEND);
    // Keep the independent shadow pass and the sleeve even when the
    // camera cannot see any part of the player.
    if(!offscreen(playerEnvelope,frustum(rig.matrix))){
      drawModel(main,true,instrument,false);
      if(!barePlatter(lp))drawSimple(label,labelType,1);
    }
    if(!bay?.deskId&&!bay?.heldId)drawSleeve();
    gl.bindVertexArray(null);
    if(bayVisible(bay,rig,decor)){
      bayDraw.draw(rig,raisedJacket(lp)?{...bay,raised:true}:bay,decor.hidden.includes('wall unit'),afterhours,sunlit);
    }
    bayDraw.drawPlayer(rig,bay,cd,'both',afterhours,sunlit);
    if(inTransit(lp))bayDraw.drawTransfer(rig,bay,lp,afterhours,sunlit);
    drawListener(rig,bay,false,afterhours,sunlit,golden,drawLimb);
    bayDraw.drawHand(rig,bay,afterhours,sunlit);
    drawListener(rig,bay,true,afterhours,sunlit,golden,drawLimb);
  }
  // The next ambient frame can wait for an overloaded GPU. User input
  // and transport updates always bypass this idle-only back pressure.
  let pending=null;
  function tickWeather(){
    if(disposed||suspended||document.hidden)return;
    if(pending&&gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED){
      weatherTimer=setTimeout(tickWeather,33);
      return;
    }
    wake();
  }
  function frame(now){
    raf=0;if(disposed||suspended||document.hidden||!rig)return;
    air=ventilate(atmosphere(weather,now,reduce.matches,golden),fixtures);
    const probes=roomTextures.probes;
    probes.air=air;probes.lamp=lampOn(fixtures,sunlit);probes.ceiling=fixtures.ceiling;
    roomTextures.bounce?.update(sunlit,afterhours,air,probes.lamp,probes.ceiling);
    const dt=last?Math.min(.22,(now-last)/1000):1/60;last=now;
    const swap=coverSwap.step(now,reduce.matches);sleeveLift=swap.lift;
    const drive=mechanism.step(dt,{...driveState(lp,cd?.position>0?false:playing,track,progress),manual:armInput.angle,rpm,pitch:pitchEnabled?pitch:0,cue,reduced:reduce.matches});
    callbacks.onStylus?.(drive.contact,rpm*(1+(pitchEnabled?pitch/100:0)));
    const wind=desk.step(dt,reduce.matches,playing);
    if(!holdPhase)angle=(angle+drive.turn+wind.turn)%TAU;
    if(wind.changed)freshShadow=true;
    holdPhase=false;
    if(Math.abs(armAngle-drive.arm)>.00025||Math.abs(armLift-drive.lift)>.0002||
       Math.abs(selector-drive.selector)>.001||Math.abs(brake-drive.brake)>.001)freshShadow=true;
    armAngle=drive.arm;armLift=drive.lift;selector=drive.selector;brake=drive.brake;
    // Shelf shaders and textures are created on demand, after deck boot.
    // Send failures through the same recovery path as WebGL context loss.
    rig.stereo=bay?.collection&&bay.focus!==true?callbacks.stereo?.frame(rig,now,reduce.matches):null;
    try{render()}catch(error){
      if(!callbacks.onRenderError)throw error;
      callbacks.onRenderError(error);return;
    }
    if(frameNotice){frameNotice=false;callbacks.onFrame?.(preset)}
    if(swap.active||drive.moving||wind.active||rig.stereo?.moving)wake();
    else{
      last=0;
      const outdoor=rig.perspective&&(!bay?.focus||bay.focus==='walk');
      const ms=outdoor&&sceneDelay(air,!!windowBounds(rig),!decor.hidden.includes('curtain'),sunlit,afterhours,false);
      if(ms){
        pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        weatherTimer=setTimeout(tickWeather,ms);
      }
    }
  }
  function cancelWeather(){
    clearTimeout(weatherTimer);
    if(pending){gl.deleteSync(pending);pending=null}
  }
  function wake(){
    cancelWeather();
    if(!raf&&!disposed&&!suspended&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function onVisibility(){if(!document.hidden){last=0;wake()}}
  const needle=createNeedleInput(cv,callbacks,event=>pickGroove(rig,cv,event,blockedBay),()=>orbit);
  const armInput=createTonearm(callbacks,()=>({
    rig,arm:armAngle,lift:armLift,lp,cd,track,walk,mode:bay?.focus,
    disabled:disposed||suspended||needle.enabled||orbit||!!drag
  }),wake,(from,to)=>
    instrument.blocksNeedle(playerLocal(from),playerLocal(to),0,0,true)||cafe.blocksNeedle(from,to));
  function setOrbitEnabled(value,notify=true){
    armInput.cancel();
    orbit=Boolean(value);drag=null;cv.style.cursor=needle.cursor();
    cv.style.touchAction=orbit?'none':'pan-y';
    if(notify)callbacks.onOrbitChange?.(orbit);
  }
  function setPitch(value,notify=false){
    if(!Number.isFinite(Number(value)))return;
    pitch=clamp(Math.round(Number(value)*10)/10,-8,8);
    wake();if(notify)callbacks.onPitch?.(pitch);
  }
  function onPlane(e,z){
    const b=cv.getBoundingClientRect();
    const hit=planeAt(rig,2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height,DESK_Z+z*PLAYER);
    return hit&&playerLocal(hit);
  }
  function near(pos,x,y,radius){return pos&&Math.hypot(pos[0]-x,pos[1]-y)<=radius}
  function blockedBay(from,to){
    return instrument.blocksNeedle(playerLocal(from),playerLocal(to),armAngle,armLift)||cafe.blocksNeedle(from,to);
  }
  function pointerDown(e){
    if(bay?.focus)return;
    if(!e.isPrimary||e.button!==0)return;
    if(armInput.pointer(e,cv))return;
    const p=onPlane(e,2.04);
    const control=!needle.enabled&&near(p,2.40,-1.37,.29);
    drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false,control,initialPitch:pitch};
    cv.setPointerCapture?.(e.pointerId);if(orbit)cv.style.cursor='grabbing';
  }
  function pointerMove(e){
    if(bay?.focus)return;
    if(!drag){
      if(armInput.hit(e,cv)){cv.style.cursor='grab';return}
      needle.hover(e);
      if(!needle.enabled&&!orbit&&rig)cv.style.cursor=deskHit(rig,cv,e)||fixtureAt(rig,cv,e,decor.hidden,fixtures)||
        (callbacks.onCabinet&&cabinetHit(bay,rig,decor,cv,e))?'pointer':'default';
      return;
    }
    if(e.pointerId!==drag.id)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<(e.pointerType==='touch'?12:6))return;
    if(!drag.moved)needle.leave();drag.moved=true;
    if(drag.control&&pitchEnabled){
      setPitch(drag.initialPitch+(drag.startY-e.clientY)*.1,true);
    }else if(orbit){
      yaw-=(e.clientX-drag.x)*.009;tilt=clamp(tilt+(e.clientY-drag.y)*.008,.14,Math.PI*.5-.004);
      if(preset!=='custom'){preset='custom';callbacks.onViewChange?.('custom')}
      refreshCamera();wake();
    }
    drag.x=e.clientX;drag.y=e.clientY;
  }
  function pointerUp(e){
    if(bay?.focus)return;
    if(!drag||drag.id!==e.pointerId)return;
    const tapped=!drag.moved&&e.type==='pointerup',control=drag.control;drag=null;
    if(cv.hasPointerCapture?.(e.pointerId))cv.releasePointerCapture(e.pointerId);
    cv.style.cursor=needle.cursor();
    if(!tapped||needle.tap(e))return;
    if(control){callbacks.onRpm?.(rpm<40?45:100/3);return}
    const hit=deskHit(rig,cv,e);
    const fixture=hit==='light'?'lamp':!hit&&fixtureAt(rig,cv,e,decor.hidden,fixtures);
    if(fixture&&callbacks.onFixture){callbacks.onFixture(fixture);return}
    if(hit&&callbacks.onDesk){callbacks.onDesk(hit);return}
    const opening=callbacks.onCabinet&&cabinetHit(bay,rig,decor,cv,e,blockedBay);
    if(opening){callbacks.onCabinet(opening.bay);return}
    const p=onPlane(e,localSpindle[2]),b=onPlane(e,2.06);
    if(near(p,localSpindle[0],localSpindle[1],1.9)||near(b,-2.35,-.30,.39))callbacks.onToggle?.();
  }
  function key(e){
    if(bay?.focus)return;
    if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat&&!needle.enabled)callbacks.onToggle?.();return}
    if(e.key==='Home'){e.preventDefault();setOrbitEnabled(false);view('studio');return}
    if(e.shiftKey||!orbit||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();if(e.key==='ArrowLeft')yaw-=.10;if(e.key==='ArrowRight')yaw+=.10;
    if(e.key==='ArrowUp')tilt=clamp(tilt+.075,.14,1.566);if(e.key==='ArrowDown')tilt=clamp(tilt-.075,.14,1.566);
    preset='custom';callbacks.onViewChange?.('custom');refreshCamera();wake();
  }
  function lost(e){e.preventDefault();if(!disposed)callbacks.onRendererLost?.()}
  const events=[['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',pointerUp],['pointercancel',pointerUp],['pointerleave',needle.leave],['keydown',key],['webglcontextlost',lost]];
  for(const [type,fn] of events)cv.addEventListener(type,fn);
  cv.tabIndex=0;cv.setAttribute('role','img');cv.setAttribute('aria-label','Three-dimensional acoustic gramophone. Press space to play or pause. Unlock the view to orbit with drag or arrow keys.');
  cv.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y;outline-offset:-3px;user-select:none';
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  // A newer selection may already be queued. Start with the loaded sky's
  // own lights until its replacement has successfully decoded.
  applyLighting(callbacks.initialLighting);
  container.append(cv);resize();useBlank();
  const ro=new ResizeObserver(resize);ro.observe(container);
  document.addEventListener('visibilitychange',onVisibility);reduce.addEventListener?.('change',wake);
  return {
    wakeStereo(){wake()},
    setQuality(value){quality=value;resize()},
    setFixtures(value){if(fixtures.lamp!==value.lamp)alternate.retry();fixtures=value;wake()},
    setRoom,setBay,setScreens,setWeather(value){weather=value;if(bay?.focus!==true)wake()},
    setTurntable,armPointer:armInput.pointer,armHit:armInput.hit,
    setWalk(pose){walk=pose;drag=null;refreshCamera();wake();},
    getCamera(){return {view:base===RECORD?'overhead':'studio',preset,yaw,tilt,target:target.slice()}},
    setCamera(state){base=state.view==='overhead'?RECORD:STUDIO;preset=state.preset;yaw=state.yaw;tilt=state.tilt;target=state.target.slice();refreshCamera();wake()},
    getSpinAngle(){return angle},
    setSpinAngle(value){
      if(!Number.isFinite(value))return;
      angle=value%TAU;holdPhase=true;frameNotice=true;
      wake();
    },
    setSuspended(value){
      suspended=!!value;
      if(suspended){armInput.cancel();cancelWeather();cancelAnimationFrame(raf);raf=last=0}
      else{frameNotice=true;wake()}
    },
    setCover,setLighting, setPlaying(v){playing=!!v;wake()},
    setRpm(n){if(Number.isFinite(Number(n))&&n>0){rpm=Number(n);wake()}},
    setCue(n){cue=clamp(Number(n)||0,0,1);wake()},
    setPitch,setPitchEnabled(v){pitchEnabled=!!v;wake()},
    setPressing(value){
      pigment=pressings[value]?.pigment||pressings.black.pigment;
      wake();
    },
    setClock(ms){desk.sync(ms);if(rig?.perspective&&bay?.focus!==true)wake()},
    wind(){const started=desk.wind();wake();return started},
    setTrackKey(value){track=value;wake()},
    setProgress(n){const next=clamp(Number(n)||0,0,1);if(next!==progress){progress=next;if(playing)wake()}},
    setNeedleDropEnabled(v){armInput.cancel();drag=null;needle.setEnabled(v)},
    setView:view,resetView(){setOrbitEnabled(false);view('studio')},setOrbitEnabled,
    destroy(){
      if(disposed)return;
      disposed=true;armInput.cancel();cancelWeather();coverSeq++;cancelAnimationFrame(raf);ro.disconnect();
      document.removeEventListener('visibilitychange',onVisibility);reduce.removeEventListener?.('change',wake);
      for(const [t,fn] of events)cv.removeEventListener(t,fn);
      for(const mesh of [instrument.buffers,cafe.buffers,label,jacket]){gl.deleteVertexArray(mesh.vao);gl.deleteBuffer(mesh.vb);gl.deleteBuffer(mesh.eb)}
      for(const tex of roomTextures.values())gl.deleteTexture(tex);
      screens.destroy();
      if(pressing)gl.deleteTexture(pressing);
      gl.deleteFramebuffer(shadowFbo);gl.deleteTexture(shadowTex);gl.deleteTexture(paper);
      listener?.destroy();
      alternate.destroy();roomTextures.lights.destroy();bayDraw.destroy();bay=null;exterior.destroy();gl.deleteProgram(main.program);gl.deleteProgram(depthProgram.program);cv.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  };
}
