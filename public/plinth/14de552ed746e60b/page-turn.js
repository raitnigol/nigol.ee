// Coordinates are in leaf widths. Integrating a changing tangent, rather
// than stretching the artwork, keeps the physical length of each strip.
export function bend(t,count=72){
  const u=Math.max(0,Math.min(1,t));
  // Limit the tangent as either edge settles to avoid dipping into the stack.
  const flex=Math.min(1.12*Math.sin(Math.PI*u),Math.PI*Math.min(u,1-u));
  const points=[{x:0,z:0}];
  let x=0,z=0;
  for(let i=0;i<count;i++){
    const angle=Math.PI*u+flex*(1-(2*i+1)/count);
    x+=Math.cos(angle)/count;
    z+=Math.sin(angle)/count;
    points.push({x,z});
  }
  return points;
}

export function pageBox(numbers,pages,w,h,narrow=false){
  const pad=narrow?20:58;
  const ratios=numbers.map(n=>pages[n-1].width/pages[n-1].height);
  const ratio=ratios.reduce((a,b)=>a+b,0);
  const height=Math.max(1,Math.floor(Math.min((w-pad)/ratio,h-pad)));
  const width=height*ratio;
  return {x:(w-width)/2,y:(h-height)/2,width,height,first:height*ratios[0]};
}
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);

// A fixed left page, a sheet printed on two sides, and a fixed right page.
// A turn back through the same spreads runs this geometry in reverse.
export function startTurn(win,pages,from,to,get,grab=.75){
  const reverse=from[0]>to[0];
  const [before,after]=reverse?[to,from]:[from,to];
  const front=get(before.at(-1)),back=get(after[0]);
  const left=before.length===2?get(before[0]):null;
  const right=after.length===2?get(after[1]):null;
  const w=win.clientWidth,h=win.clientHeight,narrow=win.clientWidth<580;
  const a=pageBox(before,pages,w,h,narrow),b=pageBox(after,pages,w,h,narrow);
  const canvas=document.createElement('canvas');
  canvas.className='pr-motion';canvas.setAttribute('aria-hidden','true');
  const scale=Math.min(devicePixelRatio||1.5,2,Math.sqrt(2300000/(w*h||1)));
  canvas.width=Math.max(1,w*scale);canvas.height=Math.max(1,h*scale);
  const g=canvas.getContext('2d');
  if(!g)return {draw(){},remove(){}};
  g.scale(scale,scale);g.imageSmoothingEnabled=true;
  const parent=win.parentElement;
  canvas.style.left=win.offsetLeft+'px';canvas.style.top=win.offsetTop+'px';
  canvas.style.width=w+'px';canvas.style.height=h+'px';
  parent.append(canvas);win.classList.add('pr-turning');
  function flat(image,x,y,width,height,side,shade){
    if(!image)return;
    g.save();g.fillStyle='#efe5d0';
    g.shadowColor='#08050499';g.shadowBlur=15;g.shadowOffsetY=7;
    g.fillRect(x,y,width,height+2);g.restore();
    g.drawImage(image,x,y,width,height);
    const v=g.createLinearGradient(x+(side>0?0:width),0,x+(side>0?width:0),0);
    v.addColorStop(0,'#160a036e');v.addColorStop(.035,'#2413041d');v.addColorStop(.11,'#1a120300');
    g.fillStyle=v;g.fillRect(x,y,width,height);
    if(shade>.005){
      g.fillStyle='rgba(29,13,4,'+shade+')';g.fillRect(x,y,width,height);
    }
  }
  function draw(progress){
    const t=reverse?1-progress:progress;
    const k=ease(t),bow=Math.sin(Math.PI*t),mesh=bend(t,84);
    const height=mix(a.height,b.height,k),y=(h-height)/2;
    const spine=mix(a.x+(left?a.first:0),b.x+b.first,k);
    const width=mix(left?a.width-a.first:a.first,b.first,k);
    const shade=Math.pow(bow,1.35);
    g.clearRect(0,0,w,h);
    flat(left,spine-height*a.first/a.height,y,height*a.first/a.height,height,-1,shade*t*.33);
    flat(right,spine,y,height*(b.width-b.first)/b.height,height,1,shade*(1-t)*.33);
    const lift=Math.max(0,Math.min(.09,(y-2)/height));
    const projected=mesh.map(({x,z})=>{
      const magnify=1+lift*z;
      return {x:spine+x*width*magnify,y:y-height*z*lift*(.5+(grab-.5)*.92),h:height*magnify};
    });
    const steps=mesh.length-1;
    for(let i=0;i<steps;i++){
      const p=projected[i],q=projected[i+1],dx=q.x-p.x;
      if(Math.abs(dx)<.01)continue;
      const facing=dx>0,img=facing?front:back;
      const l=facing?p:q,r=facing?q:p;
      const sw=img.naturalWidth/steps,src=facing?i:steps-i-1;
      // The slight overlap seals subpixel seams without reading adjacent panels.
      const strip=Math.abs(dx)+.7/scale;
      g.save();g.translate(l.x,l.y);g.transform(1,(r.y-l.y)/Math.abs(dx),0,1,0,0);
      g.drawImage(img,src*sw,0,sw,img.naturalHeight,0,0,strip,l.h);
      const slope=Math.min(1,Math.abs(mesh[i+1].x-mesh[i].x)*steps);
      const dark=(1-slope)*.41+.16*Math.exp(-i*.62);
      g.fillStyle='rgba(34,17,5,'+dark+')';g.fillRect(0,0,strip,l.h);
      const glint=bow*.17*Math.exp(-Math.pow((slope-.7)*7,2));
      if(glint>.008){g.fillStyle='rgba(255,235,191,'+glint+')';g.fillRect(0,0,strip,l.h)}
      g.restore();
    }
    const edge=projected.at(-1);
    g.fillStyle='rgba(251,240,218,'+(.34+.43*bow)+')';g.fillRect(edge.x-.6,edge.y,1.2,edge.h);
  }
  return {draw,remove(){win.classList.remove('pr-turning');canvas.remove();canvas.width=0}};
}
