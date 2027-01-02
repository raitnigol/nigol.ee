import {obiPrints,obiSize} from './pressings.js';

function attach(parent,cls,tag='div'){
  const node=document.createElement(tag);node.className=cls;parent.append(node);return node;
}
function button(parent,label,fn){
  const b=attach(parent,'pf-key','button');
  b.type='button';b.textContent=label;b.onclick=fn;return b;
}
function print(parent,source){
  if(!source)return;
  // Do not move or clear the source canvas. The same image may be in the
  // shelf atlas, the editor, and the inspector at the same time.
  const canvas=attach(parent,'px-print','canvas');
  canvas.width=source.width;canvas.height=source.height;
  canvas.getContext('2d').drawImage(source,0,0);
}

// A small letterpress card for the fictional Dream Loop pressing only.
function samplerCard(item,back){
  const c=document.createElement('canvas');c.width=1440;c.height=960;
  const g=c.getContext('2d'),cream='#fff0d9',pink='#fb95ba',berry='#521232';
  g.fillStyle=back?cream:pink;g.fillRect(0,0,1440,960);
  g.fillStyle=berry;g.font='600 25px monospace';
  g.fillText('A M I    /    '+item.catalog,66,79);
  g.textAlign='right';g.fillText('F U T U R A    P O E',1374,79);
  g.fillRect(66,110,1308,2);
  if(back){
    g.textAlign='left';g.font='italic 133px Georgia';g.fillText('Dream Loop',64,294);
    g.font='24px monospace';
    for(let i=0;i<7;i++){
      const y=386+i*73;
      g.fillStyle=berry;g.fillText(String(i+1).padStart(2,'0'),72,y+12);
      for(let j=0;j<230;j++){
        g.fillStyle=j%11===0?berry:'#ce2757';
        const k=5+23*Math.abs(Math.sin(j*.027+i*2.7)*Math.sin(j*.29+i));
        g.fillRect(153+j*5.25,y-k,3,2*k);
      }
    }
  }else{
    for(let i=0;i<54;i++){
      g.save();g.translate(720,474);g.rotate(i*.118);
      g.beginPath();g.ellipse(145,0,344-i*2.1,185-i*1.35,0,0,Math.PI*2);
      g.lineWidth=4;g.strokeStyle=i%3?berry:cream;g.stroke();g.restore();
    }
    g.fillStyle=cream;g.font='italic 185px Georgia';g.textAlign='center';
    g.shadowColor=berry;g.shadowBlur=14;g.fillText('Dream Loop',720,561);
  }
  return c;
}

export function loosePrints(item){
  const {insertFront,insertBack}=item.art||{};
  return [insertFront,insertBack].map((image,i)=>image&&{label:i?'Back':'Front',image}).filter(Boolean);
}

