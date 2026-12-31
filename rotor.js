/* A real, scroll-seekable iris. One rounded, machined leaf instanced 156 times.
 * No library, clocks, tween queues, wheel interception or frame sequence.
 * The plate coordinates match tools/art/master.py (the no-WebGL still).
 */
(() => {
  'use strict';
  const vertex = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  uniform vec4 placement; // centre in clip space, conversion from world units
  uniform vec4 orbit;     // pitch, yaw, roll, local twist
  uniform vec4 progress;  // spread, spin, phase, perspective
  out vec3 vPos;
  out vec3 vN;
  out vec3 vLocal;
  out vec3 vEye;
  flat out vec3 vMaterial;
  const float TAU=6.28318530718;

  mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}
  mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}
  mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
  void main(){
    float u=float(gl_InstanceID)/156.;
    float a=u*TAU+progress.y;
    float b=a+orbit.w+progress.x*.2*sin(3.*a);
    mat3 ring=rz(orbit.z)*ry(orbit.y)*rx(orbit.x);
    mat3 radial=ring*rz(a);
    mat3 m=radial*rx(1.570796327)*rz(b);
    vec3 anchor=radial*vec3(1.68+progress.x*(.48+.15*cos(4.*a)),0.,progress.x*.15*sin(3.*a));
    vec3 p=anchor+m*position;
    float w=1.-p.z*progress.w;
    gl_Position=vec4(placement.xy*w+(p.xy-vec2(.0143,-.0259))*placement.zw, -p.z*.12, w);
    vPos=p;vN=m*normal;vLocal=position;
    vEye=vec3(-p.xy*progress.w,1.);
    float stripe=step(.622,u)*(1.-step(.725,u));
    float bounce=smoothstep(.565,.619,u)*(1.-smoothstep(.725,.786,u));
    vMaterial=vec3(stripe,bounce,progress.x);
  }`;
  const fragment = `#version 300 es
  precision highp float;
  in vec3 vPos;
  in vec3 vN;
  in vec3 vLocal;
  in vec3 vEye;
  flat in vec3 vMaterial;
  out vec4 outColor;

  float panel(vec3 r,vec3 pos,vec3 p,vec2 size) {
    vec3 N=normalize(pos);
    vec3 A=normalize(cross(vec3(.0,.002,1.),N));
    vec3 B=cross(N,A);
    float d=dot(r,N);
    vec3 at=p+r*(length(pos)-dot(p,N))/max(d,.01)-pos;
    vec2 q=abs(vec2(dot(at,A),dot(at,B)))-size;
    vec2 k=smoothstep(vec2(-.5),vec2(1.1),q);
    return (1.-k.x)*(1.-k.y)*smoothstep(.02,.16,d);
  }

  void main(){
    vec3 n=normalize(vN), eye=normalize(vEye);
    vec3 r=reflect(-eye,n);
    float fres=pow(1.-clamp(dot(eye,n),0.,1.),3.);
    vec2 g=abs(vLocal.xy)-vec2(.72,.425);
    float sd=length(max(g,0.))+min(max(g.x,g.y),0.);
    float edge=smoothstep(.127,.1395,sd);
    float rim=smoothstep(.130,.138,sd);
    
    float face=smoothstep(.016,.145,.14-sd);
    float ambient=1.-face*(.93-.12*vMaterial.z);
    float l=panel(r,vec3(-4.,5.,5.),vPos,vec2(2.,2.5))+
            panel(r,vec3(0.,-6.,-.6),vPos,vec2(3.5,.52))*.73+
            panel(r,vec3(3.5,2.6,-4.),vPos,vec2(1.05,3.5))*1.55+
            panel(r,vec3(6.,-1.,3.),vPos,vec2(1.25,3.))*.5+
            panel(r,vec3(-5.,-1.,-2.),vPos,vec2(.6,2.6))+
            panel(r,vec3(0.,6.,-1.),vPos,vec2(4.5,.23));
    float spread=.5+.5*n.y;
    float sheen=.3+.7*spread;
    // A plate only catches softbox light on its exposed edge. The narrow
    // gaps absorb nearly all bounce from the neighbouring faces.
    float ridge=smoothstep(.005,.013,abs(vLocal.z))*edge;
    float crown=smoothstep(.136,.1396,sd);
    float base=.004+.008*sheen+.028*fres+.153*crown+.238*ridge;
    float light=base+(.04+.06*rim+.58*ridge+.24*crown+fres*.065)*l;
    light=light*mix(.16,1.,ambient)+.003;
    vec3 gray=vec3(.985,1.,1.037)*light;
    gray+=vMaterial.y*vec3(.108,.009,.003)*(1.-edge)*(.47+ambient*.52);
    vec3 vermilion=vec3(.96,.221,.147)+vec3(.035,.124,.108)*edge+
                 vec3(.05,.112,.091)*spread+
                 vec3(.062,.215,.187)*l*(.5+edge);
    vermilion+=vec3(.016,.09,.067)*smoothstep(-.35,.55,vLocal.y);
    vermilion*=mix(.92,1.,ambient);
    vec3 col=mix(gray,vermilion,vMaterial.x);
    outColor=vec4(col,1.);
  }`;
  // Rings swept around a round-corner rectangle. We duplicate normals on
  // the large flat faces so their interiors have no false diagonal shading.
  function leaf() {
    const vertices=[], faces=[], sectors=7, n=(sectors+1)*4;
    const half=.014, bevel=.008, radius=.14;
    const rows=[[-1,0],[-1,Math.PI/4],[-1,Math.PI/2],[1,Math.PI/2],[1,Math.PI/4],[1,0]];
    for (let row=0;row<rows.length;row++) {
      const [sign,phi]=rows[row], r=radius-(1-Math.sin(phi))*bevel;
      for(let side=0;side<4;side++){
        const x=(side===0||side===3?1:-1)*.72,y=(side<2?1:-1)*.425;
        for(let j=0;j<=sectors;j++){
          const t=(side+j/sectors)*Math.PI/2, cx=Math.cos(t),cy=Math.sin(t);
          vertices.push(x+cx*r,y+cy*r,sign*(half-bevel+bevel*Math.cos(phi)),
                        cx*Math.sin(phi),cy*Math.sin(phi),sign*Math.cos(phi));
        }
      }
      if(row>0)for(let i=0;i<n;i++){
        const a=(row-1)*n+i,b=(row-1)*n+(i+1)%n;
        faces.push(a,b,b+n, a,b+n,a+n);
      }
    }
    const start=(rows.length-1)*n;
    for(let j=1;j<n-1;j++)faces.push(0,j+1,j,start,start+j,start+j+1);
    return [new Float32Array(vertices),new Uint16Array(faces)];
  }
  function hardware(canvas,fail){
    const gl=window.vcGPU.context(canvas);
    if(!gl)return null;
    const p=window.vcProgram(gl,vertex,fragment);
    const names=['placement','orbit','progress'].map(n=>gl.getUniformLocation(p,n));
    gl.useProgram(p);
    const [vs,is]=leaf();
    const buf=gl.createBuffer(),idx=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,vs,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,is,gl.STATIC_DRAW);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
    }
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
    canvas.addEventListener('webglcontextlost',fail,{once:true});
    let W,H,scale;
    return (w,h,x,y,size,angles,motion)=>{
      const cap=window.vcGPU.busy?(window.vcGPU.software?182000:1920000):3200000;
      const dpi=Math.min(1.85,Math.max(1.05,devicePixelRatio),Math.sqrt(cap/(w*h)));
      if(w!==W||h!==H||canvas.width<=1||dpi!==scale){
        scale=dpi;
        canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
        gl.viewport(0,0,canvas.width,canvas.height);W=w;H=h;
      }
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(names[0],x/w*2-1,1-y/h*2,2*size/(w*5.5),2*size/(h*5.5));
      gl.uniform4fv(names[1],angles);gl.uniform4fv(names[2],motion);
      gl.drawElementsInstanced(gl.TRIANGLES,is.length,gl.UNSIGNED_SHORT,0,156);
    };
  }
  const D=Math.PI/180;
  const ease=t=>t*t*(3-2*t);
  const unit=t=>Math.max(0,Math.min(1,t));
  window.createRotor=(canvas,still)=>{
    let tried=false,render;
    function fail(){render=null;canvas.hidden=true;still.hidden=false;still.style.opacity=1}
    function prepare(){
      if(tried)return;
      tried=true;
      try{render=hardware(canvas,fail)}catch(_){fail()}
    }
    const draw=(w,h,x,y,size,t,offset=0)=>{
      // The first few millimetres of scrolling are a rigid roll. At the
      // crossover both the still and the live mesh have the same outline.
      const a=unit((t-.060)/.94),z=ease(unit(a/.74));
      const pitch=(42-40*z+9*Math.sin(a*Math.PI*2))*D;
      const yaw=(25-28*z-17*Math.sin(a*Math.PI))*D;
      const turn=79*t+106*t*t, roll=(26+turn-offset)*D;
      const twist=(22+87*z+44*a)*D;
      const spread=ease(unit((a-.4)/.56));
      const spin=1.80*a+.3*z;
      const blend=ease(unit(t/.060));
      if(t>0)prepare();
      // Keep the high-sample ray-traced still on first paint. Its silhouette
      // must not linger when the leaves start rotating.
      if(render && t>0){
        canvas.hidden=false;
        render(w,h,x,y,size,[pitch,yaw,roll,twist],[spread,spin,a,.062*z]);
        canvas.style.opacity=String(blend);
      }else canvas.hidden=true;
      still.hidden=!!render&&t>=.06;
      if(!still.hidden){
        const stillTurn=offset+(render?-turn:-191*t);
        still.style.opacity='1';
        still.style.width=still.style.height=size+'px';
        still.style.transform='translate3d('+(x-size/2)+'px,'+(y-size/2)+'px,0) rotate('+stillTurn+'deg)'+(render?'':' rotateX('+(-a*20)+'deg) rotateY('+(a*21)+'deg)');
      }
    };
    return {draw,prepare,hide(){canvas.hidden=true;still.hidden=true}};
  };
})();
