// Солнце: настоящее положение по дате и часу, тени на карте и свет из окон внутри здания
window.Sun=(()=>{'use strict';
const{THREE}=V,rad=Math.PI/180,$=s=>document.querySelector(s),V3=THREE.Vector3,coarse=matchMedia('(pointer:coarse)').matches;
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const a in p)a in e?e[a]=p[a]:e.setAttribute(a,p[a]);e.append(...k);return e};
const LAT=31.806,LNG=34.6585,MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],SIDE=['север','северо-восток','восток','юго-восток','юг','юго-запад','запад','северо-запад'];
/* ---------- где солнце ---------- */
function solar(ms){const n=(ms-946728000000)/864e5,g=(357.529+.98560028*n)*rad,L=(280.459+.98564736*n+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=23.439*rad,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),H=((18.697374558+24.06570982441908*n)*15+LNG)*rad-ra,f=LAT*rad;
  return{alt:Math.asin(Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(H))/rad,az:(Math.atan2(-Math.cos(dec)*Math.sin(H),Math.sin(dec)*Math.cos(f)-Math.cos(dec)*Math.cos(H)*Math.sin(f))/rad+360)%360}}
// местное время Израиля, с учётом летнего
const local=ms=>{const p={};for(const q of new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(ms))p[q.type]=+q.value;return p};
let day=0,min=0,rise=0,set=0,zero=0,on=false,cur=null,timer=0;const at=m=>solar(zero+m*6e4);
// day: сколько дней прошло от 21 декабря (солнце ниже всего) до 21 июня (выше всего)
const noonOf=i=>Date.UTC(local(Date.now()).year-1,11,21+i,12);
function pick(i){day=Math.max(0,Math.min(182,Math.round(i)));const noon=noonOf(day);zero=noon-local(noon).hour*36e5;rise=0;while(at(rise).alt<-.833)rise++;set=1439;while(at(set).alt<-.833)set--}
const today=()=>{const n=local(Date.now()),d=Math.round((Date.UTC(n.year,n.month-1,n.day,12)-noonOf(0))/864e5);return d<=182?d:Math.abs(365-d)};
{pick(today());const n=local(Date.now()),m=n.hour*60+n.minute;min=at(m).alt>5?m:600}
const now=()=>{const s=at(min);s.alt=Math.max(0,s.alt);const w=Math.max(0,Math.min(1,1-s.alt/22));return{...s,low:w,power:.45+.55*Math.min(1,s.alt/18),color:new THREE.Color(0xfff3dd).lerp(new THREE.Color(0xffa75c),w*w)}};
// направление на солнце: восток, вверх, север
const vec=(s=now())=>{const a=Math.max(1.5,s.alt)*rad,z=s.az*rad;return[Math.sin(z)*Math.cos(a),Math.sin(a),Math.cos(z)*Math.cos(a)]};
/* ---------- панель ---------- */
const hm=m=>`${m/60|0}:${String(m%60).padStart(2,'0')}`,time=el('b',{className:'t'}),where=el('span'),high=el('span'),up=el('span'),down=el('span'),range=el('input',{type:'range',step:1,'aria-label':'Время дня'}),play=el('button',{type:'button',title:'Провести солнце с востока на запад'}),num=el('span'),mon=el('span'),year=el('input',{type:'range',min:0,max:182,step:1,className:'year','aria-label':'Время года'}),
  box=el('section',{id:'sunbox',hidden:true},el('div',{className:'top'},play,time,el('div',{className:'w'},where,high),el('button',{type:'button',className:'x',textContent:'×','aria-label':'Выключить солнце',onclick:()=>toggle(false)})),range,el('div',{className:'ends'},up,down),year,el('div',{className:'ends'},el('span',{textContent:'Зима, солнце низко'}),el('b',{},num,' ',mon),el('span',{textContent:'Лето, солнце высоко'})));
document.body.append(box);
const show=()=>{const s=now();range.min=rise;range.max=set;range.value=min;range.setAttribute('aria-valuetext',hm(min));time.textContent=hm(min);where.textContent=SIDE[Math.round(s.az/45)%8];high.textContent=`Высота солнца ${Math.round(s.alt)}°`;up.textContent='Восход '+hm(rise);down.textContent='Закат '+hm(set);play.textContent=timer?'❚❚':'▶';play.setAttribute('aria-pressed',!!timer);play.setAttribute('aria-label',timer?'Пауза':'Провести солнце с востока на запад');
  const q=new Date(noonOf(day));year.value=day;num.textContent=q.getUTCDate();mon.textContent=MON[q.getUTCMonth()]};
