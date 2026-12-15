// Orthographic inspection camera. Each leaf is a ruled surface, extruded
// along Y. The two projected axes of every quad form an exact affine map,
// so even the software renderer can texture it without a second GL context.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(x,y,t)=>x+(y-x)*t;
const ease=t=>t*t*(3-2*t);
const rad=Math.PI/180;
const width=(pages,n)=>pages[n-1].width/pages[n-1].height;
export const heldPose=()=>({yaw:-9,pitch:-14,zoom:1,x:0,y:0});
export function orient(view,yaw,pitch){
  view.yaw=clamp(yaw,-54,54);
  view.pitch=clamp(pitch,-48,48);
}

// Arc length is physical print width, in units of one page height. The
// signature rises off the binding, then relaxes toward the fore edge.
// A turn rotates the tangent through pi, lifting the free edge last.
export function leafPath(length,t,curve,grab=.5,count=96){
  const out=[{x:0,z:0}],bow=Math.sin(Math.PI*t);
  let x=0,z=0;
  const flex=Math.min(1.05*bow,Math.PI*Math.min(t,1-t));
  for(let i=0;i<count;i++){
    const u=(i+.5)/count;
    const rest=curve*(.56*Math.exp(-u*15)-.115*Math.sin(u*Math.PI)+.027);
    const angle=Math.PI*t+flex*(1-2*u+.22*(grab-.5))+(1-2*t)*rest;
    x+=Math.cos(angle)*length/count;
    z+=Math.sin(angle)*length/count;
    out.push({x,z});
  }
  return out;
}

// work in reading order for both directions. No invented reverse side
// on an odd edition. A page jump turns the entire intervening stack.
export function signature(pages,from,to=from,progress=0,grab=.5){
  const reverse=from[0]>to[0],a=reverse?to:from,b=reverse?from:to;
  const t=reverse?1-progress:progress,k=ease(t),total=pages.length;
  const span=s=>s.reduce((v,n)=>v+width(pages,n),0);
  const mid=(s,end)=>s.length===2?width(pages,s[0])-span(s)/2:(end?1:-1)*span(s)/2;
  const stock=n=>Math.min(.037,.002+.00106*n);
  const sheets=Math.ceil(total/2),parts=[];
  const add=(front,back,len,phase,curve,thickness,side)=>{
    parts.push({front,back,thickness,side,path:leafPath(len,phase,curve,grab)});
  };
  if(a.length===2)add(null,a[0],width(pages,a[0]),1,1,stock(a[0]/2),-1);
  if(b.length===2)add(b[1],null,width(pages,b[1]),0,1,stock(sheets-b[0]/2),1);
  const still=a[0]===b[0];
  if(!still){
    const curved=mix(a.length===2?1:.13,b.length===2?1:.13,k);
    add(a.at(-1),b[0],mix(width(pages,a.at(-1)),width(pages,b[0]),k),t,
      curved,stock(Math.ceil((b[0]-a.at(-1))/2)),0);
  }else if(a.length===1){
    const end=a[0]===total&&total>1;
    add(end?null:a[0],end?a[0]:null,width(pages,a[0]),end?1:0,.13,stock(sheets),0);
  }
  return {parts,span:mix(span(a),span(b),k),turn:still?0:t,
    spine:still?mid(a,a[0]===total&&total>1):mix(mid(a,false),mid(b,true),k)};
}

// Light directions in the fixed inspection frame. A little indirect fill
// preserves legibility with both switches off. Flat mode has no relighting.
export function paperLight({mode='dusk',ceiling=true,lamp,weather}={}){
  const gold=mode==='golden',day=gold||mode==='sun',night=mode==='afterhours';
  const cloudy=weather&&weather.kind!=='clear',direct=cloudy?0:weather?.sun??1;
  const window=day?.6+.4*direct:night?.05:.3,desk=+(lamp??!day);
  const heat=(gold?.088*direct:0)+desk*.052+.018*+ceiling;
  return {window,desk,ceiling:+ceiling,heat,fill:.67+.12*window+.09*ceiling+.066*desk,
    glare:window*direct,shade:night?'#111421':gold?'#451f0a':'#17121a'};
}

