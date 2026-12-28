import fs from "node:fs/promises";
import path from "node:path";
import { Workbook, SpreadsheetFile } from "@oai/artifact-tool";
const [root,outDir]=process.argv.slice(2);
const src=path.join(root,'design/data');
const get=async n=>JSON.parse(await fs.readFile(path.join(src,n+'.json'),'utf8'));
const [cards,items,decks,events,links,traces,rules,story,talk,ports,opening]=await Promise.all(['cards','items','decks','events','integration','traces','rules','story','talk','ports','opening'].map(get));
const byId=Object.fromEntries(cards.map(c=>[c.id,c]));
const n=cards.length+4;
const w=Workbook.create();
const titles=['缺口总览','卡牌','混搭样例','回合推演','遗物药水','原版联动','问号房','角色对白','结算规则','拿牌判断','首手比较'];
const [home,card,combo,trace,item,link,ev,storySheet,rule,portSheet,measure]=titles.map(x=>w.worksheets.add(x));
const dark='#393350',purple='#5B437F',secondary='#16665F',light='#F5F3FA',aqua='#ECF6F4',ink='#27243A',minor='#58566D',line='#D3CDDF',amber='#FFF0C9',olive='#865412';
const font=(color=ink,bold=false,size=10)=>({name:'Arial',size,bold,color});
const col=i=>String.fromCharCode(65+i);
const block=(s,a)=>s.getRange(a);
const set=(s,a,v)=>block(s,a).values=[[v]];
const fm=(s,a,v)=>block(s,a).formulas=[[v]];
const style=(s,a,opts)=>{block(s,a).format=opts};
const h=(s,a,v)=>block(s,a).format.rowHeightPx=v;
const grid=(s,a,v)=>block(s,a).values=v;
const len=s=>Array.from(String(s??'')).reduce((n,v)=>n+(v.charCodeAt(0)>255?1:.56),0);
const wrapCount=(v,width)=>String(v??'').split('\n').reduce((a,line)=>a+Math.max(1,Math.ceil(len(line)/Math.max(1,Math.floor((width-17)/14.4)))),0);
const bad=(s,a,condition)=>block(s,a).conditionalFormats.addCustom(condition,{fill:'#FCE1E4',font:{bold:true,color:'#942D3F'}});
const starter=cards.map(c=>c.count??0);
function start(s,t,cols,end,sub='',noteColumn=1){
  s.showGridLines=false;
  let last=col(cols.length-1);
  let all=block(s,'A1:'+last+end);
  all.format={font:font(),rowHeightPx:28,verticalAlignment:'center',horizontalAlignment:'left'};
  for(let i=0;i<cols.length;i++)block(s,col(i)+'1:'+col(i)+end).format.columnWidthPx=cols[i];
  h(s,'A1',9);h(s,'A2',37);h(s,'A3',12);
  set(s,'A2',t);block(s,'A2').format.font=font(dark,true,14);
  block(s,'A2:'+last+'2').format.borders={bottom:{style:'thin',color:purple}};
  if(sub){set(s,col(noteColumn)+'2',sub);block(s,col(noteColumn)+'2').format.font=font(minor,false,10)}
}
function head(s,num,labels,bg=dark){
  let a='A'+num+':'+col(labels.length-1)+num;
  grid(s,a,[labels]);
  style(s,a,{fill:bg,font:font('#FFFFFF',true),rowHeightPx:34,horizontalAlignment:'center',verticalAlignment:'center',wrapText:false,borders:{insideVertical:{style:'thin',color:'#FFFFFF'}}});
}
function body(s,row,rows,cols,opts={}){
  const z=col(cols.length-1),e=row+rows.length-1;
  const whole='A'+row+':'+z+e;
  grid(s,whole,rows);
  block(s,whole).format.wrapText=true;
  block(s,whole).format.borders={insideVertical:{style:'thin',color:'#E8E4EF'}};
  for(let i=0;i<rows.length;i++){
    const r=i+row;
    const rRange=block(s,'A'+r+':'+z+r);
    rRange.format.fill=i%2?(opts.tint||light):'#FFFFFF';
    const nr=Math.max(...rows[i].map((v,j)=>wrapCount(v,cols[j])));
    rRange.format.rowHeightPx=Math.max(opts.minHeight??36,nr*21+14);
  }
  const a=block(s,'A'+row+':A'+e);
  a.format.font=font(opts.accent||purple,true);
  if(opts.numbers) for(let x of opts.numbers){
    const rg=block(s,x+row+':'+x+e);rg.format.horizontalAlignment='right';rg.setNumberFormat('0_);[Red]-0_);0_);@');
  }
  if(opts.center) for(let x of opts.center)block(s,x+row+':'+x+e).format.horizontalAlignment='center';
}
function tab(s,t,subtitle,headers,widths,rows,name,opts={}){
  start(s,t,widths,rows.length+4+(opts.extra??0),subtitle,opts.nc??1);
  const z=col(headers.length-1),end=rows.length+4;
  head(s,4,headers,opts.bg??dark);
  body(s,5,rows,widths,opts);
  const table=s.tables.add('A4:'+z+end,true,name);
  table.style="TableStyleLight1";table.showFilterButton=true;
  head(s,4,headers,opts.bg??dark);
  s.freezePanes.freezeRows(4);
  if(opts.frozen!==0)s.freezePanes.freezeColumns(opts.frozen||1);
  return end;
}
const nice=c=>c.name;
const tokens=xs=>xs.length ? xs.join('、') : '独立使用';
const cWidths=[148,77,84,81,86,78,68,88,324,321,169,137,174,144,315,278,110,128];
tab(card,'卡牌明细','淡黄色列填写带几张，默认开局十张。蓝字为可调费用。按“能补什么”筛选。“拿牌判断”页有按战况编排的建议。',
 ['牌名','编号','带几张','来源','稀有度','类型','费','升级费','基础效果','升级后效果','能补什么','可利用','可提供（基础版）','搭档','配合方式','何时跳过','原版标签','直接给格挡'],cWidths,
 cards.map(c=>[c.name,c.id,c.pool=='衍生'?null:(c.count??0),c.pool,c.rarity,c.type,c.cost,c.costPlus,c.text,c.text===c.plus?'效果不变，费用降低。':c.plus,tokens(c.roles),tokens(c.inputs),tokens(c.outputs),nice(byId[c.partner]),c.line,c.pass,c.tags.join('、')||'—',c.gainsBlock?'是':'否']),'LiuBaiCards',{frozen:2,numbers:['C','G','H'],center:['B','D','E','F','Q','R'],nc:3});
