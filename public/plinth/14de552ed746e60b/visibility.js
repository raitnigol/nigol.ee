// Mesh and shelf ranges share the same world-space clipping rules.
// Do not cull animated parts against their bind pose.
export function bounds(p,start,end,stride,indices=null,scale=1){
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let j=start;j<end;j++){
    const i=(indices?indices[j]:j)*stride,x=p[i],y=p[i+1],z=p[i+2];
    x0=Math.min(x,x0);x1=Math.max(x,x1);
    y0=Math.min(y,y0);y1=Math.max(y,y1);
    z0=Math.min(z,z0);z1=Math.max(z,z1);
  }
  return {x0:x0/scale,x1:x1/scale,y0:y0/scale,y1:y1/scale,z0:z0/scale,z1:z1/scale};
}
export function splitStaticDraws({draws,indices,p},stride=3,scale=1,chunk=768){
  const blocks=[];
  for(const draw of draws){
    if(draw.group===2||draw.group>=6||(stride===6&&(draw.group!==4||draw.fixture))){
      blocks.push(draw);continue;
    }
    const stop=draw.start+draw.count;
    for(let start=draw.start;start<stop;start+=chunk){
      const end=Math.min(start+chunk,stop);
      blocks.push({...draw,source:draw,start,count:end-start,...bounds(p,start,end,stride,indices,scale)});
    }
  }
  return blocks;
}
export function frustum(matrix){
  const planes=[];
  for(const side of [-1,1])for(let row=0;row<3;row++){
    const c=i=>matrix[i+3]+side*matrix[i+row];
    planes.push({x:c(0),y:c(4),z:c(8),w:c(12)});
  }
  return planes;
}
export function offscreen(box,planes,padding=0){
  for(const {x,y,z,w} of planes){
    if(x*(x<0?box.x0:box.x1)+y*(y<0?box.y0:box.y1)+z*(z<0?box.z0:box.z1)+w<-.001-padding*(Math.abs(x)+Math.abs(y)+Math.abs(z)))return true;
  }
  return false;
}
