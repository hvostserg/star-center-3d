// Автопрогулка: камера сама проходит по маршруту, едет на эскалаторе и в лифте
window.Tour=(()=>{'use strict';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// скруглить повороты и разметить путь по длине
const road=P=>{let Q=P;for(let k=0;k<3;k++){const O=[Q[0]];for(let i=1;i<Q.length-1;i++){const b=Q[i];for(const c of[Q[i-1],Q[i+1]]){const D=Math.hypot(c[0]-b[0],c[1]-b[1])||1,m=Math.min(D*.3,.9/(k+1));O.push([b[0]+(c[0]-b[0])*m/D,b[1]+(c[1]-b[1])*m/D])}}O.push(Q[Q.length-1]);Q=O}
  const L=[0];for(let i=1;i<Q.length;i++)L.push(L[i-1]+Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]));const len=L[L.length-1];
  return{len,at:s=>{let i=1;while(i<L.length-1&&L[i]<s)i++;const k=(s-L[i-1])/((L[i]-L[i-1])||1);return[0,1].map(j=>Q[i-1][j]+(Q[i][j]-Q[i-1][j])*k)}}};
function make({steps,uv,cam,view,setView,place,lf,cap,veil,done}){const{x,z,a}=uv,S=Math.sin(a),C=Math.cos(a),W=(u,v)=>[x+S*u+C*v,z-C*u+S*v],UV=()=>{const X=cam.position.x-x,Z=cam.position.z-z;return[S*X-C*Z,C*X+S*Z]};
  let n=-1,st=null,t=0,s=0,sp=0,r=null,ph=0,time=0;const move=(u,v)=>{const p=W(u,v);cam.position.x=p[0];cam.position.z=p[1]};
  const face=(u,v,dt,k=2.4,pit=0)=>{const p=W(u,v),X=p[0]-cam.position.x,Z=p[1]-cam.position.z,[yaw,pt]=view();if(Math.hypot(X,Z)<.05)return 0;const d=wrap(Math.atan2(-X,-Z)-yaw),q=1-Math.exp(-dt*k);setView(yaw+d*q,pt+(pit-pt)*q);return Math.abs(d)};
  const next=()=>{n++;st=steps[n];t=0;ph=0;if(!st){done(true);return}if(st.cap)cap(...st.cap);if(st.w){const[u,v]=UV(),j=st.w[0],P=Math.hypot(j[0]-u,j[1]-v)<.3?[[u,v],...st.w.slice(1)]:[[u,v],...st.w];r=road(P);s=0}if(st.esc){r=null}};
  const walk=(dt,to,max=1.7)=>{const left=r.len-s,want=Math.min(max,Math.sqrt(Math.max(0,left-(to||0))*1.6)+.12);sp+=Math.max(-2.4*dt,Math.min(1.3*dt,want-sp));const e=Math.min(r.len+3,s+2.8),c=r.at(Math.min(e,r.len)),b=r.at(Math.max(0,r.len-.6)),f=r.at(r.len),k=Math.max(0,e-r.len)/.6,d=face(c[0]+(f[0]-b[0])*k,c[1]+(f[1]-b[1])*k,dt);s=Math.min(r.len,s+sp*Math.max(.25,Math.cos(Math.min(1.5,d)))*dt);move(...r.at(s));return s>=r.len-.02};
  next();
  return{step(dt){if(!st)return;t+=dt;time+=dt;
      if(st.w){const go=steps[n+1]?.w&&!steps[n+1].cut;if(walk(dt,go?-1:0,st.v))next()}
      else if(st.pan){sp=0;face(st.pan[0],st.pan[1],dt,1.3,st.pan[2]||0);if(t>(st.t||3))next()}
      else if(st.cut){sp=0;if(!ph){veil(Math.min(1,t/.5));if(t>=.55){place(st.cut[0],W(...st.cut[1]),W(...st.cut[2]));ph=1;t=0}}else{veil(Math.max(0,1-(t-.15)/.6));if(t>.8)next()}}
      else if(st.esc){const[u,v]=UV(),up=st.esc===1,end=26.75;if(v>=end){next();return}const k=v<11.2||v>26?1.1:.55;move(u+(st.u-u)*Math.min(1,dt*3),v+k*dt);face(st.u,v+6,dt,1.6,v>12.5&&v<23?.12:0)}
      else if(st.lift!=null){const L=lf.lifts[0],from=st.from,vc=L.vc;
        if(ph===0){lf.call(L,from,st.lift>from?'u':'d');ph=1}
        if(ph===1){sp=0;face(71,vc,dt,2);if(L.door===1&&L.cur===from&&t>1){ph=2;r=road([UV(),[70.2,vc],[71.75,vc]]);s=0}}
        else if(ph===2){if(walk(dt,0,1.2)){lf.go(L,st.lift);ph=3;t=0}}
        else if(ph===3){sp=0;face(66,vc,dt,2);if(L.cur===st.lift&&L.door===1&&t>2){ph=4;r=road([UV(),[70.2,vc],[69.3,vc]]);s=0}}
        else if(ph===4&&walk(dt,-1,1.3))next()}},
    get time(){return time},get index(){return n},get total(){return steps.length}}}
return{make}})();
