(()=>{'use strict';
const {maplibregl,THREE,GLTFLoader,MeshoptDecoder}=V, $=s=>document.querySelector(s);
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const a in p){if(a==='style')e.style.cssText=p[a];else if(a in e)e[a]=p[a];else e.setAttribute(a,p[a])}e.append(...k.filter(x=>x!=null));return e};
const ST={built:['Построен','#168a5b'],building:['Строится','#e07b12'],planned:['Проект','#3c68d8']};
const HOME={center:[34.6585,31.806],zoom:12.5,pitch:55,bearing:20};
const ZONES=[['Порт Ашдод',34.6535,31.829,14.2,1],['Южный порт',34.6485,31.8455,14.3,1],['Северная промзона',34.6803,31.8338,14.4,1],['Городская промзона',34.6647,31.8176,14.6,1],['Промзона Ад-Халом',34.6625,31.7625,15,1],['НПЗ',34.686,31.8455,14.4,1],['Электростанция Эшколь',34.6571,31.8404,15,1],['ELTA Systems',34.6655,31.795,15.4,1],['Марина',34.6325,31.7935,15,1]];
[['А',34.64498,31.80849],['Б',34.65402,31.80501],['Г',34.66281,31.79965],['Д',34.64191,31.80049],['Е',34.6479,31.79644],['Вав',34.65511,31.79334],['Заин',34.66402,31.79049],['Хет',34.65248,31.78728],['Тет',34.66097,31.78383],['Йуд',34.64866,31.78174],['Йуд-Алеф',34.63066,31.78342],['Йуд-Бет',34.6372,31.77929],['Йуд-Гимель',34.6443,31.77581],['Йуд-Далет',34.64979,31.77459],['Тет-Вав',34.62943,31.77246],['Тет-Заин',34.63757,31.77017],['Йуд-Заин',34.62576,31.76794],['Сити',34.64295,31.78834]].forEach(q=>ZONES.push([q[0]==='Сити'?q[0]:'Квартал '+q[0],q[1],q[2],15,0]));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
if(new URLSearchParams(location.search).has('view')||(location.protocol!=='file:'&&!new URLSearchParams(location.search).has('edit')))document.body.classList.add('view');
const viewOnly=document.body.classList.contains('view');

