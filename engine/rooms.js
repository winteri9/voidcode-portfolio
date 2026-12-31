/* Interior environments. The acoustic baffles, arcades and lighting rails
 * are evaluated in the sight line of a moving virtual camera. */
(() => {
'use strict';
const common=`
vec2 viewPlane(){
 vec2 q=coords(uv);
 q.y+=.5-eye.y;
 q.x/=mix(1.,.452,optical.z);
 return q/eye.w+vec2(.021*drift.x,.006*drift.y);
}
float soft(float v,float r){return 1.-smoothstep(0.,r,abs(v));}
float vapor(vec2 p,float t){
 vec2 a=p*vec2(.36,.79);
 float f=texture(tide,a-vec2(.003,.006)*t).b;
 float g=texture(tide,a*2.7+.13*f+vec2(.006,.004)*t).b;
 float h=texture(tide,a*8.14+.09*g-vec2(.01,-.004)*t).b;
 return (.61*f+.32*g+.17*h);
}
float edge(float d){float aa=max(.0004,fwidth(d));return 1.-smoothstep(-aa,aa,d);}
`;
const hertz=`
float spectrumY(float k,float t,float x){
 float sc=.38+.25*cos(t*1.76+k*.17)+.18*cos(t*3.1-k*.39)+.16*sin(t*4.54+k*.64);
 float phi=.82+.48*hash(vec2(k,14.4));
 return .033+sc*phi*(.19+.102*smoothstep(.45,1.08,x));
}
void main(){
 vec2 p=viewPlane();
 float t=drift.z+drift.w*1.03+optical.w;
 float r=length(p-vec2(0.,.062));
 float a=abs(p.x),y=p.y;
 vec3 lime=vec3(.778,1.,.04),fog=vec3(.16,.211,.152);
 float v=vapor(p*1.76,t);
 vec3 c=vec3(.019,.028,.024)+mix(fog,lime,.032)*(.21+.41*v)*exp(-r*2.35);
 // Inverse projection on the two long ribbed side walls.
 float rad=max(.12,a);
 float wall=1./rad,side=step(0.,p.x);
 float k=wall*6.4+5.63*drift.w;
 float baffle=smoothstep(.22,.68,a);
 float start=fract(k);
 float band=smoothstep(.015,.072,start)*(1.-smoothstep(.76,1.,start));
 float diffuse=.044+.04*start+.055*soft(start-.13,.14)+.13*soft(start-.62,.041);
 vec3 ribs=vec3(.71,.81,.74)*diffuse*(.56+.61*hash(vec2(floor(k),side)))*band;
 float seam=soft(y*wall-.4,.006)+soft(y*wall-.81,.007);
 ribs*=1.-seam*.77;
 c=mix(c,ribs,baffle*.84);
 float floorLine=.018+.024*rad;
 float bottom=y-floorLine;
 c=mix(c,c*.38,1.-smoothstep(-.001,.004,bottom));
 c+=lime*exp(-abs(bottom+.002)*140.)*mix(.18,.02,baffle);
 // An acoustic installation with separate attack envelopes per bar.
 float cells=(p.x+.035*drift.w)*47./(1.+a*.22);
 float n=floor(cells),pos=fract(cells)-.5;
 float h=spectrumY(n,t,a);
 float e=clamp(smoothstep(.11,.29,a),0.,1.);
 float slats=1.-smoothstep(.06,.172,abs(pos));
 float freq=abs(bottom-h*.5)-h*.5;
 float glow=exp(-max(0.,freq)*44.)*e;
 float on=step(.16,hash(vec2(n+9.,1.02)))*(.39+.61*smoothstep(.032,.19,h));
 float level=(.71+.28*cos(t*1.44+n*.61))*(.8+.2*sin(t*.71+n*.045));
 c+=lime*(glow*(.072+.071*v)+exp(-max(0.,freq)*6.7)*e*.069)*level;
 vec3 light=mix(lime,vec3(.93,1.,.68),.47*slats);
 c+=light*(edge(freq)*slats*on+soft(freq,.011)*soft(pos,.42)*.76)*e*level;
 c+=lime*exp(-abs(bottom)*232.)*e*.43;
 c+=lime*glow*exp(-abs(pos)*5.)*on*.34*level;
 // Laser plane in suspension, feathered by animated haze.
 float wallH=.25+.32*a;
 float ld=y-wallH;
 float flare=smoothstep(.262,.54,a)*exp(-abs(ld)*76.);
 c+=vec3(.76,.91,.32)*flare*(.031+.072*v);
 c+=fog*.13*(v+.07)*exp(-abs(y-.24)*2.1);
 c*=.81+.19*smoothstep(.014,.232,y);
 c+=lime*(.21+.25*v)*exp(-r*5.36);
 float beam=exp(-abs(p.x+.86*p.y+.24)*6.9)+.4*exp(-abs(p.x+.86*p.y+.35)*12.);
 c+=vec3(.43,.58,.47)*beam*(.051+.143*v)*exp(-abs(y-.29)*4.);
 c+=vec3(.91,.97,.72)*.158*exp(-abs(y-.078)*68.-a*5.);
 c*=.82+.31*v;
 frag=vec4(c,1.);
}`;
// The camera is under a colonnade. Even the spaces between pillars admit
// different light as the vanishing point slides with the perspective.
const aura=`
float arch(vec2 p,float r,float top){
 return length(vec2(p.x,max(p.y-top,0.)))-r;
}
vec3 travertine(vec2 v,float mass){
 vec2 a=v*vec2(.31,1.85);
 float a1=texture(tide,a).b;
 float b=texture(tide,a*.34+vec2(.0,.015)*a1).b;
 float chip=texture(tide,a*vec2(12.,2.83)).b;
 float dot1=texture(tide,v*4.).b;
 float stone=.79+.26*a1+.087*b+.18*chip-.05*dot1;
 float pore=smoothstep(.77,1.,chip)*smoothstep(.5,.91,dot1);
 float raw=hash(floor(v*831.12));
 return vec3(1.,.9,.785)*(stone-.33*pore-.088*raw)*mass;
}
void main(){
 vec2 p=viewPlane();float a=abs(p.x);
 float q=drift.w;
 float t=drift.z;
 float sun=.41+.092*sin(t*.221)+.14*drift.x-.25*q+optical.w;
 float n=vapor(p,t);
 vec3 c=mix(vec3(1.,.86,.604),vec3(.72,.675,.661),sat(p.y*2.1))*(.94+.14*n);
 float disc=length(p-vec2(-.18,.182));
 c+=vec3(.99,.88,.72)*(.25*exp(-5.*disc)+.63*edge(disc-.066));
 // Low distant silhouette of the city.
 for(int i=0;i<3;i++){
  float u=p.x*(86.-float(i)*17.)+float(i)*6.;
  float height=.011+.046*hash(vec2(floor(u),float(i)*71.));
  height+=.044*smoothstep(.92,.99,hash(vec2(floor(u),31.)));
  vec3 block=vec3(.61,.43,.31)*(.91+.102*step(.7,fract(u)));
  c=mix(c,block,(.14+.13*float(i))*edge(p.y-height));
 }
 // Polished returns and recessed soffits, cut from one piece of stone.
 for(int j=5;j>=0;j--){
  float id=float(j);
  float z=.48+.41*id-.34*q;
  float k=1./z;
  vec2 off=vec2(.042*drift.x+.24*q,.0)*(k-.6);
  vec2 v=(p-off)*z;
  float outer=arch(v,.512,.259);
  float inner=arch(v*(1.+.139*k),.512,.259);
  float arclight=sat(dot(normalize(vec2(v.x,max(v.y-.259,0.))),vec2(-.84,-.54))*.55+.46);
  vec2 panel=fract(v*vec2(3.177,3.98)+vec2(.5,.07))-.5;
  float seam=max(smoothstep(.495,.5,abs(panel.x)),smoothstep(.495,.5,abs(panel.y)));
  vec3 grain=travertine(v+id,1.);
  vec3 base=mix(vec3(.335,.142,.077),vec3(.947,.681,.474),sat(.24+k*.18+sun*.4-v.x*.67));
  vec3 hot=vec3(1.,.772,.45);
  vec3 wall=grain*base*(.71+.26*sun-.14*seam);
  float sunRay=v.x*.65+v.y+.089*id-.15*sun+.045;
  float beam=1.-smoothstep(.061,.083,abs(sunRay-.05));
  wall+=hot*beam*.21;
  wall*=.64+.36*smoothstep(-.01,.15,v.y);
  vec3 shade=mix(vec3(.12,.068,.041),vec3(.704,.315,.13),arclight);
  shade=shade*grain*(.77+.22*arclight+.075*sun);
  shade+=hot*soft(outer,.008)*.31;
  wall=mix(shade,wall,smoothstep(-.001,.001,outer));
  wall+=hot*soft(inner,.0031)*.52+vec3(.014)*soft(outer,.003);
  wall=mix(wall,vec3(.896,.651,.423),.108*id);
  c=mix(c,wall,edge(-inner));
 }
 float glare=exp(-abs(p.x+p.y*.85+.067)*5.5)*smoothstep(.055,.64,p.y);
 c+=vec3(1.,.8,.49)*glare*(.14+.11*n);
 c+=vec3(.96,.61,.29)*exp(-disc*6.8)*.34;
 c*=.94+.06*smoothstep(.008,.1,p.y);
 frag=vec4(c,1.);
}`;
const crema=`
float bend(vec2 p,float k){return abs(length(p)-k);}
void main(){
 vec2 p=viewPlane();
 vec2 u=(p-vec2(0.,.038));
 float r=length(u);
 float a=abs(p.x);
 float t=drift.z;
 float f=vapor(vec2(u.x,u.y+.26*sin(u.x*4.)),t);
 vec3 gold=vec3(1.,.681,.331),heat=vec3(.81,.256,.068);
 vec3 c=vec3(.014,.01,.009)+gold*(.148+.3*f)*exp(-r*3.161);
 float span=2.8+.053*t+1.6*drift.w;
 float angle=atan(u.y,u.x);
 // An array of bent copper rails behind the machine.
 for(int i=0;i<4;i++){
  float h=float(i);
  float radius=.263*pow(1.34,h);
  float d=r-radius;
  float edgeBand=abs(d);
  float v=angle*3.6+span+h*.93;
  float lum=.21+.63*sq(sin(v))+.28*sq(cos(v*2.2));
  float hot=pow(sat(.48+.52*cos(4.5*v)),4.);
  float sec=smoothstep(.017,.041,abs(fract(angle*.63662+h*.2)-.5));
  float matte=soft(d,.009+.003*h);
  vec3 rim=gold*lum*(.38+.44*hot);
  c=mix(c,vec3(.08,.035,.01)+rim,edge(edgeBand-(.007+.003*h))*sec);
  c+=gold*lum*soft(d+.004+h*.001,.0035)*sec;
  c+=heat*lum*soft(d,.051)*sec*.4;
  c+=vec3(.95,.83,.62)*soft(d-.003-h*.002,.002)*hot;
  float coils=pow(abs(sin(angle*(70.+h*30.)+span)),9.);
  c*=1.-.24*coils*matte*sec;
  float sidelight=soft(d+.011+h*.003,.00162)*sec;
  c+=gold*sidelight*(.55+.36*hot);
 }
 float ray=exp(-abs(u.x+.31*u.y+.13-.04*drift.x)*4.65);
 c+=gold*ray*(.38+.71*f)*(.21+.21*sin(u.y*4.3));
 float steam=vapor(vec2(p.x*3.2+p.y*.21,p.y*.98-t*.072),t*.72);
 c+=vec3(.68,.57,.45)*(.24+.218*f)*steam*exp(-abs(p.x-.18)*3.42);
 c+=heat*.51*exp(-r*5.61);
 c*=1.-.25*smoothstep(.33,.9,r);
 frag=vec4(c,1.);
}`;
Void.room=(gpu,i)=>gpu.screen('indoor-'+i,common+({1:hertz,4:aura,5:crema})[i]);
})();
