const actor=new TeaActor(SCORE,asset);
const attacks={
  Attack:['打击','合扇出手，扇尖只碰一下。','B01',190],
  Guard:['防御','开扇。茶不能洒。','B02',180],
  Cast:['赠你一分钟','她按住了秒针。','R04',180],
  PowerUp:['碎瓷舞','瓷片打着旋，落在裙摆外。','U11',180],
  Seal:['SUSPENDED','“原封退回。请签收。”','R13',180],
  Nightingale:['夜莺形态','她没开口。夜莺替她唱了第一句。','R26',180]
};
const stances={
  Hit:['受击','“……我没事。”'],
  Dead:['倒下','“等一下。我的客人还没到呢。”'],
  Revive:['起身','“请别扶我。……谢谢。”'],
  Win:['谢幕','她行了一礼，扇子还挡着半张脸。'],
  Relaxed:['小憩','她终于松了松肩。']
};
const routine=[[0,'Idle'],[670,'Attack'],[1680,'Guard'],[2670,'Cast'],[3670,'PowerUp'],
  [4820,'Hit'],[5490,'Seal'],[7450,'Nightingale'],[9150,'Attack'],[10050,'Guard'],
  [11150,'Dead'],[12550,'Revive'],[13650,'Win'],[15500,'Relaxed']];