export function projectBook(model,view,w,h){
  const a=view.yaw*rad,b=view.pitch*rad,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const pad=w<600?26:64;
  // Keep the entire signature in frame even when an outside corner is
  // tilted towards the eye.
  let scale=Math.max(1,Math.min((w-pad)/model.span,
    (h-pad)/(cb+Math.abs(sa*sb)*model.span+.058*Math.abs(sb))))*view.zoom;
  let centre=w/2+view.x,baseline=h/2+view.y;
  // A curling corner can lift past the top of a short viewport. First
  // shift the framing inside its margins, only shrinking if necessary.
  if(model.turn>0&&model.turn<1&&view.zoom===1){
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const part of model.parts)for(const p of part.path){
      const u=p.x+model.spine,x=ca*u+sa*p.z,y=sb*(ca*p.z-sa*u);
      x0=Math.min(x0,x);x1=Math.max(x1,x);
      y0=Math.min(y0,y-cb/2);y1=Math.max(y1,y+cb/2);
    }
    const margin=Math.min(10,w*.05,h*.05);
    scale=Math.min(scale,(w-2*margin)/(x1-x0),(h-2*margin)/(y1-y0));
    centre=clamp(centre,margin-x0*scale,w-margin-x1*scale);
    baseline=clamp(baseline,margin-y0*scale,h-margin-y1*scale);
  }
  function project(x,y,z){
    const u=x+model.spine,depth=ca*z-sa*u;
    return {x:centre+(ca*u+sa*z)*scale,y:baseline+(cb*y+sb*depth)*scale,z:cb*depth-sb*y};
  }
  return {scale,project,ca,sa,cb,sb};
}

