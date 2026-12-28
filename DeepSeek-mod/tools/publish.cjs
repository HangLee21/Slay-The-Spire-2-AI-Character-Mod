"use strict";
const fs=require("node:fs");
const path=require("node:path");
const {readCards,root}=require("./card-data.cjs");
const {bench,lines}=require("./openings.cjs");
const {stress}=require("./stress.cjs");
const assert=require("node:assert/strict");
const cards=readCards(),book=Object.fromEntries(cards.map(c=>[c.id,c]));
const decks=require("../design/decks.json"),drills=require("../design/drills.json"),items=require("../design/items.json");
const check=process.argv.includes("--check"),preview=process.argv.includes("--preview");
const events=require("../design/events.json"),talks=require("../design/talk.json");
const {catalog,ancients}=require("./encode-art.cjs");
assert.deepEqual([items.length,events.length,talks.length,ancients.length],[13,3,28,9]);
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const json=x=>JSON.stringify(x,null,2)+"\n";
function save(file,text){
  const p=path.join(root,file);
  if(check){if(!fs.existsSync(p)||fs.readFileSync(p,"utf8")!==text)throw Error("生成物与源码不一致 "+file)}
  else {fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,text,"utf8")}
  console.log(check?"OK":"写入",file);
}
for(const deck of [...decks,...drills]){
  assert.equal(deck.deck.every(id=>!!book[id.slice(0,3)]),true,deck.id);
  if(decks.includes(deck))assert(deck.deck.every(id=>["常规","初始"].includes(book[id].pool)),deck.id);
}
const pack={open:bench(),long:stress(),spoon:require("./spoon.cjs").thresholds()};
const fork=lines(drills.find(x=>x.id==="fork").deck);
const best=(guard,choice)=>Math.max(...fork.filter(x=>x[1]>=guard&&x[2]===choice).map(x=>x[0]));
pack.fork=[12,13].map(g=>[g,best(g,0),best(g,1)]);
for(const [k,o] of Object.entries(pack.open))assert.equal(o.weight,1260,k);
assert.deepEqual(pack.fork,[[12,12,11],[13,8,11]]);
assert.equal(pack.open.B00["任意"]["12/10"],810);
assert.equal(pack.open.B00["整份"]["9/13"],0);
assert.equal(pack.open.B00["分一次"]["9/13"],500);
save("design/cards.json",json(cards));save("design/review/试算.json",json(pack));
const groups={B:"初始",C:"普通",U:"罕见",R:"稀有",A:"先古",M:"联机",T:"衍生"};
const fmt=(c,on=false)=>(on?c.costPlus:c.cost)+" 费 · "+(on?c.plus:c.text);
const tables=(header,data)=>["| "+header.join(" | ")+" |","| "+header.map(()=>"---").join(" | ")+" |",...data.map(row=>"| "+row.join(" | ")+" |")].join("\n");
const md=[];
md.push("# 深深 · 你那份是三\n\n**DeepSeek 角色牌设计册 · 绘本版**　[交互牌册与试牌桌](../深深-卡牌设计册.html)　[人物小传](../深深-你那份是三.md)　[规则](规则.md)　[试算](review/试算.md)");
md.push("> “做数学题还看人啊？”\n>\n> “做题不看。分饭看。”");
md.push("跟[留白的手记](../../留白-角色设计手记.md)学了一招，让她在起手就做一件平时会做的事。深深先把饭往你这边拨，再把少算的一口自己补回来。先试[只多打一点](../深深-卡牌设计册.html#play/fork)，同一手牌，把来袭从十二调到十三。");
md.push("## 怎么读这副牌\n\n93 种牌，33 攻击、41 技能、19 能力。常规奖励 81 种，另有 4 种初始、2 种先古、5 种联机、1 种衍生。开局四打击、四防御、一张看我的、一张你先吃，共 10 张。初始生命暂取 74。");
md.push("每回合有 **一次分饭**。把写有半份的一张攻击和一张技能合付一费，先读技能半份，再读攻击半份。17 种攻击和 15 种技能可以两两搭成 255 对。其他牌只能用整份。升级保持搭档资格。");
md.push("**顶班**自动消耗手里一张《我补！》换额外效果，没有就只做基本动作。**捞起**从可见的抽牌堆底拿牌，空堆不洗。**收桌**看本牌离手后手里是否最多剩一张。先古、联机、衍生各走自己的入口。");
md.push("## 饭盆之外\n\n[全部遗物、药水与奇遇](随身物品与奇遇.md)　[先古之民对白](先古之民对白.md)　[离线画廊](../深深-卡牌设计册.html#gallery)");
for(const kind of ["遗物","药水"])md.push(tables([kind,"来源","效果","小事"],items.filter(x=>x.kind===kind).map(x=>["["+x.name+"](../art/items/"+x.id+".png)",x.source,x.effect,x.note])));
md.push("## 四条拿牌思路\n\n"+tables(["路线","试法","试验牌组"],decks.slice(1).map(x=>[x.title,x.hint,x.deck.map(id=>book[id].name).join("、")])));
md.push("## 逐牌查表\n\n每组的最后一栏写普通与升级后的半份。没有箭头时，升级前后相同。横线表示不能分饭。后半册有 93 条搭配、跳过理由、升级取舍和人物小戏。");
for(const [prefix,title] of Object.entries(groups)){
 const sub=cards.filter(c=>c.id[0]===prefix);
 const rows=sub.map(c=>["["+c.id+"](../art/cards/"+c.id+".png)","**"+c.name+"**",c.type+" · "+c.route,fmt(c),fmt(c,true),c.halfText?c.halfText+(c.halfText===c.halfPlusText?"":" → "+c.halfPlusText):"—"]);
 md.push("### "+title+" · "+sub.length+" 种\n\n"+tables(["号","牌名","类型与用法","整份","整份＋","半份 → 半份＋"],rows));
}
md.push("## 选牌时，深深坐在你旁边");
for(const c of cards)md.push("### "+c.id+"　"+c.name+"\n\n> "+c.flavor+"\n\n- 和 **"+c.partner+" "+book[c.partner].name+"** 一起用　"+c.line+"\n- 什么时候放过　"+c.skip+"\n- 升级能换来什么　"+c.reason);
md.push("## 稿件边界\n\n现阶段为中文牌池与离线演练。沿用[两边](../../GPT-mod/design/data/cards.json)[牌册](../../Claude-mod/design/卡牌设计稿.md)的牌池规模和编号习惯。普通与升级共用一张原画。该版本可在浏览器离线试牌，未接入游戏。联机只登记给队友的资源。");
save("design/卡牌设计稿.md",md.join("\n\n")+"\n");
const notes=[];
const current=pack.open.B00;
notes.push("# 饭盆的第一顿 · 试算记录\n\n[重开那一手](../../深深-卡牌设计册.html#play/fork)　[牌表](../卡牌设计稿.md)　[结算顺序](../规则.md)　[全部计数](试算.json)");
notes.push("## 多一口饭以后\n\n最初想让她先分饭，明天再回一张补。这样第一轮即使凑对，也没有任何一手能同时打十二挡十。她出门本来就说带了一顿饭，于是把这顿提前发到手里，开局额外给一张《我补！》。往后的补，仍要靠今天分饭挣。");
const show=([name,x])=>[name,x.possible,x["10/10"],x["12/10"],x["9/13"],x["15/6"],x["18/0"],x.hit.toFixed(2),x.block.toFixed(2)];
notes.push(tables(["方案","存在这条路","打10挡10","打12挡10","打9挡13","打15挡6","打18","均值最高伤","均值最高挡"],[
 ["旧稿，无开场补",pack.open.early["任意"]],["本稿，任选",current["任意"]],["本稿，只整打",current["整份"]],["本稿，分一次",current["分一次"]],
 ...["B01","B02","B03","B04"].map(k=>["只升一张"+book[k].name,pack.open[k]["任意"]])
].map(show)));
notes.push("把十张实体牌中的五张拿在手上，剩余五张各自有机会成为可见底牌，共 252 × 5 ＝ 1,260 种。开局的补不占那五张。按同名同级手牌与底牌分组加权，未升级时共有 "+current.groups+" 组。每手遍历所有支付得起的顺序，含零费补的两种用法、顶班、一次分饭与提前停手。只有《你先吃》半份从已知底部取牌，初始套不摸暗牌。没有把下一回合的补折成伤害。");
notes.push("每项门槛都要在一条路径里同时满足。最高伤和最高挡分开求。强制分一次有十种情况找不到对子，均值仍按全部 1,260 种作分母，无解记零。只整打与分一次两行可能覆盖同一手，不能相加。以上是固定门槛的开局数量，不估算整局胜率。");
notes.push("**这顿饭值得给。** 现在打十二挡十有 810 种起手能做到，强制分饭只剩 500 种。换成打九挡十三，恰好有 500 种能分，单靠整份一手也过不了。升级也有分歧。若想打十八，升打击比升看我的多解决 "+(pack.open.B01.任意["18/0"]-pack.open.B03.任意["18/0"])+" 手。只求平均最高伤，却是升级看我的更高。");
notes.push("## 同一手，多一拳的零头\n\n一打击、两防御、看我的、你先吃，底下是打击，另有出门那张补。三费，闸门 88 血，优先无伤，再尽量多打。");
notes.push(tables(["来袭","只用整份时最多打","分一次时最多打"],pack.fork));
notes.push("**来袭 12。** 用出门的补盖头，防御，整张打你先吃，刚领到的补替看我的顶班。格挡 3＋5＋4，伤害 8＋4。\n\n**来袭 13。** 用补盖头，先打看我的，趁手里没有补就不会自动顶班。再打你先吃，把新补也盖到头上。最后把打击和防御分掉。格挡 3＋4＋3＋3，伤害 8＋3，下回合还多一张补。两次只改敌人的攻击。");
notes.push("## 两扇窗户，一把勺子");
notes.push("在[有事敲三下](../../深深-卡牌设计册.html#play/spoon)里，只余一费，手上是升级打击、防御、看我的、你先吃、鱼雷和开局的补。带饭盆、偏心秤、小钢勺。把响动放在出牌之前，分别枚举不敲、喊留白、喊大小姐三种情况。两种支援都不吃手牌，不改变出牌次数，能在开场领取。");
notes.push(tables(["来袭","不敲","留白","大小姐"],pack.spoon));
notes.push("表中是无伤时的首轮最高伤害。横线表示无法无伤。对面二十九点血，这手牌无法提前击杀。现在喊姐姐会用掉这场唯一的机会，表里没有给把勺子留到下一轮的选择定价。[逐条出牌顺序](两扇窗户.json)　[枚举代码](../../tools/spoon.cjs)");
save("design/review/两扇窗户.json",json(require("./spoon.cjs").choices()));
notes.push("## 五套牌各走八回合");
const trialRows=[...decks.map(x=>[x.id,x.title]),["noWhale","分饭，鲸换成围裙兜住"]].map(([id,name])=>{
 const x=pack.long[id];return [name,...["damage","loss","openDebt","shares","fished","paid","helpers"].map(k=>x[k].toFixed(2)),x.long];
});
notes.push(tables(["同一批种子","扣敌血","自身掉血","尚欠","分饭","捞牌","亲手补","顶班","最长单轮行动"],trialRows));
const x=pack.long.share,y=pack.long.noWhale;
notes.push("种子 1 到 64，各跑 8 轮。敌人血量 9,999，每四轮重复打十、打五两段、打十四、停手并叠甲七。玩家血量设 1,000 以免中断。用牌优先级只看当前手牌、能量、意图与场上状态，遇到必须选择时取首个合法项，可选项默认跳过。出牌优先级偏爱分饭、能力、过牌。各套牌长度不同，只用来观察是否经常启动、能不能花掉资源。");
notes.push("带鲸的 64 局里，"+x.first+" 局首轮变身，"+x.cast+" 局在八轮内完成变身，平均每局触发 "+x.triggers.toFixed(2)+" 次首份浪伤。把它原位换成第二张围裙兜住，八轮平均少打 "+(x.damage-y.damage).toFixed(2)+"，也少掉 "+(x.loss-y.loss).toFixed(2)+" 血。分饭的次数和整手次序会一起变。这组对照只描述这套出牌策略。试打时尤其该留意前两轮就要硬吃大招的地图。");
notes.push("## 容易误会或打转的地方");
notes.push([
  "1. **假装每轮都能白嫖。** 顶班要消耗手中的补，甩锅和重新生成至多退回它们那一费，后者还消耗自身。饭点闹钟和饭盆在回合切换时送牌，自动洗碗机只送格挡。还有一只每轮只响应第一次消耗。不能把本轮消耗补的收益当作新一轮的补。",
  "2. **一轮分很多回。** 开小灶和再添双筷子都消耗。长期饭票、免费分饭、鲸浪和初始盆只认第一次。额外次数本身不会退费。两副碗筷送的临时牌回合结束移除。",
  "3. **抽空自己。** 装睡以后照样能捞。空堆不能靠打捞洗牌。零费牌中能抽、捞或送能量的主动效果都要消耗、依赖有限次数或依赖击杀。落到零费的《船锚打击》仍需要额外减费来源。《撤回上一句》不能捞回任何同名牌。",
  "4. **先拿什么。** C16 和 U16 的半份都只捞一张。整张前者从底部取一张再抽，后者全从底部拿。手上已经装睡就挑后者。U30 和 U31 都靠补，但亲手敲与顶班互斥。C12 和 C15 都能零费挡，前者要手牌少，后者能主动送走一张牌。",
  "5. **别把消耗当作绝对保险。** 如果外部效果能移除消耗，零费回能、重复打捞、洗牌时机都要在真实游戏里重新查。随机跑通、同名牌核对与这一轮人工推演均不能排除所有外部组合。"
].join("\n\n"));
notes.push("## 如何复核\n\n在 DeepSeek-mod 目录执行 `node tests/school.cjs` 验证 93 种牌的两个等级、17 × 15 组搭档的四种升级组合、普通分饭和双整份的选中顺序、七类关键边界与随机行动。执行 `node tools/publish.cjs --check` 重新枚举起手、比较牌组并核对文件。\n\n[枚举代码](../../tools/openings.cjs) · [八轮试打](../../tools/stress.cjs) · [结算器](../../web/school.js) · [断言](../../tests/school.cjs)");
save("design/review/试算.md",notes.join("\n\n")+"\n");
const journey=["# 潮线饭铺 · 随身物品与奇遇",
 "[跟她走一趟](../深深-卡牌设计册.html#adventure/E01)　[先古之民对白](先古之民对白.md)　[组牌](../深深-卡牌设计册.html#build)　[牌表](卡牌设计稿.md)",
 "“人，这把我带你！”\n\n“万一打不过呢？”\n\n“……哐哐！”",
 "## 先把饭盆带上",
 "饭盆和饭盒二选一。三瓶药水各带一个，主动使用不占出牌次数，喝掉后这场不会回来。试牌桌可以撤回，重开恢复原始行李。奇遇的改动只发生在这次旅途副本里。"];
