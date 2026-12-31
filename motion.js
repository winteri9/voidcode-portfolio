/* VOIDCODE. Unit 1 = one stable viewport. The document owns touch, keyboard
   and wheel input. Graphics are projections of a single reversible playhead. */
(()=>{
'use strict';
const $=(q,r=document)=>r.querySelector(q), all=(q,r=document)=>[...r.querySelectorAll(q)];
const root=document.documentElement, stage=$('#stage'), home=$('#home'), about=$('#about');
const caption=$('.intro-desc'),begin=$('#begin'),words=all('.intro h1 .line');
const mast=$('.mast'),hud=$('.hud'),next=$('#next'),rewind=$('#rewind');
const scrub=$('#scrub'),counter=$('#current'),ticks=$('.ticks'),toggle=$('#reduce');
const cases=all('.case').map((el,i)=>({
 el,i,id:el.id,copy:$('.caption',el),title:$('h2',el),lines:all('h2 b',el),
 premise:$('.premise',el),detail:$('.detail',el),
 kind:$('.case-kind',el),info:$('.info',el),links:$('.links',el),feature:$('.feature',el),
 shape:$('.feature>div',el),img:$('.device',el),tone:$('.tint[aria-pressed=true]',el)?.dataset.tone
}));
for(const p of cases){
 p.reading=p.premise.textContent;
 p.stageText=p.detail.textContent;
 p.drag=window.vcManipulate(p,()=>window.vcScene?.redraw());
}
const pages=[home,...cases.map(p=>p.el),about], menuLinks=all('.rows a');
const meta=$('meta[name=theme-color]');
const surface=['#f6f5f1','#151618','#f6e4d6','#e2e8ef','#f5f0e7','#191410','#f6f5f1'];
const ink=['#141414','#fafaf7','#441e1a','#132032','#422b25','#fff6e7','#141414'];
const reduce=matchMedia('(prefers-reduced-motion:reduce)'),forced=matchMedia('(forced-colors:active)');
const rotor=window.createRotor($('#gl'),$('.rotor')),objects=window.vcObjects;
const ruler=document.createElement('div');
ruler.style.cssText='position:absolute;width:0;height:100svh;left:0;top:0;visibility:hidden;overflow:hidden';
document.body.append(ruler);
const lead=1.5,span=2.45,cut=.82,max=lead+span*5;
const stops=[0,...cases.map(p=>lead+p.i*span+(p.i===4?.40:.11)),max];
const clamp=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,t)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const px=n=>n.toFixed(3)+'px';
const tr=(x=0,y=0)=>'translate3d('+px(x)+','+px(y)+',0)';
const scale=k=>' scale('+k.toFixed(5)+')';
const transform=(el,t)=>{if(el.style.transform!==t)el.style.transform=t};
const alpha=(el,x)=>{const v=String(+clamp(x).toFixed(4));if(el.style.opacity!==v)el.style.opacity=v};
const show=(el,v)=>{const s=v?'visible':'hidden';if(el.style.visibility!==s)el.style.visibility=s};
let w,h,sv,unit=1,portrait=false,still=false,frame=0,active=-1,pos=0,barHeight;
let baseX,baseY,baseSize,manual=false,frozen=false,lastScroll=0,lastFrame=0,settle=0;
let live=null;
const inactive=new Map();
// Release large multisample buffers after leaving a chapter. Shader programs,
// textures and buffers stay resident so the reverse pass can draw instantly.
function trim(){
 const candidates=[document.getElementById('gl'), ...stage.querySelectorAll('.feature canvas,.monolith canvas')];
 for(const canvas of candidates){
  const section=canvas.closest('.intro,.case,.outro'),panel=canvas.closest('.feature');
  const off=canvas.hidden||section.style.visibility==='hidden'||panel?.style.visibility==='hidden';
  if(off&&canvas.width>8&&!inactive.has(canvas)){
   const timeout=setTimeout(()=>{
    inactive.delete(canvas);
    if(!canvas.isConnected||still)return;
    const owner=canvas.closest('.intro,.case,.outro'),shape=canvas.closest('.feature');
    if(canvas.hidden||owner?.style.visibility==='hidden'||shape?.style.visibility==='hidden')
     canvas.width=canvas.height=1;
   },1650);
   inactive.set(canvas,timeout);
  }else if(!off&&inactive.has(canvas)){clearTimeout(inactive.get(canvas));inactive.delete(canvas)}
 }
}
let memoryState='';
try{manual=sessionStorage.getItem('vc-calm')==='1'}catch{}
for(let n=0;n<stops.length;n++){
 const count=n===stops.length-1?1:6;
 for(let j=0;j<count;j++){
  const mark=document.createElement('i');if(!j)mark.className='stop';
  mark.style.left=mix(stops[n],stops[n+1]??max,j/count)/max*100+'%';
  ticks.append(mark);
 }
}
function setCurrent(index){
 if(active===index)return;
 const prior=document.activeElement;
 active=index;
 for(const [i,page] of pages.entries())page.inert=!still&&index!==i;
 if(!still&&prior!==document.body&&pages.some((p,i)=>i!==active&&p.contains(prior)))
   $('.mast .index-open').focus({preventScroll:true});
 menuLinks.forEach((a,i)=>{
  if(active===i+1)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 });
 counter.textContent=String(Math.min(5,index)).padStart(2,'0');
 next.hidden=index===0||index===6;rewind.hidden=index!==6;
 if(!next.hidden){
   const title=pages[index+1].dataset.name||'Об авторе';
   $('span',next).textContent=title;
   next.setAttribute('aria-label','Далее, '+title);
 }
 scrub.setAttribute('aria-valuetext',pages[index].dataset.name||(index?'Об авторе':'Начало'));
 root.style.setProperty('--ui',ink[index]);
 meta.content=still?surface[0]:surface[index];
}
function first(u){
 const t=clamp(u/lead);
 if(t>=.955){show(home,false);rotor.hide();return}
 show(home,true);
 const release=ease(0,.34,t),move=ease(.02,.55,t);
 const x=mix(baseX,w*.50,move),y=mix(baseY,h*.5,move);
 const lens=clamp((t-.26)/.68);
 const size=baseSize*(1+.13*ease(0,.55,t))+Math.pow(lens,3.35)*Math.hypot(w,h)*3.26;
 const hole=size*.29*ease(.27,.455,t);
 home.style.setProperty('--hole',hole>0?'radial-gradient(circle at '+px(x)+' '+px(y)+',transparent '+px(hole)+',black '+px(hole+1)+')':'none');
 for(let i=0;i<words.length;i++){
   const d=i===0?-1:1;
   transform(words[i],portrait?tr(0,d*h*.345*release):tr(d*w*.355*release,0));
   alpha(words[i],1-ease(.055,portrait?.225:.295,t));
 }
 const a=ease(0,.15,t);
 for(const el of [caption,begin]){transform(el,tr(0,a*h*.055));alpha(el,1-a)}
 rotor.draw(w,h,x,y,size,t,portrait?-78*(1-ease(.055,.6,t)):0);
}
let copyFrame=0;
function instructions(p,enabled){
 if(p.enabled===enabled)return;
 p.enabled=enabled;
 const phrase=enabled?p.premise.dataset.gesture:p.reading;
 const detail=enabled?p.stageText:(p.detail.dataset.static||p.stageText);
 const reflow=phrase!==p.premise.textContent;
 if(reflow)p.premise.textContent=phrase;
 if(p.detail.textContent!==detail)p.detail.textContent=detail;
 // A line break may alter the room available to the model on a phone.
 if(reflow&&portrait&&!copyFrame&&!still)copyFrame=requestAnimationFrame(()=>{
  copyFrame=0;if(!frozen&&!still)measure();
 });
}
function resetText(p){
 p.detailed=null;
 for(const word of [p.premise,p.detail])word.removeAttribute('style');
 p.premise.removeAttribute('aria-hidden');p.detail.setAttribute('aria-hidden','true');
}
function poseType(p,local,open,leave){
 const entrance=ease(p.i===0?-.295:-.58,.003,local);
 const tight=(portrait?1:1-.27*open);
 const dy=portrait?0:(1-tight)*p.titleH*.47;
 const sy=leave*h*(portrait?-.085:-.16);
 const dz=portrait?0:-.026*w*leave;
 transform(p.title,tr(dz,sy)+scale(tight*(1-.08*leave)));
 for(let i=0;i<2;i++){
  const part=ease((p.i===0?-.36:-.62)+i*.057,-.054+i*.049,local);
  transform(p.lines[i],tr(0,(1-part)*p.lineH*(portrait?.28:1.14)));
 }
 const dir=(1-entrance)*h*(portrait?.007:.039)+sy;
 transform(p.kind,tr(dz,dir+dy));
 transform(p.info,tr(dz,dir-dy+(portrait?open*h*.036:0)));
 transform(p.links,tr(dz,dir-dy));
 for(const el of [p.kind,p.title,p.info,p.links])alpha(el,entrance*(1-ease(.03,portrait?.465:.86,leave)));
 if(!portrait&&w>=980&&h>550){
   // One thought for the physical object and one for its working site.
   const first=1-ease(.20,.48,open),second=ease(.5,.79,open);
   alpha(p.premise,first);alpha(p.detail,second);
   transform(p.premise,tr(0,(first-1)*12));
   transform(p.detail,tr(0,(1-second)*12));
   const detail=open>.49;
   if(p.detailed!==detail){
    p.detailed=detail;
    p.premise.setAttribute('aria-hidden',String(detail));
    p.detail.setAttribute('aria-hidden',String(!detail));
   }
 }else if(p.detailed!==null)resetText(p);
 if(portrait){
   alpha(p.info,entrance*(1-ease(.02,.49,open))*(1-ease(.02,.47,leave)));
   p.info.inert=open>.38;
 }else p.info.inert=false;
}
function chapter(p,local){
 const arrive=p.i===0?ease(-1.18,-.03,local):ease(-cut,0,local),leave=ease(span-cut,span,local);
 const visible=local<(span-.001)&&local>(p.i?-cut:-1.145);
 show(p.el,visible);if(!visible){show(p.feature,false);if(p.shown)p.drag.refresh(false,false,true);p.shown=false;return}
 p.shown=true;
 const q=1-arrive;
 const aim=ease(p.i===4?.69:.56,1.35,local);
 const open=aim*(window.vcViewer?.exposure(p.id)??0);
 transform(p.el,p.i===0?'none':tr(0,(h+1)*q));
 p.el.classList.toggle('incoming',p.i!==0&&q>.001);
 poseType(p,local,open,leave);
 const k=p.i===0?ease(-.848,-.132,local):arrive;
 const phi=1-k;
 const out=ease(0,1,open);
 const seen=out<1&&leave<.73;
 show(p.feature,seen);
 if(seen){
   let x,y,s;
   if(p.i===0){
    x=(w*.5-p.cx)*phi;
    y=(h*.5-p.cy)*phi;
    s=mix(1,Math.max(w,h)*1.52/p.size,phi);
   }else{
    x=(portrait?0:w*.027)*phi;
    y=h*(portrait?.033:-.083)*phi;
    s=1+phi*(portrait?.048:[0,.16,.39,.08,.12][p.i]);
   }
   // Keep the two ear cups legible while the embedded renderer starts.
   // Finish the side turn in sync with the aperture, even on a cold load.
   const time=Math.min(local,p.i===2?.528+.284*open:p.i===4?.895:.81);
   const focus=1+.021*Math.sin(time*2.1);
   // Keep the sound label centred under the iris. Each following work
   // moves around its own physical axis as the page behind it is exposed.
   const slide=[0,.115,-.035,.036,.055][p.i];
   const lift=[0,-.105,.047,.054,-.031][p.i];
   transform(p.shape,tr(x+out*w*slide,y+h*lift*out)+scale(s*focus*(1-[.32,.18,.20,.24,.19][p.i]*out)));
   alpha(p.feature,(1-ease(.17,.94,open))*(1-ease(.18,.69,leave)));
   objects.feature(p,time,false);
   instructions(p,p.i===0||!!p.shape.querySelector('canvas:not([hidden])'));
 }
 if(portrait)p.el.style.setProperty('--grip-h',px(mix(p.grip,p.maxGrip,ease(.16,.68,open))));
 p.drag.refresh(seen&&open<.22&&local>-.12,true,open>.98);
 if(local>=(p.i===4?.458:.202)&&local<span-.02&&leave<.956){
   live={id:p.id,tone:p.tone,open,aim,leave,local,portrait,w,h,barHeight,shape:p,span};
 }
}
function compose(u){
 pos=u;live=null;
 if(u>2.85&&u<13.7)window.vcGPU.geometry('objects');
 if(u>5.67&&u<12.8)window.vcGPU.geometry('plan');
 if(u>3.8&&u<7.8)objects.warm('headphones');
 if(u>8.85&&u<12.7)objects.warm('machine');
 first(u);
 for(const p of cases)chapter(p,u-lead-p.i*span);
 const ending=ease(max-cut,max,u);
 show(about,ending>0);
 if(ending>0){
   transform(about,tr(0,(1-ending)*(h+1)));objects.contact(ending);
   transform($('.outro-copy'),tr(0,h*.06*(1-ending)));
   alpha($('.outro-copy'),ease(.22,.85,ending));
 }
 const k=u<lead-.31?0:Math.min(6,Math.floor((u-lead+.398)/span)+1);
 setCurrent(k);
 const phase=u<lead?0:((u-lead)%span);
 const crossing=u>.63&&u<1.27;
 const hand=ease(span-cut,span,phase);
 const raised=crossing||(phase>span-cut+.118&&phase<span-.065);
 mast.classList.toggle('transit',raised);
 hud.classList.toggle('transit',crossing||(phase>span-cut&&phase<span-.065));
 // Leave room for the moving type as it crosses the navigation rails.
 mast.style.opacity=String(1-.96*ease(.64,.91,u)*(1-ease(1.16,1.38,u))-.95*ease(.39,.74,hand)*(1-ease(.94,1,hand)));
 hud.style.opacity=String(1-.94*ease(.59,.81,u)*(1-ease(1.18,1.35,u))-.98*ease(.015,.14,hand)*(1-ease(.86,.992,hand)));
 ticks.style.setProperty('--read',String(100*u/max)+'%');
 if(!scrub.matches(':active'))scrub.value=String(Math.round(u/max*10000));
 window.vcViewer?.preview(live);
 const key=String(k)+':'+String(u<lead*.955)+':'+String(live?.open>=.98)+':'+String(ending>0);
 if(memoryState!==key){memoryState=key;trim()}
}
function targetPosition(){return max*clamp(scrollY/(unit*max))}
function drawImmediate(){
 if(still){
  let k=0;
  pages.forEach((p,i)=>{if(p.getBoundingClientRect().top<=h*.48)k=i});
  setCurrent(k);return;
 }
 compose(targetPosition());
}
function tick(now){
 frame=0;
 if(frozen)return;
 if(still){drawImmediate();return}
 const goal=targetPosition();
 if(Math.abs(goal-pos)<.001/unit){lastFrame=0;return}
 const dt=Math.max(1,Math.min(60,lastFrame?now-lastFrame:16.67));
 lastFrame=now;
 const d=goal-pos;
 if(Math.abs(d)>.002&&Math.abs(d)<.60&&now-lastScroll<110){
   window.vcGPU.busy=true;
   clearTimeout(settle);
   settle=setTimeout(()=>{
    if(!window.vcGPU.busy)return;
    window.vcGPU.busy=false;
    if(!still&&!frozen)drawImmediate();
   },155);
 }
 const exact=scrub.matches(':active')||Math.abs(d)<.45/unit||Math.abs(d)>.53||now-lastScroll>120;
 const fraction=1-Math.exp(-dt/39);
 compose(exact?goal:pos+d*fraction);
 if(!exact)request();else lastFrame=0;
}
function request(){if(!frame&&!frozen)frame=requestAnimationFrame(tick)}
function measure(keep=false){
 const old=pos,oldW=w,oldHeight=sv;
 w=stage.clientWidth;h=still?innerHeight:stage.clientHeight;sv=Math.round(ruler.getBoundingClientRect().height)||h;
 unit=Math.max(sv,Math.round(w*.38));
 portrait=matchMedia('(max-aspect-ratio:1/1)').matches;
 barHeight=parseFloat(getComputedStyle($('.viewer-bar')).height)||56;
 if(!still)document.body.style.height=Math.round(max*unit+innerHeight)+'px';
 baseSize=Math.min(w*.54,h*.855);baseX=w*.476;baseY=h*.5;
 if(portrait){baseSize=Math.min(w*1.055,h*.553);baseX=w*.5;baseY=h*.432}
 for(const p of cases){
   p.titleH=p.title.offsetHeight;p.lineH=p.lines[0].offsetHeight;
   p.size=p.feature.offsetWidth;
   if(portrait){
    const above=p.title.offsetTop+p.titleH;
    p.room=p.links.offsetTop-above-Math.max(32,h*.046);
    p.frameY=above+(p.links.offsetTop-above)*.5;
    p.el.style.setProperty('--grip-y',px(above+4));
    p.maxGrip=Math.max(0,p.links.offsetTop-above-8);
    const bottom=p.info.offsetTop-($('.palette',p.info)?$('.palette',p.info).offsetHeight+8:0);
    const room=Math.max(0,bottom-above);
    p.grip=Math.max(0,room-8);
    p.size=Math.min(w*(p.id==='hertz'?.926:p.id==='aura'?.94:.98),room*(p.id==='hertz'?.93:1.04));
    p.feature.style.width=px(p.size);
    p.feature.style.top=px(above+room*.50);
   }else{
    p.feature.style.width=p.feature.style.top='';
    p.size=p.feature.offsetWidth;
   }
   p.cx=p.feature.offsetLeft;p.cy=p.feature.offsetTop;
 }
 // On mobile, showing the browser controls changes dvh while svh and
 // the scroll distance stay put. Don't fight the live vertical gesture.
 if(keep&&!still&&(oldW!==w||oldHeight!==sv))window.scrollTo({top:Math.round(old*unit),behavior:'instant'});
 drawImmediate();
 if(still){
  for(const p of cases)objects.feature(p,.12,true);
  objects.contact(1);
 }
}
function seek(u){
 if(!Number.isFinite(u)||still||frozen)return;
 window.vcGPU.busy=false;
 const y=Math.round(max*unit*clamp(u/max));
 window.scrollTo({top:y,behavior:'instant'});
 drawImmediate();
}
function move(index,smooth=true,focus=false){
 const k=Math.max(0,Math.min(index,6));
 window.vcGPU.busy=false;
 const top=still?Math.max(0,scrollY+pages[k].getBoundingClientRect().top):Math.round(stops[k]*unit);
 const nearby=Math.abs(top-scrollY)<unit*2.86;
 const glide=smooth&&!still&&nearby;
 if(smooth&&!still&&!nearby&&stage.animate)stage.animate([{opacity:.52},{opacity:1}],{duration:360,easing:'ease-out'});
 window.scrollTo({top,behavior:glide?'smooth':'instant'});
 if(!glide)drawImmediate();
 if(focus){
   const reach=()=>{
    if(!still&&Math.abs(scrollY-top)>4)return;
    drawImmediate();const dest=pages[k];dest.tabIndex=-1;dest.focus({preventScroll:true});
   };
   if(!glide||Math.abs(scrollY-top)<2)reach();else window.addEventListener('scrollend',reach,{once:true});
 }
}
function hashIndex(){return Math.max(0,pages.findIndex(el=>'#'+el.id===location.hash))}
function setup(restore){
 const k=active;
 const limited=reduce.matches||forced.matches;
 still=manual||limited||innerHeight<316||innerWidth<300;
 if(toggle.checked===still)toggle.checked=!still;toggle.toggleAttribute('disabled',limited||innerHeight<316||innerWidth<300);
 root.classList.toggle('cinema',!still);
 for(const node of all('#stage, #stage *:not(.tint), .mast, .hud')){
   if(node.hasAttribute('style'))node.removeAttribute('style');
 }
 for(const p of cases){p.drag.refresh(false,false,true);resetText(p);if(still)instructions(p,false)}
 memoryState='';
 for(const p of pages)p.inert=false;for(const p of cases)p.info.inert=false;
 $('.mast').classList.remove('transit');hud.classList.remove('transit');
 if(still){
  window.vcViewer?.preview(null);
  document.body.style.height='';rotor.hide();$('.rotor').hidden=false;
 }else if('requestIdleCallback'in window)requestIdleCallback(()=>{if(!still)rotor.prepare()},{timeout:800});
 active=-1;
 measure();
 if(restore&&k>=0)move(k,false);
}
toggle.addEventListener('change',()=>{
 manual=!toggle.checked;
 try{sessionStorage.setItem('vc-calm',manual?'1':'0')}catch{}
 setup(true);
});
for(const media of [reduce,forced])media.addEventListener('change',()=>setup(true));
window.addEventListener('scroll',()=>{lastScroll=performance.now();request()},{passive:true});
window.addEventListener('resize',()=>{
 if(root.classList.contains('dialog-lock'))return;
 const isSmall=innerHeight<316||innerWidth<300;
 if(isSmall!==still&&!(reduce.matches||manual||forced.matches))setup(true);else measure(!still);
},{passive:true});
window.addEventListener('pageshow',()=>{if(!scrollY&&hashIndex())move(hashIndex(),false);else drawImmediate()});
window.addEventListener('hashchange',()=>move(hashIndex(),false));
next.addEventListener('click',e=>move(active+1,true,!e.detail));
scrub.addEventListener('input',()=>{
 seek(+scrub.value*max/10000);
});
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||frozen||still)return;
 const range=e.target===scrub;
 if(!range&&e.target!==document.body&&e.target!==pages[active])return;
 const jump=({ArrowLeft:-1,ArrowRight:1,...(range?{PageUp:-1,PageDown:1,ArrowUp:-1,ArrowDown:1}:{})})[e.key];
 if(jump){e.preventDefault();move(active+jump,!range)}
});
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');
 if(!a||e.button||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
 const i=pages.findIndex(el=>'#'+el.id===a.getAttribute('href'));
 if(i<0)return;
 e.preventDefault();const fromList=!!a.closest('dialog');
 if(fromList)window.vcViewer?.dismiss();
 if(location.hash&&location.hash!=='#'+pages[i].id){
   try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
 }
 move(i,true,e.detail===0||fromList);
});
for(const p of cases){
 const palette=$('.palette',p.el);if(!palette)continue;
 const items=all('.tint',palette);
 const select=(t,forward=true)=>{
   const pick=items.find(el=>el.dataset.tone===t);if(!pick)return;
   p.tone=t;p.el.dataset.shade=t;
   for(const option of items)option.setAttribute('aria-pressed',String(option===pick));
   $('span',palette).textContent=pick.getAttribute('aria-label');
   if(forward)window.vcViewer?.tint(p.id,t);
   if(still)objects.feature(p,.11,true);else if(!frozen)compose(pos);
 };
 for(const button of items)button.addEventListener('click',()=>select(button.dataset.tone));
 p.pick=t=>select(t);p.follow=t=>select(t,false);
}
window.vcScene={move,seek,get current(){return active},get quiet(){return still},get target(){return pages[active]},
 max,lead,span,stops,get position(){return pos},get live(){return live},
 follow:(id,tone)=>cases.find(p=>p.id===id)?.follow?.(tone),
 freeze:on=>{frozen=on;if(on)window.vcGPU.busy=false},refresh:()=>measure(!still),redraw:()=>{if(!still&&!frozen)compose(pos)}};
setup(false);if(hashIndex())move(hashIndex(),false);
document.fonts.ready.then(()=>{measure(true);if(!scrollY&&hashIndex())move(hashIndex(),false)});
window.addEventListener('load',()=>{if(!frozen)drawImmediate()});
})();