/* ---------- хранение ---------- */
let items=[],sel=null,editing=false,cube=0,filter='all',moveMode='obj',placing=false;
const db=new Promise((ok,no)=>{const r=indexedDB.open('ashdod3d',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const load=async()=>{const file=window.PROJECTS||{savedAt:0,items:[]};let loc=null;
  if(!viewOnly)try{const d=await db;loc=await new Promise((ok,no)=>{const q=d.transaction('s').objectStore('s').get('p');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}catch(e){hint('Браузер не даёт сохранять данные. Пользуйтесь кнопкой «Сохранить в файл».')}
  const f=unpack(file.items);if(!loc)return f;if(loc.savedAt>=file.savedAt){
    // новые здания из файла добавляем, а те, что человек сам удалил (они в seen), не возвращаем
    const had=new Set([...(loc.seen||[]),...loc.items.map(o=>o.id)]);return[...f.filter(o=>!had.has(o.id)),...loc.items]}const ids=new Set(f.map(o=>o.id));return[...f,...loc.items.filter(o=>!ids.has(o.id)&&o.id!=="demo")]};
let saveT;const save=()=>{if(viewOnly)return;clearTimeout(saveT);saveT=setTimeout(async()=>{try{const d=await db,t=d.transaction('s','readwrite');t.objectStore('s').put({savedAt:Date.now(),seen:(window.PROJECTS?.items||[]).map(o=>o.id),items},'p');t.onerror=t.onabort=()=>hint('Не удалось сохранить в браузере: возможно, не хватает места. Сохраните в файл.')}catch(e){hint('Не удалось сохранить в браузере. Сохраните в файл.')}},300)};
const b64=buf=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(new Blob([buf]))});
const bin=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
const unpack=a=>a.map(o=>o.model&&typeof o.model.buf==='string'?{...o,model:{...o.model,buf:bin(o.model.buf)}}:o);
const valid=a=>Array.isArray(a)&&a.every(o=>o&&typeof o.id==='string'&&typeof o.name==='string'&&ST[o.status]&&isFinite(o.lng)&&isFinite(o.lat)&&Array.isArray(o.parts));

/* ---------- геометрия ---------- */
const mLat=110900,mLng=l=>111320*Math.cos(l*Math.PI/180),rad=Math.PI/180;
const rot=(x,y,a)=>{const c=Math.cos(a*rad),s=Math.sin(a*rad);return[x*c+y*s,-x*s+y*c]}; // по часовой стрелке, как на компасе
const toLL=(o,x,y)=>{const[a,b]=rot(x,y,o.rot||0);return[o.lng+a/mLng(o.lat),o.lat+b/mLat]};
const partRing=(o,p)=>{const l=p.poly||[[-p.w/2,-p.d/2],[p.w/2,-p.d/2],[p.w/2,p.d/2],[-p.w/2,p.d/2]];
  const r=l.map(([x,y])=>{const[a,b]=rot(x,y,p.rot||0);return toLL(o,a+p.x,b+p.y)});r.push(r[0]);return r};
const inR=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const mid=r=>{let x=0,y=0,n=r.length-1;for(let i=0;i<n;i++){x+=r[i][0];y+=r[i][1]}return[x/n,y/n]};
// размер известен из списка объектов ещё до загрузки самой модели
const sizeM=o=>models.get(o.id)?.size||(o.model?.size?{x:o.model.size[0],y:o.model.size[1],z:o.model.size[2]}:null);
const modelRing=o=>{const z=sizeM(o);if(!z)return null;const s=o.model.scale,w=z.x*s,d=z.z*s;return partRing(o,{x:0,y:0,w,d,rot:o.model.rot})};
const topOf=o=>Math.max(4,...o.parts.map(p=>p.z+p.h),o.model&&sizeM(o)?o.model.alt+sizeM(o).y*o.model.scale:0);
const sizeOf=o=>{let m=20;const R=o.parts.map(p=>partRing(o,p));const mr=o.model&&modelRing(o);if(mr)R.push(mr);R.flat().forEach(c=>m=Math.max(m,Math.hypot((c[0]-o.lng)*mLng(o.lat),(c[1]-o.lat)*mLat)));return m*2};
const shown=()=>items.filter(o=>filter==='all'||o.status===filter);

/* ---------- карта ---------- */
const src=d=>({type:'geojson',data:d,tolerance:.25}), empty={type:'FeatureCollection',features:[]};
const map=new maplibregl.Map({container:'map',...HOME,minZoom:10.5,maxZoom:20,maxPitch:80,attributionControl:false,canvasContextAttributes:{antialias:true},
  maxBounds:[[34.35,31.6],[34.98,32.02]],
  style:{version:8,sources:{land:src(CITY.land),areas:src(CITY.areas),roads:src(CITY.roads),rails:src(CITY.rails),piers:src(CITY.piers),
    b:{...src(CITY.buildings),maxzoom:16},own:{type:'geojson',data:empty,tolerance:0},
    sat:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Снимки © Esri, Maxar, Earthstar Geographics'}},
  sky:{'sky-color':'#8fbbd0','horizon-color':'#e4eef1','fog-color':'#dfe9ec','fog-ground-blend':.75,'horizon-fog-blend':.7,'sky-horizon-blend':.8},
  light:{anchor:'map',position:[1.3,215,38],intensity:.22,color:'#fffaf0'},
  layers:[{id:'sea',type:'background',paint:{'background-color':'#9fc3d2'}},
   {id:'land',type:'fill',source:'land',paint:{'fill-color':'#ebece6'}},
   {id:'areas',type:'fill',source:'areas',paint:{'fill-color':['match',['get','k'],'ind','#dcd7dc','com','#ead9d2','res','#e6e5de','con','#e2d8c2','green','#c5d8b3','farm','#dce1c4','sand','#efe3c0','water','#9fc3d2','#ebece6']}},
   {id:'piers',type:'line',source:'piers',paint:{'line-color':'#c9c8c2','line-width':['interpolate',['exponential',2],['zoom'],12,1,18,24]}},
   {id:'sat',type:'raster',source:'sat',layout:{visibility:'none'}},
   {id:'rcase',type:'line',source:'roads',minzoom:13,filter:['>=',['get','c'],2],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#bfc3c2','line-width':['interpolate',['exponential',1.7],['zoom'],12,['+',1,['*',.5,['get','c']]],18,['+',10,['*',6,['get','c']]]]}},
   {id:'roads',type:'line',source:'roads',filter:['any',['>=',['zoom'],14],['>=',['get','c'],2]],layout:{'line-cap':'round','line-join':'round','line-sort-key':['get','c']},paint:{'line-color':['match',['get','c'],5,'#f3cf8c',4,'#f7e2b3','#ffffff'],'line-width':['interpolate',['exponential',1.7],['zoom'],12,['+',.3,['*',.45,['get','c']]],18,['+',6,['*',6,['get','c']]]]}},
   {id:'rails',type:'line',source:'rails',paint:{'line-color':'#7d858a','line-width':1.5,'line-dasharray':[4,2]}},
   {id:'b',type:'fill-extrusion',source:'b',paint:{'fill-extrusion-color':['match',['get','k'],'ind','#b9c6d3','com','#e3c3b0','pub','#d9d0b4','tank','#d5dadd','#f4f1ea'],'fill-extrusion-height':['get','h'],'fill-extrusion-opacity':1}},
   {id:'own',type:'fill-extrusion',source:'own',filter:['!',['has','m']],paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','z'],'fill-extrusion-height':['get','t']}},
   {id:'pick',type:'fill-extrusion',source:'own',filter:['has','m'],paint:{'fill-extrusion-color':'#fff','fill-extrusion-base':['get','z'],'fill-extrusion-height':['get','t'],'fill-extrusion-opacity':.01}}]}});
map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');map.addControl(new maplibregl.ScaleControl(),'bottom-right');
map.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}),'bottom-right');
// место под панелями; на иврите панели меняются сторонами
const side=()=>{const a=innerWidth>1000?300:290,b=innerWidth>1000&&sel?320:0;return isRTL()?{left:b,right:a,top:0,bottom:0}:{left:a,right:b,top:0,bottom:0}};
const pad=()=>map.setPadding(innerWidth>760&&!bare()?side():{left:0,right:0,top:0,bottom:0});
let padT;addEventListener('resize',()=>{clearTimeout(padT);padT=setTimeout(pad,200)});
map.on('error',e=>console.warn(e.error?.message||e));

/* ---------- модели GLB (three.js) ---------- */
const O=maplibregl.MercatorCoordinate.fromLngLat(HOME.center),US=O.meterInMercatorCoordinateUnits();
const scene=new THREE.Scene(),cam=new THREE.Camera(),models=new Map();let renderer,mvp=null;
const hemi=new THREE.HemisphereLight(0xffffff,0x9a9488,2.2);scene.add(hemi);const sun=new THREE.DirectionalLight(0xfff4e0,2.4);sun.position.set(-.6,1,.5);scene.add(sun);
const base=new THREE.Matrix4().makeTranslation(O.x,O.y,0).scale(new THREE.Vector3(US,-US,US)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));
const layer3d={id:'models',type:'custom',renderingMode:'3d',onAdd(m,gl){renderer=new THREE.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true});renderer.autoClear=false;renderer.localClippingEnabled=true},
  render(gl,a){mvp=a.defaultProjectionData.mainMatrix;cam.projectionMatrix.fromArray(mvp).multiply(base);if(models.size||window.Sun?.on){renderer.resetState();renderer.setViewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);day?.before(renderer,cam);renderer.render(scene,cam)}}};
const drop=id=>{const g=models.get(id);if(!g)return;if(cut?.on?.id===id)cut.off();scene.remove(g.root);for(const r of[g.root,g.inner])r?.traverse(n=>{n.geometry?.dispose();[].concat(n.material||[]).forEach(m=>{for(const k in m)m[k]?.isTexture&&m[k].dispose();m.dispose()})});models.delete(id)};
const placeModel=o=>{const g=models.get(o.id);if(!g||!o.model)return;const p=maplibregl.MercatorCoordinate.fromLngLat([o.lng,o.lat]),k=p.meterInMercatorCoordinateUnits()/US*o.model.scale;
  g.root.position.set((p.x-O.x)/US,o.model.alt,(p.y-O.y)/US);g.root.scale.setScalar(k);g.root.rotation.y=-((o.rot||0)+o.model.rot)*rad;g.root.visible=shown().includes(o)&&areas?.on!==o};
const parse=buf=>new Promise((ok,no)=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf.slice(0),'',ok,no));
// модель либо лежит в самом объекте (только что загружена человеком), либо в своём файле objects/<id>/model.js
async function bytesOf(o){if(o.model.buf)return o.model.buf;await script(o.model.src);const s=window.MODEL_DATA?.[o.id];if(!s)throw Error('нет модели '+o.id);delete MODEL_DATA[o.id];return bin(s)}
async function addModel(o){const M=o.model,g=await parse(await bytesOf(o));if(!items.includes(o)||o.model!==M)return;drop(o.id);g.scene.traverse(n=>{if(n.material?.name==="glass"){n.material.polygonOffset=true;n.material.polygonOffsetFactor=-2;n.material.polygonOffsetUnits=-400}});const root=new THREE.Group(),bx=new THREE.Box3().setFromObject(g.scene);if(bx.isEmpty())throw Error('empty');const c=bx.getCenter(new THREE.Vector3());
  g.scene.position.sub(new THREE.Vector3(c.x,bx.min.y,c.z));root.add(g.scene);scene.add(root);const size=bx.getSize(new THREE.Vector3());models.set(o.id,{root,size});o.model.size=size.toArray().map(v=>+v.toFixed(2));placeModel(o)}
