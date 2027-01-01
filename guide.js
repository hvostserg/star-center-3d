// Указатели внутри здания: выход, лифты, эскалатор, помещения и таблички «что на каком этаже»
window.Guide=(()=>{'use strict';const {THREE}=V;
// все надписи в одном месте: чтобы перевести указатели, достаточно поменять слова здесь
const TEXT={exit:'EXIT',lift:'LIFTS',up:'FLOOR 2',down:'FLOOR 1',play:'PLAY AREA',padel:'PADEL COURTS',meuhedet:'MEUHEDET',maccabi:'MACCABI',mashbir:'MASHBIR',shops:'SHOPS',offices:'OFFICES'};
const FLOOR='FLOOR',HERE='YOU ARE HERE',FLOORS=[['EXIT TO STREET','Mashbir · Twentyfourseven · Renuar'],['MASHBIR · MEUHEDET','Offices'],['MACCABI','Shops'],['PLAY AREA · PADEL','GAME OVER · Padel courts']];
const GREEN='#0a8a4a',DARK='#20242b',INK='#ffffff',WARM='#ffc23c',FONT='"Segoe UI",Arial,sans-serif';
const line=(k,p,close)=>{k.beginPath();p.forEach(([x,y],i)=>i?k.lineTo(x,y):k.moveTo(x,y));if(close)k.closePath()};
// значки в квадрате 100 x 100
const ICON={
  exit:k=>{k.lineWidth=6;k.strokeRect(52,8,40,84);k.beginPath();k.arc(42,20,9,0,7);k.fill();k.lineWidth=11;line(k,[[39,36],[33,58],[46,72],[42,92]]);k.stroke();line(k,[[33,58],[24,74],[6,76]]);k.stroke();k.lineWidth=8;line(k,[[12,54],[20,40],[39,36],[50,50],[64,48]]);k.stroke()},
  lift:k=>{k.lineWidth=6;k.strokeRect(12,8,76,84);line(k,[[34,24],[48,46],[20,46]],1);k.fill();line(k,[[66,46],[80,24],[52,24]],1);k.fill();k.fillRect(26,58,48,26)},
  esc:k=>{k.lineWidth=11;line(k,[[6,86],[26,86],[74,34],[94,34]]);k.stroke();k.beginPath();k.arc(42,14,9,0,7);k.fill();k.lineWidth=11;line(k,[[42,30],[42,52]]);k.stroke()},
  play:k=>{k.beginPath();for(let i=0;i<10;i++){const r=i%2?19:46,a=-Math.PI/2+i*Math.PI/5;k[i?'lineTo':'moveTo'](50+r*Math.cos(a),52+r*Math.sin(a))}k.fill()},
  padel:k=>{k.beginPath();k.ellipse(44,38,29,33,.5,0,7);k.fill();k.lineWidth=12;line(k,[[58,62],[76,92]]);k.stroke();k.beginPath();k.arc(86,24,10,0,7);k.fill()},
  care:k=>{k.fillRect(37,10,26,80);k.fillRect(10,37,80,26)},
  shop:k=>{k.fillRect(14,34,72,58);k.lineWidth=8;k.beginPath();k.arc(50,34,20,Math.PI,0);k.stroke()},
  work:k=>{k.fillRect(8,32,84,54);k.lineWidth=8;k.strokeRect(34,16,32,18)}};
const OF={exit:'exit',lift:'lift',up:'esc',down:'esc',play:'play',padel:'padel',meuhedet:'care',maccabi:'care',mashbir:'shop',shops:'shop',offices:'work'};
const fit=(k,t,w,n,b='700')=>{do k.font=b+' '+n+'px '+FONT;while(k.measureText(t).width>w&&(n-=2)>12);return n};
// стрелка: угол по часовой стрелке от «прямо»
const arrow=(k,x,y,r,a)=>{k.save();k.translate(x,y);k.rotate(a*Math.PI/180);k.lineWidth=r*.3;k.lineCap='butt';line(k,[[0,r*.95],[0,-r*.6]]);k.stroke();k.lineJoin='miter';line(k,[[-r*.72,-r*.12],[0,-r*.84],[r*.72,-r*.12]]);k.stroke();k.restore()};
// цель позади: стрелка разворота, a<0 - через левое плечо
const uturn=(k,x,y,r,a)=>{k.save();k.translate(x,y);if(a<0)k.scale(-1,1);k.lineWidth=r*.28;k.lineCap='butt';k.lineJoin='miter';k.beginPath();k.moveTo(-r*.55,r*.95);k.lineTo(-r*.55,-r*.25);k.arc(-r*.05,-r*.25,r*.5,Math.PI,0);k.lineTo(r*.45,r*.45);k.stroke();line(k,[[r*.02,r*.12],[r*.45,r*.62],[r*.88,r*.12]]);k.stroke();k.restore()};
const texture=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const PX=440;
function face(rows,w,rh){const c=document.createElement('canvas'),W=c.width=Math.round(w*PX),R=Math.round(rh*PX);c.height=R*rows.length;const k=c.getContext('2d');rows.forEach(([n,a],i)=>{k.save();k.translate(0,i*R);k.fillStyle=n==='exit'?GREEN:DARK;k.fillRect(0,0,W,R);if(i){k.fillStyle='rgba(255,255,255,.35)';k.fillRect(0,0,W,2)}
    const left=a<0,q=R*.62,m=R*.2;k.strokeStyle=k.fillStyle=INK;k.lineJoin='round';const ax=left?m+q/2:W-m-q/2,ix=left?W-m-q:m;
    k.save();k.translate(ix,(R-q)/2);k.scale(q/100,q/100);k.lineCap='round';ICON[OF[n]](k);k.restore();
    k.strokeStyle=n==='exit'?INK:WARM;(Math.abs(a)>=135?uturn:arrow)(k,ax,R/2,q/2,a);k.fillStyle=INK;k.textBaseline='middle';k.textAlign=left?'right':'left';fit(k,TEXT[n],W-2*q-4*m,R*.5);k.fillText(TEXT[n],left?ix-m:ix+q+m,R*.53);k.restore()});return texture(c)}
function board(f){const c=document.createElement('canvas');c.width=1024;c.height=820;const k=c.getContext('2d'),n=FLOORS.length,H=170,top=140;k.fillStyle=DARK;k.fillRect(0,0,1024,820);k.fillStyle=INK;k.textBaseline='middle';k.font='700 74px '+FONT;k.fillText(FLOOR+' '+(f+1),48,76);k.fillStyle=WARM;k.textAlign='right';k.font='600 40px '+FONT;k.fillText(HERE,976,78);k.textAlign='left';
  for(let i=0;i<n;i++){const F=n-1-i,y=top+i*H,on=F===f;k.fillStyle=on?WARM:F%2?'#2b3038':'#262b32';k.fillRect(0,y,1024,H);k.fillStyle=on?'#17191c':INK;k.font='800 112px '+FONT;k.textAlign='center';k.fillText(F+1,92,y+H/2+6);k.textAlign='left';fit(k,FLOORS[F][0],800,62);k.fillText(FLOORS[F][0],188,y+62);k.globalAlpha=.8;fit(k,FLOORS[F][1],800,42,'500');k.fillText(FLOORS[F][1],188,y+122);k.globalAlpha=1}
  return texture(c)}
function make(d,levels){const{x,z,a}=d.uv,S=Math.sin(a),C=Math.cos(a),box=new THREE.BoxGeometry(1,1,1),dark=new THREE.MeshBasicMaterial({name:'sign',color:0x20242b}),rod=new THREE.MeshStandardMaterial({name:'lift',color:0x4a4f55,roughness:.5}),seen={},mat=(key,fn)=>seen[key]??=new THREE.MeshBasicMaterial({name:'sign',map:fn()});
  for(const g of d.guide){const L=levels[g.f];if(!L)continue;const G=new THREE.Group(),put=(m,X,Y,Z,w,h,t)=>{const o=new THREE.Mesh(box,m);o.position.set(X,Y,Z);o.scale.set(w,h,t);G.add(o);return o};
    G.position.set(x+S*g.u+C*g.v,g.y,z-C*g.u+S*g.v);G.rotation.y=Math.PI/2-a+g.r*Math.PI/180;
    if(g.board){put([dark,dark,dark,dark,mat('b'+g.f,()=>board(g.f)),dark],0,.8,0,g.w,g.w*.8,.05)}
    else{const rows=Math.max(g.a?.length||0,g.b?.length||0),h=rows*g.h,side=s=>s?.length?mat(JSON.stringify([s,g.w,g.h]),()=>face(s.length<rows?[...s,...Array(0)]:s,g.w,g.h)):dark;
      put([dark,dark,dark,dark,side(g.a),side(g.b)],0,h/2,0,g.w,h,.07);
      if(g.top)for(const e of[-1,1])put(rod,e*(g.w/2-.18),h+(g.top-h)/2,0,.025,g.top-h,.025);
      if(g.legs)for(const e of[-1,1])put(rod,e*(g.w/2+.03),(h-g.legs)/2,0,.06,h+g.legs,.06)}
    L.g.add(G)}}
return{make,TEXT}})();
