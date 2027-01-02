import {photoPlate} from './bay-plates.js';

// Fictional releases. Copy identity is deliberately independent of the edition.
// No playback metadata, provider artwork, network calls or persistent state.
export const SAMPLE_VERSION = 1;
const editions = [
  // Artist, title, year, paper, ink, second ink, imprint, artwork, language.
  ['Kaisa Vool','Sillavalgus',1986,'173866','fff3ce','ff6246','EHA','river'],
  ['Võnge','Klaaslagi',2002,'caff32','151611','7754ed','LX','glass'],
  ['Riko Nami','Summer Transit',1984,'ff4778','fff9ec','104997','AMI','port','en'],
  ['Ergo 6','Paneel',1997,'b82c1e','ffecbd','160e14','KVT','block'],
  ['Lumi K','Väävel',2004,'2d164c','f2d9ff','bf7fee','LX','chrome'],
  null, // A second physical copy of Väävel.
  ['Nora Vale','Paper Moons',1974,'f7deb2','202272','f55239','RIT','birds','en'],
  ['Signal 17','Push / Pull',1998,'eb6a21','19194d','ffe3ab','LX','pitch','en'],
  ['Metsara','Hajuv',1991,'0e493b','faf7d9','c3c05b','EHA','forest'],
  ['Ivo Ruut','Sajab',1993,'191516','ffb837','e23d2b','KVT','rain'],
  ['Mara Silt','Lõunatuul',1980,'ded7c3','423f39','8d7861','EHA','blank'],
  ['Futura Poe','Dream Loop',2000,'f0aacc','45112b','d22245','AMI','heart','en'],
  ['Kalda','Viimane buss',1982,'ecb533','181538','e52b26','EHA','bus'],
  ['Põhi','Polaaröö',1975,'101d39','ffe5a0','7792d1','KVT','eclipse'],
  ['Rada','Kolm',1968,'f9e5bc','131d21','c73528','RIT','trio'],
  ['Vetikas','Sügav',1993,'035551','f1f88b','35d2c8','KVT','tide'],
  ['Vera Trace','Half Tide',1979,'f88a5e','25192d','f8eaca','EHA','island','en'],
  ['Kaja 9','Vaikus',2001,'222322','f0ece7','ff4d00','LX','mountain'],
  ['Koro Trio','Foon',1971,'2047b9','ffebd4','f64222','RIT','brass'],
  ['Vooluring','Horisont',1988,'842138','ffdc86','f26538','EHA','grid']
];
// Fictional samples only. Published copies get their finish from Record Room.
const colours={
  bus:{vinyl:{finish:'splatter',base:'#ffb940',accent:'#811431',translucency:38},
    vinyl2:{finish:'clear',base:'#ccdfec',accent:'#edffff',translucency:96}},
  eclipse:{vinyl:{finish:'marble',base:'#122344',accent:'#b1e6fa',translucency:19}},
  trio:{vinyl:{finish:'solid',base:'#bb1937',accent:'#f2dfbd',translucency:0}}
};
export const PRESSINGS = Object.freeze(editions.map((d,i)=>{
  const n = d ? i : 4;
  const [artist,title,year,paper,ink,accent,label,design,lang='et'] = editions[n];
  const cd = i<12, gatefold = design==='bus', double=design==='pitch', digi=design==='heart';
  const id = (cd?'cd-':'lp-')+String(i%12+1).padStart(2,'0');
  return Object.freeze({id,format:cd?'cd':'vinyl',artist,title,year,catalog:label+'-'+(103+7*n),
    color:'#'+paper,ink:'#'+ink,accent:'#'+accent,label,design,lang,obi:design==='port',
    gatefold,...colours[design],...(digi?{depthMm:140,heightMm:125,hasInsert:true}:{}),kind:digi?'digipak':double?'double':gatefold?'gatefold':cd?'jewel':'single',discCount:gatefold||double?2:1,
    missing:design==='blank',thickness:digi?7:double?24:cd?10.4:gatefold?6:3.5,edition:n});
}));

