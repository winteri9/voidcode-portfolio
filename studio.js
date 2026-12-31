/* Real geometry from the published demos, lit as one collection. The whole
 * studio has one WebGL2 context. It moves to the visible work when needed.
 * The two original ray-traced views remain as the low-power fallback. */
(()=>{
'use strict';
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 direction;
layout(location=2) in vec4 detail;
uniform vec4 parts[20];
uniform vec4 paint[24];
uniform vec4 response[24];
uniform vec4 camera;
uniform vec4 stage;
out vec3 p;
out vec3 v;
out vec3 n;
out vec3 rest;
out float ao;
flat out vec4 coat;
flat out vec4 params;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
void main(){
  vec4 part=parts[int(detail.x)];
  int m=int(detail.y);
  float k=smoothstep(part.w*.105,.58+part.w*.105,stage.x);
  mat3 basis=rz(camera.z)*rx(camera.y)*ry(camera.x);
  vec3 location=point+part.xyz*k;
  rest=point;
  p=basis*location;
  n=basis*direction;
  v=vec3(-p.xy*stage.y,1.-p.z*stage.y);
  float w=1.-p.z*stage.y;
  gl_Position=vec4((p.xy+stage.zw)*camera.w,-p.z*.6,w);
  ao=mix(detail.z,detail.w,sqrt(stage.x))*(1./255.);
  coat=paint[m];
  params=response[m];
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 p;
in vec3 v;
in vec3 n;
in vec3 rest;
in float ao;
flat in vec4 coat;
flat in vec4 params;
out vec4 frag;
// Rectangular softboxes, projected onto the reflection vector.
float strip(vec3 R,vec3 axis,vec2 halfsize,float edge) {
  vec3 z=normalize(axis);
  vec3 x=normalize(vec3(z.z,0.,-z.x));
  vec3 y=cross(z,x);
  float d=dot(R,z);
  vec2 q=abs(vec2(dot(R,x),dot(R,y))) - halfsize * max(d,0.);
  vec2 f=1.-smoothstep(vec2(-edge),vec2(edge),q);
  return f.x*f.y*smoothstep(.0,.18,d);
}
vec3 studio(vec3 r,vec3 position,float rough) {
  float width=.022+.51*rough;
  vec3 R=normalize(r+.42*position);
  float y=R.y;
  // A grey floor, a flag and a raised wall behind the subject.
  float base=.022+.07*smoothstep(-.6,.72,y);
  base+=.52*(1.-smoothstep(-.78,-.09,y));
  base+=.28*smoothstep(.17,.88,y);
  base+=.16*(1.-smoothstep(0.,.014+rough*.92,abs(y+.046)));
  float left=strip(R,vec3(-.71,.34,.88),vec2(.435,.93),width);
  float key=strip(R,vec3(.72,.67,.57),vec2(.58,.28),width);
  float silk=strip(R,vec3(.93,-.43,-.24),vec2(.14,1.06),width*.74);
  float rim=strip(R,vec3(-.47,.39,-.83),vec2(.32,.98),width);
  float floor=strip(R,vec3(.08,-.68,.58),vec2(.92,.12),width*.8);
  float wall=strip(R,vec3(-.82,.61,-.41),vec2(.86,.19),width*1.15);
  float band=strip(R,vec3(-.04,.89,-.52),vec2(1.4,.12),width*.6);
  return vec3(.975,1.,1.045)*base+
         vec3(1.02,1.,.97)*(1.55*left+2.35*key+1.31*silk)+
         vec3(.94,.98,1.)*(2.4*rim+1.3*floor+2.48*band+2.05*wall);
}
float grain(vec2 q){
  vec3 a=fract(q.xyx*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
vec3 display(vec3 x) {
  x=max(x,vec3(.0));
  return pow(clamp((x*(2.18*x+.02))/(x*(2.11*x+.58)+.159),.0,1.),vec3(.455));
}
void main(){
  vec3 N=normalize(n);vec3 eye=normalize(v);
  if(!gl_FrontFacing)N=-N;
  vec3 R=reflect(-eye,N);
  float edge=pow(max(.0,1.-max(dot(eye,N),0.)),4.);
  float rough=params.x,metal=params.y,fabric=params.z;
  vec3 base=coat.rgb;
  float occ=.036+.964*pow(max(ao,0.),1.35);
  vec3 L=normalize(vec3(-.41,.82,.47)-p*.22);
  vec3 fill=normalize(vec3(.48,.18,.84)-p*.4);
  float bright=max(0.,dot(N,L))*.84+max(0.,dot(N,fill))*.28;
  float fade=.133+.16*(N.y*.5+.5);
  vec3 env=studio(R,p,rough);
  vec3 reflected=env*mix(vec3(.045),base,metal)*(1.-.41*rough);
  vec3 matte=(bright+fade)*base;
  vec3 linear=matte*(1.-metal)+reflected+edge*env*.22;
  // A woven pad, knitted headband and brushed cups have different scales.
  float fleck=grain(floor((rest.xy+rest.z*.321)*2114.))-.5;
  if(fabric>.1){
    vec2 uv=vec2((rest.x+.47*rest.z),rest.y+.35*rest.z);
    vec2 wave=fract(uv*(fabric>1.1?vec2(134.,180.):vec2(217.,286.)));
    float braid=sin(6.283*wave.x)*sin(6.283*wave.y);
    linear=(matte+edge*.13)*(1.+fleck*.41+braid*(fabric>1.1?.50:.17));
  }
  linear*=occ;
  linear+=params.w*base;
  vec3 srgb=display(linear)+vec3(fleck*.018);
  float alpha=mix(coat.w,1.,edge);
  frag=vec4(srgb,alpha);
}`;
// linear colour, opacity, roughness, metalness, textile and backlight
const colors={
 Plstico_fone:[.53,.58,.66,1,.48,.82,0,0],
 Almofada_ouvido:[.205,.23,.273,1,1,0,1,0],
 Boto_de_volume:[.27,.29,.31,1,.15,.95,0,0],
 material:[.4,.44,.5,1,.45,.5,0,0],
 Boto_de_Ligar:[.26,.31,.35,1,.24,.91,0,0],
 Metal:[.63,.675,.75,1,.15,1,0,0],
 Plstico_aro:[.17,.185,.212,1,.72,.13,0,0],
 Grid_tecido:[.125,.13,.15,1,1,0,1.5,0],
 M_Glass_Tank:[.3,.32,.35,.25,.1,.87,0,0],
 M_Plastic_Soft:[.035,.033,.031,1,.81,.09,0,0],
 M_Glass_Smoke:[.1,.084,.081,.4,.19,.68,0,0],
 M_Gold_Satin:[.71,.312,.083,1,.35,.93,0,0],
 M_Copper:[.73,.258,.093,1,.34,.89,0,0],
 M_Brass:[.875,.476,.126,1,.3,.9,0,0],
 M_Felt:[.018,.015,.014,1,1.,.06,1,0],
 M_Plastic_Dark:[.015,.013,.012,1,.59,.05,0,0],
 M_Steel:[.205,.208,.217,1,.39,.97,0,0],
 M_Rubber:[.022,.021,.019,1,.91,.03,0,0],
 M_Gold:[.99,.438,.103,1,.25,.95,0,0],
 M_Chrome:[.53,.53,.52,1,.13,1,0,0],
 M_Alu_Frame:[.154,.152,.151,1,.31,.91,0,0],
 M_Alu_Body:[.207,.212,.221,1,.47,.98,0,0],
 M_Led_Red:[.96,.014,.002,1,.19,0,0,.54],
 M_Bean_Dark:[.055,.021,.011,1,.76,.12,0,0],
 M_Bean_Medium:[.101,.037,.019,1,.74,.16,0,0],
 M_Bean_Light:[.17,.065,.022,1,.74,.13,0,0],
 M_Bean:[.09,.024,.011,1,.71,.12,0,0],
 M_Silicone:[.22,.205,.19,1,.66,.15,0,0],
 M_Display_Glow:[.96,.68,.35,1,.36,.01,0,.26],
 M_Water:[.12,.16,.16,.19,.18,.13,0,0],
 M_Glass_Display:[.15,.136,.12,.26,.13,.61,0,0]
};
// Linear tints for the original four product finishes. The baked illumination
// stays constant so a switch changes material, not the light directions.
const finishes={
 silver:null,
 pink:[[.87,.34,.40],[.48,.225,.265],[.58,.28,.34],[.195,.087,.107]],
 skyblue:[[.235,.55,.87],[.135,.305,.515],[.235,.47,.70],[.075,.165,.26]],
 spacegray:[[.071,.082,.096],[.032,.039,.049],[.045,.057,.062],[.020,.023,.026]]
};
const D=Math.PI/180;
function studio(gl) {
 const program=window.vcProgram(gl,vertex,fragment);
 gl.useProgram(program);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
 const vars={};
 for(const name of ['camera','stage','parts','paint','response'])vars[name]=gl.getUniformLocation(program,name);
 const cached={};
 function prepare(key){
   if(cached[key])return cached[key];
   const desc=window.vcModels[key],data=atob(desc.bytes);
   const raw=new Uint8Array(desc.vertices*16);
   for(let i=0;i<raw.length;i++)raw[i]=data.charCodeAt(i);
   const indices=new Uint32Array(desc.count+desc.clear);
   let pointer=raw.length,last=0;
   for(let i=0;i<indices.length;i++){
     let value=0,k=0,b;
     do{b=data.charCodeAt(pointer++);value|=(b&127)<<k;k+=7}while(b&128);
     last+=(value>>>1)^-(value&1);indices[i]=last;
   }
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);current=null;
   const array=gl.createBuffer(),index=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,array);gl.bufferData(gl.ARRAY_BUFFER,raw,gl.STATIC_DRAW);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   for(let i=0;i<3;i++){
     gl.enableVertexAttribArray(i);
     gl.vertexAttribPointer(i,i===2?4:3,i===2?gl.UNSIGNED_BYTE:gl.SHORT,i!==2,16,6*i);
   }
   const paint=[],response=[];
   for(const name of desc.materials){
    const color=colors[name]||colors.M_Steel;
    paint.push(...color.slice(0,4));response.push(...color.slice(4));
   }
   return cached[key]={vao,parts:new Float32Array(desc.parts.flat()),paint:new Float32Array(paint),response:new Float32Array(response),count:desc.count,clear:desc.clear};
 }
 let current,finish,paintFrom,paintTo,paintLive,start=0,redraw=0;
 function recolour(key,item,tone){
   const now=performance.now();
   if(current!==key){
    gl.bindVertexArray(item.vao);
    for(const k of ['parts','response'])gl.uniform4fv(vars[k],item[k]);
   }
   if(current!==key||finish!==tone){
    paintFrom=paintLive||item.paint;
    paintTo=item.paint.slice();
    if(key==='headphones'&&finishes[tone]){
      const sw=finishes[tone];
      for(const [i,group] of [0,1,2,0,2,2,2,3].entries())paintTo.set(sw[group],i*4);
    }
    start=current===key&&key==='headphones'?now:0;
    paintLive=paintTo.slice();
    finish=tone;current=key;
   }
   if(start){
    const f=Math.min(1,(now-start)/390);
    const e=f*f*(3-2*f);
    for(let i=0;i<paintTo.length;i++)paintLive[i]=paintFrom[i]+e*(paintTo[i]-paintFrom[i]);
    if(f>=1)start=0;
    else if(!redraw)redraw=requestAnimationFrame(()=>{redraw=0;window.vcScene?.redraw()});
   }
   gl.uniform4fv(vars.paint,paintLive);
 }
 let view;
 function draw(key,side,yaw,pitch,roll,scale,apart,dx,dy,tone){
   // The reveal keeps the product at its last angle. Once it has
   // settled, keep the composited canvas until a parameter changes.
   if(!start&&current===key&&finish===tone&&gl.canvas.width===side&&view&&
      view[0]===yaw&&view[1]===pitch&&view[2]===roll&&view[3]===scale&&
      view[4]===apart&&view[5]===dx&&view[6]===dy)return;
   view=[yaw,pitch,roll,scale,apart,dx,dy];
   const item=prepare(key);
   recolour(key,item,tone);
   if(gl.canvas.width!==side||gl.canvas.height!==side){
    gl.canvas.width=gl.canvas.height=side;gl.viewport(0,0,side,side);
   }
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform4f(vars.camera,yaw*D,pitch*D,roll*D,scale);
   gl.uniform4f(vars.stage,apart,.146,dx,dy);
   gl.disable(gl.BLEND);
   gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
   gl.drawElements(gl.TRIANGLES,item.count,gl.UNSIGNED_INT,0);
   if(item.clear){
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawElements(gl.TRIANGLES,item.clear,gl.UNSIGNED_INT,item.count*4);
    gl.depthMask(true);
   }
 }
 return {prepare,draw};
}
// These paths are sampled in tests/bounds.cjs to keep the fully opened
// machine inside the view. No part continues moving when scrolling stops.
function smooth(a,b,t){
 const k=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return k*k*(3-2*k);
}
function pose(key,t){
 if(key==='headphones'){
   const turn=smooth(-.66,.24,t),pass=smooth(.12,1,t);
   return [75-119*turn-67*pass,22-7*turn-10*pass,24-40*turn-14*pass,1.695-.115*pass,0,.012,.008];
 }
 const turn=smooth(-.64,.21,t),open=smooth(.095,.681,t),finish=smooth(.225,.965,t);
 const tilt=smooth(-.48,.07,t);
 return [-19+54*turn+27*finish,5+9*tilt+2*open,8-14*tilt+12*open,
         1.73-.64*open-.216*Math.sin(Math.PI*open),open,0,.01+.012*open];
}
window.vcPose=pose;
window.createStudio=function(){
 let render,tried=false,last;
 const canvas=document.createElement('canvas');canvas.className='device built';canvas.setAttribute('aria-hidden','true');
 function fail(){
  render=null;tried=true;canvas.remove();
  if(last)last.hidden=false;
 }
 function prepare(key){
  if(!tried){
   tried=true;
   try{
    const gl=window.vcGPU.context(canvas);
    if(gl)render=studio(gl);
    canvas.addEventListener('webglcontextlost',fail,{once:true});
   }catch(e){fail()}
  }
  if(key&&render)render.prepare(key);
 }
 function draw(key,img,width,yaw,pitch,roll,scale,apart=0,dx=0,dy=0,tone){
  if(!window.vcModels)return false;
  prepare();
  if(!render)return false;
  if(last!==img){
    if(last)last.hidden=false;
    last=img;img.hidden=true;img.parentNode.append(canvas);
  }
  canvas.hidden=false;img.hidden=true;
  const side=window.vcGPU.pixels(width,1.17,1470);
  try{render.draw(key,side,yaw,pitch,roll,scale,apart,dx,dy,tone)}catch(e){fail();return false}
  return true;
 }
 return {prepare,draw:(key,img,width,t,tone,pan=0)=>{
  const camera=pose(key,t);
  if(key==='headphones'&&pan){
   camera[0]+=360*pan;
   camera[3]*=1-.052*Math.min(1,Math.abs(pan)*9);
  }
  return draw(key,img,width,...camera,tone);
 }};
};
})();
