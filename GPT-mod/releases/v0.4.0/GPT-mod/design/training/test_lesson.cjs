'use strict';
// 直接读出离线手册内的两段脚本和题面，确保教学局面没有留在旧牌文。
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const page=fs.readFileSync(path.join(__dirname,'../../留白-试牌手册.html'),'utf8');
const cards=JSON.parse(page.match(/<script id="design" type="application\/json">([^]*?)<\/script>/)[1]).cards;
const ctx=vm.createContext({cards});
const scripts=[...page.matchAll(/<script data-lesson="(.*?)">([^]*?)<\/script>/g)];
assert.deepEqual(scripts.map(t=>t[1]),['engine.js','lesson.js']);
for(const t of scripts){
  assert.equal(t[2].trim(),fs.readFileSync(path.join(__dirname,t[1]),'utf8').trim().replace(/\r/g,''));
  vm.runInContext(t[2],ctx);
}
const scenes=vm.runInContext(page.slice(page.indexOf('const scenes=['),page.indexOf('let turns=[]'))+'\nscenes',ctx);
const run=(s,codes)=>codes.reduce((state,cmd)=>ctx.resolve(state,cmd),s);
const defaults=[
 [0,25,3,0,'爪',0],[0,6,10,3,'翼',0],
 [1,6,10,0,'爪',0],[1,6,10,0,'翼',0],
 [0,29,0,0,'爪',0],[0,36,5,0,'爪',0],
 [3,19,6,0,'翼',19],[1,31,3,3,'翼',31]
];
let samples=0;
for(const [i,scene] of scenes.entries())for(const [j,[title,cmds]] of scene.choices.entries()){
  const s=run(ctx.initial(i),cmds);
  assert.deepEqual([s.energy,s.damage,s.block,s.drawn,s.last,s.splash],defaults[i*2+j],title);
  for(const old of ['','爪','翼'])for(const double of [false,true])for(const lock of [false,true])for(const extra of [false,true]){
    const p=run(ctx.initial(i,old,double,lock,extra),cmds);
    assert.ok(!p.raw.pending&&p.energy>=0&&p.hand.length<=10,title);
    assert.equal(p.history.length,cmds.length);
    if(lock)assert.equal(p.drawn,0);
    if(i===2&&j===1)assert.equal(p.damage,extra?18:36);
    ++samples;
  }
}
const fresh=run(ctx.initial(0),['U23:C01']);
assert.equal(fresh.drawn,3);
assert.ok(!fresh.hand.includes('C01')&&fresh.hand.includes('B01'));
assert.equal(run(ctx.initial(2),['C10']).last,'翼');
assert.equal(run(ctx.initial(3,'翼'),['C16']).block,11);
console.log('试牌手册通过。4 道练习，8 条解法，'+samples+' 组条件，含改结、先抽后烧和人工制品。');