const tau=Math.PI*2, sans='Arial, Helvetica, "Liberation Sans", sans-serif', serif='Georgia, "Times New Roman", "Liberation Serif", serif', mono='"Courier New", "Liberation Mono", monospace';
const tracks={
  en:['Looking East','Half Past Two','Ferry Lights','In the Lift','Weather Report','Signal to Shore','Off Season','Days in Colour','Jetty','Southbound','Linen Sheets','Opening Night','On the Line','A Fine Mist','In the Palms','Yearbook','The Junction','Pearl Blue','Final Call','Tidal Pool','Petals'],
  et:['Esimene lumi','Soojaveetoru','Sild','Kuni koidab','Anne kanal','Kollased majad','Maantee','Mustvalge','Jääminek','Ringtee','Sügis','Mai','Hommikune tramm','Kaste','Udu','Tagasi','Tühi rand','Peegelpilt','Viies korrus','Aknalaual','Öine linn']
};
function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function palette(g){
  function rect(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function oval(c,x,y,w,h=w,rot=0){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,rot,0,tau);g.fill()}
  function poly(c,...p){
    g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    g.closePath();g.fillStyle=c;g.fill();
  }
  function line(c,w,...p){
    g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function fade(y0,y1,...colors){
    const fill=g.createLinearGradient(0,y0,0,y1);
    colors.forEach((v,i)=>fill.addColorStop(i/(colors.length-1),v));return fill;
  }
  function type(word,x,y,size,c,max=1000,style='bold',face=sans,align='left'){
    g.font=style+' '+size+'px '+face;g.fillStyle=c;g.textAlign=align;
    g.fillText(word,x,y,max);
  }
  function mark(x,y,size,c){
    for(let i=0;i<3;i++)oval(c,x+size*(i-1)*.31,y,size*.115,size*.4,.47);
  }
  return {rect,oval,poly,line,fade,type,mark};
}

// The public projection grants no artwork. These inks belong to the Plinth
// library stationery, chosen by stable copy identity, never sampled from art.
const stock=[
  ['ece0c4','252b35','af4930'], ['1a354e','fff2d6','ea984d'],
  ['932b21','fff4dc','e09d5d'], ['e3bb63','261f24','a53e29'],
  ['164339','fbf0d7','bcd28a'], ['c8d3c4','152a28','2a746a'],
  ['ded1c3','3d2134','ae4c54'], ['4c2b43','fbeace','e89991'],
  ['302e2c','fcf1d0','dc914c'], ['b3c9d7','15273c','2f618a'],
  ['743c2e','fff5e0','d9b364'], ['dda077','271d1c','873627'],
  ['3c4830','fff2d5','dac578'], ['f1deb1','3a2a27','b35435'],
  ['52342f','ffe6c9','dfa263'], ['c4c69e','232d27','57603b']
];
export function labelPalette(seedNumber){
  const [base,text,detail]=stock[(seedNumber>>>0)%stock.length];
  return {color:'#'+base,ink:'#'+text,accent:'#'+detail,label:'PLINTH'};
}

// Two bounded lines per field. Reserve the full column for unbroken names.
// Use graphemes as a last resort so a single long word remains readable.
function nameBlock(g,value,style,font,size,y,ink){
  const text=value.trim().replace(/\s+/g,' '),limit=863;
  g.font=style+' '+size+'px '+font;
  const length=g.measureText(text).width;
  let lines=[text];
  if(length>limit*1.12){
    const words=text.split(/\s+/);
    let at=0,cut=0;
    for(let i=0;i<words.length-1;i++){
      at+=words[i].length+1;
      if(Math.abs(at-text.length/2)<Math.abs(cut-text.length/2))cut=at;
    }
    if(cut>text.length*.25&&cut<text.length*.75){
      lines=[text.slice(0,cut).trim(),text.slice(cut).trim()];
    }else if(length>limit*1.7){
      const chars=typeof Intl.Segmenter==='function'
        ?Array.from(new Intl.Segmenter().segment(text),part=>part.segment):Array.from(text);
      const n=Math.ceil(chars.length/2);
      lines=[chars.slice(0,n).join(''),chars.slice(n).join('')];
    }
  }
  const widest=lines.length===1?length:Math.max(...lines.map(line=>g.measureText(line).width));
  const em=Math.min(size,218/lines.length,size*limit/Math.max(1,widest));
  // Cap the height reduction before squeezing unusually long titles.
  const scale=Math.max(51,em);
  g.fillStyle=ink;g.textAlign='left';g.font=style+' '+scale+'px '+font;
  for(const line of lines){
    g.fillText(line,64,y+.83*scale,limit);
    y+=scale*1.05;
  }
  return y;
}

// Custom spine colours and sampled covers can land close to the contrast
// threshold. Keep the chosen paper intact and change only the type ink.
function spineInk(paper,ink){
  const light=hex=>[.2126,.7152,.0722].reduce((total,weight,i)=>{
    const c=parseInt(hex.slice(1+i*2,3+i*2),16)/255;
    return total+weight*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },.05);
  const a=light(paper),b=light(ink);
  return Math.max(a,b)>=4.5*Math.min(a,b)?ink:a*a>.05*1.05?'#000000':'#ffffff';
}

// Keep type at a useful height even on a narrow spine. Allow a condensed
// face, then shorten at a grapheme boundary rather than flattening every
// letter into a hairline. The full strings remain in the inspector.
function spineText(g,text,x,y,width,ink){
  const limit=width/.68;
  if(g.measureText(text).width>limit){
    const chars=typeof Intl.Segmenter==='function'
      ?Array.from(new Intl.Segmenter().segment(text),part=>part.segment):Array.from(text);
    let low=0,high=chars.length;
    while(low+1<high){
      const mid=(low+high)>>1;
      if(g.measureText(chars.slice(0,mid).join('')+'…').width<=limit)low=mid;
      else high=mid;
    }
    text=chars.slice(0,low).join('').trimEnd()+'…';
  }
  g.fillStyle=ink;g.textAlign='left';g.fillText(text,x,y,width);
}

function catalogueSpine(g,r,w,medium){
  const {color,accent,artist,title}=r,ink=spineInk(color,r.ink);
  const {rect,oval,type}=palette(g);
  g.translate(w,0);g.rotate(Math.PI/2);g.scale(1,w/54);
  // Match the front stationery. Reserve the ends for the real format,
  // catalogue or year, and the same copy number shown in Browse.
  const variant=(r.edition>>>6)%3,band=variant===1;
  const tag=medium==='CD'?72:medium==='VINYL'?116:84;
  const code=String(r.catalog||r.year||''),copy=r.copyNo?'Copy '+r.copyNo:'';
  const meta='bold 26px '+mono;
  g.font=meta;
  const codeWidth=code?Math.min(212,g.measureText(code).width+32):0;
  const copyWidth=copy?Math.min(180,g.measureText(copy).width+28):0;
  const end=1000-copyWidth-codeWidth;
  if(variant!==2)rect(ink,0,0,tag,54);
  type(medium,tag/2,37,28,variant===2?ink:color,tag-20,'bold',sans,'center');
  rect(accent,tag,0,8,54);
  if(variant===2)rect(ink,tag-7,0,4,54);

  const start=tag+26,span=end-start-52;
  const byline=band?'italic bold 40px '+sans:'bold 40px '+sans;
  const headline=variant===0?'italic bold 41px '+serif:variant===1?'bold 39px '+sans:'bold 41px '+serif;
  g.font=byline;
  const a=g.measureText(artist).width;
  g.font=headline;
  const b=g.measureText(title).width;
  // A long title cannot squeeze out a short artist, and vice versa.
  const share=Math.min(.52,Math.max(.42,a/Math.max(1,a+b)));
  const artistWidth=Math.max(1,Math.min(a,Math.max(span*share,span-b)));
  const titleWidth=span-artistWidth;
  const divider=start+artistWidth+16;
  g.font=byline;
  spineText(g,artist,start,40,artistWidth,ink);
  if(band)rect(ink,divider,0,end-divider,54);
  else if(variant===0)oval(ink,divider,27,5);
  else rect(ink,divider-2,10,4,34);
  g.font=headline;
  spineText(g,title,divider+16,40,titleWidth,band?color:ink);

  if(code){
    if(variant===0)rect(ink,end,0,codeWidth,54);
    if(variant===2)rect(ink,end,11,2,32);
    g.font=meta;
    spineText(g,code,end+14,36,codeWidth-28,variant===0?color:ink);
  }
  if(copy){
    rect(accent,1000-copyWidth,0,6,54);
    type(copy,1000-copyWidth+14,36,26,ink,copyWidth-24,'bold',mono);
  }
}

function catalogueLabel(g,r,side,w){
  const {color,ink,accent,title,artist,year,catalog}=r;
  const {rect,oval,type}=palette(g);
  rect(color,0,0,w,1000);
  // Unapproved back artwork is blank paper, including on the CD tray.
  if(side==='back')return;
  const medium=r.format==='cd'?'CD':r.format==='vinyl'?'VINYL':'SET';
  if(side==='spine')return catalogueSpine(g,r,w,medium);
  // An archival sleeve. The only decoration is a cropped stack of groove
  // circles in the two inks of the stock. No imprint, track data or logos.
  const right=936;
  type('PLINTH   /   SHELF LABEL',64,92,29,ink,550,'bold',mono);
  type(medium,right,92,30,ink,210,'bold',mono,'right');
  rect(ink,64,115,872,3);
  const next=nameBlock(g,artist,'bold',sans,143,158,ink);
  const bottom=nameBlock(g,title,'italic',serif,117,next+12,ink);
  const line=Math.max(492,bottom+42);
  const variant=(r.edition>>>6)%3;
  const size=1000-line;
  const x=variant===0?775:variant===1?306:500;
  const y=1000+size*.22;
  const radius=size*1.22;
  oval(accent,x,y,radius);
  for(let n=0;n<21;n++){
    g.beginPath();g.arc(x,y,radius*(.65+n*.016),0,tau);
    g.strokeStyle=color;g.lineWidth=radius*.006;g.stroke();
  }
  oval(color,x,y,radius*.61);
  oval(ink,x,y,radius*.57);
  oval(color,x,y,radius*.25);
  const meta=[year,catalog].filter(Boolean).join('   /   ');
  if(meta){
    const left=variant===0?64:936;
    type(meta,left,line+22,27,ink,variant===2?241:386,'bold',mono,left===64?'left':'right');
  }
}

function spine(g,r,width){
  const {rect,oval,poly,type,mark}=palette(g), {color,ink,accent,title,artist,catalog,design}=r;
  const sansLabel=r.label==='LX', light=r.label==='EHA'||r.label==='RIT';
  g.translate(width,0);g.rotate(Math.PI/2);g.scale(1,width/54);
  rect(color,0,0,1000,54);
  if(design==='port'){
    rect('#ffefb6',8,3,121,48);
    type('AMI',68,40,34,'#292053',108,'bold',sans,'center');
    type('SUMMER TRANSIT',160,42,42,ink,456,'italic bold');
    type('R I K O    N A M I',629,37,29,ink,202);
  }else if(design==='bus'){
    rect(ink,0,0,1000,54);
    for(let i=0;i<3;i++)rect(i===1?'#e65337':color,0,12+i*11,79-i*7,6);
    type('KALDA',100,44,47,color,190,'italic bold');
    type('VIIMANE BUSS',321,39,34,'#fff0c1',438);
    mark(808,27,42,color);rect(color,853,0,147,54);
    type(catalog,928,37,28,ink,124,'bold',mono,'center');
    return;
  }else if(design==='brass'||design==='block'){
    const band=design==='brass'?accent:'#171413';
    rect(band,0,0,108,54);mark(54,27,49,ink);
    type(artist.toUpperCase(),127,44,46,ink,322,'900');
    rect(ink,441,0,318,54);
    type(title.toUpperCase(),590,44,47,band,256,'900',sans,'center');
    type(r.label,806,39,29,ink,70,'bold',sans,'center');
  }else{
    if(sansLabel){
      for(let j=0;j<4;j++)poly(ink,14+j*14,49,26+j*14,5,34+j*14,5,22+j*14,49);
    }else{
      oval(ink,37,27,22);mark(37,27,31,color);
      rect(accent,75,0,7,54);
    }
    const a=artist.toUpperCase(), b=title.toUpperCase();
    const z=Math.max(300,Math.min(460,700*(a.length+.5)/(a.length+b.length)));
    const traditional=design==='river'||design==='eclipse'||design==='island';
    type(a,110,41,40,ink,z,'bold',traditional?serif:sans);
    if(design==='heart')oval(ink,z+128,28,5);
    else rect(ink,z+127,12,2.4,29);
    const elegant=light||design==='heart'||design==='eclipse';
    type(elegant?title:b,z+149,41,elegant?42:36,design==='river'?'#ffbfba':ink,680-z,elegant?'italic bold':'bold',elegant?serif:sans);
  }
  rect(ink,856,0,144,54);
  type(catalog,928,37,28,color,124,'bold',mono,'center');
  rect('#ffffff2b',0,1,1000,2);rect('#00000027',0,51,1000,2);
}
function reverse(g,r,w,rand){
  const {rect,oval,line,type,mark}=palette(g), {ink,color,artist,title,label,lang,year,edition,catalog}=r;
  const cw=w,lp=r.format==='vinyl',older=year<1990;
  const face=older?serif:sans;
  rect(color,0,0,w,1000);
  if(!r.missing){
    const sheet=plateCell(r);
    const x=cw-422, y0=268, edge=360;
    if(sheet){
      const [image,sx,sy,sw,sh]=sheet;
      // A second crop, as on a tray insert. Isolate a reflection, an instrument,
      // or part of the landscape without reproducing the front typography.
      const [u,v]={
        river:[.015,.46],port:[.45,.38],heart:[.2,.25],block:[.32,.1],
        bus:[.06,.27],eclipse:[.28,.46],island:[.4,.15],brass:[.39,.33]
      }[r.design];
      rect(ink,x-4,y0-4,edge+8,edge+8);
      g.drawImage(image,sx+sw*u,sy+sh*v,.5*sw,.5*sh,x,y0,edge,edge);
      rect(color+'18',x,y0,edge,edge);
      type(catalog,x,678,25,ink,157,'bold',mono);
      line(ink,1.7,x+142,670,x+279,670);
      type(String(year),x+edge,678,24,ink,75,'bold',mono,'right');
      type(artist.toUpperCase(),x,725,29,ink,edge,'bold',face);
    }else{
      g.save();g.translate(cw-247,476);
      for(let i=0;i<23;i++){
        g.rotate(tau/23);
        oval(r.accent,111,0,92,10.5);
      }
      g.restore();
      oval(ink,cw-247,476,87);mark(cw-247,476,89,color);
    }
    type(artist.toUpperCase(),61,114,70,ink,cw-350,'bold',face);
    type(title,62,185,69,ink,cw-210,'italic',face);
    mark(cw-114,105,106,ink);
    line(ink,3,63,226,cw-65,226);
    for(let i=0;i<8;i++){
      const index=lp?(i<4?'A':'B')+(1+i%4):('0'+(i+1));
      const y=303+i*59+(lp&&i>3?19:0), name=(i===1?title:tracks[lang][(edition*5+i*4)%tracks[lang].length]);
      if(lp&&i===4)line(ink,1.3,64,y-53,cw-487,y-53);
      type(index,64,y,30,ink,56,'bold',mono);
      type(name,138,y,35,ink,cw-716,'normal',face);
      type((2+Math.floor(rand()*3))+':'+String(Math.floor(rand()*60)).padStart(2,'0'),cw-487,y,26,ink,90,'normal',mono,'right');
    }
    line(ink,3,63,782,cw-65,782);
  }else{
    type(artist,65,461,100,ink,850);
    type(title,65,574,104,ink,890,'italic',serif);
  }
  mark(92,869,74,ink);type(label+'   /   '+catalog,165,863,33,ink,440);
  type('STEREO     '+year+'     '+(lp?'33⅓ RPM':'COMPACT DISC'),166,906,23,ink,441,'bold',mono);
  // Pattern only. This sample code cannot identify a retail product.
  rect('#fffae9',cw-343,821,280,112);
  for(let x=cw-327;x<cw-84;){const b=rand()*6+1;rect('#141515',x,835,b,60);x+=b+rand()*5+2}
  type(catalog+'    S A M P L E',cw-203,922,18,'#16171a',235,'bold',mono,'center');
}
function wrapObi(g,x){
  const {rect,oval,line,type,mark}=palette(g), blue='#152459', pink='#fb3468', warm='#fff4c4';
  g.save();g.translate(x,0);
  rect('#170b3722',-6,0,146,1000);rect('#170b3730',0,0,138,1000);
  rect(pink,0,0,132,1000);rect(blue,0,0,132,128);mark(66,52,66,warm);
  type('AMI',66,104,30,warm,103,'bold',sans,'center');
  // Hand-lettered katakana keeps the music obi intact without a CJK system font.
  const strokes={
    'サ':[[0,3,10,3],[2,0,2,6],[8,0,8,4,7,7,4,10]],
    'マ':[[0,1,10,1,5,7],[2,5,8,10]],
    'ー':[[5,0,5,10]],
    'ト':[[3,0,3,10],[3,4,9,7]],
    'ラ':[[2,0,8,0],[0,3,10,3,8,7,4,10]],
    'ン':[[1,1,4,3],[1,9,5,8,8,5,10,1]],
    'ジ':[[1,1,4,2.4],[0,4,3,5.5],[1,10,5,9,8,7,10,4],[7,0,8,1.9],[9,-1,10,1]],
    'ッ':[[2,5,3,7],[5,4,5.7,6],[9,4,8,7,5,10]],
    'リ':[[2,0,2,5],[8,0,8,5,7,8,4,10]],
    'コ':[[0,1,9,1,9,10],[0,9,9,9]],
    'ナ':[[0,3,10,3],[6,0,6,5,5,8,2,10]],
    'ミ':[[1,0,9,2],[2,4,8,5.5],[1,8,9,10]]
  };
  function letter(c,x,y,width,tone){
    g.save();g.translate(x-width/2,y-width);g.scale(width/10,width/10);g.lineCap='square';
    for(const segment of strokes[c])line(tone,1.38,...segment);
    g.restore();
  }
  [...'サマートランジット'].forEach((v,i)=>{
    const y=188+i*60;
    letter(v,66,y,41,warm);
  });
  rect(warm,12,715,108,76);[...'リコナミ'].forEach((c,i)=>letter(c,28.5+25*i,762,17,blue));
  oval(blue,66,882,52);
  type('CD',66,881,32,warm,80,'bold',sans,'center');
  type('1984',66,911,22,warm,80,'bold',sans,'center');
  type('AMI-117',66,978,21,warm,105,'bold',mono,'center');g.restore();
}
import {drawPrint} from './packaging.js';
export function printSurface(item,side='front',size=768){
  if(!['front','back','spine'].includes(side))throw new RangeError('Unknown printed side');
  if(!Number.isFinite(size)||size<=0)throw new RangeError('Invalid print size');
  const h=Math.min(4096,Math.max(1,Math.round(size)));
  const cd=item.format==='cd';
  const aspect=side==='spine'?(cd?6.5/120:1/24):item.public&&item.kind==='digipak'?(item.depthMm||140)/(item.heightMm||125):cd&&side==='back'?138/118:1;
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(h*aspect));canvas.height=h;
  const g=canvas.getContext('2d',{alpha:false});
  if(item.public===true&&item.art?.[side]){
    drawPrint(g,item.art[side],side,canvas.width,h,item.color);return canvas;
  }
  const rand=seeded(item.edition+79);
  g.scale(canvas.width/(1000*aspect),h/1000);
  if(item.public===true)catalogueLabel(g,item,side,1000*aspect);
  else if(side==='spine')spine(g,item,1000*aspect);
  else{
    if(side==='back')reverse(g,item,1000*aspect,rand);
    else if(!photoFront(g,item))front(g,item,rand);
  }
  // Fine, seeded paper flecks in print coordinates. No readback of GPU canvases.
  if(side!=='spine'&&h>192) {
    const n=Math.min(item.public?5500:14000,Math.floor(h*h*.04));
    const d=Math.min(3,1200/h);
    for(const tone of ['#fbeac91a','#24191219']){
      g.fillStyle=tone;for(let i=0;i<n;i++)g.fillRect(rand()*1000*aspect,rand()*1000,d,d);
    }
  }
  return canvas;
}

