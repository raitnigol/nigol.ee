import {printSurface} from './pressings.js';

// Keep the parent in charge of all user input. This assembly is a display
// object. Its six outer faces meet at the physical case or jacket dimensions.
function layer(parent, name) {
  const part = document.createElement('div');
  part.className = name;
  parent.append(part);
  return part;
}
function print(parent, item, side, size) {
  const art = printSurface(item,side,size);
  art.className = 'pc-art';
  art.setAttribute('aria-hidden','true');
  parent.append(art);
  return art;
}

// Tile a little paper tooth over the print, separately from the gloss layer.
let grain;
function paper() {
  if (!grain) {
    const tile = document.createElement('canvas');
    tile.width=tile.height=160;
    const ctx=tile.getContext('2d'), texture=ctx.createImageData(160,160);
    let s=327;
    for(let i=0;i<texture.data.length;i+=4) {
      s=(Math.imul(s,1664525)+1013904223)>>>0;
      const v=s>>>24;
      texture.data.set([v,v,v,255],i);
    }
    ctx.putImageData(texture,0,0);
    grain='url('+tile.toDataURL()+')';
  }
  return grain;
}

function jacketPanel(face,item,side,size) {
  print(face,item,side,size);
  layer(face,'pc-cardgrain');
  layer(face,'pc-crease');
  patina(face,false,item,size);
}

function jewelPanel(face,coat,item,side,size) {
  const liner=layer(face,'pc-liner');
  const source=print(liner,item,side,size);
  // A bevel refracts a narrow strip of the adjacent artwork. The optical
  // image is scaled across the moulded lip and clipped at each corner.
  for(const edge of ['top','bottom','left','right']){
    const horizontal=edge==='top'||edge==='bottom';
    const prism=document.createElement('canvas');
    const w=source.width,h=source.height;
    const dx=Math.round(w*.012),dy=Math.round(h*.015);
    prism.className='pc-prism pc-r-'+edge;
    prism.width=horizontal?w:dx;
    prism.height=horizontal?dy:h;
    const g=prism.getContext('2d');
    g.translate(horizontal?0:dx,horizontal?dy:0);g.scale(horizontal?1:-1,horizontal?-1:1);
    g.drawImage(source,edge==='right'?w-dx:0,edge==='bottom'?h-dy:0,prism.width,prism.height,0,0,prism.width,prism.height);
    liner.append(prism);
  }
  if(side==='front') {
    layer(face,'pc-hinge');
    layer(face,'pc-thumb');
    for(const edge of ['top','bottom']){
      const arm=layer(coat,'pc-arm pc-'+edge);
      layer(arm,'pc-pin');
    }
    for(const edge of ['top','bottom'])layer(coat,'pc-clasp pc-'+edge);
    for (const x of [23,81]) for (const edge of ['top','bottom']) {
      const stop=layer(coat,'pc-stop pc-'+edge);
      stop.style.left=x+'%';
    }
  } else {
    for(const edge of ['top','bottom']) layer(face,'pc-slot pc-'+edge);
  }
  // Keep the approved canvas on the inner plane. The clips, scratches and
  // polished lip sit on the moving cover, slightly proud of the print.
  layer(coat,'pc-glass');
  patina(coat,true,item,size);
}

