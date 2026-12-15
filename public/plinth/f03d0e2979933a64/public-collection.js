import {attachPackage} from './packaging.js';
import {arrangePublic} from './bay-layout.js';
import {labelPalette} from './pressings.js';

// The numeric seed only controls the missing-art label. Neither an artist match
// nor a coincidentally identical colour can merge two physical copies.
function seedFor(id){
  let h=2166136261;
  for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619);
  return h>>>0;
}
export function publicCollection(snapshot=null,tabletop=false){
  const groups=new Map();
  const items=(snapshot?.items??[]).map((row,position)=>{
    const {copyId,id,artist,title,format,year,catalogNumber,editionConfirmed,package:pack}=row;
    const edition=seedFor(copyId);
    const item={id:copyId,publicId:id,public:true,artist,title,format,year:year||'',catalog:catalogNumber||'',
      kind:pack.kind,heightMm:pack.heightMm,depthMm:pack.depthMm,thickness:pack.thicknessMm,editionConfirmed,
      gatefold:pack.kind==='gatefold',discCount:pack.kind==='double'?2:1,design:'public',missing:true,obi:false,edition,position,lang:'en',
      ...labelPalette(edition)};
    attachPackage(item,snapshot?.packages?.get(copyId));
    // The owner preview also uses public-shaped items. Require the public
    // display adapter to opt in separately for its own verified feed.
    if(tabletop===true&&!item.trial)item.tabletop=true;
    const key=JSON.stringify([artist,title,format]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
    return item;
  });
  for(const group of groups.values())if(group.length>1)group.forEach((v,n)=>v.copyNo=n+1);
  const {placed,overflow}=arrangePublic(items,snapshot?.layout);
  const lookup=new Map(placed.map(s=>[s.item.id,s]));
  const all=[...placed,...overflow].sort((a,b)=>a.item.position-b.item.position);
  if(all.length!==items.length||all.some((s,n)=>s.item!==items[n]))throw Error('Shelf membership mismatch');
  return {placed,lookup,overflow,all,revision:snapshot?.revision??null};
}
export function locationLabel(slot){
  if(slot.overflow)return 'Index only';
  const medium=slot.item.format==='cd'?'CD':'LP';
  return 'Bay '+(slot.bay+1)+' · '+medium+' '+String(slot.rowIndex+1).padStart(2,'0');
}