function front(g,r,rand){
  const {rect,oval,poly,line,type,fade,mark}=palette(g);
  const {title,artist,color,ink,accent,catalog,design}=r;
  const top=title.toUpperCase(),name=artist.toUpperCase();
  const cream='#fff2ca';
  const field=(...colors)=>rect(fade(0,1000,...colors),0,0,1000,1000);
  const center=(s,y,size,c,max=892,style='bold',face=sans)=>type(s,500,y,size,c,max,style,face,'center');
  const stamp=()=>{mark(83,922,68,ink);type(catalog,142,933,31,ink,241,'bold',mono)};
  const skyline=(y,c,high=200)=>{
    for(let x=-32;x<1000;){
      const w=30+rand()*141,h=rand()*high+31;
      rect(c,x,y-h,w,h+1);
      if(rand()<.4)rect(c,x+14,y-h-23,4,35);
      for(let j=7;j<w-15;j+=14)
        for(let k=9;k<h-12;k+=17)if(rand()>.74)rect(rand()>.5?'#ffcd70':'#f77d4e',x+j,y-h+k,8,7);
      x+=w-4;
    }
  };
  rect(color,0,0,1000,1000);
  switch(design){
  case 'river': {
    field('#071b5d','#2d5295','#ec5873','#ff7640','#ffc05d');
    oval(fade(245,681,'#ffec96','#ffa02a','#fb4639'),612,477,249);
    for(let i=0;i<8;i++)rect('#fc6864',290,473+i*21,644,i+1);
    for(let i=0;i<15;i++)rect('#ffe2bb7a',rand()*1000,270+rand()*292,rand()*209+20,rand()*4+1);
    skyline(677,'#413265',109);
    poly('#172149',281,639,293,428,304,639);
    rect('#172149',269,566,47,105);
    skyline(697,'#151946',87);
    rect(fade(697,1000,'#4276b1','#2c4a99','#181542'),0,697,1000,303);
    for(let i=0;i<600;i++){
      const y=rand()*300+697,x=rand()*1000;
      rect(Math.abs(x-597)<(118+rand()*121)?['#ffa937','#ff625a',cream][i%3]:['#172157','#5669c8','#f28284'][i%3],x,y,rand()*70,rand()*4+1);
    }
    const arch=t=>[36+t*934,687-Math.sin(t*Math.PI)*250];
    for(let i=0;i<39;i++){
      const [x,y]=arch(i/38);
      rect('#10173a',x,y,3,688-y);line('#111733',18,x,y,...arch((i+1)/38));
    }
    rect('#111733',0,673,1000,23);rect('#111733',0,661,1000,3);
    for(let i=0;i<40;i++)rect('#111733',i*26,661,3,12);
    for(const x of [70,928]){
      poly('#111733',x-46,689,x+48,689,x+27,750,x-25,750);
      rect('#100f2a',x,598,5,76);oval(cream,x,596,10);
    }
    type(name,42,158,174,ink,904,'bold');
    type(title,55,254,110,'#ffb075',870,'italic',serif);mark(907,908,91,cream);
    break;
  }
  case 'glass': {
    rect(ink,0,0,1000,1000);
    g.save();g.translate(491,550);g.rotate(-.53);
    for(let i=0;i<27;i++){
      const x=-372+i*28,a=Math.sin(i/26*Math.PI);
      g.beginPath();g.ellipse(x,0,53+143*a,169+205*a,0,0,tau);
      g.fillStyle='#a5ff210e';g.fill();g.strokeStyle=i===17||i===18?accent:color;g.lineWidth=i===17?21:6;g.stroke();
    }
    g.restore();type(name,35,142,143,color,755,'italic bold');rect(ink,536,879,464,121);type(top,953,957,67,color,382,'bold',sans,'right');
    mark(883,94,110,color);type(catalog,57,937,32,color,232,'bold',mono);break;
  }
  case 'port': {
    field('#006bb6','#50d0eb','#c3fff4','#faf5b8');
    oval('#fff1bd',665,411,129);rect('#128bbc',0,547,1000,453);
    for(let i=0;i<347;i++)rect('#c4faed',rand()*1000,552+rand()*233,rand()*69+6,rand()*3);
    poly('#fff9ec',672,597,681,435,760,597);poly('#fff9ec',667,597,673,465,623,597);
    poly('#153066',610,608,764,608,742,628,633,628);
    poly('#f98c8e',0,1000,1000,741,1000,1000);
    poly(ink,0,892,1000,722,1000,745,0,952);
    const leaf='#083969';line(leaf,32,193,939,328,394);
    for(let j=0;j<12;j++){
      const a=j*tau/12,x=Math.cos(a)*249,y=Math.sin(a)*146-67;
      for(let i=0;i<20;i++){
        const t=i/20,xx=330+x*t,yy=392+y*t+128*t*t;
        line(leaf,16*(1-t)+2,xx,yy,xx+x/20,yy+y/20+13*t);
        line(leaf,10*(1-t)+1,xx,yy,xx+x*.19,yy+40*(1-.5*t));
      }
    }
    type(name,928,89,55,ink,652,'bold',sans,'right');
    type(title,933,197,105,cream,731,'italic bold',serif,'right');break;
  }
  case 'block': {
    type(top,28,291,325,ink,936,'bold');
    for(let i=-1;i<=1;i++){
      const x=431+690*i,y=364+i*96;
      poly(accent,x-384,y+162,x,y,x,y+760,x-384,y+912);
      poly(ink,x,y,x+313,y+113,x+313,y+911,x,y+827);
      for(let j=0;j<10;j++){
        for(let k=0;k<6;k++){
          const q=y+32+j*70;
          poly(ink,x-36-k*60,q+k*25,x-12-k*60,q-9+k*25,x-12-k*60,q+30+k*25,x-36-k*60,q+40+k*25);
          poly(k===2&&j===3?color:accent,x+14+k*51,q-8+k*19,x+49+k*51,q+6+k*19,x+49+k*51,q+45+k*19,x+14+k*51,q+33+k*19);
        }
      }
    }
    rect(color,0,842,503,158);type(name,39,956,107,ink,432);break;
  }
  case 'chrome': {
    field('#180e32','#684788','#dfb8ff','#452174');
    center(top,218,212,ink,953,'bold',serif);
    for(let i=0;i<460;i++){
      const a=1.5*tau*i/460;
      const x=500+315*Math.sin(2*a),y=545+188*Math.cos(3*a);
      const grad=g.createLinearGradient(x-58,y-114,x+13,y+114);
      [ink,'#7148bf','#2f204e','#d1b3df','#fff9ed','#9f6fff','#3a2e5e','#190d33','#ceacca'].forEach((c,j)=>grad.addColorStop(j/8,c));
      oval(grad,x,y,102,108);
    }
    center(name,953,89,ink,600,'italic bold');break;
  }
  case 'birds':
    oval(accent,484,403,317);oval(color,602,322,263);
    for(let i=0;i<12;i++){
      const x=rand()*840+100,y=rand()*540+83;
      poly(ink,x-80,y-10,x-29,y-4,x,y+9,x+27,y-20,x+68,y-38,x+15,y+10,x+6,y+35,x-5,y+18);
    }
    type(title,45,865,163,ink,913,'italic',serif);type(name,52,949,63,ink);break;
  case 'pitch':
    for(let i=-21;i<21;i++){
      const a=tau*i/42;
      poly(i%2?ink:accent,504,493,503+875*Math.cos(a),490+875*Math.sin(a),504+875*Math.cos(a+.082),490+875*Math.sin(a+.082));
    }
    oval(ink,500,500,310);center('PUSH',467,164,color,518,'italic bold');center('PULL',611,164,accent,518,'italic bold');center(name,682,42,accent);break;
  case 'forest':
  case 'mountain': {
    const forest=design==='forest';
    field(forest?'#b8bf8c':'#efece6',forest?'#f8eab9':'#a2a19d',color);
    oval(forest?'#ffebba':accent,690,328,119);
    for(let i=0;i<9;i++){
      const tone=forest?['#c4c48a','#9da573','#87a174','#779377','#52735c','#3e674e','#2f5446','#1b413d','#102a28'][i]:'hsl(35 3% '+(64-i*7)+'%)';
      let y=491+i*52;
      for(let x=0;x<=1000;x+=4){
        y+=(rand()-.5)*(forest?5:21)+(500+i*51-y)*.036;
        const h=y+62*Math.sin(x*.006+i);
        rect(tone,x,h,5,1000-h);
        if(forest&&i>1)poly(tone,x-7,h+2,x+7,h+2,x,h-rand()*i*9);
      }
    }
    if(forest){
      center(name,122,55,color);center(title,317,187,color,810,'italic',serif);mark(500,923,78,ink);
    }else{
      type(name,36,125,138,color,515);type(top,939,919,151,ink,854,'bold',sans,'right');
    }
    break;
  }
  case 'rain':
    for(let i=0;i<246;i++){
      const x=rand()*1000,y=350+Math.sin(x*.004)*211+rand()*248;
      g.globalAlpha=.13+rand()*.45;
      const tone=[ink,accent,'#287c9c','#ffead9'][i%4];
      oval(tone,x,y,rand()*75+7);
      if(i%4===0)rect(tone,x,y,2,350);
    }
    g.globalAlpha=1;
    type(name,47,94,58,ink,550,'normal',mono);type(title,59,921,236,cream,832,'italic',serif);break;
  case 'blank':
    type(artist,65,461,100,ink,850);
    type(title,65,574,104,ink,890,'italic',serif);type('COVER UNAVAILABLE',66,914,29,ink,699,'normal',mono);break;
  case 'heart':
    for(let j=0;j<8;j++){
      const scale=1-j*.119;
      g.save();g.translate(500,557);g.scale(scale,scale);
      g.beginPath();g.moveTo(0,390);
      g.bezierCurveTo(-100,296,-612,-79,-372,-290);
      g.bezierCurveTo(-274,-383,-92,-352,0,-203);
      g.bezierCurveTo(92,-352,274,-383,372,-290);
      g.bezierCurveTo(612,-79,100,296,0,390);
      g.fillStyle=[ink,accent,color,cream][j%4];g.fill();g.restore();
    }
    center(title,161,182,ink,951,'italic bold',serif);center(name,961,43,ink,350);break;
  case 'bus': {
    field('#191852','#4845ae','#f77881','#ee592e','#291637');
    oval('#ffe78d',803,250,109);
    for(let i=0;i<48;i++)rect(cream,rand()*1000,rand()*395,3,3);
    skyline(617,'#26204e',244);rect('#15172f',0,615,1000,385);
    for(let i=0;i<250;i++)rect(i%4===0?'#2660b4':'#462459',rand()*1000,rand()*410+610,rand()*260,rand()*13);
    for(const i of [0,1]){
      const x=144+346*i;
      oval(ink,x,765,57,79);oval('#636085',x,766,29,43);
    }
    g.save();g.translate(-75,497);g.transform(1,-.084,0,1,0,0);
    rect(accent,0,0,671,309);rect(color,0,0,671,197);rect(cream,0,30,671,135);
    for(let k=0;k<6;k++){
      const x=k*103+12;
      rect(ink,x,41,97,111);
      rect('#f7763f',x+5,46,87,74);rect('#ffc952',x+7,49,81,7);
      oval(ink,x+35,95,16,19);oval(ink,x+35,132,27,24);
      rect(ink,x+53,45,4,91);
    }
    rect('#961e37',662,0,248,309);rect(color,662,0,248,221);
    rect(ink,673,40,226,137);rect('#3d397e',681,47,208,116);
    poly('#9c84cc',704,47,780,47,724,163,681,163,681,108);
    rect(ink,782,49,7,125);rect(ink,704,-5,166,45);
    type('17   ANNE',787,27,29,cream,146,'bold',mono,'center');
    rect('#eb5433',663,187,247,60);rect('#191636',0,294,909,24);
    for(let i=0;i<6;i++)rect(ink,718,224+i*6,135,3);
    for(const x of [690,876]){
      poly('#ffaf3766',x,228,x,253,1239,515,1250,328);
      oval(cream,x,241,16);
    }
    rect(cream,750,268,69,16);g.restore();
    type(name,43,196,215,cream,661,'bold');
    type(title,53,304,119,color,601,'italic bold',serif);
    mark(888,912,99,color);type(catalog,53,942,30,cream,193,'bold',mono);break;
  }
  case 'eclipse':
    for(let i=0;i<900;i++)oval(ink,rand()*1000,rand()*1000,rand()*1.9);
    for(let i=0;i<8;i++){
      g.beginPath();g.arc(500,465,234+i*21,0,tau);g.strokeStyle=accent;g.lineWidth=i===5?5:1;g.stroke();
    }
    oval(fade(208,697,ink,'#a97a3a'),500,465,232);
    for(let i=0;i<180;i++){
      const a=rand()*tau,d=rand()*206;
      oval('#45281420',500+Math.sin(a)*d,465+Math.cos(a)*d,rand()*13);
    }
    oval(color,551,437,217);
    center(name,95,61,ink,571,'normal',serif);center(top,955,113,ink,899,'normal',serif);break;
  case 'trio':
  case 'brass': {
    const c=design==='brass';
    for(let i=0;i<3;i++){
      g.save();g.translate(194+i*308,486+95*Math.sin(3+i*8));g.rotate((i-1)*.36);
      const tone=i===1?accent:ink;
      if(c){
        poly(tone,-118,-160,118,-160,23,-60,14,297,-14,297,-23,-60);
        oval('#13204c',0,-157,116,43);
        for(let j=0;j<3;j++)rect(tone,-11,52+j*56,91,16);
      }else{
        oval(tone,0,85,143,293,i*.19);
        for(let j=-4;j<=4;j++)rect(color,j*18,-270,5,619);
      }
      g.restore();
    }
    type(name,42,166,151,ink,906);type(title,948,941,142,ink,583,'italic bold',serif,'right');stamp();break;
  }
  case 'tide':
  case 'grid': {
    const grid=design==='grid';
    for(let i=0;i<91;i++){
      const a=i/91*tau;
      g.save();g.translate(500,488);g.rotate(a);
      if(grid)poly(i%2?ink:accent,0,99,-4,371,13,258);
      else{
        g.beginPath();
        g.ellipse(91,0,257+77*Math.sin(3*a),83,a*.42,0,tau);
        g.strokeStyle=i%4?accent:ink;g.lineWidth=3.1;g.stroke();
      }
      g.restore();
    }
    if(grid){
      oval(color,500,482,158);
      for(let i=0;i<10;i++){
        const w=Math.sqrt(153**2-(i*15)**2);
        rect(ink,500-w,478+i*15,w*2,4);
      }
      oval(accent,500,421,48);
    }
    center(name,100,94,ink,911);center(title,949,118,ink,904,'italic',serif);break;
  }
  case 'island':
    field('#af5b57','#f8a069','#ffe4aa','#96658a');
    oval('#fff1bd',520,445,177);
    for(let j=0;j<104;j++){
      const y=520+j*5;
      rect('#415283',0,y,1000,5);
      for(let i=0;i<27;i++)rect(i%3?'#293763':cream,rand()*1000,y,rand()*43+10,rand()*3);
      rect('#ffbd79',499+rand()*131-j*.7-73,y,rand()*160,3);
    }
    poly(ink,0,376,126,425,176,424,308,541,360,573,0,577);
    poly(ink,1000,415,903,446,631,572,1000,580);
    center(name,136,68,cream);center(title,277,125,ink,939,'italic',serif);break;
  }
}

