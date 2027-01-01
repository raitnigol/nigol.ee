export const finishes={
  walnut:{label:'Walnut',chip:'#906443'},
  coast:{label:'Baltic',chip:'#59818d',wood:[.56,.72,.72],plaster:[.42,.59,.65],cloth:[.085,.18,.22],linen:[.61,.78,.8]},
  amber:{label:'Amber',chip:'#c8794c',wood:[1.14,.86,.63],plaster:[.79,.55,.31],cloth:[.49,.18,.09],linen:[.9,.63,.36]},
  slate:{label:'Graphite',chip:'#555664',wood:[.31,.37,.45],plaster:[.21,.215,.265],cloth:[.12,.11,.14],linen:[.34,.31,.38]}
};
export function roomMaterial(mat,key){
  const p=finishes[key];
  if(!p?.wood)return mat;
  const n=mat.name;
  const color=/walnut|parquet|birch|espresso$/.test(n)?mat.color.map((v,i)=>v*p.wood[i])
    :/plaster|wallpaper/.test(n)?p.plaster
    :/upholstery|rug|flecked pile|indigo twill/.test(n)?p.cloth
    :/linen/.test(n)?p.linen:null;
  return color?{...mat,color}:mat;
}
