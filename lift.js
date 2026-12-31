// Лифты: кабины, раздвижные двери, кнопки снаружи и внутри, поездка между этажами
window.Lifts=(()=>{'use strict';const {THREE}=V;
const icon=(t,on,w=128,h=128)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d');k.fillStyle=on?'#ffb52e':'#f7f7f4';k.fillRect(0,0,w,h);k.strokeStyle='#23272c';k.lineWidth=6;k.strokeRect(3,3,w-6,h-6);k.fillStyle='#17191c';
  if(t==='up'||t==='down'){const s=t==='up'?1:-1;k.beginPath();k.moveTo(64,64-36*s);k.lineTo(102,64+28*s);k.lineTo(26,64+28*s);k.fill()}else{k.font='700 84px "Segoe UI",Arial';k.textAlign='center';k.textBaseline='middle';k.fillText(t,w/2,h/2+6)}const x=new THREE.CanvasTexture(c);x.colorSpace=THREE.SRGBColorSpace;return x};
// убрать из этажа неподвижные заготовки лифтов и открыть двери лифтового холла
function strip(scene,E,d,f,any){const {x,z,a}=d.uv,s=Math.sin(a),c=Math.cos(a),p=new THREE.Vector3(),[u0,u1,v0,v1]=E.clear;scene.updateMatrixWorld(true);scene.traverse(n=>{if(!n.isMesh||n.isInstancedMesh)return;const g=n.geometry,A=g.attributes.position,I=g.index,N=I?I.count:A.count,out=[],ok=new Uint16Array(A.count),leaf=/metal|glass/.test(n.material.name),D=(E.open?.[f]||[]).filter(q=>any||leaf||q[5]);
  for(let i=0;i<A.count;i++){p.fromBufferAttribute(A,i).applyMatrix4(n.matrixWorld);const X=p.x-x,Z=p.z-z,u=s*X-c*Z,v=c*X+s*Z;let m=u>u0&&u<u1&&v>v0&&v<v1?1:0;D.forEach((q,k)=>{if(u>q[0]&&u<q[1]&&v>q[2]&&v<q[3]&&p.y-E.y[f]<q[4])m|=2<<k});ok[i]=m}
  for(let i=0;i<N;i+=3){const t=[0,1,2].map(k=>I?I.getX(i+k):i+k);if(!(ok[t[0]]&ok[t[1]]&ok[t[2]]))out.push(...t)}if(out.length<N)g.setIndex(out)})}
function make(d,scene,levels,onArrive){const E=d.lifts,{x,z,a}=d.uv,box=new THREE.BoxGeometry(1,1,1),tops=levels.length-1;
  const base=new THREE.Matrix4().makeBasis(new THREE.Vector3(Math.sin(a),0,-Math.cos(a)),new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a),0,Math.sin(a))).setPosition(x,0,z);
  const mat=(name,color,e=.25,o={})=>new THREE.MeshStandardMaterial({name,color,emissive:color,emissiveIntensity:e,roughness:.45,...o}),STEEL=mat('lift',0xb9bdc0),DOOR=mat('lift',0xa4a9ad),WALL=mat('lift',0xd8d3c8,.35),FLOOR=mat('lift',0x5a5550),DARK=mat('lift',0x24272b),LAMP=new THREE.MeshBasicMaterial({name:'see',color:0xfffaf0});
  const root=()=>{const g=new THREE.Group();g.applyMatrix4(base);return g},press=[],LAND=root();scene.add(LAND);
  const T={};for(const t of['up','down',...levels.map((_,i)=>String(i+1))])T[t]=[icon(t,false),icon(t,true)];
  const lifts=E.doors.map(([v0,v1],n)=>{const vc=(v0+v1)/2,L={n,vc,cur:0,want:null,door:0,phase:'idle',t:0,y:E.y[0],lit:new Map(),land:[],inside:false};
    const add=(g,m,u,y,v,w,h,q,s)=>{const o=new THREE.Mesh(box,m);o.scale.set(w,h,q);o.position.set(u,y+h/2,v);g.add(o);s?.push(o);return o};
    const button=(g,t,u,y,v,ry,key,fn,size=.12)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({name:'see',map:T[t][0]}));o.position.set(u,y,v);o.rotation.y=ry;g.add(o);o.userData.press=fn;o.userData.show=g;(L.lit.get(key)||L.lit.set(key,[]).get(key)).push([o,t]);press.push(o);return o};
    // табло: номер этажа и стрелка
    const cv=document.createElement('canvas');cv.width=256;cv.height=96;const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;const scr=new THREE.MeshBasicMaterial({name:'see',map:tx});let shown='';
    L.draw=()=>{const f=E.y.reduce((b,y,i)=>Math.abs(y-L.y)<Math.abs(E.y[b]-L.y)?i:b,0),dir=L.phase==='move'?Math.sign(E.y[L.want]-L.y0):0,k=f+'/'+dir;if(k===shown)return;shown=k;const c=cv.getContext('2d');c.fillStyle='#101316';c.fillRect(0,0,256,96);c.fillStyle='#ffb52e';c.font='700 76px "Segoe UI",Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(f+1,dir?164:128,52);if(dir){c.beginPath();c.moveTo(80,48-26*dir);c.lineTo(108,48+20*dir);c.lineTo(52,48+20*dir);c.fill()}tx.needsUpdate=true};
    const screen=(g,u,y,v,ry)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(.42,.16),scr);o.position.set(u,y,v);o.rotation.y=ry;g.add(o)};
    // кабина
    const g=L.car=root(),U0=70.9,U1=72.7,W=.82,H=2.35,hw=.55,s=L.solid=[];scene.add(g);const um=(U0+U1)/2,ul=U1-U0;
    add(g,FLOOR,um-.04,-.1,vc,ul+.08,.1,2*W,s);add(g,WALL,um,H,vc,ul+.06,.05,2*W+.1,s);add(g,WALL,U1+.03,0,vc,.06,H,2*W+.1,s);for(const e of[-1,1]){add(g,WALL,um,0,vc+e*(W+.03),ul,H,.06,s);add(g,STEEL,U0+.02,0,vc+e*(hw+(W-hw)/2),.04,H,W-hw,s);add(g,STEEL,um+.1,.9,vc+e*(W-.05),1.3,.05,.05)}
    add(g,STEEL,U0+.02,2.1,vc,.04,H-2.1,2*hw,s);add(g,STEEL,U1-.05,.9,vc,.05,.05,1.4);add(g,LAMP,um,H-.03,vc,.9,.02,.9);
    const mir=add(g,mat('lift',0xc9d6da,.4,{roughness:.15}),U1-.005,1.05,vc,.01,1.1,1.3);mir.name='mirror';
    L.cd=[-1,1].map(e=>add(g,DOOR,U0-.04,0,vc+e*hw/2,.03,2.14,hw+.035,s));
    const bv=vc-W+.135,bu=U0+.062,face=Math.PI/2;add(g,DARK,U0+.05,1.14,bv,.02,.5,.25);levels.forEach((_,i)=>button(g,String(i+1),bu,1.23+(i>>1)*.115,bv+(i%2?-.055:.055),face,'f'+i,()=>go(L,i),.1));
    button(g,'up',bu,1.54,bv+.055,face,'iu',()=>go(L,near(L)+1),.1);button(g,'down',bu,1.54,bv-.055,face,'id',()=>go(L,near(L)-1),.1);screen(g,U0+.045,2.22,vc,Math.PI/2);
    // двери и рамы на каждом этаже
    levels.forEach((l,f)=>{const r=root(),y=E.y[f],top=E.top[f][n],dh=Math.min(2.1,top-y-.08),z=[];r.position.y+=y;l.g.add(r);
      for(const e of[-1,1])add(r,STEEL,70.55,0,vc+e*(hw+.1),.34,top-y,.2,z);add(r,STEEL,70.55,dh,vc,.34,top-y-dh,2*hw,z);add(r,DARK,70.6,-.05,vc,.46,.054,2*hw,z);
      const dd=[-1,1].map(e=>add(r,DOOR,70.74,0,vc+e*hw/2,.03,dh+.06,hw+.035,z));const pv=vc-.93;add(r,DARK,70.375,.92,pv,.03,.42,.2);
      if(f<tops)button(r,'up',70.355,f?1.23:1.13,pv,-Math.PI/2,'u'+f,()=>call(L,f,'u'),.14);if(f)button(r,'down',70.355,f<tops?1.03:1.13,pv,-Math.PI/2,'d'+f,()=>call(L,f,'d'),.14);
      add(r,DARK,70.375,top-y+.08,vc,.03,.22,.5);screen(r,70.355,top-y+.19,vc,-Math.PI/2);r.updateMatrixWorld(true);l.solid.push(...z);L.land.push({dd,dh})});
    for(const l of levels)l.solid.push(...s);return L});
  function add0(f,u,v,w,q,y0,y1){const r=root(),o=new THREE.Mesh(box,WALL);r.position.y+=E.y[f];o.position.set(u,(y0+y1)/2,v);o.scale.set(w,y1-y0,q);r.add(o);levels[f].g.add(r);r.updateMatrixWorld(true);levels[f].solid.push(o)}
  // двери холла: коробка и две стеклянные створки, которые разъезжаются, когда подходишь
  const FRAME=mat('lift',0x33383d,.1),PANE=new THREE.MeshStandardMaterial({name:'glass',color:0xcfe3e8,transparent:true,opacity:.28,depthWrite:false,roughness:.1}),gates=(E.gates||[]).map(([f,ax,pos,a0,a1,h,th,y=E.y[f],up])=>{const r=root();r.position.y+=y;levels[f].g.add(r);const q=(m,c,yy,l,hh,t,g=r,o=0)=>{const b=new THREE.Mesh(box,m);if(ax==='v'){b.position.set(pos+o,yy+hh/2,c);b.scale.set(t,hh,l)}else{b.position.set(c,yy+hh/2,pos+o);b.scale.set(l,hh,t)}g.add(b);return b};
    const D=th+.05,w=(a1-a0)/2,c=(a0+a1)/2;for(const e of[a0+.03,a1-.03])q(FRAME,e,0,.06,h,D);q(FRAME,c,h-.07,a1-a0,.07,D);q(FRAME,c,-.005,a1-a0,.012,D);
    if(up){const H=up-y-h;q(PANE,c,h,a1-a0-.1,H,.015);for(const e of[a0+.03,a1-.03])q(FRAME,e,h,.06,H,D);q(FRAME,c,up-y-.06,a1-a0,.06,D)}
    const leaf=[-1,1].map(e=>{const g=new THREE.Group();r.add(g);const m=e*w/2,l=w-.04;q(PANE,c+m,.06,l,h-.18,.015,g);for(const k of[-1,1])q(FRAME,c+m+k*(l/2-.02),.01,.04,h-.09,.035,g);q(FRAME,c+m,.01,l,.09,.035,g);q(FRAME,c+m,h-.13,l,.05,.035,g);q(STEEL,c+m-e*(l/2-.1),.95,.025,.35,.07,g);return[g,e]});return{f,ax,pos,c,w,y,leaf,k:0}});
  for(const[f,u0,u1,v0,v1,y0,y1]of E.fill||[])add0(f,(u0+u1)/2,(v0+v1)/2,u1-u0,v1-v0,y0,y1);
  const slide=(dt,cam)=>{const[u,v]=at(cam.x,cam.z);for(const G of gates){const p=G.ax==='v'?u:v,c=G.ax==='v'?v:u,on=Math.abs(p-G.pos)<2.4&&Math.abs(c-G.c)<G.w+1.2&&Math.abs(cam.y-1.6-G.y)<1.6,k=Math.max(0,Math.min(1,G.k+(on?dt:-dt)/.8));if(k===G.k)continue;G.k=k;const o=k*k*(3-2*k)*(G.w-.09);for(const[g,e]of G.leaf)g.position[G.ax==='v'?'z':'x']=e*o}};
  const near=L=>L.phase==='move'?L.want:L.cur,light=(L,k,on)=>{for(const[o,t]of L.lit.get(k)||[])o.material.map=T[t][on?1:0]};
  const go=(L,f)=>{if(f<0||f>tops||L.phase==='move')return;if(L.want!=null)light(L,'f'+L.want,false);L.want=f;light(L,'f'+f,true);L.turn=f!==L.cur},call=(L,f,k)=>{light(L,k+f,true);if(L.phase==='move'){L.next=f;return}if(L.inside&&L.want!=null)return;L.want=f};
  const at=(X,Z)=>{const p=X-x,q=Z-z;return[Math.sin(a)*p-Math.cos(a)*q,Math.cos(a)*p+Math.sin(a)*q]};
  const place=L=>{L.car.position.y=base.elements[13]+L.y;const k=L.door*L.door*(3-2*L.door);L.cd.forEach((o,i)=>o.position.z=L.vc+(i?1:-1)*(.295+k*.52));L.land.forEach(({dd},f)=>{const q=f===L.cur&&L.phase!=='move'?k:0;dd.forEach((o,i)=>o.position.z=L.vc+(i?1:-1)*(.295+q*.52))});L.draw()};
  lifts.forEach((L,i)=>{L.cur=[0,1,0][i]??0;if(L.cur>tops)L.cur=0;L.y=E.y[L.cur];place(L)});
  const update=(dt,cam,foot)=>{const[u,v]=at(cam.x,cam.z);for(const L of lifts){const mv=Math.abs(v-L.vc)<.82&&Math.abs(foot-L.y)<.8;L.inside=mv&&u>70.86&&u<72.7;const door=mv&&u>70.2&&u<71.15,old=L.phase;
      if(L.phase==='idle'){if(L.want!=null)L.phase=L.want===L.cur?'opening':L.door>0?'closing':'start';else if(L.inside)L.phase='opening'}
      if(L.phase==='opening'){L.door=Math.min(1,L.door+dt/1.1);if(L.want===L.cur){light(L,'f'+L.cur,false);L.want=null}light(L,'u'+L.cur,false);light(L,'d'+L.cur,false);if(L.door===1){L.phase='wait';L.t=6}}
      else if(L.phase==='wait'){L.t-=dt;if(L.want===L.cur){light(L,'f'+L.cur,false);light(L,'u'+L.cur,false);light(L,'d'+L.cur,false);L.want=null;L.t=6}if(!door&&(L.want!=null||L.t<0&&!L.inside))L.phase='closing'}
      else if(L.phase==='closing'){if(door||L.want===L.cur)L.phase='opening';else{L.door=Math.max(0,L.door-dt/1.1);if(!L.door)L.phase=L.want==null?'idle':'start'}}
      if(L.phase==='start'){L.phase='move';L.y0=L.y;L.t=0;L.T=Math.abs(E.y[L.want]-L.y)/2+1.4}
      if(L.phase==='move'){L.t+=dt;const k=Math.min(1,L.t/L.T);L.y=L.y0+(E.y[L.want]-L.y0)*k*k*(3-2*k);if(k===1){L.cur=L.want;L.y=E.y[L.cur];light(L,'f'+L.cur,false);L.want=null;L.phase='opening';if(L.inside)onArrive(L.cur);if(L.next!=null){if(L.next!==L.cur&&!L.inside)L.want=L.next;L.next=null}}}
      if(L.inside&&old!=='move'&&L.phase==='move')L.turn=true;if(L.phase!=='idle'||old!=='idle')place(L)}
    return lifts.find(L=>L.inside)};
  // лифт рядом с человеком: для кнопок внизу экрана
  const close=(cam,foot,f)=>{const[u,v]=at(cam.x,cam.z),i=lifts.find(L=>L.inside);if(i)return i;if(u<66||u>70.6||v<-.2||v>8.8||Math.abs(foot-E.y[f])>.8)return null;return lifts.reduce((b,L)=>Math.abs(L.vc-v)<Math.abs(b.vc-v)?L:b)};
  return{lifts,press,gates,slide,update,close,go,call,near,out:[-Math.sin(a),Math.cos(a)]}}
return{make,strip}})();
