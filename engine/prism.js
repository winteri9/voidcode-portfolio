/* A solid cut of the three outlines in the original 58 × 48 VOIDCODE mark.
 * Each contour has a recessed face, polished edge, thirty fine transverse
 * cuts and a thin illuminated insert between the two machined halves. */
(() => {
'use strict';
const {smooth,clamp,tau}=Void;
const outlines=[
 [[0,0],[13,0],[31,40],[27,48],[21,48]],
 [[18,0],[30,0],[40,21],[34,34]],
 [[42,0],[58,0],[36,48],[31,48]]
];
function solid(gpu){
 const data=[],faces=[];
 const tape=[
  [-.314,.09,-1.571],[-.313,.075,-1.42],[-.304,.046,-1.17],[-.285,.022,-.79],[-.262,.007,-.44],[-.239,.001,-.15],
  [-.226,0,0],[-.21,0,0],[-.202,.005,.65],[-.197,.01,.55],[-.196,.01,0],
  [-.181,.01,0],[-.178,.002,-.5],[-.17,0,0],[-.164,0,0],[-.16,.011,.64],
  [-.152,.018,0],[-.056,.018,0],[-.052,.011,-.5],[-.047,.004,-.55],[-.04,.002,0],[-.035,.004,.5],
  [-.032,.009,.65],[-.029,.012,0],[.029,.012,0],[.032,.009,-.65],[.035,.004,-.5],[.04,.002,0],[.047,.004,.55],[.052,.011,.5],
  [.056,.018,0],[.152,.018,0],[.16,.011,-.64],[.164,0,0],[.17,0,0],[.178,.002,.5],[.181,.01,0],[.196,.01,0],[.197,.01,-.55],
  [.202,.005,-.65],[.21,0,0],[.226,0,0],[.239,.001,.15],[.262,.007,.44],[.285,.022,.79],[.304,.046,1.17],[.313,.075,1.42],[.314,.09,1.571],
  [.314,.102,1.571],[.3135,.104,1.89],[.312,.107,1.91],[.312,.109,1.571],[.313,.111,1.21],[.314,.113,1.571]
 ];
 function norm([x,y]){const k=Math.hypot(x,y);return [x/k,y/k]}
 for(const [part,path] of outlines.entries()){
  const border=[];
  const shape=path.map(([x,y])=>[(x-29)/24,(24-y)/24]);
  const N=shape.length;
  for(let i=0;i<N;i++){
   const [x,y]=shape[i],pr=shape[(i+N-1)%N],nx=shape[(i+1)%N];
   const p=norm([pr[1]-y,x-pr[0]]),q=norm([y-nx[1],nx[0]-x]);
   const spread=.043/(1+p[0]*q[0]+p[1]*q[1]);
   const a=Math.atan2(p[1],p[0]),b=Math.atan2(q[1],q[0]);
   const diff=((b-a+tau*1.5)%tau)-Math.PI;
   for(let j=0;j<=10;j++){
    const s=a+j*diff/10;
    border.push([x-spread*(p[0]+q[0]),y-spread*(p[1]+q[1]),Math.cos(s),Math.sin(s)]);
   }
  }
  const n=border.length,base=data.length/8;
  for(let i=0;i<tape.length;i++){
   const [z,inset,angle]=tape[i];
   for(let j=0;j<n;j++){
    const [x,y,nx,ny]=border[j],r=.043-inset*.245;
    data.push(x+r*nx,y+r*ny,(Math.sign(z)*(.416+(Math.abs(z)-.26)*.51))*(Math.abs(z)>.26?1:0)+z*1.6*(Math.abs(z)<=.26?1:0),Math.cos(angle)*nx,Math.cos(angle)*ny,Math.sin(angle),part,inset);
    if(i>0){
     const u=base+n*i+j,v=base+n*i+(j+1)%n;
     faces.push(u,v,u-n,v,v-n,u-n);
    }
   }
  }
  const end=base+n*(tape.length-1);
  for(let j=1;j<n-1;j++){
   faces.push(base,base+j,base+j+1,end,end+j+1,end+j);
  }
 }
 return gpu.mesh(new Float32Array(data),new Uint16Array(faces),[3,3,2]);
}
const v=`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 detail;
out vec3 local;
out vec3 p;
out vec3 n;
out vec2 info;
uniform vec4 spin;
uniform vec4 pieces;
void main(){
 float i=detail.x;
 local=position;local.z=sign(position.z)*(abs(position.z)>.416?.26+(abs(position.z)-.416)/.51:abs(position.z)/1.6);info=detail;
 float d=i-1.;
 mat3 m=ry(spin.x)*rx(spin.y)*rz(spin.z);
 vec3 pivot=i<.5?vec3(-.57,.14,0.):(i<1.5?vec3(.01,.47,0.):vec3(.625,.09,0.));
 mat3 leaf=ry(d*pieces.x+.13*pieces.z)*rx((1.-i)*.37*pieces.x)*rz(d*.095*pieces.x);
 p=m*(leaf*(position-pivot)+pivot+vec3(d*pieces.y,(1.-abs(d))*(pieces.z+.01),d*pieces.w));
 n=m*leaf*normal;
 gl_Position=project(p);
}`;
const f=`
in vec3 local;
in vec3 p;
in vec3 n;
in vec2 info;
out vec4 frag;
uniform vec4 spin;
uniform vec4 pieces;
uniform vec4 prism;
float line(float t,float w,float e){return 1.-smoothstep(w,w+e,abs(t));}
vec3 environment(vec3 a,vec3 p,float rough){
 float x=a.x,y=a.y,z=a.z;
 float b=y+.34*x-.33*z-.055*p.x;
 float u=x+.19*y+.39*z+.15*p.x;
 vec3 white=vec3(.925,.967,1.);
 vec3 sky=vec3(.49,.58,.68);
 vec3 brand=ink.rgb;
 vec3 plate=vec3(.016,.022,.032)+sky*(.16+.135*y+.095*x+.06*z);
 float big=.04+rough*.13;
 plate+=white*(.92*line(b-.31,.14,big+.23)+.88*line(u-.77,.14,big+.12));
 plate*=.23+.77*smoothstep(-.4,.12,y)+.26*line(x+.13,.34,.29);
 plate+=sky*.85*line(b+.88,.097,big+.07);
 plate+=white*(.86*line(.83*u+.49*y+.11,.017,big)+.97*line(b-.73,.012,big));
 plate+=vec3(.96,.81,.72)*line(u-.42,.013,big*.6)*.8;
 plate+=white*2.85*line(b-.17,.003,.008+rough*.035);
 plate+=white*.74*line(x+.91,.027,big);
 plate+=brand*1.37*line(a.y+.021,.009,.26)*smoothstep(.66,-.75,z);
 plate+=brand*.72*line(a.y+.042,.005,.04);
 return plate;
}
void main(){
 float z=abs(local.z);
 vec3 N=normalize(n),V=normalize(vec3(-p.xy*point.w,1.-p.z*point.w));
 vec3 R=reflect(-V,N);
 float facing=abs(dot(N,V));
 float edge=pow(1.-sat(facing),3.7);
 float flatFace=smoothstep(.29,.314,z);
 float cut=step(.051,z)*(1.-step(.158,z));
 float f=hash(floor(local.xy*vec2(2688.,1567.)+local.z*318.));
 vec2 pos=local.xy;
 float grain=hash(floor(vec2(pos.x*1950.+pos.y*907.,(pos.y+pos.x*.31)*62.)))-.5;
 float rib=sin(local.z*552.);
 vec3 r=normalize(R+vec3(p.x*.62,p.y*.31+p.x*.18,0.)*(.46+.33*flatFace));
 vec3 color=environment(r,p,.19);
 float lift=prism.x;
 // A long reflected strip light sweeps across the brushed front facets.
 float s=dot(p.xy,vec2(.55,.74))+R.x*.41+R.y*.61+.164*info.x+lift;
 float fade=smoothstep(-.43,.34,s);
 vec3 cold=vec3(.82,.89,.97);
 vec3 face=vec3(.055,.067,.088)+cold*(.36*smoothstep(-.67,.43,s)-.32*smoothstep(.48,.98,s));
 face+=cold*(.575*line(s-.355,.016,.41)+.078*line(s+.39,.014,.1));
 face+=vec3(.99,.88,.72)*.30*line(s-.422,.009,.15);
 face*=.34+.66*smoothstep(-.29,.17,s);
 face+=environment(r,p,.67)*.082;
 face+=ink.rgb*vec3(1.,.88,.8)*(.24*line(s+.85,.08,.42)+.152*line(p.y+.74,.02,.56));
 face+=vec3(.15,.16,.17)*f*.079+grain*.022;
 float rim=1.-smoothstep(.08,.31,info.y);
 color*=.61+.19*edge+.078*(f-.5);
 color=mix(color,face*.6,flatFace);
 color=mix(color,ink.rgb*.72+vec3(.025,.01,.01),prism.z*flatFace);
 color+=vec3(.05,.07,.08)*rim*edge;
 color*=1.-cut*(.77+.13*rib);
 color*=1.-.52*line(z-.188,.006,.003);
 color+=ink.rgb*(1.42*line(z,.034,.014)+.47*line(z-.016,.061,.092));
 color+=vec3(1.,.85,.64)*line(z,.002,.012)*.51;
 color+=ink.rgb*(.20+.22*edge)*line(z-.18,.002,.015);
 color+=vec3(1.)*.095*line(z-.143,.0005,.001);
 float fas=1.-smoothstep(.91,1.,facing);
 color+=ink.rgb*pow(fas,9.)*line(p.y+.7,.04,.48)*.29;
 color+=vec3(.36,.42,.49)*pow(1.-sat(facing),12.);
 color=mix(color,ink.rgb*1.46+vec3(.13),prism.y);
 color+=vec3(.019)*(f-.5);
 frag=vec4(color,1.);
}`;
Void.makePrism=gpu=>{
 const prog=gpu.program('prism',v,f),geom=solid(gpu);
 return (s,u)=>{
  const {q,t,m,i,x,y,drag,reach,birth,go}=s;
  const intro=i===0,a=1-smooth(0,.96,birth);
  const ang=drag*tau;
  const yaw=(intro?-.4:.28)+x*.19+.095*Math.sin(.53*t)+ang+q*.34+(intro?go*.6:0);
  const pitch=(intro?.16:-.094)+y*.143+.047*Math.sin(.75*t+.1)+q*.32;
  const roll=(intro?-.076:.082)+.017*Math.sin(.5*t)+q*.18;
  const k=intro?go:reach;
  u.spin=[yaw,pitch,roll,0];
  u.pieces=[k*1.13+a*.27,k*1.81+a*.23+.042,.013*Math.sin(1.44*t)+k*1.1+a*.43,k*.6+.044*Math.cos(t*.56)];
  u.prism=[.18*Math.cos(t*.51)+.08*y-.37*q,0,intro?0:.16,0];
  prog(u);geom.draw();
 };
};
})();
