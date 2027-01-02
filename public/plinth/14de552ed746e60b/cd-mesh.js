import {dials} from './equipment.js';
import {stock} from './optics.js';
import {mm} from './dimensions.js';
import {textureSheet} from './bay-mesh.js';
import {jewel,walnut} from './bay-stock.js';
import {printSurface,interior} from './pressings.js';
import {cdLayout,cdStand,cdButtons} from './cd-motion.js';

const tau=Math.PI*2;
const white=[1,1,1],shadow=[.055,.052,.054],ink=[.14,.135,.13],metal=[.75,.71,.64];
const glass=[.62,.65,.66],graphite=[.225,.222,.21],teal=[.55,1.35,1.09];
const flat=Array(4).fill([.991,.015]);
const tint=(rgb,k)=>rgb.map(x=>x*k);
const point=(uv,x,y)=>[uv[0][0]+x*(uv[1][0]-uv[0][0]),uv[0][1]+y*(uv[3][1]-uv[0][1])];
const crop=(uv,x,y,w,h)=>[point(uv,x,y),point(uv,x+w,y),point(uv,x+w,y+h),point(uv,x,y+h)];
function model(height){
  const {atlas,insert}=textureSheet(2048,height),data=[],finishes=[],segments={};
  function use(next){surface=next}
  function part(key,build){
    use(stock.matte);
    const start=data.length/8;build();segments[key]={start,count:data.length/8-start};
  }
  let surface=stock.matte;
  function quad(a,b,c,d,uv=flat,color=white,k=white4){
    for(let i=0;i<6;i++)finishes.push(surface);
    const p=[a,b,c,d];
    for(const i of [0,1,2,0,2,3]){
      const [x,y,z]=p[i];
      data.push(x*mm,y*mm,z*mm,...uv[i],...tint(color,k[i]));
    }
  }
  const white4=[1,1,1,1];
  function front(l,r,y,b,t,uv,color,k){
    quad([l,y,t],[r,y,t],[r,y,b],[l,y,b],uv,color,k);
  }
  function top(l,r,f,b,z,uv,color,k){
    quad([l,b,z],[r,b,z],[r,f,z],[l,f,z],uv,color,k);
  }
  function box(l,r,f,b,z,t,color,uv=flat){
    front(l,r,f,z,t,uv,color,[.93,1,.75,.73]);
    front(r,l,b,z,t,uv,tint(color,.6));
    top(l,r,f,b,z,uv,tint(color,.43));
    top(l,r,f,b,t,uv,color,[.86,.89,1,1]);
    for(const x of [l,r])quad([x,f,t],[x,b,t],[x,b,z],[x,f,z],uv,tint(color,x===r?.8:.59),[1,.9,.72,.83]);
  }
  // An annulus has real inside and outside edges. The hub remains visible
  // through the 15 mm hole when the disc is seated in either recess.
  function ring(x,y,r0,r1,z,t,color,uv,n=80){
    const p=(a,r,h)=>[x+r*Math.cos(a),y+r*Math.sin(a),h];
    const sample=(a,r)=>point(uv,.5+.5*r/r1*Math.cos(a),.5-.5*r/r1*Math.sin(a));
    for(let i=0;i<n;i++){
      const a=i*tau/n,b=(i+1)*tau/n;
      const wall=.65+.26*Math.sin(3*a)+.24*Math.cos(a);
      const ft=uv?[sample(a,r0),sample(a,r1),sample(b,r1),sample(b,r0)]:flat;
      quad(p(a,r0,t),p(a,r1,t),p(b,r1,t),p(b,r0,t),ft,color);
      if(z===t)continue;
      quad(p(a,r0,z),p(a,r1,z),p(b,r1,z),p(b,r0,z),flat,tint(color,.55));
      for(const r of [r0,r1])if(r)quad(p(a,r,t),p(b,r,t),p(b,r,z),p(a,r,z),flat,tint(color,wall));
    }
  }
  // Non-overlapping falloff bands on the receiving surface.
  function shade(l,r,f,b,z,blur){
    use(stock.shadow);
    const corners=d=>[[l-d,f-d,z],[r+d,f-d,z],[r+d,b+d,z],[l-d,b+d,z]];
    const a=corners(-.25),m=corners(blur*.26),e=corners(blur);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(a[i],a[j],m[j],m[i],flat,white,[.63,.63,.24,.24]);
      quad(m[i],m[j],e[j],e[i],flat,white,[.24,.24,0,0]);
    }
    top(l+.25,r-.25,f+.25,b-.25,z,flat,white,[.63,.63,.63,.63]);
  }
  function finish(){return {atlas,finishes:new Uint8Array(finishes),vertices:new Float32Array(data),...segments,ranges:[],destroy(){atlas.width=atlas.height=1}}}
  return {use,shade,part,quad,box,top,front,ring,insert,finish};
}

