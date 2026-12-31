/* One horizontal gesture on the object. The page still owns vertical
   movement and pinch zoom. A click opens the project at any time. */
(()=>{
'use strict';
const clamp=(a,x,b)=>Math.max(a,Math.min(b,x));
const words=[
 ['Вращать пластинку','Повернуть пластинку'],
 ['Выбрать оттенок','Сменить оттенок'],
 ['Вращать наушники','Повернуть наушники'],
 ['Повернуть макет','Повернуть макет'],
 ['Разобрать по частям','Сдвинуть детали']
];
const flavours=['cocoa','peach','raspberry'];
function install(p,redraw){
 const field=p.el.querySelector('.preview-target');
 const tip=document.createElement('span');
 tip.className='grip';tip.setAttribute('aria-hidden','true');
 tip.innerHTML='<svg viewBox="0 0 28 14"><path d="m7 1-6 6 6 6m14-12 6 6-6 6M2 7h24"/></svg><span></span>';
 tip.lastElementChild.textContent=words[p.i][0];field.append(tip);
 const title='Открыть демо '+p.el.dataset.name;
 const hint=words[p.i][1]+' можно стрелками влево и вправо. Home вернёт исходное положение.';
 field.removeAttribute('aria-hidden');
 field.setAttribute('aria-haspopup','dialog');
 field.setAttribute('aria-label',title);
 const clickAction=()=>{field.removeAttribute('aria-description');field.removeAttribute('aria-keyshortcuts')};
 let op,raf=0,tween=0,blocked=0,active=false,held=null,ready=false;
 p.drift=0;
 function request(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;redraw()})}
 const set=v=>{
  const x=p.i===4?clamp(-.95,v,.99):v;
  p.drift=x;request();
 };
 function move(goal,ms){
  cancelAnimationFrame(tween);tween=0;
  const start=performance.now(),from=p.drift;
  function update(now){
   const u=clamp(0,(now-start)/ms,1);
   const q=u>=1?1:1-Math.exp(-6.6*u)*(1+5.5*u)*Math.cos(3.1*u);
   p.drift=from+q*(goal-from);redraw();
   tween=u<1&&active?requestAnimationFrame(update):0;
  }
  tween=requestAnimationFrame(update);
 }
 function choose(steps){
  const base=flavours.indexOf(p.tone);
  p.pick?.(flavours[((base+steps)%3+3)%3]);
 }
 function key(e){
  if(!active||e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const direction=e.key==='ArrowLeft'?-1:1;
  if(p.i===1){
   if(e.key==='Home')p.pick?.('cocoa');else choose(direction);
  }else{
   const inc=[.105,1,.153,.12,.25][p.i];
   const next=e.key==='Home'?0:(tween?held:p.drift)+direction*inc;
   held=p.i===4?clamp(-.84,next,.81):next;
   move(held,420);
  }
 }
 function up(e,cancelled){
  if(!op||op.id!==e.pointerId)return;
  const drag=op;op=null;
  if(field.hasPointerCapture(e.pointerId))field.releasePointerCapture(e.pointerId);
  field.classList.remove('turning');
  if(!drag.passed)return;
  blocked=performance.now()+300;
  const momentum=performance.now()-drag.time<95?clamp(-.14,drag.v*88,.14):0;
  if(p.i===1) {
    const index=window.vcTubes.finish(cancelled?0:momentum*(1/.39),cancelled);
    p.pick?.(flavours[index]);
  }else if(cancelled){
    move(drag.x0,300);
  }else{
    const target=p.drift+momentum;
    const locked=p.i===4?clamp(-.855,target,.91):target;
    move(locked,530);
  }
 }
 field.addEventListener('pointerdown',e=>{
  if(!active||!e.isPrimary||e.button!==0||op)return;
  blocked=0;
  cancelAnimationFrame(tween);tween=0;
  op={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,x0:p.drift,time:performance.now(),v:0,passed:false};
 });
 field.addEventListener('pointermove',e=>{
  if(!op||op.id!==e.pointerId)return;
  const dx=e.clientX-op.x,dy=e.clientY-op.y;
  if(!op.passed){
   if(Math.hypot(dx,dy)<6)return;
   if(Math.abs(dx)<Math.abs(dy)*1.08){op=null;return}
   field.setPointerCapture(e.pointerId);field.classList.add('turning');
   op.passed=true;
   if(p.i===1)window.vcTubes.start();
  }
  const t=performance.now(),span=Math.max(100,p.size);
  const v=(e.clientX-op.last)/span/Math.max(8,t-op.time);
  op.time=t;op.last=e.clientX;op.v=op.v*.45+v*.55;
  if(p.i===1)window.vcTubes.drag(dx/span/.39);
  else set(op.x0+dx/span*[.92,1,1.225,.79,1.65][p.i]);
 });
 field.addEventListener('pointerleave',()=>{if(op&&!op.passed)op=null});
 field.addEventListener('pointerup',e=>up(e,false));
 field.addEventListener('pointercancel',e=>up(e,true));
 field.addEventListener('lostpointercapture',e=>up(e,true));
 field.addEventListener('click',e=>{
  if((e.detail&&performance.now()<blocked)||op?.passed){e.preventDefault();e.stopImmediatePropagation();blocked=0}
 },true);
 field.addEventListener('keydown',key);
 function refresh(enabled,focusable,clear=false){
  const valid=enabled&&(p.i===0||!!p.shape.querySelector('canvas:not([hidden])'));
  if(clear){
   cancelAnimationFrame(tween);tween=0;
   if(op&&op.passed&&p.i===1)window.vcTubes.finish(0,true);
   op=null;p.drift=0;field.classList.remove('turning');
  }
  if(ready!==focusable){
   field.tabIndex=focusable?0:-1;
   ready=focusable;
  }
  if(active===valid)return;
  active=valid;
  field.classList.toggle('manipulable',active);
  if(active){
   field.setAttribute('aria-description',hint);
   field.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight Home');
  }else clickAction();
 }
 return {refresh};
}
window.vcManipulate=install;
})();
