/* One native scroll rail. Wheel and vertical touch scrolling always belong
 * to the browser. Objects only start handling a drag after a lateral move. */
(() => {
'use strict';
const {clamp,smooth,mix}=Void;
const $=(q,el=document)=>el.querySelector(q);
const all=(q,el=document)=>[...el.querySelectorAll(q)];
const root=document.documentElement;
const scene=$('#gallery'),rail=$('.rail'),screen=$('#surface'),still=$('#still'),route=$('#route');
const next=$('.next'),motion=$('#motion'),alert=$('#announcer');
const chapters=all('.room'),keys=chapters.map(room=>room.id),stations=all('.stops a');
const sections=chapters.map(room=>({
 node:room,bill:$('.billing',room),parts:all('.word g,.billing h2>*',room),
 tool:$('.instrument',room),cta:$('.actions,.connect,.invitation',room),place:$('.totem',room)
}));
const cut=matchMedia('(prefers-reduced-motion: reduce)'),contrast=matchMedia('(forced-colors: active)');
const pointer=matchMedia('(hover:hover) and (pointer:fine)');
const tones={winteri:'raspberry',headphones:'silver'};
const balm=['cocoa','peach','raspberry'];
const slider=$('#separate');
const cam={m:0,t:0,x:0,y:0,tubes:2,drags:Array(7).fill(0),tones,birth:0,ripple:[0,0,9,0],apart:null};
let w=0,h=0,unit=1,calm=false,manual=false,at=0,to=0,current=-1,frozen=false,scrolling=0;
let engine=null,ready=false,viewer,raf=0,measureID=0,previous=0,change=0,hover=[0,0];
let slide=null,gesture=null,release=null,forced=false;
let paintAgain=true,drawingAt=-2,paintTime=0,downsampled=false,park=0,direction=0,touching=false;
let loadLevel=1,slowTicks=0,stopped=false,finishUntil=-1;
let choice=2,draggingTube=false,readyIndex=-1,boot=0,fallbackURL='';
let revision=0,awaitingColor=false;
const stamp=()=>performance.now();
const sound=Void.sound({button:$('#sonic'),announce:text=>{alert.textContent=text}});
try{history.scrollRestoration='manual';manual=sessionStorage.getItem('void-gallery-still')==='1'}catch{}
function preference(){
 calm=manual||cut.matches||contrast.matches;
 cam.calm=calm;
 root.classList.toggle('calm',calm);
 motion.setAttribute('aria-pressed',String(calm));
 const text=calm?(cut.matches||contrast.matches?'Движение отключено системой':'Включить движение'):'Остановить движение';
 motion.title=text;motion.setAttribute('aria-label',text);
 motion.setAttribute('aria-disabled',String(cut.matches||contrast.matches));
}
function place(){
 const meter=document.createElement('div');
 meter.style.cssText='position:fixed;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
 document.body.append(meter);
 const svh=meter.offsetHeight||innerHeight;
 meter.remove();
 w=scene.clientWidth;h=scene.clientHeight;
 const portrait=1-smooth(.71,1.115,w/h);
 cam.m=portrait;
 cam.compact=(1-smooth(333,603,h))*(1-portrait);
 const inset=Math.max(0,h-route.getBoundingClientRect().bottom-.02*h);
 cam.short=portrait*(1-smooth(548,734,h-1.65*inset));
 unit=Math.round((calm?.92:mix(1.63,1.30,portrait))*svh);
 rail.style.height='calc(100vh + '+unit*6+'px)';
}
function measure(){
 measureID=0;
 if(frozen)return;
 const oldWidth=w,oldHeight=h;
 const fraction=at,oldUnit=unit;
 place();
 if(engine&&!forced&&(oldWidth!==w||oldHeight!==h)){
  try{engine.resize(w,h,Math.max(1.15,devicePixelRatio))}catch(e){degrade(e)}
 }
 // Browser chrome can change 100dvh without changing the scroll rail.
 // Preserve native inertia in that case, remapping only when the step changes.
 if(oldWidth&&oldUnit!==unit&&Math.abs(scrollY-fraction*unit)>1&&!slide){
  window.scrollTo({top:fraction*unit,behavior:'instant'});
 }
 jumpRead();
}
function resize(){
 if(frozen||measureID)return;
 measureID=requestAnimationFrame(measure);
}
function getPosition(){return clamp(scrollY/unit,0,6)}
function setTitle(i){
 if(current===i)return;
 const old=current;
 current=i;scene.dataset.room=String(i);
 const active=document.activeElement;
 if(old>=0&&chapters[old].contains(active))$('#open-index').focus({preventScroll:true});
 chapters.forEach((room,j)=>{
  room.inert=j!==i;
  if(j===i)room.removeAttribute('aria-hidden');else room.setAttribute('aria-hidden','true');
  if(j===i)stations[j].setAttribute('aria-current','location');else stations[j].removeAttribute('aria-current');
 });
 if(old!==-1)alert.textContent=i===0?'VOIDCODE. Вход':i===6?'Автор. Ильяс Шакиров':'Зал '+i+' из 5. '+chapters[i].dataset.label;
 const end=i===6;
 const id=end?0:i+1;
 next.href='#'+keys[id];$('span',next).textContent=end?'В начало':i===5?'Автор':'Далее';
 next.setAttribute('aria-label',end?'В начало':'Далее, '+chapters[id].dataset.label);
 $('svg',next).setAttribute('class','icon '+(end?'up':'down'));
}
function useStill(i){
 let variant='';
 if(i===2&&tones.winteri!=='raspberry')variant='-'+tones.winteri;
 if(i===3&&tones.headphones!=='silver')variant='-'+tones.headphones;
 if(i===5){
  const pos=Math.round((cam.apart??.34)*3);
  if(pos!==1)variant='-'+pos;
 }
 if(i===1||i===4){
  const turn=((Math.round(cam.drags[i]*3)%3)+3)%3;
  if(turn)variant='-v'+turn;
 }
 const path='art/still-'+i+variant+(w/h<.52?'-p':w/h<.67?'-s':w/h>1.82?'-x':'-w')+'.webp';
 if(fallbackURL!==path){
  fallbackURL=path;
  still.style.backgroundImage='url("'+Void.src(path)+'")';
 }
}
function layout(value){
 const now=Math.round(value);
 setTitle(now);
 if(!ready||forced)useStill(now);
 const r=calm?now:value;
 for(let i=0;i<sections.length;i++){
  const p=sections[i],q=r-i;
  const show=Math.abs(q)<.535;
  if(p.off===show||p.off==null){
   p.off=!show;p.node.style.visibility=show?'visible':'hidden';
  }
  if(!show)continue;
  const incoming=q<0,z=Math.abs(q),phase=calm?0:smooth(.112,.48,z);
  const out=i===0?smooth(.035,.316,z):smooth(.22,.476,z);
  const heading=incoming?1-smooth(.246,.466,z):1-out;
  const size=1+(incoming?-.095:.145)*phase;
  const shift=(incoming?1:-1)*phase*9.2;
  p.bill.style.opacity=heading;
  p.bill.style.transform='translate3d(0,'+shift+'vh,0) scale('+size+')';
  for(let j=0;j<p.parts.length;j++){
   const part=p.parts[j];
   const sign=j%2?1:-1;
   let a=i===0?smooth(.008+j*.003,.41,z):smooth(.15,.55,z);
   if(calm)a=0;
   const lift=i===0?sign*a*18:sign*a*53;
   part.style.transform='translate3d('+(j-(p.parts.length-1)*.5)*a*(i===0?5:21)+'%,'+lift+'%,0) rotate('+sign*(a*6)+'deg)';
  }
  const hide=i===0?smooth(.077,.236,z):smooth(.229,.417,z);
  for(const node of [p.tool,p.cta])if(node){
   node.style.opacity=1-hide;
   node.style.transform='translate3d(0,'+hide*(incoming?5.4:3.1)+'vh,0)';
   node.inert=hide>.93;
  }
  p.place.inert=hide>.97;
 }
 if(cam.apart===null)slider.value=String(Math.round(smooth(-.172,.274,value-5)*100));
 slider.style.setProperty('--pct',slider.value+'%');
 slider.setAttribute('aria-valuetext',Math.round(Number(slider.value))+' %');
 sound.position(value);
}
function degrade(err){
 revision++;
 if(err)console.warn('Gallery still mode',err?.message||err);
 forced=true;ready=false;downsampled=false;
 scene.classList.remove('ready');scene.classList.add('still');
 useStill(Math.max(0,current));
 for(const name of ['hertz','aura']){
  const p=$('#hint-'+name+' span');if(p)p.textContent='Смените ракурс';
 }
 slider.step='33.3333333333';
}
function wake(){
 paintAgain=true;
 if(!raf&&!frozen&&!document.hidden)raf=requestAnimationFrame(draw);
}
function jumpRead(){
 if(frozen)return;
 to=getPosition();
 if(calm)to=Math.round(to);
 at=to;layout(at);wake();
}
// Keep native inertia. Only finish a crossing if the visitor actually
// stopped in the short interval where both sets of controls are fading.
function rest(){
 clearTimeout(park);park=0;
 const crossing=p=>p%1>(p<1?.105:.227)&&p%1<.773;
 if(calm||slide||touching||frozen||!crossing(getPosition()))return;
 park=setTimeout(()=>{
  park=0;
  const pos=getPosition(),k=pos%1;
  if(frozen||calm||slide||touching||gesture||!crossing(pos))return;
  const forward=direction>0||(direction===0&&k>=.5);
  navigate(Math.floor(pos)+(forward?1:0));
 },230);
}
function readScroll(){
 if(frozen)return;
 scrolling=stamp();
 const pos=getPosition();
 if(Math.abs(pos-to)>.0005)direction=Math.sign(pos-to);
 to=calm?Math.round(pos):pos;
 rest();wake();
}
function request(i){
 if(!engine||i<0||i>6||forced)return;
 if(engine.props.has(i))return;
 const run=revision;
 engine.prepare(i).then(()=>{
  if(ready&&run===revision)engine.retain(current);
 }).catch(e=>{
  if(run!==revision)return;
  if(i===current)degrade(e);else console.warn('Room '+i,e?.message);
 });
}
function warm(i){
 if(readyIndex===i)return;
 readyIndex=i;
 if(ready&&!forced)engine.retain(i);
 request(i);
 const prepare=()=>{if(current===i){request(i+1);request(i-1)}};
 if('requestIdleCallback' in window)requestIdleCallback(prepare,{timeout:420});
 else setTimeout(prepare,140);
}
function draw(time){
 raf=0;
 if(document.hidden||frozen)return;
 const dt=clamp((time-previous)*.001,.001,.079);
 const should=paintAgain;
 paintAgain=false;previous=time;
 const full=engine?.gpu.full,cpu=engine?.gpu.software&&!full;
 if(slide){
  const k=clamp((time-slide.born)/slide.life);
  const f=k*k*(3-2*k);
  to=mix(slide.a,slide.b,f);
  window.scrollTo({top:Math.round(unit*to),behavior:'instant'});
  if(k===1){const end=slide.b;slide=null;to=end}
 }
 const delta=to-at;
 if(calm||cpu||slide||Math.abs(delta)<.00025||Math.abs(delta)>1.65)at=to;
 else at+=delta*(1-Math.exp(-dt*24));
 if(drawingAt!==at||should){
  layout(at);drawingAt=at;warm(current);
 }
 const near=Math.floor(at),f=at-near;
 if(f>=.19)request(near+1);
 if(f<=.81)request(near);
 let moving=Math.abs(at-to)>.00025||time-scrolling<160||slide||gesture?.moving||touching||park;
 if(!cpu&&!full&&!calm&&ready&&dt>.057&&!should){
  slowTicks+=1;
  if(slowTicks>=6){
   loadLevel=Math.max(.56,loadLevel*.83);slowTicks=0;
   if(loadLevel<.57)stopped=true;
  }
 }else if(dt<.032)slowTicks=Math.max(0,slowTicks-1);
 if(calm){cam.x=cam.y=0;cam.t=0;cam.birth=2;if(!draggingTube)cam.tubes=choice}
 else{
  const k=1-Math.exp(-dt*6.7);
  cam.x+=(hover[0]-cam.x)*k;cam.y+=(hover[1]-cam.y)*k;
  if(forced&&!draggingTube)cam.tubes=choice;
  if(!draggingTube)cam.tubes+=(choice-cam.tubes)*(1-Math.exp(-dt*9.6));
  if(!draggingTube&&Math.abs(cam.tubes-choice)<.001)cam.tubes=choice;
  if(current===2&&Math.abs(cam.tubes-choice)>.001)moving=true;
  if(!cpu&&cam.birth<1.6){cam.birth=Math.min(1.6,(time-boot)*.001);moving=true}
  else if(cpu)cam.birth=2;
  cam.t+=dt;
  if(current===3&&cam.t<finishUntil)moving=true;
  if(release&&!gesture){
   cam.drags[release.i]+=release.speed*dt;
   release.speed*=Math.exp(-dt*4.52);
   if(Math.abs(release.speed)<.002||current!==release.i)release=null;
   else moving=true;
  }
  if(cam.ripple[2]<2)cam.ripple[2]+=dt;
  if(Math.abs(hover[0]-cam.x)+Math.abs(hover[1]-cam.y)>.002)moving=true;
 }
 if(engine&&ready&&!forced){
  const transit=f>.36&&f<.64;
  let quality=1;
  if(cpu&&moving&&!calm)quality=clamp(Math.sqrt((transit?54000:113000)/(engine.w*engine.h)),.205,.83);
  else if(!full&&!cpu&&!calm){
   if(moving)quality=clamp(Math.sqrt((transit?795000:1280000)/(engine.w*engine.h))*loadLevel,.42,1);
   else if(!stopped)quality=loadLevel;
  }
  const due=time-paintTime;
  const wait=calm||cpu||full?0:moving?0:1000/33;
  if(due>=wait||should||downsampled&&!moving){
   try{
    if(!engine.prepared.has(current)){
     useStill(current);scene.classList.remove('ready');
    }else{
     engine.render(at,cam,quality);
     scene.classList.add('ready');
    }
    downsampled=quality<1&&moving;paintTime=time;
   }catch(e){degrade(e)}
  }
 }
 if(!calm&&(moving||(!cpu&&!stopped&&ready&&!forced)||downsampled))raf=requestAnimationFrame(draw);
}
function navigate(i,animate=true){
 clearTimeout(park);park=0;
 if(!Number.isInteger(i)||i<0||i>6||frozen)return;
 request(i);
 if(!animate||calm||Math.abs(at-i)<.018||Math.abs(i-at)>1.37){
  slide=null;to=i;
  window.scrollTo({top:unit*i,behavior:'instant'});
  jumpRead();
 }else{
  slide={a:at,b:i,born:stamp(),life:340+Math.abs(at-i)*815};
  wake();
 }
}
function color(id,value,external=false){
 if(!value)return tones[id];
 const page=document.getElementById(id);
 const choices=all('[data-tone]',page);
 const n=choices.findIndex(b=>b.dataset.tone===value);if(n<0)return false;
 if(id==='headphones'&&tones[id]!==value&&!calm&&!forced)finishUntil=cam.t+.44;
 tones[id]=value;
 choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===n)));
 $('.palette span',page).textContent=choices[n].getAttribute('aria-label');
 if(id==='winteri'){
  choice=n+3*Math.round((cam.tubes-n)/3);
  if(calm)cam.tubes=choice;
 }
 if(!external)viewer?.setColor(id,value);
 wake();return true;
}
function freeze(flag){
 frozen=flag;
 sound.silence(flag||document.hidden);
 if(flag){
  slide=null;cancelAnimationFrame(raf);raf=0;
 }else{
  previous=stamp();measure();wake();
 }
}
function clear(){
 clearTimeout(park);park=0;touching=false;slide=null;gesture=null;release=null;draggingTube=false;
 scene.classList.remove('turning');
}
function manipulate(i,n){
 if(i===2){
  const v=(Math.round(cam.tubes)+n+300)%3;
  color('winteri',balm[v]);
 }else if(i===3&&(calm||forced)){
  const palette=all('#headphones .swatch'),j=palette.findIndex(el=>el.getAttribute('aria-pressed')==='true');
  color('headphones',palette[(j+n+4)%4].dataset.tone);
 }else if(i===5){
  cam.apart=clamp(Number(slider.value)/100+n*(forced?1/3:.2));
  slider.value=String(Math.round(cam.apart*100));
 }else cam.drags[i]+=n*(forced?1/3:.07);
 wake();
}
for(const [i,p] of sections.entries()){
 const area=p.place;
 let killClick=false;
 area.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||frozen)return;
  killClick=false;slide=null;release=null;
  gesture={id:e.pointerId,i,x:e.clientX,y:e.clientY,last:e.clientX,time:e.timeStamp,speed:0,
   turn:cam.drags[i],initial:cam.tubes,open:Number(slider.value)/100,apart:cam.apart,moving:false};
  area.setPointerCapture?.(e.pointerId);
 });
 area.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId||i!==gesture.i)return;
  const d=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(!gesture.moving&&(Math.abs(d)<6||Math.abs(d)<Math.abs(dy)*1.1))return;
  gesture.moving=true;killClick=true;scene.classList.add('turning');
  const scale=Math.min(w*.71,h*.54),delta=d/scale;
  const velocity=(e.clientX-gesture.last)*1000/Math.max(1,e.timeStamp-gesture.time)/scale;
  gesture.speed=mix(gesture.speed,clamp(velocity,-2.16,2.16),.48);
  gesture.last=e.clientX;gesture.time=e.timeStamp;
  if(i===2){draggingTube=true;cam.tubes=gesture.initial+delta*1.53}
  else if(i===5){
    cam.apart=clamp(gesture.open+delta*1.33);slider.value=String(Math.round(cam.apart*100));
  }else cam.drags[i]=gesture.turn+delta*(i===1?-1:.72);
  wake();
 });
 function finish(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  const drag=gesture;gesture=null;
  scene.classList.remove('turning');
  if(drag.moving&&e.type==='pointercancel'){
   // The browser took over for vertical scrolling or a pinch gesture.
   cam.drags[i]=drag.turn;cam.tubes=drag.initial;draggingTube=false;
   if(i===5){cam.apart=drag.apart;slider.value=String(drag.open*100)}
  }else if(drag.moving){
   if(i===2){
    draggingTube=false;
    const step=cam.tubes-drag.initial;
    const select=Math.abs(step)>.19&&Math.abs(step)<.5?Math.round(drag.initial)+Math.sign(step):Math.round(cam.tubes);
    color('winteri',balm[((select%3)+3)%3]);
   }else if(i===3&&forced){
    manipulate(3,cam.drags[i]>drag.turn?1:-1);
   }else if(!calm&&!forced&&e.type==='pointerup'&&e.timeStamp-drag.time<100&&[0,1,3,4,6].includes(i)){
    release={i,speed:drag.speed*(i===1?-.61:.44)};
   }
  }
  wake();
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(evt,finish);
 area.addEventListener('click',e=>{
  if(killClick&&e.detail!==0){e.stopImmediatePropagation();e.preventDefault();killClick=false;return}
  if(i===0)navigate(1);
  else if(i===6)navigate(0);
 },true);
}
scene.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||calm)return;
 const p=Void.pose(current,at-current,{...cam,aspect:w/h});
 cam.ripple=[(e.clientX-w*.5)/h-p.point[0],clamp(1-e.clientY/h-p.eye[2],-.29,.12),0,1];
 wake();
},{passive:true});
scene.addEventListener('pointermove',e=>{
 if(calm||e.pointerType!=='mouse'||!pointer.matches||frozen)return;
 hover=[2*e.clientX/w-1,1-2*e.clientY/h];wake();
},{passive:true});
scene.addEventListener('pointerleave',()=>{hover=[0,0];wake()});
for(const btn of all('[data-tone]'))btn.addEventListener('click',()=>color(btn.closest('.room').id,btn.dataset.tone));
slider.addEventListener('input',()=>{cam.apart=Number(slider.value)/100;wake()});
function changeMotion(){
 clear();const keep=current;
 preference();place();cam.x=cam.y=0;hover=[0,0];
 navigate(keep,false);wake();
}
motion.addEventListener('click',()=>{
 if(cut.matches||contrast.matches){
  alert.textContent='Движение уже отключено в системных настройках.';return;
 }
 manual=!manual;
 try{sessionStorage.setItem('void-gallery-still',manual?'1':'0')}catch{}
 changeMotion();
 alert.textContent=calm?'Движение остановлено':'Движение включено';
});
for(const mq of [cut,contrast])mq.addEventListener?.('change',changeMotion);
for(const a of all('a[href^="#"]')){
 a.addEventListener('click',e=>{
  if(e.defaultPrevented||e.metaKey||e.shiftKey||e.ctrlKey||e.altKey||e.button!==0)return;
  const i=keys.indexOf(a.getAttribute('href').slice(1));if(i<0)return;
  e.preventDefault();
  const menu=$('#index').open;
  if(menu)viewer.hideIndex();
  navigate(i,!menu);
  if(e.detail===0&&(a.classList.contains('skip')||menu)){
   navigate(i,false);$('.primary',chapters[i])?.focus({preventScroll:true});
  }
 });
}
window.addEventListener('pointerdown',()=>root.classList.remove('key-nav'),{capture:true,passive:true});
window.addEventListener('keydown',e=>{
 if(e.key==='Tab'||e.key==='Enter'||e.key===' ')root.classList.add('key-nav');
 if(frozen||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select'))return;
 const k=e.key,back=k==='ArrowUp'||k==='PageUp'||(k===' '&&e.shiftKey);
 if((k==='ArrowLeft'||k==='ArrowRight')&&e.target.closest('.work')){
  e.preventDefault();manipulate(current,k==='ArrowLeft'?-1:1);return;
 }
 if(k===' '&&e.target.closest('button,a'))return;
 if(['ArrowDown','ArrowUp','PageDown','PageUp',' ','Home','End'].includes(k)){
  e.preventDefault();if(e.repeat)return;
  const i=slide?.b??Math.round(at);
  navigate(k==='Home'?0:k==='End'?6:clamp(i+(back?-1:1),0,6));
 }
});
window.addEventListener('wheel',()=>{slide=null;rest()},{passive:true});
window.addEventListener('touchstart',()=>{touching=true;slide=null;clearTimeout(park);park=0},{passive:true});
for(const type of ['touchend','touchcancel'])window.addEventListener(type,e=>{
 touching=e.touches.length>0;
 if(!touching)rest();
},{passive:true});
window.addEventListener('scroll',readScroll,{passive:true});
window.addEventListener('resize',resize,{passive:true});
if('ResizeObserver' in window)new ResizeObserver(resize).observe(scene);
window.addEventListener('pageshow',resize);
document.addEventListener('visibilitychange',()=>{
 sound.silence(document.hidden||frozen);
 if(!document.hidden){previous=stamp();wake()}
});
// Preserve the normalized scroll position when a phone is rotated with a
// dialog open. The old pixel offset may refer to a different exhibit.
viewer=Void.viewer({
 freeze,current:()=>current,clear,calm:()=>calm,color:(key,value)=>color(key,value,true),
 position:()=>at,
 restore(value){
  const y=Math.round(value*unit);
  if(Math.abs(scrollY-y)>1){window.scrollTo({top:y,behavior:'instant'});jumpRead()}
 }
});
preference();place();
const initial=Math.max(0,keys.indexOf(location.hash.slice(1)));
navigate(initial,false);
const restart=async()=>{
 if(contrast.matches){awaitingColor=true;return degrade()}
 awaitingColor=false;
 const run=++revision;
 try{
  const fresh=engine=new Void.Gallery(screen,wake);
  fresh.resize(w,h,Math.max(1.12,devicePixelRatio));
  await fresh.mount();
  if(run!==revision)return;
  await fresh.prepare(current);
  if(run!==revision)return;
  if(fresh.size.w!==w||fresh.size.h!==h)fresh.resize(w,h,Math.max(1.12,devicePixelRatio));
  boot=stamp();cam.birth=(engine.gpu.software&&!engine.gpu.full)||calm?2:0;
  ready=true;readyIndex=-1;forced=false;scene.classList.remove('still');
  slider.step='1';
  $('#hint-hertz span').textContent='Крутите пластинку';
  $('#hint-aura span').textContent='Поверните макет';
  warm(current);wake();
 }catch(e){if(run===revision)degrade(e)}
};
contrast.addEventListener?.('change',()=>{if(awaitingColor&&!contrast.matches)restart()});
screen.addEventListener('webglcontextlost',e=>{e.preventDefault();degrade()});
screen.addEventListener('webglcontextrestored',restart);
restart();
})();
