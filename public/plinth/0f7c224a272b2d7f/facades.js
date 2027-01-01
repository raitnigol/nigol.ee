import {addRoof} from './facade-roofs.js';
import {addEntrances} from './facade-ground.js';

// Metres, Z up. Only the courtyard-facing sides of the three wings are built.
// Exterior eyes and the listening camera use the same Blender world coordinates.
import {mm} from './dimensions.js';
const scale=1000*mm, ground=-26.75, step=2.85, base=ground+.95;
const top=base+9*step+.38;
const skyWhite=[.96,.97,1],white=[1,1,1],blank=[.26,.964,.26,.964];
const toRGB=c=>typeof c==='string'?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255):c;
const tint=(c,q)=>toRGB(c).map(n=>n*q);
function seedRandom(s){
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
}
// The texture atlas contains plain stucco, grass, asphalt and individual
// panes / weathered railing finishes. Frames, reveals and joints are meshes.
function patch(i){
  const u=(i%8)*64+9,v=512+Math.floor(i/8)*64+9;
  return [u/1024,v/1024,(u+46)/1024,(v+46)/1024];
}

// Keep the grass texture and its shading. Only exposed horizontal roof
// faces and the lawn collect snow. A winter date alone leaves them bare.
const turf={spring:[1.02,1.08,1.36],autumn:[1.08,.82,1.16],winter:[.94,.76,1.54]};
const snowGrass=[1.49,1.35,4.78,1.32,1.35,3.3],snowRoof=[.86,.90,.96,.18,.246,.34];
export function seasonalSurfaces({vertices,indices,ranges}){
  let parts,previous=white,cover=0;
  return ({season,snowDepth},upload)=>{
    const grass=turf[season]||white;
    const snow=season&&Number.isFinite(snowDepth)?Math.min(1,Math.sqrt(Math.max(0,snowDepth)/.04)):0;
    if(grass===previous&&snow===cover)return;
    previous=grass;cover=snow;
    // Each face owns four vertices. Retain the original colours in these
    // four small ranges to make every change, including manual mode, exact.
    parts??=ranges.filter(r=>r.name==='lawn'||r.name.endsWith(' · roof')).map(({name,start,count})=>{
      const first=indices[start]*12,data=vertices.subarray(first,first+count*8);
      return {data,base:data.slice(),lawn:name==='lawn'};
    });
    for(const {data,base,lawn} of parts){
      for(let i=0;i<base.length;i+=48){
        if(!lawn&&(base[i+2]!==base[i+14]||base[i+2]!==base[i+26]||base[i+2]!==base[i+38]))continue;
        for(let j=i+5;j<i+48;j+=12)for(let k=0;k<6;k++){
          const value=base[j+k],dry=lawn?value*grass[k%3]:value;
          data[j+k]=dry+snow*((lawn?value*snowGrass[k]:snowRoof[k])-dry);
        }
      }
      upload?.(data);
    }
  };
}

