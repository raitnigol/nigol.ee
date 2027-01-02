// Local metres. The facade is on y=0, with the pavement on its negative side.
// These details are visible through the sill when the listening camera rises.
export function addEntrances({quad,width,ground,rand,service=[]}){
  const first=3.5,last=width-3.5;
  if(last-first<2.8)return;
  // Share the building's day, dusk and night material pipeline. The few explicit
  // night colours are the spill of the entrance bulbs on the nearby masonry.
  function face(points,day,night){
    quad(points.map(([x,y,z])=>[x,y,z+ground]),day,night?{night}:{});
  }
  function front(x0,x1,y,z0,z1,day,night){
    face([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],day,night);
  }
  function side(x,y0,y1,z0,z1,day,night){
    face([[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]],day,night);
  }
  function flat(x0,x1,y0,y1,z,day,night){
    face([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],day,night);
  }
  const access=service.filter(x=>x-1.38>=first&&x+1.38<=last);
  const clear=(x,r)=>access.every(door=>Math.abs(door-x)>r);
  // Raised pavement, concrete lip, and a strip of shadow at the skirting.
  flat(first,last,-2.4,0,.09,'#a5a096');
  flat(first,last,-2.4,-2.28,.101,'#c7c1af');
  flat(first,last,-.43,0,.102,'#726a61');
  front(first,last,-2.4,0,.10,'#665f58');
  for(const x of [first,last])side(x,-2.4,0,0,.09,'#746e65');
  for(let x=first+1;x<last-.55;x+=3.2){
    if(!clear(x,2))continue;
    front(x-.49,x+.49,-.045,.30,.71,'#484849');
    front(x-.44,x+.44,-.061,.355,.68,'#232a2e');
    front(x-.027,x+.027,-.079,.35,.68,'#6a665b');
    flat(x-.5,x+.5,-.145,0,.71,'#d1c5a6');
    front(x-.5,x+.5,-.145,.65,.71,'#9b9383');
  }
  for(const x of access){
    // Steel double door, side lights and entry phone below the canopy.
    front(x-1.33,x+1.33,-.055,.10,2.95,'#806442','#9c6432');
    front(x-.91,x+.91,-.085,.45,2.68,'#282421','#573720');
    front(x-.79,x+.79,-.105,.45,2.57,'#4e5452','#6d5035');
    for(const s of [-1,1]){
      const mid=x+.396*s;
      front(mid-.31,mid+.31,-.125,1.34,2.45,'#273236','#efb469');
    }
    front(x-.035,x+.035,-.135,.48,2.57,'#292725','#412712');
    front(x+.08,x+.14,-.17,1.17,1.50,'#c8bfaa','#fad689');
    front(x+.965,x+1.16,-.10,1.50,1.81,'#363435','#3c2616');
    // Three concrete risers and an inset landing.
    for(let i=0;i<3;i++){
      const y=-2.285+.30*i,z=.22+.13*i;
      front(x-1.255,x+1.255,y,z-.13,z,'#84796a','#644223');
      flat(x-1.255,x+1.255,y,i===2?0:y+.30,z,'#a69b88',i===2?'#b38048':'#916336');
      for(const s of [-1,1])side(x+s*1.255,y,i===2?0:y+.3,.09,z,s<0?'#ada38c':'#675f53');
    }
    // A real pool of light on the pavement, clear of the front riser.
    face([[x-.94,-2.285,.116],[x+.94,-2.285,.116],[x+1.22,-2.4,.116],[x-1.22,-2.4,.116]],'#91887a','#714b29');
    for(const s of [-1,1]){
      const mid=x+1.086*s;
      front(mid-.122,mid+.122,-1.64,.18,2.93,'#ebd9b3','#95724a');
      front(mid-.122,mid+.122,-1.405,.18,2.93,'#897962','#ae8450');
      side(mid-.122,-1.64,-1.405,.18,2.93,'#ffedcb',s>0?'#e1ac67':'#654f37');
      side(mid+.122,-1.64,-1.405,.18,2.93,'#86745f',s<0?'#dca361':'#503926');
    }
    flat(x-1.26,x+1.26,-1.91,0,2.91,'#725844','#af7a41');
    front(x-1.26,x+1.26,-1.91,2.91,3.015,'#c4b197','#d6ae6e');
    front(x-.22,x+.22,-1.855,2.77,2.91,'#f9e6be','#fff5bc');
    flat(x-.22,x+.22,-1.855,-1.63,2.775,'#fff2de','#fff9da');
    // The shallow pitched sheet-metal roofs on the stairwell side of Nõlvaku.
    for(const s of [-1,1]){
      const edge=x+1.38*s,y=-2.075;
      face([[x,y,3.63],[edge,y,3.01],[edge,0,3.01],[x,0,3.63]],s<0?'#bd4a32':'#7e3026');
      face([[x,y,3.52],[edge,y,2.90],[edge,0,2.90],[x,0,3.52]],'#512f29','#71401e');
      face([[x,y,3.63],[edge,y,3.01],[edge,y,2.90],[x,y,3.52]],'#8f2f25','#592a1f');
      side(edge,y,0,2.90,3.01,s<0?'#cb6950':'#5f2824');
      face([[x,-1.88,3.525],[x+s*1.10,-1.88,3.03],[x+s*1.10,-1.88,3.015],[x,-1.88,3.015]],'#773128','#783724');
      for(const y0 of [-1.6,-1.06,-.52]){
        face([[x,y0,3.64],[edge,y0,3.02],[edge,y0+.027,3.02],[x,y0+.027,3.64]],s<0?'#dc7556':'#aa4c39');
      }
    }
  }

  // Parking stops short of each return wall. Keep the entrance paths clear.
  if(width<20)return;
  flat(7,width-7,-6.99,-2.38,.014,'#76726e');
  // Three narrowing bands of spill on the tarmac. The pavement side of the
  // canopy is often hidden behind its roof when seen from an upper storey.
  for(const x of access){
    if(x<8.18||x>width-8.18)continue;
    const pool=[[2.41,1.14],[2.98,1.17],[3.57,.96],[3.99,.53]];
    for(let i=0;i<3;i++){
      const [y0,a]=pool[i],[y1,b]=pool[i+1];
      face([[x-a,-y0,.022],[x+a,-y0,.022],[x+b,-y1,.022],[x-b,-y1,.022]],
        '#76726e',['#74512d','#523821','#312625'][i]);
    }
  }
  const paint=[
    ['#cbc8bc','#eee9d9','#918a82'],['#374450','#5c6973','#23272c'],
    ['#7e2921','#ae4433','#491d20'],['#8d9297','#bfc4ca','#555c67'],
    ['#344956','#506875','#212e35'],['#373436','#555257','#211e21']
  ];
  let count=0;
  for(let x=8.12;x<width-8.12&&count<Math.floor(width/9);x+=2.63){
    if(!clear(x,2.63)||rand()<.49)continue;
    count++;
    const [body,highlight,dark]=paint[Math.floor(rand()*paint.length)];
    const wagon=rand()<.47;
    const y=-4.72+.09*(rand()-.5),h=wagon?1.52:1.425;
    // Shape the bonnet, sloping windscreens, pillars and boot as cross sections.
    const nose=y+2.10,tail=y-2.095;
    flat(x-.9,x+1.06,tail-.09,nose+.08,.028,'#443f3a');
    front(x-.87,x+.87,tail,.275,.875,body);
    front(x-.87,x+.87,nose,.275,.875,dark);
    flat(x-.87,x+.87,tail,nose,.875,highlight);
    const rearRoof=wagon?y-1.69:y-1.03,rearGlass=wagon?tail+.04:y-1.74;
    const frontRoof=y+.39,frontGlass=y+1.23;
    face([[x-.72,rearRoof,h],[x+.72,rearRoof,h],[x+.80,rearGlass,.875],[x-.80,rearGlass,.875]],'#344251');
    face([[x-.72,frontRoof,h],[x+.72,frontRoof,h],[x+.80,frontGlass,.875],[x-.8,frontGlass,.875]],'#556573');
    flat(x-.72,x+.72,rearRoof,frontRoof,h,highlight);
    for(const s of [-1,1]){
      const a=x+s*.80,b=x+s*.72,l=x+s*.87;
      side(l,tail,nose,.275,.875,s<0?body:dark);
      face([[a,rearGlass,.875],[b,rearRoof,h],[b,frontRoof,h],[a,frontGlass,.875]],s<0?'#56616b':'#242f39');
      for(const [low,high] of [[rearGlass,rearRoof],[y-.39,y-.39],[frontGlass-.092,frontRoof-.092]]){
        face([[a+s*.01,low,.875],[b+s*.01,high,h],[b+s*.01,high+.09,h],[a+s*.01,low+.09,.875]],body);
      }
      for(const axle of [y-1.27,y+1.27]){
        const mid=x+s*.776;
        front(mid-.118,mid+.118,axle-.25,.017,.347,'#212024');
        for(const [r,offset,c] of [[.28,.018,'#242325'],[.163,.026,'#96938e']]){
          const plane=l+s*offset;
          side(plane,axle-r,axle+r,.3-.43*r,.3+.43*r,c);
          for(const j of [-1,1]){
            const a=.3+j*r*.43,b=.3+j*r;
            face([[plane,axle-r,a],[plane,axle+r,a],[plane,axle+.43*r,b],[plane,axle-.43*r,b]],c);
          }
        }
      }
      const lamp=x+s*.672;
      front(lamp-.16,lamp+.16,tail-.022,.616,.822,'#9c2823');
    }
    front(x-.835,x+.835,tail-.021,.315,.445,dark);
    front(x-.25,x+.25,tail-.025,.521,.64,'#dddacb');
  }
}
