/* The penthouse on Prechistenka. Wall positions match the published SVG.
   A directional shadow map follows the actual rising walls, while the
   occlusion computed on the full maquette adds contact at room scale. */
(()=>{
'use strict';
const program=window.vcProgram;
const common=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 direction;
layout(location=2) in vec4 surface;
layout(location=3) in float pattern;
uniform vec4 camera;
uniform vec2 lighting;
vec3 position(){
 vec3 P=point;
 if(P.z>0.) P.z*=camera.z;
 return P;
}
vec3 lampView(vec3 p){return vec3((p.xy-lighting*p.z)*.92,-2.*p.z);}
`;
const shadowV=common+`
void main(){gl_Position=vec4(lampView(position()),1.);}
`;
const shadowF=`#version 300 es
precision highp float;
void main(){}`;
const vertex=common+`
out vec3 vPos;
out vec4 vCoat;
out vec3 vNorm;
out vec3 vShadow;
flat out float vPattern;
void main(){
 vec3 P=position();
 float c=cos(camera.x),s=sin(camera.x);
 float cp=cos(camera.y),sp=sin(camera.y);
 vec3 p=vec3(P.x*c-P.y*s,P.x*s+P.y*c,P.z-.055);
 p.yz=mat2(cp,-sp,sp,cp)*p.yz;
 gl_Position=vec4(p.xy*camera.w,-p.z*.65,1.-.105*p.z);
 vPos=P;vCoat=surface;vNorm=direction;vPattern=pattern;
 vShadow=lampView(P)*.5+.5;
}`;
const fragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos;
in vec4 vCoat;
in vec3 vNorm;
in vec3 vShadow;
flat in float vPattern;
uniform sampler2DShadow sun;
uniform vec2 lighting;
uniform vec4 camera;
out vec4 pixel;
float aoShadow(float incidence){
 vec3 ref=vShadow;
 ref.z-=.0012+.0023*(1.-incidence);
 float coverage=0.;
 // Thin-penumbra PCF. The footprint widens near grazing angles.
 const vec2 offsets[12]=vec2[](vec2(.13,.08),vec2(-.36,.16),vec2(.02,-.49),vec2(.39,.39),vec2(-.64,-.12),vec2(.59,-.37),vec2(-.19,.71),vec2(-.39,-.72),vec2(.83,.26),vec2(-.85,.36),vec2(.4,-.86),vec2(.31,.94));
 for(int i=0;i<12;i++)coverage+=texture(sun,vec3(ref.xy+offsets[i]*.00175,ref.z));
 return coverage/12.;
}
float grain(vec2 uv){vec3 p=fract(uv.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec3 normal=normalize(vNorm);
 vec3 L=normalize(vec3(lighting,1.));
 float raw=max(.0,dot(normal,L)),light=raw>.0?raw*aoShadow(raw):0.;
 float hemi=.5+.5*normal.z;
 float occlusion=mix(.85,clamp(vCoat.w,.06,1.),smoothstep(.05,.78,camera.z));
 float ambient=(.16+.26*hemi)*(.13+.87*occlusion);
 vec3 sunshine=vec3(1.,.906,.776)*light*(.88+.31*occlusion);
 vec3 tint=vCoat.rgb;
 vec2 mm=vPos.xy*390.;
 if(vPattern>.5){
  float width=(vPattern<1.5?6.:vPattern<2.5?3.5:22.);
  vec2 dims=mm/width;
  vec2 uv=fract(dims);
  float seam=smoothstep(.30,.50,abs(uv.x-.5));
  if(vPattern>2.5)seam=max(seam,smoothstep(.41,.50,abs(uv.y-.5)));
  float n=grain(vec2(floor(dims.x),floor(.085*dims.y+grain(vec2(floor(dims.x))))));
  tint*=.963+.058*n-.061*seam;
 }
 vec3 diffuse=ambient*vec3(1.01,.984,.965)+sunshine;
 vec3 lightColor=tint*pow(max(diffuse,vec3(.01)),vec3(.455));
 float g=grain(floor(vPos.xy*2200.)+floor(vPos.z*1200.));
 pixel=vec4(clamp(lightColor,0.,1.)+.021*(g-.5),1.);
}`;
function init(canvas){
 const gl=window.vcGPU.context(canvas);
 if(!gl||!window.vcRoom)return null;
 const size=window.vcGPU.software?1056:1536,desc=window.vcRoom;
 const bytes=atob(desc.bytes);const raw=new Uint8Array(desc.count*14);
 for(let i=0;i<raw.length;i++)raw[i]=bytes.charCodeAt(i);
 const indices=new Uint16Array(desc.indices);
 let at=raw.length,last=0;
 for(let i=0;i<indices.length;i++){
  let p=0,b=0,n;
  do{n=bytes.charCodeAt(at++);p|=(n&127)<<b;b+=7}while(n&128);
  last+=(p>>>1)^-(p&1);indices[i]=last;
 }
 const depth=program(gl,shadowV,shadowF),main=program(gl,vertex,fragment);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,raw,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
 for(const [idx,n,type,norm,offset] of [[0,3,gl.SHORT,true,0],[1,3,gl.BYTE,true,6],[2,4,gl.UNSIGNED_BYTE,true,9],[3,1,gl.UNSIGNED_BYTE,false,13]]){
  gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,n,type,norm,14,offset);
 }
 const depthMap=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,depthMap);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthMap,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('shadow map');
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 function bind(p){
  const camera=gl.getUniformLocation(p,'camera'),lighting=gl.getUniformLocation(p,'lighting');
  return (a,b,k,s,x,y)=>{gl.useProgram(p);gl.uniform4f(camera,a,b,k,s);gl.uniform2f(lighting,x,y)};
 }
 const setupShadow=bind(depth),setupMain=bind(main);
 let baked=-100,view;
 return (px,a,b,k,s,x,y)=>{
  if(canvas.width===px&&view&&view[0]===a&&view[1]===b&&view[2]===k&&view[3]===s&&view[4]===x&&view[5]===y)return;
  view=[a,b,k,s,x,y];
  if(canvas.width!==px||canvas.height!==px)canvas.width=canvas.height=px;
  const stamp=k+5*x+3*y;
  if(baked!==stamp){
   gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,size,size);
   gl.clear(gl.DEPTH_BUFFER_BIT);
   setupShadow(a,b,k,s,x,y);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);baked=stamp;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,px,px);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.bindTexture(gl.TEXTURE_2D,depthMap);setupMain(a,b,k,s,x,y);
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
 };
}
function mix(a,b,x){return a+(b-a)*x}
function ease(a,b,t){const k=Math.min(1,Math.max(0,(t-a)/(b-a)));return k*k*(3-2*k)}
let prepare=true,drawMesh;
function draw(p,local,still){
 const host=p.shape,c=host.querySelector('canvas'),fallback=host.querySelector('.drawing');
 const fail=()=>{prepare=false;drawMesh=null;c.hidden=true;fallback.hidden=false};
 if(prepare&&window.vcRoom){
  prepare=false;
  try{drawMesh=init(c);c.addEventListener('webglcontextlost',fail,{once:true})}catch(error){fail();console.warn('Model unavailable',error.message)}
 }
 if(!drawMesh)return;
 const t=still?.18:local;
 const s=ease(-.66,.085,t),open=ease(-.42,.17,t),turn=ease(.08,.94,t);
 const a=.05+.44*s+.19*turn+p.drift*Math.PI*2,tilt=.08+.60*s+.32*turn;
 const zoom=mix(1.055,.968,s)-.055*turn-.047*Math.min(1,Math.abs(p.drift)*9);
 const size=window.vcGPU.pixels(p.size,1.3,1480);
 c.hidden=false;fallback.hidden=true;
 try{drawMesh(size,a,tilt,.012+.988*open,zoom,-.65+.24*turn,.43+.14*turn)}catch(e){fail()}
}
window.vcPlan={draw};
})();
