import {centres,fixtureHit,initialFixtures} from './fixtures.js';
import {BAY,BAYS,DESK_X,DESK_Y,PARQUET} from './bay-anchors.js';
import {mm,listenerZ as eyeZ,deskPoint,spindle} from './dimensions.js';
import {makeRig} from './victor-camera.js';
import {cdPoint,cdStand,cdButtons} from './cd-motion.js';
import {deskReach,deskOutline,followGrip} from './carry.js';
import {cabinetIntersect,hitSlot,occupiedBay,projectPoint} from './bay-layout.js';
import {panels} from './screens.js';
import {balcony,indoorEdge,balconyClear,swingClear} from './balcony.js';

// The bedroom starts behind the last active bay. Figures are measured from
// the outer faces, including the duvet drop, handles, and the chair's casters.
const solids=[
  [-16,-3.06,-38,-19.76], // bed
  [-3.08,1.14,-38,-32.92], // bedside drawers
  [16.98,23,-38,-27.42], // wardrobe
  [16.12,23,-24.57,-9.32], // workstation
  [9.13,16.12,-19.97,-13.93] // swivel chair
];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const clearance=220*mm,velocity=1850*mm;
const [deskLeft,deskFront]=deskPoint([-8.3,-4.36,0]);
const [deskRight,deskBack]=deskPoint([8.3,4.36,0]);
const [standLeft,standFront]=cdPoint([cdStand.left,cdStand.front,0]);
const [standRight,standBack]=cdPoint([cdStand.right,cdStand.back,0]);
// Keep room for the open tray (-54,-83 plus its 80 × 75 mm half-size)
// and the volume knob even if the player is operated while standing here.
const [trayLeft,trayFront]=cdPoint([-134,-159,0]);
const [trayRight]=cdPoint([26,0,0]);
const [,knobFront]=cdPoint([0,-62,0]);
const equipment=[
  [deskLeft,deskRight,deskFront,deskBack,PARQUET,-1.85],
  [standLeft,standRight,knobFront,standBack,PARQUET,-.98],
  [trayLeft,trayRight,trayFront,standFront,-1.51,-1.30]
];
const sitting=p=>p.seated?(p.sit??1):0;
function facing(x,y,[u,v,z],posture={}){
  return {x,y,yaw:Math.atan2(x-u,v-y),tilt:Math.atan2(eyeZ(posture)-z,Math.hypot(u-x,v-y)),...posture};
}
// Prefer the middle bay for Walk, including the default room poses.
export function shelfView(key,placed){
  const entering=key==='entrance';
  const index=placed?occupiedBay(placed,1):1;
  const anchor=BAYS[index];
  const has=format=>placed?.some(p=>(p.bay??0)===index&&p.item.format===format);
  const cd=entering?has('cd')||!has('vinyl'):!has('vinyl')&&has('cd');
  const z=cd?anchor.cdZ+62.5*mm:anchor.vinylZ+157.5*mm;
  return facing(entering?-4.4:-4.7,anchor.centerY-(entering?2.25:0),[anchor.frontX,anchor.centerY,z]);
}
export const entrance=Object.freeze(shelfView('entrance'));

// Face the physical copy, including the actual height of a tilted spine
// or a case in a stack. Keep the listener's shoulder clear of the bed.
export function copyView(slot){
  const center=slot.point(slot.width/2,slot.height/2);
  return facing(visits.cabinet.x,Math.max(center[1],solids[0][3]+clearance),center);
}

// The camera stays at eye level. Sweep each axis independently to slide
// along the sideboard without tunnelling through it on a slow frame.
export function stepWalk(p,forward,strafe,seconds,hidden=[],doors=[],opening=0){
  if(p.seated)return p;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const distance=velocity*clamp(seconds,0,.1)/Math.max(1,Math.hypot(forward,strafe));
  return sweep(p,(strafe*c-forward*s)*distance,(forward*c+strafe*s)*distance,hidden,doors,opening);
}
function sweep(p,travelX,travelY,hidden,doors,opening){
  const n=Math.max(1,Math.ceil(Math.hypot(travelX,travelY)/(40*mm)));
  const dx=travelX/n,dy=travelY/n;
  let {x,y}=p;
  const sofa=!hidden.includes('sofa'),wall=!hidden.includes('wall unit');
  // Restoring hidden seating while standing in its footprint must leave a way out.
  if(sofa&&x>15.3-clearance&&y>3.1-clearance&&y<balcony.inside){
    if(x-15.3<y-3.1)x=15.3-clearance;
    else y=3.1-clearance;
  }
  // The door edges extend into the aisle. Keep the way back out open
  // if someone swings a door towards their current position.
  const gate=v=>{
    if(!wall)return -15.7+clearance;
    let edge=v<-.66-clearance?-12.25:-12;
    doors.forEach((angle,i)=>{
      if(angle&&Math.abs(v-centres[i])<2.81+clearance)
        edge=Math.max(edge,(i<3?-12.25:-12)+Math.sin(angle*1.48)*(i<3?2.77:2.51));
    });
    return edge+clearance;
  };
  const inside=(boxes,u,v)=>boxes.some(([west,east,south,north])=>
    u>west-clearance&&u<east+clearance&&v>south-clearance&&v<north+clearance);
  // The slot beside the stereo is too narrow for a listener. If the wall
  // unit reappears there, step out in front of it before resolving doors.
  if(x<gate(y)&&inside(equipment,gate(y),y))y=trayFront-clearance;
  const blocked=(u,v)=>v>indoorEdge-clearance?!balconyClear(u,v,opening,clearance):
    u<gate(v)||inside(solids,u,v)||inside(equipment,u,v)||sofa&&u>15.3-clearance&&v>3.1-clearance;
  for(let i=0;i<n;i++){
    const u=clamp(x+dx,gate(y),22.6-clearance);
    if(!blocked(u,y))x=u;
    const v=clamp(y+dy,-37.25+clearance,opening===1||y>balcony.inside?balcony.north-clearance:indoorEdge-clearance);
    // Let the shoulder slide over the slight difference in depth between
    // adjacent rows of open doors, without stepping through an open leaf.
    const edge=Math.max(x,gate(v));
    if(edge-x<5*mm&&!blocked(edge,v)){x=edge;y=v}
  }
  return {...p,x,y};
}

