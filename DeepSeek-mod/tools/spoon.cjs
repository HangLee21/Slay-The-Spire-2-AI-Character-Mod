"use strict";
const assert=require("node:assert/strict");
const game=require("../web/school.js")(require("./card-data.cjs").readCards());
const drill=require("../design/drills.json").find(d=>d.id==="spoon");
function compare(sister){
  const start=game.create(drill);
  const state=sister?game.step(start,{item:"L10",sister}).state:start;
  const rows=[];
  function visit(s,line){
    assert(line.length<10);
    assert(!s.result);
    rows.push({hit:s.dmg,block:s.block,line,patches:s.next.patches});
    for(const move of game.moves(s)){
      const {state,need,error}=game.step(s,move);
      assert(!need&&!error,JSON.stringify(need||error));
      const card=move.ids.map(id=>game.labels(s.hand.find(c=>c.uid===id))).join(" 与 ");
      visit(state,[...line,card+(card.startsWith("我补")?(move.mode==="block"?"盖":"敲"):"")]);
    }
  }
  visit(state,[]);
  return rows.filter((r,i)=>!rows.some((v,j)=>v.block>=r.block&&v.hit>=r.hit&&
    (v.block>r.block||v.hit>r.hit||v.patches>r.patches||(v.patches===r.patches&&i>j))));
}
function choices(){
 const data={};
 for(const [name,key] of [["不敲",""],["留白","wing"],["大小姐","clock"]])data[name]=compare(key);
 return data;
}
function thresholds(){
 const x=choices();
 const rows=[7,8,11].map(guard=>[guard,...Object.values(x).map(set=>{
   const values=set.filter(r=>r.block>=guard).map(r=>r.hit);
   return values.length?Math.max(...values):"—";
 })]);
 assert.deepEqual(rows,[[7,5,12,13],[8,0,12,11],[11,"—",9,8]]);
 return rows;
}
if(require.main===module)console.log(JSON.stringify({paths:choices(),table:thresholds()},null,2));
module.exports={choices,thresholds};
