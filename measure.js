// Линейки на карте: высота (только вверх) и длина (только по горизонтали).
// Точки хранятся в координатах сцены, поэтому при вращении линейка остаётся на здании.
window.Measure=ctx=>{'use strict';
const{map,cam,THREE,models,prisms,hint,stop}=ctx,V3=THREE.Vector3,$=s=>document.querySelector(s);
// те же линейки работают и внутри здания: там прогулка даёт свои кнопки (ctx.ui), свои рёбра (ctx.edges) и свой луч (ctx.cast)
const ui=ctx.ui,cls=(ui?ui.root:document.body).classList,ends=new AbortController(),sig={signal:ends.signal};
const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),labels=document.createElement('div');svg.setAttribute('class','rulers');labels.className='rulerlabels';if(ui)ui.before.before(svg,labels);else{svg.id='rulers';labels.id='rulerlabels';$('#pins').before(svg,labels)}
const coarse=matchMedia('(pointer:coarse)').matches,CORNER=coarse?26:15,EDGE=coarse?20:10;
const COLOR={h:'#d6246e',l:'#0b5f7a'},TEXT={h:['Щёлкните нижнюю точку. Линейка сама цепляется к углам и краям.','Теперь ведите вверх и щёлкните верхнюю точку.'],l:['Щёлкните первую точку. Линейка сама цепляется к углам и краям.','Теперь щёлкните вторую точку. Длина считается по горизонтали.'],e:['Нажмите на размер, который нужно стереть. Остальные останутся.']};
let mode=null,first=null,ghost=null,segs=null,list=[],stale=true,boxes=[],raf=0,lastPt=null;

/* ---------- что есть вокруг: рёбра модели и соседних домов ---------- */
const bake=g=>{if(g.edges)return g.edges;g.root.updateMatrixWorld(true);const inv=g.root.matrixWorld.clone().invert(),out=[];
  g.root.traverse(n=>{if(!n.isMesh||!n.geometry?.attributes.position)return;const p=n.geometry.attributes.position,a=new Float32Array(p.count*3),m=inv.clone().multiply(n.matrixWorld),v=new V3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m).toArray(a,i*3)}
    const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(a,3));if(n.geometry.index)q.setIndex(n.geometry.index);const e=new THREE.EdgesGeometry(q,25);out.push(e.attributes.position.array);q.dispose();e.dispose()});return g.edges=out};
function build(){stale=false;if(ctx.edges){const s=ctx.edges();segs={s,city:s.length/6,own:[]};return}boxes=prisms();let n=0;const live=[...models.values()].filter(g=>g.root.visible);for(const g of live)for(const a of bake(g))n+=a.length;for(const b of boxes)n+=(b.r.length-1)*18;
  const s=new Float64Array(n);let k=0;const v=new V3();for(const g of live){g.root.updateMatrixWorld(true);for(const a of g.edges)for(let i=0;i<a.length;i+=3){v.fromArray(a,i).applyMatrix4(g.root.matrixWorld);s[k++]=v.x;s[k++]=v.y;s[k++]=v.z}}
  const city=k/6;const put=(...q)=>{for(const x of q)s[k++]=x};for(const b of boxes)for(let i=0;i<b.r.length-1;i++){const[x,z]=b.r[i],[u,w]=b.r[i+1];put(x,b.z,z,u,b.z,w, x,b.t,z,u,b.t,w, x,b.z,z,x,b.t,z)}
  segs={s,city,own:[]};let c=city;for(const b of boxes){const m=(b.r.length-1)*3;segs.own.push([c,c+m,b.city]);c+=m}}
const isCity=i=>i>=segs.city&&!!segs.own.find(o=>i>=o[0]&&i<o[1])?.[2];

/* ---------- лучи ---------- */
const proj=p=>{const e=cam.projectionMatrix.elements,f=i=>e[i]*p.x+e[i+4]*p.y+e[i+8]*p.z+e[i+12],w=f(3);return{w,x:(f(0)/w+1)/2*innerWidth,y:(1-f(1)/w)/2*innerHeight}};
const rayAt=pt=>{const k=cam.projectionMatrix.clone().invert(),x=pt.x/innerWidth*2-1,y=1-pt.y/innerHeight*2,a=new V3(x,y,-1).applyMatrix4(k),b=new V3(x,y,1).applyMatrix4(k);return new THREE.Raycaster(a,b.sub(a).normalize())};
const inside=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
function cast(rc){if(ctx.cast)return{t:ctx.cast(rc)?.distance??Infinity,city:false};const o=rc.ray.origin,d=rc.ray.direction;let t=Infinity,city=false;for(const g of models.values())if(g.root.visible){const h=rc.intersectObject(g.root,true)[0];if(h&&h.distance<t)t=h.distance}
  for(const b of boxes){if(d.y<0){const q=(b.t-o.y)/d.y;if(q>0&&q<t&&inside(o.x+d.x*q,o.z+d.z*q,b.r)){t=q;city=b.city}}
    for(let i=0;i<b.r.length-1;i++){const[x,z]=b.r[i],ex=b.r[i+1][0]-x,ez=b.r[i+1][1]-z,den=d.x*ez-d.z*ex;if(!den)continue;const q=((x-o.x)*ez-(z-o.z)*ex)/den,s=((x-o.x)*d.z-(z-o.z)*d.x)/den;if(q>0&&q<t&&s>=0&&s<=1){const y=o.y+d.y*q;if(y>=b.z&&y<=b.t){t=q;city=b.city}}}}
  return{t,city}}
