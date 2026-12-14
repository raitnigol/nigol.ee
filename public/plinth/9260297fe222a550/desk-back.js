import {FURNITURE} from './bay-anchors.js';
import {sleevePoint} from './sleeve-display.js';

// A clothbound record folio behind the CD stand. Keep this decorative,
// with no title or attribution that could be mistaken for the playing album.
export function makeDeskBack(insert,x,y){
  const n=186,s=4;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n*s;
  const g=canvas.getContext('2d',{alpha:false});
  g.scale(s,s);
  const cloth=g.createLinearGradient(0,0,n,n);
  cloth.addColorStop(0,'#2d4a47');cloth.addColorStop(.58,'#273b3e');cloth.addColorStop(1,'#101e23');
  g.fillStyle=cloth;g.fillRect(0,0,n,n);
  let seed=812;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<n*s;i++){
    g.fillStyle='rgba(236,209,171,'+random()*.08+')';g.fillRect(i/s,0,.25,n);
    g.fillStyle='rgba(0,8,2,'+random()*.22+')';g.fillRect(0,i/s,n,.25);
  }
  g.fillStyle='#06151380';g.fillRect(2.5,0,1.3,n);
  g.fillStyle='#f8c67766';g.fillRect(4,0,.4,n);
  g.strokeStyle='#c69454aa';g.lineWidth=.55;
  for(const inset of [8,10])g.strokeRect(inset,inset,n-2*inset,n-2*inset);
  g.translate(93,92);
  for(let i=0;i<27;i++){
    g.strokeStyle=i%6?'#91998042':'#d7ad6599';
    g.lineWidth=i%6?.55:.75;
    g.beginPath();g.arc(0,0,75-i*1.67,0,Math.PI*2);g.stroke();
  }
  g.strokeStyle='#c69454aa';g.lineWidth=.7;
  for(let i=0;i<64;i++){
    g.rotate(Math.PI/32);
    g.beginPath();g.moveTo(0,76);g.lineTo(0,i%8?78:81);g.stroke();
  }
  g.translate(0,-2);
  g.fillStyle='#94704a';g.beginPath();g.arc(0,0,22,Math.PI,2*Math.PI);g.fill();
  for(let i=0;i<5;i++)g.fillRect(-21+i*2,2+i*3,42-i*4,2-i*.24);
  g.translate(-93,-90);
  const shadow=g.createRadialGradient(103,155,25,103,155,87);
  shadow.addColorStop(0,'#040709e6');shadow.addColorStop(1,'#04070900');
  g.fillStyle=shadow;g.fillRect(0,0,n,n);
  return insert(canvas,x,y,396,396);
}

export function deskBack(quad,uv){
  // Match the yaw and lean of the paper jacket at the front of the stack.
  const point=(u,v)=>sleevePoint((-1.973+3.561*u)*FURNITURE,(3.519-3.553*v)*FURNITURE,-.407*FURNITURE);
  quad(point(0,0),point(1,0),point(1,1),point(0,1),uv);
}