// The source sheets are 2 × 2. Trim four pixels from each side to avoid
// sampling a neighbour when the printer downsizes a cover for the wall unit.
const frames = {river:0,port:1,heart:2,block:3,bus:0,eclipse:1,island:2,brass:3};
function plateCell(r){
  const cell=frames[r.design];
  if(cell===undefined)return false;
  const image=photoPlate(r.format==='cd'?'cd':'lp');
  if(!image)return false;
  const w=(image.naturalWidth||image.width)/2,h=(image.naturalHeight||image.height)/2;
  if(!(w>8&&h>8))return false;
  return [image,cell%2*w+4,Math.floor(cell/2)*h+4,w-8,h-8];
}
function photoFront(g,r){
  const source=plateCell(r);
  if(!source)return false;
  const {rect,poly,line,mark,type,fade}=palette(g);
  const warm='#fff1cd',ivory='#fffaed',violet='#321737',blue='#102d5c';
  const picture=(x=0,y=0,width=1000,height=1000)=>{
    g.drawImage(...source,x,y,width,height);
  };
  // Set a complete line to a fixed measure, with explicit letter-spacing.
  // Canvas letterSpacing is not available in all supported browsers.
  function set(text,x,y,width,px,paint,gap=0,style='bold',face=sans){
    g.save();
    g.font=style+' '+px+'px '+face;
    const glyphs=Array.from(text);
    const advances=glyphs.map(c=>g.measureText(c).width+gap);
    const length=advances.reduce((a,b)=>a+b,0)-gap;
    g.translate(x,y);g.scale(width/Math.max(1,length),1);
    g.textAlign='left';g.fillStyle=paint;
    let pos=0;
    for(const [i,c] of glyphs.entries()){g.fillText(c,pos,0);pos+=advances[i]}
    g.restore();
  }
  function star(x,y,z,c){
    const q=.14*z;
    poly(c,x,y-z,x+q,y-q,x+z*.75,y,x+q,y+q,x,y+z,x-q,y+q,x-z*.75,y,x-q,y-q);
  }
  function imprint(x,y,c){
    mark(x,y,48,c);type(r.label,x+34,y+10,29,c,74,'bold',sans);
    type(r.catalog,x-22,y+46,21,c,135,'bold',mono);
  }
  g.save();
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  switch(r.design){
  case 'river': {
    picture();
    rect(fade(0,464,'#050d3280','#18235400'),0,0,1000,464);
    const gold=fade(28,255,'#fffada','#ffeaad','#ffcc92','#fff2c9');
    set('KAISA',54,143,405,122,gold,1,'normal',serif);
    set('VOOL',52,252,385,146,gold,-7,'normal',serif);
    line('#efd8a7',1.5,59,277,408,277);
    g.save();g.translate(48,389);g.rotate(-.128);
    set(r.title,4,0,386,94,'#17193884',-4,'italic',serif);
    set(r.title,0,-3,386,94,'#ffb0ac',-4,'italic',serif);
    g.beginPath();g.moveTo(20,18);g.bezierCurveTo(121,3,267,32,396,10);
    g.lineWidth=2;g.strokeStyle='#ffaeaa';g.stroke();
    g.restore();
    imprint(847,901,'#f3d9ac');
    break;
  }
  case 'port': {
    picture();
    // Offset two inks like an early city-pop sleeve.
    g.translate(450,201);g.rotate(-.106);
    set('RIKO NAMI',80,-95,411,39,blue,11);
    for(const [x,y,tone] of [[5,7,'#0c5d91'],[2,4,'#ec286f'],[0,0,ivory]]){
      set('Summer',x,y,493,119,tone,-4,'italic bold',serif);
      set('Transit',x+76,y+101,411,119,tone,-4,'italic bold',serif);
    }
    line(ivory,3,55,124,489,124);line('#eb4579',6,96,134,489,134);
    star(55,84,29,ivory);break;
  }
  case 'heart': {
    picture();
    rect(fade(0,212,'#7c15474f','#b7225700'),0,0,1000,212);
    set('FUTURA POE',232,106,536,49,ivory,14);
    star(181,88,26,ivory);star(819,88,26,ivory);
    rect(fade(787,1000,'#ffbfd900','#ffc6dfb0'),0,787,1000,213);
    for(const [x,y,c] of [[5,6,'#ffe0ec'],[0,0,'#67203e']])
      set(r.title,103+x,941+y,790,135,c,-7,'italic bold',serif);
    break;
  }
  case 'block': {
    picture();
    const red='#e73723',paper='#f2ede1';
    rect(red,0,0,1000,21);
    rect('#141414',45,57,334,84);
    set('ERGO 6',67,123,289,63,paper,4);
    rect(red,45,141,175,26);type(r.catalog,58,161,19,'#171617',149,'bold',mono);
    rect(paper,0,746,1000,254);
    rect(red,0,746,1000,12);
    set('PANEEL',28,962,934,242,'#201e1e',-8,'900');
    break;
  }
  case 'bus': {
    picture();
    rect(fade(0,330,'#100d29a6','#240b3700'),0,0,1000,330);
    g.save();g.translate(64,167);g.transform(1,0,-.191,1,0,0);
    for(const [dy,c] of [[16,'#e55235'],[8,'#412544'],[0,'#ffdd82']])
      set('KALDA',0,dy,586,176,c,-4,'900');
    g.restore();
    set('VIIMANE BUSS',366,272,557,60,warm,6,'bold');
    line(warm,3,362,288,928,288);
    imprint(824,65,warm);break;
  }
  case 'eclipse': {
    picture();
    const gold=fade(24,166,'#ffcc7e','#fff4d3','#fad395');
    set('PÕHI',291,149,418,103,gold,26,'normal',serif);
    line(warm,1.8,79,115,209,115);line(warm,1.8,791,115,921,115);
    star(238,115,16,warm);star(762,115,16,warm);
    set(r.title,233,717,534,120,'#ffead3',2,'italic',serif);
    type(r.catalog,59,946,23,warm,142,'bold',mono);
    mark(922,932,52,warm);break;
  }
  case 'island': {
    rect('#f9e5c4',0,0,1000,1000);
    picture(44,196,912,760);
    set('VERA TRACE',48,110,573,87,violet,-1,'bold',serif);
    set('H A L F    T I D E',49,160,346,32,'#bc4322',1);
    line('#ac492d',3,441,151,953,151);
    imprint(845,68,violet);break;
  }
  case 'brass': {
    const paper='#fff1d8',coal='#151923';
    rect(paper,0,0,1000,1000);
    picture(44,38,912,922);
    g.globalCompositeOperation='screen';
    rect('#0c1a4c',44,38,912,922);
    g.globalCompositeOperation='source-over';
    set('KORO',77,242,400,182,paper,-7,'900');
    set('TRIO',76,420,346,226,paper,-7,'900');
    rect('#ee442a',0,495,473,165);
    set('FOON',74,627,365,136,coal,-4,'900');
    imprint(107,863,paper);
    set('STEREO',241,889,101,17,paper,2);
    break;
  }
  }
  g.restore();return true;
}

