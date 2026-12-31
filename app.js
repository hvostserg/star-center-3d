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
const unpack=a=>a.map(o=>{if(o.model&&typeof o.model.buf==='string'){const s=atob(o.model.buf),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return{...o,model:{...o.model,buf:u.buffer}}}return o});
const valid=a=>Array.isArray(a)&&a.every(o=>o&&typeof o.id==='string'&&typeof o.name==='string'&&ST[o.status]&&isFinite(o.lng)&&isFinite(o.lat)&&Array.isArray(o.parts));

/* ---------- геометрия ---------- */
const mLat=110900,mLng=l=>111320*Math.cos(l*Math.PI/180),rad=Math.PI/180;
const rot=(x,y,a)=>{const c=Math.cos(a*rad),s=Math.sin(a*rad);return[x*c+y*s,-x*s+y*c]}; // по часовой стрелке, как на компасе
const toLL=(o,x,y)=>{const[a,b]=rot(x,y,o.rot||0);return[o.lng+a/mLng(o.lat),o.lat+b/mLat]};
const partRing=(o,p)=>{const l=p.poly||[[-p.w/2,-p.d/2],[p.w/2,-p.d/2],[p.w/2,p.d/2],[-p.w/2,p.d/2]];
  const r=l.map(([x,y])=>{const[a,b]=rot(x,y,p.rot||0);return toLL(o,a+p.x,b+p.y)});r.push(r[0]);return r};
const inR=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const mid=r=>{let x=0,y=0,n=r.length-1;for(let i=0;i<n;i++){x+=r[i][0];y+=r[i][1]}return[x/n,y/n]};
const modelRing=o=>{const g=models.get(o.id);if(!g?.size)return null;const s=o.model.scale,w=g.size.x*s,d=g.size.z*s;return partRing(o,{x:0,y:0,w,d,rot:o.model.rot})};
const topOf=o=>Math.max(4,...o.parts.map(p=>p.z+p.h),o.model&&models.get(o.id)?.size?o.model.alt+models.get(o.id).size.y*o.model.scale:0);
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
const pad=()=>map.setPadding(innerWidth>760?{left:innerWidth>1000?300:290,right:innerWidth>1000&&sel?320:0,top:0,bottom:0}:{left:0,right:0,top:0,bottom:0});
let padT;addEventListener('resize',()=>{clearTimeout(padT);padT=setTimeout(pad,200)});
map.on('error',e=>console.warn(e.error?.message||e));

/* ---------- модели GLB (three.js) ---------- */
const O=maplibregl.MercatorCoordinate.fromLngLat(HOME.center),US=O.meterInMercatorCoordinateUnits();
const scene=new THREE.Scene(),cam=new THREE.Camera(),models=new Map();let renderer,mvp=null;
scene.add(new THREE.HemisphereLight(0xffffff,0x9a9488,2.2));const sun=new THREE.DirectionalLight(0xfff4e0,2.4);sun.position.set(-.6,1,.5);scene.add(sun);
const base=new THREE.Matrix4().makeTranslation(O.x,O.y,0).scale(new THREE.Vector3(US,-US,US)).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));
const layer3d={id:'models',type:'custom',renderingMode:'3d',onAdd(m,gl){renderer=new THREE.WebGLRenderer({canvas:m.getCanvas(),context:gl,antialias:true});renderer.autoClear=false},
  render(gl,a){mvp=a.defaultProjectionData.mainMatrix;cam.projectionMatrix.fromArray(mvp).multiply(base);if(models.size){renderer.resetState();renderer.render(scene,cam)}}};
