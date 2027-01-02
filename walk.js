// Вход внутрь здания: пролёт камеры от карты через дверь и прогулка по первому этажу
window.Walk=(()=>{'use strict';
const {THREE,GLTFLoader,MeshoptDecoder}=V,rad=Math.PI/180;
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const i in p)i.startsWith('aria')?e.setAttribute(i,p[i]):e[i]=p[i];e.append(...k);return e};
const parse=b=>new Promise((ok,no)=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(b.slice(0),'',ok,no));
const bytes=s=>{const a=atob(s),u=new Uint8Array(a.length);for(let i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u.buffer};
const EYE=1.65,ease=t=>t*t*(3-2*t);
// карта -> координаты модели
const conv=(o,d)=>{const kx=111320*Math.cos(o.lat*rad),ky=110900,c=Math.cos(-o.rot*rad),s=Math.sin(-o.rot*rad);
  return{to:(lng,lat)=>{const x=(lng-o.lng)*kx,y=(lat-o.lat)*ky;return[x*c+y*s+d.c[0],-(-x*s+y*c)+d.c[1]]},
    from:(X,Z)=>{const a=X-d.c[0],b=-(Z-d.c[1]),C=Math.cos(o.rot*rad),S=Math.sin(o.rot*rad);return[o.lng+(a*C+b*S)/kx,o.lat+(-a*S+b*C)/ky]}}};
// ракурс карты перед входом: смотрим на дверь снаружи
const approach=(o,d,top)=>top?{center:conv(o,d).from(...d.c),zoom:18.6,pitch:60,bearing:Math.atan2(-d.out[0],d.out[1])*180/Math.PI+o.rot}:({center:conv(o,d).from(...d.door),zoom:19.4,pitch:74,bearing:Math.atan2(-d.out[0],d.out[1])*180/Math.PI+o.rot});
// условная мебель: всё из коробок, рисуется одним вызовом
const SIZE={rack:[1.6,1.45,.55],table:[1.6,.8,.9],shelf:[1.6,1.5,.7],wall:[1.6,2.2,.4],beauty:[1.8,1.05,.7],cash:[3.2,1.05,.7],recep:[4.4,1.1,.9],seats:[2.5,.8,.65],desk:[1.6,1.1,1.6],meet:[3.4,.8,2.2],soft:[2.4,.8,1.6],plant:[.6,1.5,.6],cafe:[1.8,.8,1.8],pit:[4.4,.55,4.4]};
const PLAY=[0xe5533d,0xf2b632,0x2f9bd8,0x4caf6d,0x7a4fb5];
const CLOTH=[0x2f3a4a,0xe9e4da,0x8a9a86,0xb9583f,0x1f1f22,0xc9b18e,0x6f8296,0xd9c9c4],GOODS=[0xe9e4da,0x9fb0b5,0xc98f62,0x55636b,0xd8c48f,0xa9b79c];
// формы единичного размера: подушка со скруглением, шар, цилиндр, горшок, лист, одежда на вешалке
function forms(){const pad=new THREE.BoxGeometry(1,1,1,3,3,3),p=pad.attributes.position,n=pad.attributes.normal,a=new THREE.Vector3(),c=new THREE.Vector3(),R=.14,I=.5-R,s=k=>Math.abs(k)>.4?Math.sign(k)*.5:Math.sign(k)*I;
  for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i);a.set(s(a.x),s(a.y),s(a.z));c.copy(a).clampScalar(-I,I);a.sub(c).normalize();n.setXYZ(i,a.x,a.y,a.z);c.addScaledVector(a,R);p.setXYZ(i,c.x,c.y,c.z)}
  const L=[],ix=[],N=6;for(let i=0;i<=N;i++){const k=i/N,w=.5*Math.sin(Math.PI*Math.min(1,.06+k*.94))**.8,y=k-.28*k*k,z=.75*k*k;L.push(-w,y,z,0,y-.05,z+.03,w,y,z);if(i<N){const q=i*3;ix.push(q,q+1,q+3,q+1,q+4,q+3,q+1,q+2,q+4,q+2,q+5,q+4)}}
  const leaf=new THREE.BufferGeometry();leaf.setAttribute('position',new THREE.Float32BufferAttribute(L,3));leaf.setIndex(ix);leaf.computeVertexNormals();
  const h=new THREE.Shape();[[-.34,-.5],[.34,-.5],[.31,.12],[.42,-.12],[.5,-.06],[.36,.38],[.12,.47],[.06,.5],[-.06,.5],[-.12,.47],[-.36,.38],[-.5,-.06],[-.42,-.12],[-.31,.12]].forEach(([x,y],i)=>i?h.lineTo(x,y):h.moveTo(x,y));
  const wear=new THREE.ExtrudeGeometry(h,{depth:1,bevelEnabled:false});wear.translate(0,0,-.5);wear.rotateY(Math.PI/2);
  return{pad,ball:new THREE.SphereGeometry(.5,10,7),cyl:new THREE.CylinderGeometry(.5,.5,1,14),pot:new THREE.CylinderGeometry(.5,.36,1,16),leaf,wear}}
