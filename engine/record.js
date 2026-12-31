/* A double-sided lacquer pressing for HERTZ. The label is typeset locally.
 * Both the groove highlights and the thin edge respond to changing azimuth. */
(() => {
'use strict';
const {tau}=Void;
function label(){
 const map=document.createElement('canvas');
 map.width=map.height=1024;
 const c=map.getContext('2d',{alpha:false});
 c.translate(512,512);
 c.fillStyle='#cef52d';c.fillRect(-512,-512,1024,1024);
 c.fillStyle=c.strokeStyle='#121309';
 c.lineWidth=3.1;
 const ring=(r,k=3)=>{c.lineWidth=k;c.beginPath();c.arc(0,0,r,0,tau);c.stroke()};
 ring(487,5);ring(437,2.7);ring(114,4);ring(81,2.4);
 c.textAlign='center';c.textBaseline='middle';
 const arc=(s,r,from,step)=>{
  c.save();
  c.font='600 25px Arial,sans-serif';
  c.rotate(from);
  for(const char of s){c.fillText(char,0,-r);c.rotate(step)}
  c.restore();
 };
 const words='HERTZ  /  STUDIO     •     SOUND RECORDING     •     ';
 arc(words.repeat(2),463,0,tau/(2*words.length));
 c.save();c.scale(.87,1.1);c.font='1000 223px Arial,sans-serif';c.letterSpacing='-14px';
 c.fillText('HERTZ',-7,-177);c.restore();
 c.font='bold 34px monospace';c.fillText('SIDE A',-276,22);c.fillText('33 ⅓',286,22);
 c.font='bold 25px Arial,sans-serif';c.fillText('S T U D I O',0,-326);
 for(let i=0;i<76;i++){
  const h=14+86*(.4+.55*Math.sin(i/76*Math.PI))*Math.abs(Math.sin(i*.72)*.75+.42*Math.cos(i*.28));
  c.fillRect(i*8-302,231-h,5.3,h*2);
 }
 c.font='bold 28px monospace';c.fillText('S T E R E O',0,355);
 return map;
}
function vinyl(gpu){
 const v=[],idx=[];
 const rings=[[.018,.012],[.035,.013],[.048,.012],[.315,.012],[.337,.011],[.343,.013],[.366,.014],[.378,.013],[.965,.013],[.971,.017],[.992,.018],[.997,.016],[1,.011],[1,-.011]];
 rings.push(...rings.slice(0,-2).reverse().map(([r,d])=>[r,-d]),rings[0]);
 const n=288;
 for(let j=0;j<rings.length;j++){
  const [r,d]=rings[j],next=rings[j+1]||rings[1],prev=rings[j-1]||rings.at(-2);
  const x=prev[1]-next[1],y=next[0]-prev[0],l=Math.hypot(x,y);
  for(let i=0;i<=n;i++){
   const a=tau*i/n,c=Math.cos(a),s=Math.sin(a);
   v.push(c*r,s*r,d,c*x/l,s*x/l,y/l);
   const p=(n+1)*j+i;
   if(i*j)idx.push(p-n-2,p-n-1,p,p-n-2,p,p-1);
  }
 }
 return gpu.mesh(new Float32Array(v),new Uint16Array(idx),[3,3]);
}
const v=`
layout(location=0) in vec3 position;
layout(location=1) in vec3 orient;
uniform vec3 frame;
out vec3 local;
out vec3 p;
out vec3 n;
void main(){
 local=position;
 mat3 turn=ry(frame.x)*rx(frame.y)*rz(frame.z);
 p=turn*local;
 n=turn*orient;
 gl_Position=project(p);
}`;
const f=`
in vec3 local;
in vec3 p;
in vec3 n;
uniform sampler2D label;
uniform vec3 frame;
out vec4 frag;
float pin(float v,float w){return 1.-smoothstep(.0,w,abs(v));}
float band(float r,float h,float w){return pin(r-h,w);}
void main(){
 float r=length(local.xy);
 vec3 N=normalize(n),eye=normalize(vec3(-p.xy*point.w,1.-p.z*point.w));
 vec3 R=reflect(-eye,N);
 vec2 u=normalize(local.xy);
 vec2 mark=turn(u,frame.z);
 vec2 dir=turn(mark,.836-.55*frame.x+.43*frame.y);
 float linear=abs(dir.x);
 float shade=pow(linear,4.);
 float m=pow(linear,36.);
 float b=pow(abs(dir.y),9.);
 float radial=r*(251.+.031*sin(dot(local.xy,vec2(4.,8.))));
 float thin=cos(radial*TAU);
 float rolloff=1.-smoothstep(.35,1.2,fwidth(radial));
 float rng=hash(floor(vec2(radial*8.,4.)));
 float noise=hash(floor(local.xy*1904.))-.5;
 float level=.057+.21*shade+.191*m+.13*b;
 float tracks=band(r,.51,.004)+band(r,.691,.005)+band(r,.806,.004)+band(r,.94,.006);
 float sheen=pin(.922-r,.008)+pin(.425-r,.005)+pin(.383-r,.007);
 vec3 hot=vec3(.69,.85,.153);
 vec3 cold=vec3(.84,.9,.98);
 vec3 c=mix(cold,vec3(.97,.94,.82),dir.y*.38+.32)*(level+.035*noise);
 float mottle=.52+.43*hash(floor(vec2(r*93.+.02,81.)));
 float groove=(.67+.26*rng-.14*rolloff*thin+.22*mottle);
 c*=mix(1.,groove,smoothstep(.35,.38,r))*(1.-tracks*.66);
 c*=1.-.41*smoothstep(.845,.981,r);
 c+=vec3(.243)*sheen*shade;
 c+=hot*.43*pow(abs(turn(dir,.64).x),23.)*smoothstep(.46,1.,r);
 c+=hot*.98*band(r,.997,.005);
 c+=vec3(.64)*band(r,.973,.004)*m;
 c+=hot*.28*band(r,.96,.002);
 c+=vec3(.08)*sin(r*620.+.68*dir.y)*m;
 float edge=pow(1.-abs(dot(N,eye)),2.);
 c+=vec3(.51,.55,.42)*edge;
 c+=hot*(.46+.47*R.y)*edge;
 vec2 art=vec2(local.x*sign(local.z),-local.y)/.64+.5;
 vec3 paper=texture(label,art).rgb;
 paper*=.95+.072*dot(N,eye)+.11*noise;
 float ramp=smoothstep(.315,.331,r);
 c=mix(paper,c,ramp);
 c+=vec3(.134)*band(r,.336,.005);
 c*=1.-.48*band(r,.367,.004);
 c+=vec3(.18)*pin(r-.021,.004);
 frag=vec4(c,1.);
}`;
Void.makeRecord=gpu=>{
 const prog=gpu.program('record',v,f),geom=vinyl(gpu),art=gpu.media(label());
 return (s,u)=>{
  const {q,t,x,y,drag,reach,go}=s;
  const spin=(s.calm?0:-.076*t)+drag*tau-q*1.52;
  u.frame=[-.39+.59*q+x*.41+1.94*reach-.17*go+.093*Math.sin(spin),.28+y*.39+.73*q-.53*reach,.118+spin-1.11*go];
  u.label=art;prog(u);geom.draw();
 };
};
})();