const pick=block(card,'C5:C'+(n-1));
pick.format.fill=amber;pick.format.font=font(olive,true);
pick.setNumberFormat('0;[Red]-0;"·"');
block(card,'G5:H'+n).format.font=font('#235F99',true);
block(card,'J5:J'+n).format.font=font(secondary);
block(card,'P5:P'+n).format.font=font(minor);
block(card,'C'+n).format.fill='#E4E3EB';
const wholeInput=(s,a,b,lo,hi)=>s.dataValidations.add({range:a+':'+b,rule:{type:'whole',operator:'between',formula1:lo,formula2:hi}});
wholeInput(card,'C5','C'+(n-1),0,999);
const xRow=cards.findIndex(c=>c.cost==='X')+5;
wholeInput(card,'G5','H'+(xRow-1),0,99);
wholeInput(card,'G'+(xRow+1),'H'+n,0,99);
block(card,'F5:F'+n).dataValidation={rule:{type:'list',values:['攻击','技能','能力']}};
block(card,'E5:E'+n).dataValidation={rule:{type:'list',values:['普通','罕见','稀有','先古','基础','衍生']}};
block(card,'D5:D'+n).dataValidation={rule:{type:'list',values:['初始','常规','先古','联机','衍生']}};
bad(card,'B5:B'+n,'COUNTIFS($B$5:$B$'+n+',B5)>1');
for(const [text,fg,bg] of [['先古','#684510','#F9E7B9'],['稀有','#764711','#FEF3DC'],['罕见','#194C86','#E6F1FC'],['衍生','#425C5A','#E1F4EE']]){
 block(card,'E5:E'+n).conditionalFormats.add('containsText',{text,format:{font:{color:fg,bold:true},fill:bg}});
}
const roleMap=[
 ['单攻','含自动打最低生命的效果。需要点杀时再看目标限制。'],
 ['群攻','群怪房看首轮能不能打出。能力牌的持续群伤需要启动。'],
 ['爆发','看费用、易伤窗口、保留或多段，不按稀有度硬拿。'],
 ['格挡','先找能马上挡住的牌，再考虑以挡转攻。'],
 ['减伤','虚弱和减力量都能缓解压力，留意人工制品与攻击段数。'],
 ['易伤','先有能兑现的攻击，才值得继续补易伤。'],
 ['过牌','这是含抽牌效果的张数。含条件抽牌与次回合抽牌。'],
 ['筛牌','检查手牌有无可弃素材。控顶置弃不能触发主动弃手牌。'],
 ['检索','用来找指定类型或关键牌。牌堆位置决定是否有目标。'],
 ['回收','弃牌堆回收到手与回到牌顶的速度不同。'],
 ['控顶','下回合起手或本回合立即抽取，都能兑现排顶。'],
 ['回费','含减费、免费和下回合能量，不能当成即时净回费。'],
 ['精简','消耗只影响本场，不能代替爬塔途中永久删牌。'],
 ['跨回合','用收笔、保留和预存资源协调下个回合。'],
 ['成长','先解决眼前伤害，再靠解结、消耗或力量打长战。']
];
const ref=x=>"'卡牌'!$"+x+"$5:$"+x+"$"+n;
const count=(...xs)=>'=COUNTIFS('+xs.join(',')+')';
const widths=[153,88,88,88,93,101,420];
start(home,'留白的卡池',widths,33,'v0.3.0   到“卡牌”页试组。筛选“成长”可找白龙形态等长战选项。拿牌判断和首手比较在最后两页。',1);
home.tabColor=dark;card.tabColor='#7664A7';
head(home,4,['常规牌池','攻击','技能','能力','总计','原费为0','筛选口径']);
const gridInfo=[['普通','基础、先古、联机、衍生均不计入此表。'],['罕见','药水的未来？按稀有度和类型抽取升级候选。'],['稀有','含三费白龙形态。先古牌由独立奖励发放。']];
for(let i=0;i<3;i++){
 let r=5+i;set(home,'A'+r,gridInfo[i][0]);set(home,'G'+r,gridInfo[i][1]);
 for(let j=1;j<4;j++)fm(home,col(j)+r,count(ref('D'),'"常规"',ref('E'),'$A'+r,ref('F'),col(j)+'$4'));
 fm(home,'E'+r,'=SUM(B'+r+':D'+r+')');
 fm(home,'F'+r,count(ref('D'),'"常规"',ref('E'),'$A'+r,ref('G'),0));
 if(i%2)block(home,'A'+r+':G'+r).format.fill=light;
}
set(home,'A8','常规合计');
for(let j=1;j<=5;j++)fm(home,col(j)+'8','=SUM('+col(j)+'5:'+col(j)+'7)');
set(home,'G8','按卡牌种类计数。同一张牌的升级版不另算一种。');
style(home,'A8:G8',{fill:'#E4DFF1',font:font(dark,true),rowHeightPx:33});
h(home,'A9',13);
head(home,10,['试组牌','攻击','技能','能力','总张数','原费为0','试组说明'],secondary);
set(home,'A11','已选入牌组');
for(let j=1;j<=3;j++)fm(home,col(j)+'11','=SUMIFS('+ref('C')+','+ref('F')+','+col(j)+'$10,'+ref('D')+',"<>'+'衍生")');
fm(home,'E11','=SUM(B11:D11)');
fm(home,'F11','=SUMIFS('+ref('C')+','+ref('G')+',0,'+ref('D')+',"<>'+'衍生")');
set(home,'G11','含重复牌。费用按未升级版本。建议见“拿牌判断”。');
style(home,'A11:G11',{fill:aqua,font:font(secondary,true),rowHeightPx:35});
h(home,'A12',13);
head(home,13,['想补什么','普通','罕见','稀有','可选种数','已带张数','拿牌时要看什么']);
for(let i=0;i<roleMap.length;i++){
 const r=i+14;
 set(home,'A'+r,roleMap[i][0]);set(home,'G'+r,roleMap[i][1]);
 const cond='"*"&$A'+r+'&"*"';
 for(let j=1;j<=3;j++)fm(home,col(j)+r,'=SUMPRODUCT(--('+ref('D')+'="常规"),--('+ref('E')+'='+col(j)+'$13),--ISNUMBER(SEARCH($A'+r+','+ref('K')+')))');
 fm(home,'E'+r,'=SUM(B'+r+':D'+r+')');
 fm(home,'F'+r,'=SUMIFS('+ref('C')+','+ref('K')+','+cond+','+ref('D')+',"<>'+'衍生")');
 if(i%2)block(home,'A'+r+':G'+r).format.fill=light;
 h(home,'A'+r,len(roleMap[i][1])>26?48:32);
}
for(const a of ['B5:F8','B11:F11','B14:F28']){
 const x=block(home,a);x.setNumberFormat('0_);[Red]-0_);0_);@');x.format.horizontalAlignment='right';
}
for (const a of ['G5:G8','G11:G11','G14:G28'])block(home,a).format.wrapText=true;
block(home,'A5:A7').format.font=font(dark,true);
block(home,'A14:A28').format.font=font(purple,true);
block(home,'F14:F28').format.font=font(secondary,true);
block(home,'F14:F28').format.fill=aqua;
h(home,'A29',10);
set(home,'A30','阅读口径');set(home,'B30','同一张牌可以补几个缺口。不要把各行合计当作一副牌的总张数。');
set(home,'A31','适用版本');set(home,'B31','游戏 v0.115.0，BaseLib v3.4.10。新版按模拟局面调校，尚待实战复核。');
block(home,'A30:A31').format.font=font(purple,true);block(home,'B30:B31').format.font=font(minor);
bad(home,'B5:C5','B5<3');bad(home,'B6:D7','B6<3');bad(home,'E5','E5<8');


