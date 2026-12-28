(function(){
"use strict";
const {cards,items,decks,drills,pack,events,talks,ancients,images,scenes}=ARCHIVE;
const engine=makeDeepSeek(cards),{book,labels,price,step,valid}=engine;
const $=id=>document.getElementById(id), q=x=>document.querySelectorAll(x);
const plain=s=>String(s);
const fee=(c,plus=false)=>plus?c.costPlus:c.cost;
const coin=x=>'<span class="coin">'+x+'</span>';
const code=c=>c.id+(c.up?"+":"");
const typeText=c=>(c.pool==="常规"||c.pool==="初始"?c.rarity:c.pool)+" · "+c.type;
const desc=(c,up=false,small=false)=>c[small?(up?"halfPlusText":"halfText"):(up?"plus":"text")];
const classOf=c=>"r-"+(c.pool==="常规"?c.rarity:c.pool);
const phone=()=>matchMedia("(max-width:880px)").matches;
const name=x=>book[x.slice(0,3)].name+(x.endsWith("+")?"＋":"");
const btn=(what,s,cls="",disabled=false,extra="")=>'<button data-do="'+what+'" class="'+cls+'" '+extra+(disabled?" disabled":"")+'>'+s+'</button>';
const option=(val,text)=>'<option value="'+val+'">'+text+'</option>';
const inside=(x,a)=>a.includes(x);
let phase="book",selected="B04",category="",filtered=cards,timer,bag=decks[0].deck.slice();
let arena,scenario,seed=7,chosen=[],target=0,history=[],full="",transient;
let slot=null,roomConfig=null;
function say(t){$("toast").textContent=t;$("toast").hidden=false;clearTimeout(timer);timer=setTimeout(()=>$("toast").hidden=true,2400)}
function switchPage(page){
 phase=page;
 for(const el of q(".view"))el.hidden=el.id!==page;
 for(const a of q("nav a")){
   const on=a.hash==="#"+page;
   a.classList.toggle("active",on);
   if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
 }
 window.scrollTo(0,0);
}
function navigate(){
 const [tmp,x]=location.hash.slice(1).split("/");
 const page=inside(tmp,["book","play","build","story","notes","gallery","adventure"])?tmp:"book";
 const hadDialog=$("modal").open;if(hadDialog)$("modal").close();
 switchPage(page);
 if(page==="book"){
   if(x&&Object.hasOwn(book,x)){reset();focusCard(x,true,true)}
   else renderIndex();
 }else if(page==="play"){
   const cfg=presets().find(d=>d.id===x);
   if(cfg)start(cfg);else if(!arena)start(drills[0]);else renderPlay();
 }else if(page==="build")renderBag();
 else if(page==="gallery")gallery(x);
 else if(page==="adventure")travel(x);
}
function go(route){
 if(location.hash==="#"+route)navigate();else location.hash=route;
}
function close(){if($("modal").open)$("modal").close();$("modal").className="";transient=null}
function modal(body,photo=false){
 const m=$("modal");m.className=photo?"photo":"";
 $("inside").innerHTML=body;
 if(!m.open)m.showModal();m.scrollTop=0;
}

$("modal").onclick=e=>{if(e.target===$("modal"))close()};
$("modal").oncancel=()=>{transient=null};
$("yes").onclick=()=>{$("reply").textContent="门开了。她轻手轻脚挪到你旁边，半条被子立刻没了。"};
$("wait").onclick=()=>{$("reply").textContent="她说好。等你出来，她已经靠着墙睡着了，手心捂着尾巴尖。"};
$("breakfast").innerHTML='<button class="wideart" data-photo="egg" aria-label="放大早饭气氛稿"><img src="'+$("egg").src+'" alt="她还没松手"></button>';
const searchable=Object.fromEntries(cards.map(c=>[c.id,[c.id,c.name,c.type,c.rarity,c.route,c.text,c.plus,c.halfText,c.halfPlusText,c.flavor,c.line,c.reason,c.skip,book[c.partner].name].join(" ").toLowerCase()]));
function filter(){
 const text=$("search").value.trim().toLowerCase(),source=$("rarity").value,route=$("route").value,cost=$("cost").value;
 filtered=cards.filter(c=>(!category||c.type===category)&&(!text||searchable[c.id].includes(text))&&
   (!source||(inside(source,["普通","罕见","稀有"])?c.pool==="常规"&&c.rarity===source:c.pool===source))&&
   (!route||c.route===route)&&(!cost||plain(c.cost)===cost)&&(!$("halves").checked||c.halfText));
 if(filtered.length&&!filtered.some(c=>c.id===selected))selected=filtered[0].id;
 renderIndex();$("results").scrollTop=0;
}
function reset(){
 for(const id of ["search","rarity","route","cost"])$(id).value="";
 category="";$("halves").checked=false;filter();
}
function renderIndex(){
 $("matches").textContent=filtered.length+" / 93";
 for(const x of q("#types button"))x.setAttribute("aria-pressed",x.dataset.type===category?"true":"false");
 $("results").innerHTML=filtered.length?filtered.map(c=>
   '<button class="entry '+(c.id===selected?"current":"")+'" data-do="card/'+c.id+'" aria-pressed="'+(c.id===selected)+'">'+
   '<span class="id">'+(ARCHIVE.linked?"":tiny(c.id))+c.id+'</span>'+coin(c.cost)+'<strong>'+c.name+'</strong><span class="half">'+(c.halfText?"半份":"")+'</span>'+
   '<small class="'+classOf(c)+'">'+typeText(c)+'</small><small class="lane">'+c.route+'</small><span class="go">›</span></button>').join(""):
   '<p class="empty">这几条筛选没有交集。换个词，或清空筛选看看。</p>';
 showDetail();
}
function detailVersion(c,up){
 const value=fee(c,up);
 return '<section class="version"><small>'+(up?"升级后":"普通版")+'　·　'+value+' 费</small><p class="line1">'+desc(c,up)+'</p>'+
   (c.halfText?'<p class="line2"><b>半份</b>　'+(up&&c.halfText===c.halfPlusText?"同上":desc(c,up,true))+'</p>':"")+'</section>';
}
function showDetail(){
 const c=book[selected],ix=filtered.indexOf(c),d=$("detail");
 d.hidden=!filtered.length;if(d.hidden)return;
 d.innerHTML='<div class="row space"><span class="eyebrow">'+c.id+'　'+typeText(c)+'　'+c.route+'</span><div class="row">'+
   btn("prev","←","navbtn",ix<1,'aria-label="上一张"')+btn("next","→","navbtn",ix>=filtered.length-1,'aria-label="下一张"')+'</div></div>'+
   paint(c.id,"cardart")+'<h2>'+c.name+'</h2><blockquote>'+c.flavor+'</blockquote>'+detailVersion(c,false)+detailVersion(c,true)+
   '<div class="pairnote"><p><b>搭档</b>'+btn("buddy/"+c.partner,book[c.partner].name,"link")+'　'+c.line+'</p>'+
   '<p><b>先跳过</b>'+c.skip+'</p><p><b>升级理由</b>'+c.reason+'</p></div>'+
   '<div class="row actions">'+btn("test/"+c.id,"上桌试用 ↗","prime")+btn("add/"+c.id,"加入牌组","add")+
   btn("index","回到索引 ↑","link",false,'id="backIndex"')+'</div>';
 d.scrollTop=0;
}
function focusCard(id,scroll=false,track=false){
 if(!book[id])return;
 selected=id;
 if(!filtered.includes(book[id]))reset();
 for(const b of q(".entry")){
   const on=b.dataset.do==="card/"+id;
   b.classList.toggle("current",on);b.setAttribute("aria-pressed",String(on));
 }
 showDetail();
 const row=document.querySelector(".entry.current"),list=$("results");
 if(row){
  const box=row.getBoundingClientRect(),ext=list.getBoundingClientRect();
  if(box.top<ext.top||box.bottom>ext.bottom)list.scrollTop+=box.top-ext.top-70;
 }
 if(scroll&&(phone()||track))$(phone()?"detail":"index").scrollIntoView({block:"start"});
}
$("resetFilters").onclick=reset;
for(const id of ["search","rarity","route","cost","halves"])$(id).oninput=filter;
$("types").onclick=e=>{if(e.target.dataset.type!=null){category=e.target.dataset.type;filter()}};
function num(){$("num").textContent=bag.length}
function renderBag(){
 num();
 $("size").textContent=bag.length+" 张";
 const items=bag.map(x=>book[x.slice(0,3)]),amount=k=>items.filter(c=>c.type===k).length;
 const halves=k=>items.filter(c=>c.type===k&&c.half.length).length;
 $("composition").textContent="攻击 "+amount("攻击")+"　技能 "+amount("技能")+"　能力 "+amount("能力")+"　/　可分饭 "+halves("攻击")+" 攻、"+halves("技能")+" 技";
 $("bag").innerHTML=bag.map((id,i)=>'<div class="bagline"><span class="id">'+String(i+1).padStart(2,"0")+'</span>'+
   '<a class="name" href="#book/'+id.slice(0,3)+'"><small>'+id.slice(0,3)+'</small>'+name(id)+'</a>'+
   btn("promote/"+i,id.endsWith("+")?"还原":"升级")+btn("up/"+i,"↑","",i===0,'aria-label="上移'+name(id)+'"')+
   btn("down/"+i,"↓","",i===bag.length-1,'aria-label="下移'+name(id)+'"')+btn("remove/"+i,"×","",false,'aria-label="移除'+name(id)+'"')+'</div>').join("")||'<div class="empty">背包还空着。从全部牌里选几张试试。</div>';
 $("startDeck").disabled=!bag.length;$("code").value=bag.join(" ");poolList();
}
function poolList(){
 const key=$("bagSearch").value.trim().toLowerCase();
 $("pool").innerHTML=cards.filter(c=>searchable[c.id].includes(key)).map(c=>'<div class="bagline"><span class="id">'+c.id+'</span>'+coin(c.cost)+
    '<a class="name" href="#book/'+c.id+'">'+c.name+' <small>'+c.type+'</small></a>'+btn("add/"+c.id,"加入")+btn("add/"+c.id+"+","升级版")+'</div>').join("")||'<p class="empty">没有找到这张牌。</p>';
}
$("loadDeck").innerHTML=decks.map(d=>option(d.id,d.title)).join("");
$("load").onclick=()=>{bag=decks.find(d=>d.id===$("loadDeck").value).deck.slice();renderBag();say("已载入预组")};
$("bagSearch").oninput=poolList;
$("clearDeck").onclick=()=>{bag=[];renderBag()};
$("selectCode").onclick=()=>{$("code").focus();$("code").select()};
$("import").onclick=()=>{
 const xs=$("code").value.trim().toUpperCase().replaceAll("＋","+").split(/[\s,，、]+/).filter(Boolean);
 if(!xs.length||xs.some(x=>!/^[A-Z][0-9]{2}\+?$/.test(x)||!book[x.slice(0,3)])){say("请检查编号。示例　B01 B02+ B04");return}
 bag=xs;renderBag();say("读入 "+bag.length+" 张");
};
$("startDeck").onclick=()=>{
 if(!bag.length)return;
 const set=readGear();
 roomConfig={id:"own",title:"我的背包",deck:bag.slice(),...set,hint:"按背包顺序发牌。可以保留原序重开，也可以随机洗牌。"};
 go("play/own");
};
function solo(id,plus=false){
 const c=book[id],other=c.partner;
 slot={id:"single",card:id,title:"试用 · "+c.name,hint:"第一手放入本牌和搭档《"+book[other].name+"》。可切换本牌等级，测试用的弃牌堆和消耗堆各预放了一张牌。"+(c.pool==="联机"?" 联机只登记队友资源。":""),
    deck:[id+(plus?"+":""),other,"B01","B02",c.id==="R26"?"U26":"C12","B01","B02","C13","B03","B04","C16","U06","C09"],discard:["C08"],gone:["C11"],
    foes:[{name:"木偶",hp:73,plans:[[4,3],[11],[0,0,8],[18]]},{name:"螃蟹",hp:8,plans:[[3],[0],[6]]}]};
 go("play/single");
}
function presets(){return [...drills,...decks,roomConfig,slot].filter(Boolean)}
function chooser(){
 $("case").innerHTML='<optgroup label="练习题">'+drills.map(d=>option(d.id,d.title)).join("")+'</optgroup>'+
  '<optgroup label="预组与自由试牌">'+[...decks,roomConfig,slot].filter(Boolean).map(d=>option(d.id,d.title)).join("")+'</optgroup>';
 $("case").value=scenario.id;
}
function start(sc,shuffle=false){
 scenario=structuredClone(sc);
 if(shuffle)scenario.seed=++seed;
 if(shuffle)scenario.shuffle=true;
 arena=engine.create(scenario);
 chosen=[];history=[];full="";target=0;
 chooser();renderPlay();
}
$("case").onchange=()=>go("play/"+$("case").value);
$("restart").onclick=()=>start(scenario);
$("shuffle").onclick=()=>start(scenario,true);
$("undo").onclick=()=>{
 if(!history.length)return;
 const old=history.pop();
 arena=old.arena;target=old.target;chosen=[];full="";renderPlay();
};
const meter=(name,value,cls="")=>'<span>'+name+' <strong class="'+cls+'">'+value+'</strong></span>';
function flags(){
 const id=scenario.id,s=arena;let v=returnTo&&id==="single"&&scenario.card===returnTo?btn("returnPhoto","回到这幅画","link"):"";
 if(id==="half")v+=btn("hp",s.foes[0].max===7?"改成 6 血":"改成 7 血")+btn("intent",scenario.foes[0].plans[0][0]===3?"改为来袭 4":"改为来袭 3");
 if(id==="spoon")v+=btn("crab","改为来袭 "+({7:8,8:11,11:7})[scenario.foes[0].plans[0][0]]);
 if(id==="fork")v+=btn("intent",scenario.foes[0].plans[0][0]===12?"改为来袭 13":"改为来袭 12");
 if(id==="half"||id==="whale"||id==="single"){
   const cid=id==="half"?"B02":id==="whale"?"R26":scenario.card;
   const yes=scenario.deck.find(t=>t.slice(0,3)===cid).endsWith("+");
   v+=btn("change/"+cid,(yes?"还原":"升级")+book[cid].name);
 }
 return v;
}
function toggleFlag(what,cid){
 const c=structuredClone(scenario);c.shuffle=false;
 if(what==="crab")c.foes[0].plans[0][0]=({7:8,8:11,11:7})[c.foes[0].plans[0][0]];
 if(what==="hp")c.foes[0].hp=c.foes[0].hp===7?6:7;
 if(what==="intent"){
   const n=c.id==="half"?3:12;
   c.foes[0].plans[0][0]=c.foes[0].plans[0][0]===n?n+1:n;
 }
 if(what==="change"){
   const i=c.deck.findIndex(t=>t.slice(0,3)===cid);
   c.deck[i]=c.deck[i].endsWith("+")?cid:cid+"+";
 }
 start(c);
}
const byUid=uid=>arena.hand.find(c=>c.uid===uid);
function pairable(a,b){
 return a&&b&&book[a.id].type!==book[b.id].type&&book[a.id].half.length&&book[b.id].half.length;
}
function selectCard(uid){
 if(arena.result)return;
 if(chosen.includes(uid))chosen=chosen.filter(v=>v!==uid);
 else if(chosen.length===1&&pairable(byUid(chosen[0]),byUid(uid))&&arena.shares<arena.quota&&!arena.forbidden)chosen.push(uid);
 else chosen=[uid];
 full="";renderPlay();
 if(phone()&&chosen.length){
   const el=$("act"),r=el.getBoundingClientRect();
   if(r.bottom>innerHeight-5||r.top<60)el.scrollIntoView({block:"center"});
 }
}
function face(c){
 const d=book[c.id],s=arena,on=chosen.includes(c.uid),paired=chosen.length===1&&pairable(c,byUid(chosen[0]))&&s.shares<s.quota&&!s.forbidden;
 const base=fee(d,c.up),money=price(arena,c);
 return '<button data-do="hand/'+c.uid+'" data-card="'+c.id+'" aria-pressed="'+on+'" class="handcard '+(paired?"pairable ":"")+(money>arena.energy?"poor":"")+'">'+
  coin(base==="X"?"X":money)+tiny(c.id)+'<span><strong>'+labels(c)+'</strong><span class="sub">'+d.type+(c.wet===s.turn?" · 刚捞起":"")+(c.temp?" · 临时":"")+(c.hold===s.turn?" · 已保留":"")+'</span></span>'+
  '<span class="desc">'+desc(d,c.up)+(d.halfText?'<span class="second">半份　'+desc(d,c.up,true)+'</span>':"")+'</span></button>';
}
function intent(e){
 if(e.hp<=0)return "已退场";
 const hit=Math.floor(e.hit*(e.weak?0.75:1));
 return (e.times?"来袭 "+hit+(e.times>1?" × "+e.times:""):"这轮不攻击")+(e.armor?"　格挡 "+e.armor:"")+(e.weak?"　虚弱 "+e.weak:"")+(e.vuln?"　易伤 "+e.vuln:"");
}
function statusView(){
 const s=arena,hit=s.foes.reduce((n,e)=>n+engine.incoming(e),0),remaining=Math.max(0,s.quota-s.shares);
 return '<div class="meter row">'+meter("回合",s.turn)+meter("生命",s.hp)+meter("能量",s.energy,"energy")+
   meter("本轮已打",s.dmg)+meter("格挡",s.block,"guard")+meter("来袭",hit,hit+s.debt>s.block?"danger":"")+
   meter("可分饭",s.forbidden?0:remaining)+(s.debt?meter("欠账",s.debt,"danger"):"")+
   (s.str?meter("力量",s.str):"")+(s.dex?meter("敏捷",s.dex):"")+'</div>'+
   '<div class="row opponents">'+s.foes.map((e,i)=>btn("target/"+i,'<strong>'+e.name+'　'+e.hp+' / '+e.max+'</strong><span>'+intent(e)+'</span>',"foe",e.hp===0||s.result!=="",'aria-pressed="'+(i===target)+'"')).join("")+'</div>';
}
function tally(cmd){
 // 仅预演不依赖未知牌序的即时数值。遇到选择或隐藏抽取，留给实际出牌。
 const r=step(arena,cmd);
 if(!r.state)return "";
 const t=r.state;
 return '<div class="tally">本次打掉 '+(t.total-arena.total)+' 血　格挡 +'+(t.block-arena.block)+'　剩 '+t.energy+' 费</div>';
}
function preview(){
 const s=arena,parts=chosen.map(byUid);
 if(!parts.length)return '<h3>这一费，分不分？</h3><p>点一张看整份。再点一张不同类型的半份牌，试试合付一费。</p><small>先技能后攻击。再点已选的牌就能松手。</small>';
 const pair=parts.length===2;
 if(pair&&book[parts[0].id].type==="攻击")parts.reverse();
 const error=valid(s,{ids:chosen,target,full});
 const up=pair&&s.boost,boostBoth=engine.balance(s,parts);
 let v='<div class="row space"><h3>'+(pair?"分饭 · "+engine.splitFee(s)+" 费":labels(parts[0])+" · "+price(s,parts[0])+" 费")+'</h3>'+btn("clear","松手","link")+'</div>';
 if(pair&&s.p.whale&&!s.shares&&!up){
   v+='<p class="textgold">蓝鲸形态，哪边吃整份？</p><div class="btns">'+["","技能","攻击"].map(x=>btn("full/"+x,x||"照旧","",false,'aria-pressed="'+(full===x)+'"')).join("")+'</div>';
 }
 if(boostBoth)v+='<p class="textgold">偏心秤把另一张也临时升了级。</p>';
  if(pair&&s.moon)v+='<p class="textgold">半瓶月光，这一对不花能量，两边都吃整份。</p>';
  const instructions=parts.map(part=>{
    const c=boostBoth&&!part.up?{...part,up:true}:part;
   const asHalf=pair&&!up&&full!==book[c.id].type;
   return [c,asHalf,engine.rules(c,asHalf)];
 });
 let helpers=s.hand.filter(c=>c.id==="T01").length, uncertain=false;
 let q=s.hand.length-parts.length;
 for(const [c,half,ops] of instructions){
   v+='<p>'+(pair?'<b class="textgold">'+labels(c)+(half?"半份":"整份")+'　</b>':"")+desc(book[c.id],c.up,half)+'</p>';
   if(ops.some(x=>x.when==="help"||x.op==="drum")){
     v+='<p class="textgold">'+(uncertain?"技能结算后，若手里有补就自动顶班。":helpers?"自动消耗一张补来顶班。":"没有补，只结算基础效果。")+'</p>';
   }
   if(ops.some(x=>x.when==="low"))v+='<p class="textgold">离手后剩 '+q+' 张，'+(q<=1?"能收桌。":"还不能收桌。")+'</p>';
   for(const {op,n} of ops){
     if(op==="make"||op==="gold")helpers+=n;
     if(op==="fish"&&s.deck.at(-1)?.id==="T01")helpers++;
     if(["draw","sink","bury"].includes(op)||(op==="fish"&&(n>1||s.p.echo||s.deck.at(-1)?.think)))uncertain=true;
   }
 }
 if(pair&&!s.shares){
   const bonus=[];
   if(s.relics.includes("L01")||s.relics.includes("L02"))bonus.push("下轮留一张补");
   if(s.p.whale)bonus.push("浪伤 "+s.p.whale);
   if(s.p.apron)bonus.push("护食挡 "+s.p.apron);
   if(s.p.ticket)bonus.push("回 "+s.p.ticket+" 费");
   if(bonus.length)v+='<small>'+bonus.join("　·　")+'</small>';
 }
 if(!pair&&parts[0].id==="T01"&&s.debt)v+='<p class="textgold">本次可减 '+Math.min(s.debt,s.rate)+' 点旧账。</p>';
 if(s.foes.length>1)v+='<p class="mute">当前目标　'+s.foes[target].name+'</p>';
 const dual=!pair&&parts[0].id==="T01";
 const buttons=dual&&!s.p.both?btn("act/hit","敲盆","prime",!!error)+btn("act/block","盖盆","prime",!!error):
  btn("act/hit",pair?"确认分饭":dual?"敲盆也盖盆":"打出整份","prime",!!error);
 const blind=instructions.some(([,small,ops])=>ops.some(x=>["draw","pair","dive","reset","think","twin","bury","hold","sink","trash","return","cash"].includes(x.op)||(x.op==="fish"&&x.n>1)));
 if(!error&&!blind&&!dual&&!(s.p.open&&s.helped===0))v+=tally({ids:chosen,target,full});
 if(!pair&&!s.forbidden&&s.shares<s.quota&&engine.splitFee(s)<=s.energy){
   const others=s.hand.filter(x=>pairable(parts[0],x));
   if(others.length)v+='<div class="friends"><small>选一张一起分饭</small><div class="btns">'+others.map(c=>btn("hand/"+c.uid,labels(c))).join("")+'</div></div>';
 }
 return v+(error?'<p class="red">'+error+'</p>':"")+'<div class="row confirm" id="act">'+buttons+'</div>';
}
const listZone=xs=>xs.length?xs.map(c=>labels(c)).join("、"):"空";
function sideInfo(){
 const s=arena,last=s.deck.at(-1),a=s.ally;
 const state=[];
 if(s.next.patches)state.push("下回合有补");
 if(s.next.draw)state.push("多抽 "+s.next.draw);
 if(s.next.energy)state.push("额外能量 "+s.next.energy);
 if(s.next.fish)state.push("先捞 "+s.next.fish);
 if(s.next.carry)state.push("保留格挡");
 const active=[];
 if(s.boost)active.push(s.moon?"下一对免费，都是整份":"下一对都是整份");
 if(s.quiet)active.push("本轮不能再抽牌");
 if(s.delay)active.push("漏伤转为新账，每补抵 "+s.delay);
 if(s.spikes)active.push("每段反击 "+s.spikes);
 if(s.forbidden)active.push("本轮不能分饭");
 if(s.debt)active.push("结束回合先还 "+s.debt+" 点旧账，亲手补一次抵 "+s.rate);
 const extra=s.active.map(c=>'<li><b>'+labels(c)+'</b>　'+desc(book[c.id],c.up)+'</li>').join("");
 return '<div class="after"><p><b class="textgold">堆底　'+(last?labels(last):"空")+'</b>　抽牌堆 '+s.deck.length+' · 弃牌 '+s.bin.length+' · 消耗 '+s.gone.length+'</p>'+
   (last?'<p>'+desc(book[last.id],last.up)+'</p>':"")+
   '<p>本轮捞起 '+s.fished+'　顶班 '+s.helped+'　亲手补 '+s.patched+'</p>'+
   (active.length?'<p class="textgold">'+active.join(" · ")+'</p>':"")+(state.length?'<p>已预备　'+state.join(" · ")+'</p>':"")+
   (s.active.length?'<p>能力　'+listZone(s.active)+'</p>':"")+
   (Object.values(a).some(Boolean)?'<p>同伴记录　本轮格挡 '+a.block+'，累计送补 '+a.normal+'、升级补 '+a.gold+'、捞牌 '+a.fish+'、额外抽牌 '+a.draw+'</p>':"")+
   '<p id="point">'+s.log.at(-1)+'</p></div>'+
   '<details><summary>遗物、药水与能力</summary><ul class="zone">'+items.filter(x=>s.relics.includes(x.id)||s.potions.includes(x.id)).map(x=>'<li>'+tiny(x.id)+'<b>'+x.name+'</b>　'+x.effect+'</li>').join("")+extra+'</ul></details>'+
   '<details><summary>剩牌与记录</summary><p>抽牌堆按编号排列　'+listZone(s.deck.slice().sort((a,b)=>code(a).localeCompare(code(b))))+'</p><p>弃牌堆　'+listZone(s.bin)+'</p><p>消耗堆　'+listZone(s.gone)+'</p><ol id="log">'+s.log.map(t=>'<li>'+t+'</li>').join("")+'</ol></details>';
}
function renderPlay(){
 const s=arena;
 if(!s.foes[target]?.hp)target=Math.max(0,s.foes.findIndex(e=>e.hp>0));
 $("undo").disabled=!history.length;
 const hint=scenario.shuffle?"已重洗，种子 "+scenario.seed+"。本次不按题面发牌。":scenario.hint;
 $("table").innerHTML='<div class="notice row space"><p><b>'+scenario.title+'</b>　'+hint+'</p><div class="btns">'+flags()+'</div></div>'+
 statusView()+supplies(s)+'<div class="playgrid"><div id="tray">'+(s.result?'<div class="result"><h2>'+(s.result==="win"?"收工！":"这回没接住")+'</h2><p>'+(s.result==="win"?"“人，你刚刚看见没？那一下，咻！”":"“人，别急。这张图我改一笔。”")+'</p><div class="row tableend">'+btn("again","再试一次","prime")+btn("rollback","撤回上一步","",!history.length)+'</div></div>':
   '<div class="row space"><h3>手牌 <small>'+s.hand.length+' / 10</small></h3><small>堆底　'+(s.deck.length?labels(s.deck.at(-1)):"空")+'</small></div><div class="hand">'+(s.hand.map(face).join("")||'<p class="empty">桌上收干净了。</p>')+'</div>')+
   '<div class="row space tableend"><a class="quiet" href="#notes">分饭和顶班怎么结算？</a>'+btn("asBag","把这副牌拿去改","link")+'</div></div>'+
   '<aside class="choicepanel" id="panel">'+(s.result?'<h3>共打掉 '+s.total+' 点生命</h3>':preview()+'<div class="row space">'+btn("end","结束回合")+btn("rollback","撤回","link",!history.length)+'</div>')+sideInfo()+'</aside></div>';
}
function act(cmd){
 const res=step(arena,cmd);
 if(res.error)return say(res.error);
 if(res.need){
   transient={cmd,need:res.need,ids:[]};promptPick();return;
 }
 close();history.push({arena,target});arena=res.state;
 chosen=[];full="";renderPlay();
 if(phone())document.querySelector(".meter").scrollIntoView({block:"start"});
}
function promptPick(){
 const {need,ids}=transient;
 modal('<h3>'+need.title+'</h3><p class="mute">'+(need.optional?"至多":"请选择")+" "+need.n+' 张。数字表示本次选择中的位置。</p>'+
    need.list.map((c,i)=>btn("choose/"+c.uid,coin(fee(book[c.id],c.up))+'<strong>'+labels(c)+' <small>· '+(i+1)+'</small></strong><span class="desc">'+desc(book[c.id],c.up)+'</span>',"pick",false,'aria-pressed="'+ids.includes(c.uid)+'"')).join("")+
    '<div class="row foot">'+btn("commit","确认选择","prime",!need.optional&&ids.length!==need.n)+btn("close","撤销这次出牌")+'</div>');
}
function pick(uid){
 const x=transient;
 if(x.ids.includes(uid))x.ids=x.ids.filter(i=>i!==uid);
 else{if(x.ids.length>=x.need.n)x.ids.shift();x.ids.push(uid)}
 for(const b of q(".pick"))b.setAttribute("aria-pressed",String(x.ids.includes(Number(b.dataset.do.split("/")[1]))));
 document.querySelector('[data-do="commit"]').disabled=!x.need.optional&&x.ids.length!==x.need.n;
}
function commit(){
 const {cmd,ids}=transient;
 act({...cmd,picks:[...(cmd.picks||[]),ids]});
}
function study(){
 const op=pack.open;
 const rows=[["旧稿",op.early.任意],["第一顿饭",op.B00.任意],["只打整份",op.B00.整份],["分一次",op.B00.分一次],...["B01","B02","B03","B04"].map(k=>["升 "+book[k].name,op[k].任意])];
 const table=(head,body)=>'<div class="scroll-x"><table><tr>'+head.map(t=>'<th>'+t+'</th>').join("")+'</tr>'+body.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</table></div>';
 const four=decks.concat([{id:"noWhale",title:"分饭，鲸换围裙"}]).map(d=>{
   const v=pack.long[d.id];return [d.title,...["damage","loss","shares","fished","paid","helpers"].map(k=>v[k].toFixed(1))];
 });
 $("study").innerHTML='<p>深深能把五分成三和二，手一伸，三在你这边。基础攻击打六，防御挡五。把两张一起交给她，只用一费，打三、挡三。</p>'+
 '<div class="row"><a class="btn prime" href="#play/half">从两张牌开始 ↗</a><a href="#play/fork">重开完整起手</a></div>'+
 '<h2>先记住四件事</h2>'+
 '<p><b>分饭</b>　每回合一次，选一张有半份的攻击和一张有半份的技能合付一费。两张同时离手，先技能后攻击，只读各自半份。组合算两张牌，结算完再弃。32 种能分，共 255 对。</p>'+
 '<p><b>顶班</b>　饭盆开场送一张《我补！》，每回合第一次分饭后，下回合再送一张。亲手打能敲或挡。带顶班的整份牌会先消耗手里一张补来加强自己，先用普通补。没有补照样做基本动作。</p>'+
 '<p><b>捞起</b>　抽牌堆底牌常亮。沉底把原件压到最下方，捞起从那里拿牌。空堆不洗，满手不捞，禁止抽牌也能捞。普通抽走不会触发捞起。</p>'+
 '<p><b>收桌</b>　本牌离手后至多剩一张，就能触发。先判定，再执行牌里的增减手牌。写明手牌为空的要一张都不剩。</p>'+
 '<details><summary>遗物、药水、费用和先后顺序</summary>'+items.map(x=>'<p><b>'+x.name+' · '+x.rarity+'</b>　'+x.effect+' '+x.note+'</p>').join("")+
 '<p>初始生命 74，三费，每轮抽五张，手牌上限十张。四打击、四防御、看我的、你先吃，共十张。第一顿补不占五张。回合开始时先收预备的补和临时牌，再捞再抽。手满后停止抽和捞，生成牌放不下则进弃牌堆。</p>'+
 '<p>每段普通伤害加力量，易伤再乘 1.5 向下取整。普通格挡加敏捷。固定效果不吃这些加成，固定伤害照样先扣格挡。虚弱使敌人每段攻击乘 0.75 向下取整。先结算旧账，再处理本轮来袭。</p>'+
 '<p>费用减免只影响整张打出。蓝鲸允许首对选一张吃整份，双整份生效时不多读一次。已经发生的首次不会补发。多张蓝鲸只叠浪伤。临时牌在回合结束时移除。</p></details>'+
 '<h2>只多打一点</h2><p>同一手五张牌，加上饭盆带来的补。闸门 88 血。先保自己不掉血，再看这轮能打掉多少。</p>'+
 '<details><summary>打完再看两种走法</summary>'+table(["来袭","整份最高伤害","分饭最高伤害"],pack.fork)+
 '<p>十二点时，盖盆、防御、你先吃、看我的。新补用来顶班，正好打十二挡十二。</p><p>十三点时，先盖盆，趁手里没有补就打看我的。你先吃再送来一个盆，继续盖头。最后打击与防御分饭，打十一挡十三。</p></details>'+
 '<h2>把勺子交给谁？</h2><p>铁蟹有二十九点血。深深只剩一费，饭盆和偏心秤都带在身上。先不掉血，再试着把这一轮的伤害打高。</p>'+
 '<p><a class="btn prime" href="#play/spoon">有事敲三下 ↗</a></p>'+
 '<details><summary>打过再看两扇窗的区别</summary>'+table(["来袭","不敲盆","喊留白","喊大小姐"],pack.spoon)+
 '<p>来袭七点，喊大小姐多拿一费。用补盖头，整打看我的，再分掉升级打击和防御。偏心秤把防御也升到四挡，合计打十三挡七。</p>'+
 '<p>换成八点，那一手正好漏一点。留白一伸翅膀，八点全挡住了。出门的补可以敲下去，再打一张升级打击，打十二。大小姐这边可以敲盆、你先吃、再敲盆，最后分掉攻击和防御，正好打十一挡八。</p>'+
 '<p>只比较首轮。横线表示没有无伤走法，零表示能无伤但打不出伤害。不同路线可能在下回合多领一张补。</p></details>'+
 '<h2>出门带了一顿饭</h2><p>十张实体牌选五张，再看余下五张最底下是哪张，共 1,260 种。每种枚举合法出牌顺序和提前停手。两项门槛必须在同一条路上达成。以下为能做到的起手数。</p>'+
 table(["选择","打12挡10","打9挡13","打15挡6","最高伤害均值"],rows.map(([t,v])=>[t,v["12/10"],v["9/13"],v["15/6"],v.hit.toFixed(2)]))+
 '<p>旧稿没有开场的《我补！》。本稿给她带了一顿饭。强制分饭会让十种缺搭档的起手无解，最高伤害按零计。任选、只整打、分一次的可行起手会重合。</p>'+
 '<h2>四套牌加上原装饭盆</h2>'+table(["八轮均值","打掉","掉血","分饭","捞牌","亲手补","顶班"],four)+
 '<p>每套固定种子 1 到 64，各走八轮。闸门按十、五乘二、十四、休息叠七甲循环。出牌策略只看当下，偏好分饭、过牌和能力牌。选牌时取第一个合法目标，可选项跳过。末行只把蓝鲸形态换成了第二张围裙兜住。</p>'+
 '<p>试算用来比较启动代价与资源去向，无法推算实机胜率。没有模拟事件、原版遗物、完整怪物行为或真实队友。联机牌只记录送出的资源。本册的演练独立运行，未接入游戏。</p>';
}
document.addEventListener("click",e=>{
 const photo=e.target.closest("[data-photo]");
 if(photo){art(photo.dataset.photo);return}
 const b=e.target.closest("button[data-do]");if(!b||b.disabled)return;
 const [cmd,x]=b.dataset.do.split("/"),i=Number(x);
 switch(cmd){
 case "close":close();break;
 case "card":focusCard(x,true);break;
 case "buddy":focusCard(x);break;
 case "prev":case "next":{const ix=filtered.indexOf(book[selected])+(cmd==="prev"?-1:1);if(filtered[ix])focusCard(filtered[ix].id);break}
 case "index":$("index").scrollIntoView();break;
 case "test":returnTo=phase==="gallery"?x:"";solo(x,phase==="gallery"&&cardFaces&&$("printPlus").checked);break;
 case "add":bag.push(x);num();if(phase==="build")renderBag();say("已装入《"+name(x)+"》　共 "+bag.length+" 张");break;
 case "remove":bag.splice(i,1);renderBag();break;
 case "promote":bag[i]=bag[i].endsWith("+")?bag[i].slice(0,3):bag[i]+"+";renderBag();break;
 case "up":case "down":{const j=i+(cmd==="up"?-1:1);[bag[i],bag[j]]=[bag[j],bag[i]];renderBag();break}
 case "asBag":{
    bag=scenario.deck.slice();num();
    setGear(arena.relics,scenario.potions||[]);
    go("build");break;
 }
 case "hand":selectCard(i);break;
 case "call":act({item:"L10",sister:x});break;
 case "drink":act({item:x});break;
 default:albumClick(cmd,x);break;
 case "hp":case "intent":case "crab":case "change":toggleFlag(cmd,x);break;
 case "target":target=i;renderPlay();break;
 case "clear":chosen=[];full="";renderPlay();if(phone())$("tray").scrollIntoView();break;
 case "full":full=x;renderPlay();break;
 case "act":act({ids:chosen,mode:x,full,target});break;
 case "choose":pick(i);break;
 case "commit":commit();break;
 case "end":act({end:true});break;
 case "again":start(scenario);break;
 case "rollback":$("undo").click();break;
 }
});
window.addEventListener("hashchange",navigate);
/*ALBUM*/
initGear();num();study();navigate();
})();