function change(){range.value=min;show();cur?.apply()}
const halt=()=>{if(timer)cancelAnimationFrame(timer);timer=0};
year.oninput=()=>{const k=(min-rise)/(set-rise);pick(+year.value);min=Math.round(rise+k*(set-rise));change()};
range.oninput=()=>{halt();min=+range.value;const s=now();time.textContent=hm(min);where.textContent=SIDE[Math.round(s.az/45)%8];high.textContent=`Высота солнца ${Math.round(s.alt)}°`;play.textContent='▶';play.setAttribute('aria-pressed',false);cur?.apply()};
play.onclick=()=>{if(timer){halt();return show()}let m=min>=set-2?rise:min,last=0;const go=t=>{if(!on)return halt();if(last)m+=Math.min(t-last,80)/1000*(set-rise)/16;last=t;const end=m>=set;min=Math.round(Math.min(m,set));timer=end?0:requestAnimationFrame(go);time.textContent=hm(min);range.value=min;const s=now();where.textContent=SIDE[Math.round(s.az/45)%8];high.textContent=`Высота солнца ${Math.round(s.alt)}°`;cur?.apply();if(end)show()};timer=requestAnimationFrame(go);show()};
const layout=()=>{const a=$('#meas'),t=(a.hidden?$('#tools'):a).getBoundingClientRect().top;box.style.bottom=document.body.classList.contains('indoors')?'':innerHeight-t+8+'px'};
new ResizeObserver(layout).observe($('#meas'));addEventListener('resize',layout);
function toggle(v=!on){if(v===on)return;on=v;halt();box.hidden=!v;document.body.classList.toggle('sunny',v);show();layout();cur?.apply();$('#walkbar .sunb')?.setAttribute('aria-pressed',v);for(const f of subs)f(on)}
const subs=[],enter=t=>{const was=cur;cur=t;document.body.append(box);return()=>{if(cur!==t)return;halt();cur=was;cur?.apply();show()}};
// тень должна считаться с обеих сторон стен; стёкла свет пропускают
const flags=(root,cast=true)=>root.traverse(n=>{if(!n.isMesh||n.userData.nosun)return;const m=[].concat(n.material)[0],clear=m.transparent||/glass|^see$|^hit$|^walkway$/.test(m.name);n.castShadow=cast&&!clear;n.receiveShadow=!clear;[].concat(n.material).forEach(q=>q.shadowSide=THREE.DoubleSide)});
const camera=(l,r,far,size)=>{const c=l.shadow.camera;c.left=c.bottom=-r;c.right=c.top=r;c.near=1;c.far=far;c.updateProjectionMatrix();l.shadow.mapSize.set(size,size)};

