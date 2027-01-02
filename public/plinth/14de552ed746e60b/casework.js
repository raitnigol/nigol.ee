import {pressingMap,sideOf,labelOf} from './pressing-finish.js';
import {lpPaper} from './lp-motion.js';
import {sleevePose} from './inner-sleeve.js';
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
      window.style.opacity='calc(var(--pc-glow) * '+reflection*(1-.45*vertical**2)+')';
      window.style.transform='translate3d('+(-168*sweep)+'%,'+(108*vertical)+'%,0) skewX('+(-15+angle*17)+'deg) rotate('+(-6+angle*7+pitch*12)+'deg)';
      for(const lip of lips)lip.style.transform='translate3d('+(-38*sweep+13*vertical)+'%,0,0)';
    };
  }
  return (angle,incidence,pitch)=>{
    shade.style.opacity = String(Math.max(0, .24*(1-incidence) - .025));
    sheen.style.opacity = String(.35+.56*Math.max(0, Math.cos(pitch))**4);
    sheen.style.transform = 'translate3d('+(-26+angle*64)+'%,0,0)';
    window.style.opacity='calc(var(--pc-glow) * '+Math.max(0,incidence)*(.64+.36*Math.cos(pitch*4))+')';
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
  const carrier=cd?null:layer(body,'pc-carrier');
  const paperFaces=[];
  if(carrier){
    for(const side of ['rear','front']){
      const sheet=layer(carrier,'pc-inner pc-inner-'+side);
      layer(sheet,'pc-rimprint');layer(sheet,'pc-grain');
      layer(sheet,'pc-inner-seam');layer(sheet,'pc-inner-shade');
      paperFaces.push(sheet);
    }
  }
  let medium=item.medium||1,spread=false,travel=0;
  let record=cd?(!['double','digipak'].includes(item.kind)&&item.art?.disc?compactDisc(body,item.art.disc,size):null):stamper(carrier,item,size<600?800:1440);
  const reach=.92;
  const face = name=>layer(body,'pc-face pc-'+name);
  const front=face('front'),back=face('back');
  const skins=[];
  function panel(facePrint,side){
    const coat=face('coat pc-'+side);
    if(jewel)jewelPanel(facePrint,coat,item,side,size);
    else jacketPanel(facePrint,item,side,size);
    skins.push({parent:jewel?coat:facePrint,side});
    return finish(coat,jewel);
  }
  // Only allocate the two films on request. The print and its source pixels
  // stay untouched, even when the owner previews a different package.
  function setWear(visible){
    if(disposed)return;
    for(const skin of skins){
      if(visible&&!skin.film)skin.film=patina(skin.parent,jewel,item,skin.side,size);
      if(skin.film)skin.film.hidden=!visible;
    }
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
  let disposed=false,pull=0,pulled=false,frame=0,yaw=0,pitch=0,fit=.72;
  function pose(yawDegrees,pitchDegrees=0) {
    if(disposed)return;
    yaw=yawDegrees; pitch=pitchDegrees;
    const a=rad*yaw,b=rad*pitch,x=Math.sin(a),z=Math.cos(a);
    // Ease the record into its pocket on a turn so the edge is clear at 70°.
    // Translation is local to the package and precedes its world rotation.
    const facing=Math.max(0,Math.min(1,(z*Math.cos(b)-.36)/.53));
    const incidence=z*Math.cos(b);
    const facingEase=facing*facing*(3-2*facing);
    const amount=record?pull*facingEase:0;
    const reflection=Math.asin(Math.sin(b));
    let scale=1/(1+(1/fit-1)*amount),offset=-50*reach*amount;
    let span=1+reach*amount;
    if(carrier){
      const t=travel*(spread?1:facingEase),p=sleevePose(item,t,spread,medium);
      carrier.style.visibility=t>0?'inherit':'hidden';
      stage.classList.toggle('pc-extracted',t>0);
      if(t>0){
        span=p.span;
        scale=Math.min(spread?.91:1,fit/span);
        offset=100*p.shift;
        for(const sheet of paperFaces){
          sheet.style.width=sheet.style.height=100*p.paper+'cqw';
          sheet.style.setProperty('--pc-direction',p.direction);
          sheet.style.setProperty('--pc-slide',100*p.direction*(p.sleeveX+(p.direction<0?1:0))+'cqw');
          sheet.style.left=(50+100*p.sleeveX)+'%';
        }
        record(p,x,reflection);
      }
    }else record?.(amount,x,reflection);
    const transform='scale3d('+scale+','+scale+','+scale+') rotateX('+(spread?-5:pitch)+'deg) rotateY('+(spread?0:yaw)+'deg) translateX('+offset+'%)';
    body.style.transform=transform;
    if(spread&&travel)stage.style.setProperty('--pc-layout',transform);
    finishFront(x,incidence,reflection);
    finishBack(-x,-incidence,reflection);
    span=Math.abs(z)*span+depth/width*Math.abs(x);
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
    if(screen?.clientWidth&&host.clientWidth)fit=cd?Math.min(.94,Math.max(.45,.91*screen.clientWidth/(host.clientWidth*(1+reach)))):.92*screen.clientWidth/host.clientWidth;
    pose(yaw,pitch);
  }
  const observer=record&&screen&&typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;
  if(observer){observer.observe(screen);observer.observe(host)}
  resize();
  function setPulled(value){
    if(!cd){if(!value)setTravel(0,false);return}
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
    medium=next.medium||1;
    record=stamper(carrier,next,size<600?800:1440);
    pose(yaw,pitch);
  }
  function setTravel(value,open){
    travel=value;spread=open&&value>0;pose(yaw,pitch);
  }
  return {pose,setPulled,setTravel,changeRecord,setWear,destroy(){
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
export function pressedFace(item,size,reverse=false){
  const vinyl=document.createElement('canvas');
  vinyl.width=vinyl.height=size;
  const c=vinyl.getContext('2d'),tau=2*Math.PI;
  let seed=127+(item.edition||0)+(reverse?615:0);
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
  const map=pressingMap(item,Math.min(1024,size));
  if(map){
    // Both sides share the same inclusions. Only the material is mirrored.
    c.save();c.beginPath();c.arc(0,0,600,0,tau);c.clip();
    if(reverse)c.scale(-1,1);
    c.drawImage(map,-600,-600,1200,1200);map.width=0;c.restore();
    c.globalCompositeOperation='source-atop';
    circle(595,null,'#2615288c',5);circle(590,null,'#fff6',1.8);
  }else{
    const pvc=c.createLinearGradient(-264,-530,180,580);
    pvc.addColorStop(0,'#1a1b20');pvc.addColorStop(.31,'#08080a');
    pvc.addColorStop(.61,'#111116');pvc.addColorStop(1,'#060607');
    circle(599,pvc,'#161618',2);
    circle(595,null,'#030304',5);circle(590,null,'#2c2d30',1.8);
  }
  arc(598,3.8,1.96,'#eae6d59e',2.55);
  arc(597,.35,1.08,'#ebdbb85b',2.15);
  for(let r=581;r<590;r+=2)circle(r,null,'#aaa9a524',1);
  const ends=((item.edition||0)+Number(reverse))%2?[520,445,389,314,248]:[513,461,388,334,281,248];
  let edge=579;
  for(const end of ends){
    const value=15+Math.floor(rand()*10);
    if(!map)circle((edge+end)/2,null,'rgb('+value+','+value+','+(value+3)+')',edge-end);
    if(map)c.globalAlpha=.19;
    for(let r=end+.4;r<edge;r+=1.55+rand()*.78){
      circle(r,null,'rgba(1,1,3,'+(.34+rand()*.54)+')',1.25);
      circle(r+.78,null,'rgba(180,184,197,'+(.024+rand()*.114)+')',.69);
      arc(r+.85,rand()*tau,.08+rand()*.5,'#b3c5e317',.6);
    }
    if(map)c.globalAlpha=.47;
    circle(end,null,'#010103',2.2);circle(end-1.6,null,'#787984',.9);
    circle(end-3.5,null,'#040304',1.6);circle(end-5,null,'#35383f',1.1);
    c.globalAlpha=1;edge=end-6;
  }
  // Lead-out spiral, locked groove, pressing ring and hand-etched matrix code.
  c.beginPath();
  for(let n=0;n<1280;n++){
    const a=n*tau/320,r=243-31*n/1280;
    c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.strokeStyle='#c2cadd29';c.lineWidth=.9;c.stroke();
  circle(212,null,'#54555d',1.15);circle(201,null,'#060607',6);
  c.globalCompositeOperation='source-over';
  if(!item.public){
    const code=item.catalog+'·'+sideOf(item,reverse)+'1   '+item.year;
    c.save();c.rotate(1.33-.047*(code.length-1)/2);
    c.fillStyle='#bbbbbb7a';c.font='italic 12px monospace';c.textAlign='center';
    for(const ch of code){c.fillText(ch,0,-223,14);c.rotate(.047)}
    c.restore();
  }
  const full=!reverse&&!map&&item.art?.disc;
  if(full){
    c.save();c.beginPath();c.arc(0,0,593,0,tau);c.clip();
    c.drawImage(item.art.disc,-600,-600,1200,1200);
    c.restore();
  }
  if(!full||labelOf(item,reverse)){
    c.save();c.beginPath();c.arc(0,0,198,0,tau);c.clip();
    c.drawImage(lpPaper(item,Math.round(size*100/301.6),reverse),-198,-198,396,396);
    c.restore();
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
  c.globalCompositeOperation='destination-out';circle(12.9,'black');
  return vinyl;
}

function stamper(parent,item,size){
  const disc=layer(parent,'pc-disc');
  disc.append(pressedFace(item,size));
  const flare=layer(disc,'pc-disc-light');
  const contact=layer(disc,'pc-disc-contact');
  return (p,yaw,pitch)=>{
    disc.style.width=disc.style.height=100*p.lp+'cqw';
    disc.style.left=(50+100*p.discX)+'%';
    flare.style.transform='rotate('+(yaw*36+pitch*48)+'deg)';
    const distance=(p.discX-p.sleeveX)*p.direction;
    contact.style.opacity=String(Math.max(0,Math.min(1,(p.paper-distance)*10)));
    contact.style.transform='scaleX('+p.direction+') translateX('+(-100*distance)+'cqw)';
  };
}

// A thin surface film catches scattered light. Paper stress marks cluster
// near edges while shallow marks on clear plastic run across the cover.
function patina(parent,jewel,item,side,size){
  const film=document.createElement('canvas');
  film.className='pc-patina';
  film.width=film.height=Math.min(930,size);
  const g=film.getContext('2d');
  g.scale(film.width/1000,film.height/1000);
  let seed=491;
  for(const ch of (item.id??item.edition)+':'+side)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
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
  return film;
}
