/* The closing V uses the same cuts as the masthead. A stack of anodised
   leaves settles onto its machined edge. All light moves in object space. */
(()=>{
'use strict';
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
uniform vec3 pose;
out vec3 n;
out vec3 p;
out vec3 orig;
flat out vec3 coat;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
void main(){
 int number=25-gl_InstanceID;
 float d=float(number)/25.;
 float zz=d-.5;
 float lift=1.-smoothstep(-.055+d*.25,.68+d*.255,pose.x);
 float b=.345+.492*lift*zz-.28*lift;
 float pitch=-.289+lift*(.46+.81*zz)+pose.z;
 float yaw=.538-.48*lift+pose.y;
 mat3 m=rz(b)*rx(pitch)*ry(yaw);
 vec3 loc=point;
 loc.z+=zz*(.624+.89*lift);
 p=m*loc;
 p.y+=lift*(-.29-.96*zz);
 p.x+=lift*(.11+.47*zz);
 n=m*normal;
 orig=point;
 float shine=(number==25||number==4?1.:.0);
 coat=vec3(shine,d,lift);
 gl_Position=vec4((p.xy+vec2(.01,-.096))*.797,-p.z*.36,1.-.092*p.z);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 n;
in vec3 p;
in vec3 orig;
flat in vec3 coat;
out vec4 pixel;
float box(vec3 R,vec3 axis,vec2 size,float fuzz){
 vec3 z=normalize(axis),x=normalize(cross(z,vec3(0.,1.,0.))),y=cross(x,z);
 float t=dot(R,z);
 vec2 a=abs(vec2(dot(R,x),dot(R,y)))/max(.001,t);
 vec2 e=1.-smoothstep(size-fuzz,size+fuzz,a);
 return e.x*e.y*step(0.,t);
}
float noise(vec2 uv){vec3 q=fract(uv.xyx*.1031);q+=dot(q,q.yzx+33.3);return fract((q.x+q.y)*q.z);}
void main(){
 vec3 N=normalize(n),eye=normalize(vec3(.0,.0,10.86)-p);
 vec3 ref=normalize(reflect(-eye,N)+p*.29);
 float fres=pow(1.-max(0.,dot(N,eye)),4.);
 float top=box(ref,vec3(.31,.82,.48),vec2(1.2,.15),.137);
 float key=box(ref,vec3(.68,.59,.64),vec2(.80,.62),.12);
 float veil=box(ref,vec3(-.33,.23,1.),vec2(.166,.699),.17);
 float edge=box(ref,vec3(-.5,.66,-.7),vec2(.27,.867),.117);
 float bottom=box(ref,vec3(.26,-.85,.23),vec2(1.2,.16),.122);
 float left=box(ref,vec3(-.98,-.2,.25),vec2(.41,.284),.215);
 float flash=top*.76+key*.44+veil*.66+edge*.91+bottom*.42+left*.63;
 float bevel=smoothstep(.0047,.0096,abs(orig.z));
 float front=smoothstep(.0098,.0103,orig.z);
 float ambient=1.-.93*front*(1.-step(.999,coat.y))*(1.-coat.z*.50);
 float grain=noise(floor(orig.xy*2100.)+floor(orig.zz*710.))-.5;
 float groove=.054+.14*bevel+.075*N.y+.08*fres;
 vec3 dark=vec3(.95,.974,1.)*(groove+flash*(.08+.33*bevel)+.045*grain);
 float angled=.5+.5*dot(N,normalize(vec3(-.55,.55,.8)));
 vec3 red=mix(vec3(.557,.042,.012),vec3(.98,.194,.061),smoothstep(.18,.86,angled));
 red+=vec3(.087,.059,.049)*key*(.21+.79*abs(orig.y));
 red+=vec3(.125,.163,.133)*(flash+fres)*(.12+.83*bevel)+.021*grain;
 red*=.972+.057*orig.y;
 vec3 color=mix(dark,red,coat.x);
 pixel=vec4(color*ambient,1.);
}`;
function geometry(){
 const verts=[];
 function vertex(pos,z,n){
  verts.push((pos[0]-29)/29,(24-pos[1])/29,z/29,n[0],-n[1],n[2]);
 }
 function contour(pts,tris){
  const len=pts.length;
  const bearing=pts.map(([x,y],i)=>{
    const next=pts[(i+1)%len],dx=next[0]-x,dy=next[1]-y,f=1/Math.hypot(dx,dy);
    return [dy*f,-dx*f];
  });
  const cycle=pts.map(([x,y],i)=>{
   const a=bearing[(i+len-1)%len],b=bearing[i];
   const den=1+a[0]*b[0]+a[1]*b[1];
   return r=>[x-r*(a[0]+b[0])/den,y-r*(a[1]+b[1])/den];
  });
  const levels=[];
  for(const dir of [-1,1]){
   for(let j=0;j<=4;j++){
    const q=(dir===1?4-j:j)/4*Math.PI/2;
    levels.push({z:dir*(.138+.162*Math.cos(q)),inset:.162*(1-Math.sin(q)),normal:i=>[bearing[i][0]*Math.sin(q),bearing[i][1]*Math.sin(q),dir*Math.cos(q)]});
   }
  }
  for(let i=0;i<len;i++){
   const j=(i+1)%len;
   const point=(a,s)=>{const ring=levels[s];vertex(cycle[a](ring.inset),ring.z,ring.normal(i))};
   for(let k=1;k<levels.length;k++){
    point(i,k-1);point(i,k);point(j,k);
    point(i,k-1);point(j,k);point(j,k-1);
   }
  }
  for(const [a,b,c] of tris){
   for(const i of [c,b,a])vertex(cycle[i](.162),.30,[0,0,1]);
   for(const i of [a,b,c])vertex(cycle[i](.162),-.30,[0,0,-1]);
  }
 }
 contour([[0,0],[13,0],[31,40],[27,48],[21,48]],[[0,1,2],[0,2,3],[0,3,4]]);
 contour([[18,0],[30,0],[38.12,17.035],[42,0],[58,0],[36,48],[31,48],[34.18,34]],[[0,1,2],[0,2,7],[2,3,4],[2,4,5],[2,5,7],[7,5,6]]);
 return new Float32Array(verts);
}
function init(canvas){
 const gl=window.vcGPU.context(canvas);
 if(!gl)return;
 const program=window.vcProgram(gl,vs,fs),data=geometry();
 gl.useProgram(program);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 for(let i=0;i<2;i++){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
 }
 gl.enable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 const pose=gl.getUniformLocation(program,'pose');
 return (size,t,x,y)=>{
  if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform3f(pose,t,x,y);
  gl.drawArraysInstanced(gl.TRIANGLES,0,data.length/6,26);
 };
}
let prepare=true,renderer,canvas,x=0,y=0,angleX=0,angleY=0,raf=0,time=0,t=0,last=-1;
const mount=document.querySelector('.monolith');
function step(now){
 raf=0;
 if(!renderer||window.vcScene?.quiet||t<.94)return;
 const r=1-Math.exp(-Math.min(50,now-time)/88);time=now;
 x+=(angleX-x)*r;y+=(angleY-y)*r;
 if(Math.abs(x-angleX)+Math.abs(y-angleY)>.001)raf=requestAnimationFrame(step);
 else{x=angleX;y=angleY}
 renderer(last,t,x,y);
}
function tilt(a,b){
 if(!renderer||window.vcScene?.quiet||t<.94)return;
 angleX=a;angleY=b;
 if(!raf){time=performance.now()-16;raf=requestAnimationFrame(step)}
}
mount.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse')return;
 const r=mount.getBoundingClientRect();
 tilt((e.clientX-r.x-r.width*.5)/r.width*.43,(e.clientY-r.y-r.height*.5)/r.height*.345);
});
mount.addEventListener('pointerleave',()=>tilt(0,0));
function draw(progress){
 t=progress;
 const fail=()=>{renderer=null;canvas?.remove();mount.classList.remove('engraved')};
 if(prepare){
  prepare=false;
  canvas=document.createElement('canvas');canvas.hidden=true;mount.append(canvas);
  try{renderer=init(canvas);canvas.addEventListener('webglcontextlost',fail,{once:true})}
  catch(e){fail();console.warn('Mark fallback',e.message)}
 }
 if(!renderer)return false;
 if(t<.94||window.vcScene?.quiet)x=y=angleX=angleY=0;
 last=window.vcGPU.pixels(mount.clientWidth,1.25,1240);
 mount.classList.add('engraved');canvas.hidden=false;renderer(last,t,x,y);
 return true;
}
window.vcMark={draw};
})();
