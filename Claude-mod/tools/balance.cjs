// Controlled tests. The same *revised* card list is used throughout so that the
// old 5/5/2 and 8/8/3 payouts can be isolated from unrelated card revisions.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const D = require('../web/engine.js');
const cards = require('../design/卡牌设计稿.json');
const relic = (id, watch, extra=[]) => ({relics:[...(id?[id]:[]),...extra], watch});
const old = {attack:5,skill:5,power:2,once:false};
const ancient = {attack:8,skill:8,power:3,once:false};
const testRules = {
  none:relic(null), old:relic('L01',old), flat4:relic('L01',{...D.watches.L01,skill:4}),
  new:relic('L01'), spring:relic('L01',null,['L03']), spoon:relic('L01',null,['L04']),
  oldAncient:relic('L02',ancient), ancient:relic('L02'), pair:relic('L02',null,['L04'])
};
function *combinations(arr,n,prefix=[],i=0) {
  if (!n) yield prefix;
  else for (;i<=arr.length-n;i++) yield* combinations(arr,n-1,[...prefix,arr[i]],i+1);
}
const round = n => +n.toFixed(3);
function starter(rule) {
  // Count physically different draws with their real weights. Only collapse
  // permutations of equal keys. Use a high-HP target and no incoming interference.
  const weights = new Map();
  for(const h of combinations(D.starter,5)) {
    const k = h.join(','); weights.set(k,(weights.get(k)||0)+1);
  }
  const totals = {hands:0, first:0, second:0, maxHit:0, maxGuard:0,
    d12g8:0, d12g9:0, d12g10:0, d12g11:0, d12g12:0, d15g10:0, d16g5:0, d18g5:0, d20g6:0,
    guard10:0, bestHitWith10:0, returnable:0};
  for (const [keys,w] of weights) {
    const h=keys.split(',');
    const s = D.start(cards,{stage:3,opening:h, ...rule});
    const frontier = [];
    function visit(b) {
      const dmg=72-b.enemies[0].hp;
      frontier.push({dmg,block:b.block,dates:b.dates,ret:b.stats.returns});
      for (let i=0;i<b.hand.length;i++) {
        if(b.hand.indexOf(b.hand[i])!==i) continue;
        const c=D.fork(b);
        if(D.play(c,i)) visit(c);
      }
    }
    visit(s);
    const any = pred => frontier.some(pred)?w:0;
    totals.hands+=w;
    totals.first+=any(t=>t.dates>0);
    totals.second+=any(t=>t.dates>1);
    totals.maxHit+=w*Math.max(...frontier.map(r=>r.dmg));
    totals.maxGuard+=w*Math.max(...frontier.map(r=>r.block));
    totals.returnable+=any(t=>t.ret);
    for(const key of Object.keys(totals)) {
      const found=/^d(\d+)g(\d+)$/.exec(key);
      if(found) totals[key]+=any(t=>t.dmg>=Number(found[1])&&t.block>=Number(found[2]));
    }
    totals.guard10+=any(t=>t.block>=10);
    totals.bestHitWith10+=w*Math.max(0,...frontier.filter(t=>t.block>=10).map(t=>t.dmg));
  }
  return {...totals, maxHit:round(totals.maxHit/totals.hands),
    maxGuard:round(totals.maxGuard/totals.hands),
    bestHitWith10:totals.guard10?round(totals.bestHitWith10/totals.guard10):null};
}
const first=Object.fromEntries(Object.entries(testRules).map(([id,r])=>[id,starter(r)]));
assert.equal(first.old.hands,252);
assert.equal(first.old.d12g10,185);
assert.equal(first.flat4.d12g10,81);
assert.equal(first.new.d12g10,185);
assert.equal(first.new.second,0);
assert.deepEqual(first.new, first.spoon);