const deckList=d=>{
 const counts={};for(const k of d.cards){const nm=byId[k].name+((d.plus||[]).includes(k)?'+':'');counts[nm]=(counts[nm]||0)+1}
 return Object.entries(counts).map(([k,v])=>k+(v>1?'×'+v:'')).concat(d.extra?[d.extra]:[]).join('、')
};
tab(combo,'混搭样例','每行都是可调整的测试牌组。看当前压力、放弃的选项和改拿另一张牌的理由。',
 ['场景','遗物','取舍','先不拿什么','抽不到关键牌时','示例牌组'],[184,125,295,230,274,427],
 decks.map(d=>[d.facing,d.relic,d.choice,d.pass,d.switch,deckList(d)]),'MixExamples',{minHeight:64,tint:aqua,accent:secondary,bg:secondary});
tab(trace,'回合推演','只列特定手牌的纸面结算。卡牌未特别标明时使用基础版，敌人有足够生命且无格挡。',
 ['局面','进入条件','这轮怎么打','结果','为什么成立'],[156,305,294,236,345],traces.map(d=>[d.title,d.state,d.order,d.result,d.why]),'TurnExamples',{minHeight:54});
tab(item,'遗物和药水','前九件为角色遗物。半张船票只由专属事件发放。药水按普通、罕见、稀有各一种配置。',
 ['名称','编号','种类','稀有度','获取','效果','用法','限制与边界','物品短句'],[143,80,84,86,167,320,257,290,197],
 items.map(x=>[x.name,x.id,x.kind,x.rarity,x.source,x.effect,x.example,x.limit,x.flavor]),'RelicPotionDesign',{minHeight:59,nc:2});
