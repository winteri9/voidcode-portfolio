/* Resolution policy shared by all six real-time surfaces. Only the renderer
   class is needed, and nothing is sent or kept outside this document. */
(()=>{
'use strict';
let software=false,checked=false,busy=false;
function context(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,depth:true,powerPreference:'low-power',preserveDrawingBuffer:false});
 if(gl&&!checked){
  checked=true;
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  software=!!info&&/swiftshader|llvmpipe|lavapipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
 }
 return gl;
}
function program(gl,vs,fs){
 const p=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p;
}
function pixels(value,minRatio=1.17,maxPixels=1460){
 const still=Math.min(maxPixels,Math.round(value*Math.min(2,Math.max(minRatio,devicePixelRatio))));
 if(busy)return Math.max(1,Math.min(still,software?374:1152));
 return Math.max(1,still);
}
// The portable HTML supplies both packs inline. In the folder build they
// are independent nonblocking resources, requested one work in advance.
const requested=new Set();
function geometry(key){
 if(window.vcEmbedded||requested.has(key))return;
 requested.add(key);
 const tag=document.createElement('script');
 tag.src=key==='plan'?'plan-mesh.js':'models.js';
 tag.async=true;
 tag.addEventListener('load',()=>{
   if(!window.vcScene?.quiet)window.vcScene?.redraw();
 });
 document.head.append(tag);
}
window.vcProgram=program;
window.vcGPU={context,pixels,geometry,get busy(){return busy},set busy(value){busy=value},get software(){return software}};
})();
