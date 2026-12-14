import {grainAt} from './surface-detail.js';
import {photoPlate} from './bay-plates.js';
import {printSurface,dressCover,obiPrints} from './pressings.js';

// Build once, in print coordinates. The optical edges are in the texture so
// even the sub-millimetre catches can be filtered at viewing distance.
const create=(w,h=w)=>{
  const tile=document.createElement('canvas');
  tile.width=w;tile.height=h;return tile;
};
function wash(g,axis,stops,x=0,y=0,w=g.canvas.width,h=g.canvas.height){
  const color=g.createLinearGradient(...axis);
  for(const [p,c] of stops)color.addColorStop(p,c);
  g.fillStyle=color;g.fillRect(x,y,w,h);
}
function grit(g,seed,amt,veneer=false){
  const {width:w,height:h}=g.canvas,im=g.getImageData(0,0,w,h);
  const a=im.data;
  for(let i=0;i<a.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    let k=amt*((seed>>>24)/255-.5);
    if(veneer){
      const x=(i>>2)%w,y=(i>>2)/w|0;
      // Long-cut veneer with dark pores under the varnish. Preserve the
      // highlights and shadows already painted into the cushion profile.
      const grain=grainAt(0,x/799,y/318,.002);
      k+=grain*Math.min(59,a[i]*.39);
    }
    a[i]+=k;a[i+1]+=k;a[i+2]+=k;
  }
  g.putImageData(im,0,0);
}
function stress(g,item){
  let seed=item.edition+171;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  g.save();
  for(let side=0;side<4;side++){
    for(let i=0;i<150;i++){
      const x=rand()*1000;
      const wear=1+3.1*Math.pow(Math.abs(x-500)*.002,7);
      g.fillStyle=rand()<.52?'#3922129e':'#ffecd6a6';
      g.fillRect(x,rand()*wear,rand()*8+.6,rand()*wear+.4);
    }
    for(let i=0;i<8;i++){
      const x=rand()*1000,s=rand()*12-6,run=13+rand()**3*44;
      for(let j=0;j<2;j++){
        g.beginPath();g.moveTo(x+j,1);
        g.quadraticCurveTo(x+s*2+j,run*.42,x+s*3+j,run);
        g.lineWidth=.9;g.strokeStyle=j?'#f8e6c155':'#160a054f';g.stroke();
      }
    }
    g.translate(1000,0);g.rotate(Math.PI/2);
  }
  g.restore();
}
export function board(item,n){
  const art=printSurface(item,'front',n);
  const g=art.getContext('2d',{willReadFrequently:true});
  g.resetTransform();g.save();g.scale(n/1000,n/1000);
  // Translucent folded stock, a hairline stress ridge, and a trace of the LP
  // inside the pocket. The end grain is deliberately irregular.
  wash(g,[0,0,1000,0],[[0,'#1f0f09aa'],[.002,'#ffefd480'],[.006,'#ffefdf22'],[.014,'#281d1550'],[.02,'#fff6ed1b'],[.04,'#fff1c500'],[.9,'#5c4a4300'],[.977,'#211d1c23'],[.993,'#ffffef17'],[1,'#29170e8c']],0,0,1000,1000);
  if(item.gatefold)wash(g,[15,0,32,0],[[0,'#746a5100'],[.4,'#29191061'],[.63,'#e1c5a547'],[1,'#fff6ec00']],15,0,17,1000);
  const ring=g.createRadialGradient(504,501,416,504,501,506);
  for(const [p,c] of [[0,'#00000000'],[.56,'#1a120b04'],[.69,'#d9bebb0e'],[.76,'#fff8e918'],[.78,'#e0cba308'],[.86,'#110e0e1e'],[1,'#00000000']])ring.addColorStop(p,c);
  g.fillStyle=ring;g.fillRect(0,0,1000,1000);
  wash(g,[0,0,0,1000],[[0,'#2513073b'],[.003,'#fff9d732'],[.008,'#150c0844'],[.13,'#160b0000'],[.91,'#200e0000'],[.987,'#14080116'],[1,'#09040778']],0,0,1000,1000);
  stress(g,item);g.restore();grit(g,215+item.edition,9);
  return dressCover(art,item);
}

