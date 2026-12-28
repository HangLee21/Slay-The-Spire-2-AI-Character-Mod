const arrival={ticks:0,action:'',at:-30000,pose:'idle',cursor:null,x:0,y:0,hover:'',touch:null};
const initialQuote='“……椅子本来就在那里。”';
function arrivalSetup(){
  const places=$('#places');
  for(const [id,entry] of Object.entries(TEA)){
    if(!entry.zones.length)continue;
    const b=document.createElement('button');
    b.className='hit';b.dataset.target=id;b.title=entry.name;b.setAttribute('aria-label',entry.name);
    b.onclick=()=>greet(id);
    b.onpointerenter=e=>{if(e.pointerType==='mouse')arrival.hover=id};
    b.onpointerleave=()=>arrival.hover='';
    places.append(b);
  }
  $$('#hints button').forEach(b=>b.onclick=()=>greet(b.dataset.tea));
  $('#watchBtn').onclick=()=>greet('watch');
  $('#house').addEventListener('pointermove',e=>{
    if(room!=='arrival'||e.pointerType==='touch')return;
    arrival.cursor=[(e.clientX-bg.x)/bg.w*1671,(e.clientY-bg.y)/bg.h*941];
  });
  $('#house').addEventListener('pointerleave',()=>arrival.cursor=null);
  $('#depart').onclick=()=>go('battle',true);
  $('#preview').onclick=startDemo;
}
function resetArrival(){
  Object.assign(arrival,{ticks:0,action:'',at:-30000,pose:'idle',cursor:null,x:0,y:0,hover:'',touch:null});
  $('#quote').textContent=initialQuote;pips();
}
function pips(){
  $$('.pips i').forEach((d,i)=>d.classList.toggle('lit',i<arrival.ticks||arrival.action==='chime'));
  $('#watchBtn').setAttribute('aria-label','拨动橙花怀表，当前'+(arrival.action==='chime'?'已赴约':arrival.ticks+'刻'));
}
function greet(id){
  if(room!=='arrival'||!TEA[id])return;
  const a=arrival;
  if(id==='watch'){
    a.ticks=(a.ticks+1)%3;
    if(!a.ticks)id='chime';
  }else if(id==='face'&&['face','again'].includes(a.action)&&now-a.at>85)id='again';
  const entry=TEA[id];
  a.action=id;a.at=now;
  const zone=TEA[id==='again'?'face':id==='chime'?'watch':id].zones[0];
  a.touch=zone.slice(0,2);
  pips();
  $('#quote').textContent='“'+(id==='watch'&&a.ticks===2?entry.second:entry.words)+'”';
  if(!demo&&!movie)play();
  paint();
}
function arrangeArrival(){
  for(const b of $$('#places button')){
    const id=b.dataset.target;
    let [x,y,rx,ry]=TEA[id].zones[0];
    x=bg.x+bg.w*x/1671;y=bg.y+bg.h*y/941;
    if((x<20||x>W-20||y<36||y>H-15)&&TEA[id].zones.length>1){
      let zone=TEA[id].zones[1];
      x=bg.x+bg.w*zone[0]/1671;y=bg.y+bg.h*zone[1]/941;
    }
    Object.assign(b.style,{left:x+'px',top:y+'px',width:max(36,rx*2*bg.w/1671)+'px',height:max(35,ry*2*bg.h/941)+'px'});
  }
}
function lookAt(dt){
  const a=arrival,c=a.cursor;
  const dx=c?c[0]-1210:0,dy=c?c[1]-176:0,r=max(335,Math.hypot(dx,dy));
  const k=1-exp(-dt*.013);
  a.x+=k*(dx/r*2.3-a.x);a.y+=k*(dy/r*1.35-a.y);
}
function eyes(x,y,dx,dy){
  if(abs(dx)+abs(dy)<.07)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(-.406);ctx.beginPath();
  ctx.ellipse(0,0,14,6.8,0,0,tau);ctx.clip();ctx.rotate(.406);
  ctx.drawImage(asset('hero'),x-21,y-18,42,36,-21+dx,-18+dy,42,36);
  ctx.restore();
}
function paintArrival(){
  const a=arrival,beat=(now-entered)%7800,age=now-a.at,entry=TEA[a.action];
  let pose='idle';
  if(entry){
    for(const [at,p] of entry.poses){if(at>age)break;pose=p}
    if(age>=entry.poses.at(-1)[0]){
      a.action='';pips();$('#quote').textContent=initialQuote;
    }
  }else if(!reduced){
    if(beat>2090&&beat<2220||beat>6850&&beat<6960||beat>7080&&beat<7165)pose='blink';
    else if(a.hover==='watch'&&beat>1000&&beat<4500)pose='shy';
  }
  a.pose=pose;
  showGround(pose==='idle'?'hero':'select-'+pose);
  if(!reduced)sparks(now,'arrival');
  ctx.save();ctx.translate(bg.x,bg.y);ctx.scale(bg.w/1671,bg.h/941);
  if(pose==='idle'){
    eyes(1176,192,a.x,a.y);eyes(1244,160,a.x,a.y);
  }
  const u=now/1000,angle=(Math.floor(u)+smooth((u%1)*8))*tau/60-PI*.5;
  line(959,296,959+cos(angle)*19,296+sin(angle)*19,'#813a1bbf',1.18);
  for(let j=0;j<a.ticks;j++){
    let f=tau*j/3-PI/2;
    dot(959+cos(f)*42,296+sin(f)*42,5.8,'#82452e');
    dot(959+cos(f)*42,296+sin(f)*42,4,honey);
  }
  if(!reduced){
    const glint=.5+.5*cos(tau*u/3);
    star(976,274,7+9*glint,shine,.36+.56*glint);haze(853,185,46,'#f7a358',.09+.28*glint);
    star(1304,80,6+6*sin(2*u),shine,.68);
    if(pose!=='sip'){steam(1525,760,now,.91);star(1566,768,5+5*sin(2*u+.4),shine,.66)}
  }
  if(a.action){
    const p=age/min(entry.poses.at(-1)[0],1900);
    const [x,y]=a.touch;
    burst(x,y,a.action==='chime'?205:108,age/880,['chime','flower','chair'].includes(a.action)?'bloom':'spark');
    if(a.action==='chime'&&age<1680){
      clockFace(957,296,66+56*sqrt(age/1680),age/4020,.85*fade(age,230,1680));
    }
    let spot=1438;
    if(bg.x+bg.w*1500/1671>W)spot=1028;
    if(p<1)sprite(entry.key,spot,(spot===1438?349:542)-p*22,114+9*sin(p*PI),.5,.064*sin(p*5),fade(p,.14,1),'#34172b9f');
  }
  ctx.restore();
}