export function bindExtras(host,controls,item,sound,onChange){
  const prints=obiPrints(item),sides=loosePrints(item);
  if(!item.public&&item.design==='heart'){
    for(const back of [false,true])sides.push({label:back?'Back':'Front',sample:true,back});
  }
  if(!prints&&!sides.length)return;
  controls.hidden=false;
  const body=host.querySelector('.pc-body'),size=prints&&obiSize(item,prints);
  let loose=false,reader,view,refit,wrap;
  function setLoose(next){
    loose=next;
    wrap.classList.toggle('px-off',loose);
    view.textContent=loose?'View obi':'Remove obi';refit.hidden=!loose;
    onChange();
  }
  if(prints){
    wrap=attach(body,'px-wrap');
    for(const key of ['front','edge','back']){
      const face=attach(wrap,'px-part px-'+key);
      if(key!=='edge')face.style.width=100*size[key]*size.height/size.width+'%';
      print(face,prints[key]);
    }
    view=button(controls,'Remove obi',()=>{setLoose(true);show(true,view)});
    refit=button(controls,'Refit obi',()=>{
      sound?.play('sleeve');setLoose(false);view.focus({preventScroll:true});
    });
    refit.hidden=true;
  }
  if(sides.length){
    const insert=button(controls,'Take out insert',()=>show(false,insert));
  }
  function show(obi,opener){
    if(reader)return;
    sound?.play('sleeve');
    const dialog=attach(controls.closest('.bs'),'px-reader','dialog');
    const name=obi?'Obi strip':'Insert';
    dialog.setAttribute('aria-label',name+' · '+item.title);
    const bar=attach(dialog,'px-bar');
    const title=attach(bar,'px-title','strong');
    title.textContent=item.title;
    const caption=attach(bar,'px-caption','span');
    caption.setAttribute('aria-live','polite');
    button(bar,obi?'Set aside':'Return insert',()=>dismiss());
    const stage=attach(dialog,'px-stage'),paper=attach(stage,'px-paper');
    const sheet=attach(paper,'px-sheet');
    const tools=attach(dialog,'px-tools');
    const note=attach(dialog,'px-note');
    const ratio=obi?size.back+size.edge+size.front:0;
    let page=0,turn=0,z=1,x=0,y=0,drag=null;
    const flip=!obi&&sides.length===2?button(tools,'Flip insert',change):null;
    button(tools,'Rotate',()=>{turn=(turn+1)%4;reset()});
    const minus=button(tools,'−',()=>zoom(z/1.6));
    minus.setAttribute('aria-label','Zoom out');
    const fit=button(tools,'Fit',reset);
    const plus=button(tools,'+',()=>zoom(z*1.6));
    plus.setAttribute('aria-label','Zoom in');
    if(obi)button(tools,'Refit obi',()=>{setLoose(false);dismiss()});
    if(obi){
      sheet.classList.add('px-spread');
      for(const key of ['back','edge','front']){
        const panel=attach(sheet,'px-fold');
        panel.style.width=size[key]/ratio*100+'%';print(panel,prints[key]);
      }
    }else{
      for(const side of sides){
        if(side.sample)side.image??=samplerCard(item,side.back);
        const face=attach(sheet,'px-card');print(face,side.image);
      }
    }
    function layout(){
      const w=stage.clientWidth,h=stage.clientHeight,rotated=turn%2;
      if(!w||!h)return;
      const aspect=ratio||sides[page].image.width/sides[page].image.height;
      const height=Math.min((rotated?h:w)/aspect,rotated?w:h)*.93,width=height*aspect;
      const limitX=Math.max(0,((rotated?height:width)*z-w)/2);
      const limitY=Math.max(0,((rotated?width:height)*z-h)/2);
      x=Math.max(-limitX,Math.min(limitX,x));y=Math.max(-limitY,Math.min(limitY,y));
      paper.style.width=width+'px';paper.style.height=height+'px';
      paper.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+turn*90+'deg) scale('+z+')';
      stage.classList.toggle('px-pan',z>1);
      minus.disabled=z<=1;plus.disabled=z>=6;fit.textContent=z<=1?'Fit':'Fit · '+Math.round(z*100)+'%';
    }
    function zoom(value,dx=0,dy=0){
      const next=Math.min(6,Math.max(1,value));
      x=dx-(dx-x)*next/z;y=dy-(dy-y)*next/z;z=next;layout();
    }
    function reset(){z=1;x=y=0;layout()}
    function paint(){
      caption.textContent=obi?'Obi strip':'Insert · '+sides[page].label;
      const incomplete=obi&&(!prints.front||!prints.back||!prints.edge);
      note.textContent=obi?(incomplete?'Unscanned panels are blank':'Back   /   Spine   /   Front'):
        sides.length===1?'One side available':'Flip with the left or right arrow';
      sheet.classList.toggle('px-flipped',!!page);
      reset();
    }
    function change(){page=1-page;sound?.play('sleeve');paint()}
    const observer=new ResizeObserver(layout);
    function dismiss(focus=true){
      if(!reader)return;
      reader=null;observer.disconnect();
      dialog.close();dialog.remove();
      if(focus){sound?.play('sleeve');opener.focus({preventScroll:true})}
    }
    reader={dismiss};
    dialog.oncancel=e=>{e.preventDefault();dismiss()};
    dialog.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(z>1)reset();else dismiss()}
      else if(e.key==='+'||e.key==='=')zoom(z*1.6);
      else if(e.key==='-')zoom(z/1.6);
      else if(e.key==='0')reset();
      else if(e.key.startsWith('Arrow')){
        e.preventDefault();
        if(z===1&&flip&&['ArrowLeft','ArrowRight'].includes(e.key))change();
        else{x+=e.key==='ArrowLeft'?72:e.key==='ArrowRight'?-72:0;y+=e.key==='ArrowUp'?72:e.key==='ArrowDown'?-72:0;layout()}
      }
    };
    function point(e){
      const rect=stage.getBoundingClientRect();
      return [e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2];
    }
    stage.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();zoom(z*Math.exp(-e.deltaY*.002),...point(e));
    },{passive:false});
    stage.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      stage.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x,y,a:e.clientX,b:e.clientY,moved:false};
    };
    stage.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.a,dy=e.clientY-drag.b;
      if(Math.hypot(dx,dy)>5)drag.moved=true;
      if(drag.moved&&z>1){x=drag.x+dx;y=drag.y+dy;layout()}
    };
    stage.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      if(!drag.moved)zoom(z>1?1:2.4,...point(e));
      drag=null;
    };
    stage.onpointercancel=()=>{drag=null};
    dialog.showModal();paint();observer.observe(stage);
  }
  return {
    spine(){return !loose&&prints?.edge},
    destroy(){reader?.dismiss(false);wrap?.remove();controls.replaceChildren();controls.hidden=true}
  };
}