for(const kind of ["遗物","药水"]){
 journey.push("## "+kind);
 for(const x of items.filter(x=>x.kind===kind)){
   journey.push("### ["+x.id+"　"+x.name+"](../art/items/"+x.id+".png)　·　"+x.rarity+"\n\n> "+x.flavor+"\n\n**"+x.source+"**　"+x.effect+"\n\n"+x.limit+"\n\n"+x.note);
 }
}
journey.push("## 一路上可能遇见的事\n\n每幕的事件一局至多出现一次。离开也算走过。离线册可跳到任意一幕，点击撤回能回到最近一次选择之前。下文含结局。");
for(const e of events){
 journey.push("### ["+e.title+"](../深深-卡牌设计册.html#adventure/"+e.id+")　·　"+e.place+"\n\n[看原画](../art/story/"+e.id+".png)　"+e.scope+"\n\n"+e.text.join("\n\n"));
 for(const c of e.choices){
   journey.push("#### "+c.label+"\n\n**"+c.effect+"**　"+c.condition+"\n\n"+c.end.join("\n\n"));
   if(c.id==="E03A"){
     const world=require("../web/journey.js")(cards,events,talks);
     const s=world.start({deck:decks[0].deck,relics:["L01","L10"],potions:[]});
     journey.push("> 带着小钢勺　"+world.resolve(s,e.id,c.id).state.seen.E03.notes.at(-1));
   }
 }
 journey.push("#### 离开\n\n"+e.leave);
}
save("design/随身物品与奇遇.md",journey.join("\n\n")+"\n");
const conversations=["# 深深与先古之民","[翻到第一处](../深深-卡牌设计册.html#adventure/N01)　[回到饭铺](随身物品与奇遇.md)",
 "九处相遇，二十八段对话。次数按见到这位先古之民的顺序计。专属对话优先，用完后回到可复用段。画面留给深深和她手里的小东西，对话的另一方在画外。"];
