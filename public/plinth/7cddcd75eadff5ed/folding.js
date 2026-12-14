import {compactDisc} from './casework.js';
import {lacquer} from './cd-mesh.js';
import {mediaCount,selectMedium} from './packaging.js';

function part(parent,name,tag='div'){
  const node=document.createElement(tag);
  node.className=name;parent.append(node);return node;
}

// A single, continuous two-panel print for editions without inside scans.
// Restrict the typography to known copy fields, with a Plinth imprint.
function insert(node,item,side){
  const image=item.art?.[side?'insideRight':'insideLeft'];
  const canvas=part(node,'pf-print','canvas');
  canvas.width=canvas.height=image?Math.min(2048,Math.max(image.width,image.height)):1080;
  const g=canvas.getContext('2d');
  if(image){g.drawImage(image,0,0,canvas.width,canvas.height);return}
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
}

function tray(node,copy){
  part(node,'pf-bed');
  const hub=part(node,'pf-hub');
  for(let i=0;i<12;i++)part(hub,'pf-tooth').style.rotate=i*30+'deg';
  compactDisc(node,copy.art?.disc||lacquer(copy),copy.art?.disc?1280:1024);
}

// Front print, varnish and left interior move as one rigid leaf. Both
// hinges share the centre of the spine, regardless of measured thickness.
export function bindFold(host,controls,copy,{medium=1,select,front,sound,announce}){
  if(!copy.gatefold&&copy.kind!=='double')return;
  const shell=host.querySelector('.pc-case'),body=shell.querySelector('.pc-body');
  const cd=copy.kind==='double',count=mediaCount(copy);
  shell.classList.add('pf-shell');
  const leaf=part(body,'pf-leaf');
  for(const node of body.querySelectorAll('.pc-front'))leaf.append(node);
  let open=false,zoom=0,raised=0,built=false,closing;
  const selected=()=>medium;
  const name=n=>(cd?'CD ':'LP ')+n;
  const key=(label,fn)=>{
    const b=part(controls,'pf-key','button');
    b.type='button';b.textContent=label;b.onclick=fn;return b;
  };
  const toggle=key('',()=>unfold(!open));
  const buttons=Array.from({length:count},(_,i)=>key(name(i+1),()=>choose(i+1)));
  const note=part(controls,'pf-note','span');
  controls.hidden=false;
  function fit(){
    const available=host.parentElement.clientWidth;
    const scale=Math.min(.91,available*.94/(host.clientWidth*2||1));
    shell.style.setProperty('--pf-fit',String(scale));
    shell.style.setProperty('--pf-lift',String(1.02/scale));
  }
  const resize=new ResizeObserver(fit);resize.observe(host);resize.observe(host.parentElement);fit();
  function build(){
    if(built)return;
    built=true;
    for(const i of [0,1]){
      const panel=part(i?body:leaf,'pf-inside pf-'+(i?'right':'left'));
      if(cd)tray(panel,selectMedium(copy,i+1));else {
        insert(panel,copy,i);
        part(panel,'pc-cardgrain');
      }
    }
    void leaf.offsetWidth;
  }
  function paint(){
    toggle.textContent=cd?(open?'Close case':'Open case'):(open?'Close gatefold':'Open gatefold');
    toggle.setAttribute('aria-expanded',String(open));
    shell.classList.toggle('pf-open',open);
    for(const n of [1,2]){
      shell.classList.toggle('pf-up-'+n,raised===n);
      shell.classList.toggle('pf-zoom-'+n,zoom===n);
    }
    for(const [i,b] of buttons.entries()){
      const n=i+1;
      b.hidden=cd&&!open||!cd&&count===1;
      b.textContent=cd?(raised===n?'Reseat ':'Lift ')+name(n):name(n);
      b.setAttribute('aria-pressed',String(cd?raised===n:medium===n));
    }
    note.hidden=!open;
    const scans=Number(!!copy.art?.insideLeft)+Number(!!copy.art?.insideRight);
    const role=medium===2?'disc2':'disc';
    note.textContent=cd?name(medium)+' selected · '+(copy.trial?.includes(role)?'Private print':copy.art?.[role]?'Approved print':'Plinth label'):
      (scans===2?'Inside scans':scans?'One scan · one Plinth panel':'Plinth artwork')+' · '+(zoom?'Tap to fit':'Tap a panel to zoom');
  }
  function unfold(value){
    if(value===open)return;
    clearTimeout(closing);
    raised=zoom=0;
    if(value){
      front();build();shell.classList.remove('pf-closing');
    }else{
      shell.classList.add('pf-closing');
      closing=setTimeout(()=>shell.classList.remove('pf-closing'),500);
    }
    open=value;
    sound?.play(cd?(open?'latch':'close'):'sleeve');
    paint();
    announce(open?(cd?'Case open. Choose a disc.':'Gatefold open. '+note.textContent):'Closed');
  }
  function choose(n){
    if(cd){
      raised=raised===n?0:n;
      sound?.play(raised?'hub':'seat');
    }else if(open)unfold(false);
    medium=n;select(n);paint();
    announce(name(n)+(raised?' lifted':' selected'));
  }
  paint();
  return {
    selected,get open(){return open},
    close(){unfold(false)},
    escape(){
      if(raised){raised=0;sound?.play('seat');paint()}
      else if(zoom){zoom=0;paint()}
      else{unfold(false);toggle.focus({preventScroll:true})}
    },
    panel(n){
      if(cd)choose(n);
      else{zoom=zoom?0:n;paint()}
    },
    destroy(){
      clearTimeout(closing);resize.disconnect();
      controls.replaceChildren();controls.hidden=true;
    }
  };
}
