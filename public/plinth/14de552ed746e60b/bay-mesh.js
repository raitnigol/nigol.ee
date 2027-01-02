import {bounds} from './visibility.js';
import {stock} from './optics.js';
import {discMesh,travelingPrint,fitsInner,innerMesh} from './lp-motion.js';
import {board,jewel,binding,walnut,bronze} from './bay-stock.js';
import {slots,bayPoint} from './bay-layout.js';
import {BAY,BAYS} from './bay-anchors.js';
import {standPoint} from './sleeve-display.js';
import {makeDeskBack,deskBack} from './desk-back.js';

// 26.67 MiB including mipmaps, with extra resolution for face-out records.
// A second, 2.67 MiB texture is reserved only for the copy in hand or on the desk.
const white=[1,1,1];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const tone=(color,k)=>color.map(v=>v*k);
const crop=(uv,x,y,w,h)=>{
  const u=(uv[1][0]-uv[0][0]),v=uv[3][1]-uv[0][1];
  return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b])=>[uv[0][0]+a*u,uv[0][1]+b*v]);
};
export function textureSheet(W,H,alpha=false){
  const atlas=document.createElement('canvas');
  atlas.width=W;atlas.height=H;
  const g=atlas.getContext('2d',{alpha});
  g.fillStyle='#fff';g.fillRect(0,0,W,H);
  g.imageSmoothingQuality='high';
  const papers=new Map();
  function insert(page,x,y,w,h){
    if(x<5||y<5||w<1||h<1||x+w+5>W||y+h+5>H)throw Error('Shelf texture exceeds sheet');
    if(alpha)g.clearRect(x-5,y-5,w+10,h+10);
    g.drawImage(page,x,y,w,h);
    // Bleed the tile edges and corners directly from its source. Sampling the
    // sheet itself here can require a full 20 MiB snapshot for each strip.
    const u=page.width,v=page.height;
    g.imageSmoothingEnabled=false;
    for(const [row,outY] of [[0,y-5],[v-1,y+h]]){
      g.drawImage(page,0,row,u,1,x,outY,w,5);
      g.drawImage(page,0,row,1,1,x-5,outY,5,5);
      g.drawImage(page,u-1,row,1,1,x+w,outY,5,5);
    }
    g.drawImage(page,0,0,1,v,x-5,y,5,h);
    g.drawImage(page,u-1,0,1,v,x+w,y,5,h);
    g.imageSmoothingEnabled=true;
    const a=(x+.5)/W,b=(x+w-.5)/W,c=(y+.5)/H,d=(y+h-.5)/H;
    return [[a,c],[b,c],[b,d],[a,d]];
  }
  return {atlas,papers,insert};
}

function atlasPages(){
  const {atlas,papers,insert}=textureSheet(2560,2048);
  let lp=0,cd=0,other=0;
  const print=new Map();
  slots.forEach(({item,front},i)=>{
    if(!print.has(item.edition)){
      let layout;
      if(front&&item.format==='vinyl')layout=[6+lp++*622,6,610];
      else if(front)layout=[1250+cd++*436,6,424];
      else{layout=[6+other%5*408,628+Math.floor(other/5)*408,396];other++}
      const [x,y,n]=layout;
      const page=item.format==='cd'?jewel(item,n):board(item,n);
      print.set(item.edition,insert(page,x,y,n,page.height));
    }
    const spine=insert(binding(item),2052+i%10*50,628+Math.floor(i/10)*682,38,670);
    papers.set(item.id,{face:print.get(item.edition),spine});
  });
  const grain=insert(walnut(0),6,1858,1248,180);
  const lip=insert(walnut(1),1250,436,1248,180);
  const brass=insert(bronze(),1300,1858,190,175);
  const backing=makeDeskBack(insert,6+other%5*408,628+Math.floor(other/5)*408);
  return {atlas,papers,grain,lip,brass,backing};
}