function furniture(d,fit){const B=[],M=[],T=[],Q={pad:[],ball:[],cyl:[],pot:[],leaf:[],wear:[]};let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647,pick=a=>a[rnd()*a.length|0];
  const {x,z,a}=d.uv,base=new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.sin(a),0,-Math.cos(a)),new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a),0,Math.sin(a))).setPosition(x,0,z);
  const WOOD=0xb48d64,DARK=0x2b2c30,WHITE=0xf4f1ea;
  for(const[t,u,v,r,f,col]of fit){const [L,H,D]=SIZE[t]||[0,0,0],m=base.clone().multiply(new THREE.Matrix4().makeRotationY(r*Math.PI/2).setPosition(u,f,v));
    const b=(X,Y,Z,w,h,q,c,k)=>(k?Q[k]:B).push([m.clone().multiply(new THREE.Matrix4().makeScale(w,h,q).setPosition(X,Y+h/2,Z)),c]);
    const pile=(X,Y,Z,w,h,q,c)=>{const n=Math.max(2,Math.round(h/.045)),e=h/n;for(let i=0;i<n;i++)b(X+(rnd()-.5)*.014,Y+i*e,Z+(rnd()-.5)*.014,w,e*.86,q,i%3===2?pick(CLOTH):c)};
    const ware=(X,Y,Z,w,h,q)=>{const k=rnd(),c=pick(GOODS);if(k<.5)pile(X,Y,Z,w,Math.min(h,.24),q,c);else if(k<.75){b(X,Y,Z,w*.55,h*.8,w*.55,c,'cyl');b(X,Y+h*.8,Z,w*.3,h*.2,w*.3,c,'cyl')}else b(X,Y,Z,w,h,q*.8,c,'pad')};
    if(t==='court'){court(m,b,M,T);continue}
    const wallAt=(X,Y,Z,w,h,q)=>M.push(m.clone().multiply(new THREE.Matrix4().makeScale(w,h,q).setPosition(X,Y+h/2,Z)));
    if(t==='rail'){T.push([m.clone().multiply(new THREE.Matrix4().makeScale(col,.95,.02).setPosition(0,.52,0)),0xbfe0ea]);b(0,1.02,0,col,.05,.06,DARK);b(0,0,0,col,.08,.06,DARK);const n=Math.ceil(col/1.5);for(let i=0;i<=n;i++)b(-col/2+i*col/n,0,0,.05,1.02,.05,DARK);wallAt(0,0,0,col,1.05,.1);continue}
    if(t==='room'){room(b,wallAt,T,m,col);continue}
    if(t==='slide'){for(const X of[-2.1,-.7])for(const Z of[-.7,.7])b(X,0,Z,.11,2.9,.11,DARK,'cyl');b(-1.4,1.55,0,1.5,.1,1.5,PLAY[1]);b(-1.4,2.85,0,1.7,.1,1.7,col);for(const Z of[-.72,.72])b(-1.4,1.65,Z,1.4,.6,.05,PLAY[2]);for(let i=0;i<5;i++)b(-2.2,.25+i*.3,0,.08,.06,.7,WHITE);
      for(const[Z,w,h]of[[0,.7,.06],[-.38,.06,.28],[.38,.06,.28]])B.push([m.clone().multiply(new THREE.Matrix4().makeRotationZ(-.56).setPosition(.72,.85,Z)).multiply(new THREE.Matrix4().makeScale(3.1,h,w)),col]);wallAt(0,0,0,4.6,1.7,1.5);continue}
    if(t==='climb'){for(const X of[-2.2,0,2.2])for(const Z of[-2.2,0,2.2])b(X,0,Z,.17,2.8,.17,pick(PLAY),'cyl');for(const y of[1.2,2.7])for(const e of[-2.2,0,2.2]){b(e,y,0,.09,.09,4.4,PLAY[2]);b(0,y,e,4.4,.09,.09,PLAY[2])}b(-1.1,1.2,-1.1,2.1,.1,2.1,PLAY[1]);b(1.1,1.2,1.1,2.1,.1,2.1,PLAY[3]);b(1.1,.3,-1.1,1.6,.5,1.6,PLAY[0],'pad');b(-1.1,.05,1.1,2,.25,2,PLAY[4],'pad');for(let i=0;i<4;i++)b(-1.1,.2+i*.27,-2.2,2.1,.05,.05,WHITE);wallAt(0,0,0,4.5,2.7,4.5);continue}
    M.push(m.clone().multiply(new THREE.Matrix4().makeScale(L,H,D).setPosition(0,H/2,0)));
    if(t==='rack'){for(const e of[-1,1]){b(e*.77,0,0,.04,1.45,.04,DARK);b(e*.77,0,0,.05,.04,.55,DARK)}b(0,1.41,0,1.56,.03,.03,DARK);let c=pick(CLOTH);for(let i=0;i<14;i++){if(i%5===4)c=pick(CLOTH);const h=.75+rnd()*.2;b(-.68+i*.104,1.36-h,0,.05,h,.5,c,'wear');b(-.68+i*.104,1.35,0,.012,.07,.012,DARK)}}
    else if(t==='table'){b(0,.74,0,1.6,.06,.9,WOOD);for(const e of[-1,1])b(e*.7,0,0,.06,.74,.8,DARK);for(let i=0;i<4;i++)for(const e of[-1,1])if(rnd()>.12)pile(-.58+i*.39,.8,e*.22,.29,.09+rnd()*.15,.33,pick(CLOTH))}
    else if(t==='shelf'||t==='wall'){const W=t==='wall';b(0,0,W?-.18:0,1.6,H,.04,WHITE);for(const e of[-1,1])b(e*.785,0,0,.03,H,D,WHITE);const n=W?5:3,g=W?.42:.46;for(let k=0;k<n;k++){const y=.12+k*g;b(0,y-.03,0,1.56,.03,D,WOOD);for(const e of W?[.02]:[-.18,.18])for(let i=0;i<5;i++)if(rnd()>.15)ware(-.62+i*.31,y,e,.2+rnd()*.07,.12+rnd()*.2,.22)}}
    else if(t==='beauty'){b(0,0,0,1.8,.95,.7,WHITE);b(0,.95,0,1.84,.03,.74,DARK);for(let i=0;i<9;i++){const X=-.76+i*.19,Z=(i%2-.5)*.3,h=.08+rnd()*.12,w=.055+rnd()*.03;b(X,.98,Z,w,h,w,pick(GOODS),i%3?'cyl':'pad');b(X,.98+h,Z,w*.45,.035,w*.45,i%2?DARK:0xc9a86a,'cyl')}}
    else if(t==='recep'){b(0,0,.3,4.4,1.08,.25,WHITE);b(0,.12,.44,4.3,.5,.03,col);b(0,1.08,.3,4.5,.04,.36,WOOD);b(0,.72,-.12,4.3,.04,.6,WOOD);for(const e of[-1.2,1.2]){b(e,.76,-.1,.05,.14,.05,DARK);b(e,.9,-.1,.5,.32,.03,DARK);chair(b,e,-.72,-1)}}
    else if(t==='seats'){b(0,.3,0,2.4,.05,.06,DARK);for(const e of[-1,1])b(e*1,0,0,.05,.3,.5,DARK);for(let i=0;i<4;i++){b(-.93+i*.62,.35,.02,.56,.1,.52,col,'pad');b(-.93+i*.62,.46,-.24,.56,.44,.09,col,'pad')}}
    else if(t==='desk'){b(0,.72,-.3,1.6,.04,.75,WOOD);for(const e of[-1,1])b(e*.76,0,-.3,.04,.72,.7,WHITE);b(0,.76,-.42,.05,.12,.05,DARK);b(0,.88,-.42,.58,.34,.03,DARK);b(0,.76,-.15,.42,.02,.14,WHITE);chair(b,0,.42,1)}
    else if(t==='meet'){b(0,.72,0,3,.05,1.1,WOOD);for(const e of[-1,1]){b(e*1.1,0,0,.1,.72,.7,DARK);for(let i=0;i<4;i++)chair(b,-1.1+i*.74,e*.8,e)}}
    else if(t==='cafe'){b(0,0,0,.45,.03,.45,DARK,'cyl');b(0,0,0,.07,.7,.07,DARK,'cyl');b(0,.7,0,.85,.035,.85,WHITE,'cyl');for(const e of[-1,1])chair(b,0,e*.66,e)}
    else if(t==='plant'){b(0,0,0,.46,.45,.46,WHITE,'pot');b(0,.44,0,.42,.02,.42,0x4a3b2e,'cyl');for(let i=0;i<22;i++){const k=i/22,l=.6+rnd()*.3+k*.35;Q.leaf.push([m.clone().multiply(new THREE.Matrix4().makeTranslation(0,.44+k*.22,0)).multiply(new THREE.Matrix4().makeRotationY(i*2.4+rnd()*.4)).multiply(new THREE.Matrix4().makeRotationX((1-k)*.5)).multiply(new THREE.Matrix4().makeScale(.17+rnd()*.06,l,l*.75)),pick([0x4f7a4c,0x5f8f58,0x3f6641,0x6f9c5c])])}}
    else if(t==='soft'){b(-.6,0,0,1.1,.4,1.4,pick(PLAY),'pad');b(.6,0,.2,1,.75,1,pick(PLAY),'pad');b(-.6,.4,0,.7,.35,.7,pick(PLAY),'cyl')}
    else if(t==='pit'){for(const e of[-1,1]){b(e*2.05,0,0,.3,.55,4.4,PLAY[2]);b(0,0,e*2.05,3.8,.55,.3,PLAY[1])}b(0,0,0,3.8,.3,3.8,PLAY[2]);for(let i=0;i<24;i++)for(let j=0;j<24;j++)b((i-11.5)*.157+(rnd()-.5)*.05,.25+rnd()*.09,(j-11.5)*.157+(rnd()-.5)*.05,.165,.165,.165,pick(PLAY),'ball')}
    else{b(0,0,0,3.2,1,.7,WOOD);b(0,1,0,3.26,.04,.76,WHITE);for(const e of[-1,1]){b(e*.9,1.04,0,.05,.16,.05,DARK);b(e*.9,1.18,0,.38,.26,.04,DARK)}}}
  const box=new THREE.BoxGeometry(1,1,1);let G=null;if(T.length){G=new THREE.InstancedMesh(box,new THREE.MeshBasicMaterial({name:'see',transparent:true,opacity:.2,depthWrite:false}),T.length);const k=new THREE.Color();T.forEach(([m,c],i)=>{G.setMatrixAt(i,m);G.setColorAt(i,k.set(c))});G.frustumCulled=false}
  const I=new THREE.InstancedMesh(box,new THREE.MeshStandardMaterial({name:'fit',roughness:.8}),B.length),c=new THREE.Color();B.forEach(([m,k],i)=>{I.setMatrixAt(i,m);I.setColorAt(i,c.set(k))});I.frustumCulled=false;
  const F=forms();for(const k in Q){const q=Q[k];if(!q.length){F[k].dispose();continue}const X=new THREE.InstancedMesh(F[k],new THREE.MeshStandardMaterial({name:'fitx',roughness:k==='ball'?.35:.8,side:k==='leaf'?THREE.DoubleSide:THREE.FrontSide}),q.length);q.forEach(([m,v],i)=>{X.setMatrixAt(i,m);X.setColorAt(i,c.set(v))});X.frustumCulled=false;I.add(X)}
  const hit=new THREE.InstancedMesh(box,new THREE.MeshBasicMaterial({name:'hit'}),M.length);M.forEach((m,i)=>hit.setMatrixAt(i,m));hit.visible=false;return{I,hit,G}}