// Same footprints as the body sweep, with heights so a sleeve can pass
// above low furniture. The CD deck, horn and hanging lamps stand proud.
const obstacles=[
  ...solids.map((box,i)=>[...box,PARQUET,[-3.4,-1.7,9.5,2.85,2.1][i]]),
  [20.6,23,-23.5,-9.6,6.8,11.8], // office shelves
  [22.03,23,-4.75,-.45,3.55,7.9], // wall clock
  ...equipment,
  ...[
    [-2,2.62,-1.6,1.86,-1.92,.32],
    [-1.4,1.55,-.1,2.6,.05,2.83], // Victrola bell
    [-6.1,-2.7,-1.43,.88,-1.92,1.1], // jacket rack
    [-6.05,-4.55,-3.12,-1.9,-1.92,-.31], // alarm clock
    [3.27,5.95,.28,2.98,-1.92,2.65] // reading lamp
  ].map(([l,r,f,b,z,h])=>[DESK_X+l,DESK_X+r,DESK_Y+f,DESK_Y+b,z,h]),
  [-5.62,-2.38,-5.62,-2.38,8.8,14],
  [-6.8,-3.2,3.2,6.8,10.87,14]
];
const shell=[-15.7,22.6,-37.25,15.07,PARQUET,13.8];
const sofa=[15.3,23,3.1,14.55,PARQUET,-2.02];
const cabinet=[-16,-12.25,-18.55,-.66,PARQUET,9.55];
const radio=[-16,-12,-.66,15.8,PARQUET,2.1];
function gripLimit(eye,ray,radius,{hidden=[],doors=[],opening=0}){
  // Separate the moving box from the closest face, edge or corner of each
  // obstacle. The separating plane turns continuously around each corner,
  // avoiding a sudden full extension when grazing a cabinet.
  const pad=8*mm;
  const r=[radius([1,0,0])+pad,radius([0,1,0])+pad,radius([0,0,1])+pad];
  let limit=1;
  function constrain(distance,travel){
    // Round the tangent where the arm first comes alongside a surface.
    const band=145*mm;
    if(travel<=-band)return;
    const advance=travel<band?(travel+band)**2/(4*band):travel;
    limit=Math.min(limit,distance/advance);
  }
  const outside=eye[1]>=balcony.inside,passage=opening===1||outside;
  for(let i=0;i<3;i++){
    const lo=i===0&&outside?balcony.west:shell[2*i];
    const hi=i===1&&passage?balcony.north:i===0&&outside?balcony.east:shell[2*i+1];
    constrain(eye[i]-lo-r[i],-ray[i]);
    constrain(hi-r[i]-eye[i],ray[i]);
  }
  function avoid(box){
    let sq=0,toward=0;
    for(let i=0;i<3;i++){
      const delta=clamp(eye[i],box[2*i]-r[i],box[2*i+1]+r[i])-eye[i];
      sq+=delta*delta;toward+=ray[i]*delta;
    }
    const distance=Math.sqrt(sq);
    if(distance>0)constrain(distance,toward/distance);
  }
  obstacles.forEach(avoid);
  if(passage){
    avoid([-16,8.7,indoorEdge,18.22,PARQUET,14]);
    avoid([14.75,23,indoorEdge,18.22,PARQUET,14]);
    if(opening===1)avoid([13.94,15.15,17.78,24.2,PARQUET,11]);
    else avoid([8.5,14.95,17.5,18.7,PARQUET,11]);
  }
  if(!hidden.includes('sofa'))avoid(sofa);
  if(!hidden.includes('wall unit')){
    avoid(cabinet);avoid(radio);
    doors.forEach((angle,i)=>{
      if(!angle)return;
      const length=i<3?2.77:2.51;
      avoid([-16,-12+Math.sin(angle*1.48)*length,centres[i]-2.88,centres[i]+2.88,PARQUET,-2.5]);
    });
  }
  return clamp(limit,0,1);
}

export function walkRig(p,w,h){
  if(!p)return null;
  const eye=[p.x,p.y,eyeZ(p)];
  if(p.display){
    const {center}=panels[p.display];
    const lens=p.display==='tv'?{span:7.7,minWidth:11.2}:{span:4.7,minWidth:8.65};
    return makeRig({eye,target:eye,distance:Math.hypot(center[0]-p.x,center[2]-eye[2]),perspective:true,minTilt:-1.38,...lens},p.yaw,p.tilt,eye,w,h);
  }
  const rig=makeRig({eye,target:eye,distance:1,perspective:true,span:p.stereo?.91:1.12,minWidth:p.stereo?.91:.86,minTilt:-1.38},p.yaw,p.tilt,eye,w,h);
  rig.motion=p.motion;rig.gripLimit=gripLimit;
  // On the sofa the head can turn independently of the knees and feet.
  if(!p.stereo)rig.listener={yaw:p.seated?Math.PI/2:p.yaw,seat:sitting(p)};
  return rig;
}

// A stationary view from the swivel chair or the edge of the bed. Leave
// space under the television for the remote, including on a wide viewport.
export function displaySeat(key){
  if(key!=='pc'&&key!=='tv')return null;
  const [x,y,z]=panels[key].center,tv=key==='tv';
  return facing(tv?-4.5:12.98,y,[x,y,tv?z-.58:z],{display:key});
}

