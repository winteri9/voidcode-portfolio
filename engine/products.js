/* Parametric headphone geometry and original VOIDCODE product assets.
 * The product BRDF, sleeve lathe and maquette shadow pass are adapted from
 * studio.js, tubes.js and plan.js at a9d4fc74becd440828c6de82e1028acbad3508e9.
 * They now share the gallery camera, light and reflection buffers. */
(() => {
'use strict';
const {smooth,tau,clamp,decode,loadScript}=Void;
const vertex=`
layout(location=0) in vec3 vertex;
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
void main(){
  vec4 part=parts[int(detail.x)];
  int m=int(detail.y);
  float k=smoothstep(part.w*.105,.58+part.w*.105,stage.x);
  mat3 basis=rz(camera.z)*rx(camera.y)*ry(camera.x);
  vec3 location=vertex+part.xyz*k;
  rest=vertex;
  p=basis*location;
  n=basis*direction;
  v=vec3(-p.xy*stage.y,1.-p.z*stage.y);
  gl_Position=project(p*camera.w+vec3(stage.zw,0.));
  ao=mix(detail.z,detail.w,sqrt(stage.x))*(1./255.);
  coat=paint[m];
  params=response[m];
}`;
const fragment=`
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
  return pow(clamp((x*(2.18*x+.02))/(x*(2.11*x+.58)+.159),.0,1.),vec3(.475));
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
  vec3 horizon=ink.rgb;
  float fall=pow(max(0.,1.-abs(R.y+.08)),9.);
  float warm=step(.6,ink.r);
  env+=horizon*(fall+.14)*(.82+metal*.31)*mix(1.,.208,warm);
  env*=mix(vec3(1.),vec3(.95,.887,.765),warm);
  env+=horizon*2.51*pow(max(0.,1.-abs(R.x+.76)),31.)*metal;
  env+=warm*vec3(1.,.9,.77)*(.27*pow(max(0.,1.-abs(R.z-.76)),26.)+.086*pow(max(.0,N.y),2.));
  env*=1.-warm*.36;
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
  linear+=horizon*edge*edge*(.23+metal*.65);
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
 M_Gold_Satin:[.71,.324,.069,1,.35,.93,0,0],
 M_Copper:[.73,.258,.093,1,.34,.89,0,0],
 M_Brass:[.761,.386,.088,1,.3,.9,0,0],
 M_Felt:[.018,.015,.014,1,1.,.06,1,0],
 M_Plastic_Dark:[.015,.013,.012,1,.59,.05,0,0],
 M_Steel:[.205,.208,.217,1,.39,.97,0,0],
 M_Rubber:[.022,.021,.019,1,.91,.03,0,0],
 M_Gold:[.95,.455,.072,1,.25,.95,0,0],
 M_Chrome:[.53,.53,.52,1,.13,1,0,0],
 M_Alu_Frame:[.154,.152,.151,1,.31,.91,0,0],
 M_Alu_Body:[.143,.151,.158,1,.38,.98,0,0],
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

let models;
Void.makeProduct=async(gpu,i)=>{
 if(!window.vcModels)await (models??=loadScript('art/models.js'));
 const hp=i===3;
 const gl=gpu.gl,desc=window.vcModels[hp?'headphones':'machine'];
 const [data,idx]=decode(desc,desc.vertices,16,desc.count+desc.clear);
 const geom=gpu.mesh(data,idx,[[3,gl.SHORT,true,16,0],[3,gl.SHORT,true,16,6],[4,gl.UNSIGNED_BYTE,false,16,12]]);
 const use=gpu.program('goods',vertex,fragment);
 const paint=[],response=[],parts=new Float32Array(desc.parts.flat());
 for(const key of desc.materials){
  const dye=colors[key]||colors.M_Steel;
  paint.push(...dye.slice(0,4));response.push(...dye.slice(4));
 }
 const swatches=[...Object.values(finishes)].map(set=>{
  const cols=new Float32Array(paint);
  if(set&&hp)[0,1,2,0,2,2,2,3].forEach((value,i)=>cols.set(set[value],i*4));
  return cols;
 });
 const coats=new Float32Array(paint);
 const previous=new Float32Array(paint);
 let activeFinish=-1,changed=-1;
 const valid=['silver','pink','skyblue','spacegray'];
 return (s,u)=>{
  const {q,x,y,drag,reach,go,t,tones}=s;
  let yaw,pitch,roll,scale,opening;
  if(hp){
   const key=valid.indexOf(tones?.headphones||'silver');
   const target=swatches[Math.max(0,key)];
   if(activeFinish!==key){
    previous.set(coats);
    changed=activeFinish<0||s.calm?-1:t;
    activeFinish=key;
   }
   const blend=changed<0||s.calm?1:smooth(0,.27,t-changed);
   if(blend===1||s.snap){coats.set(target);changed=-1}
   else for(let j=0;j<coats.length;j++)coats[j]=previous[j]+blend*(target[j]-previous[j]);
   yaw=-.62-1.6*q+.21*x-.086*Math.cos(.8*t)+drag*tau+reach*2.86-go*1.41;
   pitch=.28-.23*q+.22*y+.059*Math.sin(t*.61)+.64*reach;
   roll=-.24-.66*q+.05*Math.sin(t*.83)+reach*.48;
   scale=1-.12*reach;
   opening=0;
  }else{
   const input=s.apart??null;
   opening=input===null?smooth(-.172,.274,q):input;
   yaw=-.423+.99*q+.224*x+.177*Math.sin(t*.37)-.21*opening+reach*1.31+go*.5;
   pitch=.146+.118*opening+.047*Math.sin(t*.86)+.21*y-.13*q;
   roll=-.04+.04*Math.sin(t*.55)+.18*go-.27*reach;
   scale=1-.36*opening-.084*Math.sin(opening*Math.PI);
  }
  u.paint=coats;u.response=response;u.parts=parts;
  u.camera=[yaw,pitch,roll,scale];
  u.stage=[opening,s.point[3],0,.01];
  use(u);
  gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  geom.draw(desc.count);
  if(desc.clear){
   gl.enable(gl.BLEND);
   gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.depthMask(false);geom.draw(desc.clear,desc.count);
   gl.depthMask(true);gl.disable(gl.BLEND);
  }
  gl.disable(gl.CULL_FACE);
 };
};
})();
/* Three printed sleeves. The crimp, shoulder, screw joint and lid are
   individual rings of one continuous, tapered surface. The art is taken
   directly from Winteri's three product photographs. */
(()=>{
'use strict';
const shades=['cocoa','peach','raspberry'],TAU=Math.PI*2;
const vs=`
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 direction;
layout(location=2) in vec3 mapping;
uniform vec3 offset;
uniform mat3 basis;
out vec3 normal;
out vec3 pos;
out vec3 uvw;
void main(){
 pos=basis*vertex+offset;
 normal=basis*direction;
 uvw=mapping;
 gl_Position=project(pos);
}`;
const fs=`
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
 float haze=.58+.37*broad+.088*n.y+.078*pos.z;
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
 color+=edge*edge*vec3(.62,.27,.12);
 color+=vec3(.36,.133,.14)*smoothstep(.72,.99,ref.x)*.69;
 color*=vec3(1.,.976,.98);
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

Void.makeSqueeze=async gpu=>{
 const gl=gpu.gl,prog=gpu.program('balms',vs,fs);
 const grounds=[[.545,.263,.151],[.891,.697,.61],[.78,.168,.29]];
 const tubes=await Promise.all(shades.map(async(name,i)=>{
  const {data,index}=mesh(88,i);
  const texture=await gpu.image('art/tube-'+name+'.webp');
  return {shape:gpu.mesh(data,index,[3,3,3]),texture};
 }));
 return (state,u)=>{
  gl.enable(gl.CULL_FACE);
  const {t,q,x:mx,y:my,go,reach}=state;
  const angle=state.tubes??2;
  for(let i=0;i<3;i++){
   const {shape,texture}=tubes[i];
   const a=(angle-i)*TAU/3+.26*q+mx*.12+reach*2.7+go*2.1;
   const side=Math.sin(a),front=Math.cos(a);
   const x=.642*side+.069*Math.sin(t*.6+i)+reach*.13;
   const y=.054*front-.02+.036*Math.cos(t*.87+i)+reach*front*.32+q*.147*side;
   const z=.507*front-.071;
   const roll=-.345*side-.129*front+.083*Math.sin(q*2.6-.4+t*.6)-reach*.91+go*1.55;
   const yaw=-.476*side+.17*Math.sin(q*3.1+front*.55)+reach*(side+1.1)+.26*mx;
   const pitch=-.119+.134*side-.17*Math.sin(q*2.42)+reach*.48+my*.23;
   const r=Math.cos(roll),s=Math.sin(roll),c=Math.cos(yaw),w=Math.sin(yaw),d=Math.cos(pitch),p=Math.sin(pitch);
   u.basis=[r*c-s*p*w,s*c+r*p*w,-d*w,-s*d,r*d,p,r*w+s*p*c,s*w-r*p*c,d*c];
   u.offset=[x,y,z];u.art=texture;u.ground=grounds[i];
   prog(u);shape.draw();
  }
  gl.disable(gl.CULL_FACE);
 };
};
})();
/* The penthouse on Prechistenka. Wall positions match the published SVG.
   A directional shadow map follows the actual rising walls, while the
   occlusion computed on the full maquette adds contact at room scale. */