const j=tab(link,'原版联动','本机静态核对与设计目标分栏。含先古、普通遗物和药水。最右列为日后复核可用的模型名。',
 ['原版入口','所属','原版条件','留白的设计','验收时要看什么','定位线索'],[186,123,267,300,337,238],links.map(x=>[x.item,x.owner,x.actual,x.plan,x.check,x.source]),'BaseInteractions',{minHeight:57,tint:aqua,bg:secondary,accent:secondary,extra:7});
function noteRow(s,r,title,value){
  set(s,'A'+r,title);set(s,'B'+r,value);
  block(s,'A'+r).format.font=font(secondary,true);block(s,'B'+r).format.font=font(minor);
  h(s,'A'+r,31);
}
noteRow(link,j+2,'版本依据','本机 Steam 版 v0.115.0 的事件、遗物、卡牌和简中键，以及 BaseLib v3.4.10 的对应注册接口。');
noteRow(link,j+3,'先古接口','https://alchyr.github.io/BaseLib-Wiki/docs/utilities/ancient-upgrades.html');
noteRow(link,j+4,'牌池与兼容','https://github.com/Alchyr/ModTemplate-StS2/wiki/Creating-a-Character');
const scopes={'密林':1,'暗港':2,'巢穴':3,'荣耀':4,'共享':5};
const evs=[...events].sort((a,b)=>scopes[a.area[0]]-scopes[b.area[0]]);
const endEvent=tab(ev,'原版问号房','按本机事件池去重。沉没雕像在密林与暗港都有，表中只列一次。',
 ['事件名称','地区','涉及机制','原版入口或条件','要验证的结果','原版模型'],[195,128,128,284,384,245],
 evs.map(x=>[x.title,x.area.join('、'),x.kind,x.role,x.test,x.model]),'QuestionRooms',{minHeight:52,nc:2,extra:5});
