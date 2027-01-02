// Physical constraints shared by the reader, editor and Record Room's write validator.
// No DOM, storage, network or artwork. Lengths are mm, footprints round outwards.
import {BAYS} from './bay-anchors.js';

export const poses=['spine','face','left','right','stack'];
export const capacity=Math.min(...BAYS.map(b=>Math.floor(10*b.usableMm)));
export const depthLimit=Math.min(...BAYS.map(b=>(b.frontX-b.backX)/b.unitsPerMm))-1;
export const footprint=item=>Math.ceil(item.thickness*10);
const clearance=(b,cd)=>((cd?b.cdCeilingZ-b.cdZ:b.vinylCeilingZ-b.vinylZ)-.002)/b.unitsPerMm;
export function fits(item){
  const cd=item.format==='cd';
  if(cd?!['jewel','double','slim','box','digipak'].includes(item.kind):item.format!=='vinyl'||!['single','gatefold','box'].includes(item.kind))return false;
  const {depthMm:d,heightMm:h,thickness:t}=item;
  return [d,h,t].every(n=>Number.isFinite(n)&&n>0)&&d<=depthLimit-1&&footprint(item)<=capacity&&
    BAYS.every(b=>h<clearance(b,cd));
}

function measure(row,bay,cd){
  const height=clearance(BAYS[bay],cd);
  let used=0,faces=0,stack=0,previous;
  const parts=[];
  for(const entry of row){
    const {item,pose}=entry;
    const front=pose==='face',flat=pose==='stack';
    if(flat&&!cd)throw Error('Keep vinyl upright.');
    if(front&&++faces>(cd?1:2))throw Error(cd?'One CD cover per bay.':'Two LP covers per bay.');
    const angle=front?(cd?.04:faces===1?.47:-.47):0;
    const roll=flat?Math.PI/2:pose==='left'?.105:pose==='right'?-.105:0;
    const width=front?item.depthMm:item.thickness,depth=front?item.thickness:item.depthMm;
    const h=item.heightMm,c=Math.cos(roll),s=Math.sin(roll);
    const reach=depth*Math.cos(angle)+width*Math.abs(Math.sin(angle));
    if(reach>depthLimit-1)throw Error('Package is too deep.');
    const high=h*c+width*Math.abs(s);
    const post=roll&&!flat?2:0;
    const span=Math.ceil(10*(front?width*Math.cos(angle)+depth*Math.abs(Math.sin(angle)):
      flat?h:width*c+h*Math.abs(s)+post));
    const join=flat&&previous?.pose==='stack'&&stack+2+high<height;
    if(!join){
      if(used)used+=front||previous.front?70:10;
      used+=span;
      stack=0;
    }else{
      used=Math.max(used,Math.round(previous.minX*10)+span);
      stack+=2;
    }
    if(used>capacity)throw Error('Not enough width in this bay.');
    if(stack+high>=height)throw Error('Package is too tall for the shelf.');
    const minX=join?previous.minX:(used-span)/10;
    const setback=Math.min(depthLimit-reach,cd?8:5);
    const part={...entry,bay,rowIndex:parts.length,angle,front,roll,width,span,post,
      minX,maxX:minX+span/10,high,bottom:stack,lift:stack+Math.max(0,-width*s),
      left:minX+Math.max(0,h*s)+Math.max(0,depth*Math.sin(angle))+(s>0?post:0),
      setback:setback+Math.max(0,-width*Math.sin(angle))};
    stack+=high;
    parts.push(part);
    previous=part;
  }
  const pad=Math.floor((capacity-used)/2)/10;
  for(const p of parts){p.left+=pad;p.minX+=pad;p.maxX+=pad}
  return {parts,used:used/10};
}

export function homes(placed){
  return placed.map(p=>({copyId:p.item.id,bay:p.bay,pose:p.pose||(p.front?'face':'spine')}));
}

// Reconcile against current membership on every read. Only a save is strict.
// Preserve explicit homes first, then try displaced and new copies edge-on.
export function resolvePlan(items,plan,strict=false){
  // Common case: validate a complete saved plan in one pass per row.
  if(!strict){
    try{return resolvePlan(items,plan,true)}catch{/* Reconcile changed dimensions or membership below. */}
  }
  const byId=new Map(items.map(item=>[item.id,item]));
  const rows=BAYS.map(()=>({cd:[],vinyl:[]}));
  const seen=new Set(),pending=[],overflow=[];
  if(!Array.isArray(plan)||byId.size!==items.length)throw Error('Invalid collection or arrangement.');
  for(const home of plan){
    const {copyId,bay,pose}=home||{};
    const item=byId.get(copyId);
    if(!item||seen.has(copyId)||!Number.isInteger(bay)||!rows[bay]||!poses.includes(pose)||
       Object.keys(home).length!==3||!fits(item)){
      if(strict)throw Error('Invalid, duplicate or unavailable copy.');
      continue;
    }
    seen.add(copyId);
    const row=rows[bay][item.format];
    row.push({item,pose});
    if(!strict){
      try{measure(row,bay,item.format==='cd')}
      catch{row.pop();pending.push({item,bay})}
    }
  }
  const result=rows.map((r,bay)=>({cd:measure(r.cd,bay,true),vinyl:measure(r.vinyl,bay,false)}));
  for(const item of items)if(!seen.has(item.id))pending.push({item});
  for(const {item,bay} of pending){
    const format=item.format;
    if(fits(item)){
      const choices=BAYS.map((_,i)=>i).sort((a,b)=>a===bay?-1:b===bay?1:result[a][format].used-result[b][format].used);
      let placed=false;
      for(const i of choices){
        const row=rows[i][format];
        if(result[i][format].used+item.thickness>capacity/10)continue;
        row.push({item,pose:'spine'});
        try{result[i][format]=measure(row,i,format==='cd');placed=true;break}
        catch{row.pop()}
      }
      if(placed)continue;
    }
    overflow.push({item,overflow:true,bay:null});
  }
  const placed=result.flatMap(r=>[...r.cd.parts,...r.vinyl.parts]);
  return {placed,overflow,rows:result,plan:homes(placed)};
}