const drop=id=>{const g=models.get(id);if(!g)return;scene.remove(g.root);g.root.traverse(n=>{n.geometry?.dispose();[].concat(n.material||[]).forEach(m=>{for(const k in m)m[k]?.isTexture&&m[k].dispose();m.dispose()})});models.delete(id)};
const placeModel=o=>{const g=models.get(o.id);if(!g||!o.model)return;const p=maplibregl.MercatorCoordinate.fromLngLat([o.lng,o.lat]),k=p.meterInMercatorCoordinateUnits()/US*o.model.scale;
  g.root.position.set((p.x-O.x)/US,o.model.alt,(p.y-O.y)/US);g.root.scale.setScalar(k);g.root.rotation.y=-((o.rot||0)+o.model.rot)*rad;g.root.visible=shown().includes(o)};
const parse=buf=>new Promise((ok,no)=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf.slice(0),'',ok,no));
async function addModel(o){const g=await parse(o.model.buf);if(!items.includes(o)||!o.model)return;drop(o.id);g.scene.traverse(n=>{if(n.material?.name==="glass"){n.material.polygonOffset=true;n.material.polygonOffsetFactor=-2;n.material.polygonOffsetUnits=-400}});const root=new THREE.Group(),bx=new THREE.Box3().setFromObject(g.scene);if(bx.isEmpty())throw Error('empty');const c=bx.getCenter(new THREE.Vector3());
  g.scene.position.sub(new THREE.Vector3(c.x,bx.min.y,c.z));root.add(g.scene);scene.add(root);models.set(o.id,{root,size:bx.getSize(new THREE.Vector3())});placeModel(o)}

/* ---------- отрисовка объектов ---------- */
let hidKey='';const centers=CITY.buildings.features.map(f=>[f.id,mid(f.geometry.coordinates[0]),f.geometry.coordinates[0]]);
function draw(live){const fs=[],rings=[];
  for(const o of shown()){o.parts.forEach((p,i)=>{const r=partRing(o,p);rings.push(r);fs.push({type:'Feature',properties:{id:o.id,i,c:p.color,z:p.z,t:p.z+p.h},geometry:{type:'Polygon',coordinates:[r]}})});
    if(o.model){placeModel(o);const r=modelRing(o);if(r){rings.push(r);fs.push({type:'Feature',properties:{id:o.id,m:1,z:o.model.alt,t:topOf(o)},geometry:{type:'Polygon',coordinates:[r]}})}}}
  for(const o of items)if(o.model)placeModel(o);
  map.getSource('own')?.setData({type:'FeatureCollection',features:fs});
  if(!live){const hid=[];for(const[id,c,r]of centers)for(const q of rings){if(Math.abs(q[0][0]-c[0])>.006||Math.abs(q[0][1]-c[1])>.006)continue;if(inR(c,q)||inR(mid(q),r)){hid.push(id);break}}
    const k=hid.join();if(k!==hidKey){hidKey=k;map.setFilter('b',hid.length?['!',['in',['id'],['literal',hid]]]:null)}}
  map.triggerRepaint()}
const pins=new Map();
function drawPins(){$('#pins').replaceChildren();pins.clear();for(const o of shown()){const c='--c:'+ST[o.status][1],p=el('button',{className:'pin',style:c,textContent:o.name,onclick:()=>go(o)}),s=el('i',{className:'stem',style:c});$('#pins').append(s,p);pins.set(o,[p,s])}movePins()}
function movePins(){if(!mvp)return;const W=innerWidth,H=innerHeight;for(const[o,[p,s]]of pins){const m=maplibregl.MercatorCoordinate.fromLngLat([o.lng,o.lat],topOf(o)),f=i=>mvp[i]*m.x+mvp[i+4]*m.y+mvp[i+8]*m.z+mvp[i+12],w=f(3),x=(f(0)/w+1)/2*W,y=(1-f(1)/w)/2*H,on=w>0&&x>-50&&x<W+50&&y>0&&y<H+50;
  p.style.visibility=s.style.visibility=on?'':'hidden';if(on){p.style.transform=`translate(${x}px,${y-26}px) translate(-50%,-100%)`;s.style.transform=`translate(${x-1}px,${y-26}px)`}}}