const chair=(b,x,z,e)=>{b(x,0,z,.46,.03,.46,0x2b2c30,'cyl');b(x,0,z,.06,.42,.06,0x2b2c30,'cyl');b(x,.4,z,.46,.09,.46,0x55636b,'pad');b(x,.52,z+e*.21,.44,.44,.08,0x55636b,'pad')};
// кабинет врача 3,1 x 3,4 м: перегородки, дверь, стол, кушетка, шкаф; задняя сторона открыта к окну
function room(b,wallAt,T,m,col){const W=0xf4f1ea,H=2.7,w=(x,z,a,c)=>{b(x,0,z,a,H,c,W);wallAt(x,0,z,a,H,c)};
  for(const e of[-1,1])w(e*1.51,0,.07,3.4);w(-1.2,1.66,.55,.07);w(.75,1.66,1.45,.07);b(-.45,2.1,1.66,.95,.6,.07,W);b(.75,2.02,1.705,1.45,.08,.02,col);b(-.93,0,1.66,.05,2.1,.1,0x9a7650);b(.03,0,1.66,.05,2.1,.1,0x9a7650);
  b(-.86,0,1.2,.05,2.05,.86,0xc9ad86);b(.75,.72,-.55,1.3,.04,.65,0xb48d64);for(const e of[.15,1.35])b(e,0,-.55,.04,.72,.6,W);b(.75,.76,-.7,.5,.4,.04,0x2b2c30);chair(b,.75,-1.1,-1);chair(b,.75,.15,1);
  b(-1.1,.12,-.45,.65,.5,1.9,0x9fb0b5);b(-1.1,.6,-.45,.68,.12,1.92,col,'pad');b(-1.1,.71,-1.2,.5,.08,.32,W);b(1.25,0,1.15,.4,1.9,.8,W);b(1.04,.95,1.15,.02,.06,.7,col);wallAt(.75,0,-.55,1.3,.8,.65);wallAt(-1.1,0,-.45,.66,.8,1.9);wallAt(1.25,0,1.15,.4,1.9,.8)}