// The three bays have identical clearances. Work in tenths of a millimetre
// until the final rigid transform. Round mounted footprints outwards.
const gap=10;

// First establish how many fit edge-on. The display stands may use spare
// space only. Never remove a copy from a row in order to showcase another.
function pack(items,limit=capacity){
  const rows=[];
  let used=0;
  for(const item of items){
    const width=footprint(item);
    if(!used||used+gap+width>limit){
      if(rows.length===BAYS.length)break;
      rows.push([]);
      used=0;
    }
    rows.at(-1).push(item);
    used+=width+(used?gap:0);
  }
  return rows;
}

// Minimise the widest row without reordering. A row is a contiguous range
// of one format. If the second format is shorter, use the same open bays.
function balanced(items,count){
  if(!items.length||count<=1)return items.length?[items]:[];
  let low=Math.max(...items.map(footprint)),high=capacity;
  while(low<high){
    const limit=Math.floor((high+low)/2);
    const rows=pack(items,limit);
    const fits=rows.length<=count && rows.at(-1).at(-1)===items.at(-1);
    if(fits)high=limit;else low=limit+1;
  }
  return pack(items,low);
}

function displayRow(row,bay){
  const cd=row[0].format==='cd';
  const ends=cd?[.04]:row.length>1?[.405,.44,.47]:[];
  const plans=ends.map(turn=>[turn,!cd?-turn:0]);
  if(!cd)plans.push([.02,0]);
  plans.push([0,0]);
  for(const [first,last] of plans){
    const poses=row.map((item,i)=>{
      const angle=i===0?first:i===row.length-1?last:0;
      const front=!!angle, c=Math.cos(angle),s=Math.sin(angle);
      const width=front?item.depthMm:item.thickness;
      const depth=front?item.thickness:item.depthMm;
      const span=Math.ceil(10*(c*width+Math.abs(s)*depth));
      const reach=Math.abs(s)*width+c*depth;
      const setback=Math.min(depthLimit-reach,cd?(front?6:9+i%4*1.1):5+i%3);
      return {angle,front,width,span,dx:Math.max(0,depth*s),dy:setback+Math.max(0,-width*s),setback};
    });
    if(poses.some(p=>p.setback<1))continue;
    // Leave room for a bookend between a display and its neighbouring spines.
    // A dense row of spines uses the standard one millimetre throughout.
    const spacing=poses.map((p,i)=>i===0?0:p.front||poses[i-1].front?70:gap);
    const used=poses.reduce((n,p,i)=>n+p.span+spacing[i],0);
    if(used>capacity)continue;
    let x=Math.floor((capacity-used)/2);
    return row.map((item,i)=>{
      const p=poses[i];
      x+=spacing[i];
      const minX=x/10;
      const part={item,left:minX+p.dx,setback:p.dy,width:p.width,angle:p.angle,front:p.front};
      x+=p.span;
      return {...part,bay,rowIndex:i,minX,maxX:x/10};
    });
  }
  throw Error('Unable to allocate an edge-on shelf row');
}

export function shelfPlan(items,plan){
  const ids=new Set(),formats={cd:[],vinyl:[]};
  for(const item of items){
    if(item?.public!==true||typeof item.id!=='string'||!item.id.trim()||ids.has(item.id))
      throw Error('Invalid public copy');
    ids.add(item.id);
    if(fits(item))formats[item.format].push(item);
  }
  // [] is an active arrangement with no surviving homes. Only an absent
  // or reset layout should use the original automatic display stands.
  if(Array.isArray(plan))return resolvePlan(items,plan);
  const compact=Object.values(formats).map(list=>pack(list));
  const count=Math.max(...compact.map(rows=>rows.length));
  const map=new Map();
  for(const rows of compact){
    balanced(rows.flat(),count).forEach((row,bay)=>{
      for(const part of displayRow(row,bay))map.set(part.item.id,part);
    });
  }
  const placed=[],overflow=[];
  for(const item of items){
    const part=map.get(item.id);
    if(part)placed.push(part);
    else overflow.push({item,overflow:true,bay:null});
  }
  return {placed,overflow};
}