// в памяти держим не больше KEEP моделей: выбранную и ближайшие к центру экрана
const KEEP=6,used=new Map(),loading=new Map(),bad=new Set();let sweepT=0;
const ensure=o=>{used.set(o.id,performance.now());if(!o.model||models.has(o.id))return Promise.resolve();let p=loading.get(o.id);if(!p){p=addModel(o).then(()=>{draw();if(sel===o&&!editing)panel()}).finally(()=>loading.delete(o.id));loading.set(o.id,p)}return p};
const sweep=()=>{if(sweepT)return;sweepT=setTimeout(async()=>{sweepT=0;if(walk||entering)return;const c=map.getCenter(),b=map.getBounds(),d=o=>Math.hypot((o.lng-c.lng)*.85,o.lat-c.lat);
  const near=map.getZoom()<15?[]:shown().filter(o=>o.model&&!bad.has(o.id)&&d(o)<.012&&b.contains([o.lng,o.lat])).sort((p,q)=>d(p)-d(q)).slice(0,KEEP-1);if(sel?.model&&!bad.has(sel.id)&&!near.includes(sel))near.unshift(sel);
  const want=new Set(near.map(o=>o.id));for(const id of[...models.keys()].filter(i=>!want.has(i)).sort((p,q)=>(used.get(p)||0)-(used.get(q)||0))){if(models.size+near.filter(o=>!models.has(o.id)).length<=KEEP)break;drop(id)}
  draw();for(const o of near)try{await ensure(o)}catch(e){console.warn(e);bad.add(o.id);hint(`Модель объекта «${o.name}» не читается.`)}},250)};

/* ---------- отрисовка объектов ---------- */
let hidKey='',meas=null,areas=null,cut=null,day=null,hidIds=[],sunCity=false;const showCity=()=>{const a=hidIds;map.setFilter('b',sunCity?['==',['id'],-1]:a.length?['!',['in',['id'],['literal',a]]]:null)};const centers=CITY.buildings.features.map(f=>[f.id,mid(f.geometry.coordinates[0]),f.geometry.coordinates[0]]);
function draw(live){meas?.stale();const fs=[],rings=[];
  for(const o of shown()){o.parts.forEach((p,i)=>{const r=partRing(o,p);rings.push(r);fs.push({type:'Feature',properties:{id:o.id,i,c:p.color,z:p.z,t:p.z+p.h},geometry:{type:'Polygon',coordinates:[r]}})});
    if(o.model){placeModel(o);const r=modelRing(o);if(r){rings.push(r);fs.push({type:'Feature',properties:{id:o.id,...(models.has(o.id)?{m:1}:{c:'#d9ccb4'}),z:o.model.alt,t:topOf(o)},geometry:{type:'Polygon',coordinates:[r]}})}}}
  for(const o of items)if(o.model)placeModel(o);
  map.getSource('own')?.setData({type:'FeatureCollection',features:fs});
  if(!live){const hid=[];for(const[id,c,r]of centers)for(const q of rings){if(Math.abs(q[0][0]-c[0])>.006||Math.abs(q[0][1]-c[1])>.006)continue;if(inR(c,q)||inR(mid(q),r)){hid.push(id);break}}
    const k=hid.join();if(k!==hidKey){hidKey=k;hidIds=hid;showCity()}}
  day?.mark();map.triggerRepaint()}
const pins=new Map();
function drawPins(){$('#pins').replaceChildren();pins.clear();for(const o of shown()){const c='--c:'+ST[o.status][1],p=el('button',{className:'pin',style:c,textContent:T(o.name),title:o.name,onclick:()=>go(o)}),s=el('i',{className:'stem',style:c});$('#pins').append(s,p);pins.set(o,[p,s])}movePins()}
// что видно с какого расстояния до здания, в метрах: дальше LABEL только точка, ближе FLAG ещё и флажки
const LABEL=300,FLAG=220;let flagOf=null;
function movePins(){if(!mvp)return;const W=innerWidth,H=innerHeight,mpp=40075016.7*Math.cos(map.getCenter().lat*rad)/(512*2**map.getZoom()),
    at=(ll,z)=>{const m=maplibregl.MercatorCoordinate.fromLngLat(ll,z),f=i=>mvp[i]*m.x+mvp[i+4]*m.y+mvp[i+8]*m.z+mvp[i+12],w=f(3);return{w,x:(f(0)/w+1)/2*W,y:(1-f(1)/w)/2*H}};
  const L=[];for(const[o,[p,s]]of pins){const q=at([o.lng,o.lat],topOf(o)),on=q.w>0&&q.x>-50&&q.x<W+50&&q.y>0&&q.y<H+50;p.style.visibility=s.style.visibility=on?'':'hidden';if(!on)continue;
    // у выбранного объекта всё видно и с того места, куда прилетает камера
    const m=q.w*mpp-sizeOf(o)/2,home=o===sel&&map.getZoom()>=homeZoom(o)-.25;L.push({o,p,s,q,m,label:home||m<=LABEL,flag:home||m<=FLAG})}
  L.sort((a,b)=>(b.o===sel)-(a.o===sel)||a.m-b.m);const busy=[];
  for(const e of L){const{p,s,q}=e;if(e.label){const w=(p.wide??=p.classList.contains('mini')?(p.classList.remove('mini'),p.offsetWidth):p.offsetWidth)/2+4,r=[q.x-w,q.y-60,q.x+w,q.y-22];if(busy.some(b=>r[0]<b[2]&&r[2]>b[0]&&r[1]<b[3]&&r[3]>b[1]))e.label=false;else busy.push(r)}
    p.classList.toggle('mini',!e.label);s.style.opacity=e.label?1:0;p.style.transform=e.label?`translate(${q.x}px,${q.y-26}px) translate(-50%,-100%)`:`translate(${q.x}px,${q.y}px) translate(-50%,-50%)`;s.style.transform=`translate(${q.x-1}px,${q.y-26}px)`}
  const near=editing?sel:L.find(e=>e.flag&&e.o.views?.some(v=>v.p))?.o||null;if(near!==flagOf)return drawFlags(near);
  if(!flags.size)return;const far=at([near.lng,near.lat],0).w;
  for(const[v,b]of flags){const q=at(toLL(near,v.p[0],v.p[1]),v.p[2]),on=q.w>0&&q.x>-20&&q.x<W+20&&q.y>0&&q.y<H+40;b.style.visibility=on?'':'hidden';b.classList.toggle('back',q.w>far);if(on)b.style.transform=`translate(${q.x}px,${q.y}px) translate(0,-100%) scale(${Math.max(.7,Math.min(1,130/(q.w*mpp))).toFixed(3)})`}}
