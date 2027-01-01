// Разрез: плоскость режет только выбранное здание вместе с этажами и мебелью, место среза — красная штриховка
window.Cut=ctx=>{'use strict';
const{map,cam,THREE,scene,models,hint,repaint}=ctx,V3=THREE.Vector3,rad=Math.PI/180,$=s=>document.querySelector(s),coarse=matchMedia('(pointer:coarse)').matches;
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const a in p)a in e?e[a]=p[a]:e.setAttribute(a,p[a]);e.append(...k);return e};
const GAP=.65,plane=new THREE.Plane(new V3(0,1,0),0),btn=$('#mX');let on=null,data=null,mode='long',pos=.5,turn=0,flip=false,busy=false,st=null,fine=0,raf=0;
/* ---------- панель и ручки ---------- */
const MODES=[['top','Сверху'],['long','Вдоль'],['cross','Поперёк']],segs=MODES.map(([k,t])=>el('button',{type:'button',textContent:t,onclick:()=>{mode=k;turn=0;flip=false;pos=k==='top'?.62:.5;update();face()}}));
const sl=(t,min,max,step,f)=>{const v=el('b'),r=el('input',{type:'range',min,max,step,'aria-label':t,oninput:()=>f(+r.value)});return{r,v,row:el('label',{className:'sl'},el('span',{textContent:t}),r,v)}};
const S=sl('Сдвиг',0,1000,1,v=>{pos=mode==='top'?1-v/1000:v/1000;update()}),A=sl('Поворот',-90,90,1,v=>{turn=Math.abs(v)<3?0:v;update()}),other=el('button',{type:'button',textContent:'Другая сторона',onclick:()=>{flip=!flip;update();face()}});
const box=el('section',{id:'cutbox',hidden:true},el('div',{className:'row'},...segs,other,el('button',{type:'button',className:'x',textContent:'×','aria-label':'Убрать разрез',onclick:()=>off()})),S.row,A.row),
  ARROW='<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><path d="M22 3l8 10h-5v18h5l-8 10-8-10h5V13h-5z"/></svg>',ROT='<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><path d="M33 22a11 11 0 1 1-4-8.500" fill="none" stroke-width="4"/><path d="M33 5v12H21z"/></svg>',
  hm=el('button',{type:'button',className:'cuth',innerHTML:ARROW,title:'Тяните, чтобы сдвинуть разрез','aria-label':'Сдвинуть разрез'}),hr=el('button',{type:'button',className:'cuth',innerHTML:ROT,title:'Тяните, чтобы повернуть разрез','aria-label':'Повернуть разрез'}),hands=el('div',{id:'cuthands',hidden:true},hm,hr);
document.body.append(hands,box);
const layout=()=>{const a=$('#meas'),t=(a.hidden?$('#tools'):a).getBoundingClientRect().top;box.style.bottom=innerHeight-t+8+'px'};new ResizeObserver(layout).observe($('#meas'));addEventListener('resize',layout);

/* ---------- здание как набор треугольников в координатах модели ---------- */
function gather(g,inner){const ext=g.root.children[0];g.root.updateMatrixWorld(true);if(inner){inner.matrix.copy(ext.matrixWorld);inner.updateMatrixWorld(true)}const inv=ext.matrixWorld.clone().invert(),T=[],K=[],B=[],m=new THREE.Matrix4(),v=new V3(),lo=new V3(1e9,1e9,1e9),hi=lo.clone().negate();
  for(const r of[ext,inner])r?.traverse(n=>{if(!n.isMesh||!n.visible)return;const q=[].concat(n.material)[0],nm=q.name||'';m.copy(inv).multiply(n.matrixWorld);
    if(n.isInstancedMesh){if(nm==='fit'){const e=new THREE.Matrix4();for(let i=0;i<n.count;i++){n.getMatrixAt(i,e);B.push(...e.premultiply(m).elements)}}return}
    if(nm==='sign'||nm==='walkway')return;const p=n.geometry.attributes.position,I=n.geometry.index,N=I?I.count:p.count,P=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m).toArray(P,i*3);if(r===ext){lo.min(v);hi.max(v)}}
    const k=/glass|^es/.test(nm)||q.transparent?0:1;for(let i=0;i<N;i+=3){for(let j=0;j<3;j++){const a=(I?I.getX(i+j):i+j)*3;T.push(P[a],P[a+1],P[a+2])}K.push(k)}});
  // направление здания: поворот, при котором его рамка самая маленькая
  let best=[1e18,0];for(let d=0;d<90;d++){const s=Math.sin(d*rad),c=Math.cos(d*rad);let a=1e9,b=-1e9,e=1e9,f=-1e9;for(let i=0;i<T.length;i+=27){const x=T[i],z=T[i+2],u=x*s-z*c,w=x*c+z*s;a=Math.min(a,u);b=Math.max(b,u);e=Math.min(e,w);f=Math.max(f,w)}const q=(b-a)*(f-e);if(q<best[0])best=[q,d,b-a>=f-e]}
  const a=(best[1]+(best[2]?0:90))*rad,u=new V3(Math.sin(a),0,-Math.cos(a)),w=new V3(Math.cos(a),0,Math.sin(a));let b=[1e9,-1e9,1e9,-1e9];for(let i=0;i<T.length;i+=3){const p=T[i]*u.x+T[i+2]*u.z,q=T[i]*w.x+T[i+2]*w.z;b=[Math.min(b[0],p),Math.max(b[1],p),Math.min(b[2],q),Math.max(b[3],q)]}
  return{T:new Float32Array(T),K:new Uint8Array(K),B:new Float32Array(B),u,w,b,lo,hi,ext,inner,g}}