function tile(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d',{alpha:false});
  let seed=90;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  draw(g,rand);return canvas;
}
function blend(gradient,colors){
  colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
  return gradient;
}
// Chamfered recess and stamped cross slot, in panel coordinates.
function screw(g,x,y,r,angle){
  g.save();g.translate(x,y);g.scale(r,r);g.rotate(angle);
  g.fillStyle=blend(g.createRadialGradient(-.2,-.25,0,0,0,1),
    ['#f3eddd','#bfb6a7','#736d63','#49433c','#1d1b19']);
  g.beginPath();g.arc(0,0,1,0,tau);g.fill();
  g.fillStyle='#242320';g.fillRect(-.68,-.16,1.36,.32);g.fillRect(-.16,-.68,.32,1.36);
  g.restore();
}
function faceplate(){
  return tile(1900,460,(g,rand)=>{
    g.scale(5,5);g.translate(190,102);
    const rect=(x,z,w,h,color)=>{g.fillStyle=color;g.fillRect(x,-z,w,h)};
    const label=(title,x,z,size,color='#28251f',weight='600',width=140)=>{
      g.fillStyle=color;g.textAlign='center';g.font=weight+' '+size+'px Arial, sans-serif';g.fillText(title,x,-z,width);
    };
    rect(-190,102,380,92,blend(g.createLinearGradient(-190,-88,190,-41),
      ['#9b948b','#dcd9d0','#b3afa7','#ccc8bd','#dfdcd2','#a49c90']));
    for(let i=0;i<9000;i++)rect(rand()*438-244,10+rand()*92,4+rand()*64,.12,rand()<.5?'#675a4f13':'#ffffff22');
    rect(-190,102,380,92,blend(g.createLinearGradient(0,-102,0,-10),
      ['#fff0c644','#ffffff00','#fffbed00','#b19d7400','#382e2548']));
    rect(-190,102,380,1.3,'#fff6df');rect(-190,11,380,1,'#595244');
    label('P L I N T H',-164,82,8.4,'#221f1c','900',44);
    label('CD-90',-164,73.5,5);label('COMPACT DISC PLAYER',-54,81,5.9);
    label('16 BIT    •    DUAL D/A CONVERTER',-54,26,4.4);
    rect(38,95,146,45,'#4e4b45');rect(38,94,146,44,'#e1ddc9');
    rect(38.6,94.6,144.8,43.9,'#181714');
    rect(40,93,142,40,blend(g.createLinearGradient(100,-93,110,-53),
      ['#122226','#182d31','#0a181a','#071013','#0d2124']));
    rect(40,93,142,40,blend(g.createLinearGradient(42,-85,123,-57),
      ['#d6ffff00','#cbf8ff14','#c3eeff05','#dbffff00']));
    rect(40,93,142,40,blend(g.createLinearGradient(0,-93,0,-53),
      ['#030405ad','#08090800','#08090800','#0a0c0b00','#01030597']));
    rect(40,53.6,142,.6,'#a8b6a897');
    label('T R A C K',76,84,3.8,'#a4d5c7');label('M I N',119,84,3.8,'#a4d5c7');
    label('S E C',150,84,3.8,'#a4d5c7');
    for(const x of [65,78,107,120,140,153]){
      for(const z of [64.4,71.4,78.4])rect(x+1,z,7,1.4,'#67daa90c');
      for(const z of [70,77])for(const dx of [0,8])rect(x+dx,z,1.4,6,'#67daa90c');
    }
    rect(-182,65,11,10,blend(g.createRadialGradient(-176.5,-60,1,-176.5,-60,5),
      ['#f1882891','#ff912200']));
    rect(-179.7,61.65,6.4,3.3,'#554437');rect(-179.5,61.35,6,2.7,'#211d19');
    for(let j=0;j<8;j++)rect(45+j*2.7,59,1.5,1.2,'#90a69a');
    for(const {x,width,label:title} of cdButtons){
      label(title,x,41,3.6,'#2d2925','bold',width+5);
      rect(x-width/2-1,36,width+2,16,'#f1e4d7');rect(x-width/2-1,36.4,width+2,15.7,'#272522');
    }
    for(const x of [-185,185])for(const z of [16,97])screw(g,x,-z,1.9,rand()*3);
  });
}
function brushedTop(){
  return tile(688,494,(g,rand)=>{
    g.fillStyle=blend(g.createLinearGradient(0,0,688,230),['#323334','#555755','#464749','#373738','#4c4a48']);
    g.fillRect(0,0,688,494);
    for(let i=0;i<6300;i++){
      g.fillStyle=rand()<.5?'#ffffff0d':'#00000012';g.fillRect(rand()*752-64,rand()*494,12+rand()*72,.65);
    }
    for(const x of [0,673]){
      g.fillStyle=blend(g.createLinearGradient(x,0,x+15,0),x?
        ['#04030000','#06060678']:['#06060678','#04030000']);
      g.fillRect(x,0,15,494);
    }
    g.lineCap='round';
    for(let group=0;group<3;group++)for(let i=0;i<16;i++){
      const x=44+group*210+i*12;
      for(const [dy,w,c] of [[1.6,6.6,'#868782'],[0,6.6,'#1d1e20'],[.7,5,'#0e0e0e']]){
        g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,34+dy);g.lineTo(x,120+dy);g.stroke();
      }
    }
    for(const x of [13,675])for(const y of [16,246,475])screw(g,x,y,5,rand()*3);
    g.fillStyle=blend(g.createLinearGradient(0,435,0,494),['#00000000','#fbeadb0c','#00000065']);
    g.fillRect(0,435,688,59);
  });
}
function speaker(){
  return tile(460,520,(g,rand)=>{
    g.fillStyle='#261f1b';g.fillRect(0,0,460,520);
    for(let y=0;y<520;y+=2){
      g.fillStyle=rand()<.5?'#ccb08128':'#8c7c6822';g.fillRect(0,y,460,.8);
      for(let x=y%4;x<460;x+=4){
        g.fillStyle=rand()<.5?'#d2be993c':'#af88682d';g.fillRect(x,y,1.3,1.6);
      }
    }
    // Driver shadows follow the two actual baskets in millimetres.
    g.scale(460/370,520/602);
    for(const [z,r] of [[135,91],[401,151]]){
      g.fillStyle=blend(g.createRadialGradient(188,z+8,r-12,188,z+8,r+23),
        ['#070506f0','#070506be','#07050640','#07050600']);
      g.fillRect(0,0,370,602);
    }
    for(const [x,y] of [[1,0],[0,1]]){
      const wash=g.createLinearGradient(0,0,x*370,y*602);
      for(const [p,c] of [[0,'#100905ab'],[.056,'#00000000'],[.92,'#00000000'],[1,'#08060694']])wash.addColorStop(p,c);
      g.fillStyle=wash;g.fillRect(0,0,370,602);
    }
  });
}
function keyStrip(){
  return tile(720,80,g=>{
    for(const [i,{action}] of cdButtons.entries()){
      const x=i*144;
      g.fillStyle=blend(g.createLinearGradient(0,0,0,80),action==='toggle'?
        ['#fff6db','#e8bf7b','#c79b61','#8f6237']:['#f5f2e7','#d1d1cb','#aca99f','#878076']);
      g.fillRect(x,0,144,80);
      g.fillStyle='#292826';g.beginPath();
      if(action==='stop')g.fillRect(x+55,24,34,32);
      else if(action==='advance'){g.moveTo(x+72,20);g.lineTo(x+96,48);g.lineTo(x+48,48);g.fillRect(x+48,52,48,6)}
      else if(action==='toggle'){g.moveTo(x+53,20);g.lineTo(x+70,40);g.lineTo(x+53,60);for(let n=0;n<2;n++)g.fillRect(x+77+n*10,22,5,36)}
      else{
        const dir=action==='previous'?-1:1;
        g.fillRect(x+72+dir*16-3,22,6,36);
        g.moveTo(x+72-dir*15,22);g.lineTo(x+72+dir*12,40);g.lineTo(x+72-dir*15,58);
      }
      g.fill();
    }
  });
}
// The receiver shares the brushed CD chassis atlas. Only the two bulbs,
// switches, driver and needles move. The scale and engraving never redraw.
function receiverPlate(){
  return tile(1900,630,(g,rand)=>{
    g.scale(5,5);g.translate(190,-38);
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const label=(title,x,y,size=4.4,c='#29251d')=>{
      g.font='600 '+size+'px Arial, sans-serif';g.textAlign='center';g.fillStyle=c;g.fillText(title,x,y);
    };
    rect(-190,38,380,126,blend(g.createLinearGradient(-190,29,186,95),
      ['#a29a8c','#dbd5c9','#b1ac9f','#cdc7bb','#e1dacc','#a59d90']));
    for(let i=0;i<8900;i++)rect(rand()*440-250,38+rand()*126,4+rand()*72,.14,rand()<.5?'#52402e1a':'#fffaf929');
    rect(-190,38,380,1.3,'#fff9e9');rect(-190,162,380,2,'#736552');
    label('P L I N T H',-164,59,7.3);label('A–70',-164,68,5.3);
    label('P O W E R',-164,133);
    rect(-168,82.4,8,4.7,'#fff6e3');rect(-168,82,8,4.6,'#42362e');
    rect(-139,63,156,64,'#fff4d5');rect(-139,62,156,64,'#4b453d');rect(-138,63,154,62,'#191818');
    label('L',-99,57,4.7);label('R',-23,57,4.7);
    label('S T E R E O    I N T E G R A T E D    A M P L I F I E R',-61,145,4.8);
    label('S O U R C E',51,145);label('V O L U M E',136,151);
    for(const [i,t] of ['PHONO','CD','FM'].entries()){
      const a=(i-1)*.92;
      label(t,51+Math.sin(a)*31,106-Math.cos(a)*34,4);
      rect(50.4+Math.sin(a)*26,104-Math.cos(a)*26,1.2,2,'#222');
    }
    for(let i=0;i<=40;i++){
      const a=(i/40-.5)*4.7;
      g.save();g.translate(136,99);g.rotate(a);
      rect(-.35,-38.5,.7,i%4?1.5:3,'#3c3123');g.restore();
      if(!(i%8))label(String(2*i/8),136+Math.sin(a)*43,100.5-Math.cos(a)*43,4);
    }
    for(const {x,z,r} of Object.values(dials)){
      const grad=g.createRadialGradient(x+2,4-z,r*.64,x+2,4-z,r*1.35);
      rect(x-r*1.45,-z-r*1.45,r*3,r*3,blend(grad,['#2b1d12b9','#37201078','#40241400']));
    }
    for(const x of [-183,183])for(const y of [45,157])screw(g,x,y,2,rand()*3);
  });
}
function scalePrint(){
  return tile(760,560,g=>{
    g.scale(10,10);g.translate(38,53);
    g.fillStyle=blend(g.createRadialGradient(-1,-30,6,0,-28,46),['#ffedbc','#f7cf8e','#c0843c','#4f321c']);
    g.fillRect(-38,-53,76,56);
    for(let i=0;i<=32;i++){
      const a=-.76+i*1.52/32,red=i>=24;
      g.save();g.rotate(a);
      g.fillStyle=red?'#bf3213':'#29231e';
      g.fillRect(-.23,-36,.46,i%4?1.9:4);g.fillRect(-.96,-32,1.92,red?1.7:.6);
      if(!(i%4)){
        g.font='bold 4.1px Arial';g.textAlign='center';
        g.fillText(['−40','30','24','18','12','6','0','+3','+6'][i/4],0,-38);
      }
      g.restore();
    }
    g.fillStyle='#332217';g.textAlign='center';g.font='bold 7px Georgia, serif';g.fillText('VU',0,-17);
    g.font='3px Arial';g.fillText('0 dB   =   1.23 V',0,-10);
    g.fillStyle=blend(g.createLinearGradient(0,-4,0,3),['#453b2f','#2b2621','#100d0b']);g.fillRect(-38,-4,76,8);
    const recess=g.createLinearGradient(0,-53,0,3);
    for(const [p,c] of [[0,'#1d0c02bc'],[.11,'#21100315'],[.35,'#20150500'],[.78,'#10080300'],[1,'#130d06af']])recess.addColorStop(p,c);
    g.fillStyle=recess;g.fillRect(-38,-53,76,56);
    const reflection=g.createLinearGradient(-34,-37,4,-21);
    for(const [p,c] of [[0,'#ffffff00'],[.46,'#fffce315'],[.47,'#ffffff02'],[.54,'#ffffff10'],[.58,'#ffffff00'],[1,'#ffffff00']])reflection.addColorStop(p,c);
    g.fillStyle=reflection;g.fillRect(-38,-53,76,56);
  });
}
// Use a single planar texture for each turned face. Adjacent sectors sample
// the same texel even at the centre, where cylindrical UVs would pinch.
function turnedFace(radius){
  return tile(348,348,(g,rand)=>{
    const im=g.createImageData(348,348),data=im.data;
    const cuts=Array.from({length:250},()=>rand()-.5);
    const bump=x=>Math.exp(-x*x);
    for(let i=0;i<data.length;i+=4){
      const pixel=i/4,u=(pixel%348-173.5)/173.5,v=(Math.floor(pixel/348)-173.5)/173.5;
      const d=Math.sqrt(u*u+v*v),r=d*radius,grain=rand()-.5;
      let tone;
      if(!radius){
        const a=Math.atan2(v,u)-.5;
        const sheen=27*Math.cos(2*a)+9*Math.cos(4*a)+8*Math.sin(6*a);
        tone=185+sheen*Math.min(1,d*4)+cuts[Math.floor(173*d)]*20+grain*10;
        tone+=25*bump((d-.982)*120)-22*bump((d-.966)*110)-13*bump((d-1)*60);
        data[i]=tone*1.04;data[i+1]=tone*1.018;data[i+2]=tone*.972;
      }else{
        const large=radius===151,edge=radius-34,cap=large?44:24;
        const light=-(u*.56+v*.83)/d;
        if(r>edge){
          // A rolled rubber suspension. Its highlight travels across the
          // section, brighter at the lip facing the overhead light.
          const roll=(r-edge)/21;
          tone=19+16*Math.sin(Math.PI*Math.min(1,roll));
          tone+=(29+12*light)*bump((roll-.48-.23*light)*4.3)+grain*9;
        }else if(r>cap){
          const depth=Math.min(1,(r-cap)/12,(edge-r)/11);
          tone=((large?49:38)-15*light)*(.46+.54*depth)+grain*15;
          if(large&&r>74&&r<110)tone+=4*Math.sin((r-74)*tau/6);
        }else{
          const x=u*radius/cap,y=v*radius/cap;
          tone=17+15*(1-x*x-y*y)+36*bump(1.9*(x+.38))*bump(2*(y+.48))+grain*12;
        }
        data[i]=tone;data[i+1]=tone;data[i+2]=tone*.985;
      }
      data[i+3]=255;
    }
    g.putImageData(im,0,0);
  });
}
function knurl(){
  return tile(432,128,(g,rand)=>{
    g.fillStyle=blend(g.createLinearGradient(0,0,0,128),
      ['#645f58','#a6a296','#c5c2b9','#d5d1c5','#bbb6aa','#e3dfd8']);
    g.fillRect(0,0,432,128);
    for(let y=0;y<128;y++){
      g.fillStyle=rand()<.5?'#ffffff19':'#30281921';g.fillRect(0,y,432,.7);
    }
    for(let x=0;x<432;x+=9){
      g.fillStyle='#362f2738';g.fillRect(x,15,2.2,89);
      g.fillStyle='#ffffff2a';g.fillRect(x+2.2,15,2,89);
    }
    for(const y of [12,104,116]){
      g.fillStyle='#343027ae';g.fillRect(0,y,432,2);
      g.fillStyle='#fffef59a';g.fillRect(0,y+2,432,1.6);
    }
  });
}
function receiver({use,insert,part,box,front,quad}){
  const panel=insert(receiverPlate(),8,1032,1900,630),meter=insert(scalePrint(),8,1680,484,350);
  const dial=insert(turnedFace(0),508,1680,348,348),barrel=insert(knurl(),1600,1680,432,128);
  const woofer=insert(turnedFace(151),872,1680,348,348),tweeter=insert(turnedFace(91),1236,1680,348,348);
  const bolt=insert(tile(80,80,g=>{
    g.fillStyle='#191919';g.fillRect(0,0,80,80);screw(g,40,40,39,.32);
  }),1600,1824,80,80);
  // Revolve a profile in the vertical plane. The cone sits clear of the
  // grille through its full excursion. Adjacent rings share their rims.
  function turn(x,z,r,y,r2,y2,c,shine=0,n=64,texture,radius){
    const p=(a,r,y)=>[x+Math.sin(a)*r,y,z+Math.cos(a)*r];
    const sample=(a,r)=>point(texture,.5+.5*r/radius*Math.sin(a),.5-.5*r/radius*Math.cos(a));
    const gain=a=>1+shine*(.36*Math.cos(a+.6)+.19*Math.sin(3*a)+.16*Math.sin(5*a));
    for(let i=0;i<n;i++){
      const a=tau*i/n,b=tau*(i+1)/n;
      const ka=gain(a),kb=gain(b);
      let uv=flat;
      if(radius)uv=[sample(a,r),sample(b,r),sample(b,r2),sample(a,r2)];
      else if(texture)uv=crop(texture,(i*4%n)/n,0,4/n,1);
      quad(p(a,r,y),p(b,r,y),p(b,r2,y2),p(a,r2,y2),uv,c,[r?ka:1,r?kb:1,r2?kb:1,r2?ka:1]);
    }
  }
  const dark=[.11,.104,.10];
  part('receiver',()=>{
    use(stock.metal);
    box(-190,190,-31,-28,-164,-38,graphite);
    front(-190,190,-31.2,-164,-38,panel);
    box(-138,16,-35,-31.3,-125,-122.1,dark);
    box(-138,16,-35,-31.3,-65.9,-63,dark);
    for(const x of [-138,-64,12])box(x,x+(x===-64?6:4),-35,-31.3,-122.1,-65.9,dark);
    front(-137.5,15.5,-35.1,-123,-122.4,flat,[.4,.36,.33]);
    use(stock.matte);
    for(const x of [-99,-23])front(x-35,x+35,-31.6,-122,-66,meter,[.34,.4,.45]);
    front(-167,-161,-32,-86,-83,flat,dark);
    for(const {x,z,r} of Object.values(dials))turn(x,z,0,-32,r+2,-32,dark,0,48);
    // Cloth baffle, rubber suspension and four countersunk mounting screws.
    for(const [z,r,map] of [[-307,91,tweeter],[-573,151,woofer]]){
      use(stock.metal);
      turn(0,z,r,-29,r-2,-34,dark,.24);
      turn(0,z,r-2,-34,r-3.5,-35,metal,.74);
      turn(0,z,r-3.5,-35,r-12,-35,dark,.35);
      turn(0,z,r-12,-35,r-13,-35.5,graphite,.45);
      use(stock.matte);
      const skin=(a,h,b,k)=>turn(0,z,a,h,b,k,white,0,64,map,r);
      skin(r-13,-35.5,r-17,-41.8);
      skin(r-17,-41.8,r-23,-45);
      skin(r-23,-45,r-29,-43.7);
      skin(r-29,-43.7,r-34,-39);
      turn(0,z,r-34,-39,r-35,-30,dark,.28);
      for(const i of [-1,1])for(const j of [-1,1]){
        const a=i*(r-8)*.707,b=z+j*(r-8)*.707;
        turn(a,b,0,-36,3.3,-36,[.59,.57,.53],0,16,bolt,3.3);
      }
      if(r===91){
        skin(r-34,-39,29,-31);
        use(stock.metal);
        turn(0,z,29,-31,26,-32,[.67,.43,.23],.84);
        turn(0,z,26,-32,24,-33,[.88,.67,.4],.5);
        use(stock.matte);
        skin(24,-33,19,-43);skin(19,-43,12,-48);skin(12,-48,0,-50);
      }
    }
  });
  part('cone',()=>{
    const skin=(a,h,b,k)=>turn(0,-573,a,h,b,k,white,0,64,woofer,151);
    skin(120,-39,115,-39);skin(115,-39,82,-34.5);skin(82,-34.5,47,-32);
    turn(0,-573,47,-32,44,-33,dark,.32);
    skin(44,-33,39,-44);skin(39,-44,31,-51);skin(31,-51,18,-56);skin(18,-56,0,-58);
  });
  part('backlight',()=>{
    for(const x of [-99,-23])front(x-35,x+35,-32,-122,-66,meter,[1.22,1.13,.97]);
    front(-167,-161,-32.25,-86,-83,flat,[.48,1.35,.67],[1,1,.62,.62]);
    front(-166.4,-161.6,-32.4,-84.2,-83.6,flat,[.85,1.35,.86]);
  });
  part('needle',()=>{
    quad([-.36,0,37],[.36,0,37],[.64,0,0],[-.64,0,0],flat,[.23,.055,.028]);
    turn(0,0,0,-.2,2.2,-.2,dark,0,16);
    turn(0,0,0,-.4,1.3,-.4,metal,.3,16);
  });
  part('power',()=>{
    use(stock.metal);
    turn(-164,-107,10,-33,10,-40,graphite,.85,32);
    turn(-164,-107,10,-40,8.5,-41,metal,.5,32);
    turn(-164,-107,8.5,-41,0,-41,graphite,0,32,dial,8.5);
  });
  for(const name of ['source','level'])part(name,()=>{
    const {r,y}=dials[name];
    use(stock.metal);
    turn(0,0,r,-33-y,r,2,white,.78,96,barrel);
    turn(0,0,r,2,r-1,.55,[.84,.81,.76],.79,96);
    turn(0,0,r-1,.55,r-2,0,[.96,.94,.88],.6,96);
    turn(0,0,r-2,0,0,0,white,0,96,dial,r-2);
    front(-1.06,1.06,-.18,r*.55,r-1,flat,white);
    front(-.95,.84,-.3,r*.56,r-1,flat,dark);
  });
}