const battle={move:'Idle',at:0,ticks:0,flash:-5000,hit:-1e4,rate:1,reel:null,down:false,cursor:0};
let field;
function battleSetup(){
  for(const [id,[name,,key]] of Object.entries({...attacks,...stances})){
    const b=document.createElement('button');
    b.dataset.act=id;b.setAttribute('aria-label',name);b.onclick=()=>playMove(id);
    if(key){
      const art=document.createElement('img');art.alt='';art.src=asset(key).src;
      const t=document.createElement('b');t.textContent=name;b.append(art,t);
      b.title=key+' · '+name;$('#deck').append(b);
    }else{b.textContent=name;$('#side').append(b)}
  }
  $('#rate').onclick=()=>{
    battle.rate=battle.rate===1?.5:1;
    $('#rate').setAttribute('aria-pressed',String(battle.rate===.5));
    if(!demo)play();
  };
  $('#reset').onclick=()=>{resetBattle();play();paint()};
  $('#playAll').onclick=()=>{
    if(battle.reel!==null){endReel();return}
    const speed=battle.rate;resetBattle();battle.rate=speed;
    $('#rate').setAttribute('aria-pressed',String(speed===.5));
    battle.reel=now;$('#playAll').lastChild.nodeValue='停演';play();
  };
  $('#pokeBird').onclick=()=>playMove('Hit');
}
function endReel(){
  battle.reel=null;
  $('#playAll').lastChild.nodeValue='连演';
}
function resetBattle(){
  Object.assign(battle,{down:false,at:now,hit:-1e4,ticks:0,flash:-5000,rate:1,cursor:0});
  actor.night=false;actor.pose=null;actor.cue('Idle',false);actor.advance(0);
  $('#rate').setAttribute('aria-pressed','false');endReel();playMove('Idle',true);
}
function playMove(id,sequenced=false){
  if(room!=='battle')return;
  if(battle.down&&id!=='Revive'||!battle.down&&id==='Revive')return;
  if(!sequenced){endReel();play()}
  if(id==='Dead')battle.down=true;
  if(id==='Revive')battle.down=false;
  actor.cue(id);actor.advance(0);
  battle.move=id;battle.at=now;
  if(attacks[id]){
    battle.ticks=(battle.ticks+1)%3;
    if(!battle.ticks)battle.flash=now+attacks[id][3];
    if(id==='Attack'||id==='Seal')battle.hit=now+(id==='Seal'?1010:190);
    else if(battle.hit>now)battle.hit=-1e4;
  }else if(battle.hit>now)battle.hit=-1e4;
  const [name,line]=attacks[id]||stances[id]||['合扇候场','点一张牌，或让发条鸟先出招。'];
  $('#actionName').textContent=name;
  $('#actionName').classList.toggle('western',id==='Seal');
  $('#actionLine').textContent=line;
  $('#number').textContent=actor.night?'夜莺回廊':'月下回廊';
  $$('[data-act]').forEach(b=>{
    b.setAttribute('aria-pressed',String(id===b.dataset.act));
    b.disabled=battle.down?b.dataset.act!=='Revive':b.dataset.act==='Revive';
  });
  $('#pokeBird').disabled=battle.down;
  if(!sequenced)paint();
}
function battleStep(dt){
  if(battle.reel!==null){
    while(battle.cursor<routine.length&&now-battle.reel>=routine[battle.cursor][0]){
      const [at,id]=routine[battle.cursor++];
      const after=now-(battle.reel+at);
      actor.advance(max(0,dt-after));
      now-=after;playMove(id,true);now+=after;
      dt=after;
    }
    if(now-battle.reel>=17400)endReel();
  }
  actor.advance(dt);
}
function positionField(){
  const shoe=H*(portrait?(W/H>=.67?.602:clip(.76-.317*W/H,.56,.64)):.731);
  const s=min((shoe-H*(portrait?.221:.11))/387,W/(portrait?633:803));
  const x=W*(portrait?.307:.312),target=W-x,enemy=min(s*177,W*.225);
  field={x,y:shoe,s,target,enemy};
  const local=$('#pokeBird').style;
  local.left=target+'px';local.top=(shoe-enemy*.5)+'px';local.height=enemy+'px';local.width=enemy+'px';
}
function dial(x,y,age){
  ctx.save();ctx.translate(x,y);ctx.translate(0,1.8*sin(now*.0021));
  const lit=age>0&&age<530;
  if(lit)burst(0,0,86,age/530,'bloom');
  dot(0,0,19.8,'#231525f5');arc(0,0,18,0,tau,'#ecac5c',1.5);
  for(let i=0;i<3;i++){
    const on=i<battle.ticks||lit,angle=i*tau/3-PI/2;
    leaf(8*cos(angle),8*sin(angle),angle,8.1,on?shine:'#eea351',1.23);
    leaf(8*cos(angle),8*sin(angle),angle,5.8,on?red:ink,1.2);
    if(i===2&&battle.ticks===2)star(12*cos(angle),12*sin(angle),6+2*sin(now*.006));
  }
  dot(0,0,3,shine);dot(0,0,1.8,red);ctx.restore();
}
function bird(age,id){
  const {x:hero,target,y,s,enemy}=field;
  const soaring=id==='Attack'?smooth(age/182)*(1-smooth((age-210)/356)):0;
  // On narrow stages the bird rises to meet the tip of the closed fan.
  const lift=soaring*(201*s-enemy*.602);
  const gap=max(0,hero+228*s+enemy*.427-target)*soaring;
  const meet=target+gap;
  const recoil=clip((now-battle.hit)/588),strength=sin(PI*sqrt(recoil));
  const peck=id==='Hit'?sin(PI*clip(age/325)):0;
  let x=meet+s*(31*strength-40*peck),h=y-(36*strength+13*peck)*s-lift;
  const blink=now%4250;
  const flap=soaring>.14||blink>3650&&blink<3860||blink>3970&&blink<4160||strength>.26||peck>0||id==='Seal'&&age>480&&age<940;
  if(!reduced&&blink>3650)h-=sin((blink-3650)/600*PI)*s*8.2;
  let tap=.024*sin(now*.0048);
  shade(target,y,s*86,.89);
  sprite(flap?'bird':'bird-down',x,h,enemy,.981,tap+.29*strength-.19*peck,1,'#37213395');
  if(strength>0)burst(meet-enemy*.347,y-enemy*.51-lift,enemy*.583,recoil,id==='Seal'?'stamp':'spark');
  const bill=[(meet-hero-enemy*.415)/s,(-lift-enemy*.602)/s];
  if(!(id==='Seal'&&age>=180&&age<1460))return bill;
  {
    const p=(age-180)/1280,shown=fade(p,.087,1);
    ctx.save();ctx.translate(x,h-.77*enemy);ctx.rotate(-.19);
    ctx.globalAlpha=shown;
    const radius=enemy*(.23+.11*exp(-p*21));
    haze(0,0,radius*1.8,'#ff3e09',.51);
    sprite('icon-R13',0,0,radius*2.16);
    ctx.translate(0,radius*.84);ctx.fillStyle='#9f2219';ctx.fillRect(-1.57*radius,-.29*radius,3.14*radius,.58*radius);
    ctx.strokeStyle='#ffbe8e';ctx.lineWidth=1;ctx.strokeRect(-1.53*radius,-.24*radius,3.06*radius,.48*radius);
    ctx.font='bold '+.41*radius+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff2df';
    ctx.fillText('SUSPENDED',0,0,2.88*radius);ctx.restore();
    return bill;
  }
}
function ray(x,y,ex,ey,bend,color,f){
  ctx.save();ctx.globalAlpha*=clip(f);ctx.lineCap='round';
  ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=17*scale;
  ctx.lineWidth=2.25+1.68*f;ctx.beginPath();ctx.moveTo(x,y);
  ctx.quadraticCurveTo((ex+x)*.5,(ey+y)*.5+bend,ex,ey);ctx.stroke();
  ctx.lineWidth=1.22;ctx.strokeStyle=shine;ctx.shadowBlur=0;ctx.stroke();ctx.restore();
}
function paintBattle(){
  showGround('rehearsal');
  const {x,y,s,target,enemy}=field,id=battle.move,age=now-battle.at;
  if(!reduced)sparks(now,'battle',id==='Nightingale'?.47*sin(clip(age/1200)*PI):0);
  const [beakX,beakY]=bird(age,id);
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const foeX=(target-x)/s,foeY=-enemy*.423/s,rootX=actor.pose[3];
  if(actor.night){
    const strength=(id==='Nightingale'?smooth(age/318):1)*(battle.down?.18:1);
    haze(rootX,-195,238,'#faa653',strength*(.29+.04*sin(now*.004)));
    for(let j=0;j<13;j++){
      const f=tau*j/13+.25*now/1000;
      star(rootX+cos(f)*(145+29*sin(j)),-160+116*sin(f),2.9+2.1*sin(2*f+now*.003),honey,strength*.84);
    }
  }
  if(['Cast','PowerUp','Nightingale','Revive'].includes(id)){
    const p=clip((age-15)/(id==='Nightingale'?935:610)),weight=sin(p*PI);
    if(weight>0){
      clockFace(rootX,-145,103+72*p,p*.44,weight*.85);
      haze(rootX,-136,181,'#ffc468',weight*.46);
      if(id==='PowerUp')for(let i=0;i<16;i++){
        const a=2.4*i+p*3,r=118+45*sin(i*7+p);
        ctx.save();ctx.translate(cos(a)*r,-128+sin(a)*r);ctx.rotate(a+p*5);
        ctx.fillStyle=i%2?'#ffd792':'#e6f8ff';ctx.globalAlpha*=.93*weight;
        ctx.beginPath();ctx.moveTo(-8,1);ctx.lineTo(5,-3);ctx.lineTo(2,7);ctx.fill();ctx.restore();
      }
    }
  }
  const tip=actor.draw(ctx);
  if(!battle.down)dial(-84,-256,now-battle.flash);
  if(id==='Attack'&&age>100&&age<385){
    const p=(age-100)/285,q=clip((age-109)/81),k=sin(p*PI)**.72;
    const endX=tip.x+(beakX-tip.x)*smooth(q),endY=tip.y+(beakY-tip.y)*smooth(q);
    ray(tip.x-41,tip.y+14,endX,endY,-27,red,k);
    ray(tip.x-36,tip.y+9,endX,endY,-13,shine,k);
    ctx.save();ctx.globalAlpha=k;
    arc(rootX+41,-138,119,-1.8+p*2.3,-1.8+p*2.3+1.25*k,red,5*k);
    arc(rootX+42,-136,123,-1.8+p*2.3,-1.8+p*2.3+1.13*k,shine,1.84*k);
    ctx.restore();star(tip.x,tip.y,k*18);
  }else if(id==='Guard'&&age<430){
    const p=clip((age-42)/388),k=sin(PI*p);
    ctx.save();ctx.translate(-5,-138);ctx.globalAlpha=k;
    for(let j=0;j<3;j++){
      const r=105+14*j+p*14;
      arc(0,0,r,-1.22,1.22,j%2?honey:shine,3-j);
      if(!j)for(let i=0;i<7;i++){
        let f=(i-3)*.4;
        star(cos(f)*r,sin(f)*r,(8+3*sin(i))*k);
      }
    }
    ctx.restore();
  }else if(id==='Seal'){
    burst(97,-154,86,(age-180)/415,'stamp');
    // The enemy's own attack comes back along the same path.
    if(age>=524&&age<=1010){
      const u=clip((age-524)/486),f=sin(u*PI);
      const point=q=>[foeX-43-(foeX-156)*sin(clip(q)*PI),foeY-44*sin(clip(q)*PI)-38*sin(q*tau)];
      const a=point(u),b=point(max(u-.064,0));
      ray(...b,...a,-3,u<.51?'#fee4a3':'#ff402b',1);star(...a,15,shine);
      haze(...a,31,'#ff5c1c',.74);
      if(u>.36&&u<.76)arc(75,-130,68,-1.05,1.05,'#fff1af',2.8*f);
    }
  }else if(id==='Hit'&&age<452){
    burst(43,-157,94,age/452,'stamp');
    if(age<210)ray(foeX-76,foeY,43,-149,-123,'#ffd783',1-age/210);
  }else if(id==='Nightingale')burst(-26,-154,277,(age-130)/937,'bloom');
  else if(id==='Win'){
    burst(-13,-139,186,(age-223)/1013,'bloom');
    const p=clip((age-166)/1100);
    sprite('joy',81,-290-12*p,64,.5,.05,fade(p,.18,1));
  }else if(id==='Cast'||id==='Revive')burst(tip.x,tip.y,87,(age-180)/394,'spark');
  ctx.restore();
}