for(const a of ancients){
 const variants=talks.filter(x=>x.id===a.key);
 conversations.push("## ["+variants[0].name+"　·　"+a.title+"](../深深-卡牌设计册.html#adventure/"+a.id+")\n\n[原画](../art/story/"+a.id+".png)");
 for(const t of variants)conversations.push("### 第 "+(t.visit+1)+" 次"+(t.rep?"起可复用":"")+"\n\n"+t.lines.map(x=>"**"+x.speaker+"**　"+x.line).join("\n\n"));
}
save("design/先古之民对白.md",conversations.join("\n\n")+"\n");
const gallery=["# 深深的原画目录","[牌面与效果](../深深-卡牌设计册.html#gallery/faces)　[旅途](../深深-卡牌设计册.html#adventure/E01)　[设计手记](../深深-角色设计手记.md)",
 "点缩略图打开原始 PNG。编号旁的画名通往绘制记录。原画没有嵌入费用和效果，改数值时可以保留同一幅画。"];
for(const [k,title] of [...Object.entries(groups),["L","遗物"],["P","药水"],["E","奇遇"],["N","先古之民"]]){
 const shots=require("./encode-art.cjs").arts.filter(a=>a.id[0]===k);
 gallery.push("## "+title+"　·　"+shots.length);
 const tile=a=>a?"[!["+a.id+"　"+a.name+"](../art/"+a.dir+"/"+a.id+".png)](../art/"+a.dir+"/"+a.id+".png)<br>"+a.id+"　["+a.name+"](../art/prompts/"+a.dir+"/"+a.id+".json)":"";
 const cols=["E","N"].includes(k)?2:3;
 for(let i=0;i<shots.length;i+=cols){
   const row=Array.from({length:cols},(_,j)=>tile(shots[i+j]));
   gallery.push("| "+row.join(" | ")+" |\n| "+row.map(()=>":---:").join(" | ")+" |");
 }
}
save("design/原画目录.md",gallery.join("\n\n")+"\n");
save("art/画名.js","window.ART_TITLES="+json(Object.fromEntries(require("./encode-art.cjs").arts.map(a=>[a.id,a.name]))).trim()+";\n");
if(!process.argv.includes("--data-only")){
 const {data:images,index}=catalog(!preview);
 if(!preview)save("art/图稿索引.json",json(index));
 const scenes=Object.fromEntries(Object.entries(index).map(([k,v])=>[k,v.scene]));
 const data={cards,items,decks,drills,pack,events,talks,ancients,scenes};
 const ui=read("web/cards.js").replace("/*ALBUM*/",()=>read("web/album.js"));
 new Function(ui);
 const portraits={EGG:"art/等一下，我在松了.png",DOOR:"art/那，鱼能进来吗.png"};
 const safeJSON=v=>JSON.stringify(v).replace(/</g,"\\u003c");
 const template=read("web/cards.html")
   .replace("/*STYLE*/",()=>read("web/cards.css")+"\n"+read("web/album.css"))
   .replace("/*ENGINE*/",()=>read("web/school.js")+"\n"+read("web/journey.js"))
   .replace("/*UI*/",()=>ui);
 if(!preview){
   const paths=Object.fromEntries(Object.entries(index).map(([key,entry])=>[key,entry.file]));
   const linked=template.replace('img-src data: blob:','img-src file: \'self\' data: blob:')
    .replace("<title>深深","<title>轻量画册 · 深深")
    .replace("<body>",'<body class="lightreader">')
    .replace("<span>DeepSeek</span>","<span>轻量画册</span>")
    .replace("深深　·　卡牌与旅途画册","深深　·　轻量画册　/　原画按需读取")
    .replace("@EGG@",portraits.EGG).replace("@DOOR@",portraits.DOOR)
    .replace('id="door"','id="door" loading="lazy"')
    .replace("/*DATA*/",()=>safeJSON({...data,images:paths,linked:true}));
   save("深深-轻量画册.html",linked);
 }
 // 按图片逐段写入或比较，避免把所有图片反复拼成超长的 UTF-16 字符串。
 function* parts(){
   const pieces=template.split(/(@EGG@|@DOOR@|\/\*DATA\*\/)/);
   assert.equal(pieces.length,7);
   for(const tag of pieces){
     if(tag==="@EGG@"||tag==="@DOOR@"){
       yield "data:image/png;base64,";
       yield fs.readFileSync(path.join(root,portraits[tag.slice(1,-1)])).toString("base64");
     }else if(tag==="/*DATA*/"){
       yield safeJSON(data).slice(0,-1)+',"images":{';
       let sep="";
       for(const [key,payload] of Object.entries(images)){
         yield sep+safeJSON(key)+':"';yield payload;yield '"';sep=",";
       }
       yield "}}";
     }else yield tag;
   }
 }
 const dest=preview?"output/画册试读.html":"深深-卡牌设计册.html";
 const file=path.join(root,dest),temp=file+".part-"+process.pid;
 const fd=fs.openSync(check?file:temp,check?"r":"wx");
 let total=0;
 try{
   for(const piece of parts()){
     const bytes=Buffer.from(piece,"utf8");
     if(check){
       const buf=Buffer.allocUnsafe(bytes.length);
       assert.equal(fs.readSync(fd,buf,0,bytes.length,null),bytes.length,dest);
       if(!buf.equals(bytes))throw Error("生成物与源码不一致 "+dest+" @ "+total);
     }else fs.writeFileSync(fd,bytes);
     total+=bytes.length;
   }
   assert.equal(fs.fstatSync(fd).size,total,dest);
 }finally{fs.closeSync(fd)}
 if(!check)fs.renameSync(temp,file);
 console.log(check?"OK":"写入",dest,total,"字节");
}