// The two broad panels are single composited layers. Move the reflection
// across each panel without repainting or reprinting its underlying canvas.
function finish(face,jewel) {
  const shade=layer(face,'pc-shade'), sheen=layer(face,'pc-sheen');
  const window=layer(face,'pc-window');
  if(jewel){
    const lips=['top','bottom'].map(edge=>layer(face,'pc-glint pc-'+edge));
    return (angle,incidence,pitch)=>{
      // In the local mirror the room travels against the turning normal.
      // Keep direct views clear and build a grazing reflection at the edges.
      const grazing=1-Math.max(0,incidence);
      const vertical=Math.sin(pitch);
      const sweep=angle*Math.cos(pitch);
      const reflection=.46+.54*grazing**4;
      shade.style.opacity=String(.17*grazing);
      sheen.style.opacity=String(.38+.55*grazing);
      sheen.style.transform='translate3d('+(-28*sweep)+'%,0,0)';
      window.style.opacity=String(reflection*(1-.45*vertical**2));
      window.style.transform='translate3d('+(-168*sweep)+'%,'+(108*vertical)+'%,0) skewX('+(-15+angle*17)+'deg) rotate('+(-6+angle*7+pitch*12)+'deg)';
      for(const lip of lips)lip.style.transform='translate3d('+(-38*sweep+13*vertical)+'%,0,0)';
    };
  }
  return (angle,incidence,pitch)=>{
    shade.style.opacity = String(Math.max(0, .24*(1-incidence) - .025));
    sheen.style.opacity = String(.35+.56*Math.max(0, Math.cos(pitch))**4);
    sheen.style.transform = 'translate3d('+(-26+angle*64)+'%,0,0)';
    window.style.opacity=String(Math.max(0,incidence)*(.64+.36*Math.cos(pitch*4)));
    window.style.transform='translate3d('+(angle*76)+'%,'+(pitch*68)+'%,0) skewX('+(-17+angle*19)+'deg) rotate('+(-6+angle*6+pitch*9)+'deg)';
  };
}

export function createCase(host,item) {
  const jewel = item.format==='cd'&&!['digipak','box'].includes(item.kind), width = item.depthMm||(item.kind==='digipak'?140:jewel?142:315), height = item.heightMm||(item.format==='cd'?125:315);
  const depth = item.thickness || (jewel?10.4:item.gatefold?6:3.5);
  const family = jewel?(item.kind==='double'?'pc-jewel pc-double':'pc-jewel'):'pc-jacket'+(item.gatefold?' pc-gatefold':item.kind==='digipak'?' pc-digipak':'');
  const stage = layer(host,'pc-case '+family);
  stage.setAttribute('aria-hidden','true');
  stage.style.setProperty('--pc-height',100*height/width+'cqw');
  stage.style.setProperty('--pc-depth',100*depth/width+'cqw');
  stage.style.setProperty('--pc-stock',item.color);
  if(!jewel) stage.style.setProperty('--pc-paper',paper());
  const shadow=layer(stage,'pc-shadow');
  const rig=layer(stage,'pc-rig'), body=layer(rig,'pc-body');
  const size=host.clientWidth>0 && host.clientWidth<185?512:1200;
  const cd=item.format==='cd';
  let record=['double','digipak'].includes(item.kind)?null:cd?(item.art?.disc?compactDisc(body,item.art.disc,size):null):stamper(body,item,size<600?800:1440);
  const reach=cd?.92:.62;
  const face = name=>layer(body,'pc-face pc-'+name);
  const front=face('front'),back=face('back');
  function panel(facePrint,side){
    const coat=face('coat pc-'+side);
    if(jewel)jewelPanel(facePrint,coat,item,side,size);
    else jacketPanel(facePrint,item,side,size);
    return finish(coat,jewel);
  }
  const finishFront=panel(front,'front'),finishBack=panel(back,'back');
  for (const name of ['left','right']) {
    const edge=face(name);
    if(jewel || name==='left') {
      const liner=layer(edge,'pc-edge-paper');
      // The left fold of a face-up back insert is the right edge when viewing the front.
      const surface=item.art?.[name==='left'?'right':'left'];
      print(liner,surface?{...item,art:{...item.art,spine:surface}}:item,'spine',1200);
      if(jewel) layer(edge,'pc-glass');
    }
  }
  face('top'); face('bottom');

  const rad=Math.PI/180;
  let disposed=false,pull=cd||item.gatefold?0:1,pulled=!cd&&!item.gatefold,frame=0,yaw=0,pitch=0,fit=.72;
  function pose(yawDegrees,pitchDegrees=0) {
    if(disposed)return;
    yaw=yawDegrees; pitch=pitchDegrees;
    const a=rad*yaw,b=rad*pitch,x=Math.sin(a),z=Math.cos(a);
    // Ease the record into its pocket on a turn so the edge is clear at 70°.
    // Translation is local to the package and precedes its world rotation.
    const facing=Math.max(0,Math.min(1,(z*Math.cos(b)-.36)/.53));
    const amount=record?pull*facing*facing*(3-2*facing):0;
    const scale=1/(1+(1/fit-1)*amount);
    const offset=-50*reach*amount;
    const reflection=Math.asin(Math.sin(b));
    record?.(amount,x,reflection);
    body.style.transform='scale3d('+scale+','+scale+','+scale+') rotateX('+pitch+'deg) rotateY('+yaw+'deg) translateX('+offset+'%)';
    const incidence=z*Math.cos(b);
    finishFront(x,incidence,reflection);
    finishBack(-x,-incidence,reflection);
    const span=Math.abs(z)*(1+reach*amount)+depth/width*Math.abs(x);
    // Project the lowest case corner onto the ground plane, in case widths.
    const fall=jewel?scale*(Math.abs(Math.sin(b))*(Math.abs(x)+depth/width*Math.abs(z))
      -(1-Math.abs(Math.cos(b)))*height/width):0;
    shadow.style.transform='translateY('+(50*(fall+scale-1))+'cqw) scaleX('+scale*(.23+.77*span)+')';
    shadow.style.opacity=String(.48+.26*span);
  }
  const screen=host.parentElement;
  // With the record out, the package can be wider than the square stage.
  // Keep the host itself as the pointer target across the extended area.
  if(record)host.classList?.add('pc-has-record');
  function resize(){
    if(screen?.clientWidth&&host.clientWidth)fit=Math.min(.94,Math.max(cd?.45:.58,.91*screen.clientWidth/(host.clientWidth*(1+reach))));
    pose(yaw,pitch);
  }
  const observer=record&&screen&&typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
  if(observer){observer.observe(screen);observer.observe(host)}
  resize();
  function setPulled(value){
    if(disposed||!record||pulled===!!value)return;
    pulled=!!value;
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    const from=pull,to=pulled?1:0;
    const immediate=typeof requestAnimationFrame!=='function'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(immediate){pull=to;pose(yaw,pitch);return}
    const start=performance.now(),duration=280+115*Math.abs(to-from);
    function animate(now){
      if(disposed)return;
      const t=Math.max(0,Math.min(1,(now-start)/duration));
      pull=from+(to-from)*t*t*(3-2*t);
      pose(yaw,pitch);
      frame=t<1?requestAnimationFrame(animate):0;
    }
    frame=requestAnimationFrame(animate);
  }
  function changeRecord(next){
    if(disposed||!item.gatefold)return;
    const disc=body.querySelector('.pc-disc');
    disc.querySelector('canvas').width=0;
    disc.remove();
    record=stamper(body,next,size<600?800:1440);
    pose(yaw,pitch);
  }
  return {pose,setPulled,changeRecord,destroy(){
    if(disposed)return;
    disposed=true;
    if(frame)cancelAnimationFrame(frame);
    observer?.disconnect();
    if(record)host.classList?.remove('pc-has-record');
    stage.remove();
    // Relinquish large print buffers immediately on mobile browsers.
    for(const canvas of stage.querySelectorAll('canvas')) canvas.width=0;
  }};
}