// корт для падела 20 x 10 м: покрытие, разметка, сетка, стекло 3 м и ограждение
function court(m,b,M,T){const mk=(X,Y,Z,w,h,q)=>m.clone().multiply(new THREE.Matrix4().makeScale(w,h,q).setPosition(X,Y+h/2,Z)),see=(...a)=>T.push([mk(...a.slice(0,6)),a[6]]),LINE=0xffffff,POST=0x25272b,GL=0xbfe0ea;
  b(0,.005,0,20,.02,10,0x3f8f5f);for(const e of[-1,1]){b(e*6.95,.02,0,.06,.012,10,LINE)}b(0,.02,0,13.9,.012,.06,LINE);
  b(0,.03,0,.03,.82,10,0x4a4f55);b(0,.85,0,.05,.06,10,LINE);for(const e of[-1,1])b(0,0,e*5,.09,1.05,.09,POST);M.push(mk(0,0,0,.1,1.1,10));
  for(const e of[-1,1]){see(e*10,0,0,.02,3,10,GL);see(e*10,3,0,.02,1,10,POST);M.push(mk(e*10,0,0,.1,4,10));b(e*10,3.98,0,.06,.06,10,POST);b(e*10,2.98,0,.05,.05,10,POST);for(let k=-2;k<=2;k++)b(e*10.03,0,k*2.5,.07,4,.07,POST);
    for(const q of[-1,1]){see(q*8,0,e*5,4,3,.02,GL);see(q*3.5,0,e*5,5,3,.02,POST);M.push(mk(q*5.5,0,e*5,9,3,.1));b(q*5.5,2.98,e*5,9,.05,.05,POST);for(const X of[1,3.5,6,8])b(q*X,0,e*5.03,.07,3,.07,POST)}}}
function signs(d,list){const g=new THREE.Group(),{x,z,a}=d.uv;for(const[t,u,v,f,y,r,w]of list||[]){const lg=t[0]==='@'&&window.LOGOS?.[t.slice(1)],H=lg?Math.round(1024*Math.max(.19,Math.min(.4,.88/lg.r+.07))):192,c=document.createElement('canvas');c.width=1024;c.height=H;const k=c.getContext('2d');k.fillStyle=lg?lg.bg:'#20242b';k.fillRect(0,0,1024,H);if(!lg){k.fillStyle='#fff';k.textAlign='center';k.textBaseline='middle';let n=128;do k.font='600 '+n+'px "Segoe UI",Arial,sans-serif';while(k.measureText(t).width>900&&(n-=6));k.fillText(t,512,102);}
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;if(lg){const im=new Image();im.onload=()=>{const W=Math.min(1024*.88,H*.8*lg.r),q=W/lg.r;k.imageSmoothingQuality='high';k.drawImage(im,(1024-W)/2,(H-q)/2,W,q);tx.needsUpdate=true};im.src=lg.src}const h=w*H/1024,dark=new THREE.MeshBasicMaterial({name:'sign',color:0x20242b}),s=new THREE.Mesh(new THREE.BoxGeometry(w,h,.08),[dark,dark,dark,dark,new THREE.MeshBasicMaterial({name:'sign',map:tx}),new THREE.MeshBasicMaterial({name:'sign',map:tx})]);
  s.position.set(x+Math.sin(a)*u+Math.cos(a)*v,f+y,z-Math.cos(a)*u+Math.sin(a)*v);s.rotation.y=Math.PI/2-a+r*rad;g.add(s)}return g}
// едущие ступени: размеры и высоты из модели SketchUp, левый по ходу движения снизу вверх едет вниз
function escalators(d){const E=d.esc,{x,z,a}=d.uv,N=Math.ceil((E.v1-E.v0)/E.p)+1,g=new THREE.Group(),mk=(c,n)=>{const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({name:n,color:c,roughness:.6}),N*E.lanes.length);m.frustumCulled=false;g.add(m);return m},A=mk(0x54585d,'step'),B=mk(0xe3b52c,'line');
  const base=new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.sin(a),0,-Math.cos(a)),new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a),0,Math.sin(a))).setPosition(x,0,z),m=new THREE.Matrix4(),s=new THREE.Matrix4();
  const y=v=>{const t=E.y0+(v-E.s)*E.k,w=.05,lo=(t+E.y0+Math.hypot(t-E.y0,w))/2;return(lo+E.y1-Math.hypot(lo-E.y1,w))/2};let t=0;
  const put=(I,i,u0,u1,v0,v1,top,h)=>{v0=Math.max(v0,E.v0);v1=Math.min(v1,E.v1);if(v1-v0<.002)m.makeScale(0,0,0);else m.copy(base).multiply(s.makeScale(u1-u0,h,v1-v0).setPosition((u0+u1)/2,top-h/2,(v0+v1)/2));I.setMatrixAt(i,m)};
  const move=dt=>{t+=dt*E.speed;E.lanes.forEach(([u0,u1,dir],l)=>{const f=((t*dir)%E.p+E.p)%E.p;for(let k=0;k<N;k++){const v=E.v0+(k-1)*E.p+f,h=y(v),i=l*N+k;put(A,i,u0,u1,v+.004,v+E.d,h,.24);put(B,i,u0,u1,v,v+.05,h+.001,.036)}});A.instanceMatrix.needsUpdate=B.instanceMatrix.needsUpdate=true};move(0);
  // стоит ли человек на эскалаторе: высота под ногами и скорость ленты
  const at=(X,Z,foot)=>{const p=X-x,q=Z-z,u=Math.sin(a)*p-Math.cos(a)*q,v=Math.cos(a)*p+Math.sin(a)*q;if(v<E.v0+.1||v>E.v1-.1)return null;const L=E.lanes.find(e=>u>e[0]-.12&&u<e[1]+.12);if(!L)return null;const h=y(v-.1);return Math.abs(h-foot)>.6?null:{h,x:Math.cos(a)*L[2]*E.speed,z:Math.sin(a)*L[2]*E.speed}};
  return{g,move,at}}
