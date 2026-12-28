'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');
const cards=require('../../design/data/cards.json');
const byId=Object.fromEntries(cards.map(c=>[c.id,c]));
require('../../design/training/engine.js');
const {create,view,step}=globalThis.LiuEngine;
const hands=[
  ['B01','B02','B03','B04','C16'],
  ['R05','C17','C19','U16','A01'],
  ['R05+','C17+','C19+','U16+','A01+'],
  ['U07','B04','B03','C07','C16'],
  ['U07+','B04+','B03+','C07+','C16+']
];
function cost(key){const c=byId[key.slice(0,3)];return key.endsWith('+')?c.costPlus:c.cost}
function* orders(rest,energy=3,played=[]){
  yield played;
  for(const id of rest)if(cost(id)<=energy)
    yield*orders(rest.filter(x=>x!==id),energy-cost(id)+Number(id.startsWith('C17')),[...played,id]);
}
const kinds={
   none:[[],[]],knot:[['L01'],[]],
   dragon:[[],['R26']],dragonPair:[['L01'],['R26','R26+']],
   both:[['L02','L03','L04','L05','L07'],['U29+','U35+','U32','R23']],
   book:[['L01','L05'],['A02','U34','R18','R25','U28','U29','U32+','R23']]
};
function example({Kind,Start,Line,Lead}){
 const [relics,powers]=kinds[Kind];
 let s=create(cards,{deck:[...Start,...Array.from({length:22},(_,i)=>i%2?'C20':'C01')],
   shuffle:false,draw:5,block:Start.includes('C17')?4:Start.includes('C17+')?3:0,relics,powers,potions:[],enemies:[{hp:500,intents:[{damage:0}]}]});
 const key=c=>c.id+(c.plus?'+':'')+(c.echo?'*':'');
 const mark=()=>{
   const v=view(s);
   assert.equal(v.status,'playing');
   assert.equal(v.pending,null);
   assert.ok(v.draw.length>0,'This exercise must not shuffle');
   return {energy:v.energy,block:v.block,damage:500-v.enemies[0].hp,knot:v.knot,finish:v.finish,
     last:v.lastCard?key(v.lastCard):null,opened:v.opened,continues:v.continues,pivots:v.pivots,guards:v.blockGains,plays:v.stats.plays,attacks:v.stats.attacks,skills:v.stats.skills,
     exhausts:v.stats.exhausts,hand:v.hand.map(key),draw:v.draw.map(key),discard:v.discard.map(key),exhaust:v.exhaust.map(key)};
 };
 const use=id=>{
   const c=view(s).hand.find(c=>c.id===id.slice(0,3)&&!c.echo);
   assert.ok(c?.playable,id+' after '+Line.join(' '));
   s=step(s,{type:'play',uid:c.uid,target:0});
 };
 for(const id of Line)use(id);
 const close=mark();
 s=step(s,{type:'end'});
 if(s.pending){
   const prompt=view(s).pending;
   assert.match(prompt.title,/重读/);
   assert.equal(prompt.min,0);
   assert.ok(prompt.options.every(c=>c.type==='攻击'));
   s=step(s,{type:'choose',uids:[]});
 }
 const open=mark();
 if(view(s).hand.some(c=>c.id==='U07'&&!c.echo))use('U07');
 use(Lead);
 const follow=mark();
 s=step(s,{type:'end'});
 if(s.pending){
   const prompt=view(s).pending;
   assert.match(prompt.title,/重读/);
   assert.equal(prompt.min,0);
   assert.ok(prompt.options.every(c=>c.type==='攻击'));
   s=step(s,{type:'choose',uids:[]});
 }
 return [close,open,follow,mark()];
}
const jobs=[];
for(const Start of hands)for(const Line of orders(Start))
 for(const Kind of Object.keys(kinds))for(const Lead of ['C01','C20'])
   jobs.push({Kind,Start,Line,Lead});
const args=['run','--project','Checks.csproj','--configuration','Release','--','--lines'];
const csharp=execFileSync('dotnet',args,{
 input:JSON.stringify(jobs),cwd:__dirname,encoding:'utf8',maxBuffer:96*1024*1024,
 env:{...process.env,DOTNET_CLI_TELEMETRY_OPTOUT:'1',DOTNET_NOLOGO:'1'}
}).split(/\r?\n/).filter(line=>line.startsWith('[{')).map(s=>JSON.parse(s));
assert.equal(csharp.length,jobs.length);
const errors={},first=[];
for(const [i,job] of jobs.entries()){
 const js=example(job);
 for(let k=0;k<4;k++){
    for(const f of Object.keys(js[k])){
       if(isDeepStrictEqual(js[k][f],csharp[i][k][f]))continue;
       const label=job.Kind+' '+k+' '+f;
       if(!errors[label]&&first.length<9)first.push([job.Line.join(' '),job.Lead,label,js[k][f],csharp[i][k][f]]);
       errors[label]=(errors[label]||0)+1;
    }
 }
}
if(first.length){console.error(JSON.stringify(first));console.error(errors);process.exitCode=1}
else console.log('通过 '+jobs.length+' 组跨回合牌序，'+(jobs.length*4)+' 个时点，比较手牌、抽弃耗堆、费用、格挡、伤害、收笔、旧结与次数。');
