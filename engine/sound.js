/* An original opt-in ambient loop travels with the camera. The
 * filter states are matched to the physical material of each installation. */
(() => {
'use strict';
const {mix}=Void;
Void.sound=({button,announce})=>{
 const levels=[.49,.62,.34,.45,.39,.52,.42];
 const cutoffs=[6800,300,1200,8200,2400,480,5200];
 let ctx,source,gain,air,echo,clip;
 let on=false,paused=false,play=0,request=0;
 function paint(){
  const title=on?'Выключить звук':'Включить звук';
  button.setAttribute('aria-pressed',String(on));
  button.setAttribute('aria-label',title);button.title=title;
 }
 function position(value){
  play=value;
  if(!gain)return;
  const i=Math.floor(play),j=Math.ceil(play),k=play-i;
  const level=on&&!paused?mix(levels[i],levels[j],k):0;
  gain.gain.setTargetAtTime(level,ctx.currentTime,.075);
  air.frequency.setTargetAtTime(mix(cutoffs[i],cutoffs[j],k),ctx.currentTime,.11);
  echo.pan.setTargetAtTime(.32*Math.sin(play*2.7),ctx.currentTime,.12);
 }
 function hide(){
  const id=++request;
  position(play);
  const old=source;source=null;
  try{old?.stop(ctx.currentTime+.38)}catch{}
  window.setTimeout(()=>{if(id===request&&ctx?.state==='running'&&!source)ctx.suspend().catch(()=>{})},550);
 }
 async function start(){
  if(!on||paused||source)return;
  const token=++request;
  try{
   if(!ctx){
    ctx=new AudioContext();
    air=ctx.createBiquadFilter();air.type='lowpass';air.Q.value=.15;
    echo=ctx.createStereoPanner();
    gain=ctx.createGain();gain.gain.value=0;
    air.connect(echo);echo.connect(gain);gain.connect(ctx.destination);
   }
   await ctx.resume();
   if(!clip)clip=(async()=>{
    const bytes=window.galleryBytes?window.galleryBytes('art/tide.mp3'):await (await fetch('art/tide.mp3')).arrayBuffer();
    return ctx.decodeAudioData(bytes);
   })();
   const buffer=await clip;
   if(token!==request||!on||paused)return;
   source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
   source.connect(air);source.start(0,(ctx.currentTime+3)%buffer.duration);
   position(play);
  }catch{
   if(token===request){
    on=false;paint();clip=null;hide();
    announce('Не удалось включить звук. Можно продолжить без него.');
   }
  }
 }
 button.addEventListener('click',()=>{on=!on;paint();if(on)start();else hide()});
 return {position,silence(value){
  if(paused===value)return;
  paused=value;if(value)hide();else start();
 }};
};
})();