// флажки с рендерами у выбранного объекта
const flags=new Map();
function drawFlags(o=flagOf){flagOf=o;flags.clear();$('#flags').replaceChildren();for(const v of o?.views||[]){if(!v.p)continue;const b=el('button',{className:'flag',textContent:v.n,title:'Открыть рендер',onclick:()=>openView(o,v)});$('#flags').append(b);flags.set(v,b)}movePins()}
const flyView=v=>new Promise(ok=>{if(!v.cam)return ok();fly({...v.cam,duration:calm?0:2200,padding:{left:0,right:0,top:0,bottom:0}});const t=setTimeout(ok,2800);map.once('moveend',()=>{clearTimeout(t);ok()})});
const openView=(o,v,play)=>{meas.off();areas.off();cut.off();setOrbit(false);Views.open({list:o.views,i:o.views.indexOf(v),title:o.name,play,fly:flyView,inside:o.inside&&o.model?v=>goIn(o,v.floor,v):null})};
function drawList(){const n=k=>items.filter(o=>o.status===k).length;$('#count').textContent=items.length?`Объектов: ${items.length}`:'Объектов пока нет';document.body.classList.toggle('many',items.length>12);$('#lq').hidden=items.length<9;const lq=$('#lq').hidden?'':$('#lq').value.trim().toLowerCase();
  $('#filters').replaceChildren(...[['all','Все'],...Object.entries(ST).map(([k,v])=>[k,`${v[0]} ${n(k)}`])].map(([k,t])=>el('button',{type:'button',textContent:t,'aria-pressed':filter===k,onclick:()=>{filter=k;refresh()}})));
  $('#list').replaceChildren(...shown().filter(o=>!lq||(o.name+' '+T(o.name)+' '+(o.desc||'')).toLowerCase().includes(lq)).map(o=>el('li',{},el('button',{className:o===sel?'on':'',onclick:()=>go(o)},el('span',{className:'dot',style:'--c:'+ST[o.status][1]}),el('span',{textContent:o.name})))))}
const refresh=live=>{draw(live);if(!live){drawPins();drawList()}};

/* ---------- полёт и вращение ---------- */
const showCard=()=>document.body.classList.remove('nocard');const bare=()=>document.body.classList.contains('clean');let orbit=false,last=0,flight=0;const setOrbit=v=>{orbit=v;last=0;$('#spin').setAttribute('aria-pressed',v);if(v)requestAnimationFrame(tick)};
const tick=t=>{if(!orbit)return;if(last)map.setBearing(map.getBearing()+Math.min(t-last,60)*.006);last=t;requestAnimationFrame(tick)};
const stop=()=>{flight++;if(orbit)setOrbit(false)};
['mousedown','wheel','touchstart'].forEach(e=>map.getCanvasContainer().addEventListener(e,stop,{passive:true}));
function fly(to,after){setOrbit(false);const f=++flight;map.stop();to={padding:bare()?{left:0,right:0,top:0,bottom:0}:innerWidth>760?side():{left:0,right:0,top:0,bottom:innerHeight*.2},...to};$('#top').setAttribute('aria-pressed',(to.pitch??60)<5);map.flyTo({pitch:60,curve:1.5,duration:calm?0:3800,essential:true,...to});if(after)map.once('moveend',()=>setTimeout(()=>{if(f===flight)after()},50))}
const homeZoom=o=>o.cam?.zoom??Math.min(18.2,Math.max(14.5,Math.log2(156543*.85*Math.min(innerWidth>760?innerWidth-(innerWidth>1000?620:290):innerWidth,innerHeight)*.75/Math.max(sizeOf(o),topOf(o)*1.6)/2)));
function go(o,spin=true){areas?.off();cut?.off();sel=o;editing=false;cube=0;drawList();panel();if(o.model)ensure(o).catch(e=>{console.warn(e);bad.add(o.id);hint(`Модель объекта «${o.name}» не читается.`)});
  const z=homeZoom(o);
  fly(o.cam||{center:[o.lng,o.lat],zoom:z,pitch:62,bearing:map.getBearing()+50},spin&&!calm?()=>sel===o&&!editing&&setOrbit(true):null)}
const close=()=>{areas?.off();cut?.off();sel=null;editing=false;panel();drawList()};

/* ---------- вход внутрь ---------- */
// прогулка и её данные загружаются только при входе
const WALK=['data/logos.js','shot.js','lift.js','guide.js','tour.js','walk.js'];let entering=false,walk=null,walkReady=null;
const script=u=>new Promise((ok,no)=>{const e=el('script',{src:u+(window.VER?'?v='+VER:'')});e.onload=()=>{e.remove();ok()};e.onerror=()=>{e.remove();no(Error(u))};document.head.append(e)});
const loadWalk=()=>{walkReady??=(async()=>{for(const u of WALK)await script(u)})();walkReady.catch(()=>walkReady=null);return walkReady};
async function goIn(o,top,view){if(entering||walk)return;meas.off();areas.off();cut.off();entering=true;try{hint('Открываю этаж…',true);const[,,buf]=await Promise.all([loadWalk(),window.INSIDE_DATA?.[o.id]||script(o.inside),bytesOf(o),ensure(o)]);hint('');const d=INSIDE_DATA[o.id],f=flight+1;
  await new Promise(ok=>{fly({...Walk.approach(o,d,top),padding:{left:0,right:0,top:0,bottom:0}});map.once('moveend',ok)});if(flight!==f)return;
  const ins=(o.views||[]).filter(v=>v.at);
  walk=await Walk.enter({o:{...o,model:{...o.model,buf}},d,top,map,buildings:CITY.buildings.features,flags:ins,hint,onFlag:v=>Views.open({list:ins,i:ins.indexOf(v),title:o.name}),onExit:()=>{walk=null;go(o)}});
  if(view){const w=walk,t=setInterval(()=>{if(walk!==w)return clearInterval(t);if(!w.flying){clearInterval(t);w.hop({p:view.at,t:view.to},view.floor)}},150)}}catch(e){console.warn(e);hint('Не удалось открыть этаж. Проверьте, что папка data на месте.')}finally{entering=false}}