export function buildFacades(){
  const vertices=[],indices=[],ranges=[];
  let origin=[0,0],dx=1,dy=0,exposure=1;
  function quad(points,colour,opts={}){
    const first=vertices.length/12,rgb=toRGB(colour);
    const [u0,v0,u1,v1]=opts.uv??(opts.tile!=null?patch(opts.tile):blank);
    const after=opts.night?toRGB(opts.night):
      [rgb[0]*.185+.017,rgb[1]*.222+.031,rgb[2]*.32+.062];
    const m=opts.gain??1;
    for(let i=0;i<4;i++){
      const [x,y,z]=points[i],q=opts.shade?.[i]??1;
      const d=q*m*exposure,n=m*(.72+.28*q)*(.82+.18*exposure);
      vertices.push((origin[0]+x*dx-y*dy)*scale,(origin[1]+x*dy+y*dx)*scale,z*scale,
        i===0||i===3?u0:u1,i<2?v0:v1,rgb[0]*d,rgb[1]*d,rgb[2]*d,
        after[0]*n,after[1]*n,after[2]*n,opts.glass??0);
    }
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  function face(a,b,y,l,h,c,o){quad([[a,y,h],[b,y,h],[b,y,l],[a,y,l]],c,o)}
  function side(x,a,b,l,h,c,o){quad([[x,a,h],[x,b,h],[x,b,l],[x,a,l]],c,o)}
  function flat(a,b,y0,y1,z,c,o){quad([[a,y0,z],[b,y0,z],[b,y1,z],[a,y1,z]],c,o)}
  function mark(name){ranges.push({name,start:indices.length})}

  mark('lawn');
  // Real grass plane behind the tree line, also visible on a high orbit.
  for(let y=-14;y<80;y+=20)for(let x=-70;x<70;x+=20){
    flat(x,x+20,y,y+20,ground,'#94b956',{uv:[.513,.013,.987,.487],gain:2.31,
      shade:[.75,.78,.9,.88]});
  }

  function wing(name,at,axis,count,sun,seed){
    origin=at;[dx,dy]=axis;exposure=sun;
    const rand=seedRandom(seed),pick=a=>a[Math.floor(rand()*a.length)];
    const bays=[],service=[];
    let width=0;
    for(let i=0;i<count;i++){
      for(const type of ['room','loggia','loggia','room','stairs','room','room']){
        const w=type==='loggia'?3.38:type==='stairs'?2.8:3.22;
        if(type==='stairs')service.push(width+w/2);
        bays.push({a:width,b:width+w,type});width+=w;
      }
    }
    const local={width,ground,top,rand,seed,quad,service};
    const plaster=()=>{
      const u=.009+rand()*.19,v=.009+rand()*.2;
      return {uv:[u,v,u+.286,v+.28],gain:2.59};
    };
    const yellow=()=>tint(pick(['#fac360','#edb659','#ffcb6e','#efb955','#f2bf6a','#fcc764']),.97+rand()*.055);
    const paint=['#f8f6df','#e3e1d6','#eae5d4','#cdc7b7'];
    function glass(tile,q=1){
      return {tile,glass:.86,night:tint(white,.90+rand()*.23),shade:[.80,.90,1,q]};
    }
    function sash(a,b,z0,z1,tile,large=false){
      // A 21 cm reveal surrounds the glazing. The head shades the frame,
      // and the sill projects beyond the concrete and has a folded-down lip.
      const f=pick(paint),y=.21,lip=.082;
      side(a,0,y,z0,z1,'#926339',{shade:[.85,.56,.63,.94]});
      side(b,0,y,z0,z1,'#f1d29a',{shade:[.96,.64,.76,1]});
      flat(a,b,0,y,z1,'#64492d');
      flat(a-.045,b+.045,-.105,y,z0,'#e3dfce');
      face(a-.045,b+.045,-.105,z0-.047,z0,'#efeddf');
      face(a+.01,b+.045,-.009,z0-.10,z0-.047,'#926d46');
      face(a,b,y,z0,z1,f,{shade:[.81,.87,1,1]});
      face(a+lip,b-lip,y-.012,z0+lip,z1-lip,tint(skyWhite,.68+rand()*.31),glass(tile));
      const split=a+(b-a)*.36;
      if(large){
        face(split-.031,split+.031,y-.035,z0,z1,f);
        side(split+.031,y-.035,y,z0,z1,'#96938e');
        // A handful of side-hinged lights standing ajar.
        if(rand()<.105){
          const end=split-.125;
          face(a+.06,split-.035,y-.02,z0+.07,z1-.07,'#261e1b');
          quad([[a+.06,y-.03,z1-.06],[end,-.245,z1-.06],[end,-.245,z0+.06],[a+.06,y-.03,z0+.06]],'#d6e7ea',glass(tile));
          face(end-.027,end+.027,-.245,z0+.046,z1-.046,'#f6ead1');
        }
      }
    }
    function panel(a,b,z,stair,shadow,level){
      const h=z+step-.05,mid=(a+b)*.5;
      const tone=tint(yellow(),.82+.18*Math.sqrt(level/8)),surf=plaster();
      const shadeLeft=shadow?.62:.98;
      const wall=(l,r,bottom,upper,shade=[.96,.98,1,.97])=>{
        // Maintain one continuous grain direction around each opening.
        const [u,v,U,V]=surf.uv;
        const s=x=>u+(x-a)*(U-u)/(b-a),t=y=>v+(h-y)*(V-v)/step;
        face(l,r,0,bottom,upper,tone,{...surf,shade,uv:[s(l),t(upper),s(r),t(bottom)]});
      };
      if(stair&&!level){wall(a,b,z,h);return}
      const hw=stair?.55:pick([.875,.875,.84,.945]);
      const l=mid-hw,r=mid+hw;
      const margin=stair?.245:.81,bottom=z+margin,upper=stair?h-.245:bottom+1.49;
      wall(a,l,z,h,[shadeLeft*.89,.92,.99,shadeLeft]);
      wall(r,b,z,h,[.89,.94,1,.98]);
      wall(l,r,z,bottom,[.69,.84,1,1]);
      wall(l,r,upper,h,[.88,.89,1,1]);
      if(stair){
        const midZ=(bottom+upper)*.5;
        wall(l,r,midZ-.2,midZ+.2);
        sash(l,r,bottom,midZ-.2,48+(level%8));
        sash(l,r,midZ+.2,upper,48+((level+4)%8));
      }else sash(l,r,bottom,upper,Math.floor(rand()*16),true);
      if(shadow){
        // The afternoon sun catches the left edge of the projecting stack.
        // Taper its wall shadow just short of the adjoining reveal.
        face(a,l-.01,-.007,z,h,tint(tone,.623),{...surf,shade:[.74,.94,1,.82]});
      }
    }

    function loggia(a,b,z,level,start,end,slabTile){
      const h=z+step,d=-1.38,rail=z+1.13;
      const closed=rand()<.72, trim=pick(['#d0c4ae','#c8b699','#e7e2db','#9b8574']);
      const tile=16+Math.floor(rand()*24);
      // The back wall and glazing are well behind the rail, even in open bays.
      face(a,b,.005,z,h,'#8e7357',{...plaster(),shade:[.30,.26,.58,.64]});
      face(a+.31,b-.34,-.03,z+.29,h-.40,'#8b7d6a');
      face(a+.39,b-.41,-.04,z+.36,h-.48,tint(white,.63),glass(tile));
      flat(a,b,d-.075,.028,z,'#524335');
      flat(a,b,d-.075,.028,h-.103,'#574436');
      face(a,b,d-.075,h-.103,h,'#ded1b1',{shade:[.79,.70,1,.86]});
      face(a,b,d,z,rail,'#fff8ef',{tile:slabTile,shade:[.74,.87,1,.96]});
      flat(a,b,d-.05,d+.104,rail,'#d7c8b3');
      face(a,b,d-.045,rail-.067,rail,'#b3a890');
      // Concrete cheeks connect each deck to the wall; glass wraps the ends.
      for(const x of [a,b]){
        const edge=x===a?start:end;
        const sideTone=x===a?1.09:.55;
        if(edge||x===a)side(x,d,.001,z,rail,tint(white,sideTone),{tile:slabTile});
        if(edge&&closed){
          side(x,d,.001,rail,h-.104,tint('#819295',sideTone),glass(17+(tile%13)));
          side(x+(x===a?-.012:.012),d,.001,rail,rail+.09,tint(trim,sideTone));
          side(x+(x===a?-.012:.012),-.78,-.72,rail,h-.103,tint(trim,sideTone));
        }else if(!edge&&x===a)side(x,d,0,rail,h-.104,'#64513e');
        if(edge)side(x,d-.076,0,h-.103,h,tint('#e0d1b3',sideTone));
      }
      if(closed){
        face(a+.001,b-.001,d+.042,rail+.006,h-.105,tint(white,.75+rand()*.27),glass(tile));
        face(a,b,d+.016,h-.19,h-.104,trim);
        for(const x of [a+.032,a+(b-a)*.33,a+(b-a)*.67,b-.032]){
          face(x-.03,x+.03,d-.013,rail,h-.11,trim,{shade:[.68,.78,1,1]});
        }
      }else{
        const y=d+.31;
        // A few window boxes on the inner shelf.
        if(rand()>.36){
          const x=a+.24+rand()*1.7;
          face(x,x+.84,y,rail-.03,rail+.17,'#99523b');
          flat(x,x+.84,y,y+.24,rail+.17,'#4e3727');
          for(let k=0;k<4;k++){
            const l=x+k*.20;
            face(l,l+.2,y+.04,rail+.17,rail+.24+rand()*.19,pick(['#4d7032','#4a5023','#84782e']));
          }
        }
        if(rand()>.60){
          const x=a+.37+rand()*1.1;
          face(x,x+1.23,d-.057,rail-.62,rail+.035,pick(['#738b9b','#d4c7a6','#9f4b39']),{...plaster()});
          flat(x,x+1.23,d-.057,d+.08,rail+.035,'#d1c6b2');
        }
      }
      if(level===8)flat(a,b,d-.08,0,h+.015,'#9b9481');
    }
    mark(name+' · panelwork');
    // Backing across the joints prevents a sightline through the wall at grazing angles.
    face(0,width,.29,ground,top,'#73573d');
    face(0,width,0,ground,base,'#aba79a',plaster());
    face(0,width,0,base+step*9,top,'#e8ac55',plaster());
    for(const x of [0,width]){
      for(let j=0;j<4;j++)for(let row=0;row<9;row++){
        const z=base+row*step;
        side(x,j*2.9,(j+1)*2.9,z,z+step,'#c3ac86',{...plaster(),shade:[.7,.76,.98,.91]});
      }
      side(x,0,11.6,ground,base,'#847e75');
      side(x,0,11.6,base+9*step,top,'#c1aa81');
    }
    for(let i=0;i<=9;i++)face(0,width,.012,base+i*step-.09,base+i*step+.09,'#94724a');
    for(let i=0;i<bays.length;i++){
      const {a,b,type}=bays[i];
      if(i)face(a-.061,a+.061,.011,base,base+9*step,'#a57a4c');
      const start=bays[i-1]?.type!=='loggia',end=bays[i+1]?.type!=='loggia';
      const finish=pick([40,41,43,44,47]);
      for(let level=0;level<9;level++){
        const z=base+step*level;
        if(type==='loggia')loggia(a,b,z,level,start,end,rand()>.80?42:finish);
        else panel(a+(i?.019:0),b-(i===bays.length-1?0:.019),z+.025,type==='stairs',!start,level);
      }
    }
    mark(name+' · roof');addRoof(local);
    mark(name+' · entrance');addEntrances(local);
  }
  // Facing wing and two returns form an actual U. Their walls meet at
  // right angles. The two returns also close the view at the limits of orbit.
  wing('north',[-36.4,67],[1,0],3,1,716461);
  wing('west',[-36.4,22.12],[0,1],2,.715,727113);
  wing('east',[30.92,67],[0,-1],2,.94,716717);
  const scene={vertices:new Float32Array(vertices),indices:new Uint32Array(indices),ranges};
  for(let i=0;i<ranges.length;i++)ranges[i].count=(ranges[i+1]?.start??indices.length)-ranges[i].start;
  return scene;
}
