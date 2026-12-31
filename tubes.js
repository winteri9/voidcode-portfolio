/* Three printed sleeves. The crimp, shoulder, screw joint and lid are
   individual rings of one continuous, tapered surface. The art is taken
   directly from Winteri's three product photographs. */
(()=>{
'use strict';
const shades=['cocoa','peach','raspberry'],TAU=Math.PI*2;
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 direction;
layout(location=2) in vec3 mapping;
uniform vec3 offset;
uniform mat3 turn;
out vec3 normal;
out vec3 pos;
out vec3 uvw;
void main(){
 pos=turn*point+offset;
 normal=turn*direction;
 uvw=mapping;
 gl_Position=vec4(pos.xy,-pos.z*.71,1.-.241*pos.z);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 normal;
in vec3 pos;
in vec3 uvw;
uniform sampler2D art;
uniform vec3 ground;
out vec4 pixel;
float ribbon(vec2 p,vec2 c,vec2 w){
 vec2 f=abs(p-c)/w;
 return (1.-smoothstep(.12,1.,f.x))*(1.-smoothstep(.25,1.,f.y));
}
void main(){
 vec2 uv=uvw.xy;
 vec4 ink=texture(art,uv);
 vec3 n=normalize(normal),view=normalize(vec3(0.,.04,4.15)-pos);
 vec3 ref=reflect(-view,n);
 float cap=smoothstep(.821,.837,uv.y);
 float seam=1.-smoothstep(.033,.044,uv.y);
 float broad=clamp(dot(n,normalize(vec3(-.52,.85,1.31))),0.,1.);
 float haze=.63+.29*broad+.055*n.y+.048*pos.z;
 float edge=pow(clamp(1.-dot(n,view),0.,1.),3.4);
 vec3 shade=mix(ground,ground*.68,cap);
 vec3 color=mix(shade,ink.rgb,smoothstep(.06,.83,ink.a)*smoothstep(-.05,.29,uvw.z));
 // The photograph supplies print data. Only the incident reflections move
 // with the sleeve and with the other two products turning around it.
 vec2 q=ref.xy+.19*pos.xy;
 float silk=.17*ribbon(q,vec2(-.58,.27),vec2(.39,1.22));
 float spot=.26*ribbon(q,vec2(.69,.47),vec2(.16,.98));
 float foil=.34*ribbon(q,vec2(-.4,.32),vec2(.072,1.3));
 float left=smoothstep(-.58,.2,ref.z)*(silk+spot+foil*(.4+.6*cap));
 float ring=.21*ribbon(q,vec2(.47,.03),vec2(.64,.075))*(1.-smoothstep(-.4,.05,ref.z));
 float specular=left*(.85+.41*cap)+ring;
 float band=.015*cos(uv.x*341.)*seam;
 color=color*(haze+band)+(1.-color*.64)*specular+edge*vec3(.149,.12,.093);
 pixel=vec4(color,1.);
}`;
// y normalized from top, half width, half depth, photo half-width.
const lathe=[
 [0,.001,.001,.005],[.0007,.17,.004,.42],[.003,.184,.011,.465],
 [.007,.19,.014,.477],[.032,.19,.015,.476],[.036,.186,.014,.469],
 [.04,.187,.016,.464],[.08,.186,.031,.466],[.12,.184,.047,.462],
 [.21,.179,.075,.452],[.32,.173,.100,.449],[.46,.166,.114,.426],
 [.63,.155,.132,.379],[.714,.145,.135,.35],[.752,.137,.134,.334],
 [.781,.128,.129,.307],[.8,.113,.117,.255],[.815,.098,.096,.217],
 [.818,.089,.088,.185],[.820,.091,.091,.193],[.822,.098,.098,.21],
 [.824,.102,.102,.222],[.828,.104,.104,.232],[.833,.102,.102,.23],
 [.835,.097,.097,.22],[.837,.096,.096,.216],[.839,.102,.102,.231],
 [.841,.104,.104,.239],[.959,.106,.106,.244],[.975,.105,.105,.236],
 [.986,.101,.101,.222],[.993,.095,.095,.19],[.997,.084,.084,.15],
 [.999,.061,.061,.075],[1,.001,.001,.005]
];
function mesh(n,type){
 const raw=[],index=[],rasp=type===2,hw=rasp?1.045:1;
 for(let i=0;i<lathe.length;i++){
  const [y,rx,rz,k]=lathe[i],a=lathe[i?i-1:0],b=lathe[Math.min(lathe.length-1,i+1)];
  for(let j=0;j<=n;j++){
   const q=j/n*TAU,s=Math.sin(q),c=Math.cos(q),width=hw*rx,depth=rz;
   const px=width*s,pz=depth*c,py=1.626*(.5-y);
   const dx=hw*(b[1]-a[1])*s,dy=-1.626*(b[0]-a[0]),dz=(b[2]-a[2])*c;
   const nx=-depth*s*dy,ny=dz*width*c+dx*depth*s,nz=-width*c*dy;
   const inv=1/Math.max(1e-8,Math.hypot(nx,ny,nz));
   const u=.503+(k*s*(rasp?(y>.816?1.19:1.02):1));
   const v=.005+(rasp?.984:.987)*y+.0055*s*Math.max(0,1-y*4);
   raw.push(px,py,pz,nx*inv,ny*inv,nz*inv,u,v,c);
   if(i&&j<n){
    const end=i*(n+1)+j,start=end-n-1;
    index.push(start,end,start+1,start+1,end,end+1);
   }
  }
 }
 return {data:new Float32Array(raw),index:new Uint16Array(index)};
}
function build(canvas,images){
 const gl=window.vcGPU.context(canvas);
 if(!gl)return;
 const program=window.vcProgram(gl,vs,fs);gl.useProgram(program);
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 gl.clearColor(0,0,0,0);
 const locate=s=>gl.getUniformLocation(program,s);
 const offset=locate('offset'),turn=locate('turn'),ground=locate('ground');
 const tint=[[.545,.263,.151],[.891,.697,.61],[.78,.168,.29]];
 const sets=images.map((img,i)=>{
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const geom=mesh(84,i);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,geom.data,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geom.index,gl.STATIC_DRAW);
  for(let j=0;j<3;j++){
   gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.FLOAT,false,36,j*12);
  }
  return {texture,vao,count:geom.index.length};
 });
 let priorAngle,priorTime;
 return (px,angle,local)=>{
  if(canvas.width===px&&priorAngle===angle&&priorTime===local)return;
  priorAngle=angle;priorTime=local;
  if(canvas.width!==px||canvas.height!==px){canvas.width=canvas.height=px;gl.viewport(0,0,px,px)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  sets.forEach(({texture,vao,count},i)=>{
   const a=(angle-i)*TAU/3,side=Math.sin(a),front=Math.cos(a);
   const phase=local-.12,unfurl=1-ease(-.72,.08,local);
   const x=.54*side+unfurl*(.095-.17*front);
   const y=.044*front-.01+.042*Math.sin(3*phase+side)+unfurl*(front*.34+.19);
   const z=.364*front-.042+unfurl*.112;
   const roll=-.298*side-.051*front+.078*Math.sin(phase*3.2)-unfurl*.47;
   const yaw=-.44*side+.18*Math.sin(phase*3.1+front*.55)+unfurl*(side+1.1);
   const pitch=-.122+.13*side-.18*Math.sin(phase*2.4)+unfurl*.54;
   const r=Math.cos(roll),s=Math.sin(roll),c=Math.cos(yaw),q=Math.sin(yaw),d=Math.cos(pitch),p=Math.sin(pitch);
   gl.uniformMatrix3fv(turn,false,[
    r*c-s*p*q,s*c+r*p*q,-d*q,-s*d,r*d,p,r*q+s*p*c,s*q-r*p*c,d*c
   ]);
   gl.uniform3f(offset,x,y,z);gl.uniform3fv(ground,tint[i]);
   gl.bindVertexArray(vao);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  });
 };
}
function ease(a,b,t){const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)}
let renderer,prepared=false,canvas,art,turn=0,goal=0,from=0,now=0,loop=0;
let dragStart=0,dragging=false;
let width=0,coordinate=.12,picked='';
function spin(t){
 loop=0;
 const k=Math.max(0,Math.min(1,(t-now)/780));
 const distance=goal-from;
 turn=k>=1?goal:from+distance*(1-(1+6.9*k)*Math.exp(-7.4*k)*Math.cos(2.85*k));
 if(renderer)renderer(width,turn,coordinate);
 if(k<1&&canvas.checkVisibility?.()!==false)loop=requestAnimationFrame(spin);
}
function draw(p,local,still){
 const imgs=shades.map(id=>p.shape.querySelector('.tube.'+id));
 if(!prepared&&imgs.every(img=>img.complete&&img.naturalWidth)){
  prepared=true;
  art=p.shape.querySelector('.tubes');canvas=p.shape.querySelector('canvas');
  const fail=()=>{cancelAnimationFrame(loop);loop=0;renderer=undefined;canvas.hidden=true;art.hidden=false};
  try{renderer=build(canvas,imgs);canvas.addEventListener('webglcontextlost',fail,{once:true})}
  catch(e){fail();console.warn('Sleeves unavailable',e.message)}
 }
 const shade=shades.indexOf(p.tone);
 if(!renderer){
  const order=['cocoa','peach','raspberry'];
  imgs.forEach((img,i)=>img.dataset.place=order[(3+i-shade)%3]);
  return;
 }
 if(still||!picked||!p.shape.isConnected){
  dragging=false;
  cancelAnimationFrame(loop);loop=0;goal=turn=shade;
 }else if(picked!==p.tone){
  from=turn;goal=shade+3*Math.round((turn-shade)/3);
  now=performance.now();
  if(!loop)loop=requestAnimationFrame(spin);
 }else if(!loop&&!dragging)turn=goal;
 picked=p.tone;
 canvas.hidden=false;art.hidden=true;
 width=window.vcGPU.pixels(p.size,1.25,1480);
 coordinate=still?.12:local;
 renderer(width,turn,coordinate);
}
function start(){
 cancelAnimationFrame(loop);loop=0;dragStart=turn;dragging=true;
}
function drag(delta){
 if(!dragging||!renderer)return;
 turn=dragStart+delta;
 renderer(width,turn,coordinate);
}
function finish(velocity,cancelled){
 dragging=false;
 from=turn;goal=cancelled?Math.round(dragStart):Math.round(turn+velocity);
 picked=shades[((goal%3)+3)%3];now=performance.now();
 if(!loop&&renderer)loop=requestAnimationFrame(spin);
 return shades.indexOf(picked);
}
window.vcTubes={draw,start,drag,finish};
})();
