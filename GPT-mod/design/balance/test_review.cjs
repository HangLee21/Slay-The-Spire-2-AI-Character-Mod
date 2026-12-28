'use strict';
// Run the built script without a browser. By default build in memory so the
// review can be tested before publishing, or supply an HTML file to check.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'), vm=require('node:vm');
const html=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):
  execFileSync('python',['-B','-c','from build import build; import sys; sys.stdout.buffer.write(build().encode())'],
    {cwd:__dirname,encoding:'utf8'});
const cards=require('../data/cards.json'), drills=require('../data/drills.json');
require('../training/engine.js');
require('../training/lead_in.js');
const E=globalThis.LiuEngine;
const nodes=new Map(), steppers=[], leads=[];
const el=key=>{
  if(!nodes.has(key))nodes.set(key,{
    value:'',textContent:'',innerHTML:'',dataset:{},checked:false,hidden:false,
    addEventListener(event,callback){this['on'+event]=callback},
    setAttribute(k,v){this[k]=v},
    querySelector(){return null},
    querySelectorAll(s){return s==='[data-lead]'?leads:[]}
  });
  return nodes.get(key);
};
for(const m of html.matchAll(/<(input|button|div|script) ([^>]+)>/g)){
  const get=k=>m[2].match(new RegExp('(?:^| )'+k+'="([^"]*)"'))?.[1];
  const node=el(get('id')?'#'+get('id'):m.index);
  node.value=get('value')||'';
  node.max=get('max');
  node.hidden=/\bhidden\b/.test(m[2]);
  node.checked=/\bchecked\b/.test(m[2]);
  if(get('data-field')){
    node.dataset={field:get('data-field'),d:get('data-d')};
    steppers.push(node);
  }
  if(get('data-lead')){node.dataset.lead=get('data-lead');leads.push(node)}
  if(m[1]==='script')node.textContent=html.slice(m.index+m[0].length).split('</script>')[0];
}
el('#whichDeck').value='D4';el('#whichGoal').value='burst';
const document={querySelector:el,querySelectorAll:s=>s==='button[data-field]'?steppers:
  s==='.count input'?['#opened','#later','#upgrade','#upgradeLater'].map(el):[]};
const location={hash:''};
vm.runInNewContext(html.match(/<script>(.*?)<\/script>/s)[1],{document,location,window:{addEventListener(){}},
  history:{replaceState(_a,_b,hash){location.hash=hash}},URLSearchParams});
const set=(selector,value)=>{
  const control=el(selector);
  if(typeof value==='boolean')control.checked=value;
  else control.value=String(value);
  control.onchange();
};
const output=()=>({hit:Number(el('#damage').textContent),block:Number(el('#guard').textContent)});
assert.match(el('#paper').innerHTML,/v0\.3\.3　现行牌文/);
assert.match(el('#paper').innerHTML,/v0\.3\.0–v0\.3\.2　旧版形态/);
assert.match(el('#total').textContent,/找到 93 张/);
assert.equal(steppers.length,4);
assert.equal(leads.length,2);
assert.deepEqual(output(),{hit:9,block:6});
assert.ok(el('#second').hidden);
el('#stack').onclick();
assert.deepEqual(output(),{hit:13,block:9});
steppers.find(b=>b.dataset.field==='later'&&b.dataset.d==='1').onclick();
assert.deepEqual(output(),{hit:17,block:12});
set('#later',99);
assert.equal(el('#later').value,'2');
set('#opened',-1);
assert.equal(el('#later').value,'0');
assert.deepEqual(output(),{hit:7,block:5});
el('#stack').onclick();
assert.deepEqual(output(),{hit:3,block:2});

function play(s,id){
  if(id==='end')return E.step(s,{type:'end'});
  const card=E.view(s).hand.find(c=>c.id===id&&c.playable);
  assert.ok(card,id+' not in hand on turn '+s.turn);
  return E.step(s,{type:'play',uid:card.uid,target:0});
}
let checks=0;
for(const first of [false,true])for(const second of [false,true]){
  const deck=Array.from({length:16},()=>['B01','B02',second?'R26+':'R26']).flat();
  let s=E.create(cards,{deck,shuffle:false,draw:3,energy:4,maxHp:999,enemyHp:999,
    powers:[first?'R26+':'R26'],relics:[],knot:'爪'});
  set('#upgrade',first);
  for(let i=0;i<8;i++){
    if(i===2){
      s=play(s,'R26');
      el('#stack').onclick();
      set('#upgradeLater',second);
    }
    set('#opened',i);
    if(i>=2)set('#later',i-2);
    assert.deepEqual(output(),E.dragonForecast(s));
    checks++;
    s=play(play(s,i%3===0?'B01':'B02'),'end');
  }
  el('#stack').onclick();
}

const trial=drills.find(r=>r.key==='timing');
const link=html.match(/href="([^"]+)">只升级形态/)[1].replaceAll('&amp;','&');
const query=new URLSearchParams(link.split('#')[1]);
assert.deepEqual(query.get('deck').split(','),trial.deck.map(c=>c==='R26'?'R26+':c));
assert.deepEqual(['fixed','seed','relics','potions'].map(k=>query.get(k)),['1','271','L01','']);
for(const b of leads){
  b.onclick();
  assert.equal(el('#compare').hidden,false);
  assert.match(el('#timing .outcome').innerHTML,b.dataset.lead==='R26'?/挡 12 点，失去 4 血/:/挡 10 点，失去 6 血/);
  const selected=[...el('#sequences').innerHTML.matchAll(/<tr class="picked"><th scope="row">([^<]+)/g)];
  assert.deepEqual(selected.map(m=>m[1].slice(-2)),Array(2).fill(b.dataset.lead==='R26'?'在前':'在后'));
}
const outcomes=[];
for(const plus of [false,true])for(const early of [true,false]){
  const opts={...trial,deck:plus?query.get('deck').split(','):trial.deck,shuffle:false,seed:271,enemyHp:trial.life};
  let s=globalThis.LiuLeadIn(E,E.create(cards,opts),trial.leadIn).battle;
  assert.deepEqual([s.hp,s.enemies[0].hp,s.knot],[61,67,'爪']);
  for(const id of early?['R26','C16']:['C16','R26'])s=play(s,id);
  const block=s.block;
  assert.equal(s.enemies[0].hp,62);
  s=play(s,'end');
  const hit=E.dragonForecast(s).hit;
  s=play(s,'B02');
  assert.deepEqual([s.block,E.view(s).blockGains,s.enemies[0].hp],[9,2,62-5-hit]);
  s=play(s,'R04');
  outcomes.push(block,s.hp,hit,s.enemies[0].hp);
  s=play(play(s,'end'),'U23');
  const uid=E.view(s).pending.options.find(c=>c.id==='B02').uid;
  s=play(E.step(s,{type:'choose',uids:[uid]}),'U03');
  assert.equal(s.enemies[0].hp,early?0:plus?1:2);
  if(!early)s=play(s,'B01');
  assert.equal(s.status,'won');
}
const shown=[...el('#sequences').innerHTML.matchAll(/<td>(\d+)<\/td>/g)].map(m=>Number(m[1]));
assert.deepEqual(shown,outcomes);
console.log('全池复盘 · 93 张牌，'+checks+' 次单张与叠加预估，4 条早开、晚开及升级路线复验至第五轮。');