/* ---------- панель ---------- */
let hintT;const hint=(t,keep)=>{clearTimeout(hintT);$('#hint').textContent=t||'';$('#hint').hidden=!t;if(t&&!keep)hintT=setTimeout(()=>$('#hint').hidden=true,5000)};
const num=(t,o,k,min,max,step=1)=>{const set=(v,from)=>{if(!isFinite(v)||from.value==='')return;o[k]=Math.max(min,v);(from===r?n:r).value=o[k];refresh(true);clearTimeout(num.t);num.t=setTimeout(()=>refresh(),250);save()};
  const r=el('input',{type:'range',min,max,step,value:o[k],'aria-label':t,oninput:()=>set(+r.value,r)}),n=el('input',{type:'number',min,step:'any',value:o[k],'aria-label':t,oninput:()=>set(+n.value,n)});return el('div',{className:'num'},el('span',{textContent:t}),r,n)};
function panel(){const P=$('#panel'),o=sel;drawFlags();P.hidden=!o;if(!o){P.replaceChildren();return}
  const x=el('button',{className:'x',textContent:'×','aria-label':'Закрыть',onclick:close});
  if(!editing){P.replaceChildren(el('div',{className:'top'},el('h2',{textContent:o.name}),x),el('div',{className:'status'},el('span',{className:'dot',style:'--c:'+ST[o.status][1]}),ST[o.status][0]+`, высота ${Math.round(topOf(o)*10)/10} м`),o.desc?el('p',{textContent:o.desc}):'',
    o.model&&!models.has(o.id)&&!bad.has(o.id)?el('div',{className:'wait',role:'status',textContent:'Загружаю модель…'}):'',
    o.views?.length?el('div',{className:'views'},...o.views.map(v=>el('button',{title:v.n,onclick:()=>openView(o,v)},el('img',{src:v.th||v.img,alt:'',loading:'lazy'}),el('span',{textContent:v.n})))):'',
    o.views?.length>1?el('button',{textContent:'Показать рендеры по порядку',onclick:()=>openView(o,o.views[0],true)}):'',
    window.FLOORS?.[o.id]?el('div',{className:'floors'},...FLOORS[o.id].map(([a,b,i])=>{const k=[el('b',{textContent:a}),el('span',{textContent:b})];return i!=null&&o.inside&&o.model?el('button',{title:'Войти на этот этаж',onclick:()=>goIn(o,i)},...k):el('div',{},...k)})):'',
    o.inside&&o.model?el('button',{className:'primary',textContent:'Войти внутрь',onclick:()=>goIn(o)}):'',
    el('div',{className:'row'},el('button',{textContent:'Прилететь',onclick:()=>go(o)}),el('button',{className:'edit-only',textContent:'Изменить',onclick:()=>{stop();editing=true;panel()}})));return}
  const name=el('input',{value:o.name,oninput:()=>{o.name=name.value.trim()||'Без названия';drawPins();drawList();save()}});
  const st=el('select',{onchange:()=>{o.status=st.value;if(filter!=='all'&&filter!==o.status)filter='all';refresh();save()}},...Object.entries(ST).map(([k,v])=>el('option',{value:k,textContent:v[0],selected:k===o.status})));
  const ds=el('textarea',{rows:3,value:o.desc||'',oninput:()=>{o.desc=ds.value;save()}});
  cube=Math.min(cube,o.parts.length-1);const p=o.parts[cube];
  const seg=(v,t)=>el('button',{textContent:t,'aria-pressed':moveMode===v,onclick:()=>{moveMode=v;panel()}});
  const cubes=el('fieldset',{},el('legend',{textContent:'Кубики'}),el('div',{className:'row'},...o.parts.map((_,i)=>el('button',{textContent:i+1,'aria-pressed':i===cube,onclick:()=>{cube=i;panel()}})),
    el('button',{textContent:'+ Кубик',onclick:()=>{const l=o.parts[cube];o.parts.push(l?{x:l.x,y:l.y,w:15,d:15,z:l.z+l.h,h:6,rot:l.rot,color:l.color}:{x:0,y:0,w:20,d:20,z:0,h:9,rot:0,color:ST[o.status][1]});cube=o.parts.length-1;moveMode='cube';refresh();panel();save()}})));
  if(p){const col=el('input',{type:'color',value:p.color,'aria-label':'Цвет',oninput:()=>{p.color=col.value;refresh(true);save()}});
    if(!p.poly)cubes.append(num('Ширина, м',p,'w',1,200),num('Длина, м',p,'d',1,200));
    cubes.append(num('Высота, м',p,'h',.5,120,.5),num('От земли, м',p,'z',0,120,.5),num('Поворот, °',p,'rot',-180,180),el('div',{className:'row'},col,el('button',{className:'danger',textContent:'Удалить кубик',onclick:()=>{if(!confirm('Удалить кубик '+(cube+1)+'?'))return;o.parts.splice(cube,1);cube=0;refresh();panel();save()}})))}
  const mod=el('fieldset',{},el('legend',{textContent:'Модель GLB'}));
  if(o.model){const s=models.get(o.id)?.size,k=o.model.scale;mod.append(el('div',{textContent:o.model.name+(s?` (${(s.x*k).toFixed(1)} × ${(s.z*k).toFixed(1)} × ${(s.y*k).toFixed(1)} м)`:'')}),num('Масштаб',o.model,'scale',.001,10,.01),num('Поворот, °',o.model,'rot',-180,180),num('От земли, м',o.model,'alt',-50,100,.1),
    el('div',{className:'row'},el('button',{textContent:'Заменить',onclick:()=>$('#fGlb').click()}),el('button',{className:'danger',textContent:'Убрать модель',onclick:()=>{if(!confirm('Убрать модель из объекта?'))return;delete o.model;drop(o.id);refresh();panel();save()}})))}
  else mod.append(el('button',{textContent:'Загрузить модель',onclick:()=>$('#fGlb').click()}));
  const vs=el('fieldset',{},el('legend',{textContent:'Флажки с рендерами'}),...(o.views||[]).map(v=>{const n=el('input',{value:v.n,'aria-label':'Название рендера',oninput:()=>{v.n=n.value.trim()||'Рендер';if(flags.get(v))flags.get(v).textContent=v.n;save()}});
    return el('div',{className:'vrow'},el('img',{src:v.th||v.img,alt:''}),n,v.at?'':el('button',{textContent:'Ракурс',title:'Запомнить текущий вид карты для этого рендера',onclick:()=>{v.cam=camNow();save();hint('Перед этим рендером камера прилетит сюда.')}}),el('button',{className:'danger',textContent:'×','aria-label':'Убрать рендер',onclick:()=>{if(!confirm(`Убрать рендер «${v.n}»?`))return;o.views=o.views.filter(q=>q!==v);panel();save()}}))}),
    el('button',{textContent:'+ Добавить рендер',onclick:()=>$('#fImg').click()}));
  P.replaceChildren(el('div',{className:'top'},el('h2',{textContent:'Редактирование'}),x),el('label',{},'Название',name),el('label',{},'Статус',st),el('label',{},'Описание',ds),
    el('div',{className:'status',textContent:'Перетаскивайте мышью на карте:'}),el('div',{className:'row'},seg('obj','Весь объект'),seg('cube','Один кубик')),num('Поворот, °',o,'rot',-180,180),vs,cubes,mod,
    el('div',{className:'row'},el('button',{textContent:'Запомнить ракурс',onclick:()=>{o.cam=camNow();save();hint('Теперь к объекту прилетаем с этого ракурса.')}}),el('button',{className:'primary',textContent:'Готово',onclick:()=>{editing=false;refresh();panel()}})),
    el('button',{className:'danger',textContent:'Удалить объект',onclick:()=>{if(!confirm(`Удалить объект «${o.name}»?`))return;items=items.filter(q=>q!==o);drop(o.id);close();refresh();save()}}))}
