/* The gallery is built around the same low viewpoint in all seven rooms.
 * The far plane and the near sculpture each have their own reflection axis.
 * Surface normals are evaluated in perspective on the horizontal water plane.
 */
(() => {
'use strict';
const outdoor=`
uniform int room;
vec3 outside(vec2 q){
 bool night=room==6;
 vec2 p=q;
 p.y/=eye.w;
 p.x=p.x/(eye.w*mix(1.,.51,optical.z))+.038*drift.x+.036*drift.w;
 vec2 a=vec2(.5+p.x/3.,1.-max(.0001,p.y)/.868);
 vec3 c=texture(world,clamp(a,vec2(.001),vec2(.999))).rgb;
 float k=1.-smoothstep(0.,.26,p.y);
 vec2 path=vec2(p.x*.62+drift.z*.005,p.y*1.078+drift.y*.03);
 float cloud=texture(tide,path).b-.5;
 float veil=texture(tide,vec2(p.x*.91-drift.z*.003,p.y*3.1)).b-.5;
 float fog=.058*(cloud+.6*veil)*k;
 c+=fog*vec3(.94,.88,.84);
 float r=length(q-vec2(0.,.038));
 if(room==0 || night){
  float t=drift.z;
  vec3 glow=ink.rgb;
  if(!night)c=mix(c.ggg*vec3(.447,.873,1.089),c,1.-smoothstep(.014,.226,p.y));
  c+=glow*(.34*exp(-r*8.15)+.059*exp(-r*3.88))*(.96+.12*cloud);
  c+=vec3(.98,.75,.55)*.32*exp(-r*15.);
  float flicker=.86+.14*cos(t*.85);
  c+=glow*(.27*exp(-abs(q.y-.019)*16.)*exp(-abs(p.x)*1.44));
  float al=abs(q.x-.02*drift.x);
  float y=1.-smoothstep(.09,.71,q.y);
  c+=glow*(.088*exp(-al*28.)+.35*exp(-al*381.)+.66*exp(-al*1700.))*flicker*y;
  c+=glow*.23*(1.-smoothstep(.0,.014,abs(q.y-.021)))*exp(-abs(p.x)*4.);
  vec2 star=vec2(p.x,p.y)*vec2(195.,165.);
  vec2 seed=floor(star);
  float n=hash(seed),u=length(fract(star)-.5);
  float dotStar=(1.-smoothstep(.0,.13,u))*smoothstep(.991,1.,n);
  dotStar*=.61+.28*cos(t*.53+n*37000.);
  c+=vec3(.68,.77,.95)*dotStar*smoothstep(.1,.55,p.y);
  vec2 sunPos=vec2(0.,.044*eye.w);
  float d=length(q-sunPos)-(.184-.046*optical.z)*eye.w;
  float aura=exp(-abs(d)*31.);
  if(night){
    c+=vec3(.42,.54,.67)*aura*.48;
    c+=vec3(.72,.86,1.)*(1.-smoothstep(-.0002,.0008,d))*(.49+.12*cloud);
  }else{
    c+=glow*(.25*aura+.275*exp(-abs(d)*175.));
    c=mix(c,vec3(1.,.313,.133)+vec3(.04,.44,.17)*sat((.15-q.y)*6.),.96*(1.-smoothstep(-.0002,.0012,d)));
  }
  c+=vec3(.97,.84,.65)*.4*exp(-abs(d)*800.);
 }else if(room==3){
  c=mix(c,vec3(.6,.763,.9),.29);
  c*=vec3(.93,.964,.99);
  c+=vec3(1.,.97,.94)*.28*exp(-length(q-vec2(-.37,.024))*4.);
  vec2 vent=(q-vec2(.045*drift.x,.026+.012*drift.y))/eye.w;
  float ring=length(vent)*mix(1.,1.26,optical.z);
  float theta=atan(vent.y,vent.x);
  float time=drift.z*.39-drift.w*.96;
  float azimuth=theta*2.7+time;
  float glare=.18+.77*pow(sin(azimuth)*.5+.5,2.);
  // Backlit pressure fronts that spread out from both drivers.
  float pulse=fract(time*.25);
  float w=ring+.004*sin(theta*4.+time*2.1);
  float w0=abs(w-.249);
  float w1=abs(w-.266);
  float w2=abs(w-.312);
  float burst=abs(w-.214-.235*pulse);
  float span=max(.0006,fwidth(w));
  float wave=(1.-smoothstep(.0,span,w0))*.78+
   (1.-smoothstep(.0,span,w1))*.6+(1.-smoothstep(.0,span,w2))*.41;
  float peak=exp(-300.*burst)*sin(PI*pulse);
  c+=vec3(.78,.93,1.)*glare*(.22*exp(-w0*63.)+.188*peak+.513*wave);
  c+=vec3(.79,.88,1.)*.245*exp(-w0*86.)*pow(max(0.,cos(azimuth*1.6)),9.);
 }else if(room==2){
  c+=vec3(.21,.098,.067)*exp(-r*4.);
  vec3 late=mix(vec3(.77,.584,.426),vec3(1.,.844,.616),optical.w);
  c=mix(c,c*late+vec3(.074,.131,.047)*optical.w,.56*optical.w);
 }
 return c;
}
void main(){
 vec2 q=coords(uv);q.y+=.5-eye.y;
 frag=vec4(outside(q),1.);
}`;
const composite=`
uniform int room;
uniform sampler2D farField;
uniform sampler2D present;
uniform vec4 crop;
uniform vec4 option;
uniform vec4 floorColor;
vec4 obj(vec2 p){
 vec2 st=sampleAt(p);
 if(min(st.x,st.y)<0.||max(st.x,st.y)>1.)return vec4(0.);
 return texture(present,st*crop.zw);
}
vec3 sky(vec2 p){
 vec2 st=sampleAt(p);
 return texture(farField,clamp(st,vec2(.001),vec2(.999))*crop.xy).rgb;
}
vec2 slope(vec2 pos,float t,vec2 d){
 vec2 a=texture(tide,pos*.192+vec2(.012,-.0079)*t).rg;
 vec2 b=texture(tide,pos*.457+vec2(-.0061,.021)*t).gr;
 vec2 c=texture(tide,pos*.085-vec2(.023,.031)*t).rg;
 vec2 grad=(a-.5)+.46*(b-.5)+.67*(c-.5);
 // Separate travelling capillary wave and a finite impulse at touch position.
 vec2 q=d*vec2(.98,2.4);
 float r=length(q);
 float omega=104.*r-t*2.7;
 float circle=sin(omega+.4*c.x)+.31*sin(1.43*omega);
 grad+=normalize(q+vec2(.0001))*.13*circle*exp(-abs(r-.195)*5.);
 vec2 w=(d-ripple.xy)*vec2(1.,2.05);
 float age=ripple.z;
 float x=length(w)-age*.39;
 grad+=ripple.w*.72*normalize(w+.0001)*sin(x*135.)*exp(-x*x*80.)*max(0.,1.-age*.54);
 return grad;
}
vec3 pool(vec2 p,vec2 d){
 float deep=eye.y-.5-p.y;
 float t=drift.z;
 float dist=.23/(deep+.006);
 vec2 uv=vec2(d.x*dist,dist*1.97)+vec2(0.,-drift.w*.52);
 vec2 n=slope(uv,t,d);
 float wave=mix(.02,1.,smoothstep(.0,.21,deep))*option.x;
 vec2 shift=vec2(n.x*.78,n.y*1.84)*wave*(.054+.17*deep);
 shift.y+=.0007*cos(125.*d.y+t*1.08);
 vec2 mr=vec2(p.x,2.*(eye.y-.5)-p.y)+shift;
 vec2 om=vec2(p.x,2.*(eye.z-.5)-p.y)+shift*1.3;
 vec3 horizon=sky(mr);
 vec4 mirror=obj(om);
 float f=smoothstep(.0,.15,eye.z-.5-p.y);
 float attenuation=smoothstep(.0,.017,deep);
 float energy=sat(.97-1.6*deep+.28*n.y);
 vec3 c=mix(floorColor.rgb,horizon,energy*floorColor.a+.08);
 float shadow=exp(-dot(d*vec2(4.,15.),d*vec2(4.,15.)));
 c*=1.-shadow*.6;
 float stretch=abs(d.x+shift.x*1.3);
 vec3 glare=ink.rgb*(.18*exp(-stretch*9.)+.52*exp(-stretch*45.)+.78*exp(-stretch*390.));
 c+=glare*option.y*(.58+.35*energy);
 c=mix(c,mirror.rgb*.67+floorColor.rgb*.14,mirror.a*smoothstep(.001,.036,eye.z-.5-p.y)*.86);
 float glints=smoothstep(.26,.65,n.y)*exp(-stretch*6.);
 c+=glints*(ink.rgb+.23)*(.23+.35*option.y);
 c+=vec3(.68,.8,.99)*.038*wave*(n.y+.2);
 return mix(horizon,c,attenuation);
}
void main(){
 vec2 p=coords(uv);
 vec2 d=p-vec2(point.x,eye.z-.5);
 vec3 c;
 if(uv.y>=eye.y)c=sky(p);
 else c=pool(p,d);
 vec4 layer=obj(p);
 c=layer.rgb+c*(1.-layer.a);
 float lens=dot((uv-.5)*vec2(1.31,1.3),(uv-.5)*vec2(1.31,1.3));
 float vignette=1.-lens*option.z;
 c*=vignette;
 c*=1.-option.w*(1.-smoothstep(-.03,.21,uv.y));
 // Subtle sensor grain eliminates banding in deep blue and crimson.
 c+=(hash(gl_FragCoord.xy)-.5)*.021;
 frag=vec4(c,1.);
}`;
// The edge of each crossing echoes a detail from the departing installation.
// This pass is bypassed entirely outside the transition interval.
const dissolve=`
uniform sampler2D first;
uniform sampler2D second;
uniform vec4 mixInfo;
uniform int room;
void main(){
 float f=mixInfo.x,aspect=eye.x;
 vec2 p=uv-.5;
 float h=0.;
 if(room==0)h=(abs(p.x)+.38*p.y+.19)/.88;
 else if(room==1)h=length(p*vec2(aspect,1.))/length(vec2(aspect,1.)*.5);
 else if(room==2)h=uv.y+.079*sin(uv.x*6.28+f*2.)+.026*sin(uv.x*8.21-f*6.);
 else if(room==3)h=length((p+vec2(.14,.02))*vec2(aspect,1.))/length(vec2(.64*aspect,.52));
 else if(room==4)h=uv.x*.82+.18*fract(uv.x*11.+uv.y*.27);
 else h=1.-abs(p.y*1.85+sin(uv.x*7.+f)*.075);
 float dd=(f*1.46-.23)-h;
 float l=smoothstep(-.123,.123,dd);
 float hit=exp(-abs(dd)*15.);
 vec2 ray=p*hit*.14;
 vec2 scale=mixInfo.yz;
 vec3 a=texture(first,clamp(uv-ray,vec2(0.),vec2(.999))*scale).rgb;
 vec3 b=texture(second,clamp(uv+ray,vec2(0.),vec2(.999))*scale).rgb;
 vec3 c=mix(a,b,l);
 c+=ink.rgb*hit*.444+vec3(.165,.173,.172)*exp(-abs(dd)*66.);
 frag=vec4(c,1.);
}`;
// An instanced quads pass gives each suspended drop its own curved surface.
// The glass samples the live tube and horizon textures at different offsets.
const dropVertex=`
out vec2 disc;
out vec4 site;
flat out float seed;
uniform vec4 phase;
const vec4 beads[16]=vec4[16](
 vec4(-.406,.066,.059,.77),vec4(.342,-.083,.037,.88),
 vec4(.278,.179,.023,.82),vec4(-.284,-.162,.014,.65),
 vec4(-.449,.15,.014,.58),vec4(-.337,.157,.008,.78),
 vec4(.395,-.023,.011,.93),vec4(.31,-.033,.005,.54),
 vec4(.36,.138,.005,.54),vec4(.449,.19,.011,.28),
 vec4(-.25,-.097,.006,.42),vec4(-.47,-.15,.016,.32),
 vec4(-.19,.166,.008,.28),vec4(.481,-.155,.079,1.),
 vec4(-.529,.01,.004,.52),vec4(-.058,-.16,.007,.94)
);
void main(){
 vec4 b=beads[gl_InstanceID];
 seed=float(gl_InstanceID);
 float mobile=optical.z;
 float time=drift.z, depth=b.w;
 float v=time*(.36+.044*sin(seed*3.1))+3.74*seed;
 b.xy+=vec2(.015*sin(v+.1),.024*cos(v))*(.54+depth);
 float swivel=phase.x*TAU/3.;
 b.x+=.014*sin(swivel+seed);
 b.y+=.013*cos(swivel+1.74*seed);
 float adapt=mix(1.,min(.55,eye.x*1.117),mobile);
 vec2 center=b.xy*vec2(adapt,mix(1.,.863,mobile));
 center+=(depth-.31)*drift.xy*vec2(.037,.045);
 center*=1.-phase.y*.58+optical.y*(.72+depth*1.52);
 center+=point.xy*vec2(.82,.78)+vec2(0.,.123*drift.w);
 float radius=b.z*mix(1.,.64,mobile)*(1.+optical.y+.067*cos(v));
 vec2 quad=vec2(gl_VertexID%2==1?1.:-1.,gl_VertexID>=2?1.:-1.);
 disc=quad*1.05;
 vec2 pos=center+disc*radius*vec2(1.,1.+.056*sin(v));
 site=vec4(center,radius,depth);
 gl_Position=vec4(pos*vec2(2./eye.x,2.),0.,1.);
}`;
const dropFragment=`
in vec2 disc;
in vec4 site;
flat in float seed;
out vec4 frag;
uniform vec4 crop;
uniform sampler2D farField,present;
uniform vec4 syrup;
vec3 back(vec2 p){
 vec2 tex=clamp(sampleAt(p),vec2(.001),vec2(.999))*crop.xy;
 vec3 bg=texture(farField,tex).rgb;
 vec4 obj=texture(present,tex);
 return bg*(1.-obj.a)+obj.rgb;
}
void main(){
 vec2 d=disc;
 float a=length(d),s=max(.002,fwidth(a));
 if(a>1.+s)discard;
 float z=sqrt(max(.0,1.-dot(d,d)));
 vec3 n=normalize(vec3(d,z));
 vec3 rays=refract(vec3(0.,0.,-1.),n,.713);
 vec3 reflection=reflect(vec3(0.,0.,-1.),n);
 vec2 offset=d*site.z+rays.xy*(.303+site.z*3.67);
 vec2 coord=site.xy+offset;
 vec3 src=back(coord);
 src.r=back(coord+.003*rays.xy).r;
 src.b=back(coord-.003*rays.xy).b;
 float rim=pow(1.-z,2.);
 float density=exp(-2.39*z);
 float side=dot(n.xy,normalize(vec2(-.66,.81)));
 vec3 c=pow(max(src,vec3(0.)),vec3(1.34))*mix(syrup.rgb,vec3(1.),.45+.48*density);
 c+=syrup.rgb*(.052+.034*side)*z;
 float belt=smoothstep(.045,.76,reflection.y);
 c*=.93-.29*belt;
 c=mix(c,syrup.rgb*vec3(.33,.31,.38),.53*rim+.31*smoothstep(.87,.93,a));
 c+=vec3(.97,.54,.39)*pow(sat(-side),6.)*(1.-smoothstep(.77,1.,a));
 vec3 strip=normalize(vec3(-.72,.72,.07));
 float softbox=pow(max(.0,dot(strip,reflection)),21.);
 float arc=pow(sat(1.-abs(reflection.z+.19)),10.)*smoothstep(.3,.79,side);
 float spot=pow(sat(dot(normalize(vec3(.61,.74,-.13)),reflection)),96.);
 c+=vec3(1.,.92,.84)*(softbox*.97+.84*arc+.82*spot);
 c+=vec3(1.,.867,.75)*(.68*rim+pow(sat(-side),12.)*.61);
 float alpha=(1.-smoothstep(1.-s,1.+s,a))*(.66+.34*site.w);
 // Smaller globules behind a tube disappear at its true silhouette.
 if(site.w<.71)alpha*=1.-texture(present,sampleAt(site.xy+d*site.z)*crop.xy).a;
 frag=vec4(c,alpha);
}`;
Void.droplets=gpu=>{
 const use=gpu.program('nectar',dropVertex,dropFragment),g=gpu.gl;
 return (state,u)=>{
  g.disable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.enable(g.BLEND);
  g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
  g.bindVertexArray(gpu.empty);
  const hue=(state.tubes??2)*Math.PI*2/3;
  const ratios=[0,1,2].map(n=>Math.max(0,Math.cos(hue-n*Math.PI*2/3))**2);
  const sum=ratios[0]+ratios[1]+ratios[2];
  const syrup=[.58,.23,.09].map((c,n)=>
    (ratios[0]*c+ratios[1]*[1,.64,.34][n]+ratios[2]*[.982,.27,.39][n])/sum);
  use({...u,syrup:[...syrup,1],phase:[state.tubes??2,state.reach,0,0]});
  g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,16);
  g.disable(g.BLEND);
 };
};


Object.assign(Void,{outdoor,composite,dissolve});
})();
