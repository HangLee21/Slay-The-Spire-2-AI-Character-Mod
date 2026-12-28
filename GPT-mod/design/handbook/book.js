'use strict';
(()=>{
const byId = k => document.getElementById(k);
const all = (sel,ctx=document)=> Array.from(ctx.querySelectorAll(sel));
const data=JSON.parse(byId('cases').textContent);
const title={R05:'把表拨回去',C17:'再等一会儿',B01:'打击',U15:'隔窗听雨',U25:'把话咽回去',wait:'就此停手'};
const rewardNames={C01:'追问',C03:'抢白',C10:'霜牙',skip:'跳过'};
const state={reward:'C10',goal:'pressure',up:'none',mode:'standard',last:'U25'};
const press=(btn,yes)=>btn.setAttribute('aria-pressed',String(!!yes));
const rate=(a,n)=>(a*100/n).toFixed(1);
const joint=(ids)=>ids.map(k=>'「'+title[k]+'」').join('、');
const stat=(label,n)=>'<span>'+label+'<b>'+n+'</b></span>';
function drawKnot(){
 const row=data.knot.totals.find(r=>r.reward===state.reward), count=row.cases;
 const comp=row.results[state.goal],tot=comp.blind, diff=tot.claw-tot.wing;
 const best=Math.max(tot.claw,tot.wing);
 const bars=[['claw','留爪'],['wing','留翼'],['none','无六瓣结']].map(([key,lbl])=>
  '<div class="bar" data-type="'+key+'"><b>'+lbl+'</b><div class="rail" aria-hidden="true"><i style="width:'+rate(tot[key],count)+'%"></i></div><span>'+tot[key]+' / '+count+'　'+rate(tot[key],count)+'%</span></div>').join('');
 const s=diff===0?(best===0?'这两种收笔都无法达标。':'两种收笔各有 '+best+' 种达标。'):
    (diff>0?'先留爪':'先留翼')+'，比另一种多 '+Math.abs(diff)+' 种达标。';
 const extra=state.goal==='burst'?'这一行不要求防住三击。':(state.reward==='C10'?'霜牙能把每段来袭从 5 降到 3。':(state.reward==='C03'?'抢白接翼结会转意，给敌人 1 层易伤。':state.reward==='C01'?'追问接爪结能多打一段。':'跳过奖励，样本总数变成 504。'));
 byId('odds').innerHTML=bars+'<div class="summary">'+s+'</div><p class="note">'+extra+'</p>';
 byId('peek').textContent='用「'+rewardNames[state.reward]+'」这组。正常先选结，最多有 '+best+' 种情形达标。如果提前知道下一手的五张，再挑收笔，就有 '+comp.adaptive+' 种，多算了 '+(comp.adaptive-best)+' 种。数字只对应这一手，不能当作整局胜率。';
}
function drawSong(){
 const rows=data.rows.filter(r=>r.mode===state.mode&&r.up===state.up);
 const wait=rows.find(r=>r.move==='wait'),hit=rows.find(r=>r.move==='B01'),guard=rows.find(r=>r.move==='C17');
 const label=(r)=>title[r.move]+(state.up===r.move?'＋':'');
 const body=rows.map(r=>{
  const harm=r.won?'击杀':r.lost?'掉 '+r.lost:'无伤';
  const hand=r.won?'—':r.hand+' <small class="plus">（＋'+r.bonus+'）</small>';
  return '<tr><td>'+label(r)+'</td><td>'+r.damage+'</td><td>'+r.block+'</td><td class="'+(r.won?'win':r.lost?'hurt':'')+'">'+harm+'</td><td>'+hand+'</td></tr>';
 }).join('');
 let note;
 if(wait.won)note='雨声就能收掉发条鸟。补打击也会赢，赢了就没有下一手。';
 else if(hit.won)note='补打击正好收掉发条鸟。停在两刻，就差 1 点伤害。';
 else if(guard.lost<wait.lost)note='20 挡还差一点。只有把「再等一会儿」打出去，才能一滴血也不掉。';
 else if(state.up==='C17')note='停手预存 6 抽，但手牌最多 10 张。那一张溢出的牌，算收益时得扣掉。';
 else if(wait.damage>hit.damage)note='停手多听一次雨，还比补打击多打 '+(wait.damage-hit.damage)+' 点。';
 else note='把打击补出去，多打 '+(hit.damage-wait.damage)+' 点。收手的话，下回合多拿 '+(wait.hand-hit.hand)+' 张牌。';
 byId('songresult').innerHTML='<p class="note">夜莺刚唱完，鸟还剩 '+wait.remaining+' 血。下手牌括号里是预存的额外抽牌。</p>'+
  '<table class="results" aria-label="这三种打算的比较"><thead><tr><th scope="col">最后一费</th><th scope="col">总伤</th><th scope="col">总挡</th><th scope="col">结果</th><th scope="col">下手牌</th></tr></thead><tbody>'+body+'</tbody></table><div class="summary">'+note+'</div>';
}
let order=['U15','C17','U25'];
function drawOrder(){
 order=order.filter(k=>k!==state.last).concat(state.last);
 const r=data.permutations.find(x=>x.order.join()===order.join());
 const cards=order.map((k,i)=>'<div class="score '+(i<2?'hot':'')+'"><em>'+(i<2?'唱 '+(i?'②':'①'):'第三张')+'</em><b>'+title[k]+'</b><small>'+(i<2?'唱过再等候':'只在收手响')+'</small></div>').join('');
 byId('orderresult').innerHTML='<div class="order">'+cards+'</div><p class="note">钟响后已打 '+r.songDamage+'，预存抽牌 '+r.songDraw+'、能量 '+r.songEnergy+'。</p><div class="factline">'+stat('收手共打',r.damage)+stat('下回合手牌',r.hand)+stat('下回合能量',r.energy)+'</div>';
}
byId('swap').addEventListener('click',()=>{[order[0],order[1]]=[order[1],order[0]];drawOrder()});
for(const group of all('[data-group]')){
 const field=group.dataset.group;
 const buttons=all('button[value]',group);
 for(const btn of buttons)btn.addEventListener('click',()=>{
    state[field]=btn.value;
    buttons.forEach(b=>press(b,b===btn));
    if(field==='last')drawOrder();else if(field==='reward'||field==='goal')drawKnot();else drawSong();
 });
}
const choir=all('#choir button');
let lifting=null;
function sing(key){
 const row=data.auditions.find(r=>r.move===key);
 const heard=row?row.heard:['U15','C17'];
 for(const b of choir){
  const i=heard.indexOf(b.value),held=b.value===key;
  press(b,held);
  b.classList.toggle('on',i>=0);
  b.querySelector('em').textContent=held?'赴约离手':i>=0?(i?'唱 ②':'唱 ①'):b.value==='R05'?'无等候':'本次不唱';
 }
 byId('audition').innerHTML=row?
  '<div class="summary">「'+title[key]+'」离手。唱到'+joint(heard)+'。</div><div class="factline">'+stat('伤害',row.damage)+stat('格挡',row.block)+stat('剩余能量',row.energy)+stat('表针',row.tick+' 刻')+'</div><p class="note">为下一回合预存抽牌 '+row.nextDraw+'、能量 '+row.nextEnergy+'。</p>':
  '<div class="summary">现在亮着'+joint(heard)+'。让其中一张赴约，看看第三张。</div>';
}
for(const b of choir)b.onclick=()=>{lifting=b.value===lifting?null:b.value;sing(lifting)};
const printArea=byId('prints'),paint=all('button',printArea),chosen=new Set();
const cuts={C1:'大小姐 · 打击',D1:'留白 · 打击',C2:'大小姐 · 防御',D2:'留白 · 防御'};
const show=byId('reveal'),amplify=byId('enlarge'),msg=byId('artmsg');
for (const b of paint){
 b.dataset.description=b.getAttribute('aria-label').slice(1);
 b.onclick=()=>{
  if (chosen.has(b))chosen.delete(b);
  else if(chosen.size===2){msg.textContent='已有两张。先点一下已选中的牌，就能换一张。';return}
  else chosen.add(b);
  press(b,chosen.has(b));
  msg.textContent='已选 '+chosen.size+' 张。'+(chosen.size===2?'可以揭晓了。':'');
  show.disabled=chosen.size!==2;
 };
}
show.onclick=()=>{
 const ok=Array.from(chosen).every(b=>b.value.endsWith('2'));
 for(const b of paint){
   const card=cuts[b.value];
   b.disabled=true;
   b.querySelector('span').textContent=card;
   b.setAttribute('aria-label',card+b.dataset.description);
 }
 show.disabled=true;
 msg.textContent=(ok?'两张都认对了。':'防御是张开的翼和打开的扇。')+'拳头、扇尖都沿斜线往前。翼和扇缘都护出一道弧。';
};
byId('reshuffle').onclick=()=>{
 const old=all('button',printArea),list=old.slice();
 do{
  for(let i=list.length-1;i>0;i--){const n=Math.floor(Math.random()*(i+1));[list[i],list[n]]=[list[n],list[i]]}
 }while(list.every((b,i)=>b===old[i]));
 chosen.clear();
 list.forEach((b,i)=>{
   const letter='甲乙丙丁'[i];b.disabled=false;press(b,false);b.setAttribute('aria-label',letter+b.dataset.description);
   b.querySelector('span').textContent=letter;printArea.appendChild(b);
 });
 msg.textContent='顺序已换。请再选两张。';show.disabled=true;
 if(printArea.classList.contains('large'))amplify.click();
 printArea.scrollIntoView({block:'nearest'});
};
amplify.onclick=()=>{
 const big=printArea.classList.toggle('large');
 press(amplify,big);amplify.textContent=big?'缩回手牌':'放大四张';
 if(big)byId('art').scrollIntoView({block:'start'});
};
const fields=all('#pad input'),save=byId('save'),selectText=byId('copy'),area=byId('excerpt');
function slip(){
 return ['试牌便笺',''].concat(fields.map(f=>f.parentElement.firstChild.textContent+'　'+(f.value.trim()||'＿＿＿＿'))).join('\r\n')+'\r\n';
}
function updatePad(){
 const filled=fields.some(f=>f.value.trim().length);
 save.disabled=selectText.disabled=!filled;area.hidden=true;
 byId('padmsg').textContent='这张便笺只留在当前页。关页或刷新前，下载或复制一份。';
}
for(const f of fields)f.addEventListener('input',updatePad);
selectText.onclick=()=>{
 area.value=slip();area.hidden=false;area.focus();area.select();
 byId('padmsg').textContent='文字已选中。按 Ctrl+C 或用系统的复制菜单带走它。';
};
save.onclick=()=>{
 const url=URL.createObjectURL(new Blob(['\ufeff',slip()],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='试牌便笺.txt';document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),8000);
 byId('padmsg').textContent='已发起下载。若浏览器没保存，选择「选取全文」后复制即可。';
};
const video=byId('tide').querySelector('video'),slices=all('.slices button');
const legend=['先找她的指尖，看金线带着纸船落水。','三次命中穿过同一个太阳。','水柱分流，木桶只有一个。','尾巴扫过，浪峰还在往上走。','门朝两边打开，桥下亮起来。'];
let chosenFrame=null;
const standby='潮生 · 13 秒无声演示。点牌名停在关键帧，用播放键继续。木桩与出牌次序仅供离线排练。';
function goFrame(){
 if(chosenFrame===null||video.readyState<1)return;
 video.pause();video.currentTime=(+slices[chosenFrame].value+.1)/60;
}
function markFrame(i){
 chosenFrame=i;
 slices.forEach((b,j)=>press(b,j===i));
 byId('moment').textContent=(i===null?standby:slices[i].textContent+'　'+(+slices[i].value/60).toFixed(2)+' 秒 · '+legend[i]);
}
slices.forEach((b,i)=>b.onclick=()=>{
 video.pause();markFrame(i);
 if(video.readyState<1){video.preload='auto';video.load()}else goFrame();
});
video.addEventListener('loadedmetadata',goFrame);
video.addEventListener('play',()=>markFrame(null));
video.addEventListener('seeking',()=>{
 if(chosenFrame!==null&&Math.abs(+slices[chosenFrame].value/60-video.currentTime)>.04)markFrame(null);
});
video.addEventListener('error',()=>byId('moment').textContent='浏览器无法解码这段短片。可用工程里的 MP4 文件播放。');
const sections=all('main section'),nav=all('.track a[href^="#s"]'),strip=document.querySelector('.track');
let active=-2,ticking=false;
function updatePage(){
 ticking=false;
 const root=document.documentElement,room=root.scrollHeight-innerHeight;
 byId('progress').style.transform='scaleX('+(room?Math.max(0,Math.min(1,window.scrollY/room)):0)+')';
 let index=-1;
 sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<=Math.min(innerHeight*.25,170))index=i});
 if(index===active)return;
 active=index;
 nav.forEach((a,i)=>i===index?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
 if(index<0){strip.scrollLeft=0;return}
 const link=nav[index];
 if(strip.scrollWidth>strip.clientWidth)strip.scrollLeft=(link.offsetLeft-strip.offsetLeft)-(strip.clientWidth-link.offsetWidth)/2;
}
function schedule(){if(!ticking){requestAnimationFrame(updatePage);ticking=true}}
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',()=>{active=-2;schedule()});
window.addEventListener('load',schedule);
drawKnot();drawSong();drawOrder();sing(null);updatePad();
document.documentElement.classList.add('ready');
updatePage();
})();
