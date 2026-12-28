'use strict';
// Offline rules only. Aeonglass v0.115.0, ascension 10 without Dread.
const b=require('../weave/core.cjs');
function adapt(){
 let engine=b.adapt();
 function sub(a,x){if(engine.split(a).length!==2)throw Error('engine mismatch '+a);engine=engine.replace(a,()=>x)}
 sub('const EXTRA = {', "const EXTRA = { WITHER:['凋萎','状态','无法打出。回合结束时，在手中受到伤害。'],");
 sub("['T01', 'T01+', 'DAZED']", "['T01', 'T01+', 'DAZED','WITHER']");
 sub('trial:opts.trial',`form:opts.form||'breath',glass:opts.glass!==false,
      sand:opts.sand||0,phase:opts.phase||0,level:opts.level||0,breathed:0,devoured:0,scorched:0,injected:0,added:0,
      trial:opts.trial`);
 sub('enemies: makeEnemies(opts)',`enemies: makeEnemies(opts.glass===false?opts:{enemies:[{
        name:'沙漏木偶',maxHp:535,hp:opts.bossHp||535,block:opts.bossBlock||0,
        strength:opts.bossStrength||0,artifact:opts.artifact??3,intents:[{damage:26},{damage:12,hits:2},{damage:0}]}]})`);
 sub('const plan = e.intents[(s.turn - 1)', 'const plan = e.intents[(s.turn - 1+s.phase)');
 sub('    return { damage, hits, total: damage * hits, text };',`    if(s.glass){
      const step=(s.turn-1+s.phase)%3;
      return {damage,hits,total:damage*hits,text:step===0?text+'，格挡 33':step===1?text:'强化凋萎、塞 2 张、力量 +'+(s.level+4)};
    }
    return { damage, hits, total: damage * hits, text };`);
 sub('    let text = row.text;',`    let text = row.id==='WITHER'?'无法打出。回合结束时若仍在手中，受到'+(s.level+1)*3+'点伤害。':row.text;`);
 sub('    let hit = 0, block = 0;',`    if(s.form!=='turn')return {hit:0,block:0};
    let hit = 0, block = 0;`);
 sub('f.inherited=knot.born<s.turn;',`f.inherited=knot.born<s.turn;
    if(f.inherited&&!s.flags.firstOld)s.flags.firstOld=knot.k;`);
 sub("      if (active(s)) playTriggers(s, frame);",`      if (active(s)) playTriggers(s, frame);
      if(active(s)&&s.glass&&++s.sand>=6){
        s.sand=0;++s.injected;
        generate(s,'WITHER','第六张牌');
      }`);
 sub('    for (const uid of s.hand) {\n      if (info(s, uid).id === \'DECAY\') hurt(s, 2, \'腐朽\');',`    settleBreath(s);
    if(!active(s))return;
    for (const uid of s.hand) {
      if(info(s,uid).id==='WITHER'&&active(s)){
        const n=3*(s.level+1);
        s.scorched+=Math.max(0,n-s.block);hurt(s,n,'凋萎');
      }
      if (info(s, uid).id === 'DECAY') hurt(s, 2, '腐朽');`);
 sub('      enemy.weak = Math.max(0, enemy.weak - 1);',`      if(s.glass){
        const ix=(s.turn-1+s.phase)%3;
        if(ix===0)enemy.block+=33;
        if(ix===2){
          const gain=4+s.level;
          ++s.level;enemy.strength+=gain;
          for(let i=0;i<2;i++){s.discard.splice(rand(s,s.discard.length+1),0,instance(s,'WITHER'));++s.added}
          note(s,'沙漏 · 凋萎伤害升至'+(s.level+1)*3+'，弃牌堆加入两张，力量增加'+gain+'。');
        }
      }
      enemy.weak = Math.max(0, enemy.weak - 1);`);
 sub('  function endTurn(ctx) {',`
  function breath(s){
    const key=s.flags.firstOld, count=Math.min(3,s.hand.length);
    let hit=0,guard=0,ready=false;
    const paired=s.form==='breath'?Math.min(3,s.hand.filter(uid=>info(s,uid).type==='状态').length):0;
    if(s.form!=='turn'){
      for(const uid of s.powers){
        const row=info(s,uid);
        if(row.id!=='R26'||s.cards[uid].dragonStart>=s.turn)continue;
        ready=true;
        if(key){
          const claws=key==='爪'?count:paired,wings=key==='翼'?count:paired;
          hit+=(row.plus?12:10)*claws+(row.plus?8:6)*wings;
          guard+=(row.plus?5:4)*wings;
        }
      }
    }
    const food=ready&&['breath','clean'].includes(s.form)?s.hand.filter(uid=>info(s,uid).type==='状态'):[];
    return {key,count,hit,guard,food,ready};
  }
  function settleBreath(s){
    const p=breath(s);
    if(!p.ready)return;
    // Take the hand size before any exhaust triggers. No nested calls to play().
    if(p.hit){
      note(s,'白龙 · '+p.key+'结，留下 '+p.count+' 张，吐息 '+p.hit+'，护身 '+p.guard+'。');
      event(s,'breath',{key:p.key,hit:p.hit,guard:p.guard,count:p.count});s.breathed+=p.hit;
      block(s,p.guard,'白龙形态');
      fixedAll(s,p.hit,'白龙形态');
    }
    for(const uid of p.food){
      if(!active(s))break;
      remove(s.hand,uid);++s.devoured;exhaustCard(s,uid,'白龙形态');
    }
  }

  function endTurn(ctx) {`);
 sub('{ create, step, view, dragonForecast }','{ create, step, view, dragonForecast, breath }');
 return engine;
}
module.exports={...b,adapt};