const rooms=['arrival','battle','journey','feelings'];
let room='arrival',now=0,entered=0,clean=false,running=true,curtain=null,ground='',ready=false,demo=false;
let last=0,cut=0,started=0,rendering=false;
const movie=new URLSearchParams(location.search).has('film');
const reduced=!movie&&matchMedia('(prefers-reduced-motion: reduce)').matches;
if(movie)document.body.classList.add('movie');
function layout(){
  const wrap=$('#house');
  W=wrap.clientWidth;H=wrap.clientHeight;
  portrait=matchMedia('(max-aspect-ratio: 1199/1000)').matches;
  scale=min(2.5,devicePixelRatio||1,4096/max(W,H));
  for(const c of [ctx,plate,veil]){
    c.canvas.width=Math.round(W*scale);c.canvas.height=Math.round(H*scale);
    c.setTransform(c.canvas.width/W,0,0,c.canvas.height/H,0,0);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  }
  ground='';
  if(room==='arrival'){
    const a=1671/941;
    const h=portrait?min(H*.523,W*1.12):H,w=h*a;
    const x=portrait?max(W-w,.5*W-.737*w):W>=w?W-w:.68*(W-w);
    bg={x,y:portrait?max(H*.061,(H*.56-h)*.61):0,h,w};
    wrap.style.setProperty('--artBottom',min(H*.58,bg.y+h)+'px');
    arrangeArrival();
  }else{
    const h=max(H,W/1.777),w=h*1.777;
    bg={x:(W-w)*(room==='battle'?.5:.585),y:(H-h)*(room==='battle'?.52:.54),w,h};
    positionField();
  }
  if(ready)paint();
}
function showGround(key){
  if(ground===key)return;
  const img=asset(key),{x,y,w,h}=bg;
  plate.fillStyle='#0d1623';plate.fillRect(0,0,W,H);
  if(x>0){
    plate.save();plate.translate(x,0);plate.scale(-1,1);
    plate.drawImage(img,0,y,w,h);plate.restore();
    const g=plate.createLinearGradient(0,0,x,0);
    g.addColorStop(0,'#08101bbb');g.addColorStop(1,'#08101b00');plate.fillStyle=g;plate.fillRect(0,0,x+1,H);
  }
  plate.drawImage(img,x,y,w,h);ground=key;
}
function paint(){
  if(!ready||rendering)return;
  ctx.clearRect(0,0,W,H);
  if(room==='arrival')paintArrival();
  if(room==='battle')paintBattle();
  if(room==='journey')paintTrip();
  if(room==='feelings')paintEmotes();
  if(curtain){
    let u=clip((now-curtain.start)/curtain.ms);
    let p=u<.5?smooth(u*2):1-smooth(2*u-1);
    closeWatch(p,portrait?.55*W:.65*W,portrait?.39*H:.426*H);
  }
}
function openRoom(id){
  if(!rooms.includes(id))id='arrival';
  room=id;entered=now;
  document.body.dataset.room=room;
  for(const name of rooms)$('#'+name).hidden=name!==room;
  $$('nav button').forEach(b=>{
    if(room===b.dataset.room)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
  rendering=true;
  if(room==='arrival')resetArrival();
  else if(room==='battle')resetBattle();
  else if(room==='journey')visit('camp');
  else feel('calm');
  layout();rendering=false;
  if(!demo&&!movie&&location.hash!=='#'+id){
    try{history.replaceState(null,'','#'+id)}catch{}
  }
  paint();
}
function go(id,effect=false){
  if(!rooms.includes(id))return;
  if(demo)stopDemo();
  play();
  if(!curtain&&room===id)return;
  if(effect&&!reduced&&!curtain){
    curtain={start:now,id,ms:820,opened:false};return;
  }
  curtain=null;closeWatch(0,0,0);openRoom(id);
}
function setClean(flag){
  clean=flag;document.body.classList.toggle('clean',flag);$('#backToUI').hidden=!flag;
}
function play(value=true){
  if(!ready)return;
  running=value;last=performance.now();
  const b=$('#pauseIt');
  b.title=value?'暂停演出（空格）':'继续演出（空格）';
  b.setAttribute('aria-label',value?'暂停演出':'继续演出');
  b.firstChild.firstChild.setAttribute('href',value?'#pause':'#run');
}
function leap(step){
  now+=step;
  if(room==='battle')battleStep(step);
  else if(room==='arrival')lookAt(step);
  if(curtain){
    let q=(now-curtain.start)/curtain.ms;
    if(q>=.5&&!curtain.opened){curtain.opened=true;openRoom(curtain.id)}
    if(q>=1){curtain=null;closeWatch(0,0,0)}
  }
}
// Both the browser performance and the silent recording run this same score.
const script=[
  [1020,()=>greet('face')],[3850,()=>greet('tea')],
  [6490,()=>greet('watch')],[7190,()=>greet('watch')],[7890,()=>greet('watch')],
  [10090,()=>to('battle')],
  [11100,()=>playMove('Attack',true)],[12180,()=>playMove('Guard',true)],
  [13210,()=>playMove('Cast',true)],[14250,()=>playMove('Seal',true)],
  [16290,()=>playMove('Nightingale',true)],[18010,()=>playMove('Attack',true)],
  [19200,()=>playMove('Win',true)],[20640,()=>to('journey')],
  [21550,()=>interact()],[23150,()=>visit('shop')],[23700,()=>interact()],
  [25190,()=>visit('hands')],[26080,()=>guess('scissors',0)],
  [27780,()=>to('feelings')],[29100,()=>feel('shy')],[30060,()=>feel('alarm')],
  [31150,()=>feel('stamp')],[32330,()=>feel('sleep')],[33410,()=>feel('joy')],
  [35050,()=>to('arrival')],[35880,()=>greet('chair')]
];
const lengthMs=38400;
function to(room){curtain={id:room,start:now,ms:712,opened:false}}
function startDemo(){
  demo=true;cut=0;now=0;started=now;curtain=null;closeWatch(0,0,0);
  document.body.classList.add('demo');$('#stopDemo').hidden=false;
  setClean(false);openRoom('arrival');play();
}
function stopDemo(){
  demo=false;document.body.classList.remove('demo');$('#stopDemo').hidden=true;
  if(!movie){
    try{history.replaceState(null,'','#'+room)}catch{}
  }
}
function advance(dt){
  const dest=now+dt;
  if(demo){
    while(cut<script.length&&started+script[cut][0]<=dest){
      const [at,f]=script[cut++];
      leap(max(0,at+started-now));f();
    }
  }
  leap(max(0,dest-now));
  if(demo&&now-started>=lengthMs&&!movie)stopDemo();
  paint();
}
function run(t){
  // Leave the idle screen light on battery. Keep the short contact and
  // shutter animations smooth and don't catch up when a tab is restored.
  const busy=curtain||room==='battle'&&(now-battle.at<1450||battle.reel!==null);
  const delta=clip(t-last,0,94);
  if(!running||document.hidden)last=t;
  else if(delta>=(busy?15:31)){
    last=t;
    advance(delta*(room==='battle'&&!demo?battle.rate:1));
  }
  requestAnimationFrame(run);
}
function snapshots(){
  return {ready,now,room,layout:{W,H,portrait,...bg},move:battle.move,pose:actor.clip,at:actor.time,night:actor.night,
    down:battle.down,rate:battle.rate,reel:battle.reel,form:arrival.pose,greeting:arrival.action,ticks:arrival.ticks,
    place,mood,hand,thing,guest,clean,running,demo,curtain:!!curtain};
}
function bind(){
  arrivalSetup();battleSetup();visitSetup();
  $('#house').addEventListener('click',event=>{
    if(demo&&event.target.closest('button:not(#stopDemo)'))stopDemo();
  },true);
  $$('nav button').forEach(b=>b.onclick=()=>go(b.dataset.room));
  $('#pauseIt').onclick=()=>play(!running);
  $('#hideIt').onclick=()=>setClean(true);$('#backToUI').onclick=()=>setClean(false);
  $('#stopDemo').onclick=()=>{stopDemo();go('arrival')};
  let keyFocus=false;
  $('#house').addEventListener('pointerdown',()=>{keyFocus=false});
  $('body').addEventListener('keydown',e=>{
    if(e.key==='Tab')keyFocus=true;
    if(e.altKey||e.ctrlKey||e.metaKey||!ready)return;
    const key=e.key.toLowerCase();
    if(key==='escape'){
      if(clean)setClean(false);else{stopDemo();go('arrival')}
      return;
    }
    if(e.code==='Space'&&(!e.target.closest('button')||!keyFocus)){
      e.preventDefault();if(!e.repeat)play(!running);return;
    }
    if(e.repeat||demo)return;
    if(key==='h'){setClean(!clean);return}
    if(clean||curtain)return;
    if(key==='arrowleft'||key==='arrowright'){
      e.preventDefault();
      const arr=room==='feelings'?Object.keys(thoughts):room==='journey'?Object.keys(trips):rooms;
      const i=arr.indexOf(room==='feelings'?mood:room==='journey'?place:room);
      const id=arr[(i+(key==='arrowleft'?-1:1)+arr.length)%arr.length];
      if(room==='feelings')feel(id);
      else if(room==='journey')visit(id);
      else go(id);
    }
    if(/^[1-6]$/.test(key)){
      const i=Number(key)-1;
      const buttons=$$(({arrival:'#hints button',battle:'#deck button',journey:'#visits button',feelings:'#emotes button'})[room]);
      buttons[i]?.click();
    }
  });
  addEventListener('resize',layout);
  addEventListener('hashchange',()=>go(location.hash.slice(1)||'arrival'));
  document.addEventListener('visibilitychange',()=>last=performance.now());
}
async function start(){
  await loadPlates();
  for(const img of $$('img[data-art]'))img.src=asset(img.dataset.art).src;
  bind();ready=true;openRoom(location.hash.slice(1));
  $('#wait').hidden=true;document.body.setAttribute('aria-busy','false');
  window.teaStage={state:snapshots,duration:lengthMs};
  if(movie){
    window.teaStage.seek=ms=>{
      if(!demo||ms<now)startDemo();
      advance(max(0,ms-now));
    };
    window.teaStage.next=advance;
  }else{
    last=performance.now();requestAnimationFrame(run);
  }
}
start().catch(e=>{$('#wait span').textContent='插画载入失败，请用浏览器重新打开完整的《初见》。';console.error(e)});