function drawList(){const n=k=>items.filter(o=>o.status===k).length;$('#count').textContent=items.length?`Объектов: ${items.length}`:'Объектов пока нет';
  $('#filters').replaceChildren(...[['all','Все'],...Object.entries(ST).map(([k,v])=>[k,`${v[0]} ${n(k)}`])].map(([k,t])=>el('button',{type:'button',textContent:t,'aria-pressed':filter===k,onclick:()=>{filter=k;refresh()}})));
  $('#list').replaceChildren(...shown().map(o=>el('li',{},el('button',{className:o===sel?'on':'',onclick:()=>go(o)},el('span',{className:'dot',style:'--c:'+ST[o.status][1]}),el('span',{textContent:o.name})))))}
const refresh=live=>{draw(live);if(!live){drawPins();drawList()}};

/* ---------- полёт и вращение ---------- */
const showCard=()=>document.body.classList.remove('nocard');const bare=()=>document.body.classList.contains('clean');let orbit=false,last=0,flight=0;const setOrbit=v=>{orbit=v;last=0;$('#spin').setAttribute('aria-pressed',v);if(v)requestAnimationFrame(tick)};
const tick=t=>{if(!orbit)return;if(last)map.setBearing(map.getBearing()+Math.min(t-last,60)*.006);last=t;requestAnimationFrame(tick)};
const stop=()=>{flight++;if(orbit)setOrbit(false)};
['mousedown','wheel','touchstart'].forEach(e=>map.getCanvasContainer().addEventListener(e,stop,{passive:true}));
function fly(to,after){setOrbit(false);const f=++flight;map.stop();to={padding:bare()?{left:0,right:0,top:0,bottom:0}:innerWidth>760?{left:innerWidth>1000?300:290,right:innerWidth>1000&&sel?320:0,top:0,bottom:0}:{left:0,right:0,top:0,bottom:innerHeight*.2},...to};$('#top').setAttribute('aria-pressed',(to.pitch??60)<5);map.flyTo({pitch:60,curve:1.5,duration:calm?0:3800,essential:true,...to});if(after)map.once('moveend',()=>setTimeout(()=>{if(f===flight)after()},50))}
function go(o,spin=true){sel=o;editing=false;cube=0;drawList();panel();
  const z=Math.min(18.2,Math.max(14.5,Math.log2(156543*.85*Math.min(innerWidth>760?innerWidth-(innerWidth>1000?620:290):innerWidth,innerHeight)*.75/Math.max(sizeOf(o),topOf(o)*1.6)/2)));
  fly(o.cam||{center:[o.lng,o.lat],zoom:z,pitch:62,bearing:map.getBearing()+50},spin&&!calm?()=>sel===o&&!editing&&setOrbit(true):null)}
const close=()=>{sel=null;editing=false;panel();drawList()};

/* ---------- вход внутрь ---------- */
const INSIDE={'star-center-6000':'data/inside_star_center.js'};let entering=false,walk=null;
const script=u=>new Promise((ok,no)=>{const e=el('script',{src:u});e.onload=ok;e.onerror=()=>{e.remove();no(Error(u))};document.head.append(e)});
async function goIn(o,top){if(entering||walk)return;entering=true;try{hint('Открываю этаж…',true);if(!window.INSIDE_DATA?.[o.id])await script(INSIDE[o.id]);hint('');const d=INSIDE_DATA[o.id],f=flight+1;
  await new Promise(ok=>{fly({...Walk.approach(o,d,top),padding:{left:0,right:0,top:0,bottom:0}});map.once('moveend',ok)});if(flight!==f)return;
  walk=await Walk.enter({o,d,top,map,buildings:CITY.buildings.features,onExit:()=>{walk=null;go(o)}})}catch(e){console.warn(e);hint('Не удалось открыть этаж. Проверьте, что папка data на месте.')}finally{entering=false}}