export function createPlayerMesh(){
  const {use,shade,insert,part,box,front,top,ring,quad,finish}=model(2048);
  const panel=insert(faceplate(),8,8,1900,460),grain=insert(walnut(0),8,484,780,116);
  const trim=crop(insert(walnut(1),8,616,780,116),0,0,1,.5);
  const grille=insert(speaker(),1536,484,460,520),vent=insert(brushedTop(),820,484,688,494);
  const keys=insert(keyStrip(),8,750,720,80);
  const badge=insert(tile(338,86,(g,rand)=>{
    g.fillStyle=blend(g.createLinearGradient(0,0,338,34),['#94653c','#e3c697','#b7955f','#c4a676']);
    g.fillRect(0,0,338,86);g.strokeStyle='#57452e';g.lineWidth=3;g.strokeRect(7,7,324,72);
    g.fillStyle='#33271a';g.textAlign='center';g.font='bold 34px Arial';g.fillText('P L I N T H',169,56);
    for(const x of [25,313])screw(g,x,43,9,rand()*3);
  }),1696,1824,338,86);
  const tray=insert(tile(720,80,g=>{
    g.fillStyle=blend(g.createLinearGradient(0,0,720,100),['#4c4a49','#201f1e','#393835','#292728']);g.fillRect(0,0,720,80);
    g.font='bold 22px Arial';g.fillStyle='#e3dbc6';g.textAlign='center';g.fillText('C O M P A C T    D I S C',360,47);
    g.fillStyle='#b9aa89';g.fillRect(24,38,172,2);g.fillRect(524,38,172,2);
  }),8,850,720,80);
  part('deck',()=>{
    const {left:l,right:r,front:f,back:b}=cdStand;
    box(l+15,r-15,f+11,b-8,-850,-806,ink);
    use(stock.wood);
    // Along-grain length follows each board's long axis. Lay adjacent
    // leaves of veneer over wide panels instead of stretching one strip.
    function board(left,right,near,far,bottom,height){
      function face(a,b,c,d,tone){
        const distance=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
        if(distance(a,b)<distance(a,d))[a,b,c,d]=[a,d,c,b];
        const length=distance(a,b),width=distance(a,d),count=Math.ceil(width/116);
        const u=Math.min(1,length/780),v=width/(116*count);
        const along=(x,y,j)=>x.map((s,i)=>s+(y[i]-s)*j/count);
        for(let i=0;i<count;i++){
          const offset=(i*.39+.21)%1;
          const uv=crop(grain,(1-u)*offset,(1-v)*(1-offset),u,v);
          if(i%2)uv.reverse();
          quad(along(a,d,i),along(b,c,i),along(b,c,i+1),along(a,d,i+1),uv,tint(white,tone));
        }
      }
      const rim=z=>[[left,near,z],[right,near,z],[right,far,z],[left,far,z]];
      const a=rim(height),b=rim(bottom);
      face(...a,1);face(...b,.41);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;face(a[i],a[j],b[j],b[i],[.92,.8,.54,.67][i]);
      }
    }
    board(l+4,r-4,f+5,b-3,-806,-24);
    board(l,r,f,b,-25,0);
    front(l,r,f-.2,-25,0,trim);
    // Continue the recessed brass stringing across the matching stereo top.
    use(stock.metal);
    const line=[.76,.49,.235];
    box(l,r,f-1.6,f-.4,-18.4,-15.3,line);
    use(stock.wood);
    front(l+21,r-21,f+4.8,-39,-25,crop(grain,.12,.43,.5,.12),white,[.42,.42,.8,.8]);
    for(const x of [l+4,r-21])board(x,x+17,f-1,f+7,-797,-25);
    use(stock.matte);
    box(-194,194,f-2,f+7,-785,-38,shadow);
    front(-185,185,f-2.2,-774,-172,grille);
    box(-193,193,f-3,f+5,-791,-782,metal);
    use(stock.metal);
    box(111,172,f-5,f-1,-746,-729,[.53,.39,.22]);
    front(111.4,171.6,f-5.2,-745.6,-729.4,badge);
    // Feet, side cheeks and a dark cavity behind the slot.
    for(const x of [-159,159])for(const y of [39,223]){
      ring(x,y,0,19,0,10,ink,null,24);ring(x,y,0,19.5,5,7,metal,null,24);
    }
    use(stock.wood);
    for(const x of [-200,190])board(x,x+10,-1,270,9,102);
    use(stock.metal);
    box(-190,190,0,270,10,46,ink);
    box(-190,190,0,270,70,102,ink);
    box(-190,-136,0,270,46,70,shadow);
    box(28,190,0,270,46,70,shadow);
    box(-136,28,159,270,46,70,shadow);
    top(-190,190,7,270,102.1,vent);
    top(-190,190,-.28,7,102.1,flat,metal);
    // Fold the brushed faceplate over the top edge of the enclosure.
    front(-190,190,-.28,101.4,102.1,flat,metal);
    function plate(l,r,z,t){
      front(l,r,-.12,z,t,crop(panel,(l+190)/380,(102-t)/92,(r-l)/380,(t-z)/92));
    }
    plate(-190,190,10,46);plate(-190,190,70,102);plate(-190,-136,46,70);plate(28,190,46,70);

    front(-179,-174,-.3,59,61,flat,[1,.59,.19],[1,1,.8,.8]);
    front(-178.6,-174.4,-.44,60,60.7,flat,[1,.82,.39]);
    front(-170,-150,-.3,59.3,60.6,flat,graphite);
  });
  receiver({use,insert,part,box,front,quad});
  cdButtons.forEach(({x,width:w,action},i)=>part('key'+action,()=>{
    use(stock.metal);
    const l=x-w/2,r=x+w/2;
    box(l,r,-3.3,0,21.5,35,graphite);
    const rim=(a,y)=>[[l+a,y,35-a],[r-a,y,35-a],[r-a,y,21.5+a],[l+a,y,21.5+a]];
    const a=rim(0,-3.3),b=rim(.78,-4.12);
    for(let k=0;k<4;k++){
      const j=(k+1)%4;
      quad(a[k],a[j],b[j],b[k],flat,tint(metal,[1.34,.87,.55,1.05][k]));
    }
    quad(...b,crop(keys,.2*i+.006,.03,.188,.94));
  }));
  part('deckShade',()=>shade(-186,186,8,262,.12,22));
  part('window',()=>{
    use(stock.glass);
    front(40,182,-.55,53,93,flat,white);
    for(const x of [-99,-23])front(x-35,x+35,-34.85,-122,-66,flat,white);
  });
  part('drawer',()=>{
    use(stock.plastic);
    box(-78,78,-70,83.8,-11,-4,ink);
    box(-80,80,-75,-69,-12,8,graphite);
    front(-79.8,79.8,-75.1,-11.8,7.8,tray);
    front(-79.8,79.8,-75.16,7.2,7.8,flat,[.46,.44,.41]);
    ring(0,0,0,60.7,-3.95,-3.95,shadow);
    ring(0,0,60.8,65,-4,.38,graphite);
    ring(0,0,61.1,61.7,.39,.39,metal);
    ring(0,0,20,58,-4,-.61,ink);
    ring(0,0,0,7.1,-4,-.22,graphite,undefined,36);
    for(const x of [-78,72]){
      box(x,x+6,-69,83.8,-4,1,graphite);
      top(x+1,x+1.6,-68,82,1.05,flat,glass);
    }
  });
  // Independent characters keep the display live without repainting, uploading
  // or rebuilding the cabinet when the clock ticks or the track changes.
  for(const [digit,strips] of ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'].entries()){
    part('digit'+digit,()=>{
      for(const s of strips){
        const [u,v,w,h]=({a:[1,14,7,1.4],b:[8,8,1.4,6],c:[8,1,1.4,6],d:[1,0,7,1.4],e:[0,1,1.4,6],f:[0,8,1.4,6],g:[1,7,7,1.4]})[s];
        front(u,u+w,-.35,v,v+h,flat,teal);
      }
    });
  }
  part('colon',()=>{for(const z of [67,73])front(134,136,-.36,z,z+2,flat,teal)});
  part('play',()=>quad([49,-.35,76],[57,-.35,71],[49,-.35,66],[49,-.35,76],flat,teal));
  part('pause',()=>{for(const x of [49,54])front(x,x+2.6,-.35,67,75,flat,teal)});
  part('empty',()=>{for(const x of [66,79,109,122,141,154])front(x,x+7,-.35,70,71.5,flat,[.29,.58,.5])});
  return finish();
}

