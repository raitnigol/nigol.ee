/** Size the backing store in physical pixels. No depth blur or frame-wide FXAA.
 * WebGL uses the browser's multisampled drawing buffer. Software retains
 * a lower work limit while dragging and switches back on pointer release. */
export function renderSize(width,height,pixelRatio=1,software=false,dragging=false){
  const limit=software?(dragging?1100000:2500000):8000000;
  const maxAxis=software?2880:4096;
  const ratio=Math.min(Math.max(1,pixelRatio||1),2.5,maxAxis/Math.max(width,height),Math.sqrt(limit/(width*height)));
  return [Math.max(1,Math.round(width*ratio)),Math.max(1,Math.round(height*ratio))];
}