// углы здания в осях модели
const corners=()=>{const{u,w,b,lo,hi}=data,o=[];for(const p of[b[0],b[1]])for(const q of[b[2],b[3]])for(const y of[Math.max(-.5,lo.y),hi.y])o.push(new V3(u.x*p+w.x*q,y,u.z*p+w.z*q));return o};

/* ---------- плоскость ---------- */
function solve(){const{u,w}=data,up=new V3(0,1,0),t=turn*rad,n=mode==='top'?up.clone().negate().applyAxisAngle(u,t):(mode==='long'?w:u).clone().applyAxisAngle(up,t);if(flip)n.negate();
  const U=mode==='top'?u.clone():new V3().crossVectors(up,n).normalize(),W=new V3().crossVectors(n,U).normalize();if(mode!=='top'&&W.y<0){W.negate();U.negate()}
  const C=corners(),r=a=>{const q=C.map(p=>p.dot(a));return[Math.min(...q),Math.max(...q)]},[n0,n1]=r(n),k=flip||mode==='top'?1-pos:pos,c=-(n0+(n1-n0)*k)-.0007,M=2.5,[u0,u1]=r(U),[v0,v1]=r(W);
  return{n,U,W,c,o:n.clone().multiplyScalar(-c),u0:u0-M,u1:u1+M,v0:v0-(mode==='top'?M:0),v1:v1+M,len:n1-n0,n0}}