const camNow=()=>{const c=map.getCenter();return{center:[+c.lng.toFixed(7),+c.lat.toFixed(7)],zoom:+map.getZoom().toFixed(2),pitch:+map.getPitch().toFixed(1),bearing:+map.getBearing().toFixed(1)}};
// точка под курсором на модели или на земле, в метрах от центра объекта
function hitPoint(o,pt){const k=cam.projectionMatrix.clone().invert(),x=pt.x/innerWidth*2-1,y=1-pt.y/innerHeight*2,a=new THREE.Vector3(x,y,-1).applyMatrix4(k),b=new THREE.Vector3(x,y,1).applyMatrix4(k),ray=new THREE.Raycaster(a,b.sub(a).normalize()),g=models.get(o.id);
  const p=(g&&ray.intersectObject(g.root,true)[0]?.point)||ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3());if(!p)return null;const c=maplibregl.MercatorCoordinate.fromLngLat([o.lng,o.lat]),[u,v]=rot(p.x-(c.x-O.x)/US,-(p.z-(c.y-O.y)/US),-(o.rot||0));return[u,v,Math.max(0,p.y)].map(q=>+q.toFixed(2))}
const shrink=async(f,max,q)=>{const b=await createImageBitmap(f),k=Math.min(1,max/Math.max(b.width,b.height)),c=el('canvas',{width:Math.round(b.width*k),height:Math.round(b.height*k)});c.getContext('2d').drawImage(b,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
let newView=null;
function create(o){items.push(o);filter='all';sel=o;cube=0;moveMode='obj';editing=true;refresh();panel();save();$('#panel input').select()}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const setPlacing=v=>{placing=v;document.body.classList.toggle('placing',v);$('#add').textContent=v?'Отменить':'Добавить объект';hint(v?'Щёлкните по карте. По пустому месту встанет кубик, по зданию города оно станет вашим объектом.':'',true)};

/* ---------- мышь ---------- */
const own=pt=>map.queryRenderedFeatures(pt,{layers:['own','pick']})[0];
map.on('click',e=>{if(areas.on)return;if(meas.on)return meas.click(e.point);if(newView){const[o,v]=newView;newView=null;document.body.classList.remove('placing');hint('');const p=sel===o&&hitPoint(o,e.point);if(!p)return hint('Здесь флажок не поставить. Добавьте рендер ещё раз.');v.p=p;v.cam=camNow();(o.views??=[]).push(v);panel();save();hint('Флажок стоит. Ракурс карты запомнен, его можно поменять кнопкой «Ракурс».');return}
  if(placing){setPlacing(false);const f=map.queryRenderedFeatures(e.point,{layers:['b']})[0],b=f&&CITY.buildings.features.find(x=>x.id===f.id);stop();
    if(b){const r=b.geometry.coordinates[0],[lng,lat]=mid(r);create({id:uid(),name:b.properties.n||b.properties.a||'Новый объект',status:'built',lng,lat,rot:0,desc:'',parts:[{x:0,y:0,z:0,h:b.properties.h,rot:0,color:ST.built[1],poly:r.slice(0,-1).map(c=>[(c[0]-lng)*mLng(lat),(c[1]-lat)*mLat])}]});if(b.properties.e)hint('Высота этого здания оценочная. Поправьте её на панели.')}
    else create({id:uid(),name:'Новый объект',status:'building',lng:e.lngLat.lng,lat:e.lngLat.lat,rot:0,desc:'',parts:[{x:0,y:0,w:40,d:25,z:0,h:12,rot:0,color:ST.building[1]}]});return}
  const f=own(e.point);if(!f)return;const o=items.find(q=>q.id===f.properties.id);if(!o)return;if(editing&&o===sel){if(f.properties.i!=null){cube=f.properties.i;panel()}return}showCard();go(o)});
let drag=null;
const start=e=>{if(areas.on||meas.on||!editing||!sel||placing||e.originalEvent.button>0||(e.points&&e.points.length>1))return;const f=own(e.point);if(!f||f.properties.id!==sel.id)return;e.preventDefault();if(f.properties.i!=null&&moveMode==='cube'&&cube!==f.properties.i){cube=f.properties.i;panel()}
  const p=moveMode==='cube'&&sel.parts[cube];drag={ll:e.lngLat,p,x:p?p.x:sel.lng,y:p?p.y:sel.lat,moved:false}};
const move=e=>{if(meas.on){map.getCanvas().style.cursor='';if(!e.points)meas.hover(e.point);return}if(!drag){if(!e.points)map.getCanvas().style.cursor=!placing&&own(e.point)?(editing?'move':'pointer'):'';return}
  drag.moved=true;const dx=e.lngLat.lng-drag.ll.lng,dy=e.lngLat.lat-drag.ll.lat;if(drag.p){const[a,b]=rot(dx*mLng(sel.lat),dy*mLat,-(sel.rot||0));drag.p.x=drag.x+a;drag.p.y=drag.y+b}else{sel.lng=drag.x+dx;sel.lat=drag.y+dy;delete sel.cam}refresh(true)};
const end=()=>{if(drag?.moved){refresh();save()}drag=null};
map.on('mousedown',start);map.on('touchstart',start);map.on('mousemove',move);map.on('touchmove',move);addEventListener('mouseup',end);addEventListener('touchend',end);
/* ---------- линейки ---------- */
// соседние дома и кубики рядом с центром экрана: контур в координатах сцены, низ и верх
const toScene=c=>{const m=maplibregl.MercatorCoordinate.fromLngLat(c);return[(m.x-O.x)/US,(m.y-O.y)/US]},unitAt=c=>maplibregl.MercatorCoordinate.fromLngLat(c).meterInMercatorCoordinateUnits()/US;
const prisms=()=>{const c=map.getCenter(),hid=new Set(hidKey.split(',')),out=[],add=(r,z,t,city)=>{const k=unitAt(r[0]);out.push({r:r.map(toScene),z:z*k,t:t*k,city})};
  CITY.buildings.features.forEach((f,i)=>{const m=centers[i][1];if(Math.abs(m[0]-c.lng)<.005&&Math.abs(m[1]-c.lat)<.004&&!hid.has(String(f.id)))add(f.geometry.coordinates[0],0,f.properties.h,true)});
  for(const o of shown()){for(const p of o.parts)add(partRing(o,p),p.z,p.z+p.h,false)}return out};
meas=Measure({closeAreas:()=>{areas.off();cut.off()},map,cam,THREE,models,prisms,hint,stop,ratio:p=>new maplibregl.MercatorCoordinate(O.x+p.x*US,O.y+p.z*US).meterInMercatorCoordinateUnits()/US,begin:()=>{areas.off();cut.off();if(placing)setPlacing(false);newView=null;document.body.classList.remove('placing')}});
/* ---------- солнце ---------- */
const KIND={ind:'#b9c6d3',com:'#e3c3b0',pub:'#d9d0b4',tank:'#d5dadd'};
const sunMap=()=>{day=Sun.outside({map,scene,sun,hemi,models,toScene,renderer:()=>renderer,sel:()=>sel&&[sel.lng,sel.lat],size:()=>Math.max(45,Math.min(130,sizeOf(sel)*.72)),hidden:()=>hidIds.join(),hide:v=>{sunCity=v;showCity()},
  city:()=>{const hid=new Set(hidIds),out=[];for(const f of CITY.buildings.features){if(hid.has(f.id))continue;const r=f.geometry.coordinates[0];out.push({r:r.map(toScene),z:0,t:f.properties.h*unitAt(r[0]),color:KIND[f.properties.k]||'#f4f1ea'})}return out},
  own:()=>{const out=[];for(const o of shown())for(const p of o.parts){const r=partRing(o,p),k=unitAt(r[0]);out.push({r:r.map(toScene),z:p.z*k,t:(p.z+p.h)*k})}return out}});
  Sun.onchange(v=>{$('#mS').setAttribute('aria-pressed',v);if(v)areas.off()});$('#mS').onclick=()=>Sun.toggle()};
/* ---------- площади этажей ---------- */
const withPlans=o=>!!window.AREAS?.[o.id]&&!!o.model;
areas=Areas({map,cam,THREE,scene,models,script,hint,repaint:()=>map.triggerRepaint(),redraw:()=>draw(),ensure:o=>ensure(o),
  pick:()=>{if(sel)return withPlans(sel)?sel:null;const c=map.getCenter(),d=o=>Math.hypot((o.lng-c.lng)*.85,o.lat-c.lat);return shown().filter(withPlans).sort((p,q)=>d(p)-d(q))[0]},
  begin:o=>{Sun.off();cut.off();meas.off();stop();if(placing)setPlacing(false);if(editing||sel!==o){editing=false;sel=o;panel();drawList()}},
  look:(o,bearing,w)=>{const wide=innerWidth>760,s=side(),p=wide&&!bare()?{...s,left:s.left||330,right:s.right||330,top:20,bottom:120}:wide?{left:20,right:340,top:20,bottom:120}:{left:0,right:0,top:280,bottom:120};const room=innerWidth-p.left-p.right;fly({center:[o.lng,o.lat],zoom:Math.min(19.9,Math.log2(40075016.7*Math.cos(o.lat*rad)*Math.max(200,room)*.93/(512*w))),pitch:38,bearing,padding:p,duration:calm?0:1600})}});
/* ---------- разрез ---------- */
cut=Cut({map,cam,THREE,scene,models,hint,stop,repaint:()=>map.triggerRepaint(),touch:()=>day?.touch(),mark:()=>day?.mark(),ensure:o=>ensure(o),
  pick:()=>{if(sel)return sel.model?sel:null;const c=map.getCenter(),d=o=>Math.hypot((o.lng-c.lng)*.85,o.lat-c.lat);return shown().filter(o=>o.model).sort((p,q)=>d(p)-d(q))[0]},
  inside:async o=>{if(!o.inside)return null;await Promise.all([loadWalk(),window.INSIDE_DATA?.[o.id]||script(o.inside)]);return Walk.whole(INSIDE_DATA[o.id])},
  begin:o=>{areas.off();meas.off();stop();if(placing)setPlacing(false);if(editing||sel!==o){editing=false;sel=o;panel();drawList()}},
  look:(o,b,pitch)=>fly({center:[o.lng,o.lat],zoom:homeZoom(o)+(innerWidth>760?.1:-.45),pitch,...(b==null?{}:{bearing:b}),duration:calm?0:1400})});
map.on('moveend',()=>meas.stale());
map.on('render',()=>{movePins();if(mvp){meas.frame();areas.frame();cut.frame()}});
const zoomCls=()=>{const z=map.getZoom();document.body.classList.toggle('far',z<13);document.body.classList.toggle('near',z>16.2)};map.on('zoom',zoomCls);zoomCls();
addEventListener('keydown',e=>{if(e.key!=='Escape'||walk)return;if(newView){newView=null;document.body.classList.remove('placing');hint('')}else if(placing)setPlacing(false);else if(orbit||map.isMoving()){stop();map.stop()}else close()});

/* ---------- кнопки ---------- */
$('#add').onclick=()=>{Sun.off();meas.off();if(!placing)close();setPlacing(!placing)};
$('#spin').onclick=()=>{flight++;setOrbit(!orbit)};
$('#top').onclick=()=>{stop();const v=map.getPitch()>5;$('#top').setAttribute('aria-pressed',v);map.easeTo({pitch:v?0:60,duration:800})};
$('#home').onclick=()=>{close();fly(HOME)};
document.addEventListener('click',e=>{if(e.target.closest?.('.pin'))showCard()},true);
$('#clean').onclick=()=>{const v=document.body.classList.toggle('clean');document.body.classList.toggle('nocard',v);$('#clean').textContent=v?'Показать панели':'Скрыть панели';pad()};
const full=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>hint('Этот браузер не разрешил полный экран. Нажмите F11.'));
$('#full').hidden=!document.documentElement.requestFullscreen;$('#full').onclick=full;
document.addEventListener('fullscreenchange',()=>{$('#full').textContent=document.fullscreenElement?'Обычный экран':'На весь экран'});
$('#sat').onclick=()=>{const v=map.getLayoutProperty('sat','visibility')!=='visible';map.setLayoutProperty('sat','visibility',v?'visible':'none');for(const l of['rcase','roads','rails'])map.setLayoutProperty(l,'visibility',v?'none':'visible');map.setPaintProperty('b','fill-extrusion-opacity',v?.88:1);$('#sat').setAttribute('aria-pressed',v)};
for(const[n,lng,lat,z,big]of ZONES){new maplibregl.Marker({element:el('div',{className:'zone'+(big?'':' q'),textContent:n})}).setLngLat([lng,lat]).addTo(map);if(big)$('#zones').append(el('button',{textContent:n,onclick:()=>{close();fly({center:[lng,lat],zoom:z})}}))}
$('#search').onsubmit=async e=>{e.preventDefault();const q=$('#q').value.trim();if(!q)return;const m=q.match(/^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/);let c=m&&[+m[2],+m[1]];
  if(!c)try{hint('Ищу…',true);const r=await fetch('https://nominatim.openstreetmap.org/search?'+new URLSearchParams({q,format:'json',limit:1,viewbox:'34.605,31.885,34.735,31.745',bounded:1}));if(!r.ok)throw 0;const j=await r.json();if(!j[0])return hint('В Ашдоде такой адрес не найден. Попробуйте на иврите или вставьте координаты из Google Maps.');c=[+j[0].lon,+j[0].lat]}catch(_){return hint('Поиск адреса не ответил. Проверьте интернет или вставьте координаты.')}
  if(c[0]<34.55||c[0]>34.8||c[1]<31.7||c[1]>31.95)return hint('Эта точка за пределами карты Ашдода.');hint('');close();fly({center:c,zoom:17})};
// сохранение: список отдельно, каждая модель и каждый рендер в своей папке objects/<id>
async function pack(){const files=new Map(),list=[],seen=new Set();for(const o of items){let d=o.id.replace(/[^\w-]/g,'_');while(seen.has(d))d+='_';seen.add(d);const dir='objects/'+d+'/',c={...o};
  if(o.model){const{buf,...m}=o.model;c.model=m;if(buf){m.src=dir+'model.js';files.set(m.src,'(window.MODEL_DATA??={})['+JSON.stringify(o.id)+']="'+await b64(buf)+'";')}}
  if(o.views)c.views=o.views.map(v=>{const q={...v};for(const[k,s]of[['img',''],['th','_s']])if(/^data:/.test(v[k]||'')){const f=dir+'views/'+v.id+s+'.jpg';files.set(f,new Blob([bin(v[k].split(',')[1])],{type:'image/jpeg'}));q[k]=f}return q});list.push(c)}
  files.set('data/projects.js','window.PROJECTS='+JSON.stringify({savedAt:Date.now(),items:list})+';');return files}
async function writeTo(root,files){for(const[path,data]of files){const a=path.split('/'),n=a.pop();let d=root;for(const s of a)d=await d.getDirectoryHandle(s,{create:true});const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(data);await w.close()}}
$('#export').onclick=async()=>{if(window.showDirectoryPicker){let root;try{root=await showDirectoryPicker({mode:'readwrite',id:'map'})}catch(e){if(e.name==='AbortError')return}
    if(root){try{await root.getFileHandle('index.html');await(await root.getDirectoryHandle('data')).getFileHandle('city.js')}catch(e){return hint('Это не папка карты. Выберите папку, где лежит index.html.')}
      try{hint('Сохраняю…',true);const f=await pack();await writeTo(root,f);return hint('Сохранено в папку карты. Каждый объект лежит отдельно в папке objects.')}catch(e){console.warn(e);return hint('Не удалось записать в папку. Проверьте, что диск подключён и не защищён от записи.')}}}
  const out=[];for(const o of items)out.push(o.model?.buf?{...o,model:{...o.model,buf:await b64(o.model.buf)}}:o);const u=URL.createObjectURL(new Blob(['window.PROJECTS='+JSON.stringify({savedAt:Date.now(),items:out})+';'],{type:'text/javascript'}));el('a',{href:u,download:'projects.js'}).click();setTimeout(()=>URL.revokeObjectURL(u),5000);hint('Файл projects.js скачан. Положите его в папку data вместо старого.')};
$('#lq').oninput=()=>drawList();
$('#fImg').onchange=async e=>{const f=e.target.files[0],o=sel;e.target.value='';if(!f||!o)return;meas.off();try{hint('Готовлю картинку…',true);const v={id:uid(),n:f.name.replace(/\.\w+$/,'').slice(0,40)||'Рендер',img:await shrink(f,2400,.86),th:await shrink(f,420,.8)};stop();newView=[o,v];document.body.classList.add('placing');hint('Поверните карту, как на рендере, и щёлкните на здании или рядом: там встанет флажок. Esc отменяет.',true)}catch(x){console.warn(x);hint('Не удалось прочитать картинку. Подойдут JPG, PNG и WebP.')}};
$('#import').onclick=()=>$('#fProj').click();
$('#fProj').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const t=await f.text(),d=JSON.parse(t.replace(/^\s*window\.PROJECTS\s*=\s*/,'').replace(/;\s*$/,''));if(!valid(d.items))throw 0;if(items.length&&!confirm(`Заменить текущие объекты (${items.length}) объектами из файла (${d.items.length})?`))return;items.forEach(o=>drop(o.id));bad.clear();items=unpack(d.items);close();await boot();save()}catch(_){hint('Это не файл объектов этой карты.')}};
$('#fGlb').onchange=async e=>{const f=e.target.files[0],o=sel;e.target.value='';if(!f||!o)return;const old=o.model;hint('Загружаю модель…',true);try{o.model={name:f.name,buf:await f.arrayBuffer(),scale:1,rot:0,alt:0};bad.delete(o.id);await addModel(o);used.set(o.id,performance.now());if(!old&&o.parts.length===1){o.parts=[];cube=0}refresh();if(sel===o)panel();save();hint(f.size>15e6?`Модель весит ${Math.round(f.size/1e6)} МБ. Карта будет тяжёлой, лучше упростить до 5 МБ.`:'Модель загружена.')}catch(x){console.warn(x);if(old)o.model=old;else delete o.model;hint('Не удалось прочитать модель. Нужен файл GLB без сжатия Draco.')}};
async function boot(){refresh();for(const o of items)if(o.model&&!o.model.size)try{await addModel(o)}catch(_){hint(`Модель объекта «${o.name}» не читается.`)}refresh();sweep()}
map.on('moveend',sweep);
addEventListener('langchange',()=>{if(!walk&&!entering)pad();drawPins()});
map.on('load',async()=>{document.querySelector('#load')?.remove();pad();map.addLayer(layer3d,'pick');sunMap();items=await load();await boot();const h=items.find(o=>o.id===decodeURIComponent(location.hash.slice(1)));if(h)go(h)});
window.__app={areas,cut,meas,pack,writeTo,loading,hitPoint,get walk(){return walk},map,get items(){return items},models};
})();
