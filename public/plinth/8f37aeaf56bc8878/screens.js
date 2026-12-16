// Blender world coordinates including the parquet height.
export const panels={
  pc:{center:[20.58,-16.95,.995],width:7.57,height:3.19,curve:.47},
  tv:{center:[-15.1365,-27.28,2.07],width:9.73,height:5.47,curve:0}
};

// The packed room groups objects by material. Keep the laptop's landscape and
// the bevel/back of the television intact. Reuse the actual curved and flat
// faces, including their depth and clipping, in both renderers.
export function screenDraws(meta,bytes){
  const {vertices,indices,scale}=meta;
  const positions=new Int16Array(bytes,0,vertices*6);
  const index=new Uint32Array(bytes,vertices*12,indices);
  const uv=new Float32Array(bytes,Math.ceil((vertices*(meta.ao?13:12)+indices*4)/4)*4,vertices*2);
  return meta.draws.flatMap(draw=>{
    const name=meta.materials[draw.material].name;
    const tv=name.endsWith('bedroom / television glass');
    if(!tv&&!name.endsWith('bedroom / river landscape'))return draw;
    // model/bedroom.py. The front pane faces +X. The monitor faces -X
    // and already carries the correct UVs along all 48 curved segments.
    const {center,width,height}=tv?panels.tv:panels.pc;
    const onFace=i=>tv?Math.abs(positions[i*6]/scale-center[0])<.001:Math.abs(positions[i*6+1]/scale-center[1])<=width/2+.001;
    const parts=[];
    for(let k=draw.start;k<draw.start+draw.count;k+=3){
      const active=onFace(index[k])&&onFace(index[k+1])&&onFace(index[k+2]);
      const screen=active?(tv?'tv':'pc'):null;
      if(parts.at(-1)?.screen!==screen)parts.push({...draw,start:k,count:0,screen});
      parts.at(-1).count+=3;
      if(active&&tv)for(let j=k;j<k+3;j++){
        const i=index[j];
        uv[i*2]=.5+(positions[i*6+1]/scale-center[1])/width;
        uv[i*2+1]=.5+(positions[i*6+2]/scale-center[2])/height;
      }
    }
    return parts;
  });
}

// Normalized screen coordinates from the top left. The playhead moves
// independently of the cached artwork, even on the software path.
export const bar={left:.0625,right:.9375,top:.89,bottom:.902};
const text=value=>typeof value==='string'?value.slice(0,200).replace(/\s+/gu,' ').trim():'';

// Per renderer and per screen, never part of the shared room or texture cache.
// Wait for a visible draw before allocating anything. Changes out of frame
// are picked up when the camera moves, without waking an idle renderer.
export function createScreens(upload,release,paint=screenImage){
  const displays={pc:{},tv:{}};
  let progress=0;
  function clear(display){
    if(display.texture)release(display.texture);
    display.texture=null;
    display.state=null;
    display.key=null;
  }
  return {
    begin(){displays.pc.visible=displays.tv.visible=false},
    texture(id){
      const d=displays[id];
      d.visible=true;
      if(!d.state)return null;
      if(d.texture===undefined)d.texture=upload(paint(id,d.state));
      return d.texture;
    },
    get progress(){return progress},
    update(value){
      const title=text(value?.title);
      const next=title?Math.round(Math.max(0,Math.min(1,Number(value.progress)||0))*500)/500:0;
      let dirty=false,repaint=false,wipe=false;
      for(const id of ['pc','tv']){
        const d=displays[id];
        if(!value?.[id]){
          if(d.state&&d.visible)dirty=repaint=wipe=true;
          clear(d);continue;
        }
        const queue=id==='pc'&&Array.isArray(value.queue)?value.queue.slice(0,3).map(item=>[text(item?.title),text(item?.artist)]):[];
        const artist=text(value.artist),source=text(value.source),playing=!!value.playing;
        const key=JSON.stringify([title,artist,source,playing,queue]),art=value.art||null;
        if(key!==d.key||d.state?.art!==art){
          if(d.visible)dirty=repaint=true;
          clear(d);
          d.state={title,artist,source,playing,queue,art};d.key=key;d.texture=undefined;
        }
        if(d.visible&&next!==progress)dirty=true;
      }
      progress=next;
      return dirty?{repaint,wipe}:null;
    },
    destroy(){clear(displays.pc);clear(displays.tv)}
  };
}

