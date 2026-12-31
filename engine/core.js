/* VOIDCODE / Digital Gallery. No framework or runtime dependencies.
 * A single WebGL surface and a scroll coordinate shared with the HTML controls.
 * World XY is measured in screen heights, +Y up, with centre as the origin.
 */
(() => {
'use strict';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const s=clamp((x-a)/(b-a));return s*s*(3-2*s)};
const mix=(a,b,s)=>a+(b-a)*s;
const tau=Math.PI*2;
const src=name=>window.galleryAsset?.(name) || name;
function read(name) {
 // Keep decoded sources only until the upload. Device.image caches the
 // texture promise, so a second full-size CPU copy is not needed here.
 return new Promise((resolve,reject)=>{
  const im=new Image();
  im.decoding='async';
  im.onerror=()=>reject(new Error('Cannot read '+name));
  im.onload=()=>resolve(im);
  im.src=src(name);
 });
}
function decode(desc, count, size, n) {
 const bin=atob(desc.bytes), data=new Uint8Array(count*size);
 for(let i=0;i<data.length;i++)data[i]=bin.charCodeAt(i);
 const ix=count>65535?new Uint32Array(n):new Uint16Array(n);
 let j=data.length, prev=0;
 for(let i=0;i<n;i++){
   let x=0,b=0,c;
   do{c=bin.charCodeAt(j++);x|=(c&127)<<b;b+=7}while(c&128);
   prev+=(x>>>1)^-(x&1);
   ix[i]=prev;
 }
 return [data,ix];
}
function loadScript(path) {
 if(window.galleryPack) return window.galleryPack(path);
 return new Promise((ok,no)=>{
   const el=document.createElement('script');
   el.async=true;el.src=path;el.onload=ok;el.onerror=no;
   document.head.append(el);
 });
}
const quad=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
 uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const glsl=`
precision highp float;
precision highp int;
uniform vec4 eye;      // aspect, vanishing line, water contact, camera scale
uniform vec4 point;    // position on screen, object scale, perspective
uniform vec4 drift;    // pointer, time, local scroll
uniform vec4 optical;  // lens light, iris, mobile, accent
uniform vec4 ink;
uniform vec4 ripple;   // centre, age and strength
uniform sampler2D tide;
uniform sampler2D world;
const float TAU=6.28318530718;
const float PI=3.14159265359;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
vec2 turn(vec2 p,float a){
 float c=cos(a),s=sin(a);
 return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
float hash(vec2 p){
 vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
vec3 spectrum(float x){
 return .5+.5*cos(TAU*(vec3(.04,.31,.64)+x));
}
vec4 project(vec3 p){
 float w=max(.01,1.-p.z*point.w);
 vec2 q=point.xy*w+p.xy*point.z;
 return vec4(q*vec2(2./eye.x,2.),-p.z*.215,w);
}
vec2 coords(vec2 p){return (p-.5)*vec2(eye.x,1.);}
vec2 sampleAt(vec2 xy){return xy/vec2(eye.x,1.)+.5;}
`;
class Device {
 constructor(canvas) {
  this.canvas=canvas;
  const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,premultipliedAlpha:false,depth:false,stencil:false,powerPreference:'low-power',preserveDrawingBuffer:false});
  if(!gl)throw new Error('WebGL2 unavailable');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  this.software=!!ext&&/swiftshader|llvmpipe|lavapipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  // Optional fixed resolution for reproducible frame captures and kiosks.
  this.full=new URLSearchParams(location.search).get('quality')==='full';
  this.empty=gl.createVertexArray();
  this.maxSize=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),4096);
  this.maxSamples=Math.min(gl.getParameter(gl.MAX_SAMPLES),4);
  this.cache=new Map();
  this.textures=new Map();
  this.dummy=this.tex();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));
  this.texURL=null;
 }
 tex(repeat=false,mipmap=false){
  const g=this.gl, tex=g.createTexture();
  g.bindTexture(g.TEXTURE_2D,tex);
  const wrap=repeat?g.REPEAT:g.CLAMP_TO_EDGE;
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mipmap?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  return tex;
 }
 media(im,repeat=false,mipmap=true){
  const g=this.gl,tex=this.tex(repeat,mipmap);
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,im);
  if(mipmap)g.generateMipmap(g.TEXTURE_2D);
  return tex;
 }
 async image(name,repeat=false){
  if(this.textures.has(name))return this.textures.get(name);
  const value=read(name).then(img=>{
   const side=Math.max(img.width,img.height);
   if(side<=this.maxSize)return this.media(img,repeat);
   // WebGL 2 also runs on hardware with a 2048-pixel texture limit.
   const small=document.createElement('canvas'),ratio=this.maxSize/side;
   small.width=Math.max(1,Math.round(img.width*ratio));
   small.height=Math.max(1,Math.round(img.height*ratio));
   const ctx=small.getContext('2d');
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(img,0,0,small.width,small.height);
   const texture=this.media(small,repeat);
   small.width=small.height=1;
   return texture;
  });
  this.textures.set(name,value);return value;
 }
 releaseImage(name,texture){
  this.textures.delete(name);
  this.gl.deleteTexture(texture);
 }
 // Persistent surfaces. Allocate once per CSS viewport, then use subrects
 // for motion so changing quality never reallocates the depth buffer.
 target(depth=false,msaa=0) {
  const g=this.gl;
  const fb=g.createFramebuffer(), main=msaa?g.createFramebuffer():fb, tex=this.tex();
  const color=msaa?g.createRenderbuffer():null,dep=depth?g.createRenderbuffer():null;
  let width=0,height=0;
  function size(w,h){
   if(width===w&&height===h)return;
   width=w;height=h;
   g.bindFramebuffer(g.FRAMEBUFFER,fb);
   g.bindTexture(g.TEXTURE_2D,tex);
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
   g.bindFramebuffer(g.FRAMEBUFFER,main);
   if(color){
    g.bindRenderbuffer(g.RENDERBUFFER,color);
    g.renderbufferStorageMultisample(g.RENDERBUFFER,msaa,g.RGBA8,w,h);
    g.framebufferRenderbuffer(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.RENDERBUFFER,color);
   }
   if(dep){
    g.bindRenderbuffer(g.RENDERBUFFER,dep);
    if(msaa) g.renderbufferStorageMultisample(g.RENDERBUFFER,msaa,g.DEPTH_COMPONENT16,w,h);
    else g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,w,h);
    g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,dep);
   }
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Incomplete framebuffer');
  }
  return {size,tex,fb,
   use(w=width,h=height){g.bindFramebuffer(g.FRAMEBUFFER,main);g.viewport(0,0,w,h)},
   resolve(w=width,h=height){
    if(!msaa)return;
    g.bindFramebuffer(g.READ_FRAMEBUFFER,main);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,fb);
    g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT,g.NEAREST);
   }
  };
 }
 // Named shader programs with active uniforms resolved once after linking.
 program(name,vs,fs){
  if(this.cache.has(name))return this.cache.get(name);
  const g=this.gl,program=g.createProgram();
  const attach=(type,source)=>{
   const sh=g.createShader(type);
   g.shaderSource(sh,source);g.compileShader(sh);
   if(!g.getShaderParameter(sh,g.COMPILE_STATUS)){
    const msg=name+': '+g.getShaderInfoLog(sh);
    g.deleteShader(sh);throw new Error(msg);
   }
   g.attachShader(program,sh);g.deleteShader(sh);
  };
  attach(g.VERTEX_SHADER,vs===quad?vs:'#version 300 es\n'+glsl+vs);
  attach(g.FRAGMENT_SHADER,'#version 300 es\n'+glsl+fs);
  g.linkProgram(program);
  if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
  const fields=[];
  const total=g.getProgramParameter(program,g.ACTIVE_UNIFORMS);
  let unit=0;
  for(let i=0;i<total;i++){
   const {name:key,type}=g.getActiveUniform(program,i);
   const id=key.split('[')[0],loc=g.getUniformLocation(program,key);
   let apply;
   if(type===g.SAMPLER_2D||type===g.SAMPLER_2D_SHADOW){
    const j=unit++;
    apply=value=>{g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,value||this.dummy);g.uniform1i(loc,j)};
   }else if(type===g.FLOAT) apply=value=>g.uniform1f(loc,value);
   else if(type===g.INT) apply=value=>g.uniform1i(loc,value);
   else if(type===g.FLOAT_VEC2) apply=value=>g.uniform2fv(loc,value);
   else if(type===g.FLOAT_VEC3) apply=value=>g.uniform3fv(loc,value);
   else if(type===g.FLOAT_VEC4) apply=value=>g.uniform4fv(loc,value);
   else if(type===g.FLOAT_MAT3) apply=value=>g.uniformMatrix3fv(loc,false,value);
   else throw Error('Unhandled uniform type '+key);
   fields.push([id,apply]);
  }
  const use=params=>{
   g.useProgram(program);
   for(const [name,set] of fields){
    const value=params[name];
    if(value!==undefined)set(value);
   }
  };
  this.cache.set(name,use);
  return use;
 }
 screen(name,fragment){
  const use=this.program(name,quad,'in vec2 uv;\nout vec4 frag;\n'+fragment);
  const g=this.gl;
  return params=>{
   g.disable(g.BLEND);g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
   g.bindVertexArray(this.empty);use(params);g.drawArrays(g.TRIANGLES,0,3);
  };
 }
 mesh(data,idx,layout){
  const g=this.gl,vao=g.createVertexArray();
  g.bindVertexArray(vao);
  const v=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,v);
  g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);
  if(idx){
   const f=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,f);
   g.bufferData(g.ELEMENT_ARRAY_BUFFER,idx,g.STATIC_DRAW);
  }
  if(typeof layout[0]==='number'){
   const stride=layout.reduce((a,b)=>a+b)*4;
   let off=0;
   layout=layout.map(n=>{const a=[n,g.FLOAT,false,stride,off];off+=4*n;return a});
  }
  layout.forEach((v,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,...v)});
  const type=idx instanceof Uint32Array?g.UNSIGNED_INT:g.UNSIGNED_SHORT;
  const len=idx?idx.length:data.byteLength/layout[0][3];
  return {vao,len,draw:(count=len,start=0,instances=1)=>{
   g.bindVertexArray(vao);
   if(idx)g.drawElementsInstanced(g.TRIANGLES,count,type,start*idx.BYTES_PER_ELEMENT,instances);
   else g.drawArraysInstanced(g.TRIANGLES,start,count,instances);
  }};
 }
}
window.Void={clamp,mix,smooth,src,read,decode,loadScript,Device,tau};
})();
