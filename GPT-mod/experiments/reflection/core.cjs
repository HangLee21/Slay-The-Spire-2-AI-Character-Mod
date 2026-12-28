'use strict';
// Inherit only the practice room and dual knots. Replace the end-of-hand form.
const b=require('../dragonfall/core.cjs');
function adapt(){
 let code=b.adapt().replace("opts.form||'breath'","opts.form||'memory'");
 function sub(a,x){if(code.split(a).length!==2)throw Error('patch mismatch '+a);code=code.replace(a,()=>x)}
 const from=code.indexOf('  function breath(s){'),to=code.indexOf('  function endTurn(ctx) {',from);
 if(from===-1||to<=from)throw Error('training engine changed');
 code=code.slice(0,from)+`
  function reflect(s,f){
    if(!f.mirror||!active(s))return;
    if(s.form==='crest'&&f.response!=='续写')return;
    if(s.form==='free'&&!f.response)return;
    const atk=f.type===ATTACK;
    const value=(atk?Math.max(0,...Object.values(f.byEnemy)):f.byCard)+(f.knotBonus||0);
    const key=atk?'clawRecord':'wingRecord';
    if(!value)return;
    for(const uid of s.powers){
      const d=s.cards[uid];
      if(info(s,uid).id!=='R26'||d.dragonStart>=s.turn||value<=(d[key]?.value||0))continue;
      d[key]={name:info(s,f.uid).name,value,turn:s.turn};
      event(s,'record',{key,name:d[key].name,value});
      note(s,'白龙记住了'+d[key].name+' · '+value+(atk?' 伤':' 挡')+'。');
    }
  }
  function noteForm(s){
    let hit=0,guard=0,claw=[],wing=[];
    for(const uid of s.powers){
      const d=s.cards[uid];
      if(s.form==='turn'||info(s,uid).id!=='R26'||d.dragonStart>=s.turn)continue;
      if(d.clawRecord){claw.push(d.clawRecord);hit+=d.clawRecord.value}
      if(d.wingRecord){wing.push(d.wingRecord);guard+=d.wingRecord.value}
    }
    return {hit,guard,claw,wing};
  }
  function discharge(s){
    const {hit,guard}=noteForm(s);
    if(!hit&&!guard)return;
    s.breathed+=hit;
    event(s,'breath',{hit,guard});
    note(s,'白龙 · 追击 '+hit+'，护身 '+guard+'。');
    block(s,guard,'白龙形态');fixedAll(s,hit,'白龙形态');
  }
  function ready(s){
    return s.form!=='turn'&&s.powers.some(id=>info(s,id).id==='R26'&&s.cards[id].dragonStart<s.turn);
  }
`+code.slice(to);
 sub("else block(s, 4, '翼结续写');","else {block(s,4,'翼结续写');frame.knotBonus=4;}");
 sub("if (e && e.hp) damage(s, e, 4, '爪结尾击');","if (e && e.hp) {frame.knotBonus=Math.min(e.hp+e.block,4);damage(s,e,4,'爪结尾击');}");
 sub("if(response==='续写')block(s,4,'霜镜 · 映出翼结');","if(response==='续写'){block(s,4,'霜镜 · 映出翼结');frame.knotBonus=(frame.knotBonus||0)+4;}");
 sub('sand:opts.sand','noStatus:!!opts.noStatus,sand:opts.sand');
 sub('if(active(s)&&s.glass&&++s.sand','if(active(s)&&s.glass&&!s.noStatus&&++s.sand');
 sub('for(let i=0;i<2;i++){s.discard.splice','if(!s.noStatus)for(let i=0;i<2;i++){s.discard.splice');
 sub("if (manual && qualifying(type)) {","if (manual && qualifying(type)) {if(ready(s)){frame.mirror=true;frame.byEnemy={};frame.byCard=0}");
 sub("step===1?text:'强化凋萎、塞 2 张、力量 +'", "step===1?text:(s.noStatus?'力量 +':'强化凋萎、塞 2 张、力量 +')");
 sub("note(s,'沙漏 · 凋萎伤害升至'", "if(s.noStatus)note(s,'木偶力量增加'+gain+'。');else note(s,'沙漏 · 凋萎伤害升至'");
 sub('      s.defs[key] = definition(row, plus);',"      s.defs[key] = definition(row, plus);if(id==='R26'&&s.form!=='turn')s.defs[key].ethereal=!plus;");
 sub('    settleBreath(s);','    discharge(s);');
 sub('    if(f.inherited&&!s.flags.firstOld)s.flags.firstOld=knot.k;',`    if(f.inherited&&!s.flags.firstOld)s.flags.firstOld=knot.k;
    `);
 sub('    const guard = amount => block(s, amount, source, true);',`    const guard=amount=>{
      if(f.mirror&&active(s)&&amount)f.byCard+=Math.max(0,amount+s.dexterity);
      block(s,amount,source,true);
    };`);
 sub('      damage(s, e, Math.floor(raw * (e.vulnerable ? 1.5 : 1)), source);',`      const before=e.hp+e.block;
      damage(s,e,Math.floor(raw*(e.vulnerable?1.5:1)),source);
      if(f.mirror)f.byEnemy[e.id]=(f.byEnemy[e.id]||0)+before-e.hp-e.block;`);
 sub('    respond(s, frame);','    respond(s, frame);\n    reflect(s,frame);');
 sub('view, dragonForecast, breath','view, dragonForecast, ready, noteForm');
 return code;
}
module.exports={...b,adapt};