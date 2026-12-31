/* The models and their independent movements are driven by scroll coordinates. */
(()=>{
'use strict';
const $=s=>document.querySelector(s);
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(a,b,t){let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const vinyl=$('.vinyl'),light=$('.reflections'),signal=$('.signal');
const peaks=Array.from({length:39},(_,i)=>{
 const line=document.createElement('i');signal.append(line);return line;
});
function record(local,drift){
 const a=drift*360-150*(1-ease(-1.12,.11,local))+32*local+33*ease(.11,1.15,local);
 vinyl.style.transform='rotate('+a+'deg)';
 light.style.transform='rotate('+(-a*.79)+'deg)';
 peaks.forEach((line,i)=>{
  const sample=Math.abs(Math.sin(i*.91+local*4.4)*.7+.3*Math.cos(i*.42-local*7.6));
  line.style.transform='scaleY('+(0.14+sample*(.4+.53*Math.sin(i/38*Math.PI)))+')';
 });
}
const mount=$('.monolith');
mount.textContent='';
// The small two-stroke V is cut into a stack of solid sheets. Compute
// exposed edges as quadrilaterals so the silhouette stays clean at any DPR.
const markContours=[
 [[0,0],[13,0],[31,40],[27,48],[21,48]],
 [[18,0],[30,0],[38.1,17],[42,0],[58,0],[36,48],[31,48],[34.15,34]]
];
const stamp=document.createElementNS('http://www.w3.org/2000/svg','svg');
stamp.setAttribute('viewBox','-39 -37 78 74');
stamp.setAttribute('aria-hidden','true');
stamp.classList.add('stack');mount.append(stamp);
function path(color){
 const p=document.createElementNS(stamp.namespaceURI,'path');
 p.setAttribute('fill',color);
 p.setAttribute('stroke',color);
 p.setAttribute('stroke-width','.085');
 p.setAttribute('stroke-linejoin','round');stamp.append(p);return p;
}
const strips=Array.from({length:16},(_,i)=>({
 edge:path(i===4?'#cc1e0d':'#121213'),
 facet:path(i===4?'#f63118':'#242427'),
 rim:path(i===4?'#ff8a71':'#555558'),
 top:path(i===15?'#fe391b':i===4?'#fd391b':'#161619')
}));
function contact(t) {
 if(window.vcMark?.draw(t))return;
 const q=1-t;

 const poly=a=>'M'+a.join('L')+'Z';
 strips.forEach((layer,i)=>{
  const d=i/15-.5;
  const z=q*(.55+1.18*d),a=-.187+1.12*z,b=-.21+.51*z;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b);
  const point=(v,offset)=>{
   const x=(v[0]-29)*cb,y=v[1]-24,j=d+offset;
   return [(x*ca-y*sa+(10+q*37)*j).toFixed(3),
           (y*ca+x*sa+(-7+q*94)*j).toFixed(3)].join(',');
  };
  let front='',edge='',facet='',rim='';
  for(const c of markContours){
    const last=c.map(v=>point(v,0)),prev=c.map(v=>point(v,-.061));
    front+=poly(last);
    for(let m=0;m<c.length;m++){
      const n=(m+1)%c.length;
      const quad=poly([last[m],prev[m],prev[n],last[n]]);
      if(m%2)facet+=quad;else edge+=quad;
      rim+=poly([last[m],point(c[m],-.0055),point(c[n],-.0055),last[n]]);
    }
  }
  layer.edge.setAttribute('d',edge);layer.facet.setAttribute('d',facet);
  layer.rim.setAttribute('d',rim);layer.top.setAttribute('d',front);
 });
}
const studio=window.createStudio();
const prepared=new Set();
function warm(key){
 if(!window.vcModels||prepared.has(key)||!window.requestIdleCallback)return;
 prepared.add(key);
 requestIdleCallback(()=>{if(!window.vcScene?.quiet)studio.prepare(key)},{timeout:850});
}
function feature(p,local,still){
 const stillMode=still||reduced.matches;
 const element=p.shape;
 switch(p.el.id){
  case 'hertz':record(local,p.drift);break;
  case 'winteri':window.vcTubes?.draw(p,local,stillMode);break;
  case 'headphones':
  case 'crema':{
   const hp=p.el.id==='headphones';
   const key=hp?'headphones':'machine';
   const t=hp?local*.87-.03:Math.min(.95,Math.max(-.23,local*.86-.015+p.drift));
   if(hp)for(const image of element.querySelectorAll('.finish'))image.hidden=true;
   if(stillMode){
    p.img.hidden=false;
    const built=element.querySelector('canvas');if(built)built.hidden=true;
   }else{
    if(!studio.draw(key,p.img,p.size,t,p.tone,hp?p.drift:0))p.img.hidden=false;
   }
   if(hp&&!p.img.hidden&&p.tone!=='silver'){
    const image=element.querySelector('[data-finish="'+p.tone+'"]');
    if(image){p.img.hidden=true;image.hidden=false}
   }
   p.shape.style.setProperty('--shadow',String(.86+.22*Math.cos(local*3)));
   p.shape.style.setProperty('--occlusion',String(hp?.73:.95-.43*ease(.14,.75,local)));
   break;
  }
  case 'aura':window.vcPlan?.draw(p,local,stillMode);break;
 }
}
window.vcObjects={warm,feature,contact,studio};
})();
