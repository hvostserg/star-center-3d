// Просмотр рендеров: один кадр, листание и показ по порядку
window.Views=(()=>{'use strict';let box=null,S=null,run=0,timer=0;const $=s=>box.querySelector(s);
const make=()=>{box=document.createElement('div');box.id='view';box.setAttribute('role','dialog');box.setAttribute('aria-label','Рендер');box.innerHTML='<div class="pic"><i></i><img alt=""></div><div class="pic"><i></i><img alt=""></div><div class="cap"><b></b><span><bdi></bdi><em></em></span></div><div class="ctl"><button class="in">Войти сюда</button><button class="prev">Назад</button><button class="auto"></button><button class="next">Дальше</button></div><button class="x">Вернуться к 3D</button>';document.body.append(box);
  $('.x').onclick=close;$('.prev').onclick=()=>step(-1);$('.next').onclick=()=>step(1);$('.auto').onclick=()=>{S.play=!S.play;ui();clearTimeout(timer);if(S.play)wait()};$('.in').onclick=()=>{const v=S.list[S.i],f=S.inside;close();f(v)}};
const load=u=>new Promise(ok=>{const m=new Image();m.onload=()=>ok(true);m.onerror=()=>ok(false);m.src=u});
const ui=()=>{const v=S.list[S.i],many=S.list.length>1;$('.cap b').textContent=v.n;$('.cap bdi').textContent=S.title;$('.cap em').textContent=many?(S.i+1)+' из '+S.list.length:'';$('.auto').textContent=S.play?'Остановить показ':'Показать по порядку';for(const c of['.prev','.next','.auto'])$(c).hidden=!many;$('.in').hidden=!(S.inside&&v.at);box.classList.toggle('play',!!S.play)};
const wait=()=>{const r=run;timer=setTimeout(()=>{if(r!==run||!S?.play)return;if(S.i===S.list.length-1){S.play=false;ui();return}show(S.i+1,true)},5000)};
// fly: сначала камера подлетает к месту, потом проявляется рендер
async function show(i,fly){const r=++run;clearTimeout(timer);S.i=(i+S.list.length)%S.list.length;const v=S.list[S.i],ready=load(v.img);if(fly&&S.fly&&v.cam){box.classList.remove('on');await S.fly(v)}const ok=await ready;if(r!==run||!S)return;
  const[a,b]=box.querySelectorAll('.pic'),to=a.classList.contains('on')?b:a,was=to===a?b:a;to.querySelector('img').src=ok?v.img:v.th||'';to.querySelector('i').style.backgroundImage='url("'+(v.th||v.img)+'")';to.classList.add('on');was.classList.remove('on');ui();if(!ok)$('.cap em').textContent='Картинка не загрузилась';box.classList.add('on');
  if(S.list.length>1)load(S.list[(S.i+1)%S.list.length].img);if(S.play)wait()}
const step=n=>{S.play=false;show(S.i+n)};
const close=()=>{run++;clearTimeout(timer);S=null;box?.classList.remove('on');document.activeElement?.blur()};
addEventListener('keydown',e=>{if(!S)return;const k=e.key;e.stopImmediatePropagation();if(k==='Escape')close();else if(k==='ArrowRight')step(1);else if(k==='ArrowLeft')step(-1);else return;e.preventDefault()},true);
return{open(o){if(!box)make();S={...o};box.querySelectorAll('.pic').forEach(p=>p.classList.remove('on'));show(o.i,true)},close,get on(){return!!S}}})();