const builds = {
  opening:[...D.starter],
  rush:'B01 B01 B02 B02 B03 B04 C02 C03 C04 C06 C15 C18 U01 U17 U18 U21 R05 R02'.split(' '),
  guest:'B01 B02 B02 B03 B04 C13 C16 C16 C19 U14 U20 U23 U26 U31 U32 R09 R12 R15'.split(' '),
  wait:'B01 B02 B02 B03 B04 C07 C10 C14 C17 U15 U22 U25 U28 U33 R05 R11 R18 R26'.split(' '),
  chain:'B01 B02 B03 B04 C01 C08 C09 C12 C16 U04 U09 U11 U12 U24 R04 R05 R06 R16'.split(' ')
};
function damage(s) { return 100000 - s.enemies[0].hp; }
const valuePower = {R26:23,R22:23,R06:11,R08:10,U12:8,U11:7,U31:8,U32:9,U33:7};
function value(s){
  const t=D.previewEnd(s);
  const tomorrow = Math.min(5,t.nextDraw) * 2.25 + Math.min(3,t.nextEnergy) * 4 +
    Math.min(14,t.nextBlock) * .50 + Math.min(2,t.nextTick) * 1.5;
  return damage(s)+t.damage[0]-t.lost*1.4+tomorrow+s.str*4+s.dex*4 +
    s.enemies[0].vuln*2 + s.enemies[0].weak*1.2;
}
// Reproducible *heuristic*, not a trained player or a win-rate estimate.
// At each choice compare end-of-turn utility with the best one-play extension.
// Avoid treating raw block or unspendable bonus energy as damage.
function choose(s) {
  let best=0, choice=null;
  const before=value(s);
  for (let i=0; i<s.hand.length;i++) {
    const key=s.hand[i], c=s.defs[key.slice(0,3)];
    if(s.hand.indexOf(key)!==i)continue;
    const b=D.fork(s);
    if(!D.play(b,i)) continue;
    const score=value(b)-before + (b.energy-s.energy+c.cost)*3 +
      (b.hand.length+1-s.hand.length)*1.4 + (valuePower[c.id]||0) +
      (b.tick===2 ? 1.5 : b.tick*.45) + (b.dates-s.dates)*1.1 - c.cost*.45;
    if(score>best){best=score;choice=i;}
  }
  return choice;
}
function trial(deck,seed,rule) {
  const s=D.start(cards,{deck,opening:[],seed,stage:3,...rule});
  if(rule.songLimit) s.songLimit=rule.songLimit;
  s.hp=s.maxHp=10000; s.enemies[0].hp=s.enemies[0].maxHp=100000;
  let first=0,second=0,third=0,plays=0,aboveCap=0;
  for(let turn=1;turn<=8;turn++){
    for(;;){
      const i=choose(s);
      if(i===null) break;
      assert.ok(D.play(s,i));
      if(s.plays>60) throw Error('Loop '+deck+' '+seed);
    }
    first+=+(s.dates>0); second+=+(s.dates>1); third+=+(s.dates>2);
    plays+=s.plays;
    if((s.stats.watchHits>turn)&&s.watch?.once)aboveCap++;
    D.end(s);
  }
  assert.equal(aboveCap,0);
  return {damage:damage(s),lost:10000-s.hp,first,second,third,plays,
    ...s.stats, two:s.waitTurns};
}
function bench(deck,config,n) {
  const totals={};
  for (let i=1;i<=n;i++){
    const t=trial(deck,Math.imul(i,2654435761)>>>0,config);
    for(const [name,v] of Object.entries(t))totals[name]=(totals[name]||0)+v;
  }
  return Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,round(v/n)]));
}
const n=process.argv.includes('--quick')?8:256;
const stats={};
for (const [key,deck] of Object.entries(builds)){
  stats[key]={};
  for (const [name,r] of Object.entries(testRules)) stats[key][name]=bench(deck,r,n);
}
const forms={};
for (const [name,key,limit] of [
  ['empty','B02'], ['porcelain','U11'], ['dance','R22'], ['all','R26',10], ['allUp','R26+',10],
  ['two','R26',2], ['three','R26',3], ['twoUp','R26+',2], ['threeUp','R26+',3]
]){
  forms[name]=bench(builds.wait.map(c=>c==='R26'?key:c),{...testRules.new,songLimit:limit},n);
}
const data={turns:8,seeds:n,builds,first,stats,forms};
const file=path.join(__dirname,'../design/review/balance.json');
const serialized=JSON.stringify(data,null,2)+'\n';
if(!process.argv.includes('--quick')){
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),serialized);
  else fs.writeFileSync(file,serialized);
}
console.table(Object.fromEntries(Object.entries(first).map(([key,t])=>[key,
    [t.d12g9,t.d12g10,t.d12g11,t.d12g12,t.maxHit,t.maxGuard,t.bestHitWith10,t.second,t.returnable]])));
console.log('8-turn mean, samples per deck and variant '+n);
for (const [deck,x] of Object.entries(stats)) console.log(deck,...Object.entries(x).map(([k,t])=>k+'='+t.damage+'/'+t.lost+' #'+t.first+'/'+t.second+' R'+t.returns));