function slice(s,res){const{T,K,B}=data,w=Math.min(4096,Math.ceil((s.u1-s.u0)*res)),h=Math.min(4096,Math.ceil((s.v1-s.v0)*res)),L=new Uint8Array(w*h),out=new Uint8Array(w*h*2),{n,U,W,c}=s,kx=w/(s.u1-s.u0),ky=h/(s.v1-s.v0);
  const line=(a,b,e,f,k)=>{const q=Math.max(1,Math.ceil(Math.max(Math.abs(e-a),Math.abs(f-b))*1.2)),dx=(e-a)/q,dy=(f-b)/q;for(let i=0;i<=q;i++,a+=dx,b+=dy){const x=a|0,y=b|0;if(x>=0&&y>=0&&x<w&&y<h)L[y*w+x]|=k}};
  const X=(x,y,z)=>(x*U.x+y*U.y+z*U.z-s.u0)*kx,Y=(x,y,z)=>(x*W.x+y*W.y+z*W.z-s.v0)*ky,p=[0,0,0,0];
  for(let i=0,t=0;i<T.length;i+=9,t++){const a=T[i]*n.x+T[i+1]*n.y+T[i+2]*n.z+c,b=T[i+3]*n.x+T[i+4]*n.y+T[i+5]*n.z+c,e=T[i+6]*n.x+T[i+7]*n.y+T[i+8]*n.z+c;if((a>0)===(b>0)&&(b>0)===(e>0))continue;let j=0;
    const cut=(d,f,m,q)=>{if((d>0)===(f>0))return;const k=d/(d-f),x=T[m]+(T[q]-T[m])*k,y=T[m+1]+(T[q+1]-T[m+1])*k,z=T[m+2]+(T[q+2]-T[m+2])*k;p[j++]=X(x,y,z);p[j++]=Y(x,y,z)};cut(a,b,i,i+3);cut(b,e,i+3,i+6);cut(e,a,i+6,i);line(p[0],p[1],p[2],p[3],K[t]?1:2)}
  // стены и перекрытия: между двумя близкими линиями — материал
  const gx=Math.ceil(GAP*kx),gy=Math.ceil(GAP*ky);for(let y=0;y<h;y++){let q=-1e9;for(let x=0,i=y*w;x<w;x++,i++)if(L[i]&1){if(x-q>1&&x-q<=gx)for(let k=i-(x-q)+1;k<i;k++)L[k]|=4;q=x}}
  for(let x=0;x<w;x++){let q=-1e9;for(let y=0,i=x;y<h;y++,i+=w)if(L[i]&1){if(y-q>1&&y-q<=gy)for(let k=i-(y-q-1)*w;k<i;k+=w)L[k]|=4;q=y}}
  // мебель из коробок: срез каждой коробки — выпуклый многоугольник
  const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],P=new Float64Array(24),D=new Float64Array(8);
  for(let i=0;i<B.length;i+=16){const d=B[i+12]*n.x+B[i+13]*n.y+B[i+14]*n.z+c,r=(Math.abs(B[i]*n.x+B[i+1]*n.y+B[i+2]*n.z)+Math.abs(B[i+4]*n.x+B[i+5]*n.y+B[i+6]*n.z)+Math.abs(B[i+8]*n.x+B[i+9]*n.y+B[i+10]*n.z))/2;if(Math.abs(d)>=r)continue;
    for(let k=0;k<8;k++){const a=(k&1)-.5,b=(k>>1&1)-.5,e=(k>>2)-.5;for(let j=0;j<3;j++)P[k*3+j]=B[i+12+j]+B[i+j]*a+B[i+4+j]*b+B[i+8+j]*e;D[k]=P[k*3]*n.x+P[k*3+1]*n.y+P[k*3+2]*n.z+c}
    const q=[];for(const[a,b]of E)if((D[a]>0)!==(D[b]>0)){const t=D[a]/(D[a]-D[b]),x=P[a*3]+(P[b*3]-P[a*3])*t,y=P[a*3+1]+(P[b*3+1]-P[a*3+1])*t,z=P[a*3+2]+(P[b*3+2]-P[a*3+2])*t;q.push([X(x,y,z),Y(x,y,z)])}if(q.length<3)continue;
    const mx=q.reduce((a,b)=>a+b[0],0)/q.length,my=q.reduce((a,b)=>a+b[1],0)/q.length;q.sort((a,b)=>Math.atan2(a[1]-my,a[0]-mx)-Math.atan2(b[1]-my,b[0]-mx));
    const y0=Math.max(0,Math.floor(Math.min(...q.map(e=>e[1])))),y1=Math.min(h-1,Math.floor(Math.max(...q.map(e=>e[1]))));for(let y=y0;y<=y1;y++){let a=1e9,b=-1e9;q.forEach((e,j)=>{const f=q[(j+1)%q.length];if((e[1]>y+.5)!==(f[1]>y+.5)){const x=e[0]+(f[0]-e[0])*(y+.5-e[1])/(f[1]-e[1]);a=Math.min(a,x);b=Math.max(b,x)}});for(let x=Math.max(0,a|0);x<=Math.min(w-1,b|0);x++)L[y*w+x]|=4}
    q.forEach((e,j)=>{const f=q[(j+1)%q.length];line(e[0],e[1],f[0],f[1],2)})}
  for(let i=0;i<L.length;i++){if(L[i]&3)out[i*2]=255;if(L[i])out[i*2+1]=255}
  const t=new THREE.DataTexture(out,w,h,THREE.RGFormat,THREE.UnsignedByteType);t.unpackAlignment=1;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-60,uniforms:{t:{value:null},z:{value:new THREE.Vector2()},m:{value:.1}},
  vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 q;uniform sampler2D t;uniform vec2 z;uniform float m;
    void main(){vec2 c=texture2D(t,q).rg,p=q*z,e=min(p,z-p);vec3 red=vec3(.83,.09,.12);float per=exp2(ceil(log2(m*6.))),fine=exp2(ceil(log2(m*4.2)*2.)/2.),k0=(p.x+p.y)/fine,h=abs(fract(k0)-.5)*2.,aa=clamp(fwidth(k0)*1.2,.08,.9),w=mix(smoothstep(.5-aa,.5+aa,h),.55,smoothstep(.45,.8,fwidth(k0)));
      vec2 o=m*.6/z;float g=max(max(texture2D(t,q+vec2(o.x,0.)).r,texture2D(t,q-vec2(o.x,0.)).r),max(texture2D(t,q+vec2(0.,o.y)).r,texture2D(t,q-vec2(0.,o.y)).r)),f=smoothstep(.3,.6,c.g),l=smoothstep(.12,.4,max(c.r,g));vec3 col=mix(mix(vec3(1.,.84,.82),red,w),red,l);float a=max(f,l);
      // рамка плоскости: красный штрих-пунктир
      float b=min(e.x,e.y),s=e.x<e.y?p.y:p.x,k=fract(s/(per*6.)),d=step(k,.58)+step(.74,k)*step(k,.84);float r=(1.-smoothstep(m*3.,m*4.,b))*d;col=mix(mix(vec3(.85,.3,.3),col,step(.02,a)),red,r);a=max(max(a,r),.05);gl_FragColor=vec4(col,a);}`});
const quad=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);quad.matrixAutoUpdate=false;quad.renderOrder=6;quad.frustumCulled=false;quad.userData.nosun=true;
const paint=res=>{mat.uniforms.t.value?.dispose();mat.uniforms.t.value=slice(st,res)};
function update(){if(!on)return;if(raf)return;raf=requestAnimationFrame(()=>{raf=0;if(!on)return;st=solve();const X=data.ext.matrixWorld,s=st,w=s.u1-s.u0,h=s.v1-s.v0;plane.normal.copy(s.n);plane.constant=s.c;plane.applyMatrix4(X);
  const c=s.o.clone().addScaledVector(s.U,(s.u0+s.u1)/2).addScaledVector(s.W,(s.v0+s.v1)/2).addScaledVector(s.n,-.004);quad.matrix.makeBasis(s.U.clone().multiplyScalar(w),s.W.clone().multiplyScalar(h),s.n).setPosition(c).premultiply(X);quad.matrixWorldNeedsUpdate=true;mat.uniforms.z.value.set(w,h);
  paint(coarse?9:13);clearTimeout(fine);fine=setTimeout(()=>{if(on){paint(coarse?18:30);repaint()}},140);ctx.touch();bar();repaint()})}
function bar(){segs.forEach((b,i)=>b.setAttribute('aria-pressed',MODES[i][0]===mode));other.setAttribute('aria-pressed',flip);other.disabled=mode==='top';S.r.value=Math.round((mode==='top'?1-pos:pos)*1000);A.r.value=turn;A.v.textContent=turn+'°';const C=corners().map(p=>p.dot(st.n)),len=Math.max(...C)-Math.min(...C);S.v.textContent=(mode==='top'&&!turn?data.lo.y+.0+(Math.max(-.5,data.lo.y)-data.lo.y)+len*pos:len*pos).toFixed(1)+' м'}
/* ---------- ручки прямо на плоскости ---------- */
const proj=p=>{const e=cam.projectionMatrix.elements,f=i=>e[i]*p.x+e[i+4]*p.y+e[i+8]*p.z+e[i+12],w=f(3);return{w,x:(f(0)/w+1)/2*innerWidth,y:(1-f(1)/w)/2*innerHeight}};
const at=(u,v,k=0)=>st.o.clone().addScaledVector(st.U,u).addScaledVector(st.W,v).addScaledVector(st.n,k).applyMatrix4(data.ext.matrixWorld);let axis=null;
function frame(){if(!on||!st)return;const mpp=40075016.7*Math.cos(map.getCenter().lat*rad)/(512*2**map.getZoom());mat.uniforms.m.value=mpp;const mid=(st.u0+st.u1)/2,vm=(st.v0+st.v1)/2,top=mode==='top',a=top?at(st.u1,vm):at(mid,st.v1),b=top?at(st.u1,vm,1):at(mid,st.v1,1),r=top?at(st.u0,vm):at(st.u1,st.v1),p=proj(a),q=proj(b),z=proj(r);axis=[q.x-p.x,q.y-p.y];
  const put=(h,c,g)=>{const ok=c.w>0;h.style.visibility=ok?'':'hidden';if(!ok)return;const x=Math.max(28,Math.min(innerWidth-28,c.x)),y=Math.max(28,Math.min(box.getBoundingClientRect().top-30,c.y));h.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${g}rad)`};put(hm,p,Math.atan2(axis[1],axis[0])+Math.PI/2);put(hr,z,0)}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),shift=m=>{const k=m/st.len;pos=clamp(pos+(flip||mode==='top'?-k:k),0,1);update()};
