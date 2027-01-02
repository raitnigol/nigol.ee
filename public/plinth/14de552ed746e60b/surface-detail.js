// Independent, seamless height fields. Keep these out of the sRGB artwork
// pipeline. Alpha contains the woven fibre height, not coverage.
const side=512, count=side*side;
const maps=[];
function build(){
  let seed=814167;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/8388608-1;
  const tile=new Uint8ClampedArray(count*4),field=new Float32Array(count);
  const grid=new Float32Array(count);
  // All lattice sizes divide the tile. The lattice and its slope wrap at
  // both edges so the same patch can cover a desk or a turned ferrule.
  function layer(w,h,gain){
    for(let i=0;i<w*h;i++)grid[i]=random()*gain;
    for(let y=0;y<side;y++){
      const sy=y*h/side,r=sy|0,a=r*w,b=((r+1)&(h-1))*w;
      const t=sy-r,f=t*t*(3-2*t);
      for(let x=0,i=y*side;x<side;x++,i++){
        const sx=x*w/side,j=sx|0,k=(j+1)&(w-1),s=sx-j,u=s*s*(3-2*s);
        const l=grid[a+j]+(grid[b+j]-grid[a+j])*f;
        const m=grid[a+k]+(grid[b+k]-grid[a+k])*f;
        field[i]+=l+(m-l)*u;
      }
    }
  }
  layer(4,4,1);layer(8,16,.22);layer(16,32,.06);
  const warp=field.slice();
  field.fill(0);layer(4,32,31);layer(8,128,40);layer(32,256,38);layer(64,512,24);
  for(let i=0;i<count;i++){
    const x=i&511,y=(i>>9)+warp[i]*10,sy=Math.floor(y),t=y-sy;
    const vessel=field[(sy&511)*side+x]*(1-t)+field[((sy+1)&511)*side+x]*t;
    const ring=Math.sin(y*Math.PI/8+warp[i]*1.3),crest=ring>0?ring*ring:0;
    tile[i*4]=136+vessel+14*warp[i]+12*ring-40*crest*crest*crest+random()*11;
  }
  field.fill(0);layer(8,8,26);layer(32,32,36);layer(128,128,27);layer(256,256,22);
  for(let i=0;i<count;i++)tile[i*4+1]=125+field[i]+random()*18;
  field.fill(0);layer(4,128,22);layer(8,512,46);layer(32,512,32);
  for(let i=0;i<count;i++){
    tile[i*4+2]=129+field[i]+random()*11;
    const x=i&511,y=i>>9,over=((x+y)&4)===0;
    const warp=1-Math.abs((x&3)-1.5),weft=1-Math.abs((y&3)-1.5);
    tile[i*4+3]=128+(over?warp:weft)*66+random()*27+field[i]*.32;
  }
  return new Uint8Array(tile.buffer);
}
export function surfaceMap(){return maps[0]??=build()}

function level(l){
  if(l===0)return surfaceMap();
  const src=maps[l-1]||level(l-1),size=side>>l,stride=8*size;
  const dst=new Uint8Array(size*size*4);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++){
    for(let j=2*y*stride+x*8,k=0;k<4;k++,j++)
      dst[i++]=(src[j]+src[j+4]+src[j+stride]+src[j+stride+4]+2)>>2;
  }
  return maps[l]=dst;
}
// Bilinear, repeat, nearest mip. Footprint is the larger UV step per pixel.
export function grainAt(lane,u,v,footprint){
  if(footprint>=.25)return 0;
  const l=footprint<=1/side?0:Math.round(Math.log2(side*footprint));
  const tex=maps[l]||level(l),size=side>>l,mask=size-1;
  const x=u*size-.5,y=v*size-.5,a=Math.floor(x),b=Math.floor(y),f=x-a,g=y-b;
  const i=(a&mask)*4+lane,j=((a+1)&mask)*4+lane,p=(b&mask)*size*4,q=((b+1)&mask)*size*4;
  return (((1-f)*tex[p+i]+f*tex[p+j])*(1-g)+((1-f)*tex[q+i]+f*tex[q+j])*g-128)/128;
}

export function detailTexture(gl){
  const tex=gl.createTexture(),target=gl.TEXTURE_2D;
  gl.bindTexture(target,tex);
  const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(target,0,gl.RGBA8,side,side,0,gl.RGBA,gl.UNSIGNED_BYTE,surfaceMap());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(target);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return tex;
}
export function bindDetail(gl,u,tex){
  gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.uniform1i(u.uSurface,12);gl.activeTexture(gl.TEXTURE0);
}
export const detailShader=`
uniform highp sampler2D uSurface;
vec4 fibres(vec2 uv){return texture(uSurface,uv)*2.-1.;}
// Derivatives put the relief into the tangent plane without extra vertex
// attributes. Bound the slope at silhouettes and tiny bevels.
vec3 relief(vec3 pos,vec3 n,float h,float depth){
  vec3 dx=dFdx(pos),dy=dFdy(pos);
  vec3 t=cross(dy,n),b=cross(n,dx);
  float area=dot(dx,t);
  vec3 grad=dFdx(h)*t+dFdy(h)*b;
  float scale=min(depth/max(abs(area),1e-10),.07/max(length(grad),1e-8));
  return normalize(n-sign(area)*scale*grad);
}
`;

// Map the asset names to the grain direction independently of their BRDF.
export function surfaceType(name,finish){
  if(finish===2)return /vertical|birch/i.test(name)?5:/longitudinal/i.test(name)?8:2;
  if(finish===1)return /brass|bronze|gilt|gold/i.test(name)?7:1;
  if(finish===3)return 3;
  if(/linen|rug|flecked pile|cotton|twill|upholstery|velvet|curtain|lace net|felt|calendula print/i.test(name))return 4;
  if(/wallpaper|plaster|painted window timber/i.test(name))return 6;
  return 0;
}
// Multiply model coordinates by the physical scale before mapping. Use
// continuous projections across bevels, including the mouldings and horn.
export const roomDetailShader=`
uniform int uSurfaceType;
float finishHeight(vec3 p){
  vec2 panel=vec2(p.x+.71*p.y,p.z+.63*p.y);
  if(uSurfaceType==2)return fibres(panel*vec2(.21,.76)).r;
  if(uSurfaceType==5)return fibres(vec2(p.z*.21,(p.x+.85*p.y)*.76)).r;
  if(uSurfaceType==8)return fibres(vec2(p.y*.21,(p.z+.63*p.x)*.76)).r;
  if(uSurfaceType==4||uSurfaceType==6){
    vec4 thread=fibres(panel*(uSurfaceType==4?1.27:.66));
    return thread.a*.87+thread.g*.66;
  }
  if(uSurfaceType==0)return 0.;
  vec4 metal=fibres(panel*vec2(.96,1.56));
  return mix(metal.b,metal.g,uSurfaceType==7?.72:.29);
}
`;