/* ---------- снаружи, на карте: весь город ---------- */
// два слоя теней: near — чёткие вокруг центра экрана (вместе с моделями), far — на весь видимый город
function outside(x){const{map,scene,sun,hemi,models}=x,NR=290,BOX=190,was={p:sun.position.clone(),i:sun.intensity,c:sun.color.clone(),h:hemi.intensity},light=map.getLight(),sky=map.getSky();
  let live=false,key=null,tiles=[],own=null,dirty=false,nearNew=false,farNew=false,nc=null,fc=null,R2=0,S=0,arcKey='',arc=null;const c0=new V3(),c1=new V3(),far=new THREE.Scene(),hemi2=hemi.clone(),sun2=new THREE.DirectionalLight();far.add(hemi2,sun2,sun2.target);
  const inP=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>new THREE.Plane(new V3(a,0,b),0)),outP=inP.map(p=>p.clone()),nearG=new THREE.Group(),farG=new THREE.Group();far.add(farG);
  const cityMat=o=>new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,shadowSide:THREE.DoubleSide,...o}),mN=cityMat({clippingPlanes:inP}),mF=cityMat({clippingPlanes:outP,clipIntersection:true}),hid=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide,shadowSide:THREE.DoubleSide});
  const ground=o=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShadowMaterial({color:0x14202c,opacity:.42,depthWrite:false,...o}));m.rotation.x=-Math.PI/2;m.receiveShadow=true;m.renderOrder=-1;m.frustumCulled=false;m.userData.nosun=true;return m},g1=ground({}),g2=ground({});g2.rotation.x=0;g1.scale.setScalar(BOX*2);nearG.add(g1);farG.add(g2);
  // дальняя земля: рамка из четырёх полос вокруг ближней, чтобы тени не накладывались дважды
  const frame=()=>{const X0=c1.x-R2,X1=c1.x+R2,Z0=c1.z-R2,Z1=c1.z+R2,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),a=cl(c0.x-BOX,X0,X1),b=cl(c0.x+BOX,X0,X1),e=cl(c0.z-BOX,Z0,Z1),f=cl(c0.z+BOX,Z0,Z1),P=[],q=(x0,x1,z0,z1)=>P.push(x0,.03,z0,x0,.03,z1,x1,.03,z1,x0,.03,z0,x1,.03,z1,x1,.03,z0);q(X0,X1,Z0,e);q(X0,X1,f,Z1);q(X0,a,e,f);q(b,X1,e,f);g2.geometry.attributes.position.array.set(P);g2.geometry.attributes.position.needsUpdate=true};
  g2.geometry.dispose();g2.geometry=new THREE.BufferGeometry();g2.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(72),3));g2.geometry.setAttribute('normal',new THREE.Float32BufferAttribute(Array.from({length:72},(_,i)=>i%3===1?1:0),3));
  const ball=new THREE.Group();ball.add(new THREE.Mesh(new THREE.SphereGeometry(.035,24,16),new THREE.MeshBasicMaterial({color:0xffc21f})),new THREE.Mesh(new THREE.SphereGeometry(.06,24,16),new THREE.MeshBasicMaterial({color:0xffd76a,transparent:true,opacity:.35,depthWrite:false})));ball.children.forEach(n=>n.userData.nosun=true);nearG.add(ball);
  function solid(list,colors){const P=[],C=[],col=new THREE.Color();for(const b of list){const r=b.r.slice(0,-1);if(r.length<3)continue;if(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)>0)r.reverse();const n0=P.length;
      for(let i=0;i<r.length;i++){const[a,e]=r[i],[f,g]=r[(i+1)%r.length];P.push(a,b.z,e,f,b.z,g,f,b.t,g,a,b.z,e,f,b.t,g,a,b.t,e)}
      for(const t of THREE.ShapeUtils.triangulateShape(r.map(p=>new THREE.Vector2(...p)),[])){const[a,e,f]=t.map(i=>r[i]);if((e[0]-a[0])*(f[1]-a[1])-(e[1]-a[1])*(f[0]-a[0])>0)t.reverse();for(const i of t)P.push(r[i][0],b.t,r[i][1])}
      if(colors){col.set(b.color);const q=[col.r*255,col.g*255,col.b*255];for(let i=n0;i<P.length;i+=3)C.push(q[0],q[1],q[2])}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));if(colors)g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(C),3,true));g.computeVertexNormals();g.computeBoundingSphere();return g}
  const put=(g,m,to,take)=>{const q=new THREE.Mesh(g,m);q.castShadow=true;q.receiveShadow=take;q.userData.nosun=true;to.add(q);return q};
  // дома города собираются один раз, квадратами по 600 м
  function city(){const k=x.hidden();if(k===key)return;key=k;for(const[a,b]of tiles){nearG.remove(a);farG.remove(b);a.geometry.dispose()}tiles=[];const T=new Map();for(const b of x.city()){const q=Math.floor(b.r[0][0]/600)+'_'+Math.floor(b.r[0][1]/600);T.has(q)||T.set(q,[]);T.get(q).push(b)}
    for(const l of T.values()){const g=solid(l,true);tiles.push([put(g,mN,nearG,true),put(g,mF,farG,true)])}}
  function rebuild(){city();if(own){nearG.remove(own[0]);farG.remove(own[1]);own[0].geometry.dispose();own=null}const l=x.own();if(l.length){const g=solid(l,false);own=[put(g,hid,nearG,false),put(g,hid,farG,false)]}for(const g of models.values()){flags(g.root);if(g.inner)flags(g.inner)}}
  // что сейчас видно: середина, половина экрана в метрах, докуда нужны тени
  const view=()=>{const c=map.getCenter(),e=map.getContainer(),H=40075016*Math.cos(c.lat*rad)/512/2**map.getZoom()*Math.hypot(e.clientWidth,e.clientHeight)/2,p=Math.sin(map.getPitch()*rad),b=map.getBearing()*rad,[X,Z]=x.toScene([c.lng,c.lat]),f=Math.min(H,4000)*.9*p;return{H,X,Z,fx:X+Math.sin(b)*f,fz:Z-Math.cos(b)*f,R:Math.max(450,Math.min(9000,H*(1+1.8*p)))}};
  const lamp=(l,c,R,s)=>{const D=R*1.5+300,t=2*R/l.shadow.mapSize.x;l.position.set(...vec(s)).multiplyScalar(D);l.position.z*=-1;l.position.add(c);l.target.position.copy(c);l.target.updateMatrixWorld();l.shadow.camera.far!==2*D&&camera(l,R,2*D,l.shadow.mapSize.x);l.shadow.bias=-Math.min(1.6,Math.max(.5,t*6.5))/(2*D);l.shadow.normalBias=R>NR?Math.min(3,t*1.5):0};
  function aim(){const v=view(),sel=x.sel(),[sx,sz]=sel?x.toScene(sel):[v.X,v.Z],near=!sel||Math.hypot(sx-v.X,sz-v.Z)>400?[v.X,v.Z]:[sx,sz];
    const wantS=sel&&near[0]===sx?x.size():Math.max(90,Math.min(4200,v.H*.45));
    if(!nc||Math.hypot(near[0]-c0.x,near[1]-c0.z)>(near[0]===sx&&sel?1:60)||wantS/S>1.2||wantS/S<.83){nc=1;S=wantS;c0.set(near[0],0,near[1]);g1.position.set(c0.x,.03,c0.z);inP.forEach((p,i)=>{p.constant=BOX-p.normal.x*c0.x-p.normal.z*c0.z;outP[i].copy(p).negate()});nearNew=true}
    if(!fc||Math.hypot(v.fx-c1.x,v.fz-c1.z)>R2*.18||v.R/R2>1.3||v.R/R2<.6){fc=1;R2=v.R*1.15;c1.set(v.fx,0,v.fz);farNew=true}if(nearNew||farNew)frame()}
  const shine=()=>{const s=now();if(nearNew){lamp(sun,c0,NR,s);const dir=q=>{const[e,u,n]=vec(q);return new V3(c0.x+e*S,u*S,c0.z-n*S)};ball.position.copy(dir(s));ball.scale.setScalar(S);
      const k=[day,rise,S,c0.x,c0.z].join();if(k!==arcKey){arcKey=k;if(arc){nearG.remove(arc);arc.geometry.dispose();arc.material.dispose()}const p=[];for(let i=0;i<=40;i++)p.push(dir(at(rise+(set-rise)*i/40)));arc=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),80,S*.004,6),new THREE.MeshBasicMaterial({color:0xf0a51c,transparent:true,opacity:.75}));arc.userData.nosun=true;nearG.add(arc)}}
    if(farNew)lamp(sun2,c1,R2,s);return s};
  function off(r){live=false;scene.remove(nearG);x.hide(false);sun.castShadow=false;sun.position.copy(was.p);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();sun.intensity=was.i;sun.color.copy(was.c);hemi.intensity=was.h;map.setLight(light);map.setSky(sky);map.triggerRepaint()}
  function apply(){const r=x.renderer();if(!r)return;if(!on)return live?off(r):0;
    if(!live){live=true;if(!r.shadowMap.fixed){r.shadowMap.fixed=true;// карта сужает диапазон глубины, для расчёта теней нужен полный
      const gl=r.getContext(),f=r.shadowMap.render;r.shadowMap.render=function(...a){const d=gl.getParameter(gl.DEPTH_RANGE);gl.depthRange(0,1);f.apply(this,a);gl.depthRange(d[0],d[1])}}
      r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.shadowMap.autoUpdate=false;const q=Math.min(coarse?2048:4096,r.capabilities.maxTextureSize);for(const l of[sun,sun2]){l.castShadow=true;l.shadow.mapSize.set(q,q);l.shadow.radius=1.5}scene.add(sun.target,nearG);x.hide(true);dirty=true}
    const s=now();sun.intensity=sun2.intensity=2.9*s.power*(1-.35*Math.sin(s.alt*rad));sun.color.copy(s.color);sun2.color.copy(s.color);hemi.intensity=hemi2.intensity=1.9+.6*s.low;
    const mix=(a,b,t)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString(),w=s.low*s.low;map.setSky({...sky,'sky-color':mix('#8fbbd0','#8c9cc0',w),'horizon-color':mix('#e4eef1','#ffc792',w),'fog-color':mix('#dfe9ec','#f3d6b8',w)});nearNew=farNew=true;map.triggerRepaint()}
  // вызывается картой перед каждым кадром: тени пересчитываются, только если солнце или вид изменились
  function before(r,cam){if(!live)return;if(dirty){dirty=false;rebuild();nearNew=farNew=true}aim();if(nearNew||farNew)shine();r.shadowMap.needsUpdate=farNew;farNew=false;r.render(far,cam);r.shadowMap.needsUpdate=nearNew;nearNew=false}
  const T={apply,before,mark(){if(on&&!dirty){dirty=true;map.triggerRepaint()}},touch(){if(on){nearNew=true;map.triggerRepaint()}},get info(){return{R2,tiles:tiles.length,S}}};enter(T);return T}