const seen=(p,s=proj(p))=>{if(s.w<=0)return false;const rc=rayAt(s),d=rc.ray.origin.distanceTo(p);return cast(rc).t>d-(ctx.edges?.06:Math.max(.3,d*.002))};

/* ---------- к чему цепляемся ---------- */
function snap(pt){if(stale||!segs)build();const e=cam.projectionMatrix.elements,{s}=segs,W=innerWidth/2,H=innerHeight/2,found=[],R=CORNER;
  const px=i=>{const x=s[i],y=s[i+1],z=s[i+2],w=e[3]*x+e[7]*y+e[11]*z+e[15];return w<=0?null:[((e[0]*x+e[4]*y+e[8]*z+e[12])/w+1)*W,(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/w)*H,w]};
  for(let i=0;i<s.length;i+=6){const a=px(i);if(!a)continue;const b=px(i+3);if(!b)continue;if(Math.min(a[0],b[0])>pt.x+R||Math.max(a[0],b[0])<pt.x-R||Math.min(a[1],b[1])>pt.y+R||Math.max(a[1],b[1])<pt.y-R)continue;
    const da=Math.hypot(a[0]-pt.x,a[1]-pt.y),db=Math.hypot(b[0]-pt.x,b[1]-pt.y);if(da<CORNER)found.push([da,i,0,1]);if(db<CORNER)found.push([db,i,1,1]);
    const ux=b[0]-a[0],uy=b[1]-a[1],l=ux*ux+uy*uy;if(l<9)continue;const k=Math.max(0,Math.min(1,((pt.x-a[0])*ux+(pt.y-a[1])*uy)/l)),de=Math.hypot(a[0]+ux*k-pt.x,a[1]+uy*k-pt.y);if(de<EDGE)found.push([de+CORNER,i,k/b[2]/((1-k)/a[2]+k/b[2]),0])}
  found.sort((p,q)=>p[0]-q[0]);let tries=0,was=null;for(const[,i,k,c]of found){const p=new V3(s[i]+(s[i+3]-s[i])*k,s[i+1]+(s[i+4]-s[i+1])*k,s[i+2]+(s[i+5]-s[i+2])*k);if(was&&was.distanceTo(p)<.05)continue;was=p;if(seen(p))return{p,kind:c?'corner':'edge',city:isCity(i/6)};if(++tries>=8)break}
  return null}
function free(pt){const rc=rayAt(pt),h=cast(rc),g=!ctx.cast&&rc.ray.direction.y<0?-rc.ray.origin.y/rc.ray.direction.y:Infinity,t=Math.min(h.t,g);return isFinite(t)&&t<5000?{p:rc.ray.at(t,new V3()),kind:'free',city:h.t<=g&&h.city}:null}
// высота точки на вертикали над первой точкой, ближайшей к курсору
function upright(pt){const{origin:o,direction:d}=rayAt(pt).ray,a=first.p,h=d.x*d.x+d.z*d.z;if(h<1e-4)return null;const t=((a.x-o.x)*d.x+(a.z-o.z)*d.z)/h;return t>0?Math.max(0,o.y+d.y*t):null}
function aim(pt){const s=snap(pt);if(!first)return s||free(pt);if(mode==='l')return s||free(pt);if(s)return s;if(ctx.up){const u=ctx.up(first.p,upright(pt),rayAt(pt));return u&&{p:new V3(first.p.x,u.y,first.p.z),kind:u.kind}}const y=upright(pt);return y==null?null:{p:new V3(first.p.x,y,first.p.z),kind:'free'}}