const crystal=[[0,'#12100e'],[.09,'#fdfaf0'],[.17,'#818991'],[.27,'#494744'],[.41,'#201e1c'],[.61,'#979791'],[.78,'#343334'],[.88,'#dddacb'],[1,'#252426']];
const flange=[[0,'#030304'],[.17,'#5f615f'],[.28,'#242527'],[.71,'#111113'],[.94,'#0e0e0f'],[1,'#a8a9a7']];
export function jewel(item,w){
  if(['digipak','box'].includes(item.kind))return board(item,w);
  const tile=create(w,Math.round(w*125/142)),g=tile.getContext('2d',{willReadFrequently:true});
  const rect=(color,...args)=>{g.fillStyle=color;g.fillRect(...args)};
  g.save();g.scale(w/1420,tile.height/1250);
  rect('#1f1f20',0,0,1420,1250);
  g.drawImage(printSurface(item,'front',w),192,25,1200,1200);
  wash(g,[0,0,0,1250],[[0,'#111111ee'],[.032,'#110b0a4b'],[.05,'#06040204'],[.92,'#25151000'],[.98,'#110a0361'],[1,'#000000']],0,0,1420,1250);
  wash(g,[15,0,174,0],flange,8,7,181,1236);
  for(let x=23;x<168;x+=9.9){
    rect('#000000e5',x,25,4,1196);
    rect('#eaf6ff50',x+4,25,2.7,1196);
  }
  wash(g,[160,0,196,0],crystal,160,20,36,1210);
  for(const y of [0,1221])wash(g,[0,y,0,y+29],crystal,0,y,1420,29);
  for(const x of [0,1393])wash(g,[x,0,x+27,0],crystal,x,0,27,1250);
  for(const y of [29,1178])for(const x of [291,1150]){
    rect('#00000044',x+3,y+3,105,46);
    wash(g,[x,y,x+.22,y+42],[[0,'#c7dee255'],[.23,'#fdf6e51b'],[.8,'#eee8df25'],[.89,'#fffcf2aa'],[1,'#0b07085f']],x,y,104,42);
    rect('#e5f9ff9d',x,y,4,38);
  }
  for(const y of [39,1130]){
    rect('#0b0c0e',25,y,128,81);
    wash(g,[0,y,0,y+80],[[0,'#dddfe383'],[.16,'#08091124'],[.69,'#75685959'],[.86,'#e1e4e6c3'],[1,'#0b0b0e']],29,y,117,80);
  }
  // Radiused mould seams and clear ribs just outside the insert.
  for(const x of [198,1376]){
    rect('#fbffff80',x,49,2,1150);rect('#0d142144',x+2,49,3,1150);
    for(const y of [81,1114]){
      for(let j=0;j<6;j++){
        rect('#0b101780',x-3,y+j*8,12,4);
        rect('#ecf3ffac',x-3,y+j*8,12,1.5);
      }
    }
  }
  // The thumb catch refracts a thin sliver of the liner.
  g.beginPath();g.ellipse(1397,625,34,205,0,Math.PI/2,1.5*Math.PI);
  g.strokeStyle='#e4f2ffc0';g.lineWidth=5;g.stroke();g.fillStyle='#19212945';g.fill();
  g.restore();grit(g,254+item.edition,5);
  return dressCover(tile,item);
}
export function binding(item,height=item.public?672:1280){
  // Hundreds of narrow inserts can share one sheet. Print public strips at
  // their target height rather than allocating an inspector-size canvas each.
  const wrap=obiPrints(item);
  const cd=!wrap&&item.format==='cd'&&!['digipak','box'].includes(item.kind),tile=create(Math.round(94*height/1280),height);
  const g=tile.getContext('2d',{willReadFrequently:true});
  const left=cd?14:0,right=94-left,art=wrap?wrap.edge:printSurface(item,'spine',item.public?height:1200);
  g.scale(tile.width/94,height/1280);
  g.fillStyle=item.color;g.fillRect(0,0,94,1280);
  if(art)g.drawImage(art,left,0,right-left,1280);
  if(cd){
    for(const x of [0,80]){
      wash(g,[x,0,x+14,0],crystal,x,0,14,1280);
      for(const y of [33,1147])wash(g,[0,y,0,y+94],flange,x,y,14,94);
    }
    if(item.kind==='double'){
      for(const x of [9,82])wash(g,[x,0,x+3,0],[[0,'#1b1716d9'],[1,'#fdffff94']],x,0,3,1280);
    }
    for(const y of [0,1263])wash(g,[0,y,0,y+17],crystal,0,y,94,17);
    wash(g,[0,0,94,0],[[0,'#00000083'],[.23,'#1111112b'],[.35,'#f3f5ff1c'],[.58,'#fcfff900'],[.85,'#00000038'],[1,'#1d0f0b5b']],0,0,94,1280);
    wash(g,[0,490,128,675],[[0,'#edf5ff00'],[.08,'#f3feff2b'],[.55,'#ffffff0d'],[.57,'#ffffff00'],[1,'#ffffff00']],0,0,94,1280);
  }else{
    wash(g,[0,0,94,0],[[0,'#00000094'],[.075,'#34251f63'],[.14,'#ebe2d32b'],[.27,'#fff7ee06'],[.7,'#fffdf203'],[.88,'#ebdcc61a'],[1,'#09060591']],0,0,94,1280);
  }
  // Keep the pixel pass in device space on software canvas backends.
  g.resetTransform();
  grit(g,item.edition+63,cd?8:16);
  return tile;
}