// Use the same physical face for a touch, pointer click or centre reticle.
// The PC panel bends towards the viewer as X = centreX - curve * u².
export function displayHit(rig,x=rig.ox,y=rig.oy){
  const {eye,right,up,front,ox,oy,focal}=rig;
  const [rx,ry,rz]=front.map((v,i)=>-v+(right[i]*(x-ox)+up[i]*(oy-y))/focal);
  const key=rx>0?'pc':'tv';
  const {center,width,height,curve}=panels[key];
  const dx=center[0]-eye[0],dy=center[1]-eye[1];
  if(rx*dx<=0||Math.abs(rx)<.35||Math.hypot(dx,dy)>2250*mm)return null;
  // Solve the quadratic at the nearest front-facing intersection. The
  // same expression reduces to the flat television plane for curve = 0.
  const side=2*ry/(width*rx),flat=dx*side-2*dy/width;
  const determinant=1+4*curve*side*flat;
  if(determinant<0)return null;
  const u=2*flat/(1+Math.sqrt(determinant));
  const z=eye[2]+(dx-curve*u*u)*rz/rx;
  return Math.abs(u)<=1&&Math.abs(z-center[2])<=height/2?key:null;
}

// Only the nearby, visible shelf is in reach. Use the same slot ray and
// published placement list as the full browser, including an empty collection.
export function walkPick(rig,bay,hidden,x=rig.ox,y=rig.oy){
  if(!bay?.enabled||bay.focus||hidden.includes('wall unit'))return null;
  const hit=cabinetIntersect(rig,x,y);
  if(!hit||(!bay.collection&&hit.bay!==0)||
    Math.hypot(BAY.frontX-rig.eye[0],hit.y-rig.eye[1])>1250*mm)return null;
  const reserved=bay.heldId||bay.deskId;
  const at=x=>hitSlot(rig,x,y,reserved,bay.collection?.placed);
  let part=at(x);
  // A one millimetre spacer can sit under the entire centre sample. Snap
  // only between two adjacent spines. Never bridge a missing copy or bookend.
  if(!part&&!reserved&&bay.collection){
    const dx=2.4*mm*rig.focal/hit.depth;
    const left=at(x-dx),right=at(x+dx);
    if(left&&right&&!left.front&&!right.front&&left.bay===right.bay&&left.item.format===right.item.format&&
       right.rowIndex===left.rowIndex+1&&right.minX-left.maxX<=1.1){
      part=at(x-dx*.5)||at(x+dx*.5)||left;
    }
  }
  return {bay:hit.bay,id:part&&(part.bay??0)===hit.bay?part.item.id:null};
}

// A reserved copy is absent from hit testing. Project its own face to find
// the empty slot, even in a stack or next to another copy of the same title.
export function homeVisible(rig,slot,hidden){
  if(!slot||slot.overflow||hidden.includes('wall unit'))return false;
  const center=slot.point(slot.width/2,slot.height/2);
  const p=projectPoint(rig,center);
  return !!p&&p[0]>=0&&p[0]<=rig.width&&p[1]>=0&&p[1]<=rig.height&&
    Math.hypot(center[0]-rig.eye[0],center[1]-rig.eye[1])<1450*mm&&
    cabinetIntersect(rig,...p)?.bay===slot.bay;
}

// Keep the copy still while the fingers approach or release it. Reverse
// exactly the same timing on the way back. A remote return just lowers it.
export function transferPose(kind,elapsed){
  const desk=kind==='lift'||kind==='place',lower=kind==='lower';
  const release=kind==='return'||kind==='place';
  const reach=lower?0:desk||kind==='stow'?150:140;
  const travel=lower?260:desk?390:510;
  const t=clamp(elapsed,0,travel+reach);
  const contact=reach?clamp((release?travel+reach-t:t)/reach,0,1):1;
  return {progress:clamp((t-(release?0:reach))/travel,0,1),contact,done:t===travel+reach};
}

function rotate(p,yaw,tilt){
  // The sofa fixes the hips. Limit head turn to the shoulders so a downward
  // glance cannot rotate all the way through the listener's own chest.
  const heading=p.seated?clamp(p.yaw+yaw,visits.sofa.yaw-1.42,visits.sofa.yaw+1.42):(p.yaw+yaw)%(2*Math.PI);
  return {...p,yaw:heading,tilt:clamp(p.tilt+tilt,-1.34,1.42)};
}

// Velocity is in world units/second. Approach the requested velocity over
// 140 ms, braking in 60 ms (at most 55.5 mm of travel after key release).
// Integrate slow frames in bounded steps. Discard time beyond a half-second
// stall, and discard all momentum when focus changes.
const rest=Object.freeze({x:0,y:0});
export function advanceWalk(pose,pace,{forward=0,strafe=0,pan=0,pitch=0},seconds,hidden=[],doors=[],opening=0){
  const elapsed=clamp(seconds,0,.5),steps=Math.ceil(elapsed*120);
  if(!steps)return {pose,pace,distance:0};
  const dt=elapsed/steps;
  const speed=pose.seated?0:velocity/Math.max(1,Math.hypot(forward,strafe));
  const yaw=pan*dt*1.65,tilt=pitch*dt*1.35;
  let {x,y}=pose.seated?rest:pace,distance=0;
  for(let i=0;i<steps;i++){
    const heading=pose.yaw+yaw/2;
    if(yaw||tilt)pose=rotate(pose,yaw,tilt);
    if(!speed||(!forward&&!strafe&&!x&&!y))continue;
    const c=Math.cos(heading),s=Math.sin(heading);
    const tx=(strafe*c-forward*s)*speed,ty=(forward*c+strafe*s)*speed;
    const braking=(!forward&&!strafe)||x*tx+y*ty<0;
    const duration=Math.hypot(tx-x,ty-y)*(braking ? .06 : .14)/velocity;
    const t=Math.min(dt,duration);
    const vx=t===duration?tx:x+(tx-x)*t/duration;
    const vy=t===duration?ty:y+(ty-y)*t/duration;
    // Integrate the ramp and any remaining time at the target speed.
    const dx=vx*dt+(x-vx)*t/2,dy=vy*dt+(y-vy)*t/2;
    const next=sweep(pose,dx,dy,hidden,doors,opening);
    distance+=Math.hypot(next.x-pose.x,next.y-pose.y);
    // Preserve sliding along a surface, never store speed into the wall.
    x=next.x===pose.x+dx?vx:0;
    y=next.y===pose.y+dy?vy:0;
    pose=next;
  }
  return {pose,pace:x||y?{x,y}:rest,distance};
}
// Camera yaw grows to the left, while screen Y and downward pitch grow together.
export function lookBy(p,dx,dy,height){
  const rate=2/Math.max(350,height);
  return rotate(p,-dx*rate,dy*rate);
}