// A single, continuous two-panel print for editions without inside scans.
// Restrict the typography to known copy fields, with a Plinth imprint.
export function interior(item,side){
  const image=item.art?.[side?'insideRight':'insideLeft'];
  if(image)return image;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1080;
  const g=canvas.getContext('2d');
  g.translate(-1080*side,0);
  g.fillStyle=item.color;g.fillRect(0,0,2160,1080);
  const x=side*1080;
  g.fillStyle=item.ink;g.textAlign='left';g.font='600 21px monospace';
  g.fillText('P L I N T H    /    '+(side?'02':'01'),x+68,85);
  g.textAlign='right';g.fillText(side?item.catalog||'':item.year||'',x+1010,85,525);
  g.fillRect(x+68,112,942,2);
  g.beginPath();g.fillStyle=item.accent;g.arc(1540,397,170,0,Math.PI*2);g.fill();
  g.lineWidth=4;
  for(let i=0;i<57;i++){
    g.beginPath();g.strokeStyle=i%7===0?item.accent:item.ink;
    const k=i/56;
    g.moveTo(-5,460+i*6);
    g.bezierCurveTo(383,35+i*13,744,943-i*2,1110,544+i*6);
    g.bezierCurveTo(1300,345+i*7,1800,680+k*240,2165,251+i*9);
    g.stroke();
  }
  g.textAlign=side?'right':'left';g.fillStyle=item.ink;
  g.font=side?'italic 76px Georgia':'bold 65px Arial';
  g.fillText(side?item.title:item.artist,x+(side?1010:68),985,942);
  return canvas;
}

