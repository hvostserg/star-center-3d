// Площади этажей: вместо здания показываем цветной план выбранного этажа прямо на карте
window.Areas=ctx=>{'use strict';
const{map,cam,THREE,scene,models,script,hint,repaint}=ctx,$=s=>document.querySelector(s),V3=THREE.Vector3;
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const a in p)a in e?e[a]=p[a]:e.setAttribute(a,p[a]);e.append(...k);return e};
const box=$('#areas'),btn=$('#mA'),tags=$('#areatags');let on=null,level=0,data=null,group=null,labels=[],busy=false;
const size=q=>Math.abs(q.reduce((s,[x,y],i)=>{const[u,v]=q[(i+1)%q.length];return s+x*v-u*y},0)/2),round=n=>Math.round(n/10)*10;
const val=r=>r.x?round(size(r.p)):r.s,text=r=>(r.x?'≈ ':'')+val(r)+' м²';
// место подписи: точка внутри контура, самая далёкая от стен
const inside=(x,y,q)=>{let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const middle=q=>{const X=q.map(p=>p[0]),Y=q.map(p=>p[1]);let best=null,bd=-1;for(let x=Math.min(...X);x<=Math.max(...X);x+=.8)for(let y=Math.min(...Y);y<=Math.max(...Y);y+=.8){if(!inside(x,y,q))continue;let d=1e9;q.forEach((a,i)=>{const b=q[(i+1)%q.length],l=(b[0]-a[0])**2+(b[1]-a[1])**2,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/l));d=Math.min(d,Math.hypot(x-a[0]-(b[0]-a[0])*t,y-a[1]-(b[1]-a[1])*t))});if(d>bd){bd=d;best=[x,y]}}return best};
function clear(){if(!group)return;scene.remove(group);group.traverse(n=>{n.geometry?.dispose();n.material?.dispose()});group=null;labels=[];tags.replaceChildren()}
function build(){clear();const f=data.floors[level],{x,z,a,c}=data.at,root=models.get(on.id).root;group=new THREE.Group();group.position.copy(root.position);group.scale.copy(root.scale);group.rotation.copy(root.rotation);
  const plan=new THREE.Group();plan.matrixAutoUpdate=false;plan.matrix.makeBasis(new V3(Math.sin(a),0,-Math.cos(a)),new V3(0,1,0),new V3(Math.cos(a),0,Math.sin(a))).setPosition(x-c[0],0,z-c[1]);group.add(plan);scene.add(group);
  const slab=(q,y,color)=>{const g=new THREE.ShapeGeometry(new THREE.Shape(q.map(p=>new THREE.Vector2(...p)))),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i),y,p.getY(i));plan.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide})))};
  const cube=new THREE.BoxGeometry(1,1,1),walls=(q,h,color)=>{const m=new THREE.InstancedMesh(cube.clone(),new THREE.MeshLambertMaterial({color}),q.length),M=new THREE.Matrix4();m.frustumCulled=false;q.forEach((a,i)=>{const b=q[(i+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1];m.setMatrixAt(i,M.makeRotationY(-Math.atan2(dy,dx)).multiply(new THREE.Matrix4().makeScale(Math.hypot(dx,dy)+.24,h,.24)).setPosition((a[0]+b[0])/2,.3+h/2,(a[1]+b[1])/2))});plan.add(m)};
  slab(f.out,.3,'#d9dde0');walls(f.out,2.2,0xffffff);for(const r of f.rooms){slab(r.p,.45,r.c);walls(r.p,1.5,0xffffff)}cube.dispose();
  group.updateMatrixWorld(true);for(const r of[...f.rooms].sort((p,q)=>val(q)-val(p))){const m=r.at||middle(r.p),t=el('div',{className:'atag'},el('b',{textContent:r.n}),el('span',{textContent:text(r)}));t.style.setProperty('--c',r.c);tags.append(t);labels.push({t,p:new V3(m[0],1,m[1]).applyMatrix4(plan.matrixWorld)})}
  card();repaint()}
function card(){const f=data.floors[level],sum=f.rooms.reduce((s,r)=>s+val(r),0),x=f.rooms.some(r=>r.x);
  box.replaceChildren(el('div',{className:'top'},el('h2',{textContent:'Площади этажей'}),el('button',{className:'x',type:'button',textContent:'×','aria-label':'Закрыть',onclick:off})),
    el('div',{className:'lv',role:'group','aria-label':'Площади этажей'},...data.floors.map((g,i)=>el('button',{type:'button',textContent:i+1,title:g.n,'aria-pressed':i===level,onclick:()=>{level=i;build()}}))),
    el('ul',{},...f.rooms.map(r=>{const i=el('i');i.style.background=r.c;return el('li',{},i,el('span',{textContent:r.n}),el('b',{textContent:text(r)}))})),
    el('div',{className:'sum'},el('span',{textContent:'Помещения, всего'}),el('b',{textContent:(x?'≈ ':'')+(x?round(sum):sum)+' м²'}),el('span',{textContent:'Весь этаж'}),el('b',{textContent:'≈ '+round(size(f.out))+' м²'})),
    el('p',{textContent:'Площади с чертежей. Знак ≈ значит «посчитано по плану».'}))}
async function show(){if(busy)return;const o=ctx.pick();if(!o)return hint('Выберите здание, у которого есть планы этажей.');busy=true;try{hint('Открываю план этажа…',true);if(!window.AREAS_DATA?.[o.id])await script(window.AREAS[o.id]);await ctx.ensure(o);data=AREAS_DATA[o.id];on=o;level=0;ctx.begin(o);document.body.classList.add('planning');box.hidden=false;btn.setAttribute('aria-pressed',true);ctx.redraw();build();hint('');
    const{a}=data.at,q=new V3(Math.cos(a),0,Math.sin(a)).applyEuler(group.rotation);const X=data.floors.flatMap(f=>f.out.map(p=>p[0]));ctx.look(o,Math.atan2(-q.x,q.z)*180/Math.PI,Math.max(...X)-Math.min(...X)+4)}catch(e){console.warn(e);hint('План этажа не открылся.');off()}finally{busy=false}}
function off(){if(!on)return;on=null;clear();document.body.classList.remove('planning');box.hidden=true;btn.setAttribute('aria-pressed',false);ctx.redraw()}
function frame(){if(!on||!labels.length)return;const e=cam.projectionMatrix.elements,done=[];for(const l of labels){const{p,t}=l,f=i=>e[i]*p.x+e[i+4]*p.y+e[i+8]*p.z+e[i+12],w=f(3),x=(f(0)/w+1)/2*innerWidth,y=(1-f(1)/w)/2*innerHeight,W=t.offsetWidth/2+3,H=t.offsetHeight/2+3,hit=w<=0||done.some(d=>Math.abs(d[0]-x)<d[2]+W&&Math.abs(d[1]-y)<d[3]+H);t.style.visibility=hit?'hidden':'';if(!hit){done.push([x,y,W,H]);t.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}}}
btn.onclick=()=>on?off():show();
addEventListener('keydown',e=>{if(e.key==='Escape'&&on){e.stopImmediatePropagation();off()}},true);
return{get on(){return on},get level(){return level},off,frame,labels:()=>labels}};