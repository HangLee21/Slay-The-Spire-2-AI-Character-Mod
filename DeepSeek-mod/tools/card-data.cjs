"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname,"..");
const dir = path.join(root,"design","src");
const types = {攻:"攻击", 技:"技能", 能:"能力"};
const sets = {B:["初始","基础",4],C:["常规","普通",20],U:["常规","罕见",35],R:["常规","稀有",26],A:["先古","先古",2],M:["联机","罕见",5],T:["衍生","衍生",1]};
const conditions = {
  shared:"本回合已分饭，", help:"顶班，", low:"收桌，", bare:"若离手后手里没有牌，",
  first:"若是本回合第一张牌，", wet:"若本回合捞起过本牌，", intent:"若目标打算攻击你，",
  breach:"若本牌击破目标的格挡，", kill:"若击杀，", kills:"每击杀一名敌人，"
};
const word = {
  hit:n=>"造成 "+n+" 点伤害", all:n=>"对所有敌人造成 "+n+" 点伤害",
  twice:n=>"造成 "+n+" 点伤害两次", triple:n=>"造成 "+n+" 点伤害三次",
  block:n=>"获得 "+n+" 点格挡", fish:n=>"捞起 "+n+" 张牌",
  make:n=>"将 "+n+" 张《我补！》加入手牌", gold:n=>"将 "+n+" 张《我补！》＋加入手牌",
  draw:n=>"抽 "+n+" 张牌", nextDraw:n=>"下回合多抽 "+n+" 张牌",
  nextFish:n=>"下回合开始时捞起 "+n+" 张牌", energy:n=>"获得 "+n+" 点能量",
  nextEnergy:n=>"下回合多 "+n+" 点能量", weak:n=>"给予 "+n+" 层虚弱",
  weakAll:n=>"给予所有敌人 "+n+" 层虚弱", vuln:n=>"给予 "+n+" 层易伤",
  strength:n=>"获得 "+n+" 点力量", spikes:n=>"本回合每受到一段攻击，对攻击者造成 "+n+" 点固定伤害",
  keep:()=>"保留", burn:()=>"消耗", sink:()=>"选一张手牌沉底", bury:()=>"选弃牌堆的一张牌沉底",
  hold:n=>"选择至多 "+n+" 张其他手牌保留一回合", trash:()=>"选择一张手牌消耗",
  anchor:n=>"捞起本牌时，本回合费用至多为 "+n, strip:()=>"移除目标全部格挡",
  stockHit:n=>"造成 "+n+" 点伤害。手里每有一张《我补！》多打一次，至多追加 3 次",
  surf:n=>"对所有敌人造成 "+n+" 点伤害。本回合每捞起一张牌，伤害增加 3，至多加 9",
  extra:()=>"本回合可额外分饭一次", shut:()=>"本回合不能再抽牌",
  apron:n=>"每回合第一次分饭后，获得 "+n+" 点固定格挡",
  breakfast:()=>"回合开始时，将一张《我补！》加入手牌",
  bonk:n=>"每回合第一次亲手打出《我补！》后，对所有敌人造成 "+n+" 点固定伤害",
  washer:n=>"每次顶班后，获得 "+n+" 点固定格挡",
  echo:n=>"每回合第一次捞起牌时，抽 "+n+" 张牌",
  ballast:n=>"每回合第一次沉底时，获得 "+n+" 点固定格挡",
  tidy:n=>"回合结束时，若手牌不超过一张，下回合多 1 点能量"+(n===2?"，多抽一张牌":""),
  drum:n=>"对所有敌人造成 "+n+" 点伤害 X 次。顶班，额外打一次",
  rise:n=>"每回合首次捞起本牌时，对所有敌人造成 "+n+" 点固定伤害",
  protect:n=>"目标本轮打算攻击你几次，再造成 "+n+" 点伤害几次，至多追加 4 次",
  stack:n=>"消耗手里所有《我补！》，每张再造成 "+n+" 点伤害",
  pair:()=>"从抽牌堆选一张能分饭的攻击和一张能分饭的技能加入手牌",
  forgo:()=>"只能在本回合尚未分饭时使用。本回合不能分饭",
  dive:()=>"选抽牌堆一张牌沉底，立即捞起。该牌本回合耗 0 费，X 费除外",
  reset:n=>"其余手牌从左到右全部沉底，抽等量的牌，再抽 "+n+" 张",
  carry:()=>"下回合开始时不清除格挡",
  queue:n=>"本轮漏过格挡的攻击伤害记为欠账。下回合结束时用格挡抵账，差额扣血。结账前每亲手打出一张《我补！》减 "+n+" 点欠账",
  think:n=>"选一张手牌沉底。本回合捞回这张原牌时，获得 "+n+" 点能量并抽 2 张。只触发一次",
  cash:n=>"消耗手里至多 "+n+" 张《我补！》。每张获得 1 点能量并抽 1 张",
  return:()=>"从消耗堆选一张技能牌拿回手中，不能选《撤回上一句》",
  double:()=>"本回合下一次分饭时，两张都按整份结算",
  ticket:()=>"每回合第一次分饭后，获得 1 点能量",
  both:()=>"亲手打出《我补！》时，同时敲盆和盖盆。此效果不重复",
  open:()=>"每回合第一次顶班后，获得 1 点能量并捞起一张牌",
  migrate:n=>"回合开始时，捞起 "+n+" 张牌",
  mail:n=>"每捞起一张牌，对所有敌人造成 "+n+" 点固定伤害",
  hungry:n=>"每回合第一次出完牌后手牌为空时，抽 "+n+" 张牌",
  offline:()=>"每回合第一次出完牌后手牌至多一张时，获得 1 点力量和 1 点敏捷",
  spare:()=>"每回合第一次消耗牌时，将一张《我补！》加入手牌",
  sparePlus:()=>"每回合第一次消耗牌时，将一张《我补！》＋加入手牌",
  whale:n=>"每回合第一次分饭时，可指定其中一张按整份结算。分完对所有敌人造成 "+n+" 点固定伤害。多张只叠加伤害",
  twin:()=>"选一张手牌沉底，立即捞回原牌",
  settings:()=>"回合开始时，将一张临时打击＋和一张临时防御＋加入手牌。每回合第一次分饭免费。临时牌回合结束时移除",
  friendBlock:n=>"指定队友获得 "+n+" 点格挡", friendFish:()=>"指定队友捞起一张牌",
  friendMake:()=>"指定队友获得一张《我补！》", friendGold:()=>"指定队友获得一张《我补！》＋",
  relay:n=>"回合结束时，若手牌至多一张，指定队友下回合多抽 "+n+" 张牌",
  patch:n=>"二选一。敲盆，对一名敌人造成 "+n+" 点固定伤害。盖盆，获得 "+n+" 点固定格挡"
};
function parse(spec,plus){
  if(spec==="-")return [];
  return spec.split(/\s+/).flatMap(str=>{
    if(str.startsWith("+")){if(!plus)return []; str=str.slice(1)}
    let [,test="",op,val="1",upgrade]=/^([a-z]+\.)?([A-Za-z]+)(\d+)?(?:\/(\d+\+?))?$/.exec(str)||[];
    const when=test.slice(0,-1);
    if(when)assert.ok(conditions[when],str);
    if(plus&&upgrade) val=upgrade;
    if(val.endsWith("+")){
      op=({make:"gold",friendMake:"friendGold",spare:"sparePlus"})[op];
      val=val.slice(0,-1);
    }
    assert.equal(typeof word[op],"function",str);
    return [{op,n:+val,...(when?{when}:{})}];
  });
}
function describe(effects) {
  return effects.map(({op,n,when})=>(conditions[when]||"")+word[op](n)+"。").join("");
}
function readCards(){
  const entries=fs.readdirSync(dir).filter(f=>f.endsWith(".psv")).sort().flatMap(file=>
    fs.readFileSync(path.join(dir,file),"utf8").trim().split(/\r?\n/).filter(x=>x&&!x.startsWith("#")));
  const cards=entries.map(row=>{
    const fields=row.split("|");
    assert.equal(fields.length,12,row);
    const [id,name,kind,price,route,normal,partial,partner,line,skip,reason,flavor]=fields;
    const [pool,rarity]=sets[id[0]];
    const [cost,costPlus=cost]=price.split("/").map(x=>x==="X"?x:+x);
    const effects=parse(normal,false), enhanced=parse(normal,true), half=parse(partial,false), halfPlus=parse(partial,true);
    const c={id,name,type:types[kind],pool,rarity:id[0]==="M"&&+id.slice(1)>3?"稀有":rarity,cost,costPlus,route,
      text:describe(effects),plus:describe(enhanced),halfText:describe(half),halfPlusText:describe(halfPlus),
      effects,enhanced,half,halfPlus,partner,line,skip,reason,flavor};
    if(pool==="初始")c.count=+id.slice(1)<=2?4:1;
    if(id==="B01"||id==="C09")c.tags=["Strike"];
    if(id==="B02")c.tags=["Defend"];
    assert(c.type&&c.name&&c.reason&&c.skip&&c.line&&c.flavor&&c.route,id);
    assert(c.cost!==c.costPlus||c.text!==c.plus||c.halfText!==c.halfPlusText,"No upgrade "+id);
    if(half.length)assert(c.type!=="能力"&&cost===1&&costPlus===1&&!effects.some(e=>e.op==="burn"),id);
    return c;
  });
  const ids=cards.map(c=>c.id);
  for(const [key,[,,count]] of Object.entries(sets)){
    assert.deepEqual(ids.filter(id=>id.startsWith(key)),Array.from({length:count},(_,i)=>key+String(i+1).padStart(2,"0")));
  }
  for(const field of ["id","name","flavor","line","skip","reason"])assert.equal(new Set(cards.map(c=>c[field])).size,cards.length,field);
  for(const c of cards){assert(ids.includes(c.partner)&&c.id!==c.partner,c.id)}
  return cards;
}
module.exports={readCards,root,word};
