// Blender world space, Z up. A panorama for the table and one for the lower
// cabinet, with the same lighting index as the projected Cycles passes.
const origins=[[0,0,.68],[-8.32,-.59,-.84]];
export async function loadProbes(load){
  const pair=await Promise.all(['room','cabinet'].map(area=>Promise.all(
    ['dusk','night','sun'].map(async mode=>{
      try{return await load('cafe-textures/'+area+'-probe-'+mode+'.webp')}
      catch{return null} // A missing reflection must never prevent playback.
    }))));
  return {room:pair[0],cabinet:pair[1]};
}
export function materialClass(name){
  if(/brass|gilt|bronze|gold|iron|metal|nickel|steel|chrome|copper/i.test(name))return 1;
  if(/walnut|parquet|oak|mahogany|rosewood|lacquer|veneer/i.test(name))return 2;
  if(/green glass|patterned glass|reeded glass|radio scale|mica|ceramic|enamel|porcelain/i.test(name))return 3;
  return 0;
}
export function gpuProbe(gl,u,tex,cabinet,fallback){
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tex||fallback);
  gl.uniform1i(u.uProbe,5);gl.uniform1i(u.uHasProbe,tex?1:0);
  gl.uniform3fv(u.uProbeOrigin,origins[+cabinet]);gl.activeTexture(gl.TEXTURE0);
}
export const probeShader=`
uniform highp sampler2D uProbe;
uniform bool uHasProbe;
uniform vec3 uProbeOrigin;
vec3 probe(vec3 p,vec3 r,float rough){
  vec3 lo=vec3(-16.,-19.,-9.26),hi=vec3(16.,18.,14.04);
  vec3 farWall=mix(lo,hi,step(vec3(0.),r));
  vec3 t=abs(farWall-clamp(p,lo,hi))/max(abs(r),vec3(.000001));
  vec3 q=p+min(t.x,min(t.y,t.z))*r-uProbeOrigin;
  vec2 uv=vec2(.5+atan(q.x,abs(q.y)<1e-6?1e-6:q.y)/6.2831853,
               .5+asin(clamp(q.z/max(length(q),1e-5),-1.,1.))/3.14159265);
  return textureLod(uProbe,uv,.75+rough*5.4).rgb;
}
`;
// Box projection corrects parallax when the listener leaves the probe centre.
// Canvas textures have a top-left origin. Wrap the seam but clamp both poles.
function reach(p,d,lo,hi){
  return Math.abs((d<0?lo:hi)-Math.max(lo,Math.min(hi,p)))/Math.max(.000001,Math.abs(d));
}
export function probeSample(levels,x,y,z,rx,ry,rz,rough,cabinet=false){
  if(!levels?.length)return null;
  const t=Math.min(reach(x,rx,-16,16),reach(y,ry,-19,18),reach(z,rz,-9.26,14.04));
  const o=origins[+cabinet];
  x+=t*rx-o[0];y+=t*ry-o[1];z+=t*rz-o[2];
  const {w,h,data}=levels[Math.min(levels.length-1,Math.round(.75+rough*5.4))];
  const u=(.5+Math.atan2(x,y)/(2*Math.PI))*w-.5;
  const v=Math.max(0,Math.min(h-1,(.5-Math.atan2(z,Math.sqrt(x*x+y*y))/Math.PI)*h-.5));
  const i=Math.floor(u),j=Math.floor(v),a=(i+w)%w,b=(a+1)%w,c=j*w,d=Math.min(h-1,j+1)*w;
  const f=u-i,g=v-j;
  let rgb=0;
  for(let k=0;k<24;k+=8){
    const l=(data[c+a]>>k&255)*(1-f)+(data[c+b]>>k&255)*f;
    const r=(data[d+a]>>k&255)*(1-f)+(data[d+b]>>k&255)*f;
    rgb|=Math.round(l*(1-g)+r*g)<<k;
  }
  return rgb;
}
// GGX normal distribution with Schlick-Smith visibility, including N.L.
export function ggx(nv,nl,nh,rough){
  if(nl<=0||nv<=0)return 0;
  const a2=Math.max(.16,rough)**4,k=(rough+1)**2/8;
  const d=1+nh*nh*(a2-1);
  return Math.min(3,a2*nl/(4*Math.PI*d*d*(nv*(1-k)+k)*(nl*(1-k)+k)));
}
export const stock={matte:0,wood:1,paper:2,plastic:3,metal:4,disc:5,glass:6,shadow:7,vinyl:8};