export function paperRenderer(host,get,pages,lighting){
  const canvas=document.createElement('canvas');
  canvas.className='pr-paper';canvas.setAttribute('aria-hidden','true');
  const g=canvas.getContext('2d',{alpha:true});
  if(!g)return null;
  host.append(canvas);
  let dirty=0,latest;
  function render(view,from,to,t,grab){
    const w=host.clientWidth,h=host.clientHeight;
    if(!from.length||!w||!h)return;
    const model=signature(pages,from,to,t,grab),light=paperLight(lighting());
    const {scale,project,ca,sa,cb,sb}=projectBook(model,view,w,h);
    const dpr=Math.min(Math.max(1,devicePixelRatio),3,Math.sqrt(7800000/(w*h)));
    const W=Math.round(w*dpr),H=Math.round(h*dpr);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,w,h);
    g.imageSmoothingEnabled=true;
    const height=scale*cb,peak=Math.sin(model.turn*Math.PI);
    const path=(p,y,d=0)=>project(p.x,y,p.z-d);
    function poly(points){
      g.beginPath();g.moveTo(points[0].x,points[0].y);
      for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);
      g.closePath();
    }
    const edge=(a,b,color,width)=>{
      g.lineWidth=width;g.strokeStyle=color;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
    };
    // A soft contact silhouette follows the local page orientation.
    g.save();
    g.shadowOffsetX=scale*dpr*(light.window-light.desk)*.015;
    g.shadowOffsetY=Math.min(27,scale*.042)*dpr;
    g.shadowColor='#080400d9';g.shadowBlur=Math.min(33,scale*.06)*dpr;
    g.fillStyle='#160b0655';
    for(const part of model.parts){
      const ps=part.path;
      if(!part.side&&peak>.03)continue;
      poly([path(ps[0],-.5),path(ps.at(-1),-.5),path(ps.at(-1),.5),path(ps[0],.5)]);g.fill();
    }
    g.restore();
    for(const part of model.parts){
      const ps=part.path,n=ps.length-1,depth=part.thickness;
      const pts=ps.map(p=>path(p,-.5));
      const edgeY=sb<0?.5:-.5;
      const lip=ps.map(p=>path(p,edgeY)),bottom=ps.map(p=>path(p,edgeY,depth));
      // Cross-section of the paper block and its exposed page edges.
      poly([...lip,...bottom.slice().reverse()]);g.fillStyle='#c9b9a2';g.fill();
      if(depth*scale>.95){
        const layers=Math.min(10,Math.ceil(depth/.0018));
        for(let l=1;l<=layers;l++){
          g.strokeStyle=l===layers?'#564137aa':'#fff9e594';g.lineWidth=.55;
          g.beginPath();
          for(const p of ps){const v=path(p,edgeY,l*depth/layers);g.lineTo(v.x,v.y)}
          g.stroke();
        }
      }
      for(const p of [ps[0],ps.at(-1)]){
        poly([path(p,-.5),path(p,.5),path(p,.5,depth),path(p,-.5,depth)]);
        g.fillStyle='#d5c7b1';g.fill();
      }
      // The turning leaf is convex in XZ. Paint from its free edge back
      // to the fold when the nearer part curls back over the opposite side.
      const indices=Array.from({length:n},(_,i)=>i);
      if(!part.side&&peak>0)indices.sort((i,j)=>(pts[i].z+pts[i+1].z)-(pts[j].z+pts[j+1].z));
      for(const i of indices){
        const p=pts[i],q=pts[i+1],dx=q.x-p.x,dy=q.y-p.y;
        if(Math.abs(dx)<.002)continue;
        const front=dx>0,img=get(front?part.front:part.back);
        if(!img)continue;
        const left=front?p:q,right=front?q:p;
        const u=(i+.5)/n;
        const x=ps[i+1].x-ps[i].x,z=ps[i+1].z-ps[i].z;
        const len=Math.hypot(x,z)*(front?1:-1);
        const nx=(sa*x-ca*z)/len,nz=(ca*x+sa*z)/len;
        const spec=light.glare*Math.exp(-((nx+.27)**2*58+(sb*nz+.15)**2*26))+
          .75*light.desk*Math.exp(-((nx-.34)**2*45+(sb*nz+.17)**2*27));
        const reflection=spec*(part.side?.11:.19);
        const fold=part.side||model.parts.length>1?.36*Math.exp(-u*31)+.052*Math.exp(-u*7):.012;
        const shadow=part.side?.36*peak*Math.exp(-u*(2.5+4*peak))*(part.side>0?1-model.turn:model.turn):0;
        const brightness=light.fill+.075*(light.desk-light.window)*nx+.064*nz*cb-.24*(1-nz);
        const dim=clamp(1-brightness+fold+shadow,0,.68);
        // A shared vertical edge belongs to one strip, including its
        // lighting. Snap to device pixels and shift the texture samples by
        // the same amount so highlights never form a comb across the print.
        const width=right.x-left.x,step=img.naturalWidth/n,index=front?i:n-1-i;
        const start=index===0?left.x:Math.round(left.x*dpr)/dpr;
        const end=index===n-1?right.x:Math.round(right.x*dpr)/dpr;
        const extent=end-start;
        if(extent<=0)continue;
        const delta=start-left.x,sx=(index+delta/width)*step;
        g.save();
        g.transform(1,dy/dx,0,1,start,left.y+delta*dy/dx);
        g.drawImage(img,sx,0,extent*step/width,img.naturalHeight,0,0,extent,height);
        if(dim>.003){g.fillStyle='rgba(20,12,8,'+dim+')';g.fillRect(0,0,extent,height)}
        if(light.heat){g.fillStyle='rgba(255,154,56,'+light.heat+')';g.fillRect(0,0,extent,height)}
        if(reflection>.002){g.fillStyle='rgba(255,249,228,'+reflection+')';g.fillRect(0,0,extent,height)}
        g.restore();
      }
      g.beginPath();g.strokeStyle='#fff4d58c';g.lineWidth=.75;
      for(const v of lip)g.lineTo(v.x,v.y);
      g.stroke();
      const tip=ps.at(-1);
      edge(path(tip,-.5),path(tip,.5),'#fff4da82',.75);
    }
    if(model.parts.length===2&&!peak){
      edge(project(0,-.5,0),project(0,.5,0),'#1c120f77',.6);
      if(from.length===2&&from[0]*2===pages.length&&pages.length%4===0){
        for(const y of [-.25,.25]){
          edge(project(0,y-.042,0),project(0,y+.042,0),'#221d18c7',2);
          edge(project(0,y-.04,.001),project(0,y+.04,.001),'#dfd5c0ba',.9);
        }
      }
    }
  }
  function paint(){dirty=0;render(...latest)}
  return {
    draw(...args){latest=args;if(!dirty)dirty=requestAnimationFrame(paint)},
    clear(){cancelAnimationFrame(dirty);dirty=0;latest=null;canvas.width=canvas.height=1},
    destroy(){this.clear();canvas.remove()}
  };
}

// Map a cover in local CSS pixels to the four projected corners of its
// print. This also handles the foreshortening of a lid on the player.
export function planeMatrix([[x,y],[a,b],[c,d],[e,f]],w,h){
  const u=a-c,v=b-d,p=e-c,q=f-d;
  const det=u*q-v*p;
  const dx=x-a+c-e,dy=y-b+d-f;
  const m=Math.abs(det)<1e-6?0:(dx*q-dy*p)/det;
  const n=Math.abs(det)<1e-6?0:(dy*u-dx*v)/det;
  return [(a-x+m*a)/w,(b-y+m*b)/w,0,m/w,
    (e-x+n*e)/h,(f-y+n*f)/h,0,n/h,0,0,1,0,x,y,0,1];
}