(()=>{
'use strict';

const common=`
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 direction;
layout(location=2) in vec4 surface;
layout(location=3) in float pattern;
uniform vec4 camera;
uniform vec2 lighting;
vec3 position(){
 vec3 P=vertex;
 if(P.z>0.) P.z*=camera.z;
 return P;
}
vec3 lampView(vec3 p){return vec3((p.xy-lighting*p.z)*.92,-2.*p.z);}
`;
const shadowV=common+`
void main(){gl_Position=vec4(lampView(position()),1.);}
`;
const shadowF=`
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
 gl_Position=project(p*camera.w);
 vPos=P;vCoat=surface;vNorm=direction;vPattern=pattern;
 vShadow=lampView(P)*.5+.5;
}`;
const fragment=`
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
 vec3 sunshine=vec3(1.16,.85,.58)*light*(.88+.31*occlusion);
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
 vec3 diffuse=ambient*vec3(1.,.874,.785)+sunshine;
 vec3 lightColor=tint*pow(max(diffuse,vec3(.01)),vec3(.455));
 float g=grain(floor(vPos.xy*2200.)+floor(vPos.z*1200.));
 pixel=vec4(clamp(lightColor,0.,1.)+.021*(g-.5),1.);
}`;

Void.makeHome=async gpu=>{
 if(!window.vcRoom)await Void.loadScript('art/plan-mesh.js');
 const gl=gpu.gl,desc=window.vcRoom;
 const [data,idx]=Void.decode(desc,desc.count,14,desc.indices);
 const geom=gpu.mesh(data,idx,[[3,gl.SHORT,true,14,0],[3,gl.BYTE,true,14,6],[4,gl.UNSIGNED_BYTE,true,14,9],[1,gl.UNSIGNED_BYTE,false,14,13]]);
 const size=gpu.software?768:1536;
 const depth=gpu.program('floor-shadow',shadowV,shadowF),main=gpu.program('maquette',vertex,fragment);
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

 let old='';
 return (s,u)=>{
  const {q,x,y,go,t,reach,drag}=s;
  const a=.496+.66*q+drag*Void.tau+.123*x-.57*reach+.15*go+.055*Math.sin(.63*t);
  const b=.68+.28*q-.32*reach+.04*Math.cos(.49*t)+.18*y;
  const k=.029+.971*Void.smooth(-.608,-.075,q);
  u.camera=[a,b,k,1.];
  u.lighting=[-.642+.36*q+x*.23,.47+y*.29];
  const state=[k,...u.lighting].join();
  if(state!==old){
   old=state;
   const prev=gl.getParameter(gl.FRAMEBUFFER_BINDING),viewport=gl.getParameter(gl.VIEWPORT);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,size,size);
   gl.clear(gl.DEPTH_BUFFER_BIT);depth(u);geom.draw();
   gl.bindFramebuffer(gl.FRAMEBUFFER,prev);gl.viewport(...viewport);
  }
  u.sun=depthMap;
  main(u);geom.draw();
 };
};
})();