// The software path uses the same part transform and reflection direction.
// Cache the flat world normal once per triangle, including near-plane clips.
const roughness=[1,.44,.59,.17,.31,.075,.075,1,.19];
const coat=[0,.065,.038,.14,.24,.19,0,0,.19];
export function setSurface(m,finish,v,j){
  m.finish=finish;
  m.clear=finish===stock.glass||finish===stock.shadow;
  if(!finish||finish===stock.shadow)return;
  const ax=v[j+8]-v[j],ay=v[j+9]-v[j+1],az=v[j+10]-v[j+2];
  const bx=v[j+16]-v[j],by=v[j+17]-v[j+1],bz=v[j+18]-v[j+2];
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,p=m.pose;
  const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
  m.nx=(p?x*p.right[0]+y*p.up[0]+z*p.normal[0]:x)*inv;
  m.ny=(p?x*p.right[1]+y*p.up[1]+z*p.normal[1]:y)*inv;
  m.nz=(p?x*p.right[2]+y*p.up[2]+z*p.normal[2]:z)*inv;
}
function pack(r,g,b){
  return 0xff000000|Math.min(255,r)|Math.min(255,g)<<8|Math.min(255,b)<<16;
}
function over(bg,r,g,b,a){
  return pack((bg&255)*(1-a)+r*a,(bg>>8&255)*(1-a)+g*a,(bg>>16&255)*(1-a)+b*a);
}
export function shadeStock(m,rig,x,y,invZ,r,g,b,bg){
  const k=m.finish;
  if(k===stock.shadow)return over(bg,10,6,3,r/255*(m.pose?.opacity??1));
  const sx=(x+.5-rig.ox)/rig.focal,sy=(rig.oy-y-.5)/rig.focal;
  const dx=rig.front[0]-sx*rig.right[0]-sy*rig.up[0];
  const dy=rig.front[1]-sx*rig.right[1]-sy*rig.up[1];
  const dz=rig.front[2]-sx*rig.right[2]-sy*rig.up[2];
  const dot=m.nx*dx+m.ny*dy+m.nz*dz;
  const q=1-Math.min(1,Math.abs(dot)/Math.sqrt(dx*dx+dy*dy+dz*dz)),rim=q*q*q*q*q;
  const px=rig.eye[0]-dx/invZ,py=rig.eye[1]-dy/invZ,pz=rig.eye[2]-dz/invZ;
  const rough=roughness[k];
  const light=probeSample(m.probe,px,py,pz,2*dot*m.nx-dx,2*dot*m.ny-dy,2*dot*m.nz-dz,rough,m.cabinet)??0x786e63;
  const lr=light&255,lg=light>>8&255,lb=light>>16&255;
  if(k===stock.glass)return over(bg,lr*.94+10,lg*.985+10,lb+10,.045+.36*rim+.18*(Math.max(lr,lg,lb)/255)**2);
  const a=(coat[k]+(.44-.48*rough)*rim)/65025;
  r+=(255-r)*lr*lr*a;g+=(255-g)*lg*lg*a;b+=(255-b)*lb*lb*a;
  if(k===stock.disc&&m.pose){
    const ang=Math.atan2(py-m.pose.center[1],px-m.pose.center[0])-Math.atan2(dy,dx);
    const phase=ang*10+dz/Math.sqrt(dx*dx+dy*dy+dz*dz)*18;
    const gain=.12*Math.cos(ang+.32)**12;
    r+=(255-r)*gain*(1+Math.cos(phase));
    g+=(255-g)*gain*(1+Math.cos(phase+2.094));
    b+=(255-b)*gain*(1+Math.cos(phase+4.189));
  }
  return pack(r,g,b);
}