/* ---------- панель ---------- */
let hintT;const hint=(t,keep)=>{clearTimeout(hintT);$('#hint').textContent=t||'';$('#hint').hidden=!t;if(t&&!keep)hintT=setTimeout(()=>$('#hint').hidden=true,5000)};
const num=(t,o,k,min,max,step=1)=>{const set=(v,from)=>{if(!isFinite(v)||from.value==='')return;o[k]=Math.max(min,v);(from===r?n:r).value=o[k];refresh(true);clearTimeout(num.t);num.t=setTimeout(()=>refresh(),250);save()};
  const r=el('input',{type:'range',min,max,step,value:o[k],'aria-label':t,oninput:()=>set(+r.value,r)}),n=el('input',{type:'number',min,step:'any',value:o[k],'aria-label':t,oninput:()=>set(+n.value,n)});return el('div',{className:'num'},el('span',{textContent:t}),r,n)};
function panel(){const P=$('#panel'),o=sel;P.hidden=!o;if(!o){P.replaceChildren();return}
  const x=el('button',{className:'x',textContent:'×','aria-label':'Закрыть',onclick:close});
  if(!editing){P.replaceChildren(el('div',{className:'top'},el('h2',{textContent:o.name}),x),el('div',{className:'status'},el('span',{className:'dot',style:'--c:'+ST[o.status][1]}),ST[o.status][0]+`, высота ${Math.round(topOf(o)*10)/10} м`),o.desc?el('p',{textContent:o.desc}):'',
    window.FLOORS?.[o.id]?el('div',{className:'floors'},...FLOORS[o.id].map(([a,b,i])=>{const k=[el('b',{textContent:a}),el('span',{textContent:b})];return i!=null&&INSIDE[o.id]&&models.has(o.id)?el('button',{title:'Войти на этот этаж',onclick:()=>goIn(o,i)},...k):el('div',{},...k)})):'',
    INSIDE[o.id]&&o.model&&models.has(o.id)?el('button',{className:'primary',textContent:'Войти внутрь',onclick:()=>goIn(o)}):'',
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
  P.replaceChildren(el('div',{className:'top'},el('h2',{textContent:'Редактирование'}),x),el('label',{},'Название',name),el('label',{},'Статус',st),el('label',{},'Описание',ds),
    el('div',{className:'status',textContent:'Перетаскивайте мышью на карте:'}),el('div',{className:'row'},seg('obj','Весь объект'),seg('cube','Один кубик')),num('Поворот, °',o,'rot',-180,180),cubes,mod,
    el('div',{className:'row'},el('button',{textContent:'Запомнить ракурс',onclick:()=>{const c=map.getCenter();o.cam={center:[c.lng,c.lat],zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()};save();hint('Теперь к объекту прилетаем с этого ракурса.')}}),el('button',{className:'primary',textContent:'Готово',onclick:()=>{editing=false;refresh();panel()}})),
    el('button',{className:'danger',textContent:'Удалить объект',onclick:()=>{if(!confirm(`Удалить объект «${o.name}»?`))return;items=items.filter(q=>q!==o);drop(o.id);close();refresh();save()}}))}
function create(o){items.push(o);filter='all';sel=o;cube=0;moveMode='obj';editing=true;refresh();panel();save();$('#panel input').select()}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const setPlacing=v=>{placing=v;document.body.classList.toggle('placing',v);$('#add').textContent=v?'Отменить':'Добавить объект';hint(v?'Щёлкните по карте. По пустому месту встанет кубик, по зданию города оно станет вашим объектом.':'',true)};

/* ---------- мышь ---------- */
const own=pt=>map.queryRenderedFeatures(pt,{layers:['own','pick']})[0];
map.on('click',e=>{if(placing){setPlacing(false);const f=map.queryRenderedFeatures(e.point,{layers:['b']})[0],b=f&&CITY.buildings.features.find(x=>x.id===f.id);stop();
    if(b){const r=b.geometry.coordinates[0],[lng,lat]=mid(r);create({id:uid(),name:b.properties.n||b.properties.a||'Новый объект',status:'built',lng,lat,rot:0,desc:'',parts:[{x:0,y:0,z:0,h:b.properties.h,rot:0,color:ST.built[1],poly:r.slice(0,-1).map(c=>[(c[0]-lng)*mLng(lat),(c[1]-lat)*mLat])}]});if(b.properties.e)hint('Высота этого здания оценочная. Поправьте её на панели.')}
    else create({id:uid(),name:'Новый объект',status:'building',lng:e.lngLat.lng,lat:e.lngLat.lat,rot:0,desc:'',parts:[{x:0,y:0,w:40,d:25,z:0,h:12,rot:0,color:ST.building[1]}]});return}
  const f=own(e.point);if(!f)return;const o=items.find(q=>q.id===f.properties.id);if(!o)return;if(editing&&o===sel){if(f.properties.i!=null){cube=f.properties.i;panel()}return}showCard();go(o)});
let drag=null;
const start=e=>{if(!editing||!sel||placing||e.originalEvent.button>0||(e.points&&e.points.length>1))return;const f=own(e.point);if(!f||f.properties.id!==sel.id)return;e.preventDefault();if(f.properties.i!=null&&moveMode==='cube'&&cube!==f.properties.i){cube=f.properties.i;panel()}
  const p=moveMode==='cube'&&sel.parts[cube];drag={ll:e.lngLat,p,x:p?p.x:sel.lng,y:p?p.y:sel.lat,moved:false}};
const move=e=>{if(!drag){if(!e.points)map.getCanvas().style.cursor=!placing&&own(e.point)?(editing?'move':'pointer'):'';return}
  drag.moved=true;const dx=e.lngLat.lng-drag.ll.lng,dy=e.lngLat.lat-drag.ll.lat;if(drag.p){const[a,b]=rot(dx*mLng(sel.lat),dy*mLat,-(sel.rot||0));drag.p.x=drag.x+a;drag.p.y=drag.y+b}else{sel.lng=drag.x+dx;sel.lat=drag.y+dy;delete sel.cam}refresh(true)};
const end=()=>{if(drag?.moved){refresh();save()}drag=null};
map.on('mousedown',start);map.on('touchstart',start);map.on('mousemove',move);map.on('touchmove',move);addEventListener('mouseup',end);addEventListener('touchend',end);
map.on('render',movePins);
const zoomCls=()=>{const z=map.getZoom();document.body.classList.toggle('far',z<13);document.body.classList.toggle('near',z>16.2)};map.on('zoom',zoomCls);zoomCls();
addEventListener('keydown',e=>{if(e.key!=='Escape'||walk)return;if(placing)setPlacing(false);else if(orbit||map.isMoving()){stop();map.stop()}else close()});

/* ---------- кнопки ---------- */
$('#add').onclick=()=>{if(!placing)close();setPlacing(!placing)};
$('#spin').onclick=()=>{flight++;setOrbit(!orbit)};
$('#top').onclick=()=>{stop();const v=map.getPitch()>5;$('#top').setAttribute('aria-pressed',v);map.easeTo({pitch:v?0:60,duration:800})};
$('#home').onclick=()=>{close();fly(HOME)};
document.addEventListener('click',e=>{if(e.target.closest?.('.pin'))showCard()},true);
$('#clean').onclick=()=>{const v=document.body.classList.toggle('clean');document.body.classList.toggle('nocard',v);$('#clean').textContent=v?'Показать панели':'Скрыть панели';map.setPadding(v||innerWidth<=760?{left:0,right:0,top:0,bottom:0}:{left:300,right:sel&&innerWidth>1000?320:0,top:0,bottom:0})};
const full=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>hint('Этот браузер не разрешил полный экран. Нажмите F11.'));
$('#full').hidden=!document.documentElement.requestFullscreen;$('#full').onclick=full;
document.addEventListener('fullscreenchange',()=>{$('#full').textContent=document.fullscreenElement?'Обычный экран':'На весь экран'});
$('#sat').onclick=()=>{const v=map.getLayoutProperty('sat','visibility')!=='visible';map.setLayoutProperty('sat','visibility',v?'visible':'none');for(const l of['rcase','roads','rails'])map.setLayoutProperty(l,'visibility',v?'none':'visible');map.setPaintProperty('b','fill-extrusion-opacity',v?.88:1);$('#sat').setAttribute('aria-pressed',v)};
for(const[n,lng,lat,z,big]of ZONES){new maplibregl.Marker({element:el('div',{className:'zone'+(big?'':' q'),textContent:n})}).setLngLat([lng,lat]).addTo(map);if(big)$('#zones').append(el('button',{textContent:n,onclick:()=>{close();fly({center:[lng,lat],zoom:z})}}))}
$('#search').onsubmit=async e=>{e.preventDefault();const q=$('#q').value.trim();if(!q)return;const m=q.match(/^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/);let c=m&&[+m[2],+m[1]];
  if(!c)try{hint('Ищу…',true);const r=await fetch('https://nominatim.openstreetmap.org/search?'+new URLSearchParams({q,format:'json',limit:1,viewbox:'34.605,31.885,34.735,31.745',bounded:1}));if(!r.ok)throw 0;const j=await r.json();if(!j[0])return hint('В Ашдоде такой адрес не найден. Попробуйте на иврите или вставьте координаты из Google Maps.');c=[+j[0].lon,+j[0].lat]}catch(_){return hint('Поиск адреса не ответил. Проверьте интернет или вставьте координаты.')}
  if(c[0]<34.55||c[0]>34.8||c[1]<31.7||c[1]>31.95)return hint('Эта точка за пределами карты Ашдода.');hint('');close();fly({center:c,zoom:17})};
$('#export').onclick=async()=>{const out=[];for(const o of items)out.push(o.model?{...o,model:{...o.model,buf:await b64(o.model.buf)}}:o);const u=URL.createObjectURL(new Blob(['window.PROJECTS='+JSON.stringify({savedAt:Date.now(),items:out})+';'],{type:'text/javascript'}));el('a',{href:u,download:'projects.js'}).click();setTimeout(()=>URL.revokeObjectURL(u),5000);hint('Файл projects.js скачан. Положите его в папку data вместо старого, и объекты будут в карте на любом компьютере.')};
$('#import').onclick=()=>$('#fProj').click();
$('#fProj').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const t=await f.text(),d=JSON.parse(t.replace(/^\s*window\.PROJECTS\s*=\s*/,'').replace(/;\s*$/,''));if(!valid(d.items))throw 0;if(items.length&&!confirm(`Заменить текущие объекты (${items.length}) объектами из файла (${d.items.length})?`))return;items.forEach(o=>drop(o.id));items=unpack(d.items);close();await boot();save()}catch(_){hint('Это не файл объектов этой карты.')}};
$('#fGlb').onchange=async e=>{const f=e.target.files[0],o=sel;e.target.value='';if(!f||!o)return;const old=o.model;hint('Загружаю модель…',true);try{o.model={name:f.name,buf:await f.arrayBuffer(),scale:1,rot:0,alt:0};await addModel(o);refresh();if(sel===o)panel();save();hint(f.size>15e6?`Модель весит ${Math.round(f.size/1e6)} МБ. Карта будет тяжёлой, лучше упростить до 5 МБ.`:'Модель загружена.')}catch(x){console.warn(x);if(old)o.model=old;else delete o.model;hint('Не удалось прочитать модель. Нужен файл GLB без сжатия Draco.')}};
async function boot(){refresh();for(const o of items)if(o.model)try{await addModel(o)}catch(_){hint(`Модель объекта «${o.name}» не читается.`)}refresh()}
map.on('load',async()=>{document.querySelector('#load')?.remove();pad();map.addLayer(layer3d,'pick');items=await load();await boot();const h=items.find(o=>o.id===decodeURIComponent(location.hash.slice(1)));if(h)go(h)});
window.__app={get walk(){return walk},map,get items(){return items},models};
})();