block(ev,'C5:C'+endEvent).conditionalFormats.add('containsText',{text:'颜色扩展',format:{font:{color:'#994312',bold:true},fill:'#FFE9BD'}});
noteRow(ev,endEvent+2,'核对范围','本机 v0.115.0 的 ModelDb、Overgrowth、Underdocks、Hive、Glory 及相应事件模型。这里只列设计预期与回归场景。');
noteRow(ev,endEvent+3,'文案键','使用原版简中事件名称供定位。新增对白、专属事件和卡牌效果均是本次草案。');
const dialogRows=talk.map(o=>[o.name,o.visit+1,o.rep?'是':'否',o.lines.map(p=>p.speaker+'　'+p.line).join('\n'),o.lines.filter(p=>p.next).map(p=>p.next).join('、'),o.id+'.'+o.ind]);
const endTalk=tab(storySheet,'角色对白','访问数按该角色与该先古相遇次数预设。全角色首见、通用台词与通关记录仍由游戏调度。',
  ['对象','访问序号','可重复','逐句对话','依次点击','编号'],[150,105,91,508,220,212],
  dialogRows,'DragonDialogue',{minHeight:64,numbers:['B'],center:['C'],tint:aqua,accent:secondary,bg:secondary,extra:12});
noteRow(storySheet,endTalk+2,'混沌芳香',talk[0].extra.aromaPrinciple);
noteRow(storySheet,endTalk+3,'淹水金库',talk[0].extra.goldMonologue);
noteRow(storySheet,endTalk+4,'事件濒死',talk[0].extra.eventDeathPrevention);
noteRow(storySheet,endTalk+5,'图鉴短句',talk[0].extra.bestiaryQuote);
const ea=endTalk+7;
head(storySheet,ea,['专属事件','出现时机','模式','开场','后续信件','状态'],purple);
body(storySheet,ea+1,[[story.title,'第一幕第7层起','单人',story.text,story.back,story.state]], [150,105,91,508,220,212]);
head(storySheet,ea+2,['选项','编号','分支','条件和效果','结尾','测试'],secondary);
body(storySheet,ea+3,story.choices.map((c,i)=>[c.branch,c.id,['移除','变化','遗物'][i],c.condition+'\n'+c.effect,c.end,c.verify]),[150,105,91,508,220,212]);
tab(rule,'结算规则','第一版先验证单人。联机、额外回合、复制和特定附魔须单独试验。',
 ['要点','规则','容易出错的地方'],[152,475,492],rules.map(o=>[o.key,o.rule,o.veto]),'CoreRules',{minHeight:56});