// Up to three featured prints per physical bay. All spines share the
// remaining space, so even six completely full rows fit in one bounded sheet.
// The sides inside a closed run use the stock colour, not hidden full prints.
function publicPages(placed){
  const {atlas,papers,insert}=textureSheet(2560,2048);
  const featured=placed.filter(s=>s.front);
  const spines=placed.filter(s=>!s.front);
  if(featured.length>9)throw Error('Too many displayed covers');
  featured.forEach(({item},i)=>{
    const x=6+(i%5)*512,y=6+Math.floor(i/5)*512;
    const art=item.format==='cd'?jewel(item,500):board(item,500);
    papers.set(item.id,{face:insert(art,x,y,art.width,art.height)});
  });
  const rowsUsed=featured.length>4?2:1,top=rowsUsed*512;
  const brass=insert(bronze(),2054,top-506,190,224);
  const grain=insert(walnut(0),6,1862,1248,180);
  const lip=insert(walnut(1),1266,1862,1248,180);
  const height=1856-top;
  // Choose the grid closest to the spine artwork aspect, allowing a full
  // five-texel bleed on every edge for filtered sampling at room distance.
  let grid;
  for(let rows=1;rows<=Math.max(6,Math.ceil(spines.length/142));rows++){
    const cols=Math.max(1,Math.ceil(spines.length/rows));
    const dx=Math.floor(2560/cols),dy=Math.floor(height/rows);
    if(dx<18)continue;
    const w=Math.min(48,dx-10),h=Math.min(684,dy-10);
    const score=Math.min(w*15,h);
    if(!grid||score>grid.score)grid={cols,dx,dy,w,h,score};
  }
  if(!grid)throw Error('Too many shelf spines');
  const {cols,dx,dy,w,h}=grid;
  spines.forEach(({item},i)=>{
    const x=5+i%cols*dx,y=top+5+Math.floor(i/cols)*dy;
    const strip=binding(item,h);
    papers.set(item.id,{spine:insert(strip,x,y,w,h)});
    strip.width=strip.height=1;
  });
  return {atlas,papers,grain,lip,brass};
}

function deskPages(item){
  const {atlas,papers,insert}=textureSheet(1024,512,true);
  const cd=item.format==='cd';
  const page=cd?jewel(item,500):board(item,500);
  papers.set(item.id,{face:insert(page,6,6,page.width,page.height),spine:insert(binding(item,500),940,6,48,500)});
  if(!cd)papers.get(item.id).disc=insert(travelingPrint(item),518,6,400,400);
  return {atlas,papers,backing:cd?makeDeskBack(insert,518,6):null};
}

// Keep brass supports out of the swept width of the angled display copies.
// Tight rows already fill the opening and don't need a freestanding bookend.
export function bookends(row){
  const spines=row.filter(s=>!s.front);
  if(!spines.length)return [];
  const min=Math.min(...spines.map(s=>s.minX)),max=Math.max(...spines.map(s=>s.maxX));
  return [min-5.5,max+1.5].filter(x=>x>=0&&x+4<=BAY.usableMm&&
    row.every(s=>s.maxX<=x-.6||s.minX>=x+4.6));
}