// всё здание сразу, все этажи с мебелью: нужно для разреза
async function whole(d){const g=new THREE.Group();for(const l of[d,...(d.levels||[])]){const s=(await parse(bytes(l.glb))).scene;s.traverse(n=>{if(n.isMesh&&/glass/.test(n.material.name))n.material.depthWrite=false});g.add(s);if(l.fit?.length){const f=furniture(d,l.fit);g.add(f.I);if(f.G)g.add(f.G)}g.add(signs(d,l.signs))}return g}
async function enter({o,d,map,buildings,onExit,top,flags=[],onFlag,hint=()=>{}}){
  const cv=conv(o,d),scene=new THREE.Scene();scene.background=new THREE.Color(0xcfe0e8);scene.fog=new THREE.Fog(0xdfe9ec,150,520);
  const src=[d,...(d.levels||[])],[ext,...inn]=await Promise.all([parse(o.model.buf),...src.map(l=>parse(bytes(l.glb)))]),skin=[];
  ext.scene.traverse(n=>{if(!n.isMesh)return;const m=n.material;m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=2;skin.push([m,[new THREE.Plane(new THREE.Vector3(0,1,0),/^p\d/.test(m.name)?-5.9:-6.9)]])});scene.add(ext.scene);if(d.lifts&&window.Lifts)Lifts.strip(ext.scene,d.lifts,d,3,true);
  // этажи: у каждого своя модель, мебель, вывески и список препятствий
  const levels=src.map((l,i)=>{const g=new THREE.Group(),solid=[];if(d.lifts&&window.Lifts)Lifts.strip(inn[i].scene,d.lifts,d,i);if(!i&&d.street){const[a,b,e,f,y]=d.street,m=new THREE.Mesh(new THREE.BoxGeometry(b-a,.1,f-e),new THREE.MeshBasicMaterial({name:'walkway'}));m.visible=false;const q=(a+b)/2,w=(e+f)/2,{x,z,a:t}=d.uv;m.position.set(x+Math.sin(t)*q+Math.cos(t)*w,y-.05,z-Math.cos(t)*q+Math.sin(t)*w);m.rotation.y=Math.PI/2-t;g.add(m);solid.push(m)}inn[i].scene.traverse(n=>{if(!n.isMesh)return;if(/glass/.test(n.material.name))n.material.depthWrite=false;solid.push(n)});g.add(inn[i].scene);
    if(l.fit?.length){const f=furniture(d,l.fit);g.add(f.I,f.hit);if(f.G)g.add(f.G);solid.push(f.hit)}g.add(signs(d,l.signs));g.visible=false;scene.add(g);return{g,solid,spots:l.spots,lights:l.lights,name:l.name,from:i?l.y+2.3:3,path:l.path,y:l.y}});let lv=null;
  // эскалаторы принадлежат обоим этажам: по ним можно подняться и спуститься
  if(levels[1])levels[0].g.traverse(n=>{if(n.isMesh&&/^es/.test(n.material.name))levels[1].solid.push(n)});
  const esc=d.esc?escalators(d):null;if(esc){levels[0].g.traverse(n=>{if(n.isMesh&&/^es(step|edge)$/.test(n.material.name))n.visible=false});levels[0].g.add(esc.g)}top=Math.min(+top||0,levels.length-1);const T0=levels[top];
  const lf=d.lifts&&window.Lifts?Lifts.make(d,scene,levels,f=>{put(f);buttons()}):null;if(d.guide&&window.Guide)Guide.make(d,levels);
  const hemi=new THREE.HemisphereLight(0xffffff,0xc9bfae,1.75);scene.add(hemi);let day=null,rulers=null;const sun=new THREE.DirectionalLight(0xfff4e0,.7);sun.position.set(-.6,1,.5);scene.add(sun);
  const lamps=d.lights.map(()=>{const l=new THREE.PointLight(0xfff0d8,16,22,1.5);scene.add(l);return l});
  const gr=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshBasicMaterial({color:0xd9d8d1}));gr.rotation.x=-Math.PI/2;gr.position.y=-.06;scene.add(gr);
  // соседние дома города за окнами
  const P=[];for(const f of buildings){const r=f.geometry.coordinates[0].map(c=>cv.to(...c));if(Math.hypot(...r[0])>330)continue;const h=f.properties.h,pts=r.slice(0,-1).map(c=>new THREE.Vector2(c[0],c[1]));
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];P.push(a.x,0,a.y,b.x,0,b.y,b.x,h,b.y,a.x,0,a.y,b.x,h,b.y,a.x,h,a.y)}
    for(const t of THREE.ShapeUtils.triangulateShape(pts,[]))for(const i of t)P.push(pts[i].x,h,pts[i].y)}
  const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));scene.add(new THREE.Mesh(cg,new THREE.MeshStandardMaterial({color:0xe9e3d6,side:THREE.DoubleSide,flatShading:true,roughness:1})));
  const R=new THREE.WebGLRenderer({antialias:true});R.localClippingEnabled=true;R.setPixelRatio(Math.min(devicePixelRatio,2));
  const cam=new THREE.PerspectiveCamera(map.getVerticalFieldOfView?.()??36.87,1,.08,1200);
  // стартовый кадр совпадает с кадром карты
  const c=map.getCenter(),mpp=40075016.7*Math.cos(c.lat*rad)/(512*2**map.getZoom()),D=innerHeight/2/Math.tan(cam.fov*rad/2)*mpp,pi=map.getPitch()*rad,be=map.getBearing()*rad;
  const back=cv.to(c.lng-Math.sin(be)*Math.sin(pi)*D/(111320*Math.cos(o.lat*rad)),c.lat-Math.cos(be)*Math.sin(pi)*D/110900),[tx,tz]=cv.to(c.lng,c.lat);
  const S=T0.spots[0],[dx,dz]=d.door,[ox,oz]=d.out,v=(x,y,z)=>new THREE.Vector3(x,y,z);
  let seenKey='';const floorRay=new THREE.Raycaster(),put=i=>{lv=levels[i];levels.forEach((l,k)=>l.g.visible=l===lv||(i<2&&k<2));skin.forEach(([m,p])=>m.clippingPlanes=i?null:p);lamps.forEach((l,k)=>{const q=lv.lights[k];q.length===3?l.position.set(...q):l.position.set(q[0],4.6,q[1])});day?.refresh();rulers?.stale();seenKey=''};put(top);scene.updateMatrixWorld(true);day=window.Sun?.inside({R,scene,sun,hemi,lamps,cv,o});
  const floor=(x,z,from)=>{floorRay.set(v(x,from,z),v(0,-1,0));floorRay.far=6;return floorRay.intersectObjects(lv.solid,false)[0]?.point.y};
  const fy=floor(S.p[0],S.p[1],3)??0,ey=fy+EYE;
  const path=new THREE.CatmullRomCurve3(top?(T0.path||[[0,0],[.35,.15],[.8,.35]].map(([k])=>[S.p[0]+(S.t[0]-S.p[0])*k*.08,T0.y+EYE,S.p[1]+(S.t[1]-S.p[1])*k*.08])).map(p=>v(...p)):[v(back[0],Math.cos(pi)*D,back[1]),v(dx+ox*22,5,dz+oz*22),v(dx+ox*7,ey+.2,dz+oz*7),v(dx,ey,dz),v(S.p[0],ey,S.p[1])],false,'centripetal');
  const looks=top?Array(5).fill(v(S.t[0],T0.y+EYE-.1,S.t[1])):[v(tx,0,tz),v(dx,1.8,dz),v(dx-ox*8,ey,dz-oz*8),v(dx-ox*14,ey,dz-oz*14),v(S.t[0],ey-.1,S.t[1])],look=t=>{const k=Math.min(t*4,3.9999),i=k|0;return looks[i].clone().lerp(looks[i+1],ease(k-i))};
  const box=el('div',{id:'walk'}),bar=el('div',{id:'walkbar'}),lrow=el('div',{id:'walklift'}),tip=el('div',{id:'walktip',textContent:matchMedia('(pointer:coarse)').matches?'Ведите пальцем, чтобы осмотреться. Идти: коснитесь пола или держите стрелку.'+(d.fit?.length?' Обстановка условная.':''):'Зажмите кнопку мыши и ведите: куда мышь, туда и взгляд. Идти: клик по полу, стрелки или W A S D.'+(d.fit?.length?' Обстановка условная.':'')}),veil=el('div',{id:'walkveil'});
  lrow.hidden=true;box.append(R.domElement,veil,tip,lrow,bar);document.body.append(box);
  let busy=false,yaw=0,pit=0,fly=performance.now()+350,goal=null,dead=false,prev=0,fov0=top?66:cam.fov;const keys=new Set();
  const face=(x,y,z)=>{const a=x-cam.position.x,b=y-cam.position.y,e=z-cam.position.z;yaw=Math.atan2(-a,-e);pit=Math.atan2(b,Math.hypot(a,e))};
  const size=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight)};size();
  const hop=(s,i=levels.indexOf(lv))=>{if(fly||busy)return;goal=null;veil.classList.add('on');setTimeout(()=>{if(dead)return;if(levels[i]!==lv){put(i);buttons()}const f=floor(s.p[0],s.p[1],lv.from)??lv.from-3;cam.position.set(s.p[0],f+EYE,s.p[1]);face(s.t[0],f+EYE,s.t[1]);veil.classList.remove('on')},260)};
  
  const exit=()=>{if(dead)return;dead=true;day?.free();rulers?.free();box.classList.remove('on');removeEventListener('resize',size);removeEventListener('keydown',kd,true);removeEventListener('keyup',ku);removeEventListener('blur',bl);onExit();setTimeout(()=>{box.remove();scene.traverse(n=>{n.geometry?.dispose();[].concat(n.material||[]).forEach(m=>{m.map?.dispose();m.dispose()})});R.dispose();R.forceContextLoss()},600)};
  // рендер текущего вида без кнопок, 3840 точек по ширине
  const shoot=async(p={})=>{const f=floor(cam.position.x,cam.position.z,cam.position.y)??cam.position.y-EYE,W=p.w||3840;busy=true;keys.clear();try{return await Shot.take({R,scene,cam,solid:lv.solid,foot:f,from:lv.from,ang:-d.uv.a,hide:skin.length&&lv===levels[0]?ext.scene.children.length?[ext.scene]:[]:[],w:W,h:p.h||Math.round(W/cam.aspect),stopped:()=>dead,keep:day?.light,...p})}finally{busy=false;day?.refresh()}};
  const render=async()=>{if(busy||fly)return;const was=tip.textContent,name='Star Center, '+lv.name+', '+new Date().toLocaleString('ru').replace(/[.:]/g,'-')+'.jpg';box.classList.add('busy');tip.textContent='Делаю рендер…';await new Promise(r=>setTimeout(r,60));
    try{Shot.save(await shoot({onStep:k=>tip.textContent='Делаю рендер… '+Math.round(k*100)+'%'}),name);tip.textContent='Готово, картинка в папке «Загрузки»'}catch(e){if(!dead){console.warn(e);tip.textContent='Не получилось сделать рендер на этом компьютере'}}box.classList.remove('busy');setTimeout(()=>tip.textContent=was,6000)};
  // инструменты внутри: те же линейки, что на карте, но цепляются к стенам, дверям и мебели этого этажа
  const icon=(s,t)=>(document.querySelector(s+' svg')?.outerHTML||'')+'<span>'+t+'</span>',tb={root:box,before:tip,btn:el('button',{className:'toolb',innerHTML:icon('#mtools','Инструменты')}),bH:el('button',{textContent:'Линейка высоты'}),bL:el('button',{textContent:'Линейка длины'}),bE:el('button',{className:'era',innerHTML:icon('#mE','Ластик')}),bC:el('button',{textContent:'Стереть всё'})};tb.box=el('div',{className:'wtools',hidden:true},tb.bH,tb.bL,tb.bE,tb.bC);
  const pcam={projectionMatrix:new THREE.Matrix4()},edgeOf=new Map();
  const edges=()=>{const out=[];for(const n of new Set(lv.solid)){if(!n.visible&&n.material.name!=='hit'||n.material.name==='walkway')continue;let a=edgeOf.get(n);if(!a){n.updateWorldMatrix(true,false);const p=n.geometry.attributes.position,w=new Float32Array(p.count*3),q=v();for(let i=0;i<p.count;i++)q.fromBufferAttribute(p,i).applyMatrix4(n.isInstancedMesh?new THREE.Matrix4():n.matrixWorld).toArray(w,i*3);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(w,3));if(n.geometry.index)g.setIndex(n.geometry.index);const e=new THREE.EdgesGeometry(g,25);a=e.attributes.position.array;g.dispose();e.dispose();
      if(n.isInstancedMesh){const m=new THREE.Matrix4(),b=new Float32Array(a.length*n.count);for(let k=0;k<n.count;k++){n.getMatrixAt(k,m);m.premultiply(n.matrixWorld);for(let i=0;i<a.length;i+=3)q.fromArray(a,i).applyMatrix4(m).toArray(b,k*a.length+i)}a=b}edgeOf.set(n,a)}out.push(a)}
    const s=new Float64Array(out.reduce((t,a)=>t+a.length,0));let k=0;for(const a of out){s.set(a,k);k+=a.length}return s};
  const hitAt=rc=>rc.intersectObjects(lv.solid,false)[0],flat=h=>h&&Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).y)>.9;
  // высота: цепляемся к потолку над первой точкой или к полке, на которую показывает курсор
  const upTo=(p,y,rc)=>{const h=hitAt(rc);if(flat(h)&&h.point.y>p.y+.3)return{y:h.point.y,kind:'edge'};if(y==null)return null;const c=new THREE.Raycaster(v(p.x,p.y+.03,p.z),v(0,1,0),0,20).intersectObjects(lv.solid,false)[0];return c&&y>c.point.y-.15?{y:c.point.y,kind:'edge'}:{y,kind:'free'}};
  if(window.Measure)rulers=Measure({ui:tb,THREE,cam:pcam,models:new Map(),prisms:()=>[],hint,stop(){},ratio:()=>1,begin(){goal=null},closeAreas(){},edges,cast:hitAt,up:upTo,map:{getCanvas:()=>R.domElement,getZoom:()=>20,isMoving:()=>false}});
  const measure=()=>{if(!rulers)return;pcam.projectionMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const k=pcam.projectionMatrix.elements.map(n=>n.toFixed(4)).join()+innerWidth+'x'+innerHeight;if(k!==seenKey){seenKey=k;rulers.frame()}};
  const buttons=()=>{const lb=levels.length>1?levels.map((l,i)=>el('button',{className:'level',textContent:l.name,'aria-pressed':l===lv,onclick:()=>{if(l!==lv)hop(l.spots[0],i)}})):[];
    bar.replaceChildren(...rulers?[tb.box]:[],el('div',{},...lb,d.tour&&window.Tour?el('button',{className:'shot',textContent:'Автопрогулка',onclick:()=>startTour()}):'',rulers?tb.btn:'',window.Sun?el('button',{className:'sunb',innerHTML:icon('#mS','Солнце'),'aria-pressed':Sun.on,onclick:()=>Sun.toggle()}):'',window.Shot?el('button',{className:'shot',textContent:'Сделать рендер',onclick:()=>render()}):'',el('button',{className:'primary',textContent:'Выйти на карту',onclick:exit})),el('div',{className:'spots'},...lv.spots.map(s=>el('button',{textContent:s.n,onclick:()=>hop(s)}))))};buttons();
  const K={KeyW:'f',ArrowUp:'f',KeyS:'b',ArrowDown:'b',KeyA:'l',ArrowLeft:'l',KeyD:'r',ArrowRight:'r'};
  const pad=el('div',{id:'walkpad'},...[['f','▲','Вперёд'],['b','▼','Назад']].map(([k,t,n])=>{const b=el('button',{textContent:t,title:n});b.setAttribute('aria-label',n);
    b.onpointerdown=e=>{e.preventDefault();if(fly||busy||tour)return;b.setPointerCapture(e.pointerId);goal=null;keys.add(k)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(k);b.oncontextmenu=e=>e.preventDefault();return b}));box.append(pad);setTimeout(()=>tip.classList.add('old'),12000);
  const kd=e=>{if(e.key==='Escape'){e.stopPropagation();if(tour)endTour();else if(rulers&&!tb.box.hidden)rulers.hide();else exit();return}const k=K[e.code];if(k){if(tour)endTour();e.preventDefault();if(busy)return;keys.add(k);goal=null}},ku=e=>keys.delete(K[e.code]),bl=()=>keys.clear();
  addEventListener('resize',size);addEventListener('keydown',kd,true);addEventListener('keyup',ku);addEventListener('blur',bl);
  // кнопки ближайшего лифта внизу экрана, те же, что на стене и в кабине
  let lkey='',turn=null;const liftRow=()=>{const L=lf?.close(cam.position,cam.position.y-EYE,levels.indexOf(lv)),f=levels.indexOf(lv),k=L&&!fly?[L.n,L.inside,f,L.phase==='move',L.want].join():'';if(k===lkey)return;lkey=k;lrow.hidden=!k;if(!k)return;
    const bt=(t,on,fn,dis,lab)=>el('button',{textContent:t,'aria-pressed':on,'aria-label':lab||t,disabled:!!dis,onclick:fn}),mv=L.phase==='move';
    lrow.replaceChildren(el('span',{textContent:mv&&L.inside?'Едем на '+levels[L.want].name:L.inside?'Вы в лифте. Куда едем?':'Лифт'}),...L.inside?[...levels.map((l,i)=>bt(String(i+1),L.want===i,()=>lf.go(L,i),mv||i===L.cur,l.name)),bt('▲ Вверх',false,()=>lf.go(L,L.cur+1),mv||L.cur===levels.length-1),bt('▼ Вниз',false,()=>lf.go(L,L.cur-1),mv||!L.cur)]
      :[f<levels.length-1?bt('▲ Вверх',false,()=>lf.call(L,f,'u')):'',f?bt('▼ Вниз',false,()=>lf.call(L,f,'d')):''])};
  const aim=e=>{if(!lf)return null;floorRay.far=5;floorRay.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const h=floorRay.intersectObjects(lf.press,false).find(q=>{for(let p=q.object;p;p=p.parent)if(!p.visible)return false;return true});if(!h)return null;const w=floorRay.intersectObjects(lv.solid,false)[0];return w&&w.distance<h.distance-.05?null:h.object.userData.press};
  let pt=null;const C=R.domElement;C.onpointerdown=e=>{if(fly||busy||tour)return;pt={x:e.clientX,y:e.clientY,m:0};C.setPointerCapture(e.pointerId)};
  C.onpointermove=e=>{if(!pt){if(rulers?.on&&!fly&&!busy){C.style.cursor='';if(e.pointerType!=='touch')rulers.hover({x:e.clientX,y:e.clientY});return}if(!fly&&!busy&&!tour&&lf)C.style.cursor=aim(e)?'pointer':'';return}if(pt.m>4)turn=null;const a=e.clientX-pt.x,b=e.clientY-pt.y;pt.m+=Math.abs(a)+Math.abs(b);const q=e.pointerType==='touch'?.0035:-.0035;yaw+=a*q;pit=Math.max(-1.2,Math.min(1.2,pit+b*q));pt.x=e.clientX;pt.y=e.clientY};
  C.onpointerup=e=>{if(rulers?.on){const tap=pt&&pt.m<6;pt=null;if(tap)rulers.click({x:e.clientX,y:e.clientY});return}const hit=pt&&pt.m<6&&aim(e);if(hit)hit();else if(pt&&pt.m<6){floorRay.far=40;floorRay.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);const h=floorRay.intersectObjects(lv.solid.filter(n=>!/glass/.test(n.material.name)),false)[0];if(h&&h.point.y<cam.position.y-1)goal=h.point.clone()}pt=null};C.onpointercancel=()=>pt=null;
  C.addEventListener('wheel',e=>{e.preventDefault();if(!fly&&!busy&&!tour)step(Math.sin(yaw)*Math.sign(e.deltaY)*.5,Math.cos(yaw)*Math.sign(e.deltaY)*.5)},{passive:false});
  const free=(x,z)=>{const l=Math.hypot(x,z);if(!l)return true;for(const h of[.9,EYE]){floorRay.set(v(cam.position.x,cam.position.y-EYE+h,cam.position.z),v(x/l,0,z/l));floorRay.far=l+.4;if(floorRay.intersectObjects(lv.solid,false).length)return false}
    const f=floor(cam.position.x+x,cam.position.z+z,cam.position.y);return f!=null&&Math.abs(f-(cam.position.y-EYE))<.7};
  const step=(x,z)=>{let ok=false;if(free(x,z)){cam.position.x+=x;cam.position.z+=z;ok=true}else{if(Math.abs(x)>1e-4&&free(x,0)){cam.position.x+=x;ok=true}if(Math.abs(z)>1e-4&&free(0,z)){cam.position.z+=z;ok=true}}return ok};
  // флажки: стоят там, откуда снят рендер
  const fbox=el('div',{id:'walkflags'}),marks=flags.map(f=>{const b=el('button',{className:'flag',textContent:f.n,title:'Открыть рендер',onclick:()=>{if(fly||busy||tour)return;hop({p:f.at,t:f.to});setTimeout(()=>!dead&&onFlag(f),620)}});b.style.visibility='hidden';fbox.append(b);return{f,b,p:null,see:false}});box.append(fbox);let seeT=0;
  const showFlags=t=>{const chk=t-seeT>250;if(chk)seeT=t;for(const m of marks){const here=m.f.floor===levels.indexOf(lv)&&!fly&&!busy&&!tour;if(here&&!m.p)m.p=v(m.f.at[0],(floor(...m.f.at,lv.from)??lv.from-3)+1.9,m.f.at[1]);
    if(here&&chk){const a=m.p.clone().sub(cam.position),n=a.length();m.see=n>2.2&&n<45;if(m.see){floorRay.set(cam.position,a.divideScalar(n));floorRay.far=n-.3;m.see=!floorRay.intersectObjects(lv.solid,false).some(h=>!/glass/.test(h.object.material.name))}}
    const q=here&&m.see&&m.p.clone().project(cam),on=q&&q.z<1&&Math.abs(q.x)<1&&Math.abs(q.y)<1;m.b.style.visibility=on?'':'hidden';if(on)m.b.style.transform=`translate(${(q.x+1)/2*innerWidth}px,${(1-q.y)/2*innerHeight}px) translate(0,-100%)`}};
  // автопрогулка по этажам
  let tour=null,manual=false,quiet=false;const capEl=el('div',{id:'walkcap'}),stopB=el('button',{id:'walkstop',textContent:'Остановить прогулку',onclick:()=>endTour()});box.append(capEl,stopB);
  const endTour=()=>{if(!tour)return;tour=null;box.classList.remove('tour');veil.style.cssText='';turn=null;lkey='';buttons()};
  const startTour=()=>{if(!d.tour||fly||busy||tour)return;rulers?.hide();goal=null;keys.clear();box.classList.add('tour');veil.style.transition='none';
    tour=Tour.make({steps:d.tour,uv:d.uv,cam,lf,view:()=>[yaw,pit],setView:(a,b)=>{yaw=a;pit=b},cap:(a,b)=>capEl.replaceChildren(el('b',{textContent:a}),el('span',{textContent:b||''})),veil:k=>veil.style.opacity=k,done:endTour,
      place:(i,p,q)=>{if(levels[i]!==lv)put(i);const f=floor(p[0],p[1],lv.from)??lv.from-3;cam.position.set(p[0],f+EYE,p[1]);face(q[0],f+EYE,q[1])}})};
  const tick=t=>{if(dead)return;if(busy){prev=t;return}const dt=Math.min(.05,(t-prev)/1000||0);prev=t;if(levels.indexOf(lv)<2)esc?.move(dt);lf?.slide(dt,cam.position);
    if(fly){const k=Math.max(0,Math.min(1,(t-fly)/(top?T0.path?4500:1600:7000))),q=ease(k);cam.position.copy(path.getPoint(q));const l=look(q);cam.lookAt(l);cam.fov=fov0+(66-fov0)*ease(Math.max(0,(q-.3)/.7));cam.updateProjectionMatrix();if(k===1){face(l.x,l.y,l.z);fly=0;box.classList.add('walk')}}
    else{if(tour)tour.step(dt);const s=3.4*dt,f=(keys.has('f')?1:0)-(keys.has('b')?1:0),r=(keys.has('r')?1:0)-(keys.has('l')?1:0);
      if(f||r){const n=Math.hypot(f,r);step((-Math.sin(yaw)*f+Math.cos(yaw)*r)/n*s,(-Math.cos(yaw)*f-Math.sin(yaw)*r)/n*s)}
      else if(goal){const a=goal.x-cam.position.x,b=goal.z-cam.position.z,n=Math.hypot(a,b);if(n<.3||!step(a/n*s,b/n*s))goal=null}
      const car=lf?.update(dt,cam.position,cam.position.y-EYE);liftRow();
      if(car){if(tour)car.turn=false,turn=null;if(car.turn){car.turn=false;turn=Math.atan2(-lf.out[0],-lf.out[1])}if(turn!=null){const q=Math.atan2(Math.sin(turn-yaw),Math.cos(turn-yaw));yaw+=q*Math.min(1,dt*3.5);pit*=1-Math.min(1,dt*3);if(Math.abs(q)<.01)turn=null}cam.position.y=car.phase==='move'?car.y+EYE:cam.position.y+(car.y+EYE-cam.position.y)*Math.min(1,dt*12);goal=car.phase==='move'?null:goal}else turn=null;
      const ride=!car&&levels.indexOf(lv)<2&&esc?.at(cam.position.x,cam.position.z,cam.position.y-EYE);if(ride)step(ride.x*dt,ride.z*dt);
      const y=car?null:ride?ride.h:floor(cam.position.x,cam.position.z,cam.position.y);if(y!=null)cam.position.y+=(y+EYE-cam.position.y)*Math.min(1,dt*9);
      const on=levels.indexOf(lv),foot=cam.position.y-EYE;if(!car&&levels[1]&&(on===0&&foot>4.5||on===1&&foot<3)){put(1-on);buttons()}cam.rotation.set(pit,yaw,0,'YXZ')}
    if(!quiet){R.render(scene,cam);measure()}if(marks.length)showFlags(t)};
  const loop=t=>{if(dead)return;if(!manual)tick(t);requestAnimationFrame(loop)};
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)fly=performance.now()-7000;
  requestAnimationFrame(t=>{loop(t);requestAnimationFrame(()=>box.classList.add('on'))});
  return{cam,hop,exit,get rulers(){return rulers},hitAt,shoot,lf,startTour,get tour(){return tour},film:on=>{manual=on},advance:(ms,draw=true)=>{quiet=!draw;tick(prev+ms);quiet=false},get level(){return levels.indexOf(lv)},get flying(){return!!fly},get spots(){return lv.spots},levels};
}
return{whole,enter,approach}})();