/* ---------- сами линейки ---------- */
const ruler=(m,a,b)=>{const to=m==='h'?new V3(a.p.x,b.p.y,a.p.z):new V3(b.p.x,a.p.y,b.p.z),city=!!(a.city||b.city),d=a.p.distanceTo(to)/ctx.ratio(a.p);return{m,a:a.p,b:to,real:b.p,d,text:city?`≈ ${d.toFixed(1)} м`:`${d.toFixed(2)} м`}};
const shape=(r,temp)=>{const g=document.createElementNS(NS,'g');g.style.color=COLOR[r.m];g.innerHTML='<path class="dash"/><path class="halo"/><path class="line"/>';if(temp)g.classList.add('temp');const l=document.createElement('div');l.className='rl';l.style.background=COLOR[r.m];const t=document.createElement('span');t.textContent=r.text;l.append(t);
  if(!temp){const x=document.createElement('button');x.type='button';x.textContent='×';x.title='Стереть эту линейку';x.setAttribute('aria-label','Стереть эту линейку');x.onclick=e=>{e.stopPropagation();wipe(r)};l.append(x);l.onclick=()=>mode==='e'&&wipe(r);l.onmouseenter=()=>mode==='e'&&!coarse&&target(r);l.onmouseleave=()=>target(null)}
  svg.append(g);labels.append(l);r.g=g;r.l=l;r.t=t;return r};
// внутри здания конец линейки часто оказывается за спиной: показываем видимую часть, число держим на экране
const front=(p,q)=>{const a=proj(p),b=proj(q),E=.1;if(a.w>=E||b.w<E)return a;return proj(new V3().lerpVectors(p,q,Math.min(1,(E*1.01-a.w)/(b.w-a.w))))};
function middle(a,b){let t0=0,t1=1;const dx=b.x-a.x,dy=b.y-a.y;for(const[p,q]of[[-dx,a.x-50],[dx,innerWidth-50-a.x],[-dy,a.y-30],[dy,innerHeight-130-a.y]]){if(!p){if(q<0)return null;continue}const t=q/p;if(p<0)t0=Math.max(t0,t);else t1=Math.min(t1,t)}if(t0>t1)return null;const t=(t0+t1)/2;return{x:a.x+dx*t,y:a.y+dy*t}}
function place(r){const a=ui?front(r.a,r.b):proj(r.a),b=ui?front(r.b,r.a):proj(r.b),c=proj(r.real),ok=a.w>0&&b.w>0&&(ui||map.getZoom()>14);r.g.style.display=r.l.style.display=ok?'':'none';if(!ok)return;
  const dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy)||1,u=-dy/n*7,v=dx/n*7,[dash,halo,line]=r.g.children,d=`M${a.x} ${a.y}L${b.x} ${b.y}M${a.x-u} ${a.y-v}L${a.x+u} ${a.y+v}M${b.x-u} ${b.y-v}L${b.x+u} ${b.y+v}`;halo.setAttribute('d',d);line.setAttribute('d',d);dash.setAttribute('d',c.w>0&&Math.hypot(c.x-b.x,c.y-b.y)>3?`M${b.x} ${b.y}L${c.x} ${c.y}`:'');
  const up=Math.abs(dy)>Math.abs(dx),m=ui?middle(a,b):{x:(a.x+b.x)/2,y:(a.y+b.y)/2};if(!m)return r.l.style.display='none';r.l.style.transform=`translate(${m.x+(up?12:0)}px,${m.y-(up?0:12)}px) translate(${up?'0,-50%':'-50%,-100%'})`}
