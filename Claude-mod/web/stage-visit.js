const trips={
  camp:['壁炉旁','再睡五分钟','“……别动。它刚睡着。”','轻唤她','“我醒着。……猫没有。”'],
  shop:['街角的小店','偷来的朝露','“你要的，是这一瓶吗？”','看看药瓶','“天还没亮，我就把早晨装好了。”'],
  hands:['茶会散场后','最后一块饼干','“照规矩，赢的人拿。”','指一指饼干','“先说好。不能临时换。”'],
  map:['行李箱里','随身物','“这些也都要带上吗？”','下一件','']
};
const things=[
  ['select','选角半身像','“这张……就到肩膀吧。”'],
  ['map','地图标记','“沿着橙花走，别掉队。”'],
  ['portrait','旅途小像','“领口歪了吗？”'],
  ['cookie','糖霜饼干','“……一人一半，也可以。”']
];
const thoughts={
  calm:['端茶','“约定的时间，还没到。”'],
  shy:['躲扇','“……你还在看。”'],
  alarm:['慌张','“谁，谁说我在等你了？”'],
  stamp:['退信','“很遗憾。请原路返回。”'],
  sleep:['犯困','“最后一页。念完就睡。”'],
  joy:['偷笑','“钟慢了一点。你来得正好。”']
};
const moves=['rock','scissors','paper'],words=['石头','剪刀','布'];
let place='camp',showTime=-5000,hand='point',guest='',thing=0,mood='calm',moodAt=0,arrived=0,match='';
function visitSetup(){
  $$('#visits button').forEach(b=>b.onclick=()=>visit(b.dataset.place));
  $$('#gestures button').forEach(b=>b.onclick=()=>guess(b.dataset.hand));
  $('#interact').onclick=interact;
  for(const [key,[title]] of Object.entries(thoughts)){
    const b=document.createElement('button'),pic=document.createElement('img');
    b.dataset.mood=key;pic.src=asset(key).src;pic.alt='';b.append(pic,title);
    b.onclick=()=>feel(key);$('#emotes').append(b);
  }
  $('#expressionNext').onclick=changeMood;
  $('#house').addEventListener('click',e=>{
    if(e.target.closest('button,header,.sceneText')||demo||curtain||clean)return;
    if(room==='feelings')changeMood();
    if(room==='journey')interact();
  });
}
function visit(id){
  place=id;document.body.dataset.visit=id;hand='point';guest='';thing=0;showTime=-5000;arrived=now;match='';
  const [folio,name,line,action]=trips[id];
  $('#place').textContent=folio;$('#visitTitle').textContent=name;
  $('#visitQuote').textContent=line;$('#interact').textContent=action;
  $('#gestures').hidden=id!=='hands';
  $$('#visits button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.place===id)));
  $$('#gestures button').forEach(b=>b.removeAttribute('aria-pressed'));
  if(id==='map')showThing();
  if(!demo)play();
  paint();
}
function showThing(){
  $('#visitTitle').textContent=things[thing][1];
  $('#visitQuote').textContent=things[thing][2];
}
function interact(){
  showTime=now;hand='point';guest='';match='';
  $$('#gestures button').forEach(b=>b.removeAttribute('aria-pressed'));
  $('#visitQuote').textContent=trips[place][4];
  if(place==='map'){thing=(thing+1)%things.length;showThing()}
  if(!demo)play();paint();
}
function guess(id,chosen){
  if(place!=='hands'||!moves.includes(id))return;
  const a=moves.indexOf(id);
  // Commit her choice from the local clock, without looking at the chosen hand.
  const b=chosen??Math.floor((now-arrived)/113)%3;
  showTime=now;hand=moves[b];guest=id;
  match=a===b?'平手。再来一次。':(a+1)%3===b?'你赢了。……拿去。':'我赢了。分你一半。';
  $('#visitQuote').textContent='你出'+words[a]+'，她出'+words[b]+'。'+match;
  $$('#gestures button').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.hand===guest)));
  if(!demo)play();
  paint();
}
function feel(id){
  mood=id;moodAt=now;
  $('#mood').textContent=thoughts[id][0];$('#saying').textContent=thoughts[id][1];
  $$('#emotes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mood===id)));
  if(!demo)play();
  paint();
}
function changeMood(){
  const list=Object.keys(thoughts);
  feel(list[(list.indexOf(mood)+1)%list.length]);
}
function hearth(){
  showGround('salon');
  if(reduced)return;
  sparks(now,room);
  const x=bg.x+bg.w*.588,y=bg.y+bg.h*.567,k=bg.h/700;
  ctx.save();ctx.globalCompositeOperation='screen';
  haze(x,y,k*(128+7*sin(now*.008)),'#ff9f31',.18+.053*sin(now*.014)+.042*sin(now*.021));
  for(let j=0;j<21;j++){
    const t=(now*(.00045+.00006*(j%4))+j*.617)%1;
    const dx=(cos(j*23)*58+13*sin(t*7+j))*k,dy=(-158*t+27)*k;
    star(x+dx,y+dy,k*(2+3*cos(j*47)**2),honey,.88*sin(t*PI));
  }
  ctx.restore();
}
function paintTrip(){
  hearth();
  const t=now-arrived,age=now-showTime,focus=age<1580,alt=place==='shop',
        z=min(W/(portrait?396:1230),H/(portrait?858:710));
  const x=W*(portrait?.5:place==='hands'?.815:.697),foot=H*(portrait?.778:.824);
  const k=alt?t%4800:t%6400;
  if(place==='shop'||place==='camp'){
    const peek=alt?k>=1250&&k<=2960||k>=3140&&k<=3470:k>=2830&&k<=3900||k>=4080&&k<=4420;
    const pic=(focus||(!reduced&&peek))?(alt?'shop-look':'camp-peek'):place;
    const h=alt?min(478*z,H*(portrait?.422:.67)):min(386*z,H*(portrait?.398:.566));
    shade(x,foot,(alt?.34:.63)*h,.96);
    sprite(pic,x,foot,h,.987,0,1,'#230f11a5');
    if(focus){
      const p=age/1580;
      let ax=x+h*(alt?-.184:-.218),ay=foot-h*(alt?.777:.412);
      burst(ax,ay,h*.21,p*1.72,alt?'spark':'bloom');
      const signX=min(W-.127*h,x+.377*h);
      sprite(alt?'calm':'sleep',signX,foot-h*(.81+p*.08),h*.224,.5,-.1,fade(p,.11,1),'#251121ae');
    }
  }else if(place==='hands'){
    const ready=guest==='',a=ready?clip(age/790):clip(age/557);
    const g=min(z,portrait?H/913:z),cy=H*(portrait?.426:.289);
    const side=ready?118*g:94*g,px=ready?x-.118*side:x-1.36*side;
    const shift=ready?sin(a*PI)*15:sin(a*PI)*32;
    shade(px,cy+side*.51,side*.61);
    sprite('cookie',px,cy-shift*g,side,.5,.1*sin(.002*now));
    if(!ready)burst(px,cy,side,a,'bloom');
    const lift=ready?-sin(PI*a)*7:abs(sin(a*PI*2))*42;
    const h=portrait?528*g:663*g;
    const top=cy+side*.435+lift*g+(ready?0:-.38*side);
    const f=ready?(portrait?-.11:-.126):.087*sin(PI*a);
    sprite(hand,x,top,h,0,f,1,'#29182097');
    if(ready)star(x-.058*side,cy+side*.424,9*g*(1.5+.6*cos(now*.006)),shine);
  }else{
    const [pic]=things[thing],cy=H*(portrait?.55:.456),r=163*z;
    clockFace(x,cy,r,.058+.000008*now,.48);
    haze(x,cy,1.18*r,'#ffac53',.16);
    ctx.save();ctx.beginPath();ctx.arc(x,cy,r*.815,0,tau);ctx.clip();
    dot(x,cy,r,'#231928bd');
    sprite(pic,x,cy+(thing===0?.19*r:0),r*[1.97,1.47,1.65,1.315][thing]);
    ctx.restore();arc(x,cy,r*.819,0,tau,honey,2.1);
    if(age<820)burst(x,cy,1.14*r,age/820,'spark');
    for(let j=0;j<4;j++){
      const dx=x+(j-1.5)*23*z;
      dot(dx,cy+r*1.25,4*z,thing===j?shine:'#cf955f');
    }
  }
}
function paintEmotes(){
  hearth();
  const age=now-moodAt,p=clip(age/720),t=now/1000;
  const x=W*(portrait?.5:.685),y=H*(portrait?.541:.452);
  const side=portrait?min(.818*W,.393*H):min(.358*W,.54*H);
  const d=reduced?0:sin(p*PI);
  const angle=({calm:.012,shy:-.06,alarm:-.11,joy:.06,stamp:.073,sleep:.011}[mood])*d;
  const jump=({calm:.021,shy:-.022,alarm:.096,joy:.072,stamp:.05,sleep:.022}[mood])*d;
  const offset=side*(jump+(reduced?0:.007*sin(t*1.86)));
  haze(x,y,side*.77,'#e3a462',.18);
  clockFace(x,y,.552*side,t*.004,.46);
  shade(x,y+.493*side,.47*side,.82);
  sprite(mood,x,y-offset,side,.5,angle,1,'#210f21cb');
  if(mood==='calm')steam(x,y+.08*side,now,side/455);
  if(mood==='alarm'||mood==='joy'||mood==='stamp'){
    burst(x,y,.76*side,p,mood==='joy'?'bloom':mood==='stamp'?'stamp':'spark');
  }else if(mood==='shy')for(let j=0;j<5;j++)star(x+cos(j*1.14)*side*.512,y+sin(j*1.14)*side*.5,side*(.016+.017*d),shine,d);
  else if(mood==='sleep'){
    const v=(now%1840)/1840;ctx.save();ctx.globalAlpha=sin(v*PI)*.67;
    arc(x-.388*side,y-side*(.19+.35*v),(v+.5)*side*.032,0,tau,'#fae1bc',1.4);ctx.restore();
  }
}
