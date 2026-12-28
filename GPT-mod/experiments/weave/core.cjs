'use strict';
// Apply the experiment only to an in-memory copy of the frozen training engine.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'../../releases/v0.4.0/GPT-mod');
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'').replace(/\r/g,'');
const raw=read(root+'/design/training/engine.js');
const cards=JSON.parse(read(root+'/design/data/cards.json'));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
if(hash(raw)!=='36face467f275723dc8dd047dc361f94f023563b05f48cde3afb1649a5f1315e') throw Error('非云回引擎');
function adapt(){
 let code=raw;
 function sub(a,b,n=1){if(code.split(a).length!==n+1)throw Error('检查替换 '+a);code=code.replaceAll(a,()=>b)}
 sub('version: 1, status:',"trial:opts.trial||'old', knots:[], version: 1, status:");
 sub('s.knot = opts.knot;',`s.knot = opts.knot;
      if (woven(s)) s.knots.push({k:s.knot,born:0});`);
 sub("s.cards[uid].dragonStart = s.opened;", "s.cards[uid].dragonStart = s.trial==='weave' ? s.turn : s.opened;");
 sub('const n = s.opened - s.cards[uid].dragonStart + 1;',`if(s.trial==='weave'){
        const age=s.turn-s.cards[uid].dragonStart;
        const head=s.knots[0];
        if(age>0 && head && head.born<s.turn && !s.flags.dragon){
          const strength=age*(plus?4:3);
          if(head.k==='爪')hit+=strength;else block+=strength;
        }
        continue;
      }
      const n = s.opened - s.cards[uid].dragonStart + 1;`);
 sub('  function finishKnot(s) {',`
  const woven=s=>s.trial==='weave'||s.trial==='greedy';
  const prepare=id=>['C10','C13','U21'].includes(id);
  const carry=s=>s.knots.filter(a=>a.born===s.turn);
  function bind(s,f){
    if(!woven(s)||!active(s)||f.mode!=='manual'||!hasKnot(s))return;
    const row=info(s,f.uid);
    const order=f.id==='U13'?'翼爪':f.id==='A01'?'爪翼':row.end||(row.endIfAttack&&s.flags.topAttack?'爪':'');
    if(!order||s.flags['tie'+f.id])return;
    const added=order.slice(0,2-s.knots.length);
    if(added){
      s.flags['tie'+f.id]=true;
      for(const k of added) s.knots.push({k,born:s.turn});
      s.knot=s.knots[0].k;
      event(s,'tie',{added});note(s,row.name+' · 系上'+[...added].join('、')+'。');
    }
    if(added.length<order.length)note(s,'两结已满，保留先系的结。');
  }
  function openNext(s,f){
    if(!s.knot)return;
    const knot=s.knots.shift();
    // Forecast inspects the old head before removing it, including its origin.
    f.dragon=f.forecast;
    f.inherited=knot.born<s.turn;
    if(s.trial==='weave'&&f.inherited)s.flags.dragon=true;
    f.oldKnot=knot.k;
    f.response=knot.k===(f.type===ATTACK?'爪':'翼')?'续写':'转意';
    ++s.opened;
    if(f.response==='续写')++s.continues;else ++s.pivots;
    s.response=f.response;s.flags[f.response]=true;s.responseKnot=knot.k;
    s.knot=s.knots[0]?.k||null;
    note(s,(f.inherited?'旧':'新')+knot.k+'结 · '+f.response+'。');
    event(s,'response',{name:f.response,knot:knot.k,inherited:f.inherited});
  }
  function finishKnot(s) {
    if(woven(s)&&carry(s).length)return carry(s)[0].k;`);
 sub("if (s.knot) {\n        frame.dragon = dragonForecast(s);",`if(woven(s)){
        if(s.knot&&!prepare(id)){frame.forecast=dragonForecast(s);openNext(s,frame)}
      }else if (s.knot) {
        frame.dragon = dragonForecast(s);`);
 sub("s.response === '转意'", "(s.response === '转意'||s.flags['转意'])",3);
 sub("s.response === '续写'", "(s.response === '续写'||s.flags['续写'])");
 sub('    if (active(s) && frame.dragon.hit) {',`    if(active(s)&&woven(s)&&frame.id==='U17'){
      if(response==='续写')block(s,4,'霜镜 · 映出翼结');
      else draw(s,1,'霜镜 · 映出转意');
      event(s,'mirror',{name:response});
    }
    if(active(s)&&s.trial==='weave'){
      if(frame.dragon.hit)fixedAll(s,frame.dragon.hit,'白龙形态');
      if(frame.dragon.block)block(s,frame.dragon.block,'白龙形态');
      if(frame.dragon.hit||frame.dragon.block)event(s,'white',{...frame.dragon});
    }else if (active(s) && frame.dragon.hit) {`);
 sub('    respond(s, frame);',`    respond(s, frame);
    if(woven(s)&&active(s)&&frame.mode==='manual'&&frame.cut&&s.knot){
      const second={id:frame.id,type:frame.type,target:frame.target,forecast:dragonForecast(s)};
      openNext(s,second);respond(s,second);
    }
    bind(s,frame);`);
 sub("case 'B03': strike(n(8, 11));", "case 'B03': strike(woven(s)?n(6,9):n(8, 11));");
 sub("case 'B04': guard(n(7, 10));", "case 'B04': guard(woven(s)?n(5,8):n(7, 10));");
 sub("case 'C10':\n        strike(n(8, 10));","case 'C10':\n        strike(woven(s)?n(7,9):n(8, 10));");
 sub("if (pick && info(s, pick).type === SKILL) strike(4);","if (pick && info(s, pick).type === SKILL) {strike(4);f.cut=true;}");
 sub("strike(n(3, 4), targets[rand(s, targets.length)]);","strike(woven(s)?n(2,3):n(3, 4), targets[rand(s, targets.length)]);");

 sub("case 'U17': guard(n(7, 9));","case 'U17': if(woven(s)){guard(n(5,8));take(1);break;} guard(n(7, 9));");
 sub("s.knot = nextKnot;",`if(woven(s)){
      const saved=carry(s);
      s.knots=saved.length?saved:nextKnot?[{k:nextKnot,born:s.turn}]:[];
      if(s.knots.length===2)note(s,'两结同留 · '+s.knots.map(a=>a.k).join(' → ')+'。');
    }
    s.knot = nextKnot;`);
 return code;
}
module.exports={adapt,raw,root,read,cards,hash};