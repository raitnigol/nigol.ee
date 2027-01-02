// Blender Z-up coordinates in model/annelinn.py. The door opens outwards
// against the right jamb. Both renderers, sound and Walk use the same gap.
export const balcony=Object.freeze({
  left:8.5,right:14.95,inside:17.78,outside:18.22,hinge:14.68,
  west:7.8,east:22,north:30
});
export const balconyGlass=Object.freeze({left:9.31,right:14.09,y:18.08,bottom:-1.8,top:10.1});
export function balconyPose(amount){
  const angle=-Math.PI*.5*amount,c=Math.cos(angle),s=Math.sin(angle);
  return {pin:[balcony.hinge,balcony.outside,0],m:[c,s,0,-s,c,0,0,0,1]};
}

// Keep the full swing clear before moving the door. Reserve the same
// quarter circle during animation, including both projecting brass pulls.
export function swingClear(x,y,radius){
  if(y<=indoorEdge-radius)return true;
  if(y<18.7+radius)return false;
  if(x>=balcony.hinge+.54+radius)return true;
  return Math.hypot(x-balcony.hinge,y-balcony.outside)>=6.12+radius;
}

// The old room limit stays in force behind the desk, curtains and sofa.
// Only the fully open passage connects the two walkable rectangles.
export const indoorEdge=15.07;
export function balconyClear(x,y,amount,radius){
  if(y<=indoorEdge-radius)return true;
  if(x<balcony.west+radius||x>balcony.east-radius||y>balcony.north-radius)return false;
  if(amount!==1){
    if(y<18.7+radius)return false;
    return !amount||swingClear(x,y,radius);
  }
  if(y<balcony.outside+radius&&(x<8.7+radius||x>14.75-radius))return false;
  return y>=24.2+radius||x<=13.94-radius||x>=15.15+radius;
}

// Intersect the actual door in its rest frame. The opening itself remains
// a reachable target from either side for a centred E or touch action.
export function doorHit(eye,ray,amount){
  const [x,y,z]=eye,[u,v,w]=ray;
  if(v){
    const t=(18-y)/v;
    if(t>0&&t<12&&x+t*u>=8.5&&x+t*u<=14.95&&z+t*w>=-9&&z+t*w<=10.5)return t;
  }
  if(!amount)return Infinity;
  const {pin,m}=balconyPose(amount);
  const a=x-pin[0],b=y-pin[1],dy=v*m[0]-u*m[1];
  if(Math.abs(dy)<1e-6)return Infinity;
  const t=(balconyGlass.y-pin[1]-b*m[0]+a*m[1])/dy;
  const local=(a+t*u)*m[0]+(b+t*v)*m[1]+pin[0];
  return t>0&&t<12&&local>=8.76&&local<=14.64&&z+t*w>=-9&&z+t*w<=10.5?t:Infinity;
}