const names=ids=>ids.map(id=>byId[id].name).join('、');
tab(portSheet,'拿牌判断','先看眼前缺口，再看现有手段。两列是可选例子，具体配合和限制看右侧说明。',
 ['战况','先问自己','已有或先拿','接下来可以看','会改变取舍的因素','怎么连起来','何时换方案'],[176,201,200,201,192,305,293],
 ports.map(d=>[d.title,d.ask,names(d.feed),names(d.use),d.links,d.why,d.alt]),'PickDecisions',{minHeight:73,tint:aqua,bg:secondary,accent:secondary});
const wOpen=[160,111,117,114,114,114,116,116,125];
start(measure,'首手比较',wOpen,35,'D1 固定 14 张，拿一张变 15 张。全体起手等可能，能找到一条达标顺序就算这手成立。',1);
head(measure,4,['选择','牌组张数','全部起手','清三敌','单体19','打10挡10','挡住12','样例','起始能量']);
head(measure,12,['达标手数','牌组张数','全部起手','清三敌','单体19','打10挡10','挡住12','样例','起始能量'],secondary);
const counts=opening.rewards.map(q=>[q.add==='skip'?'跳过':'拿'+q.name,q.size,q.hands,q.swarm,q.kill,q.cover,q.guard,'D1',3]);
body(measure,13,counts,wOpen,{numbers:['B','C','D','E','F','G','I'],center:['H'],tint:aqua});
for(let i=0;i<4;i++){
  const r=5+i;
  if(i%2)block(measure,'A'+r+':I'+r).format.fill=light;
  for(let j=0;j<9;j++){
    const x=col(j);
    fm(measure,x+r,'='+x+(r+8)+(j>=3&&j<=6?'/$C'+(r+8):''));
  }
  h(measure,'A'+r,35);
}
block(measure,'H5:H8').format.horizontalAlignment='center';
for(const ar of ['B5:C8','I5:I8']){block(measure,ar).format.horizontalAlignment='right';block(measure,ar).setNumberFormat('0_)')}
block(measure,'D5:G8').setNumberFormat('0.0%_)');block(measure,'D5:G8').format.horizontalAlignment='right';
block(measure,'D5:G8').conditionalFormats.addCustom('D5=MAX(D$5:D$8)',{fill:'#D1EFE7',font:{bold:true,color:'#0C5B50'}});
block(measure,'A5:A8').format.font=font(purple,true);
noteRow(measure,9,'清三敌','三个目标各有 6 生命。可分头用三张攻击击倒，或用扫尾一次解决。其他目标的伤害不溢出转移。');
noteRow(measure,10,'打10挡10','同一个顺序既要单体打出至少 10，又要获得至少 10 点格挡。其他各列分别求可行性。绿色标出同列最高值。');
head(measure,18,['初始十张','全部起手','能全挡','能选收笔','最优仍能选','能全挡率','仍能选占比','手牌张数','起始能量']);
body(measure,19,opening.pressure.map(q=>['敌人打 '+q.intent,q.hands,q.full,q.both,q.optimal,null,null,5,3]),wOpen,{numbers:['B','C','D','E','F','G','H','I']});
for(let r=19;r<=23;r++){
 fm(measure,'F'+r,'=C'+r+'/B'+r);
 fm(measure,'G'+r,'=E'+r+'/B'+r);
}
block(measure,'F19:G23').setNumberFormat('0.0%_)');
noteRow(measure,25,'能选收笔','挡满时有办法留爪，也有办法留翼。这两种打法允许造成不同伤害。');
noteRow(measure,26,'最优仍能选','先要求全挡，再把本回合伤害打到最高。仍有两种收笔的手数。两个百分比都以全部 252 手为分母。');
noteRow(measure,27,'计算假设','五张起手，三能量，第一轮空结，均为基础版本，无敌方格挡与附加触发。重复牌按实体枚举，不计牌序。');
noteRow(measure,28,'D1 牌组',deckList(decks[0]));
noteRow(measure,29,'复算','design/opening_hands.py 读取原始设计快照。改动“卡牌”页只会重算“缺口总览”，不会重跑本页枚举。');
noteRow(measure,30,'结果边界','各列衡量这一手牌有没有解。没有模拟后续回合、敌人行动或胜率。');
const expected=Array.from({length:3},(_,i)=>['攻击','技能','能力'].map(t=>cards.filter(x=>x.pool=='常规'&&x.rarity==gridInfo[i][0]&&x.type==t).length));
let roleExpected=roleMap.map(([tag])=>[cards.filter(c=>c.pool=='常规'&&c.roles.includes(tag)).length,cards.reduce((k,c)=>k+(c.roles.includes(tag)?c.count||0:0),0)]);
const eq=(a,b,what)=>{if(JSON.stringify(a)!=JSON.stringify(b))throw new Error(what+' '+JSON.stringify(a)+' vs '+JSON.stringify(b))};
const val=cell=>block(home,cell).values;
const testIndex=cards.findIndex(c=>c.id=='C07')+5;
set(card,'C'+testIndex,2);w.recalculate();eq(val('E11')[0][0],12,'edit total');
eq(val('F14')[0][0],7,'edit attack');eq(val('F17')[0][0],7,'edit block');
set(card,'C'+testIndex,0);
const formIndex=cards.findIndex(c=>c.id==='R26')+5;
eq(block(card,'G'+formIndex+':H'+formIndex).values,[[3,3]],'both form costs');
set(card,'C'+formIndex,1);w.recalculate();
eq(val('B11:F11'),[[5,5,1,11,0]],'formation');
eq(val('F15')[0][0],1,'formation area');
eq(val('F17')[0][0],6,'formation guard');
eq(val('F28')[0][0],1,'formation scaling');
set(card,'C'+formIndex,0);
w.recalculate();
eq(val('B5:D7'),expected,'by rarity');eq(val('E8')[0][0],81,'regular pool');
eq(val('B11:F11'),[[5,5,0,10,0]],'starter');
eq(val('E14:F28'),roleExpected,'by role');
eq(block(measure,'D6').values[0][0],1687/3003,'swarm');eq(block(measure,'G21').values[0][0],173/252,'max block');
console.log('Recalculated',val('B8:F8'),val('E14:F28'));
const check=await w.inspect({kind:'region',sheetId:home.name,range:'A4:F8',include:'values,formulas',maxChars:600,tableMaxRows:5,tableMaxCols:6});console.log(check.ndjson);
const badness=await w.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:30},maxChars:600,summary:'errors'});console.log(badness.ndjson);
await fs.mkdir(outDir,{recursive:true});
const file=path.join(outDir,'留白-卡池与事件设计.xlsx');
const wb=await SpreadsheetFile.exportXlsx(w);
await wb.save(file);
console.log('saved',file);
const checks=['A1:G31','A1:J10','A1:F8','A1:E9','A1:H9','A1:F9','A1:F10','A1:F9','A1:C10','A1:G8','A1:I30'];
const extra=[[1,'K79:R85'],[7,'A39:F44'],[1,'A87:J97'],[1,'K87:R91']];
for(const [idx,range] of [...checks.map((r,i)=>[i,r]),...extra]){
  if(process.env.ONLY && !process.env.ONLY.split(',').includes(String(idx)))continue;
  const img=await w.render({sheetName:titles[idx],range,scale:0.88,format:'png'});
  await fs.mkdir(path.join(outDir,'sheet-preview'),{recursive:true});
  await fs.writeFile(path.join(outDir,'sheet-preview','view-'+idx+'-'+range.split(':')[0]+'.png'),new Uint8Array(await img.arrayBuffer()));
  console.log('rendered',idx,range)
}
