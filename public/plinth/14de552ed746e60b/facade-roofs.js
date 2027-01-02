// Roof furniture in facade-local metres. Only the tar, parapet and fittings
// above the wall heads are needed from the listening room.
export function addRoof({quad,width,top,rand,service=[]}){
  const depth=11.6;
  function horizontal(x0,x1,y0,y1,z,c){
    quad([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],c);
  }
  function face(x0,x1,y,z0,z1,c){
    quad([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],c);
  }
  function flank(x,y0,y1,z0,z1,c){
    quad([[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]],c);
  }
  // Palette order follows the sun, with the highest exposure on the left.
  function prism(x0,x1,y0,y1,z0,z1,[front,left,right,cap]){
    face(x0,x1,y0,z0,z1,front);
    flank(x0,y0,y1,z0,z1,left);
    flank(x1,y0,y1,z0,z1,right);
    face(x0,x1,y1,z0,z1,right);
    horizontal(x0,x1,y0,y1,z1,cap);
  }
  const flashing=['#655e56','#aaa493','#4b4846','#a5a097'];
  const felt=['#46413e','#736b5e','#353438','#615d5c'];
  horizontal(0,width,0,depth,top,'#635d56');
  for(const y of [.015,depth-.22]){
    prism(0,width,y,y+.22,top,top+.22,flashing);
  }
  for(const x of [0,width-.22]){
    prism(x,x+.22,.235,depth-.22,top,top+.22,flashing);
  }
  face(0,width,0,top+.16,top+.22,'#ac9f8c');

  // Lift overruns align with the stair windows. Small differences in roof
  // repairs, tone and runoff keep neighbouring stairwells distinct.
  const cabins=[];
  for(const x of service){
    if(x<2.8||x>width-2.8||cabins.some(c=>Math.abs(c.x-x)<7))continue;
    const y=1.25+rand()*1.7,z=top+1.31+rand()*.22;
    const l=x-2.15,r=x+2.15;
    cabins.push({x,y,z});
    const walls=rand()<.48?['#deac61','#f7d781','#9d713f','#afa28a']:
      ['#e7b864','#fdda87','#9b7447','#b8a995'];
    prism(l,r,y,y+3.46,top,z,walls);
    prism(l-.12,r+.12,y-.12,y+3.58,z,z+.12,flashing);
    horizontal(l-.12,r+.12,y-.12,y+3.58,z,'#554f47');
    face(l,r,y-.009,z-.105,z,'#a07c4a');
    face(x-.023,x+.023,y-.009,top,z-.105,'#af834d');
    for(const a of [l+.13,x+.06,r-.27]){
      // Runoff marks narrow as they dry below the drip edge.
      const offset=y-.012;
      quad([[a,offset,z-.105],[a+.15,offset,z-.105],
        [a+.067,offset,z-.25-rand()*.52],[a+.016,offset,z-.31-rand()*.54]],'#c39756');
    }
    const u=rand()<.5?l+.32:r-.86;
    face(u,u+.54,y-.019,z-.76,z-.30,'#675441');
    for(let i=0;i<3;i++){
      const v=z-.66+i*.12;
      face(u,u+.54,y-.028,v,v+.044,'#bba076');
    }
    flank(r+.008,y+1.72,y+1.78,top,z,'#725942');
  }

  // A tar boot, galvanized six-sided flue and flared rain cap. Each band is
  // a closed ring, so the profile also reads from either return wing.
  function vent(x,y,h){
    const base=top+.23,z=top+h;
    prism(x-.22,x+.22,y-.22,y+.22,top,base,felt);
    function ring(r,t){
      return Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y+r*Math.sin(i*Math.PI/3),t]);
    }
    const metal=['#565356','#6b6560','#938772','#cfc0a5','#858585','#454447'];
    const pipe=ring(.113,base),mouth=ring(.113,z);
    const brim=ring(.21,z),crown=ring(.117,z+.14);
    for(let i=0;i<6;i++){
      const k=(i+1)%6;
      quad([pipe[i],pipe[k],mouth[k],mouth[i]],metal[i]);
      quad([brim[i],brim[k],crown[k],crown[i]],metal[i]);
    }
    for(const i of [0,3]){
      const lid=(p)=>[p[i],p[(i+1)%6],p[(i+2)%6],p[(i+3)%6]];
      quad(lid(brim),'#493f37');
      quad(lid(crown),'#c4bcb0');
    }
  }
  const units=Math.floor(width/5.65);
  for(let i=0;i<units;i++){
    const x=(i+.28+rand()*.42)*width/units;
    const behind=cabins.some(c=>Math.abs(c.x-x)<2.78);
    vent(x,(behind?7.1:1.04)+rand()*3.26,.71+rand()*.57);
  }

  // Flat TV aerial with a steel mast and three transverse elements.
  if(cabins.length&&width>22&&rand()<.65){
    const cabin=cabins[Math.floor(rand()*cabins.length)];
    const x=cabin.x+1.45,y=cabin.y+.69,z=cabin.z+1.26;
    prism(x-.033,x+.033,y-.033,y+.033,cabin.z+.12,z,flashing);
    prism(x-.56,x+.46,y-.02,y+.02,z-.14,z-.087,flashing);
    for(let i=0;i<3;i++){
      const a=x-.49+i*.44,d=.38-i*.065;
      prism(a-.021,a+.021,y-d,y+d,z-.087,z-.044,flashing);
    }
  }
}
