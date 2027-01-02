// Right hand, millimetres. Cross sections follow the tendons from the cuff
// to the fingertips. In the grip pose zero is the centre of the right edge
// of the package, +Z is the printed face. Elsewhere zero is the wrist.
const skin=[198,143,113],nail=[219,162,140],tip=[224,183,158];
const knit=[43,74,63],rib=[35,59,52];
const up=[0,0,1];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=v=>v.map(n=>n/Math.hypot(...v));
const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
const tau=2*Math.PI;
const mesh=(name,color)=>({name,color,positions:[],indices:[]});

function section(path,i,back){
  const before=path[Math.max(0,i-1)],after=path[Math.min(path.length-1,i+1)];
  const tangent=unit(sub(after,before));
  const across=unit(cross(tangent,back));
  return {across,top:cross(across,tangent)};
}
function strip(out,n,closed){
  const b=out.positions.length/3-n,a=b-n;
  for(let j=0;j<(closed?n:n-1);j++){
    const k=(j+1)%n;
    out.indices.push(a+j,b+j,a+k,a+k,b+j,b+k);
  }
}
function loft(out,path,back,n=12,shape){
  const first=out.positions.length/3;
  path.forEach((p,i)=>{
    const {across,top}=section(path,i,back);
    for(let j=0;j<n;j++){
      const a=j*tau/n;
      let u=Math.cos(a)*p[3],v=Math.sin(a)*p[4];
      if(shape)[u,v]=shape(u,v,a,i,j);
      out.positions.push(...add(add(p,across,u),top,v));
    }
    if(i)strip(out,n,true);
  });
  const last=out.positions.length/3-n;
  for(let j=1;j<n-1;j++){
    out.indices.push(first,first+j,first+j+1,last,last+j+1,last+j);
  }
}

// The last four rings describe the nail bed. Use the same polygon edges
// as the finger so the nail curves around the pad, even on a bent thumb.
function digit(all,path,back,n=12){
  const hand=all[0],base=hand.positions.length;
  loft(hand,path,back,n);
  const point=(i,j)=>hand.positions.slice(base+3*(i*n+j),base+3*(i*n+j+1));
  const anchor=path.length-5;
  let previous;
  for(const [offset,width] of [[.23,.47],[.46,.75],[1,.81],[2,.79],[2.5,.70],[2.74,.56]]){
    const i=anchor+Math.floor(offset),f=offset%1;
    const plate=offset>2.5?all[2]:all[1];
    if(plate===all[2])plate.positions.push(...previous);
    // Follow the dorsal arc in the same winding as the finger itself.
    const row=[];
    for(let j=-3;j<=3;j++){
      const t=n*(.25+Math.asin(width*j/3)/tau);
      const k=Math.floor(t);
      const surface=i=>mix(point(i,k),point(i,k+1),t-k);
      const p=mix(surface(i),surface(i+1),f);
      const normal=section(path,i,back).top;
      row.push(...add(p,normal,.3+.15*(1-j*j/9)));
    }
    plate.positions.push(...row);
    if(previous)strip(plate,7,false);
    previous=row;
  }
}

function relaxed(all,hanging){
  // Palm tapers into the wrist and the four knuckles form a shallow arc.
  const path=[
    hanging?[6,-25,0,29,20]:[5,-25,8,30,21],[0,-9,2,31,20],[0,6,0,31,19],
    [-1,24,-1,35,18],[-2,44,-2,40,17],[0,64,-2,42,16],
    [0,76,-2,42,12],[0,85,-4,40,9],[0,95,-7,31,5]
  ];
  loft(all[0],path,up,20,(u,v,a,i)=>{
    if(i<3)return [u,v];
    const tendons=(i>4?1.35:.65)*Math.cos((u+10)*.31)*Math.max(0,Math.sin(a));
    return [u,v+tendons-(u/41)**2*(i-2)*.72];
  });
  // Each finger has a broad metacarpal, two joint folds and a round tuft.
  for(const [x,y,z,length,spread,width,curl] of [
    [-29,83,-6,89,-1.5,10.6,.82],[-9,86,-4,97,-1,10.5,.99],
    [10,85,-5,91,-1.5,10,1.10],[28,79,-8,75,-2.5,8.8,1.20]
  ]){
    const finger=[[x*.91,y-9,z-.4,width*.86,width*.78]];
    let pos=[x,y,z],last=0;
    for(const [fraction,r,angle] of [
      [0,1,0],[.13,.99,.04],[.36,.84,.10],[.44,.93,.25],
      [.52,.82,.83],[.67,.74,.93],[.74,.81,.99],[.81,.74,1.31],
      [.91,.70,1.36],[.96,.58,1.40],[.99,.36,1.41],[1,.13,1.41]
    ]){
      const theta=hanging?(.12+angle*.74)*curl:angle*.23*curl-.008;
      const ds=length*(fraction-last);
      const drift=hanging?-x*.16:spread;
      pos=add(pos,[drift/length,Math.cos(theta),-Math.sin(theta)],ds);
      finger.push([pos[0],pos[1],pos[2]+2*Math.max(0,1-fraction*3),width*r,width*r*.91]);last=fraction;
    }
    // Keep the cross-section reference off the curled fingertip's axis.
    digit(all,finger,hanging?[0,.86,1]:up);
  }
  digit(all,[
    [-21,28,-5,15,12],[-28,44,-7,17,14],[-36,59,-9,15,13],
    [-42,75,-11,12.4,11.3],[-45,86,-13,11.3,10.4],[-47,94,-14,11,10],
    [-48,101,-15,10.8,9.7],[-49,108,-16,10.3,9.1],[-49,115,-17,9.8,8.5],
    [-49,120,-17,8,7.2],[-49,123,-17,4.7,4.8],[-49,124,-17,1.9,2]
  ],[-.82,0,.57]);
  // At the side the palm turns slightly back and the fingertips fold in.
  // Let the forearm lead a relaxed hand diagonally across the thigh.
  for(const {positions:p} of all){
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2];
      const t=Math.max(0,Math.min(1,y/62));
      if(hanging){
        const turn=Math.max(0,Math.min(1,(y+8)/85));
        const yaw=1.22*turn,bend=.41*turn;
        const u=x*Math.sin(yaw)+z*Math.cos(yaw);
        const v=-x*Math.cos(yaw)+z*Math.sin(yaw);
        p[i]=u;p[i+1]=v*Math.cos(bend)+y*Math.sin(bend);
        p[i+2]=v*Math.sin(bend)-y*Math.cos(bend);
      }else p[i]-=.11*t*y;
    }
  }
}