// Use the same photographed walnut veneer as the room. One band is for
// shelves and end grain, the other supplies clean lengths of furniture trim.
export function walnut(row){
  const tile=create(1248,180),g=tile.getContext('2d',{willReadFrequently:true});
  const sheet=photoPlate('wood');
  if(sheet){
    g.drawImage(sheet,7,row?53:620,994,154,0,0,tile.width,tile.height);
  }else{
    g.fillStyle='#885239';g.fillRect(0,0,tile.width,tile.height);
  }
  g.globalCompositeOperation='multiply';
  wash(g,[0,0,1248,0],[[0,'#b48461'],[.12,'#ffc399'],[.46,'#ffd9a8'],[.8,'#ffecce'],[1,'#c18b69']]);
  g.globalCompositeOperation='source-over';
  if(row){
    // Cushion moulding. A convex lacquered lip, a narrow recessed channel
    // and a little end wear, all in the same piece of wood.
    for(let i=0;i<2;i++){
      const y=i*90;
      wash(g,[0,y,0,y+90],[[0,'#14080178'],[.08,'#ebc8a05a'],[.117,'#f3d9b477'],[.15,'#ba744030'],[.20,'#ffffff00'],[.5,'#1309023b'],[.57,'#1d0b0535'],[.65,'#190c03c0'],[.69,'#e28f5259'],[.74,'#6736110a'],[1,'#0e0603c9']],0,y,1248,90);
      wash(g,[0,0,1248,0],[[0,'#160b07aa'],[.03,'#19090333'],[.4,'#1e060411'],[.69,'#cba58215'],[.74,'#eabc9d1c'],[.9,'#0d040323'],[1,'#18131196']],0,y,1248,90);
    }
  }
  grit(g,654+row,10,true);
  return tile;
}
export function bronze(){
  const tile=create(190,224),g=tile.getContext('2d',{willReadFrequently:true});
  wash(g,[0,0,190,0],[[0,'#371d11'],[.06,'#745535'],[.14,'#dcac68'],[.2,'#fff6ca'],[.29,'#e1ae63'],[.52,'#9b682d'],[.65,'#976125'],[.88,'#563518'],[.96,'#bf9356'],[1,'#442d17']]);
  wash(g,[0,0,55,190],[[0,'#14090196'],[.29,'#ffdda02e'],[.38,'#f9c99005'],[.54,'#14050144'],[.74,'#14050110'],[.9,'#ecc58721'],[1,'#1909048a']]);
  grit(g,3127,41);return tile;
}