export function lacquer(item){
  return tile(1024,1024,(g,rand)=>{
    g.translate(512,512);
    if(item.art?.disc)g.drawImage(item.art.disc,-512,-512,1024,1024);
    else{
      const tones=['#b1afb4','#eee6dc','#bdd5de','#f3e7d5','#929294','#cbc6ca','#ded2bd','#d5ecde','#959aa7','#b1afb4'];
      const glow=g.createConicGradient?.(1.2,0,0)||g.createLinearGradient(-512,0,512,0);
      g.fillStyle=blend(glow,tones);g.fillRect(-512,-512,1024,1024);
      g.textAlign='center';g.fillStyle='#252224';
      g.font='bold 59px Arial';g.fillText(item.artist,0,-280,645);
      g.font='43px Georgia';g.fillText(item.title,0,-210,790);
      g.font='bold 21px Arial';g.fillText('C O M P A C T   D I S C',0,287,600);
      if(item.kind==='double'){
        g.strokeStyle=item.medium===2?item.accent:item.color;g.lineWidth=22;
        g.beginPath();g.arc(0,0,466,0,tau);g.stroke();
        g.font='900 96px Arial';g.fillText('0'+(item.medium||1),292,36,150);
        g.font='bold 19px Arial';g.fillText('P L I N T H',-293,7,130);
      }
      g.font='18px Arial';g.fillText([item.catalog,item.year].filter(Boolean).join('    /    '),0,330,530);
      for(let i=0;i<20000;i++){g.fillStyle='#1b13140b';g.fillRect(rand()*1024-512,rand()*1024-512,1,1)}
    }
    const film=blend(g.createLinearGradient(-450,-220,400,320),['#4d277111','#c9fbff20','#ffffff00','#ffc77022','#ffffff00','#e6fff34d','#00000018']);
    g.fillStyle=film;g.fillRect(-512,-512,1024,1024);
    for(const [r,w,color] of [[504,8,'#484854'],[497,3,'#fef4ef'],[168,3,'#15141c90'],[161,6,'#fdf7ec70'],[126,5,'#4e4b5260'],[72,3,'#ede5da']]){
      g.beginPath();g.arc(0,0,r,0,tau);g.lineWidth=w;g.strokeStyle=color;g.stroke();
    }
  });
}
function liner(item){
  if(item.readerBack)return tile(670,574,g=>g.drawImage(item.readerBack,0,0,670,574));
  if(item.art?.back)return printSurface(item,'back',574);
  return tile(670,574,g=>{
    g.fillStyle=item.color;g.fillRect(0,0,670,574);
    g.strokeStyle=item.ink;g.fillStyle=item.ink;
    g.globalAlpha=.23;
    for(let i=0;i<17;i++){
      g.beginPath();g.arc(335,287,125+5*i,0,tau);g.stroke();
    }
    g.globalAlpha=.86;g.textAlign='center';
    g.font='bold 20px Arial';g.fillText(item.artist,335,276,216);
    g.font='italic 22px Georgia';g.fillText(item.title,335,306,211);
    g.font='bold 14px Arial';g.fillText([item.catalog,item.year].filter(Boolean).join('     /     '),335,540,490);
    g.fillStyle=blend(g.createLinearGradient(0,0,664,0),['#00000045','#ffffff0a','#ffffff00','#10090024']);g.fillRect(0,0,670,574);
  });
}
export function createCDMesh(item){
  const {use,shade,insert,part,quad,box,front,top,ring,finish}=model(1536);
  const {w,h,d,x,hinge}=cdLayout(item);
  const disc=insert(lacquer(item),8,8,992,992);
  const digi=item.kind==='digipak';
  const outside=insert(jewel({...item,obi:false},992),1016,8,992,873);
  const twin=item.kind==='double';
  const other=twin?insert(lacquer({...item,medium:item.medium===2?1:2,art:{disc:item.otherDisc}}),1016,901,612,612):null;
  const inside=twin?null:insert(digi?interior(item,0):liner(item),1016,901,670,574);
  const under=digi?insert(interior(item,1),8,1016,560,500):null;
  const line=hinge-102,f=-h/2,b=h/2;
  part('base',()=>{
    use(stock.plastic);
    box(.08,w-.08,f+1.15,b-1.15,.28,line-3,graphite);
    if(digi){
      use(stock.paper);
      box(0,w,f,b,.1,.76,white);
      top(.4,w-.4,f+.4,b-.4,line-2.95,under);
      use(stock.plastic);
    }else top(1,w-1,f+1,b-1,line-2.95,flat,ink);
    // Moulded perimeter, toothed release, data-side recess and hinge lugs.
    for(const y of [f,b-1.1]){
      box(0,w,y,y+1.1,.35,line-.15,glass);
      box(1.3,w-1.3,y-.1,y+1.2,.88,1.3,graphite);
      box(1.3,w-1.3,y-.1,y+1.2,line-1.42,line-1.1,white);
    }
    for(const u of [0,w-1.15])box(u,u+1.15,f+1.1,b-1.1,.35,line-.12,glass);
    for(let i=0;!digi&&i<14&&1.7+i*.83<x-61;i++)box(1.7+i*.83,2+i*.83,f+2,b-2,line-3,line-.5,graphite);
    if(!digi)ring(x,0,0,60.6,line-2.91,line-2.91,shadow);
    else ring(x,0,59.7,60.6,line-2.91,line-2.91,glass);
    ring(x,0,60.6,61.55,line-2.92,line-.3,graphite);
    ring(x,0,16,19,line-2.9,line-2.11,graphite);
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      ring(x+5.9*Math.cos(a),5.9*Math.sin(a),0,1.3,line-2.9,line-.18,graphite,null,6);
    }
    ring(x,0,0,4.7,line-2.9,line-.76,graphite,null,24);
  });
  part('lid',()=>{
    use(stock.paper);
    if(digi){
      box(0,w,f,b,0,.84,[.84,.77,.68]);
      top(0,w,f,b,.89,outside);
      top(w,0,f,b,-.06,inside);
      return;
    }
    const z=twin?d-line-.9:0;
    box(1.2,w-1.2,f+1.3,b-1.3,z,z+.42,ink);
    top(1.2,w-1.2,f+1.3,b-1.3,z+.46,outside);
    if(twin){
      use(stock.plastic);
      box(1,w-1,f+1,b-1,2.95,Math.max(3,z),graphite);
      ring(x,0,0,60.6,2.91,2.91,shadow);
      ring(x,0,60.6,61.55,.3,2.92,graphite);
      ring(x,0,16,19,2.11,2.9,graphite);
      for(let j=0;j<12;j++){
        const a=j*tau/12;
        ring(x+5.9*Math.cos(a),5.9*Math.sin(a),0,1.3,.18,2.9,graphite,null,6);
      }
    }else top(w-2,2,f+2,b-2,-.12,inside);
  });
  part('guides',()=>{
    if(digi)return;
    use(stock.plastic);
    for(const y of [f,b-1])box(.7,w-.7,y,y+1,0,d-line,glass);
    for(const y of [f+1,b-5])for(const u of [25,Math.min(w-25,101)])
      box(u,u+8,y,y+4,-.78,-.57,glass);
  });
  if(other)part('other',()=>{
    use(stock.disc);
    ring(0,0,7.5,60,-.6,.6,white,other,128);
    ring(0,0,7.5,8.2,.64,.64,glass);
  });
  part('disc',()=>{
    use(stock.disc);
    ring(0,0,7.5,60,-.6,.6,white,disc,128);
    ring(0,0,7.5,8.2,.64,.64,glass);
  });
  part('shade',()=>shade(0,w,f,b,.19,7));
  part('lidShade',()=>shade(-w,0,f,b,.19,13));
  part('glaze',()=>{
    if(digi)return;
    use(stock.glass);
    const z=d-line;
    top(0,w,f,b,z);
    for(const x of [0,w])quad([x,f,z],[x,b,z],[x,b,0],[x,f,0]);
    for(const y of [f,b])front(0,w,y,0,z,flat,white);
  });
  return finish();
}