/* ---------- внутри здания ---------- */
function inside({R,scene,sun,hemi,lamps,cv,o}){const was={p:sun.position.clone(),i:sun.intensity,c:sun.color.clone(),h:hemi.intensity,l:lamps.map(l=>l.intensity),b:scene.background.clone()},c0=new V3(0,8,0),z=cv.to(o.lng,o.lat),axis=(a,b)=>{const q=cv.to(o.lng+a/(111320*Math.cos(o.lat*rad)),o.lat+b/110900);return[q[0]-z[0],q[1]-z[1]]},E=axis(1,0),N=axis(0,1);let live=false;
  const gr=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.ShadowMaterial({color:0x14202c,opacity:.35,depthWrite:false}));gr.rotation.x=-Math.PI/2;gr.position.y=-.03;gr.receiveShadow=true;gr.visible=false;gr.userData.nosun=true;scene.add(gr,sun.target);
  const apply=()=>{gr.visible=on;if(!on){if(!live)return;live=false;sun.castShadow=false;sun.position.copy(was.p);sun.target.position.set(0,0,0);sun.intensity=was.i;sun.color.copy(was.c);hemi.intensity=was.h;lamps.forEach((l,i)=>l.intensity=was.l[i]);scene.background.copy(was.b);return}
    if(!live){live=true;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.shadowMap.autoUpdate=false;sun.castShadow=true;camera(sun,60,420,Math.min(coarse?2048:4096,R.capabilities.maxTextureSize));sun.shadow.bias=-.0006;sun.shadow.normalBias=0;sun.shadow.radius=1.5;flags(scene)}
    const s=now(),[e,u,n]=vec(s);sun.position.set(c0.x+(E[0]*e+N[0]*n)*250,c0.y+u*250,c0.z+(E[1]*e+N[1]*n)*250);sun.target.position.copy(c0);sun.intensity=4.4*s.power;sun.color.copy(s.color);hemi.intensity=1.3-.2*s.low;lamps.forEach((l,i)=>l.intensity=was.l[i]*.55);scene.background.copy(was.b).lerp(new THREE.Color(0xffd2a6),s.low*s.low*.7);R.shadowMap.needsUpdate=true};
  const T={apply},leave=enter(T);document.body.classList.add('indoors');layout();apply();return{refresh(){if(on){flags(scene);apply()}},get light(){return on?sun:null},free(){document.body.classList.remove('indoors');sun.shadow.map?.dispose();leave();layout()}}}
show();
return{outside,inside,toggle,off:()=>toggle(false),onchange:f=>subs.push(f),get on(){return on},get now(){return{...now(),min,rise,set}},set(i,m){halt();pick(i);min=Math.max(rise,Math.min(set,m));change()}}})();