'use strict';
(() => {
const $=id=>document.getElementById(id);
const data=JSON.parse($('ink').textContent);
$('ink').remove();
const clips=data.clips;
const actions={
  Combo:['连击','探爪接扫尾','先递爪尖，等你一低头，尾巴悄悄跟了过来。',[[188,'探爪'],[460,'扫尾']]],
  Attack:['探爪','喔，碰到了','先往后坐一点，蹬地。袖子还没落下来，爪尖已经够到你了。',[[105,'蹬地'],[188,'触掌']]],
  Tail:['扫尾','身后那一弯','看尾尖。她转身的时候先把它藏好，接着一口气甩出去。',[[128,'转身'],[213,'扫过']]],
  Guard:['拢翼','偷偷看一眼','两翼从肩头抱到身前。挨上那一下时，整个人往后滑了一点。',[[87,'合翼'],[198,'抵住']]],
  Cast:['施法','从袖口起风','闭眼、合袖，翅膀忽然打开。等两脚落地，风已经吹远了。',[[55,'蓄势'],[172,'展翅']]],
  PowerUp:['蓄力','把风留下','施法和蓄力共用这组姿势。看她展翅后再往上提的那半拍。',[[172,'展翅'],[228,'腾空']]],
  Hit:['受击','哎哟','挨打的第一反应是往后缩。稳住了，才想起把翅膀拢回来。',[[84,'后仰'],[202,'收翼']]],
  Dead:['跌坐','容我歇一会儿','她坐在尾巴边上，暂时不想起来。关掉循环就会停在这里。',[[315,'跌坐'],[485,'坐稳']]],
  Revive:['复起','再试一次','接着跌坐的姿势起身。脚下蓄力，翼尖张开，像是顺手把尘土也掸掉了。',[[245,'蓄力'],[342,'跃起']]],
  Win:['欢呼','出发，去海边','先跳起来再说。等她又把眼睛睁开，就该想想下一个目的地了。',[[272,'最高点'],[805,'眨眼']]],
  Idle:['待机','等你出牌','你想得久一点也没关系。给她一点时间，看眨眼的间隔。',[[1950,'眨眼'],[4550,'又一次']]],
  Relaxed:['放松','慢慢来','没有敌人的时候，眼睛就多闭一小会儿。',[[2170,'闭眼'],[2410,'睁眼']]]
};
const labels={ready:'站稳',blink:'眨眼',poise:'蓄力',spring:'跃起',palm:'触掌',follow:'收爪',recover:'回撤',
  tuck:'收翼',cover:'合翼',brace:'抵住',coil:'蓄尾',whip:'转身',sweep:'扫尾',settle:'收尾',focus:'凝神',
  bloom:'展翅',hurt:'受击',down:'跌坐'};
const hero=$('view'),ctx=hero.getContext('2d',{alpha:false});
const plate=document.createElement('canvas');plate.width=hero.width;plate.height=hero.height;
const stage=plate.getContext('2d',{alpha:false});
const W=780,H=390,baseX=316,floor=335;
const pictures={};
let action='Combo',clip=clips.Combo,at=188,page=-1,run=false,initial=true,raf=0,elapsed=0,start=0,lens=null;
const fmt=(n,count=2)=>String(n).padStart(count,'0');
const frameAt=t=>clip.frames.findLastIndex(f=>f[0]<=t);
const nameOf=i=>clip.frames[i][1];
const vec=t=>clip.ticks[t].map(v=>v/1000);
const isMobile=()=>hero.clientWidth<600;

function drawPose(stage,t,alpha){
  const k=nameOf(frameAt(t)),im=pictures[k],[cx,cy,s]=data.drawings[k];
  const [x,y]=vec(t);
  stage.globalAlpha=alpha;
  stage.drawImage(im,baseX+x-cx*s,floor+y-cy*s,im.width*s,im.height*s);
  stage.globalAlpha=1;
}
function compose(stage){
  stage.imageSmoothingQuality='high';
  const bg=$('back').value;
  if(bg==='court')stage.drawImage(pictures.courtyard,0,0,W,H);
  else{stage.fillStyle='#f3edf5';stage.fillRect(0,0,W,H)}
  const [x,y,sx,sy]=vec(at),[sw,sh,colors]=data.shadow;
  stage.save();
  stage.translate(baseX+sx,floor+sy);stage.scale(sw*.5,sh*.5);
  const shade=stage.createRadialGradient(0,0,0,0,0,1);
  for(const [radius,color] of colors)shade.addColorStop(radius,color);
  stage.fillStyle=shade;stage.fillRect(-1,-1,2,2);stage.restore();
  if($('ghost').checked){
    if(page>0)drawPose(stage,clip.frames[page-1][0],.24);
    if(page+1<clip.frames.length)drawPose(stage,clip.frames[page+1][0],.22)
  }
  if(bg==='shape'){
    const im=pictures[nameOf(page)],[cx,cy,s]=data.drawings[nameOf(page)];
    stage.drawImage(pictures[nameOf(page)+'-shape'],baseX+x-cx*s,floor+y-cy*s,im.width*s,im.height*s)
  }else drawPose(stage,at,1);
  if($('ground').checked){
    const [bx,by,bw,bh]=data.bounds;
    stage.save();
    stage.strokeStyle=bg==='court'?'#fff8d2':'#643e7c';
    stage.lineWidth=1.6;
    stage.setLineDash([6,5]);stage.beginPath();stage.moveTo(0,floor);stage.lineTo(W,floor);stage.stroke();
    stage.globalAlpha=.85;stage.strokeRect(baseX+bx,floor+by,bw,bh);
    stage.globalAlpha=1;stage.setLineDash([]);
    stage.beginPath();stage.moveTo(baseX+x,floor);stage.lineTo(baseX+x,floor+y);
    stage.stroke();stage.beginPath();stage.arc(baseX+x,floor+y,4.3,0,Math.PI*2);stage.fillStyle='#ffbe5e';stage.fill();
    stage.strokeStyle='#442143';stage.stroke();stage.restore();
  }
}

function paint(){
  stage.setTransform(plate.width/W,0,0,plate.height/H,0,0);
  compose(stage);
  enlarge();
}

function enlarge(){
  ctx.drawImage(plate,0,0);
  if(!$('lens').checked)return;
  const [ax,ay]=vec(at);
  const [dx,dy]=({palm:[134,179],sweep:[140,99],ready:[-4,213],blink:[-4,213],bloom:[10,202]})[nameOf(page)]||[12,153];
  const point=lens||[(baseX+ax+dx)/W,(floor+ay-dy)/H];
  const px=hero.width*point[0],py=hero.height*point[1];
  const radius=isMobile()?280:185;
  const X=Math.max(radius+5,Math.min(hero.width-radius-5,px)),Y=Math.max(radius+5,Math.min(hero.height-radius-5,py));
  ctx.save();ctx.beginPath();ctx.arc(X,Y,radius,0,Math.PI*2);ctx.clip();
  const zoom=2.7;
  ctx.fillStyle='#f3edf5';ctx.fillRect(X-radius,Y-radius,2*radius,2*radius);
  // Paint from source textures inside the lens to avoid magnifying a downsampled canvas.
  ctx.setTransform(plate.width/W*zoom,0,0,plate.height/H*zoom,X-px*zoom,Y-py*zoom);
  compose(ctx);
  ctx.restore();ctx.strokeStyle='#fff6e8';ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle='#653866';ctx.lineWidth=1.8;ctx.stroke();
}

function setTime(t){
  at=Math.min(clip.ticks.length-1,Math.max(0,Math.floor(t)));
  const i=frameAt(at);
  $('scrub').value=at;$('scrub').setAttribute('aria-valuetext',at+' 毫秒，'+labels[nameOf(i)]);
  $('dots').style.setProperty('--fill',(100*at/(clip.ticks.length-1))+'%');
  $('stamp').textContent=fmt(at,3);
  if(page!==i){
    page=i;
    for(const [j,b] of Array.from($('frames').children).entries())b.setAttribute('aria-pressed',String(j===page));
    $('which').textContent=fmt(i+1)+' ／ '+fmt(clip.frames.length);
    $('state').textContent=fmt(i+1)+'  ·  '+labels[nameOf(page)];
    hero.setAttribute('aria-label',actions[action][1]+'，'+labels[nameOf(page)]+'姿势');
  }
  paint();
}
function buttonStatus(){
  const label=run?'暂停':'播放';
  $('play').setAttribute('aria-label',label);
  $('play').title=label+'（空格）';
  $('play').querySelector('path').setAttribute('d',run?'M6 5H9V19H6Z M15 5H18V19H15Z':'M7 4L20 12 7 20Z');
}
function pause(){
  cancelAnimationFrame(raf);
  run=false;
  buttonStatus();
}
function tick(now){
  if(!run)return;
  elapsed+=Math.max(0,now-start)*Number($('rate').value);
  start=now;
  if(elapsed>=clip.ticks.length){
    if(!$('loop').checked){setTime(clip.ticks.length-1);pause();return}
    const wait=['Idle','Relaxed'].includes(action)?0:400*Number($('rate').value);
    if(elapsed>=clip.ticks.length+wait)elapsed%=clip.ticks.length+wait;
  }
  if(at!==Math.floor(Math.min(elapsed,clip.ticks.length-1)))setTime(elapsed);
  raf=requestAnimationFrame(tick)
}
function toggle(){
  if(run){pause();return}
  if(initial||at>=clip.ticks.length-1)setTime(0);
  initial=false;run=true;buttonStatus();
  elapsed=at;start=performance.now();raf=requestAnimationFrame(tick);
}
function jump(t){
  pause();initial=false;setTime(t)
}
function move(dir){
  const i=(page+dir+clip.frames.length)%clip.frames.length;
  jump(clip.frames[i][0])
}
function button(holder,label,fn){
  const b=document.createElement('button');
  b.type='button';b.textContent=label;b.onclick=fn;holder.append(b);return b;
}
function select(key,ms){
  pause();initial=ms==null;
  action=key;clip=clips[action];page=-1;lens=null;
  const [,title,desc,marks]=actions[key];
  const n=Object.keys(actions).indexOf(action)+1;
  $('number').textContent=fmt(n)+' ／ 12';
  $('total').textContent=clip.frames.length+' 幅　·　'+clip.ticks.length+' 毫秒';
  $('caption').textContent=title;$('lead').textContent=desc;
  $('marks').replaceChildren();$('mobile').value=key;
  for(const [t,caption] of marks)button($('marks'),caption+'  '+t+' ms',()=>jump(t));
  for(const b of $('actions').children)b.setAttribute('aria-pressed',String(b.dataset.id===action));
  const strip=$('frames');strip.replaceChildren();strip.style.setProperty('--count',clip.frames.length);
  const limit=clip.ticks.length-1;
  $('scrub').max=limit;
  $('duration').textContent=clip.ticks.length+' ms';
  $('dots').replaceChildren();
  for(const [ms,k] of clip.frames){
    const dot=document.createElement('i');dot.style.left=(100*ms/limit)+'%';
    if(marks.some(m=>m[0]===ms))dot.className='anchor';
    $('dots').append(dot);
    const b=button(strip,'',()=>jump(ms));
    b.setAttribute('aria-label',labels[k]+' '+ms+' 毫秒');b.title=labels[k]+'　'+ms+' ms';
    const cell=document.createElement('canvas'),text=document.createElement('span');
    cell.width=cell.height=260;text.textContent=ms+' ms';
    const brush=cell.getContext('2d');brush.imageSmoothingQuality='high';brush.drawImage(pictures[k],0,0,260,260);
    b.append(cell,text)
  }
  setTime(ms==null?marks[0][0]:ms)
}
function metadata(){
  const list=[['版本','Godot '+data.godot],['采样',data.samples.toLocaleString('zh-CN')+' 次  ·  '+data.keyframes+' 次用图'],['PCK 摘要',data.pck],['动作摘要',data.source]];
  for(const [a,b] of list){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=a;dd.textContent=b;$('meta').append(dt,dd)
  }
}
async function startBook(){
  const host=document.querySelector('main');
  host.inert=true;
  for(const [key,source] of Object.entries(data.pictures)){
    $('state').textContent='翻开画册　'+(Object.keys(pictures).filter(k=>!k.includes('-')).length+1)+' / 19';
    const im=new Image();
    im.decoding='async';im.src=source;
    await im.decode();pictures[key]=im;
    if(key!=='courtyard'){
      const shape=document.createElement('canvas');
      shape.width=shape.height=628;
      const c=shape.getContext('2d');
      c.imageSmoothingQuality='high';c.drawImage(im,0,0,628,628);
      c.globalCompositeOperation='source-in';c.fillStyle='#402d54';c.fillRect(0,0,628,628);
      pictures[key+'-shape']=shape;
    }
  }
  for(const [key,[label]] of Object.entries(actions)){
    const b=button($('actions'),label,()=>select(key));
    const number=document.createElement('small');
    number.textContent=fmt($('actions').children.length);
    b.prepend(number);b.dataset.id=key;
    const opt=new Option(label,key);$('mobile').add(opt)
  }
  $('mobile').onchange=e=>select(e.target.value);
  $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('play').onclick=toggle;
  $('scrub').oninput=e=>jump(Number(e.currentTarget.value));
  for(const id of ['ghost','ground','back'])$(id).onchange=paint;
  $('lens').onchange=()=>{hero.classList.toggle('lens',$('lens').checked);lens=null;enlarge()};
  const point=e=>{
    if(!$('lens').checked)return;
    const r=hero.getBoundingClientRect();
    lens=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
    enlarge()
  };
  hero.onpointerdown=point;hero.onpointermove=point;
  hero.onpointerleave=e=>{if(e.pointerType!=='touch'){lens=null;enlarge()}};
  $('source').onclick=()=>{pause();$('about').showModal()};
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||$('about').open||e.target.tagName==='SELECT')return;
    if(e.code==='Space'&&!e.repeat&&!(e.target.type==='checkbox'||(e.target.tagName==='BUTTON'&&e.target.id!=='play'&&e.target.matches(':focus-visible')))){e.preventDefault();toggle()}
    if(e.target===$('scrub'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();move(e.key==='ArrowLeft'?-1:1);
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('resize',enlarge);
  metadata();
  const link=location.hash.match(/^#([A-Za-z]+)(?:-(\d{1,5}))?$/);
  if(link&&Object.prototype.hasOwnProperty.call(actions,link[1]))select(link[1],link[2]?Number(link[2]):null);
  else select('Combo');
  host.inert=false;host.setAttribute('aria-busy','false');
}
startBook().catch(e=>{$('state').textContent='画册未能载入，请检查文件是否完整。';console.error(e)});
})();
