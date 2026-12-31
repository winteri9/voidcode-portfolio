/*
 * One sandboxed document, from small preview to full-size interaction.
 * The iframe is never reparented or reloaded when the visitor enters it.
 * Only explicit entry moves focus and scroll ownership away from the host.
 */
(()=>{
'use strict';
const $=(q,r=document)=>r.querySelector(q),all=(q,r=document)=>Array.from(r.querySelectorAll(q));
const root=document.documentElement,scene=window.vcScene;
const library=new Map(all('.case').map(el=>[el.id,el]));
const menu=$('#index-dialog'),viewer=$('#project-dialog'),portal=$('.portal'),bar=$('.viewer-bar');
const notice=$('.notice'),load=$('.load'),backup=$('#backup'),url=$('#external'),spinner=$('.spin');
const trigger=$('.mast .index-open');
const outside=/^https:\/\/(?:t\.me\/(?:winteri9|VoidCodeHelperBot)\/?|www\.apple\.com\/airpods-max\/|unsplash\.com\/@(?:dlxmedia|miguelphoto|vidak|felirbe|leshatuman|universtock))$/;
const focusables=['.skip','.mast','#stage','.hud'].map(q=>$(q));
const clamp=x=>Math.max(0,Math.min(1,x));
let serial=0,frame=null,selected=null,mode='none',ready=false;
let opener,entry,source,returnToList=false,closing=false,ownsHistory=false,quietAtStart=false;
let y0=0,k0=0,noticeTimer,timeout,preloadTimer,wanted='',needSeek=null,viewAnimation;
let previewPose=null,noticeWhenOpen=null,canSeek=false,lit=0,lighting=0;
function post(type,value){
 if(!ready||!frame?.contentWindow)return;
 frame.contentWindow.postMessage({scope:'voidcode:host',type,value},'*');
}
function hold(button){
 opener=button;y0=scrollY;k0=scene.current;quietAtStart=scene.quiet;
 window.scrollTo({top:y0,behavior:'instant'});
 scene.freeze(true);root.classList.add('dialog-lock');
 for(const el of focusables)el.inert=true;
}
function release(){
 for(const el of focusables)el.inert=false;
 root.classList.remove('dialog-lock');
 if(quietAtStart===scene.quiet&&scrollY!==y0)window.scrollTo({top:y0,behavior:'instant'});
 scene.freeze(false);scene.refresh();
 if(quietAtStart!==scene.quiet)scene.move(k0,false);
 if(opener?.isConnected&&!opener.closest('[inert]')&&opener.getClientRects().length)opener.focus({preventScroll:true});
 else trigger.focus({preventScroll:true});
}
function note(message,link,ttl=7200,inline=false){
 if(mode!=='full'){if(inline)noticeWhenOpen=message;return}
 clearTimeout(noticeTimer);
 notice.classList.toggle('inline',inline);
 $('span',notice).textContent=message;
 const a=$('a',notice);a.hidden=!link;
 if(link)a.href=link;else a.removeAttribute('href');
 notice.hidden=false;
 if(ttl)noticeTimer=setTimeout(()=>notice.hidden=true,ttl);
}
function light(){
 cancelAnimationFrame(lighting);
 if(mode!=='preview'||!scene.live?.aim||scene.quiet){lit=1;return}
 const born=performance.now();
 const reveal=t=>{
  if(mode!=='preview'){lit=1;return}
  const x=clamp((t-born)/390);
  lit=x*x*(3-2*x);
  scene.redraw();
  if(x<1)lighting=requestAnimationFrame(reveal);
 };
 lighting=requestAnimationFrame(reveal);
}
function broken(message='Демо не загрузилось. Оригинал можно открыть отдельно.'){
 if(mode==='none'||closing)return;
 clearTimeout(timeout);ready=false;portal.classList.remove('ready');
 load.hidden=false;spinner.hidden=true;backup.hidden=false;$('#load-message').textContent=message;
 if(frame)frame.tabIndex=-1;light();
}
function state(){
 if(!selected||!ready)return;
 post('active',mode==='full');
 const tone=$('.tint[aria-pressed=true]',selected)?.dataset.tone;
 if(tone)post('tint',tone);
 flushSeek();
}
function flushSeek(){
 if(needSeek&&canSeek&&ready&&mode==='full'){
  post('seek',needSeek);needSeek=null;
 }
}
function loaded(){
 if(mode==='none'||!frame)return;
 clearTimeout(timeout);ready=true;
 load.hidden=true;portal.classList.add('ready');
 frame.tabIndex=mode==='full'?0:-1;state();light();
}
function dispose(){
 serial++;lit=0;cancelAnimationFrame(lighting);clearTimeout(timeout);clearTimeout(noticeTimer);
 notice.hidden=true;portal.classList.remove('ready');ready=false;noticeWhenOpen=null;
 frame?.remove();frame=null;selected=null;
}
async function ensure(id){
 const page=library.get(id);if(!page||selected===page)return;
 dispose();selected=page;
 const token=serial;
 viewer.dataset.id=id;
 $('#viewer-name').textContent=page.dataset.name;
 url.href=backup.href=page.dataset.url;
 load.hidden=false;spinner.hidden=false;backup.hidden=true;
 $('#load-message').textContent='Открываю демо…';
 const style=getComputedStyle(page);
 viewer.style.setProperty('--surface',style.getPropertyValue('--surface'));
 viewer.style.setProperty('--type',style.getPropertyValue('--type'));
 const node=document.createElement('iframe');
 node.setAttribute('title','Демо · '+page.dataset.name);
 node.setAttribute('sandbox','allow-scripts allow-forms');
 node.setAttribute('allow',"camera 'none'; microphone 'none'; display-capture 'none'; geolocation 'none'; payment 'none'");
 node.referrerPolicy='no-referrer';node.tabIndex=-1;
 timeout=setTimeout(()=>broken('Загрузка затянулась. Можно подождать или открыть оригинал.'),16000);
 try{
  if(window.vcEmbedded){
   const content=await window.vcEmbedded(id);
   if(token!==serial||mode==='none')return;
   node.srcdoc=scene.quiet?content.replace(/<html\b/i,'<html data-vc-calm'):content;
  }else node.src='./projects/'+id+'.html'+(scene.quiet?'#vc-calm':'');
  frame=node;
  node.addEventListener('error',()=>{if(frame===node)broken()});
  portal.append(node);
 }catch(e){if(token===serial)broken()}
}
function resetPose(){
 viewer.style.transform=viewer.style.opacity=viewer.style.clipPath=viewer.style.visibility=viewer.style.zIndex='';
}
function depart(){
 if(mode!=='preview')return;
 dispose();mode='none';previewPose=null;
 viewer.removeAttribute('open');viewer.removeAttribute('data-preview');
 viewer.removeAttribute('aria-hidden');viewer.inert=false;resetPose();
}
function place(p){
 const {w,h,barHeight,portrait,open,leave,shape}=p;
 const screenH=h-barHeight;
 const short=h<500;
 const s=portrait?Math.min(.83,shape.room/screenH):Math.min(w<=980?.546:.567,(h*.732)/screenH);
 const t=1-open;
 const k=s*(1-.144*t-.074*leave);
 const x=portrait?w*.5:w*(w<=980?.683:.674);
 const cy=portrait?shape.frameY:h*.5;
 const left=x-k*w*.5+w*t*(portrait?0:[.011,.067,-.031,.009,.018][shape.i]);
 const top=cy-k*(screenH*.5+barHeight)+h*((portrait?.018:.037)*t-.14*leave);
 const m='translate3d('+left.toFixed(3)+'px,'+top.toFixed(3)+'px,0) scale('+k.toFixed(6)+')';
 const crop=49*t**1.17;
 const vertical=[.84,.46,.99,.17,.85][shape.i]*crop;
 const radius=[1.4,.16,1.0,.02,.04][shape.i]*crop;
 // When closed, keep the opaque frame *behind* the scene instead of
 // suspending its compositor surface with visibility:hidden. The first
 // millimetres of the reveal then show a painted site, including on rewind.
 const waiting=open<.0001;
 viewer.style.zIndex=waiting?'-1':'';
 viewer.style.visibility='visible';
 viewer.style.transform=m;
 viewer.style.opacity=waiting?'1':String(clamp(open*4)*(1-clamp((leave-.59)*2.45)));
 viewer.style.clipPath=!waiting&&crop>.02?'inset('+vertical.toFixed(3)+'% '+crop.toFixed(3)+'% round '+radius.toFixed(3)+'%)':'none';
 previewPose={m,usable:open>.4&&leave<.18};
}
function showPreview(p){
 if(!p||p.id!==wanted||mode==='full'||menu.open||scene.quiet)return;
 if(mode==='none'){
  mode='preview';viewer.dataset.preview='';viewer.inert=true;
  viewer.setAttribute('aria-hidden','true');viewer.setAttribute('open','');
 }
 ensure(p.id);place(p);
}
function preview(p){
 if(mode==='full'||menu.open||closing)return;
 const id=p?.id||'';
 if(wanted!==id){clearTimeout(preloadTimer);preloadTimer=null;wanted=id}
 if(scene.quiet){depart();return}
 if(!p){
  // Keep exactly one document while rewinding inside the same chapter.
  // A short reverse must not reset a cart, selected finish or camera.
  if(mode==='preview'&&selected===scene.target){
   previewPose=null;
   viewer.style.zIndex='-1';viewer.style.visibility='visible';viewer.style.opacity='1';viewer.style.clipPath='none';
  }else depart();
  return;
 }
 if(selected&&selected.id!==id)depart();
 if(mode==='preview'){place(p);return}
 if(p.leave>.36)return;
 if(p.aim>.025){
  clearTimeout(preloadTimer);preloadTimer=null;showPreview(p);
 }else if(!preloadTimer){
  preloadTimer=setTimeout(()=>{preloadTimer=null;showPreview(scene.live)},115);
 }
}
function tween(back){
 if(scene.quiet||!portal.animate||!source)return;
 const curve=back?'cubic-bezier(.47,.04,.35,.91)':'cubic-bezier(.17,.80,.16,1)';
 const timing={duration:back?340:540,easing:curve,direction:back?'reverse':'normal'};
 const start={transform:source,opacity:previewPose?.usable?1:0};
 const end={transform:'none',opacity:1};
 const movement=[start,{opacity:1,offset:.27},end];
 bar.animate([{transform:'translateY(-100%)',opacity:0},{opacity:0,offset:.12},{transform:'translateY(0)',opacity:1}],timing);
 return portal.animate(movement,timing);
}
function enter(id,button){
 const page=library.get(id);if(!page||mode==='full'||closing)return;
 clearTimeout(preloadTimer);preloadTimer=null;
 returnToList=menu.open;
 const fromSmall=mode==='preview'&&selected===page&&previewPose?.usable;
 if(fromSmall){
   const b=portal.getBoundingClientRect();
   source='translate('+b.x+'px,'+(b.y-bar.offsetHeight)+'px) scale('+b.width/portal.offsetWidth+')';
 }else{
   previewPose=null;
   const rect=(returnToList?button.closest('.row'):$(".feature",page)).getBoundingClientRect();
   const zoom=Math.max(.08,Math.min(.75,rect.width/innerWidth,rect.height/innerHeight));
   const x=rect.left+rect.width*.5-zoom*innerWidth*.5;
   const y=rect.top+rect.height*.5-zoom*innerHeight*.5-26;
   source='translate('+x+'px,'+y+'px) scale('+zoom+')';
 }
 if(returnToList)menu.close();
 else hold(button.matches('.preview-target')?$('.view',page):button);
 entry=button;mode='full';
 needSeek=button.dataset.seek||null;canSeek=false;
 viewer.removeAttribute('open');viewer.removeAttribute('data-preview');viewer.removeAttribute('aria-hidden');viewer.inert=false;
 resetPose();
 try{history.pushState({vcPreview:id},'');ownsHistory=true}catch{ownsHistory=false}
 ensure(id);viewer.showModal();
 if(frame)frame.tabIndex=ready?0:-1;
 state();
 if(noticeWhenOpen)note(noticeWhenOpen,null,6000,true);
 viewAnimation=tween(false);
 // Focus settles after the nonmodal document has entered the top layer.
 // A fragment jump before this point can be undone by scroll restoration.
 const token=serial;
 const settle=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!closing&&mode==='full'&&token===serial){canSeek=true;flushSeek()}
 }));
 if(viewAnimation)viewAnimation.finished.then(settle,()=>{});else settle();
}
function leave(back=false){
 if(mode!=='full'||closing)return;
 closing=true;
 // Preserve the current comparison position before the dialog is demoted.
 // A delayed history restore can arrive after the preview becomes inert.
 if(selected?.id==='headphones')post('bookmark');
 const finish=()=>{
  const was=selected?.id;
  notice.hidden=true;viewer.close();closing=false;
  mode='preview';viewer.setAttribute('data-preview','');viewer.setAttribute('open','');
  viewer.setAttribute('aria-hidden','true');viewer.inert=true;
  if(frame)frame.tabIndex=-1;
  post('active',false);viewer.style.visibility='hidden';
  if(ownsHistory&&!back&&history.state?.vcPreview){
   try{history.back()}catch{}
  }
  ownsHistory=false;
  if(returnToList){
    returnToList=false;depart();menu.showModal();
    const b=$('[data-demo="'+was+'"]',menu);if(b)b.focus({preventScroll:true});
  }else{
    if(scene.quiet||(scene.live?.id!==was&&scene.target?.id!==was))depart();
    release();
  }
 };
 viewAnimation?.cancel();
 const out=tween(true);
 if(out)out.finished.then(finish,finish);else finish();
}
function dismiss(){
 if(mode==='full')leave();
 else if(menu.open){menu.close();release()}
}
function thumb(id){
 for(const img of all('[data-thumb]'))img.classList.toggle('chosen',img.dataset.thumb===id);
}
function index(button){
 if(menu.open||mode==='full')return;
 hold(button);
 thumb(scene.target.dataset.name?scene.target.id:'hertz');
 menu.showModal();
 const current=$('[aria-current]',menu);if(current)current.focus();
 if(!scene.quiet&&menu.animate)menu.animate([{opacity:.1,transform:'translateY(-1.4%)'},{opacity:1,transform:'none'}],{duration:340,easing:'cubic-bezier(.2,.82,.22,1)'});
}
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.scope!=='voidcode:demo')return;
 const {type,value}=e.data;
 if(type==='ready')loaded();
 else if(type==='error')broken('Эту версию демо не удалось запустить. Попробуйте оригинал.');
 else if(type==='no3d')note('WebGL 2 недоступен. Показаны статичные ракурсы.',null,6500,true);
 else if(mode==='full'){
   if(type==='escape')leave();
   else if(type==='change'&&typeof value==='string')scene.follow(selected.id,value);
   else if(type==='permissions')note('Для микрофона и захвата экрана откройте оригинал.',selected.dataset.url);
   else if(type==='link'&&typeof value==='string'&&outside.test(value)){
    const link=new URL(value);
    note('Открыть '+link.hostname+' в новой вкладке?',link.href,0);$('a',notice).focus({preventScroll:true});
   }
 }
});
window.addEventListener('popstate',()=>{if(mode==='full'&&ownsHistory)leave(true)});
// Capture before native focus returns to the toolbar on a touch dismissal.
$('.close',viewer).addEventListener('pointerdown',()=>{
 if(mode==='full'&&selected?.id==='headphones')post('bookmark');
});
document.addEventListener('click',e=>{
 const el=e.target.closest('.index-open,[data-demo],dialog .close,.notice button');
 if(!el)return;
 if(el.matches('.index-open'))index(el);
 else if(el.matches('dialog .close'))dismiss();
 else if(el.matches('.notice button')){notice.hidden=true;$('.close',viewer).focus()}
 else if(el.dataset.demo)enter(el.dataset.demo,el);
});
for(const d of [menu,viewer])d.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
for(const row of all('.row'))for(const action of ['pointerenter','focusin']){
 row.addEventListener(action,()=>thumb(row.dataset.work));
}
window.vcViewer={dismiss,preview,exposure(id){return id===selected?.id?lit:0},tint(id,value){if(selected?.id===id)post('tint',value)},get mode(){return mode}};
preview(scene.live);
})();