const drag=(h,f)=>{let l=null;h.onpointerdown=e=>{e.preventDefault();ctx.stop();h.focus({preventScroll:true});h.setPointerCapture(e.pointerId);l=[e.clientX,e.clientY]};h.onpointermove=e=>{if(!l)return;f(e.clientX-l[0],e.clientY-l[1]);l=[e.clientX,e.clientY]};h.onpointerup=h.onpointercancel=()=>{l=null;if(Math.abs(turn)<3){turn=0;update()}}};
drag(hm,(x,y)=>{const[a,b]=axis,n=Math.max(36,a*a+b*b);shift(clamp((x*a+y*b)/n,-6,6))});drag(hr,(x,y)=>{turn=clamp(turn+(mode==='top'?-y:x)*.35,-90,90);turn=Math.round(turn*10)/10;update()});
const key=(h,f)=>h.onkeydown=e=>{const k={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!k)return;e.preventDefault();e.stopPropagation();f(k*(e.shiftKey?5:1))};key(hm,k=>shift((flip||mode==='top'?-1:1)*k*.2));key(hr,k=>{turn=clamp(turn+k,-90,90);update()});

// сверху ползунок ведёт срез вниз, а клавиши вверх и вниз двигают его как на экране
S.r.onkeydown=e=>{const k={ArrowUp:1,ArrowDown:-1}[e.key];if(k&&mode==='top'){e.preventDefault();shift(-k*.2)}};