function grip(all,h){
  // The heel of the hand stays beside the edge. The thumb and four pads
  // separate with the real thickness, from a paper sleeve to a box set.
  loft(all[0],[
    [61,-65,h+55,33,23],[53,-48,h+43,31,21],
    [45,-33,h+32,32,20],[37,-19,h+22,36,21],
    [31,-8,h+9,40,22],[27,-2,2,42,20],
    [24,0,-h-1,41,16],[19,0,-h-7,37,11],[14,0,-h-10,32,7]
  ],[1,0,0],16);
  for(const [y,length,splay,r] of [[31,53,6,10.4],[10,63,2,10.6],[-11,57,-1,10],[-30,41,-5,8.7]]){
    const finger=[];
    for(const [x,offset,radius] of [
      [25,8,1],[21,0,1.01],[14,-7,.97],[4,-10,.90],
      [-.23*length,-11,.91],[-.50*length,-10,.79],[-.65*length,-9,.82],
      [-.75*length,-8.6,.77],[-.86*length,-8.1,.73],[-.94*length,-8,.65],
      [-.99*length,-8,.4],[-length,-8,.15]
    ])finger.push([x,y+splay*Math.max(0,-x/length),-h+offset,r*radius,r*radius*.93]);
    digit(all,finger,[0,0,-1]);
  }
  digit(all,[
    [36,-29,h+23,23,19],[27,-20,h+21,22,18],
    [15,-10,h+17,18,14],[6,-4,h+14,14,12],
    [-3,2,h+12,12,10.8],[-9,6.5,h+11,11.5,10.2],
    [-12,9,h+11,11.65,10.4],[-14,10.5,h+11,11.9,10.85],
    [-15.5,11.5,h+10.85,11.6,10.05],[-17,12.5,h+10.65,11.6,10.35],
    [-19,14,h+10.3,11.15,9.6],[-20,15,h+10.1,11,9.6],
    [-27,20,h+9.2,10.6,9.1],[-33,24,h+9,10.2,8.9],
    [-37,26.5,h+9,8.5,7.5],[-40,28,h+9,5,4.5],[-41,28.5,h+9,1.9,1.8]
  ],up,16);
}

function sleeve(all,wrist,elbow,back,upper=[]){
  const cuff=mesh('cuff-rib',rib),fabric=mesh('sleeve-knit',knit);
  const between=(d,x,z)=>[...add(wrist,unit(sub(elbow,wrist)),d),x,z];
  loft(cuff,[
    between(9,34,24),between(10,36,27),between(14,37,28),between(17,36,27),
    between(48,39,32),between(52,41,34),between(55,40,33)
  ],back,36,(u,v,a,i,j)=>{
    const r=j%2||i===0?1:.972;
    return [u*r,v*r];
  });
  const length=Math.hypot(...sub(elbow,wrist));
  const folds=[
    [49,38,31],[56,46,39],[65,51,45],[76,52,48],
    [85,49,46],[90,48,44],[96,53,47],[108,55,50],
    [131,56,52],[154,57,51],[167,55,50],[174,58,54],
    [190,61,57],[length-11,60,55],[length,57,54]
  ];
  const path=folds.map(args=>between(...args)).concat(upper);
  loft(fabric,path,back,20,(u,v,a,i)=>{
    const wave=2.7*Math.sin(5*a+.35*i)+1.4*Math.cos(3*a-.36*i)+1.7*Math.cos(7*a+.5*i);
    const r=1+wave*Math.sin(i*Math.PI/(path.length-1))/54;
    return [u*r,v*r];
  });
  // Distribute the elbow offset along the forearm, leaving the cuff fixed.
  if(!upper.length)fabric.flex=folds.flatMap(([d])=>Array(20).fill(Math.max(0,(d-61)/(length-61))));
  all.push(cuff,fabric);
}

export function handMeshes(pose,thickness=4,elbow=[125,-230,160]){
  const all=[mesh('skin-hand',skin),mesh('nail-bed',nail),mesh('nail-edge',tip)];
  if(pose==='grip'){
    const h=thickness/2;
    grip(all,h);
    sleeve(all,[53,-48,h+43],elbow,[1,0,0]);
  }else{
    if(pose!=='rest'&&pose!=='hang')throw Error('Unknown hand pose');
    relaxed(all,pose==='hang');
    if(pose==='hang')sleeve(all,[0,0,0],[0,-65,255],[1,0,0],[
      [0,-75,282,58,56],[-2,-99,354,62,60],[-6,-137,470,69,66],
      [-20,-184,595,76,71],[-32,-210,665,73,69]
    ]);
    else sleeve(all,[0,0,0],[48,-225,85],[0,.65,.76],[
      [56,-253,116,56,52],[61,-268,168,59,57],[61,-275,263,68,61],
      [52,-279,387,75,69],[40,-279,445,72,67]
    ]);
  }
  return all;
}
