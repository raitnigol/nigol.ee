// model/bounce.py packs three 40×56×24 RGB fields and two visibility maps.
// Keep the original values and only rebuild the combined volume on light changes.
// No scene texture readback, runtime rays, camera-dependent history or network timers.
import {DESK_X,DESK_Y,DESK_Z} from './bay-anchors.js';
const width=480,height=964,layer=width*112*4;
const clamp=(v,max)=>Math.max(0,Math.min(max,v));

export async function loadBounce(gl){
  try{
    const img=new Image();
    img.src=new URL('./cafe-textures/bounce.webp',import.meta.url).href;
    await img.decode();
    if(img.naturalWidth!==width||img.naturalHeight!==height)return null;
    const c=document.createElement('canvas');c.width=width;c.height=height;
    const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
    const field=bounceField(g.getImageData(0,0,width,height).data,gl);
    c.width=c.height=1;
    return field;
  }catch{return null} // Live direct lighting is usable on its own.
}
export function bounceField(data,gl){
  const rgb=new Uint8Array(layer);
  let tex=null,previous='';
  if(gl){
    tex=gl.createTexture();gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR);
    for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
    const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(data.buffer,data.byteOffset,data.length));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
    gl.activeTexture(gl.TEXTURE0);
  }
  function update(sun,night,air,lamp,ceiling){
    const key=[sun,night,air.clouds,air.golden,air.direct,lamp,ceiling].join('/');
    if(previous===key)return;
    previous=key;
    const gold=air.golden?air.direct:0,day=sun?1-.38*air.clouds:night?.14:.43;
    const sky=[.44+.22*gold,.49-.13*gold,.60-.37*gold],warm=[.36,.293,.228],shade=[.53,.32,.16];
    // Modulate the existing exposure around unity. Leave a fill in sheltered
    // corners, but remove the old even wash across the far end of the room.
    for(let i=0;i<layer;i+=4){
      for(let c=0;c<3;c++){
        const j=i+c;
        const light=.76+(.035*+night)+day*sky[c]*data[j]/255+
          (ceiling*warm[c]*data[j+layer]+lamp*shade[c]*data[j+2*layer])/255;
        rgb[j]=Math.min(243,Math.round(light*160));
      }
      rgb[i+3]=255;
    }
    if(gl){
      gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,tex);
      const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,112,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
      gl.activeTexture(gl.TEXTURE0);
    }
  }
  function bilinear(a,i,x,y){
    return (a[i]*(1-x)+a[i+4]*x)*(1-y)+(a[i+1920]*(1-x)+a[i+1924]*x)*y;
  }
  // Trilinear at mesh vertices on software. Never interpolate across slice edges.
  function tint(colors,k,x,y,z){
    x=clamp((x+15.6)/.98,39);y=clamp(y+37.5,55);z=clamp((z+8.8)/.97,23);
    const a=Math.min(x|0,38),b=Math.min(y|0,54),c=Math.min(z|0,22);
    x-=a;y-=b;z-=c;
    const i=4*(width*(b+(c>=12?56:0))+a+(c%12)*40),j=i+(c===11?56*1920-11*160:160);
    for(let n=0;n<3;n++)colors[k+n]=Math.min(255,colors[k+n]*(bilinear(rgb,i+n,x,y)*(1-z)+bilinear(rgb,j+n,x,y)*z)/160+.5);
  }
  function contact(x,y,z,mask){
    const floor=z<=-9.17;
    // The floor atlas is world-aligned. The upper contact map tracks the desk.
    if(!floor){
      x-=DESK_X;y-=DESK_Y;
      if(Math.abs(z-DESK_Z)>.012||Math.abs(x)>6.4||Math.abs(y)>3.36)return 1;
    }
    const layer=floor?x<0?mask[3]:mask[0]:mask[2];
    const u=clamp(floor?(x+16)*320/39-.5:(x+6.4)*25-.5,319);
    const v=clamp(floor?(y+38)*460/56-.5:(y+3.36)*25-.5,floor?459:167);
    const a=Math.min(u|0,318),b=Math.min(v|0,floor?458:166);
    const i=4*((b+(floor?336:796))*width+a);
    const dark=bilinear(data,i,u-a,v-b)+layer*bilinear(data,i+1,u-a,v-b)+mask[1]*bilinear(data,i+2,u-a,v-b);
    return 1-Math.min(.62,dark*(floor?.62:.54)/255);
  }
  return {tex,update,tint,contact};
}
export function receiverMask(decor,bay){
  const show=name=>+!decor.hidden.includes(name);
  return [show('sofa'),show('wall unit'),show('plant'),+!!bay?.collection];
}
export function bindBounce(gl,u,field,mask,fallback){
  gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,field?.tex||fallback);
  gl.uniform1i(u.uBounce,9);gl.uniform1i(u.uHasBounce,+!!field);
  gl.uniform4fv(u.uReceivers,mask);gl.activeTexture(gl.TEXTURE0);
}
export const bounceShader=`
uniform highp sampler2D uBounce;
uniform bool uHasBounce;
uniform vec4 uReceivers;
vec3 tableAt(vec2 xy){
  return textureLod(uBounce,(xy+.5)/vec2(480.,964.),0.).rgb;
}
vec3 sampleLayer(vec2 p,float z){
  return tableAt(p+vec2(mod(z,12.)*40.,floor(z/12.)*56.));
}
vec3 lightField(vec3 point){
  vec3 p=clamp((point+vec3(15.6,37.5,8.8))/vec3(.98,1.,.97),vec3(0.),vec3(39.,55.,23.));
  return mix(sampleLayer(p.xy,floor(p.z)),sampleLayer(p.xy,ceil(p.z)),fract(p.z))*(255./160.);
}
float contactAt(vec3 p){
  bool ground=p.z<=-9.17;
  if(!ground)p.xy-=vec2(${DESK_X},${DESK_Y});
  if(!ground&&(abs(p.z-(${DESK_Z}))>.012||abs(p.x)>6.4||abs(p.y)>3.36))return 1.;
  vec2 coords=ground?clamp((p.xy+vec2(16.,38.))*vec2(320./39.,460./56.)-.5,vec2(0),vec2(319.,459.))+vec2(0,336):
    clamp((p.xy+vec2(6.4,3.36))*25.-.5,vec2(0),vec2(319.,167.))+vec2(0,796);
  float green=ground?(p.x<0.?uReceivers.w:uReceivers.x):uReceivers.z;
  return 1.-min(.62,dot(tableAt(coords),vec3(1.,green,uReceivers.y))*(ground?.62:.54));
}
`;
