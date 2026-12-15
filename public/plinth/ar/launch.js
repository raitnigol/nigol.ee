// Fixed public asset URLs only. A preview never inherits the visitor's query
// string, shelf, account, signed preview address or the private Site origin.
export const url='https://www.nigol.ee/plinth/ar/victrola';
export function phoneAction({userAgent='',maxTouchPoints=0,quickLook=false,fallback=false}={}){
  const apple=/iPhone|iPad|iPod/i.test(userAgent)||(/Macintosh/i.test(userAgent)&&maxTouchPoints>1);
  const android=/Android/i.test(userAgent);
  if(!apple&&!android)return {mode:'qr'};
  if(apple&&quickLook)return {mode:'apple',href:url+'.usdz#allowsContentScaling=0'};
  if(android&&!fallback&&/Chrome\//i.test(userAgent)&&!/; wv\)|Firefox|Fennec|OculusBrowser/i.test(userAgent)){
    const target=encodeURIComponent(url+'.glb'),back=encodeURIComponent(url+'#preview');
    return {mode:'android',href:'intent://arvr.google.com/scene-viewer/1.0?file='+target+
      '&mode=ar_preferred&resizable=false#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url='+back+';end;'};
  }
  return {mode:'help',text:apple?'Open this page in Safari on an AR-capable iPhone or iPad.':
    fallback?'Scene Viewer could not start. You can still explore the model here.':'Open this page in Chrome on an AR-capable Android phone.'};
}
