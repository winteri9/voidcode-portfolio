/* A short travelling shot links each pair of installations. Scroll is native,
 * and reversing direction evaluates the same poses in the opposite order. */
(() => {
'use strict';
const {smooth,clamp,tau,mix}=Void;
const panorama=i=>'art/horizon-'+i+'.webp';
const pigments=[
 [1,.216,.047,1],[.79,1,.04,1],[1,.264,.35,1],[.49,.74,.96,1],[1,.588,.24,1],[1,.57,.17,1],[.61,.777,1,1]
];
const floors=[
 [.019,.031,.048,.8],[.008,.012,.008,.88],[.67,.077,.166,.9],[.193,.383,.53,1.08],[.17,.063,.046,.84],[.045,.019,.012,.86],[.019,.025,.049,.79]
];
const looks=[
 [1.01,1,.56,.27],[.73,.196,.62,.27],[.48,.2,.26,.23],[.81,.11,.14,.12],[.57,.25,.32,.37],[.94,.37,.52,.33],[1.08,.88,.51,.51]
];
function pose(i,q,props){
 const {m,t,birth,x,y,aspect}=props;
 const compact=props.compact||0,short=props.short||0;
 const reach=smooth(-.62,-.13,q),go=smooth(.145,.65,q);
 const calm=props.calm;
 let horizon=mix(.419,.431,m);
 let contact=mix(.258,.301,m);
 let scale=.184,cy=-.016,cx=0;
 const sway=calm?0:Math.sin(t*.75);
 const arrive=1-reach;
 const entry=1-smooth(0,.94,birth);
 let perspective=.176;
 const anchor=mix(.21,Math.min(.192,.312*aspect),m);
 if(i===0){
  cy=mix(.0,.009,m)+.006*sway+.006*y;
  // Assemble below the wordmark even when the centre shard is raised.
  scale=anchor*(1+go*1.94+q*.17+entry*mix(-.126,.044,m))*(1-.073*compact);
  cy-=.079*go+entry*mix(.049,.016,m);
  cx=.008*x;
  contact=cy-(anchor+.057)+.5;
 }else if(i===6){
  cy=.058-.033*compact+.019*short+arrive*.12+.006*sway;
  scale=anchor*(.766-.133*compact)*(1-arrive*.58);
  contact=cy-scale+.422;
 }else{
  switch(i){
   case 1:
    cy=.005+.007*sway;
    scale=mix(.228,Math.min(.214,.39*aspect),m)*(1+.12*q);
    contact=cy-scale+.421;perspective=.23;
    break;
   case 2:
    cy=.011+.004*sway;
    scale=mix(.244,Math.min(.206,.405*aspect),m);
    contact=cy-scale+.451;perspective=.172;
    break;
   case 3:
    cy=.021+.007*sway;
    scale=mix(.421,Math.min(.364,.768*aspect),m);
    contact=cy-.293+.5;perspective=.157;
    break;
   case 4:
    cy=.002+.003*sway;
    scale=mix(.286,Math.min(.223,.451*aspect),m);
    contact=cy-.271+.5;perspective=.153;
    break;
   case 5:
    cy=.005+.006*sway;
    scale=mix(.407,Math.min(.36,.708*aspect),m);
    contact=cy-.268+.5;perspective=.126;
    break;
  }
  // A short portrait viewport needs a physical gap between the object
  // and its controls. Lift the water contact together with the object.
  const raised=.024*short;
  scale*=1-.121*short;
  contact+=raised+.018*short;
  cx+=.009*x;cy+=.004*y+raised;
  scale*=1-.66*arrive+1.79*go;
  cy+=arrive*.12-.07*go;
  cx+=(i%2?1:-1)*(.13*arrive-.14*go)*(1-m*.55);
  horizon+=.053*arrive-.067*go;
 }
 return {...props,q,go,reach:arrive,i,eye:[aspect,horizon,contact,1+.11*q+.33*go-.18*arrive+.1*entry],point:[cx,cy,scale,perspective]};
}
class Gallery{
 constructor(canvas,update){
  const gpu=this.gpu=new Void.Device(canvas);
  this.update=update;
  this.bg=gpu.target();
  this.subject=gpu.target(true,gpu.software&&!gpu.full?0:gpu.maxSamples);
  this.pair=[gpu.target(),gpu.target()];
  this.models=[];
  this.props=new Map();
  this.prepared=new Set();
  this.land=gpu.screen('outside',Void.outdoor);
  this.composite=gpu.screen('surface',Void.composite);
  this.cross=gpu.screen('cross',Void.dissolve);
  this.models[0]=this.models[6]=Void.makePrism(gpu);
  this.sets={};
 }
 async mount(){
  const g=this.gpu;
  this.water=await g.image('art/tide.webp',true);
  await this.prepare(0);
 }
 prepare(i){
  if(this.props.has(i))return this.props.get(i);
  if(i<0||i>6)return;
  const job=(async()=>{
   const gpu=this.gpu;
   if([0,2,3,6].includes(i))this.sets[i]=await gpu.image(panorama(i));
   if([1,4,5].includes(i)&&Void.room)this['room'+i]=Void.room(gpu,i);
   if(i===1&&Void.makeRecord)this.models[i]=await Void.makeRecord(gpu);
   if(i===2&&!this.models[i]){this.drops=Void.droplets(gpu);this.models[i]=await Void.makeSqueeze(gpu)}
   if(i===4&&Void.makeHome)this.models[i]=await Void.makeHome(gpu);
   if([3,5].includes(i)&&!this.models[i]&&Void.makeProduct)this.models[i]=await Void.makeProduct(gpu,i);
   this.prepared.add(i);this.update?.();
  })();
  this.props.set(i,job);return job;
 }
 retain(center){
  // At most two outdoor panoramas are needed in any three consecutive
  // rooms. Keep the geometry and release only the distant sky textures.
  for(const key of Object.keys(this.sets)){
   const i=+key;
   if(!this.prepared.has(i)||Math.abs(center-i)<=1)continue;
   this.gpu.releaseImage(panorama(i),this.sets[i]);
   this.props.delete(i);this.prepared.delete(i);delete this.sets[i];
  }
 }
 resize(w,h,dpr=1){
  const g=this.gpu,gl=g.gl;
  const budget=g.full?3200000:g.software?1320000:(w<800?1450000:2280000);
  const px=Math.min(g.maxSize/Math.max(w,h),Math.sqrt(budget/(w*h)),dpr,2);
  this.w=Math.max(2,Math.round(w*px));this.h=Math.max(2,Math.round(h*px));
  this.aspect=w/h;
  this.size={w,h,dpr:px};
  if(gl.canvas.width!==this.w||gl.canvas.height!==this.h){
   gl.canvas.width=this.w;gl.canvas.height=this.h;
  }
  this.bg.size(this.w,this.h);
  this.subject.size(this.w,this.h);
 }
 scene(i,q,props,target){
  const gpu=this.gpu,g=gpu.gl;
  const s=pose(i,q,{...props,aspect:this.aspect,drag:props.drags?.[i]||0});
  const u={
   eye:s.eye,point:s.point,drift:[props.x,props.y,props.t,q],ink:pigments[i],
   optical:[1,s.go,props.m,i===2?.5+.5*Math.cos(((props.tubes??2)-1)*tau/3):0],room:i,tide:this.water,
   world:this.sets[i]||this.sets[0],ripple:props.ripple||[0,0,9,0]
  };
  const cw=this.rw,ch=this.rh;
  this.bg.use(cw,ch);
  (this['room'+i]||this.land)(u);
  this.subject.use(cw,ch);
  g.clearColor(0,0,0,0);g.depthMask(true);g.enable(g.DEPTH_TEST);
  g.depthFunc(g.LEQUAL);g.disable(g.CULL_FACE);g.disable(g.BLEND);
  const partial=cw!==this.w||ch!==this.h;
  if(partial){g.enable(g.SCISSOR_TEST);g.scissor(0,0,cw,ch)}
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  if(partial)g.disable(g.SCISSOR_TEST);
  if(this.models[i])this.models[i](s,u);
  this.subject.resolve(cw,ch);
  if(target)target.use(cw,ch);else this.display();
  const layers={...u,farField:this.bg.tex,present:this.subject.tex,
    crop:[cw/this.w,ch/this.h,cw/this.w,ch/this.h],option:looks[i],floorColor:floors[i]};
  this.composite(layers);
  if(i===2&&this.drops)this.drops(s,layers);
  return u;
 }
 display(){
  const g=this.gpu.gl;
  g.bindFramebuffer(g.FRAMEBUFFER,null);
  g.viewport(0,0,g.canvas.width,g.canvas.height);
 }
 render(play,props,quality=1){
  const a=Math.floor(play),f=play-a,b=Math.min(6,a+1);
  let k=props.calm?(f<.5?0:1):smooth(.362,.638,f);
  if(k>0&&k<1){if(!this.prepared.has(a))k=1;else if(!this.prepared.has(b))k=0}
  this.rw=Math.max(1,Math.round(this.w*quality));
  this.rh=Math.max(1,Math.round(this.h*quality));
  // Software renderers spend most time on the per-pixel final pass.
  // Rasterize a smaller backbuffer while navigating, then draw the full
  // resolution frame when motion comes to rest. Hardware keeps a fixed one.
  if(this.gpu.software&&!this.gpu.full){
   const el=this.gpu.canvas;
   if(el.width!==this.rw||el.height!==this.rh){el.width=this.rw;el.height=this.rh}
  }
  if(k===0||k===1){
   const i=k===0?a:b;
   return this.scene(i,props.calm?0:play-i,props);
  }
  for(const p of this.pair)p.size(this.w,this.h);
  const u=this.scene(a,f,props,this.pair[0]);
  this.scene(b,f-1,props,this.pair[1]);
  this.display();
  this.cross({...u,first:this.pair[0].tex,second:this.pair[1].tex,mixInfo:[k,this.rw/this.w,this.rh/this.h,0]});
  return u;
 }
}
Object.assign(Void,{Gallery,pose,pigments});
})();