export function createBayMesh(collection,deskId){
  const placed=collection?collection.placed:slots;
  const display=deskId?collection.lookup.get(deskId):null;
  if(deskId&&(!display||display.overflow))throw Error('Unknown desk copy');
  const {atlas,papers,grain,lip,brass,backing}=display?deskPages(display.item):
    collection?publicPages(placed):atlasPages();
  const data=[],finishes=[],ranges=[];
  const blank=display?[.996,.98]:collection?[.992,.951]:[.705,.949];
  const solid=Array.from({length:4},()=>blank);
  let surface=stock.matte;
  function quad(a,b,c,d,uv=solid,color=white,k=[1,1,1,1]){
    for(let i=0;i<6;i++)finishes.push(surface);
    const p=[a,b,c,d];
    for(const j of [0,1,2,0,2,3])data.push(...p[j],...uv[j],...tone(color,k[j]));
  }
  function range(id,build){
    const start=data.length/8;
    build();
    ranges.push({id,start,count:data.length/8-start,box:bounds(data,start,data.length/8,8)});
  }
  const felt=rgb('#161310'),chrome=rgb('#888682');
  function panel(p,x0,y0,x1,y1,d,uv,color,k){
    quad(p(x0,y1,d),p(x1,y1,d),p(x1,y0,d),p(x0,y0,d),uv,color,k);
  }
  function box(p,w,h,d,color,uv=solid,shade=[.93,1,.82,.77],open=false){
    if(uv)panel(p,0,0,w,h,0,uv,color,shade);
    for(const x of open?[0]:[0,w])quad(p(x,h,0),p(x,h,d),p(x,0,d),p(x,0,0),solid,tone(color,.58),[1,.43,.34,.86]);
    quad(p(0,h,d),p(w,h,d),p(w,h,0),p(0,h,0),solid,tone(color,.81));
    quad(p(0,0,d),p(w,0,d),p(w,0,0),p(0,0,0),solid,tone(color,.34));
    panel(p,0,0,w,h,d,solid,tone(color,.48));
  }
  function object(p,item,w,h,d,front,display=false,anchor=BAY){
    const cd=item.format==='cd',paper=papers.get(item.id);
    surface=cd&&!['digipak','box'].includes(item.kind)?stock.plastic:stock.paper;
    // A cut edge has a muted neutral core. Toning it to the printed artwork
    // prevents bright one-pixel breaks around an oblique dark cover.
    const fill=cd?chrome:tone(rgb(item.color),.60);
    if(front){
      const lit=display?[.97,1,.9,.88]:cd?[.94,1,.86,.81]:
        item.gatefold?[.9,.98,.85,.82]:[.97,.94,.87,.9];
      const mouth=display&&!cd&&fitsInner(item);
      box(p,w,h,d,fill,null,undefined,mouth);
      // Shade by the distance to the shelf above and the timber side panels.
      // Split just at the penumbra boundaries rather than baking dark edges
      // into the artwork that will also appear on the free-standing desk.
      if(display)panel(p,0,0,w,h,0,paper.face,white,lit);
      else{
        const xs=[0,.075,.34,.81,.97,1],ys=[0,.045,.18,.77,.958,1];
        function light(x,y){
          const [,lat,z]=p(w*x,h*(1-y),0);
          const edge=Math.min(lat-anchor.minY,anchor.maxY-lat);
          const ceiling=(cd?anchor.cdCeilingZ:anchor.vinylCeilingZ)-z;
          const occlusion=1-.32*Math.exp(-ceiling/.51)-.22*Math.exp(-edge/.31)-.28*Math.exp((y-1)*31);
          return (.91+.04*(lat-anchor.centerY)/2.82+.07*(1-y))*occlusion;
        }
        for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
          const a=xs[i-1],b=xs[i],t=ys[j-1],v=ys[j];
          panel(p,w*a,h*(1-v),w*b,h*(1-t),0,crop(paper.face,a,t,b-a,v-t),white,
            [light(a,t),light(b,t),light(b,v),light(a,v)]);
        }
      }
      for(const x of [-.013,w+.013]){
        const face=(za,zb,tone)=>quad(p(x,h,za),p(x,h,zb),p(x,0,zb),p(x,0,za),solid,tone,[1,.6,.35,.76]);
        // The moving inner sleeve must pass between the two card edges.
        if(mouth&&x>0){
          face(0,.19,fill);face(d-.19,d,fill);
          continue;
        }
        face(0,d,fill);
        if(cd){
          face(.38,1.08,rgb('#cdc9bf'));face(3.1,4.7,felt);face(d-1.6,d-.7,rgb('#cac4b9'));
        }else if(x>0)face(d*.36,d*.64,felt);
      }
      return;
    }
    // Print the sides all the way to the fold and make a soft tubular edge
    // on every sleeve. A closed gap must remain when its neighbour is taken.
    box(p,w,h,d,cd?felt:fill);
    const rim=cd?.15:0;
    const edge=(x0,x1,k0,k1)=>{
      const h0=cd||item.art?.spine||item.art?.obiSpine?0:Math.max(0,(h-20*w)/2),h1=h-h0;
      const u0=rim+x0*(w-2*rim),u1=rim+x1*(w-2*rim);
      const q=cd?.1:.06,round=x=>q+Math.sin(Math.PI*x)*.20;
      const patch=(a,b,uv,c,s=1)=>quad(p(u0,b,-round(x0)),p(u1,b,-round(x1)),p(u1,a,-round(x1)),p(u0,a,-round(x0)),uv,c,[k0*s,k1*s,k1*.9*s,k0*.9*s]);
      patch(h0,h1,crop(paper.spine,x0,0,x1-x0,1),white);
      if(!cd){
        const paperColor=rgb(item.color);
        patch(0,h0,solid,paperColor,.93);patch(h1,h,solid,paperColor);
      }
    };
    edge(0,.1,.51,.85);edge(.1,.35,.85,.99);edge(.35,.8,.99,.96);edge(.8,1,.96,.53);
    if(paper.face)for(const x of [-.018,w+.018]){
      quad(p(x,h,0),p(x,h,d),p(x,0,d),p(x,0,0),paper.face,white,[.63,.19,.12,.43]);
    }
  }
  function cabinet(anchor,bay){
    for(const [z,ceiling] of [[anchor.vinylZ,anchor.vinylCeilingZ],[anchor.cdZ,anchor.cdCeilingZ]]){
      const q=(x,y,d=0)=>bayPoint(x,d,y,bay);
      const end=(anchor.frontX-anchor.backX)/anchor.unitsPerMm;
      surface=stock.wood;
      const cd=z===anchor.cdZ;
      // Occlusion in the corners, strong falloff to the back, light from the
      // window on the right. Unequal depths keep the new veneer off the shell.
      const body=rgb('#c89174'),floor=z+.00055;
      const lit=[[-6,.29],[24,.53],[167,.66],[478,.68],[603,.55],[646,.25]];
      for(let j=1;j<lit.length;j++){
        const [l,a]=lit[j-1],[r,b]=lit[j],map=crop(grain,(l+6)/652,0,(r-l)/652,1);
        quad(q(l,ceiling,end-1),q(r,ceiling,end-1),q(r,z,end-1),q(l,z,end-1),map,body,[a*.36,b*.36,b*.76,a*.76]);
        quad(q(l,floor,end),q(r,floor,end),q(r,floor,0),q(l,floor,0),map,white,[a*.25,b*.25,Math.min(1,b*1.52),Math.min(1,a*1.44)]);
      }
      for(const x of [-6.4,646.4]){
        const v=x<0?.93:.79;
        quad(q(x,ceiling,11),q(x,ceiling,end),q(x,floor,end),q(x,floor,11),[grain[1],grain[2],grain[3],grain[0]],body,[v,.21,.17,v*.75]);
      }
      // A moulded edge with a rolled upper lip and a dark bead underneath.
      const mould=crop(lip,0,cd?.008:.508,1,.484),mm=BAY.unitsPerMm;
      const profile=[[-18.6,-4,.4],[-17,-7.3,.73],[-6,-7.6,.9],[-2,-7.45,.95],[-1,-6.8,1],[0,-4,1],[.07,0,.7]];
      for(let j=1;j<profile.length;j++){
        const [a,d0,l0]=profile[j-1],[b,d1,l1]=profile[j];
        const e=(x,y,d)=>q(x,z+y*mm,d);
        const area=crop(mould,0,(.07-b)/18.67,1,(b-a)/18.67);
        quad(e(-9,b,d1),e(649,b,d1),e(649,a,d0),e(-9,a,d0),area,white,[l1,l1,l0,l0]);
      }
      // Rounded, folded brass bookends catch the room light on the bend.
      surface=stock.metal;
      const row=collection?placed.filter(s=>s.bay===bay&&(s.item.format==='cd')===cd):[];
      // Fixed dividers stay in the cabinet when a lower case is removed.
      for(const part of row){
        const {minX,maxX,bottom,high,post,roll,setback,depth}=part;
        const support=(x,y)=>(u,v,d)=>q(x+u,z+.002+(y+v)*mm,setback+d);
        if(bottom)box(support(minX,bottom-1.7),maxX-minX,1.6,end-setback-2,rgb('#937451'));
        if(post)box(support(roll>0?minX:maxX-post,0),post,high,Math.min(96,depth),rgb('#b58b55'));
      }
      const supports=collection?bookends(row):cd?[178,294]:[300,336];
      for(const x of supports){
        const end=(u,v,d)=>q(x+u,z+.002+mm*v,d+4);
        const h=cd?88:179;
        box(end,4,h-1,82,rgb('#825431'));
        panel(end,0,.4,4,h-1,-.12,brass,white,[.93,1,.68,.58]);
        panel(end,.35,h-1,3.65,h-.24,-.1,crop(brass,0,.28,1,.1),white);
        const side=x<320&&(!cd||x<200)?4.03:-.03;
        quad(end(side,h-1,0),end(side,h-1,82),end(side,0,82),end(side,0,0),brass,rgb('#bf9d73'),[.83,.21,.2,.6]);
        for(const y of [5,h-6]){
          for(let n=0;n<10;n++){
            const t=n*Math.PI/5,t1=t+Math.PI/5;
            const knot=a=>end(2+1.12*Math.sin(a),y+1.12*Math.cos(a),-.21);
            quad(knot(t),knot(t1),end(2,y,-.6),end(2,y,-.6),solid,rgb('#daad71'),[.34,.4,1,1]);
          }
        }
      }
    }
  }
  if(!display)range('',()=>collection?BAYS.forEach(cabinet):cabinet(BAY,0));
  if(!display)for(const s of placed)range(s.item.id,()=>{
    surface=stock.matte;
    const p=s.point,w=s.width,anchor=BAYS[s.bay??0];
    if(s.front){
      // A feathered penumbra under each cover moves with the copy.
      // The angled jackets can cast a longer shadow than the clearance
      // beside them. Stop the contact patch at the inside of the panel.
      const shade=(u,h,d)=>{
        const point=p(u,h,d);
        point[1]=Math.max(anchor.minY+.001,Math.min(anchor.maxY-.001,point[1]));
        return point;
      };
      const brim=u=>Math.min(68,s.setback+u*Math.sin(s.angle));
      const strip=(a,b,k,l)=>{
        const pt=(u,d)=>shade(u,-.055,d*brim(u));
        quad(pt(0,a),pt(w,a),pt(w,b),pt(0,b),crop(grain,s.left/660,.03,w/660,.1),white,[k,k,l,l]);
      };
      strip(0,-.07,.06,.24);strip(-.07,-.24,.24,.49);strip(-.24,-.58,.49,.79);strip(-.58,-1,.79,.96);
      quad(shade(0,-.06,54),shade(w,-.06,54),p(w,-.06,0),p(0,-.06,0),grain,white,[.5,.51,.10,.10]);
    }else if(!s.roll){
      // Keep the shelf's grain continuous under the spines. Feather out to
      // the lip and retire the whole contact patch when this copy is pulled.
      const patch=(a,b,k,l)=>{
        const edge=(x,t)=>p(x,-.08,-s.setback*t);
        const area=crop(grain,(s.left+6)/652,.03,w/652,.1);
        quad(edge(0,a),edge(w,a),edge(w,b),edge(0,b),area,white,[k,k,l,l]);
      };
      patch(0,.27,.07,.45);patch(.27,1,.45,.9);
    }
    object(p,s.item,w,s.height,s.depth,s.front,false,anchor);
  });
  const stands=display?[display]:collection?[]:slots;
  for(const {item} of stands)range('desk:'+item.id,()=>{
    const cd=item.format==='cd',w=item.depthMm||(cd?142:315),h=item.heightMm||(cd?125:315);
    // Only the lens changes at the desk. A copy retains its physical dimensions.
    const depth=item.thickness;
    if(cd)deskBack(quad,backing);
    object((u,v,d)=>standPoint(w,u,v,d),item,w,h,depth,true,true);
  });
  // The held object shares the desk atlas and VBO. Its vertices are local
  // to the centre of the case so only the camera transform changes per frame.
  let hand,disc,inner;
  if(display){
    const {item}=display,{depthMm:w,heightMm:h,thickness:d}=item,mm=BAY.unitsPerMm;
    const start=data.length/8;
    const p=(u,v,z=0)=>[(u-w/2)*mm,(v-h/2)*mm,(d/2-z)*mm];
    object(p,item,w,h,d,true,true);
    quad(p(-.04,h,d),p(-.04,h,0),p(-.04,0,0),p(-.04,0,d),papers.get(item.id).spine,white,[.76,.94,.84,.64]);
    hand={start,count:data.length/8-start};
    if(item.format==='vinyl'){
      const at=data.length/8;
      surface=stock.vinyl;
      discMesh(quad,papers.get(item.id).disc,solid);
      disc={start:at,count:data.length/8-at};
      if(fitsInner(item)){
        const start=data.length/8;
        surface=stock.paper;
        innerMesh(quad,solid);
        inner={start,count:data.length/8-start};
      }
    }
  }
  return {atlas,hand,disc,inner,finishes:new Uint8Array(finishes),vertices:new Float32Array(data),ranges,destroy(){atlas.width=atlas.height=1}};
}