const cream='#f7edda',amber='#ffba77',sage='#b7d0c8';
function line(g,s,x,y,width,font,color){
  g.font=font;g.fillStyle=color;
  if(g.measureText(s).width>width){
    const chars=Array.from(s);
    while(chars.length&&g.measureText(chars.join('')+'…').width>width)chars.pop();
    s=chars.join('')+'…';
  }
  g.fillText(s,x,y);
}

function sleeve(g,art,x,y,size){
  if(art){
    const w=art.naturalWidth||art.videoWidth||art.width,h=art.naturalHeight||art.videoHeight||art.height;
    const side=Math.min(w,h);
    if(side)try{
      g.drawImage(art,(w-side)/2,(h-side)/2,side,side,x,y,size,size);
      // Unreadable artwork must never taint the room canvas or reach WebGL.
      g.getImageData(0,0,1,1);
      return;
    }catch{
      g.canvas.width=g.canvas.width;
      return false;
    }
  }
  // An original little sleeve for sources without cover art.
  g.save();g.translate(x,y);g.scale(size/320,size/320);
  g.fillStyle='#153c3e';g.fillRect(0,0,320,320);
  g.beginPath();g.rect(0,0,320,320);g.clip();
  for(let i=0;i<24;i++){
    g.strokeStyle=i%4?amber:cream;g.lineWidth=i%4?3:6;
    g.beginPath();g.arc(124+i*2,185-i*2,35+i*10,0,Math.PI*2);g.stroke();
  }
  g.fillStyle=amber;g.beginPath();g.arc(124,185,24,0,Math.PI*2);g.fill();
  g.restore();
}

function screenImage(id,state){
  const pc=id==='pc',w=pc?1424:1152,h=pc?600:648;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d',{alpha:false});
  const {art,title,artist,playing,source,queue}=state;
  const x=w*bar.left,size=pc?338:402,y=Math.round((h-size)*.46);
  const glow=g.createRadialGradient(x+size/2,y+size/2,0,x+size/2,y+size/2,w*.68);
  glow.addColorStop(0,'#805139');glow.addColorStop(.48,'#273435');glow.addColorStop(1,'#111d24');
  g.fillStyle=glow;g.fillRect(0,0,w,h);
  if(sleeve(g,art,x,y,size)===false)return screenImage(id,{...state,art:null});
  const start=x+size+52,end=pc?935:w-x;
  const status=title?(playing?'NOW PLAYING':'PAUSED'):'LISTENING ROOM';
  line(g,status,start,y+44,end-start,'bold 24px sans-serif',amber);
  const heading=title||'Ready to listen';
  let font=pc?64:70;
  while(font>36){
    g.font=font+'px Georgia, serif';
    if(g.measureText(heading).width<=end-start)break;
    font-=2;
  }
  line(g,heading,start,y+size*.45,end-start,font+'px Georgia, serif',cream);
  line(g,artist,start,y+size*.45+58,end-start,'36px sans-serif',sage);
  line(g,source,start,y+size-12,end-start,'26px sans-serif',cream);
  if(pc){
    g.fillStyle='#56716d';g.fillRect(966,y,2,size);
    line(g,'UP NEXT',1006,y+44,322,'bold 24px sans-serif',amber);
    if(!queue.length)line(g,'Queue is empty',1006,y+117,322,'28px sans-serif',sage);
    queue.forEach(([name,by],i)=>{
      const row=y+117+i*88;
      line(g,name,1006,row,324,'bold 28px sans-serif',cream);
      line(g,by,1006,row+34,324,'24px sans-serif',sage);
    });
  }
  g.fillStyle='#61706e';g.fillRect(x,h*bar.top,w-2*x,h*(bar.bottom-bar.top));
  return canvas;
}
