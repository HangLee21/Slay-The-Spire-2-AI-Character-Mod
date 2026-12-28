(()=>{
'use strict';
const desk=InkDesk,$=id=>document.getElementById(id);
const scenes={high:desk.scenes.high,...desk.scenes},scene=$('scenario'),old=$('old'),value=$('value'),night=$('night');
const names={base:'无形态',silk:'上版收束',breath:'双结吐息'};
const decks={slow:'30 张偏防守',mixed:'18 张混合',thick:'36 张混合',light:'12 张低费',expensive:'12 张偏高费',basic:'10 张基础'};
const quote=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let history=[],ended=false;
const cache=new Map();
function picture(img,id){if(img.dataset.key===id)return;img.dataset.key=id;img.src=ART[id];}
picture($('brand'),'knot');picture($('claw').querySelector('img'),'claw');picture($('wing').querySelector('img'),'wing');
picture($('portrait'),'R26');
for(const [key,def] of Object.entries(scenes))scene.add(new Option(def.name,key));
const initial=location.hash.slice(1); scene.value=Object.hasOwn(scenes,initial)?initial:'high';
function start(){
  const def=scenes[scene.value];old.value=def.k;night.checked=false;
  $('hint').textContent=def.prompt;$('relic').textContent=def.twin?'双生龙结':'六瓣结';
  $('pathA').textContent=def.a.slice(0,2).map(desk.name).join(' → ')+(def.a.length>2?' …':'');
  $('pathB').textContent=scene.value==='reverse'?'反过来打':scene.value==='high'?'先打贴地':'另一种顺序';
  reset();
}
function reset(){history=[];ended=false;
 const seq=desk.route(scene.value,old.value||null,'a');
 $('pathA').textContent=seq.slice(0,2).map(desk.name).join(' → ')+(seq.length>2?' …':'');
 const def=scenes[scene.value];if(scene.value==='high')$('pathA').textContent='贴地放最后';$('hint').textContent=old.value===def.k?def.prompt:'已更换上回合的结。每次先解旧结，再按这张牌的牌文系新结。点重来保持当前起手。';
 redraw()}
function fight(seq=history){return desk.simulate(scene.value,old.value||null,+value.value,seq,night.checked)}
function apply(seq){
  const trials=fight(seq),l=trials.breath;
  if(l.blocked){$('event').textContent=l.blocked;return}
  history=seq;ended=false;paint(trials)
}
function play(id){if(!ended)apply([...history,id])}
function undo(){if(ended)ended=false;else history.pop();redraw()}
function redraw(){paint(fight())}
function paint(trials){
  const l=trials.breath,v=l.v,next=v.knot;
  $('energy').textContent=v.energy;
  $('current').textContent=ended?'本轮已收笔':next?next+'结待解':'空结待系';
  for(const [key,mark] of [['claw','爪'],['wing','翼']]){
    const node=$(key),on=l.lit.includes(mark);
    node.classList.toggle('lit',on);node.querySelector('small').textContent=on?'已亮 · '+l.damageBySeal[mark]+' 伤':'未亮';
  }
  $('amount').textContent=(ended?'龙息造成 ':'预计龙息 ')+l.blast+' 伤';
  $('end').textContent=ended?'再试一手':'收笔';
  $('undo').disabled=!ended&&!history.length;
  const hand=$('hand');hand.replaceChildren();
  for(const [i,c] of v.hand.entries()){
    const b=document.createElement('button');b.className='card';
    let tag='系结';
    const ok=next&&!l.lit.includes(next);
    if(next)tag=(c.type==='攻击'?'爪':'翼')===next?'续写':'转意';
    const extra=!ok?next?' · 已亮':'':tag==='转意'?' · 抽 1':next==='爪'?' · 尾击 4':' · 挡 4';
    const breath=ok&&+value.value<0?'<span class="price">吐息 +'+c.cost*6+'</span>':'';
    b.disabled=ended||!c.playable;
    b.innerHTML='<span class="picture"><img alt=""><em>'+c.cost+'</em><i>'+(i+1)+'</i></span><strong>'+quote(c.name)+'</strong>'+breath+'<small>'+tag+extra+'</small><div>'+quote(c.text)+'</div>';
    picture(b.querySelector('img'),c.id);
    b.setAttribute('aria-label','打出'+c.name+'，'+c.cost+'费，'+tag+extra+(ok&&+value.value<0?'，吐息加'+c.cost*6:''));
    b.onclick=()=>play(c.id);hand.append(b);
  }
  if(!v.hand.length)hand.textContent='手牌已打完，可以收笔。';
  const seq=l.notes.map(x=>x.c).join(' → ');
  $('sequence').textContent=seq?seq+(ended?' → 收笔':''):'可以点选手牌，也可以直接试上方两种顺序。';
  const last=l.notes.at(-1);
  let text='爪、翼各亮一次。奖励看解开的旧结，刚系的新结要等下一张牌来解。';
  if(last)text=last.k?(last.k+'结'+last.kind+(last.lit?'，点亮'+last.k+'。':'，这边已经亮过，本次只触发相关牌文。')+' 新系'+last.next+'结。'):'空结起手，只系'+last.next+'结。';
  if(ended)text='收笔时对木偶造成 '+l.blast+' 点龙息伤害，本轮合计 '+l.final+' 伤、'+v.block+' 挡。'+(v.finish?'下回合有'+v.finish+'结、'+l.nextHand+'张手牌。':'');
  $('event').textContent=text;
  const body=$('instant').querySelector('tbody');
  body.innerHTML=desk.modes.map(m=>{
    const t=trials[m];
    return '<tr class="'+(m==='breath'?'focus':'')+'"><th>'+names[m]+'</th>'+(t.blocked?'<td colspan="7">'+quote(t.blocked)+'</td>':[t.v.total.damage,t.v.block,t.draw,t.v.opened,t.blast,t.final,t.nextHand].map(x=>'<td>'+x+'</td>').join(''))+'</tr>';
  }).join('');
  $('tldr').textContent=ended?'已结算。点撤回可以改最后一手。':'最后三列预演现在收笔的结果。上版收束是上一次的离线方案，手牌跟随双结吐息。';
  if(scene.value==='high'&&history.length===3&&history.includes('C19')&&history.includes('C16')&&history.includes('B04'))$('tldr').textContent=(history.at(-1)==='C19'?'伏山收笔，下回合多抽 1 张。':'伏山没有收笔，下回合正常抽牌。')+(+value.value<0?'这轮翼结记下 '+(l.damageBySeal['翼']||0)+' 伤，爪结记下 '+(l.damageBySeal['爪']||0)+' 伤。':'当前只看点亮几种结，花费不会改变吐息。');
}
function number(n){return n.toFixed(2)}
function metrics(){
 const pack=RECORD[value.value],perk=$('buff').value,what=$('metric').value;
 const selected=perk?['mixed','light']:['slow','mixed','thick','light','expensive','basic'];
 const variable=+value.value<0;
 const pick=row=>what==='life'?-row.h:row[what];
 $('report').querySelector('tbody').innerHTML=selected.map(k=>{
  const t=pack.table[k+perk],a=pick(t.silk.gain),b=pick(t.breath.gain),d=b-a;
  return '<tr><th>'+decks[k]+'</th><td>'+number(a)+'</td><td>'+number(b)+'</td><td>'+(d>0?'+':'')+number(d)+'</td></tr>';
 }).join('');
 $('memo').textContent=perk?'双生和长夜只对混合、低费两组做了额外测试。此处是相同遗物和能力下的差值。':'除了六瓣结，没有预置其他遗物和能力。上方的虚无升级只影响没能打出的那一轮。';
 $('decklist').innerHTML=selected.map(k=>'<p><b>'+decks[k]+'</b>　'+pack.decks[k].split(' ').map(desk.name).join('、')+'</p>').join('');
 $('effect').textContent=variable?'收笔时，点亮银结每花费 1 点能量，就对所有敌人造成 6 点伤害。':'收笔时，每种亮起的结对所有敌人造成 '+value.value+' 点伤害。';
 $('rate').textContent=variable?'按实际花费，每费 6 伤':'每种结 '+value.value+' 伤';
 $('swap').value=value.value;
 natural();
}
$('isolate').querySelector('tbody').innerHTML=[['mixed','18 张混合'],['mixed2','36 张混合 · 原配比翻倍'],['light','12 张低费'],['light3','36 张低费 · 原配比三倍'],['light-cost','12 张低费 · 仅把贴地和抢白改为 1 费']].map(([k,n])=>{
 const t=SPLIT[k].delta;
 return '<tr><th>'+n+'</th><td>'+number(t.damage)+'</td><td>'+number(t.draws)+'</td><td>'+number(t.opened)+'</td></tr>';
}).join('');
function natural(){
 const idx=+$('round').value-1;
 const fmt=x=>(x>0?'+':'')+x.toFixed(1);
 const line=(k,row)=>'<tr><th>'+decks[k]+'</th>'+row.map(a=>'<td>'+a+'</td>').join('')+'</tr>';
 const keys=['slow','mixed','thick','light'];
 $('shuffled').querySelector('tbody').innerHTML=keys.map(k=>{
   const cur=NAT.table[k],t=cur.breath.turns[idx],silk=cur.silk.turns[idx],cost=POL.table.free[k].paid[idx];
   return line(k,[t.cast+'/256',fmt(silk.d),fmt(t.d),fmt(t.d+t.breath/2),fmt(cost),fmt(t.h)]);
 }).join('');
 $('tendency').querySelector('tbody').innerHTML=keys.map(k=>{
  const free=POL.table.free[k],paid=POL.table.priority[k];
  return line(k,[fmt(free.breath[idx]),fmt(free.paid[idx]),fmt(paid.breath[idx]),fmt(paid.paid[idx])]);
 }).join('');
 $('round').setAttribute('aria-valuetext','第 '+(idx+1)+' 回合');
 $('rlabel').textContent='截至第 '+(idx+1)+' 回合';
}
$('round').oninput=natural;
$('swap').onchange=()=>{value.value=$('swap').value;metrics();redraw()};
scene.onchange=start;old.onchange=reset;night.onchange=reset;value.onchange=()=>{metrics();redraw()};
$('pathA').onclick=()=>apply(desk.route(scene.value,old.value||null,'a'));$('pathB').onclick=()=>apply(desk.route(scene.value,old.value||null,'b'));
$('undo').onclick=undo;$('new').onclick=reset;
$('end').onclick=()=>{if(ended)return reset();ended=true;redraw()};
$('buff').onchange=$('metric').onchange=metrics;
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest('input,select'))return;
 if(e.key.toLowerCase()==='z')undo();
 else if(/^[1-9]$/.test(e.key))$('hand').children[+e.key-1]?.click();
});
start();metrics();
})();