// Request capture only from a deliberate click or shortcut. Some embedded
// browsers only allow ordinary movement inside the scene. Keep that usable.
export function mouseLook(scene,signal,change){
  const doc=scene.ownerDocument;
  let mode='off';
  const locked=()=>doc.pointerLockElement===scene;
  function set(next){
    if(mode===next)return;
    mode=next;change(mode);
  }
  function release(){
    set('off');
    if(locked())doc.exitPointerLock();
  }
  function toggle(){
    if(mode!=='off'){release();return}
    set('free');
    if(!scene.requestPointerLock)return;
    const finish=()=>{
      if(mode==='off'&&locked())doc.exitPointerLock();
    };
    try{
      // Firefox also supports the older event-only API.
      scene.requestPointerLock()?.then(finish,()=>{});
    }catch{/* Movement remains available within the canvas. */}
  }
  doc.addEventListener('pointerlockchange',()=>{
    if(locked()){
      if(mode==='off')doc.exitPointerLock();
      else set('locked');
    }else if(mode==='locked')release();
  },{signal});
  signal.addEventListener('abort',release,{once:true});
  return {toggle,release,get active(){return mode!=='off'}};
}

const [stereoX,stereoY]=cdPoint([0,-590,0]);
export const visits={
  stereo:{x:stereoX,y:stereoY,yaw:0,tilt:.413,stereo:'receiver'},
  turntable:facing(DESK_X-1.6,deskFront-4.9,[spindle[0]-1.7,spindle[1],spindle[2]]),
  bedroom:{x:6.16,y:-8.12,yaw:Math.PI-.28,tilt:.235},
  workspace:{x:5.72,y:-9.40,yaw:-2.06,tilt:.235},
  // The cushion nearest the aisle gives a view past the lampshade.
  sofa:facing(18.35,5.45,[DESK_X,DESK_Y-6.65,0],{seated:true}),
  cabinet:shelfView('cabinet'),
  radio:facing(-5.85,2.98,[-12.47,2.98,.04]),
  doorway:{x:11.35,y:10.2,yaw:0,tilt:.11},
  balcony:{x:11.35,y:26.2,yaw:0,tilt:.39},
  window:facing(-2.305,deskFront-4.3,[-2.305,17.58,4.59])
};
// Give the landing face room beside the held copy. The normal receiver
// view is nearly edge-on to a flat CD, so look over it for a case visit.
export function visitPose(key,state,portrait=false){
  if(key==='cabinet')return shelfView(key,state?.collection?.placed??[]);
  const pose={...visits[key]};
  const format=state?.collection?.lookup.get(state.heldId||state.deskId)?.item.format;
  if(key==='stereo'&&format==='cd')return {...pose,stereo:'case',tilt:.53,yaw:-.14};
  if(key==='turntable'&&format==='vinyl')pose.yaw+=portrait?.055:.15;
  return pose;
}
// Remote visits still cut to the destination. Only move through the open
// space at the front of the cushion, never across furniture in the room.
export function seatPose(p,amount){
  const sit=clamp(amount,0,1),sofa=visits.sofa;
  const forward=(1-sit)*(575+130*sit)*mm;
  return {...p,seated:true,sit,x:sofa.x-forward,y:sofa.y};
}
export function mountWalk(scene,{lp,sound,stereo,armPointer,armHit,camera,open,handle,bay,hidden,begin,end,fixtures=()=>initialFixtures,use,onDisplay}){
  const stage=scene.parentElement,anchor=stage.querySelector('#overhead');
  if(!anchor)return;
  const abort=new AbortController();
  const on=(node,type,fn,capture=false)=>node.addEventListener(type,fn,{capture,signal:abort.signal});
  const toggle=document.createElement('button'),hud=document.createElement('div');
  toggle.type='button';toggle.className='walk-toggle';toggle.textContent='Walk';toggle.setAttribute('aria-pressed','false');
  toggle.title='Walk around the room';anchor.after(toggle);
  hud.hidden=true;hud.className='walk-hud';
  hud.innerHTML='<svg class="walk-mark" aria-hidden="true"><polygon/></svg>'+
    '<div class="walk-copy glass" hidden><div aria-live="polite" aria-atomic="true"><small></small><strong></strong><span></span></div>'+
    '<div class="walk-actions"><button type="button" aria-keyshortcuts="F">Pick up</button>'+
    '<button type="button">Inspect</button><button type="button" aria-keyshortcuts="R">Put back</button>'+
    '<button type="button" class="walk-player" aria-keyshortcuts="G" hidden></button></div></div>'+
    '<span class="walk-guide glass"><span>WASD to move · Drag to look</span>'+
    '<button type="button" class="walk-look" aria-label="Mouse look" aria-keyshortcuts="M" title="Look around without dragging">Mouse look</button>'+
    '<button type="button" class="walk-reach" aria-label="Browse shelf" aria-keyshortcuts="E" hidden>Browse shelf</button><button type="button" class="walk-use" aria-keyshortcuts="E" hidden></button></span>'+
    '<span class="walk-pad">'+['W','A','S','D'].map((k,i)=>'<button type="button" class="glass" data-key="Key'+k+'" aria-label="Move '+['forward','left','back','right'][i]+'">'+['↑','←','↓','→'][i]+'</button>').join('')+'</span>';
  const mixer=document.createElement('div');
  mixer.className='amp-mix glass';mixer.hidden=true;
  mixer.innerHTML='<button type="button" aria-label="Amplifier power">A–70</button>'+
    '<button type="button" aria-label="Amplifier input"></button>'+
    '<input aria-label="Amplifier volume" type="range" min="0" max="100"><output></output>'+
    '<small>Drag the volume knob up or down · Local audio &amp; FM</small>';
  const [power,source,level,readout]=mixer.children;
  on(power,'click',()=>stereo.use('power'));
  on(source,'click',()=>stereo.use('source'));
  on(level,'input',()=>stereo.adjust(Number(level.value)/100));
  const unsubscribe=stereo?.subscribe(s=>{
    power.setAttribute('aria-pressed',String(s.power));power.textContent=s.power?'A–70  ON':'A–70  OFF';
    source.textContent={vinyl:'PHONO',cd:'CD',radio:'FM'}[s.source];
    level.value=Math.round(s.level*100);readout.value=level.value+'%';
  });
  abort.signal.addEventListener('abort',()=>unsubscribe?.());
  hud.append(mixer);stage.append(hud);
  const reach=hud.querySelector('.walk-reach'),held=new Map();
  const focus=hud.querySelector('.walk-look'),hint=hud.querySelector('.walk-guide span');
  const action=hud.querySelector('.walk-use');
  let prior=null,actionId=null;
  const labels={level:'Volume',power:'Amplifier power',source:'Change input',lamp:'Toggle desk lamp',ceiling:'Toggle ceiling lights',window:'Toggle window',radio:'Tune radio',sofa:'Sit down',stand:'Stand up',pc:'Use desk',tv:'Watch TV'};
  for(const key of cdButtons)labels['cd-'+key.action]=key.label;
  const targetAt=(rig,event)=>{
    const rect=scene.getBoundingClientRect();
    const x=event?event.clientX-rect.left:rig.ox,y=event?event.clientY-rect.top:rig.oy;
    if(pose.y>=balcony.inside)return fixtureHit(rig,x,y,hidden(),fixtures());
    if(bay()?.collection&&!bay().heldId){
      const key=stereo?.hit(rig,x,y);
      if(key)return key;
      // A ray through the eject key also crosses a wall cabinet. Resolve
      // reachable controls before looking for anything behind the player.
      if(bay().deskId&&lp.cd&&(pose.stereo||approach(rig)==='place')){
        const action=lp.hit(rig,x,y);
        if(action)return 'cd-'+action;
      }
      if(pose.stereo)return null;
    }
    return (onDisplay&&canSit()&&displayHit(rig,x,y))||fixtureHit(rig,x,y,hidden(),fixtures());
  };
  let seatFrame=0,rising=false;
  function cancelSeat(){
    cancelAnimationFrame(seatFrame);seatFrame=0;rising=false;
  }
  function changeSeat(start,end){
    cancelSeat();
    const time=performance.now(),duration=(end?610:530)*Math.abs(end-start);
    rising=end===0;
    function tick(now){
      seatFrame=0;
      const t=!duration||reduced.matches||document.hidden||hidden().includes('sofa')?1:clamp((now-time)/duration,0,1);
      if(t===1&&rising){
        rising=false;
        if(!prior){stop();return}
        releaseInput();grip=null;pose=prior;prior=null;sync();return;
      }
      pose=seatPose(pose,start+(end-start)*t*t*(3-2*t));
      if(t<1)seatFrame=requestAnimationFrame(tick);
      if(enabled()&&!document.hidden)render();
    }
    tick(time);
  }
  function visit(key,destination){
    if(display)return;
    if(key==='stand'){
      if(!pose?.seated||rising)return;
      scene.querySelector('canvas')?.focus({preventScroll:true});
      pause();changeSeat(sitting(pose),0);return;
    }
    const next=visits[key];
    if(!next||bay()?.focus)return;
    const origin=pose;
    if(next.seated&&origin?.seated)return;
    cancelSeat();
    // Explore just hid its dialog. Restore focus immediately, including
    // when a second visit reuses an existing Walk pose.
    scene.querySelector('canvas')?.focus({preventScroll:true});
    if(!pose)start();
    if(next.seated)sound?.play('sofa','hands',.72);
    pause();
    prior=next.seated?origin:null;
    pose=destination??visitPose(key,bay(),scene.clientWidth<scene.clientHeight);
    if(next.seated)changeSeat(0,1);
    else render();
  }
  on(action,'click',()=>browse());
  let pose=null,drag=null,frame=0,last=0,pace=rest;
  let display=null,resumeSeat=null;
  const enabled=()=>!!pose&&!display&&!bay()?.focus;
  const canSit=()=>!display&&!motion&&!bay()?.heldId&&!bay()?.focus;
  function findCopy(slot){
    const state=bay();
    if(!canSit()||!state?.enabled||state.deskId||hidden().includes('wall unit'))return false;
    const current=state.collection?.lookup.get(slot?.item?.id);
    if(!current||current.overflow)return false;
    visit('cabinet',copyView(current));
    return true;
  }
  // Temporarily lend the renderer a fixed camera. Keep Orbit, Walk, the
  // sofa's approach pose and any copy on the player exactly as they were.
  function sitAt(key){
    const next=displaySeat(key);
    if(!next||!canSit())return false;
    display=key;resumeSeat=seatFrame?Number(!rising):null;
    cancelSeat();pause();hud.hidden=true;scene.style.cursor='';
    if(pose)showCopy(null,null);
    camera(next);
    return true;
  }
  function leaveSeat(){
    if(!display)return;
    display=null;
    if(!pose){camera(null);return}
    hud.hidden=false;
    if(resumeSeat!==null)changeSeat(sitting(pose),resumeSeat);
    else sync();
  }
  const look=mouseLook(scene,abort.signal,mode=>{
    drag=null;
    const active=mode!=='off';
    stage.classList.toggle('mouse-look',active);
    focus.textContent=active?'Release mouse':'Mouse look';
    focus.setAttribute('aria-label',focus.textContent);
    focus.setAttribute('aria-keyshortcuts',active?'Escape M':'M');
    focus.title=active?'Return to drag controls':'Look around without dragging';
    updateHint(active);
  });
  function updateHint(active){
    const text=pose?.seated?(active?'WASD to stand':'WASD to stand · Drag to look'):
      active?'WASD to move · Click to inspect':'WASD to move · Drag to look';
    if(hint.textContent!==text)hint.textContent=text;
  }
  function toggleLook(){
    if(!enabled())return;
    scene.querySelector('canvas')?.focus({preventScroll:true});
    look.toggle();
  }
  on(focus,'click',toggleLook);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const card=hud.querySelector('.walk-copy'),mark=hud.querySelector('.walk-mark polygon');
  const [medium,title,artist]=card.querySelectorAll('small,strong,span');
  const [take,examine,put,player]=card.querySelectorAll('button');
  const coarse=window.matchMedia('(pointer:coarse)');
  let motion=null,transferFrame=0,queuedReturn=false,grip=null,settleFrame=0;
  const view=()=>walkRig(pose,scene.clientWidth,scene.clientHeight);
  function pick(event,rig=view()){
    const rect=scene.getBoundingClientRect();
    return walkPick(rig,bay(),hidden(),event?event.clientX-rect.left:undefined,event?event.clientY-rect.top:undefined);
  }
  function approach(rig){
    const state=bay();
    const item=state?.collection?.lookup.get(state.heldId||state.deskId)?.item;
    return item&&deskReach(rig,item.format,item);
  }
  const movingLabel={take:'Picking up',lift:'Picking up',place:'Placing',return:'Putting back',lower:'Putting back',stow:'Putting back'};
  function showCopy(rig,target){
    const state=bay(),reserved=state?.heldId||state?.deskId;
    const slot=rig&&state?.collection?.lookup.get(reserved||target?.id);
    reach.hidden=!target||!!reserved;
    card.hidden=!slot;
    if(card.ariaBusy!==String(!!motion))card.ariaBusy=String(!!motion);
    if(!slot){
      lp.location(!!pose,false);
      mark.removeAttribute('points');title.textContent=artist.textContent=medium.textContent='';
      return;
    }
    const i=slot.item,near=reserved&&approach(rig),atDesk=near==='place';
    const home=state.heldId&&!motion&&!atDesk&&homeVisible(rig,slot,hidden());
    lp.location(true,atDesk);
    const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
    const format=i.format==='cd'?'CD':'LP';
    const bayName='Bay '+(slot.bay+1);
    const location=motion?movingLabel[motion.kind]:home?'In hand · '+bayName:
      reserved?(state.heldId?'In hand':format==='CD'?'On player':'On desk'):bayName;
    const guide=reserved&&!atDesk&&!home&&!motion?'  /  '+near:'';
    set(medium,format+' · '+location+(i.copyNo?' · Copy '+i.copyNo:'')+guide);
    set(title,i.title);set(artist,i.artist);
    take.hidden=!!motion||!!reserved&&!atDesk;
    set(take,state.heldId?(format==='CD'?'Place on CD player':'Place on desk'):'Pick up');
    put.hidden=!reserved||!!motion&&(!['take','lift','place'].includes(motion.kind)||queuedReturn);
    player.hidden=!reserved||atDesk||!!motion;
    set(player,format==='CD'?'Go to CD player':'Go to turntable');
    examine.hidden=!!motion||!!state.deskId&&!atDesk;
    // Solid means pickup. A dashed outline is the exact landing face.
    const destination=state.heldId&&!motion&&atDesk;
    if(!reserved||home||destination){
      mark.classList.toggle('walk-destination',!!reserved);
      const ps=(destination?deskOutline(i):slot.corners).map(p=>projectPoint(rig,p));
      if(ps.every(Boolean)){mark.setAttribute('points',ps.map(p=>p.join(',')).join(' '));return}
    }
    mark.removeAttribute('points');
  }
  function releaseInput(){
    held.clear();pace=rest;drag=null;cancelAnimationFrame(frame);frame=0;
    look.release();
  }
  function pause(){
    releaseInput();
    cancelAnimationFrame(transferFrame);transferFrame=0;motion=null;queuedReturn=false;
    cancelAnimationFrame(settleFrame);settleFrame=0;grip=null;
  }
  function render(){
    cancelAnimationFrame(settleFrame);settleFrame=0;
    const carrying=!!bay()?.heldId;
    const legs=!pose.stereo&&!pose.seated&&pose.tilt>.62;
    grip=(carrying||legs)&&!reduced.matches&&!seatFrame?followGrip(grip,pose,performance.now()):null;
    // Keep settling after the last key or pointer event. Never spin an idle
    // animation loop, and retire it on a release, withdrawal or inspection.
    if(grip?.active&&!motion&&!frame&&!seatFrame)settleFrame=requestAnimationFrame(()=>{
      settleFrame=0;if(enabled()&&!document.hidden)render();
    });
    camera({...pose,motion:{kind:motion?.kind,progress:motion?.progress,contact:motion?.contact,
      stride:grip?.stride,turn:grip?.turn,nod:grip?.nod,side:grip?.side,pace:grip?.pace,forward:grip?.forward,
      screenHeight:scene.clientHeight,screenWidth:scene.clientWidth,touch:coarse.matches,
      hidden:hidden(),doors:fixtures().doors,opening:fixtures().balcony}});
    mixer.hidden=!pose.stereo||carrying;
    updateHint(look.active);
    hud.classList.toggle('at-stereo',!mixer.hidden);
    const rig=view();
    const target=pick(undefined,rig);
    showCopy(rig,target);
    actionId=motion?null:pose.seated?'stand':target?null:targetAt(rig);
    if(actionId==='balcony'&&!canSwing())actionId=null;
    action.hidden=!actionId;
    if(actionId){
      const label=actionId==='balcony'?(fixtures().balcony>.5?'Close balcony door':'Open balcony door'):
        labels[actionId]||(fixtures().doors[+actionId.slice(7)]>.5?'Close cabinet':'Open cabinet');
      if(label!==action.textContent){action.textContent=label;action.setAttribute('aria-label',label)}
    }
  }
  function canSwing(){return !pose||swingClear(pose.x,pose.y,clearance)}
  function sync(reason){
    if(!pose||display)return;
    if(!enabled()||document.hidden){pause();showCopy(null,null);return}
    if(motion&&motion.id!==bay()?.heldId){
      cancelAnimationFrame(transferFrame);transferFrame=0;motion=null;queuedReturn=false;
    }
    if(pose.seated&&hidden().includes('sofa')){visit('stand');return}
    const next=stepWalk(pose,0,0,0,hidden(),fixtures().doors,fixtures().balcony);
    // Let fixture animation alone repaint distant doors. A held copy
    // still needs the moving edges for its reach limit.
    if(reason==='swing'&&next.x===pose.x&&next.y===pose.y&&!bay()?.heldId)return;
    pose=next;render();
  }
  // Start the strip withdrawal before the next paint. Keep the reservation
  // until the very last frame of a return or placement, even on a slow GPU.
  function move(kind,id){
    const current=motion={id,kind,...transferPose(kind,0)};
    const pickup=kind==='take'||kind==='lift'||kind==='stow';
    if(pickup)handle('take',id);
    if(bay()?.heldId!==id){motion=null;return}
    const format=bay()?.collection?.lookup.get(id)?.item.format;
    let sounded=false;
    let start;
    function tick(now){
      transferFrame=0;
      if(current!==motion||!enabled()||bay()?.heldId!==id)return;
      start??=now;
      Object.assign(current,transferPose(kind,reduced.matches?Infinity:now-start));
      if(pickup&&!sounded&&current.contact===1){
        sounded=true;sound?.play(format==='cd'?'case':'sleeve');
      }
      // Recheck the target after a turn or a step during the approach.
      // A missed placement must leave the same copy in the hand.
      const missed=kind==='place'&&approach(view())!=='place';
      if(!current.done&&!missed){
        render();transferFrame=requestAnimationFrame(tick);return;
      }
      const putBack=queuedReturn;
      motion=null;queuedReturn=false;
      if(kind==='place'&&!missed){handle('drop',id);sound?.play('land',format)}
      else if(kind==='lower'||kind==='return'||kind==='stow'){handle('return',id);sound?.play('land','hands',.7)}
      else render();
      if(putBack&&(bay()?.heldId===id||bay()?.deskId===id))restore();
    }
    if(!reduced.matches){
      if(!pickup)render();
      transferFrame=requestAnimationFrame(tick);
    }
    else tick(performance.now());
  }
  function interact(){
    if(!enabled()||motion||lp.active())return;
    const state=bay();
    if(!state?.collection)return;
    if(state.heldId||state.deskId){
      if(approach(view())==='place')move(state.heldId?'place':'lift',state.heldId||state.deskId);
    }else{
      const id=pick()?.id;
      if(id)move('take',id);
    }
  }
  function restore(){
    if(!enabled())return;
    if(motion){
      if(!queuedReturn&&['take','lift','place'].includes(motion.kind)){queuedReturn=true;render()}
      return;
    }
    const state=bay();
    if(state?.deskId){
      if(lp.active())return lp.release(restore);
      if(approach(view())==='place')move('stow',state.deskId);
      else handle('return',state.deskId);
      return;
    }
    const slot=state?.collection?.lookup.get(state.heldId);
    if(!slot)return;
    move(homeVisible(view(),slot,hidden())?'return':'lower',state.heldId);
  }
  function browse(e,inspect=false){
    if(!enabled()||motion)return;
    const id=!e&&pose.seated?'stand':targetAt(view(),e);
    if(id==='pc'||id==='tv'){onDisplay(id);return}
    if(id?.startsWith('cd-')){lp.press(id.slice(3));return}
    if(id&&stereo?.use(id))return;
    if(id==='stand'){visit('stand');return}
    if(id&&use&&!pick(e)){if(id==='radio')pause();use(id);return}
    const state=bay();
    if(inspect&&lp.cd&&lp.active()&&approach(view())==='place')return;
    if(pose.stereo&&!bay()?.heldId)return;
    if(inspect&&lp.active()&&approach(view())==='place'){
      if(lp.ready)lp.toggle();
      return;
    }
    if(inspect&&(state?.heldId||(state?.deskId&&approach(view())==='place'))){
      pause();handle('inspect',state.heldId||state.deskId);return;
    }
    if(state?.heldId||state?.deskId)return;
    const target=pick(e);
    if(target){pause();open(target.bay,inspect?target.id:null)}
  }
  function stop(){
    if(display){display=null;if(!pose)camera(null)}
    if(!pose)return;
    cancelSeat();pause();pose=null;prior=null;scene.style.cursor='';
    if(bay()?.heldId)handle('return',bay().heldId);
    showCopy(null,null);camera(null);hud.hidden=true;
    stage.classList.remove('walking');toggle.setAttribute('aria-pressed','false');
    toggle.textContent='Walk';toggle.title='Walk around the room';
    stage.dispatchEvent(new Event('plinth-walk'));
    end();
  }
  // The host can expand or restore the stage without a window resize.
  const layout=new ResizeObserver(()=>{if(enabled())render()});
  layout.observe(scene);
  function start(){
    if(pose||display||bay()?.focus)return;
    begin();pose=shelfView('entrance',bay()?.collection?.placed??[]);stage.classList.add('walking');hud.hidden=false;
    toggle.textContent='Exit walk';toggle.title='Return to the previous camera';
    stage.dispatchEvent(new Event('plinth-walk'));
    toggle.setAttribute('aria-pressed','true');scene.querySelector('canvas')?.focus({preventScroll:true});render();
  }
  on(toggle,'click',()=>pose?stop():start());
  function turn(dx,dy){
    if(!dx&&!dy)return;
    pose=lookBy(pose,dx,dy,scene.clientHeight);
    schedule();
  }
  on(scene,'mousemove',e=>{
    if(enabled()&&look.active)turn(e.movementX,e.movementY);
  });
  // Locked mouse coordinates are frozen at the original button position.
  // Aim with the reticle instead. E still opens the entire bay.
  on(scene,'mouseup',e=>{
    if(look.active&&e.button===0)browse(undefined,true);
  });
  const axis=(a,b)=>Number(held.has(a))-Number(held.has(b));
  // Integrate up to each input transition, even if several keys are tapped
  // between paints. Mouse look, keys and the touch pad share a single paint.
  function advance(now){
    if(now<=last)return;
    let distance=0;
    while(last<now&&(held.size||pace!==rest)){
      // Short taps end on the same timeline as other keys. Never advance
      // the entire simulation by a minimum duration for each key released.
      let end=now;
      for(const key of held.values())end=Math.min(end,key.until);
      const next=advanceWalk(pose,pace,{
        forward:axis('KeyW','KeyS'),strafe:axis('KeyD','KeyA'),
        pan:axis('ArrowLeft','ArrowRight'),pitch:axis('ArrowDown','ArrowUp')
      },(end-last)/1000,hidden(),fixtures().doors,fixtures().balcony);
      pose=next.pose;pace=next.pace;distance+=next.distance;
      last=end;
      for(const [code,key] of held)if(key.until<=last)held.delete(code);
    }
    last=now;
    if(distance)sound?.travel(distance,now);
  }
  function schedule(){
    cancelAnimationFrame(settleFrame);settleFrame=0;
    if(!frame)frame=requestAnimationFrame(step);
  }
  function step(now){
    frame=0;
    if(!enabled()||document.hidden){releaseInput();return}
    advance(now);
    render();
    // Let each renderer queue its paint before requesting the next update.
    // Reversing this order can drop every other frame in an idle room.
    if(held.size||pace!==rest)schedule();
  }
  function press(key){
    if(!enabled()||held.get(key)?.until===Infinity)return;
    if(pose?.stereo&&key.startsWith('Key'))pose={...pose,stereo:false};
    if(pose?.seated&&key.startsWith('Key')){visit('stand');return}
    const now=performance.now();
    advance(now);
    held.set(key,{start:now,until:Infinity});schedule();
  }
  function release(key){
    const input=held.get(key);
    if(!input||input.until!==Infinity)return;
    // Keep a deliberate tap useful even on a coarse clock.
    const now=performance.now();
    input.until=Math.max(now,input.start+(key.startsWith('Key')?40:1000/60));
    advance(now);
    if(input.until<=last)held.delete(key);
    schedule();
  }
  const fields='input,textarea,select,[contenteditable],dialog,[role=dialog]';
  on(document,'focusin',e=>{
    if(pose&&e.target.closest(fields))releaseInput();
  },true);
  on(document,'keydown',e=>{
    if(!enabled()||document.hidden||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing||
      e.target.closest(fields)&&
        !(e.code==='KeyR'&&e.target.matches('.lp-track input[type=range]'))||
      !/^(Key[WASDEMFGR]|Arrow(Up|Down|Left|Right)|Escape|Home)$/.test(e.code))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(e.code==='KeyM')toggleLook();
    else if(e.code==='Escape'&&look.active)look.release();
    else if(e.code==='Escape'||e.code==='Home')stop();
    else if(e.code==='KeyF')interact();
    else if(e.code==='KeyG'){if(!card.hidden&&!player.hidden)cardAction(true)}
    else if(e.code==='KeyR')restore();
    else if(e.code==='KeyE')browse();
    else press(e.code);
  },true);
  on(document,'keyup',e=>release(e.code),true);
  on(window,'blur',()=>{pause();if(enabled())render()});on(window,'pagehide',pause);on(document,'visibilitychange',sync);on(window,'resize',sync);
  on(reach,'click',()=>browse());
  on(take,'click',interact);on(put,'click',restore);
  // An explicit card action belongs to the copy even when the centre ray
  // points at a switch, cabinet door or the CD player's controls.
  function cardAction(travel){
    if(!enabled()||motion)return;
    const state=bay(),reserved=state?.heldId||state?.deskId;
    if(travel){
      const item=state?.collection?.lookup.get(reserved)?.item;
      if(item)visit(item.format==='cd'?'stereo':'turntable');
    }else if(reserved&&!lp.active()){
      pause();handle('inspect',reserved);
    }else if(!reserved)browse(undefined,true);
  }
  on(examine,'click',()=>cardAction(false));
  on(player,'click',()=>cardAction(true));
  for(const b of hud.querySelectorAll('[data-key]')){
    on(b,'pointerdown',e=>{b.setPointerCapture(e.pointerId);press(b.dataset.key)});
    on(b,'lostpointercapture',()=>release(b.dataset.key));
  }
  // Take over the canvas only for Walk. Other views retain their original
  // pitch, needle, and orbit controls, even after a renderer fallback.
  function pointer(e){
    if(!enabled())return;
    e.stopPropagation();
    if(look.active)return;
    if(e.type==='pointerdown'&&e.button===0&&!drag){
      if(pose.y<balcony.inside&&!motion&&!bay()?.heldId&&(armPointer?.(e,scene)||bay()?.collection&&stereo?.pointer(e,scene,view())))return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
      e.target.setPointerCapture(e.pointerId);return;
    }
    if(!drag&&e.type==='pointermove'&&!motion&&!bay()?.heldId){
      const r=view(),box=scene.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
      const key=bay()?.collection&&stereo?.hit(r,x,y);
      scene.style.cursor=canSwing()&&fixtureHit(r,x,y,hidden(),fixtures())==='balcony'?'pointer':
        pose.y>=balcony.inside?'':armHit?.(e,scene)?'grab':key==='level'?'ns-resize':key||lp.cd&&lp.hit(r,x,y)||onDisplay&&displayHit(r,x,y)?'pointer':'';
    }
    if(!drag||drag.id!==e.pointerId)return;
    if(e.type==='pointermove'){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:true};
      turn(dx,dy);
    }else{
      const tap=!drag.moved&&e.type==='pointerup';drag=null;
      if(tap)browse(e,true);
    }
  }
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])on(scene,type,pointer,true);
  return {start,stop,sync,visit,restore,findCopy,sitAt,leaveSeat,canSwing,
    get outside(){return pose?.y>=balcony.inside},
    get canSit(){return canSit()},get seated(){return !!pose?.seated},releaseLook:releaseInput,destroy(){layout.disconnect();stop();abort.abort();toggle.remove();hud.remove()}};
}