const dot=document.createElementNS(NS,'path');dot.setAttribute('class','rulerdot');svg.append(dot);
function mark(s){if(!s)return dot.setAttribute('d','');const q=proj(s.p),k=7;if(q.w<=0)return dot.setAttribute('d','');dot.setAttribute('class','rulerdot '+s.kind);dot.setAttribute('d',s.kind==='corner'?`M${q.x-k} ${q.y-k}h${2*k}v${2*k}h${-2*k}z`:`M${q.x-k+1} ${q.y}a${k-1} ${k-1} 0 1 0 ${2*k-2} 0a${k-1} ${k-1} 0 1 0 ${2-2*k} 0z`)}
const noGhost=()=>{if(ghost?.g){ghost.g.remove();ghost.l.remove()}ghost=null};
// что закрыто зданием, показываем бледнее; проверяем не чаще нескольких раз в секунду
let hidT=0;const fade=()=>{if(hidT||!list.length)return;hidT=setTimeout(()=>{hidT=0;if(stale||!segs)build();for(const r of list){const q=new V3().lerpVectors(r.a,r.b,.5),v=seen(r.a)||seen(r.b)||seen(q);r.g.classList.toggle('behind',!v);r.l.classList.toggle('behind',!v)}},180)};
let aimed=null;const frame=()=>{for(const r of list)place(r);if(ghost)place(ghost);mark(aimed||first);fade()};
// ластик: стирает один размер, самый близкий к нажатию
const wipe=r=>{list=list.filter(q=>q!==r);r.g.remove();r.l.remove();if(mode==='e'&&!list.length)set(null);else bar()};
const target=r=>{for(const q of list){q.g.classList.toggle('kill',q===r);q.l.classList.toggle('kill',q===r)}};
function near(pt){let best=null,bd=coarse?30:16;for(const r of list){if(r.g.style.display==='none')continue;const a=proj(r.a),b=proj(r.b),dx=b.x-a.x,dy=b.y-a.y,k=Math.max(0,Math.min(1,((pt.x-a.x)*dx+(pt.y-a.y)*dy)/(dx*dx+dy*dy||1))),q=r.l.getBoundingClientRect(),d=Math.min(Math.hypot(a.x+dx*k-pt.x,a.y+dy*k-pt.y),Math.hypot(Math.max(q.left-pt.x,0,pt.x-q.right),Math.max(q.top-pt.y,0,pt.y-q.bottom)));if(d<bd){bd=d;best=r}}return best}
function hover(pt){if(coarse)return;if(mode==='e')return target(near(pt));lastPt=pt;if(!mode||raf)return;raf=requestAnimationFrame(()=>{raf=0;if(!mode||!lastPt||map.isMoving())return;aimed=aim(lastPt);noGhost();if(first&&aimed){ghost=shape(ruler(mode,first,aimed),true);place(ghost)}mark(aimed||first)})}
function click(pt){if(mode==='e'){const r=near(pt);return r?wipe(r):hint('Здесь нет размера. Нажмите на линию или на число.')}const s=aim(pt);if(!s)return hint(ui?'Здесь не за что зацепиться. Щёлкните на стене, на полу или на двери.':'Здесь не за что зацепиться. Щёлкните на здании или на земле.');if(!first){first=s;aimed=null;mark(s);return hint(TEXT[mode][1],true)}
  const r=ruler(mode,first,s);if(r.d<.05)return hint(mode==='h'?'Обе точки на одной высоте. Щёлкните точку выше или ниже.':'Это та же точка. Щёлкните другую.');noGhost();list.push(shape(r));first=aimed=null;mark(null);place(r);fade();bar();hint(r.text[0]==='≈'?'Соседние дома на карте приблизительные, поэтому размер со знаком ≈.':TEXT[mode][0],r.text[0]!=='≈')}

/* ---------- кнопки ---------- */
const{box,btn,bH,bL,bC,bE}=ui||{box:$('#meas'),btn:$('#mtools'),bH:$('#mH'),bL:$('#mL'),bC:$('#mC'),bE:$('#mE')};
function bar(){bH.setAttribute('aria-pressed',mode==='h');bL.setAttribute('aria-pressed',mode==='l');bE.setAttribute('aria-pressed',mode==='e');bC.disabled=bE.disabled=!list.length;btn.setAttribute('aria-pressed',!box.hidden);cls.toggle('tooling',!box.hidden);if(!ui)box.style.bottom=innerHeight-$('#tools').getBoundingClientRect().top+6+'px'}
function set(m){noGhost();first=aimed=null;mark(null);mode=m;target(null);cls.toggle('measuring',!!m);cls.toggle('erasing',m==='e');if(m){ctx.begin();stop();stale=true;hint(TEXT[m][0],true)}else hint('');bar()}
const off=()=>{if(mode)set(null)};
btn.onclick=()=>{box.hidden=!box.hidden;if(box.hidden){off();ctx.closeAreas()}bar()};bH.onclick=()=>set(mode==='h'?null:'h');bL.onclick=()=>set(mode==='l'?null:'l');bE.onclick=()=>set(mode==='e'?null:'e');
bC.onclick=()=>{for(const r of list){r.g.remove();r.l.remove()}list=[];if(mode==='e')set(null);else bar()};
map.getCanvas().addEventListener('mouseleave',()=>{lastPt=null;aimed=null;noGhost();mark(first);if(mode==='e')target(null)},sig);
addEventListener('keydown',e=>{if(e.key!=='Escape'||!mode)return;e.stopImmediatePropagation();if(first){first=aimed=null;noGhost();mark(null);hint(TEXT[mode][0],true)}else set(null)},{capture:true,...sig});
addEventListener('resize',bar,sig);addEventListener('langchange',()=>setTimeout(bar),sig);bar();
return{get on(){return!!mode},off,free(){ends.abort();clearTimeout(hidT);hidT=1;cancelAnimationFrame(raf);if(mode)hint('')},hide(){off();box.hidden=true;bar()},click,hover,frame,stale(){stale=true},get list(){return list},aim:pt=>mode&&mode!=='e'&&aim(pt),proj,info:()=>{if(stale||!segs)build();return{edges:segs.s.length/6,boxes:boxes.length}}}};