// The printed CD and the clear centre are separate from the case. The artwork
// stays in the current selection, so turning a case never edits the source scan.
export function compactDisc(parent,image,size){
  const disc=layer(parent,'pc-compact');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  disc.append(canvas);
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,size,size);
  const light=layer(disc,'pc-compact-light');
  return (amount,yaw,pitch)=>{
    disc.style.transform='translate3d('+96*amount+'cqw,0,0)';
    disc.style.visibility=amount<.001?'hidden':'visible';
    light.style.transform='rotate('+(yaw*65+pitch*48+16*amount)+'deg)';
  };
}

// Etch the stamper in a fixed 1,200-unit circle. The broad bands are recorded
// tracks. Quiet lead-in, inter-track and lead-out grooves reflect more light.
export function stamper(parent,item,size){
  const disc=layer(parent,'pc-disc');
  const vinyl=document.createElement('canvas');
  vinyl.width=vinyl.height=size;
  disc.append(vinyl);
  const c=vinyl.getContext('2d'),tau=2*Math.PI;
  let seed=127+item.edition;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.scale(size/1200,size/1200);
  c.translate(600,600);
  function circle(r,fill,stroke,w=1){
    c.beginPath();c.arc(0,0,r,0,tau);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
  }
  function arc(r,theta,span,stroke,w){
    c.beginPath();c.arc(0,0,r,theta,theta+span);
    c.strokeStyle=stroke;c.lineWidth=w;c.stroke();
  }
  function text(s,y,font,max,ink=item.ink,x=0){
    c.font=font;c.fillStyle=ink;c.textAlign='center';c.fillText(s,x,y,max);
  }
  function ringText(s,r,angle,step,font,ink){
    c.save();c.rotate(angle-step*(s.length-1)/2);
    for(const ch of s){text(ch,-r,font,step*r*1.35,ink);c.rotate(step)}
    c.restore();
  }
  const pvc=c.createLinearGradient(-264,-530,180,580);
  pvc.addColorStop(0,'#1a1b20');pvc.addColorStop(.31,'#08080a');
  pvc.addColorStop(.61,'#111116');pvc.addColorStop(1,'#060607');
  circle(599,pvc,'#161618',2);
  circle(595,null,'#030304',5);circle(590,null,'#2c2d30',1.8);
  arc(598,3.8,1.96,'#eae6d59e',2.55);
  arc(597,.35,1.08,'#ebdbb85b',2.15);
  for(let r=581;r<590;r+=2)circle(r,null,'#aaa9a524',1);
  const ends=item.edition%2?[520,445,389,314,248]:[513,461,388,334,281,248];
  let edge=579;
  for(const end of ends){
    const value=15+Math.floor(rand()*10);
    circle((edge+end)/2,null,'rgb('+value+','+value+','+(value+3)+')',edge-end);
    for(let r=end+.4;r<edge;r+=1.55+rand()*.78){
      circle(r,null,'rgba(1,1,3,'+(.34+rand()*.54)+')',1.25);
      circle(r+.78,null,'rgba(180,184,197,'+(.024+rand()*.114)+')',.69);
      arc(r+.85,rand()*tau,.08+rand()*.5,'#b3c5e317',.6);
    }
    circle(end,null,'#010103',2.2);circle(end-1.6,null,'#787984',.9);
    circle(end-3.5,null,'#040304',1.6);circle(end-5,null,'#35383f',1.1);
    edge=end-6;
  }
  // Lead-out spiral, locked groove, pressing ring and hand-etched matrix code.
  c.beginPath();
  for(let n=0;n<1280;n++){
    const a=n*tau/320,r=243-31*n/1280;
    c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.strokeStyle='#c2cadd29';c.lineWidth=.9;c.stroke();
  circle(212,null,'#54555d',1.15);circle(201,null,'#060607',6);
  if(!item.public)ringText(item.catalog+'·A1   '+item.year,223,1.33,.047,'italic 12px monospace','#bbbbbb7a');
  circle(196,item.color,'#040405',3);
  circle(190,null,item.ink,.9);circle(169,null,item.ink,1.2);
  if(item.public===true){
    // Public data does not establish a manufacturer, mix, speed, side or
    // matrix code. Label this as Plinth stationery rather than a facsimile.
    ringText(item.discCount===2?'PLINTH    •    LP 0'+(item.medium||1):'PLINTH    •    SHELF LABEL',175,0,.068,'bold 11px sans-serif',item.ink);
    text(item.artist,-74,'bold 37px sans-serif',249);
    c.fillStyle=item.accent;
    c.fillRect(-127,-55,254,5);
    const lines=[];
    let current='';
    for(const word of item.title.split(/\s+/)){
      const next=current?current+' '+word:word;
      if(current&&next.length>22&&lines.length<2){lines.push(current);current=word}
      else current=next;
    }
    lines.push(current);
    const size=lines.length===1?32:lines.length===2?24:20;
    lines.forEach((s,n)=>text(s,[0,78,62,54][lines.length]+n*(size+2),
      'italic bold '+size+'px Georgia, serif',n===2?225:255));
    const line=[item.year,item.catalog].filter(Boolean).join('   /   ');
    if(line)text(line,126,'bold 15px monospace',184);
  }else{
    ringText(item.label+'  •  '+item.year+'  •  TARTU  •  '+item.catalog,175,0,.063,'bold 10px sans-serif',item.ink);
    ringText('STEREO   •   33 ⅓   •   LONG PLAY',182,Math.PI,.062,'bold 9px sans-serif',item.ink);
    text(item.label,-98,'900 55px Georgia, serif',177);
    c.fillStyle=item.ink;
    c.fillRect(-127,-84,254,1.4);
    text(item.title,-47,'bold 32px Georgia, serif',281);
    text('33 ⅓',6,'bold 16px sans-serif',58,item.ink,-115);
    text(item.medium===2?'C':'A',9,'bold 26px sans-serif',50,item.ink,123);
    text(item.artist.toUpperCase(),61,'bold 31px sans-serif',270);
    text(item.catalog,96,'bold 17px monospace',201);
    text('STEREO',124,'13px sans-serif',153);
  }
  for(let i=0;i<5600;i++){
    const x=rand()*388-194,y=rand()*388-194;
    if(x*x+y*y<190*190){
      c.fillStyle=rand()<.5?'#07070012':'#fffbd11e';c.fillRect(x,y,1.5,1.5);
    }
  }
  circle(89,null,'#100d0b38',2.2);arc(91,.1,2.7,'#fff8d256',1.8);
  circle(34,null,'#00000030',1.8);circle(15,null,'#130d07b5',4.5);
  arc(14,.3,2.55,'#fff5cdcc',2.9);
  if(item.art?.disc){
    c.save();c.beginPath();c.arc(0,0,593,0,tau);c.clip();
    c.drawImage(item.art.disc,-600,-600,1200,1200);
    c.restore();
  }
  c.globalCompositeOperation='destination-out';circle(12.9,'black');
  const flare=layer(disc,'pc-disc-light');
  const contact=layer(disc,'pc-disc-contact');
  return (amount,yaw,pitch)=>{
    const dx=62*amount;
    disc.style.transform='translate3d('+dx+'cqw,0,0)';
    disc.style.visibility=amount<.001?'hidden':'visible';
    flare.style.transform='rotate('+(yaw*36+pitch*48)+'deg)';
    contact.style.transform='translateX('+(-dx)+'cqw)';
  };
}

// A thin surface film catches scattered light. Paper stress marks cluster
// near edges while shallow marks on clear plastic run across the cover.
function patina(parent,jewel,item,size){
  const film=document.createElement('canvas');
  film.className='pc-patina';
  film.width=film.height=Math.min(930,size);
  const g=film.getContext('2d');
  g.scale(film.width/1000,film.height/1000);
  let seed=491+(item.edition||0);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function hair(a,b,c,d,curve,ink,width){
    g.beginPath();g.moveTo(a,b);g.quadraticCurveTo((a+c)/2+curve,(b+d)/2+curve,c,d);
    g.strokeStyle=ink;g.lineWidth=width;g.stroke();
  }
  if(jewel){
    for(let i=0;i<82;i++){
      const x=rand()*1000,y=rand()*1000,len=(i%8?26:116)*rand(),a=rand()*6.28;
      hair(x,y,x+Math.cos(a)*len,y+Math.sin(a)*len,rand()*6-3,'#ebf3ff1e',.38+rand()*.51);
    }
    for(let i=0;i<112;i++){
      g.fillStyle=i%2?'#fffbdc6b':'#12070459';g.fillRect(rand()*1000,rand()*1000,rand()*2,.92);
    }
  }else{
    for(let edge=0;edge<4;edge++){
      for(let i=0;i<202;i++){
        const x=rand()*1000;
        g.fillStyle=i%3?'#efe2c77f':'#39271994';
        g.fillRect(x,rand()*2,rand()*14,.85+rand()*1.8);
      }
      for(let i=0;i<10;i++){
        const x=rand()*1000,len=12+rand()**3*65,dx=rand()*60-30,bend=rand()*16-8;
        hair(x,1,x+dx,len,bend,'#21160c35',2.6);
        hair(x+1.6,0,x+1.6+dx,len,bend,'#fff9e64d',1.45);
      }
      g.translate(1000,0);g.rotate(Math.PI/2);
    }
  }
  parent.append(film);
}
