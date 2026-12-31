/* Sandboxed local sites. A visited iframe stays in the same DOM position,
 * even if its exhibition closes or another room takes focus. We do not save
 * customer input, files or cart contents outside the document. */
(() => {
'use strict';
const $=q=>document.querySelector(q);
const all=q=>[...document.querySelectorAll(q)];
const outside=/^https:\/\/(?:t\.me\/(?:winteri9|VoidCodeHelperBot)\/?|www\.apple\.com\/airpods-max\/|unsplash\.com\/@(?:dlxmedia|miguelphoto|vidak|felirbe|leshatuman|universtock))$/;
Void.viewer=host=>{
 const modal=$('#viewer'),panels=$('#screens'),map=$('#index'),back=$('#leave');
 const status=$('#waiting'),title=$('#view-title'),site=$('#site'),backup=$('#backup');
 const notice=$('.toast'),noticeText=$('.toast span'),opt=$('.toast a');
 const frames=new Map(),rows=all('.row');
 let target=null,focus=null,focusIndex=null,scroll=0,timeout,tipTimer,seek,transition,closing=false;
 let routeKey=0;
 const key='digital-gallery';
 function mute(value){
  host.freeze(value);
  document.documentElement.classList.toggle('lock',value);
 }
 function hold(){
  if(!map.open&&!modal.open){
   scroll=host.position();window.scrollTo({top:scrollY,behavior:'instant'});mute(true);
  }
 }
 function restore(el){
  if(!modal.open&&!map.open){
   mute(false);
   host.restore(scroll);
  }
  if(el?.isConnected&&!el.closest('[inert]')&&el.getClientRects().length)el.focus({preventScroll:true});
  else if(!map.open)$('#open-index').focus({preventScroll:true});
 }
 function push(id){
  const keyId=++routeKey;
  try{history.pushState({[key]:keyId,id,index:map.open},'');return keyId}catch{return null}
 }
 function undo(id){
  if(id&&history.state?.[key]===id)try{history.back()}catch{}
 }
 function send(info,type,value){
  info?.frame?.contentWindow?.postMessage({scope:'voidcode:host',type,value},'*');
 }
 function note(text,url='',delay=6000){
  clearTimeout(tipTimer);notice.hidden=false;noticeText.textContent=text;
  opt.hidden=!url;
  if(url){opt.href=url;if(!delay)opt.focus({preventScroll:true})}else opt.removeAttribute('href');
  if(delay)tipTimer=setTimeout(()=>{notice.hidden=true},delay);
 }
 function error(text='Демо не загрузилось. Оригинал можно открыть отдельно.'){
  clearTimeout(timeout);
  status.classList.add('broken');status.hidden=false;
  status.querySelector('span').textContent=text;
  modal.classList.remove('opening');backup.hidden=false;
  if(target)target.frame.tabIndex=-1;
 }
 function reveal(entry){
  if(target!==entry||!modal.open||closing)return;
  clearTimeout(timeout);entry.ready=true;status.hidden=true;
  const frame=entry.frame;frame.inert=false;frame.tabIndex=0;
  frame.classList.add('on');
  send(entry,'active',true);
  const color=host.color(entry.id);
  if(color&&color!==entry.color){entry.color=color;send(entry,'tint',color)}
  if(seek){
   // The demo has signalled readiness. Keep activation, tint and deep link
   // in the same event queue, before the opening iris uncovers the page.
   const value=seek;seek='';
   send(entry,'seek',value);
  }
  let moved=false;
  const settled=()=>{
   if(moved||target!==entry||!modal.open||closing)return;
   moved=true;
   modal.classList.remove('opening');
   if(entry.fallback)note(entry.id==='crema'?'Без WebGL 2 доступен статичный вид кофемашины.':'Без WebGL 2 доступны статичные ракурсы.');
  };
  if(!host.calm()&&panels.animate){
   transition=panels.animate([
    {clipPath:'circle(0% at 50% 49%)',transform:'scale(.83)',opacity:.23},
    {clipPath:'circle(30% at 50% 49%)',transform:'scale(.954)',opacity:1,offset:.46},
    {clipPath:'circle(80% at 50% 49%)',transform:'scale(1)',opacity:1}
   ],{duration:570,easing:'cubic-bezier(.22,.74,.19,1)'});
   transition.finished.then(settled,()=>{});
  }else settled();
 }
 function create(id){
  const frame=document.createElement('iframe'),room=document.getElementById(id);
  frame.title='Демо · '+room.dataset.label;
  frame.setAttribute('sandbox','allow-scripts allow-forms');
  frame.setAttribute('allow',"camera 'none'; microphone 'none'; display-capture 'none'; geolocation 'none'; payment 'none'");
  frame.referrerPolicy='no-referrer';
  frame.tabIndex=-1;frame.inert=true;
  const entry={id,frame,ready:false,failed:false};
  frames.set(id,entry);
  const calm=host.calm();
  frame.addEventListener('error',()=>{entry.failed=true;if(target===entry)error()});
  if(!window.galleryDemo&&id!=='winteri'){
   frame.src='projects/'+id+'.html'+(calm?'#vc-calm':'');
   panels.append(frame);
  }else{
   const content=window.galleryDemo?window.galleryDemo(id):
    fetch('projects/'+id+'.html').then(r=>{if(!r.ok)throw Error(r.status);return r.text()});
   content.then(text=>{
    // A real selection of Cacao is different from the default, which the
    // shop automatically changes to Peach on scroll. Let the original
    // click handler mark it as chosen, even when it already looks selected.
    if(id==='winteri')text=text.replace(
     "if(button.getAttribute('aria-pressed')!=='true')button.click();",
     "if(button.hasAttribute('data-flavor-button')||button.getAttribute('aria-pressed')!=='true')button.click();");
    frame.srcdoc=calm?text.replace(/<html\b/i,'<html data-vc-calm'):text;
    panels.append(frame);
   }).catch(()=>{entry.failed=true;if(target===entry)error()});
  }
  return entry;
 }
 function enter(btn,historyEntry=null){
  if(modal.open||closing)return;
  host.clear();
  const id=btn.dataset.demo,room=document.getElementById(id);
  hold();focus=btn;seek=btn.dataset.seek||'';
  title.textContent=room.dataset.label;
  site.href=backup.href=room.dataset.url;
  modal.classList.add('opening');
  status.hidden=false;status.classList.remove('broken');
  status.querySelector('span').textContent='Открываю демо…';
  notice.hidden=true;backup.hidden=true;
  modal.route=historyEntry||push(id);modal.showModal();
  target=frames.get(id)||create(id);
  if(target.failed){error();return}
  if(target.ready)reveal(target);
  else timeout=setTimeout(()=>error('Можно подождать загрузки или открыть оригинал.'),14000);
 }
 function leave(traverse=false,after=null){
  if(!modal.open||closing)return;
  closing=true;clearTimeout(timeout);clearTimeout(tipTimer);transition?.cancel();
  notice.hidden=true;
  const entry=target;
  if(entry.id==='headphones')send(entry,'bookmark');
  send(entry,'active',false);
  entry.frame.inert=true;entry.frame.tabIndex=-1;
  const done=()=>{
   modal.close();
   entry.frame.classList.remove('on');
   target=null;closing=false;modal.classList.remove('opening');
   if(!traverse)undo(modal.route);
   restore(focus);after?.();
  };
  if(host.calm()||!entry.ready||!panels.animate){done();return}
  modal.classList.add('opening');
  transition=panels.animate([{clipPath:'circle(80% at 50% 48%)',opacity:1},{clipPath:'circle(0% at 50% 48%)',opacity:.28}],{duration:315,easing:'cubic-bezier(.66,.09,.43,.98)'});
  transition.finished.then(done,done);
 }
 const previews=[];
 function select(i){
  if(!previews.length){
   for(let n=1;n<6;n++){
    const img=new Image();img.alt='';img.src=Void.src('art/still-'+n+'-p.webp');img.decoding='async';
    $('.map-art').append(img);previews.push(img);
   }
  }
  for(const [j,img] of previews.entries())img.classList.toggle('chosen',i===j);
 }
 function index(btn,historyEntry=null){
  if(map.open||modal.open)return;
  host.clear();hold();focusIndex=btn;
  const current=host.current()-1;
  rows.forEach((row,i)=>{
   const a=row.querySelector('a');
   if(current===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
  select(current>=0&&current<5?current:0);
  map.showModal();map.route=historyEntry||push('index');
  const here=map.querySelector('[aria-current]');
  if(here&&document.documentElement.classList.contains('key-nav'))here.focus({preventScroll:true});
  if(!host.calm()&&map.animate){
   map.animate([{opacity:.42,clipPath:'inset(0 0 84% 0)'},{opacity:1,clipPath:'inset(0 0 0% 0)'}],{duration:420,easing:'cubic-bezier(.19,.85,.27,1)'});
  }
 }
 function hideIndex(traverse=false){
  if(!map.open||modal.open)return;
  map.close();if(!traverse)undo(map.route);
  restore(focusIndex);
 }
 for(const [i,row] of rows.entries()){
  row.addEventListener('pointerenter',()=>select(i));
  row.addEventListener('focusin',()=>select(i));
 }
 $('#open-index').addEventListener('click',e=>index(e.currentTarget));
 $('#close-index').addEventListener('click',()=>hideIndex());
 for(const node of all('[data-demo]')){
  node.addEventListener('click',e=>{if(!e.defaultPrevented)enter(node)});
 }
 $('.toast button').addEventListener('click',()=>{notice.hidden=true;back.focus()});
 back.addEventListener('pointerdown',()=>{if(target?.id==='headphones')send(target,'bookmark')});
 back.addEventListener('click',()=>leave());
 map.addEventListener('cancel',e=>{e.preventDefault();hideIndex()});
 modal.addEventListener('cancel',e=>{e.preventDefault();leave()});
 window.addEventListener('message',e=>{
  if(e.origin!=='null'||e.data?.scope!=='voidcode:demo')return;
  const seen=[...frames.values()].find(x=>x.frame.contentWindow&&x.frame.contentWindow===e.source);
  if(!seen)return;
  const {type,value}=e.data;
  if(type==='ready'){
   if(seen.ready)return;
   seen.ready=true;
   if(seen===target&&!closing)reveal(seen);
   else send(seen,'active',false);
  }else if(type==='error'){
   seen.failed=true;
   if(seen===target&&!closing)error();
  }else if(type==='no3d'){
   seen.fallback=true;
   if(seen===target&&seen.ready)note('WebGL 2 недоступен. Показаны статичные ракурсы.');
  }else if(seen===target&&!closing){
   if(type==='escape')leave();
   if(type==='change'&&typeof value==='string'&&host.color(seen.id,value))seen.color=value;
   if(type==='permissions')note('Микрофон и захват экрана доступны в оригинале.',site.href);
   if(type==='link'&&typeof value==='string'&&outside.test(value))note('Перейти на '+new URL(value).hostname+' в новой вкладке?',value,0);
  }
 });
 window.addEventListener('popstate',event=>{
  const st=event.state||{};
  if(modal.open&&modal.route!==st[key]){
   leave(true,()=>{if(!st.index&&map.open)hideIndex(true)});
  }else if(map.open&&!modal.open&&!st.index)hideIndex(true);
  else if(st[key]){
   if(st.index&&!map.open)index($('#open-index'),st.id==='index'?st[key]:-1);
   if(st.id!=='index'){
    const b=[...document.querySelectorAll(st.index?'.row button':'.primary')].find(x=>x.dataset.demo===st.id);
    if(b)enter(b,st[key]);
   }
  }
 });
 return {hideIndex,close:()=>modal.open?leave():hideIndex(),active:()=>map.open||modal.open,
  setColor(id,value){
   const info=frames.get(id);
   if(info?.ready&&info.color!==value){
    info.color=value;send(info,'tint',value);
   }
  }
 };
};
})();