// A wrap is separate from the cover. Its three faces share the height of
// the case. A missing face is unprinted paper, never an invented scan.
export function obiPrints(item){
  if(!item.obi)return null;
  let {obi:front,obiSpine:edge,obiBack:back}=item.art||{};
  if(!item.public&&item.design==='port'){
    front=document.createElement('canvas');front.width=198;front.height=1500;
    const g=front.getContext('2d');g.scale(1.5,1.5);wrapObi(g,0);
    edge=printSurface({...item,color:'#152459'},'spine',1200);
    back=document.createElement('canvas');back.width=198;back.height=1500;
    const b=back.getContext('2d');b.fillStyle='#ffefb6';b.fillRect(0,0,198,1500);
    b.fillStyle='#152459';b.fillRect(0,0,198,120);b.fillStyle='#ffefb6';
    b.textAlign='center';b.font='bold 54px Arial';b.fillText('AMI',99,80);
    for(let i=0;i<14;i++){
      b.fillStyle=i%3?'#fb3468':'#152459';b.beginPath();b.arc(99,212+81*i,70-i*4,0,Math.PI*2);b.fill();
    }
    b.font='bold 31px monospace';b.fillText('AMI–117',99,1432);
  }
  if(!front&&!edge&&!back)return null;
  const vertical=source=>{
    if(!source||source.width<=source.height)return source;
    const c=document.createElement('canvas');c.width=source.height;c.height=source.width;
    const g=c.getContext('2d');g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(source,0,0);
    return c;
  };
  return {front:vertical(front),edge:vertical(edge),back:vertical(back)};
}
export function obiSize(item,prints){
  const cd=item.format==='cd',height=item.heightMm||(cd?125:315),width=item.depthMm||(cd?142:315);
  const ratio=image=>Math.max(.035,Math.min(.5,image.width/image.height));
  const fallback=prints.front||prints.back;
  const flap=face=>ratio(face||fallback||{width:.14,height:1});
  return {height,width,front:flap(prints.front),back:flap(prints.back),edge:(item.thickness||(cd?10.4:3.5))/height};
}
export function dressCover(canvas,item){
  const prints=obiPrints(item);
  if(!prints)return canvas;
  const g=canvas.getContext('2d'),size=obiSize(item,prints);
  const w=Math.round(canvas.width*size.front*size.height/size.width),h=canvas.height;
  g.save();g.resetTransform();g.shadowColor='#08050499';g.shadowBlur=h*.009;g.shadowOffsetX=h*.004;
  g.fillStyle=item.color;g.fillRect(0,0,w,h);g.restore();
  if(prints.front){g.save();g.resetTransform();g.drawImage(prints.front,0,0,w,h);g.restore()}
  return canvas;
}