/* ---------- включить и убрать ---------- */
const clip=v=>{for(const r of[data.ext,data.inner])r?.traverse(n=>{if(n.isMesh)for(const m of[].concat(n.material)){m.clippingPlanes=v?[plane]:null;m.clipShadows=!!v;m.needsUpdate=true}})};
const face=()=>{const n=solve().n.clone().transformDirection(data.ext.matrixWorld);ctx.look(on,mode==='top'?null:Math.atan2(n.x,-n.z)/rad+22,mode==='top'?48:58)};
async function show(){if(busy)return;const o=ctx.pick();if(!o)return hint('Выберите здание, у которого есть 3D модель.');busy=true;btn.setAttribute('aria-pressed',true);try{hint('Собираю здание целиком…',true);await ctx.ensure(o);const g=models.get(o.id);if(!g)throw Error('model');if(!g.inner){const i=await ctx.inside(o);if(i){i.matrixAutoUpdate=false;i.traverse(n=>{if(n.isMesh)for(const m of[].concat(n.material)){const k=m.name==='fit'?[-2,-400]:m.name==='floor'?[-1,-100]:[1,60];m.polygonOffset=true;m.polygonOffsetFactor=k[0];m.polygonOffsetUnits=k[1]}});g.inner=i}}
    if(models.get(o.id)!==g)throw Error('model');ctx.begin(o);on=o;data=g.cut??=gather(g,g.inner);if(g.inner){g.inner.matrix.copy(data.ext.matrixWorld);g.inner.matrixWorldNeedsUpdate=true;scene.add(g.inner)}clip(true);scene.add(quad);mode='long';pos=.5;turn=0;flip=false;document.body.classList.add('cutting');box.hidden=hands.hidden=false;layout();ctx.mark();update();face();hint('')}
  catch(e){console.warn(e);hint('Разрез не открылся. Проверьте, что модель на месте.');on?off():btn.setAttribute('aria-pressed',false)}finally{busy=false}}
function off(){if(!on)return;clearTimeout(fine);clip(false);if(data.inner)scene.remove(data.inner);scene.remove(quad);mat.uniforms.t.value?.dispose();mat.uniforms.t.value=null;on=data=st=null;document.body.classList.remove('cutting');box.hidden=hands.hidden=true;btn.setAttribute('aria-pressed',false);ctx.mark();repaint()}
btn.onclick=()=>on?off():show();
addEventListener('keydown',e=>{if(e.key==='Escape'&&on){e.stopImmediatePropagation();off()}},true);
return{get on(){return on},off,frame,set(m,p,t=0,f=false){mode=m;pos=p;turn=t;flip=f&&m!=='top';update();face()},get info(){return{mode,pos,turn,flip,st,tris:data?.K.length,boxes:data&&data.B.length/16}},time(res){const t=performance.now();slice(st,res).dispose();return performance.now()-t}}};