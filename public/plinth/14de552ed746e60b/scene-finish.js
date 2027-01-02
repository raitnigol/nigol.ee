/** Size the backing store in physical pixels. No depth blur or frame-wide FXAA.
 * WebGL uses the browser's multisampled drawing buffer. Software retains
 * a lower work limit while dragging and switches back on pointer release. */
export function renderSize(width,height,pixelRatio=1,software=false,dragging=false,quality='auto',slowWalk=false){
  // Keep the CSS lens, input coordinates and source prints unchanged. Limit
  // backing pixels on compact screens in either orientation, without UA tests.
  const compact=Math.min(width,height)<=540&&Math.max(width,height)<=960;
  const performance=quality==='performance';
  const density=performance?1:compact&&quality!=='detail'?(software?1.6:2):2.5;
  // Keep the 180k ceiling exclusive to Performance. Auto can take an
  // intermediate step during a slow software turn, never for a still.
  const motion=quality==='auto'&&slowWalk?360000:1100000;
  const budget=performance?(dragging?180000:720000):(dragging?motion:2500000);
  const limit=software?budget:performance?1100000:8000000;
  const maxAxis=software?2880:4096;
  const ratio=Math.min(Math.max(1,pixelRatio||1),density,maxAxis/Math.max(width,height),Math.sqrt(limit/(width*height)));
  return [Math.max(1,Math.round(width*ratio)),Math.max(1,Math.round(height*ratio))];
}

// Preserve print contrast at 1:1, then fade through each mip transition.
// A narrow ramp avoids two bilinear reads for every pixel on software.
export function printLevel(footprint,last){
  const lod=Math.max(0,Math.log2(footprint)-.19),base=Math.floor(lod);
  const f=Math.max(0,Math.min(1,(lod-base-.24)/.52));
  return Math.min(last,base+f*f*(3-2*f));
}

export function printSample(level,tx,ty,rgba,bias,weight){
  const f=(tx-Math.floor(tx))*level.w-.5,h=(ty-Math.floor(ty))*level.h-.5;
  const x0=Math.floor(f),y0=Math.floor(h),fx=f-x0,fy=h-y0;
  const x1=(x0+1)%level.w,x2=x0<0?level.w-1:x0,y1=((y0+1)%level.h)*level.w,y2=(y0<0?level.h-1:y0)*level.w;
  const a=level.data[y2+x2],b=level.data[y2+x1],c=level.data[y1+x2],d=level.data[y1+x1];
  const k=weight/255,wa=(1-fx)*(1-fy)*k,wb=fx*(1-fy)*k,wc=(1-fx)*fy*k,wd=fx*fy*k;
  for(let i=0;i<4;i++){
    const shift=i*8;
    rgba[i]=bias*rgba[i]+wa*(a>>>shift&255)+wb*(b>>>shift&255)+wc*(c>>>shift&255)+wd*(d>>>shift&255);
  }
}

// Subpixel coverage at diagonal depth steps only. A straight railing or a
// printed line has no two perpendicular breaks, so it remains untouched.
// Read the centre pixel from the immutable cache to avoid directional smears.
export function resolveCorners(dst,src,depth,w,h){
  for(let y=1;y<h-1;y++){
    const end=(y+1)*w-1;
    for(let i=y*w+1;i<end;i++){
      const d=depth[i],eps=d*.023;
      if(!(d>0))continue;
      const l=Math.abs(depth[i-1]-d)>eps,r=Math.abs(depth[i+1]-d)>eps;
      if(l===r)continue;
      const t=Math.abs(depth[i-w]-d)>eps,b=Math.abs(depth[i+w]-d)>eps;
      if(t===b)continue;
      const dx=l?-1:1,dy=t?-w:w;
      // Preserve thin features, T-junctions and the transparent window.
      const a=depth[i+dx],c=depth[i+dy];
      if(!(a>0&&c>0)||Math.abs(a-c)>a*.035||Math.abs(depth[i-dx-dy]-d)>eps)continue;
      const p=src[i],q=src[i+dx],s=src[i+dy];
      const rb=((p&0xff00ff)*6+(q&0xff00ff)+(s&0xff00ff))>>>3;
      const g=((p&0xff00)*6+(q&0xff00)+(s&0xff00))>>>3;
      dst[i]=0xff000000|(rb&0xff00ff)|(g&0xff00);
    }
  }
}
