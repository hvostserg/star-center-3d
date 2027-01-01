// Качественный кадр: много проходов с мягкими тенями от потолочных ламп, отражённый свет и блики на полу
window.Shot=(()=>{'use strict';const {THREE}=V,v=(x,y,z)=>new THREE.Vector3(x,y,z);
const VS='varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad=(fs,u)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 q;'+fs,uniforms:u,depthTest:false,depthWrite:false}));m.frustumCulled=false;const s=new THREE.Scene();s.add(m);return{s,u,free(){m.geometry.dispose();m.material.dispose()}}};
async function take({R,scene,cam,solid,foot,from,hide=[],lamps=[],keep=null,w=3840,h=2160,passes=160,tiles=true,ang=0,onStep,stopped=()=>false}){
  w=Math.min(w,R.capabilities.maxTextureSize);const F=THREE.FloatType,H=THREE.HalfFloatType,rt=(a,b,type,o={})=>new THREE.WebGLRenderTarget(a,b,{type,depthBuffer:false,...o}),ocam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const rw=w>>1,rh=h>>1,old={auto:R.shadowMap.autoUpdate,clip:R.clippingPlanes,on:R.shadowMap.enabled,type:R.shadowMap.type},undo=[];
  const T={pass:rt(w,h,H,{depthBuffer:true}),a:rt(w,h,F),b:rt(w,h,F),rp:rt(rw,rh,H,{depthBuffer:true}),ra:rt(rw,rh,F),rb:rt(rw,rh,F),mp:rt(w,h,H,{depthBuffer:true}),ma:rt(w,h,H),mb:rt(w,h,H),tiny:rt(64,36,F),out:rt(w,h,THREE.UnsignedByteType)};
  // свет этого кадра вместо обычного
  const lit=[];scene.traverse(n=>{if(n.isLight&&n.visible&&n!==keep){n.visible=false;undo.push(()=>n.visible=true)}
    if(n.isMesh){const c=n.castShadow,r=n.receiveShadow,m=[].concat(n.material)[0],see=/glass|^see$/.test(m.name)||m.transparent;n.castShadow=!see&&!hide.includes(n);n.receiveShadow=true;undo.push(()=>{n.castShadow=c;n.receiveShadow=r});if(see)lit.push(n)}});
  for(const n of hide){const o=n.visible;n.visible=false;undo.push(()=>n.visible=o)}
  const mk=(I,color,ang)=>{const l=new THREE.SpotLight(color,I,45,ang,1,2);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.camera.near=.06;l.shadow.camera.far=45;l.shadow.bias=-.0015;l.shadow.normalBias=.035;l.shadow.radius=2;scene.add(l,l.target);undo.push(()=>{scene.remove(l,l.target);l.shadow.map?.dispose();l.dispose()});return l};
  const down=[0,1,2,3].map(()=>mk(60,0xfff6ea,1.25)),up=[0,1,2].map(()=>mk(22,0xfff1e2,1.3)),amb=new THREE.HemisphereLight(0xffffff,0xf3ece0,.1);scene.add(amb);undo.push(()=>scene.remove(amb));
  R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.shadowMap.autoUpdate=false;
  // места ламп: точки потолка вокруг камеры, где под ними есть пол
  const ray=new THREE.Raycaster(),fwd=v(0,0,-1).applyQuaternion(cam.quaternion),bodies=solid.filter(n=>!/glass/.test([].concat(n.material)[0].name)),D=[],U=[];
  const c0=cam.position.clone().addScaledVector(v(fwd.x,0,fwd.z).normalize(),12),sa=Math.sin(-ang),ca=Math.cos(-ang),at=(a,b)=>[a*sa+b*ca,-a*ca+b*sa],P=[],u0=c0.x*sa-c0.z*ca,v0=c0.x*ca+c0.z*sa,up1=(x,z)=>{ray.far=9;ray.set(v(x,foot+2.2,z),v(0,1,0));return ray.intersectObjects(bodies,false)[0]?.point.y};
  // светильники ровной сеткой вдоль здания: только там, где над панелью ровный потолок
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){const gu=(Math.round(u0/3.2)+i)*3.2,gv=(Math.round(v0/3.2)+j)*3.2;for(const o of[0,.7,-.7]){const[x,z]=at(gu,gv+o);ray.far=6;ray.set(v(x,from,z),v(0,-1,0));const a=ray.intersectObjects(bodies,false)[0];if(!a||a.point.y>foot+1.3||a.point.y<foot-1)break;const h=[[-.7,-.2],[.7,-.2],[-.7,.2],[.7,.2]].map(([p,q])=>{const[X,Z]=at(gu+p,gv+o+q);return up1(X,Z)});if(h.some(y=>y==null||Math.abs(y-h[0])>.03))continue;P.push([gu,gv+o,h[0]]);break}}
  for(let k=0;k<6;k++)for(const[a,b,y]of P){const[x,z]=at(a+(k/5-.5)*1.1,b);D.push(v(x,y-.09,z))}
  for(let i=1;i<1600&&U.length<560;i++){const r=26*Math.sqrt(i*.7548776662%1),t=i*.5698402910%1*Math.PI*2,x=c0.x+Math.cos(t)*r,z=c0.z+Math.sin(t)*r;ray.far=6;ray.set(v(x,from,z),v(0,-1,0));const a=ray.intersectObjects(bodies,false)[0];if(a&&a.point.y<foot+1.3)U.push(v(x,a.point.y+.04,z))}
  if(P.length){const I=new THREE.InstancedMesh(new THREE.BoxGeometry(.28,.05,1.2),new THREE.MeshBasicMaterial({name:'see',color:new THREE.Color(1.6,1.55,1.45)}),P.length),m=new THREE.Matrix4();P.forEach(([a,b,y],i)=>{const[x,z]=at(a,b);I.setMatrixAt(i,m.makeRotationY(Math.atan2(sa,-ca)).setPosition(x,y-.03,z))});I.frustumCulled=false;scene.add(I);undo.push(()=>{scene.remove(I);I.geometry.dispose();I.material.dispose();I.dispose()})}
  if(!U.length)U.push(v(cam.position.x,foot+.05,cam.position.z));
  if(!D.length){D.push(cam.position.clone().add(v(0,1,0)))}
  const sum=quad('uniform sampler2D a,b;void main(){gl_FragColor=texture2D(a,q)+vec4(min(texture2D(b,q).rgb,vec3(3.)),1.);}',{a:{value:null},b:{value:null}}),copy=quad('uniform sampler2D a;uniform float k;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)s+=texture2D(a,q+(vec2(float(i),float(j))-1.5)/vec2(256.,144.)).rgb;gl_FragColor=vec4(s/16.*k,1.);}',{a:{value:null},k:{value:1}});
  const blit=(q,t)=>{R.setRenderTarget(t);R.render(q.s,ocam)};
  const cc=cam.clone();cc.aspect=w/h;cc.updateProjectionMatrix();const e=new THREE.Euler().setFromQuaternion(cam.quaternion,'YXZ'),mir=cc.clone(),plane=new THREE.Plane(v(0,1,0),-(foot+.004));
  const mask=new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexShader:'varying vec3 p;void main(){vec4 t=vec4(position,1.);\n#ifdef USE_INSTANCING\nt=instanceMatrix*t;\n#endif\nt=modelMatrix*t;p=t.xyz;gl_Position=projectionMatrix*viewMatrix*t;}',fragmentShader:'varying vec3 p;uniform float f;void main(){float k=step(abs(p.y-f),.006);gl_FragColor=vec4(vec3(k),1.);}',uniforms:{f:{value:foot}}});
  const g=(i,b)=>{let r=0,k=1/b;for(;i;i=i/b|0,k/=b)r+=i%b*k;return r},clear=t=>{R.setRenderTarget(t);R.clear()},bg=scene.background,fog=scene.fog;
  const alive=()=>{if(stopped())throw Error('stop')};
  // шаг без общих делителей с числом ламп, иначе свет идёт только от нескольких
  const nod=(a,b)=>b?nod(b,a%b):a,co=(k,n)=>{while(nod(k,n)>1)k++;return k},sd=co(37,D.length),su=co(53,U.length);
  const pass=(i,n)=>{down.forEach((l,k)=>{const p=D[(i*4+k)*sd%D.length];l.position.copy(p);l.target.position.set(p.x,p.y-3,p.z)});up.forEach((l,k)=>{const p=U[(i*3+k)*su%U.length];l.position.copy(p);l.target.position.set(p.x,p.y+3,p.z)});
    const jx=g(i+1,2)-.5,jy=g(i+1,3)-.5;cc.setViewOffset(w,h,jx,jy,w,h);R.shadowMap.needsUpdate=true;R.setRenderTarget(T.pass);R.render(scene,cc);sum.u.a.value=T.a.texture;sum.u.b.value=T.pass.texture;blit(sum,T.b);[T.a,T.b]=[T.b,T.a];
    if(!n)return;
    mir.position.set(cam.position.x,2*foot-cam.position.y,cam.position.z);mir.rotation.set(-e.x+(g(i+1,5)-.5)*.02,e.y+(g(i+1,7)-.5)*.008,0,'YXZ');mir.updateMatrixWorld();R.clippingPlanes=[plane];R.setRenderTarget(T.rp);R.render(scene,mir);R.clippingPlanes=old.clip;sum.u.a.value=T.ra.texture;sum.u.b.value=T.rp.texture;blit(sum,T.rb);[T.ra,T.rb]=[T.rb,T.ra];
    if(i<16){const o=lit.filter(n=>n.visible);o.forEach(n=>n.visible=false);scene.overrideMaterial=mask;scene.background=null;scene.fog=null;R.setRenderTarget(T.mp);R.clear();R.render(scene,cc);scene.overrideMaterial=null;scene.background=bg;scene.fog=fog;o.forEach(n=>n.visible=true);sum.u.a.value=T.ma.texture;sum.u.b.value=T.mp.texture;blit(sum,T.mb);[T.ma,T.mb]=[T.mb,T.ma]}};
  const nap=()=>new Promise(r=>setTimeout(r)),hold=R.getClearColor(new THREE.Color()),ha=R.getClearAlpha();R.setClearColor(0,0);
  try{
    // подбор яркости по пробным проходам
    for(let k=0;k<2;k++){for(const t of[T.a,T.b])clear(t);for(let i=0;i<20;i++)pass(i*7+3,0);copy.u.a.value=T.a.texture;copy.u.k.value=1/20;blit(copy,T.tiny);const px=new Float32Array(64*36*4);R.readRenderTargetPixels(T.tiny,0,0,64,36,px);let s=0;for(let i=0;i<px.length;i+=4)s+=Math.log(.02+px[i]*.21+px[i+1]*.72+px[i+2]*.07);const q=.46/Math.exp(s/(px.length/4));for(const l of[...down,...up,amb])l.intensity*=Math.min(12,Math.max(.08,q));await nap();alive()}
    for(const t of[T.a,T.b,T.ra,T.rb,T.ma,T.mb])clear(t);
    for(let i=0;i<passes;i++){pass(i,1);if(i%4===3){onStep?.((i+1)/passes);await nap();alive()}}
    const fin=quad(`uniform sampler2D c,r,m;uniform mat4 ip,cw;uniform vec3 o;uniform float f,n,tl,an;uniform vec2 px;
      vec3 tm(vec3 x){float p=max(x.r,max(x.g,x.b)),s=.72;if(p<s)return x;float d=1.-s,np=1.-d*d/(p+d-s);x*=np/p;float g=1.-1./(.15*(p-np)+1.);return mix(x,vec3(np),g);}
      void main(){vec3 c0=texture2D(c,q).rgb/n;float k=texture2D(m,q).r/16.;
      vec4 e=ip*vec4(q*2.-1.,1.,1.);vec3 d=normalize((cw*vec4(e.xyz/e.w,0.)).xyz);
      if(k>.001&&d.y<-.001){float t=(f-o.y)/d.y;vec2 p=(o+d*t).xz;p=mat2(cos(an),sin(an),-sin(an),cos(an))*p;
        vec2 s=vec2(1.2,.6),fw=vec2(t*px.y*1.2/max(-d.y,.05)),a=abs(fract(p/s+.5)-.5)*s;float w=.0025,j=max((1.-smoothstep(w,w+fw.x,a.x))*min(1.,w*2./fw.x),(1.-smoothstep(w,w+fw.y,a.y))*min(1.,w*2./fw.y));
        vec2 id=floor(p/s);float rn=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);c0*=mix(1.,(1.-.38*j)*(.965+.05*rn*exp(-t*.05)),k*tl);
        float fr=.045+.75*pow(1.+d.y,5.);vec3 rf=vec3(0.);for(int i=0;i<9;i++)rf+=texture2D(r,vec2(q.x,1.-q.y)+(vec2(mod(float(i),3.),floor(float(i)/3.))-1.)*px*vec2(1.5,2.5)).rgb;c0=mix(c0,rf/9./n,k*fr*.85);}
      c0=tm(c0*1.06);c0=mix(12.92*c0,1.055*pow(max(c0,0.),vec3(1./2.4))-.055,step(.0031308,c0));c0=mix(c0,c0*c0*(3.-2.*c0),.42);c0+=(fract(sin(dot(q,vec2(127.1,311.7)))*43758.5)-.5)/255.;gl_FragColor=vec4(c0,1.);}`,
      {c:{value:T.a.texture},r:{value:T.ra.texture},m:{value:T.ma.texture},ip:{value:cam.clone().projectionMatrixInverse},cw:{value:cam.matrixWorld},o:{value:cam.position},f:{value:foot},n:{value:passes},tl:{value:tiles?1:0},an:{value:ang},px:{value:new THREE.Vector2(1/w,1/h)}});
    cc.clearViewOffset();cc.updateProjectionMatrix();fin.u.ip.value=cc.projectionMatrixInverse;blit(fin,T.out);fin.free();
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d'),rowsN=Math.ceil(h/8);for(let y=0;y<h;y+=rowsN){const n=Math.min(rowsN,h-y),b=new Uint8Array(w*n*4),im=x.createImageData(w,n);R.readRenderTargetPixels(T.out,0,y,w,n,b);for(let r=0;r<n;r++)im.data.set(b.subarray(r*w*4,(r+1)*w*4),(n-1-r)*w*4);x.putImageData(im,0,h-y-n)}
    return await new Promise(r=>cv.toBlob(r,'image/jpeg',.94));
  }finally{undo.reverse().forEach(f=>f());scene.overrideMaterial=null;scene.background=bg;scene.fog=fog;R.clippingPlanes=old.clip;R.shadowMap.enabled=old.on;R.shadowMap.type=old.type;R.shadowMap.autoUpdate=old.auto;R.setRenderTarget(null);R.setClearColor(hold,ha);Object.values(T).forEach(t=>t.dispose());sum.free();copy.free();mask.dispose()}
}
const save=(b,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
return{take,save}})();
