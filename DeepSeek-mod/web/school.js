// 独立的纸面结算器。Node 走同一份逻辑，页面不需游戏、服务器或模型。
(function (root) {
"use strict";
function build(cards){
  const book=Object.fromEntries(cards.map(c=>[c.id,c]));
  const labels=c=>book[c.id].name+(c.up?"＋":"");
  const exact=(s,c)=>s.hand.find(x=>x.uid===c);
  const rules=(c,small=false)=>book[c.id][small?(c.up?"halfPlus":"half"):(c.up?"enhanced":"effects")];
  const powerOps=new Set("apron breakfast bonk washer echo ballast tidy ticket both open migrate mail hungry offline spare sparePlus whale settings relay".split(" "));
  const note=(s,t)=>{s.log.push(t);if(s.log.length>32)s.log.shift()};
  function fresh(s,txt,temp=false){
    const id=txt.slice(0,3);
    if(!book[id])throw Error("未知牌 "+id);
    return {id,uid:++s.uid,up:txt.endsWith("+"),temp};
  }
  function shuffle(s,arr) {
    for(let j=arr.length-1;j>0;j--){
      s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
      const k=Math.floor(s.seed/4294967296*(j+1));
      [arr[j],arr[k]]=[arr[k],arr[j]];
    }
    return arr;
  }
  function gain(s,c){
    if(s.hand.length<10){s.hand.push(c);return true}
    s.bin.push(c); note(s,"手已满，"+labels(c)+"进入弃牌堆。");return false;
  }
  function make(s,n,up=false){
    for(let i=0;i<n;i++)gain(s,fresh(s,up?"T01+":"T01"));
  }
  function draw(s,n){
    if(s.quiet||s.result)return;
    for(let i=0;i<n&&s.hand.length<10;i++){
      if(!s.deck.length)s.deck=shuffle(s,s.bin.splice(0));
      const c=s.deck.shift();if(!c)break;
      delete c.think;
      if(s.buoy===c.uid)s.buoy=0;
      gain(s,c);
    }
  }
  const old=(s,key)=>s.p[key]||0;
  function attack(s,e,n,fixed=false){
    if(!e||e.hp<=0||s.result)return;
    n=fixed?n:Math.max(0,n+s.str);
    if(!fixed&&e.vuln)n=Math.floor(n*1.5);
    const absorbed=Math.min(n,e.armor);
    e.armor-=absorbed;
    const loss=Math.min(n-absorbed,e.hp);
    e.hp-=loss;s.dmg+=loss;s.total+=loss;
    if(!s.foes.some(f=>f.hp>0))s.result="win";
  }
  function sweep(s,n,fixed=false){for(const e of s.foes)attack(s,e,n,fixed)}
  function sink(s,c){
    if(!c)return;
    s.deck.push(c);
    if(!s.sunk++){
      s.block+=old(s,"ballast");
      if(s.relics.includes("L06"))s.buoy=c.uid;
    }
    note(s,labels(c)+"沉到最底下。");
  }
  function fish(s,n){
    const landed=[];
    while(n--&&s.deck.length&&s.hand.length<10&&!s.result){
      const c=s.deck.pop();
      s.hand.push(c);
      landed.push(c);
    }
    // 一网先入手，再按水下到水上的次序结算，回声不会抢走第二张。
    for(const c of landed){
      if(s.result)break;
      const first=s.fished++===0;
      const surge=rules(c).find(x=>x.op==="rise");
      if(surge&&c.wet!==s.turn)sweep(s,surge.n,true);
      c.wet=s.turn;
      if(s.buoy===c.uid){
        c.surfaced=s.turn;s.buoy=0;
        note(s,"浮标跟着原牌上来了。");
      }
      note(s,"捞起"+labels(c)+"。");
      if(s.result)break;
      sweep(s,old(s,"mail"),true);
      if(c.think&&c.think.turn===s.turn&&!s.result){
        s.energy+=c.think.n;delete c.think;draw(s,2);
        note(s,"想通了。这张原牌回来了。");
      }
      if(first)draw(s,old(s,"echo"));
      if(s.relics.includes("L04")&&!s.rope){s.rope=true;s.energy++}
    }
    return landed;
  }
  function exhaust(s,c){
    if(!c)return;
    s.gone.push(c);
    if(!s.burned++){
      make(s,old(s,"spare"));
      make(s,old(s,"sparePlus"),true);
    }
  }
  // 所有决定按原操作与选择序列重放，支付、洗牌、发牌均不会重复提交。
  function choose(ctx,title,list,max=1,optional=false){
    let n=Math.min(max,list.length);
    if(!n)return [];
    if(!optional&&list.length===n)return [...list];
    const ix=ctx.index++;
    let pick=ctx.cmd.picks?.[ix];
    if(!pick&&ctx.auto)return optional?[]:list.slice(0,n);
    if(!pick)throw {need:{title,list,n,optional,index:ix}};
    const selected=pick.map(uid=>list.find(c=>c.uid===uid));
    if(selected.some(x=>!x)||new Set(pick).size!==pick.length||pick.length>n||(!optional&&pick.length!==n))throw Error("选择无效");
    return selected;
  }
  function remove(zone,c){
    const i=zone.indexOf(c);
    if(i<0)throw Error("所选牌已离开原位置");
    return zone.splice(i,1)[0];
  }
  const helpers=s=>s.hand.filter(c=>c.id==="T01").sort((a,b)=>Number(a.up)-Number(b.up));
  function begin(s,count=5,base=3){
    s.turn++;
    const next=s.next;
    Object.assign(s,{dmg:0,energy:base+next.energy,played:0,shares:0,quota:1,forbidden:false,
      fished:0,sunk:0,burned:0,helped:0,patched:0,low:false,bare:false,quiet:false,
      spikes:0,boost:false,moon:false,buoy:0,bell:false,delay:0,next:{energy:0,draw:0,fish:0,patches:0,carry:false}});
    if(!next.carry)s.block=0;
    for(const e of s.foes){
      const [dmg,times=1,armor=0]=e.plans[(s.turn-1)%e.plans.length];
      e.hit=dmg;e.times=dmg?times:0;e.armor=armor;
    }
    note(s,"第 "+s.turn+" 回合。");
    if(s.turn===1){
      if(s.packed&&(s.relics.includes("L01")||s.relics.includes("L02")))make(s,1);
      if(s.relics.includes("L03"))s.quota++;
      if(s.balanced){count+=2;note(s,"算盘两头平，起手多抽两张。")}
    }
    make(s,next.patches+old(s,"breakfast"));
    for(let i=0;i<old(s,"settings");i++){gain(s,fresh(s,"B01+",true));gain(s,fresh(s,"B02+",true))}
    fish(s,next.fish+old(s,"migrate"));
    draw(s,count+next.draw);
  }
  const starter=["B01","B02","B03","B04","B02","B01","B02","B01","B02","B01"];
  function create(input={}){
    const relics=Array.from(new Set(input.relics??["L01"])).filter(id=>!(id==="L01"&&input.relics?.includes("L02")));
    const s={turn:0,hp:input.hp??74,uid:0,seed:input.seed??7,
      str:0,dex:0,block:0,total:0,hand:[],deck:[],bin:[],gone:[],active:[],p:{},
      result:"",relics,potions:Array.from(new Set(input.potions??[])).filter(id=>["P01","P02","P03"].includes(id)),
      packed:input.packed!==false,log:[],debt:0,rate:0,
      next:{draw:0,energy:0,patches:0,fish:0,carry:false},
      ally:{block:0,normal:0,gold:0,fish:0,draw:0},
      foes:(input.foes??[{name:"旧闸门",hp:72,plans:[[9],[5,2],[14],[0,0,6]]}]).map(f=>({...f,max:f.hp,weak:0,vuln:0}))};
    s.deck=(input.deck??starter).map(t=>fresh(s,t));
    const amount=type=>s.deck.filter(c=>book[c.id].type===type&&book[c.id].half.length).length;
    s.balanced=relics.includes("L09")&&amount("攻击")>0&&amount("攻击")===amount("技能");
    if(input.shuffle)shuffle(s,s.deck);
    s.bin=(input.discard??[]).map(t=>fresh(s,t));
    s.gone=(input.gone??[]).map(t=>fresh(s,t));
    begin(s,input.size??5,input.energy??3);return s;
  }
  const incoming=e=>e.hp>0?Math.floor(e.hit*(e.weak?0.75:1))*e.times:0;
  function end(s){
    s.ally.block=0;
    if(s.hand.length<=1){
      s.next.energy+=old(s,"tidy");
      s.next.draw+=old(s,"tidyDraw");
      s.ally.draw+=old(s,"relay");
    }
    for(const k of ["hand","deck","bin","gone"]){
      s[k]=s[k].filter(c=>!c.temp);
    }
    for(const c of s.hand.slice()){
      if(c.hold===s.turn||rules(c).some(x=>x.op==="keep"))continue;
      s.bin.push(remove(s.hand,c));
    }
    if(s.debt){
      const lost=Math.max(0,s.debt-s.block);
      s.block=Math.max(0,s.block-s.debt);
      s.hp=Math.max(0,s.hp-lost);note(s,"旧账 "+s.debt+"，扣血 "+lost+"。");
      s.debt=0;
    }
    // 旧账总是先还。新打出的服务器繁忙只能延后本轮的新攻击。
    s.rate=s.delay;
    for(const e of s.foes){
      for(let i=0;i<e.times&&e.hp&&s.hp;i++){
        const hit=Math.floor(e.hit*(e.weak?0.75:1));
        const pass=Math.max(0,hit-s.block);
        s.block=Math.max(0,s.block-hit);
        if(s.delay)s.debt+=pass;
        else s.hp=Math.max(0,s.hp-pass);
        if(s.hp&&s.spikes)attack(s,e,s.spikes,true);
      }
      e.weak=Math.max(0,e.weak-1);e.vuln=Math.max(0,e.vuln-1);
    }
    if(!s.hp)s.result="loss";
    if(!s.result)begin(s);
  }
  function price(s,c){
    const x=book[c.id],fee=c.up?x.costPlus:x.cost;
    if(fee==="X")return s.energy;
    if(c.free===s.turn)return 0;
    const anchor=rules(c).find(e=>e.op==="anchor");
    const current=c.wet===s.turn&&anchor?Math.min(anchor.n,fee):fee;
    return Math.max(0,current-Number(c.surfaced===s.turn)-Number(c.bell===s.turn));
  }
  function splitFee(s){return s.moon||(!s.shares&&old(s,"settings"))?0:1}
  function balance(s,parts){
    return !s.shares&&s.relics.includes("L08")&&parts.length===2&&parts[0].up!==parts[1].up;
  }
  function itemCheck(s,cmd){
    const id=cmd.item;
    if(id==="L10"){
      if(!s.relics.includes(id)||s.called)return "这场没法再喊姐姐了";
      return ["wing","clock"].includes(cmd.sister)?"":"先挑一位姐姐";
    }
    if(!s.potions.includes(id))return "这瓶已经用过了";
    if(id==="P02"&&(!s.bin.length||s.hand.length>=10))return s.bin.length?"手里要空出一个位置":"弃牌堆还是空的";
    if(id==="P03"&&s.forbidden)return "这轮已经答应不分饭了";
    return "";
  }
  function useItem(s,ctx){
    const {item:id,sister}=ctx.cmd;
    if(id==="L10"){
      s.called=sister;
      if(sister==="wing"){s.block+=8;note(s,"哐哐！留白一把捞住她。“你们两个都到翅膀底下来。”　挡 8")}
      else{s.energy++;note(s,"哐哐！大小姐把表拨了回去。“我什么也没看见。”　能量 +1")}
      return;
    }
    if(id==="P01"){make(s,2,true);note(s,"蛋汤见底，两张升级补。")}
    if(id==="P02"){
      const x=choose(ctx,"喝下汽水，捞回哪张弃牌？",s.bin)[0];
      sink(s,remove(s.bin,x));fish(s,1);
    }
    if(id==="P03"){
      s.quota++;s.boost=true;s.moon=true;note(s,"半瓶月光。下一对免费，两边都是整份。");
    }
    s.potions.splice(s.potions.indexOf(id),1);
  }
  function valid(s,cmd){
    if(s.result)return "这一局已结束";
    if(cmd.item)return itemCheck(s,cmd);
    if(cmd.end)return "";
    if(!cmd.ids||![1,2].includes(cmd.ids.length)||new Set(cmd.ids).size!==cmd.ids.length)return "请选一张，或选一对";
    const parts=cmd.ids.map(u=>exact(s,u));
    if(parts.includes(undefined))return "手中找不到这张牌";
    if(!s.foes[cmd.target??s.foes.findIndex(f=>f.hp>0)]?.hp)return "请另选一个存活的敌人";
    if(parts.length===2){
      if(s.forbidden||s.shares>=s.quota)return "本回合不能再分饭";
      if(splitFee(s)>s.energy)return "还差一费才能分饭";
      if(parts.some(c=>!book[c.id].half.length)||book[parts[0].id].type===book[parts[1].id].type)return "需要各有半份的一张攻击、一张技能";
      if(cmd.full&&(!["攻击","技能"].includes(cmd.full)||!old(s,"whale")||s.shares||s.boost))return "本次不能任选整份";
    }else{
      if(parts[0].id==="R09"&&s.shares)return "这回合已经分过饭了";
      if(price(s,parts[0])>s.energy)return "费用不足";
    }
    return "";
  }
  function applyCard(s,c,small,target,ctx,cost){
    const ops=rules(c,small),e=s.foes[target];
    const first=s.played++===0,wet=c.wet===s.turn, shared=s.shares>0;
    const hands=s.hand.length, before=s.foes.filter(f=>f.hp).length;
    const alive=e.hp>0,armor=e.armor;
    const hasHelp=ops.some(x=>x.when==="help"||x.op==="drum");
    const token=hasHelp&&helpers(s)[0];
    if(token){
      s.helped++;
      exhaust(s,remove(s.hand,token));
      note(s,"深深消耗"+labels(token)+"顶班。");
    }
    const from=(zone,title,candidates=zone)=>{
      const item=choose(ctx,title,candidates)[0];
      return item&&remove(zone,item);
    };
    const byName=()=>s.deck.slice().sort((a,b)=>a.id.localeCompare(b.id)||Number(a.up)-Number(b.up));
    for(const {op,n,when} of ops){
      if(s.result)break;
      if(when&&!({shared,first,wet,help:!!token,low:hands<=1,bare:hands===0,intent:e.times>0,
        breach:armor>0&&!e.armor,kill:alive&&!e.hp,kills:before>s.foes.filter(f=>f.hp).length})[when])continue;
      if(powerOps.has(op)){
        s.p[op]=old(s,op)+(op==="tidy"?1:n);
        if(op==="tidy"&&n===2)s.p.tidyDraw=old(s,"tidyDraw")+1;
        continue;
      }
      const hit=x=>attack(s,e,x);
      switch(op){
        case "keep":case "burn":case "anchor":case "rise":break;
        case "hit":hit(n);break;
        case "all":sweep(s,n);break;
        case "twice":case "triple":for(let j=0;j<(op==="twice"?2:3);j++)hit(n);break;
        case "block":s.block+=n+s.dex;break;
        case "fish":fish(s,n);break;
        case "make":case "gold":make(s,n*(when==="kills"?before-s.foes.filter(f=>f.hp).length:1),op==="gold");break;
        case "draw":draw(s,n);break;
        case "nextDraw":s.next.draw+=n;break;
        case "nextFish":s.next.fish+=n;break;
        case "energy":s.energy+=n;break;
        case "nextEnergy":s.next.energy+=n;break;
        case "weak":if(e.hp)e.weak+=n;break;
        case "weakAll":s.foes.filter(f=>f.hp).forEach(f=>f.weak+=n);break;
        case "vuln":if(e.hp)e.vuln+=n;break;
        case "strength":s.str+=n;break;
        case "spikes":s.spikes+=n;break;
        case "sink":sink(s,from(s.hand,"选一张手牌沉底"));break;
        case "bury":sink(s,from(s.bin,"从弃牌堆挑一张沉底"));break;
        case "hold":for(const x of choose(ctx,"要带哪张过夜？",s.hand,n,true))x.hold=s.turn;break;
        case "trash":exhaust(s,from(s.hand,"选一张手牌消耗"));break;
        case "strip":e.armor=0;break;
        case "stockHit":for(let j=0;j<=Math.min(3,helpers(s).length);j++)hit(n);break;
        case "surf":sweep(s,n+3*Math.min(3,s.fished));break;
        case "extra":s.quota++;break;
        case "shut":s.quiet=true;break;
        case "drum":for(let j=0;j<cost+Number(!!token);j++)sweep(s,n);break;
        case "protect":for(let j=0;j<Math.min(4,e.times);j++)hit(n);break;
        case "stack":{
          const stack=helpers(s);
          for(const x of stack)exhaust(s,remove(s.hand,x));
          for(const x of stack)hit(n);
          break;
        }
        case "pair":{
          for(const kind of ["攻击","技能"]){
            const list=byName().filter(x=>book[x.id].half.length&&book[x.id].type===kind);
            const x=from(s.deck,"从抽牌堆选一张能分饭的"+kind,list);
            if(x){delete x.think;if(s.buoy===x.uid)s.buoy=0;gain(s,x)}
          }
          break;
        }
        case "forgo":s.forbidden=true;break;
        case "dive":case "twin":case "think":{
          const x=op==="dive"?from(s.deck,"选一张移到堆底再捞回",byName()):
            from(s.hand,op==="think"?"想一想哪张牌？":"选一张手牌沉下去再拉回来");
          if(x){
            if(op==="think")x.think={turn:s.turn,n};
            sink(s,x);
            if(op!=="think"){
              const [got]=fish(s,1);
              if(got&&op==="dive")got.free=s.turn;
            }
          }
          break;
        }
        case "reset":{
          const all=s.hand.splice(0);
          for(const x of all)sink(s,x);
          draw(s,all.length+n);break;
        }
        case "carry":s.next.carry=true;break;
        case "queue":s.delay=Math.max(s.delay,n);break;
        case "cash":{
          const spent=choose(ctx,"拿哪几张补结账？",helpers(s),n,true);
          for(const x of spent)exhaust(s,remove(s.hand,x));
          s.energy+=spent.length;draw(s,spent.length);break;
        }
        case "return":{
          const x=from(s.gone,"找回哪张已消耗的技能？",s.gone.filter(x=>x.id!=="R16"&&book[x.id].type==="技能"));
          if(x)gain(s,x);
          break;
        }
        case "double":s.boost=true;break;
        case "friendBlock":s.ally.block+=n;break;
        case "friendFish":s.ally.fish+=n;break;
        case "friendMake":case "friendGold":s.ally[op==="friendMake"?"normal":"gold"]+=n;break;
        case "patch":{
          if(cmdMode(ctx)!=="block"||old(s,"both"))attack(s,e,n,true);
          if(cmdMode(ctx)==="block"||old(s,"both"))s.block+=n;
          if(s.debt)s.debt=Math.max(0,s.debt-s.rate);
          if(!s.patched++)sweep(s,old(s,"bonk"),true);
          if(!s.result&&s.relics.includes("L05")&&!s.crust){
            s.crust=true;sink(s,fresh(s,"T01+"));
          }
          break;
        }
        default:throw Error("未实现的效果 "+op);
      }
    }
    if(!s.result&&token){
      s.block+=old(s,"washer");
      if(s.helped===1&&old(s,"open")){
        s.energy+=old(s,"open");fish(s,old(s,"open"));
      }
    }
  }
  function cmdMode(ctx){return ctx.cmd.mode||"hit"}
  function play(s,ctx){
    const cmd=ctx.cmd;
    const target=cmd.target??s.foes.findIndex(x=>x.hp>0);
    const parts=cmd.ids.map(id=>exact(s,id));
    const pair=parts.length===2;
    if(pair&&book[parts[0].id].type==="攻击")parts.reverse();
    const cost=pair?splitFee(s):price(s,parts[0]);
    const both=pair&&s.boost;
    const balanced=balance(s,parts);
    const before={block:s.block,dmg:s.dmg,energy:s.energy,hungry:old(s,"hungry"),offline:old(s,"offline")};
    s.energy-=cost;
    parts.forEach(c=>remove(s.hand,c));
    const first=pair&&s.shares++===0;
    if(pair){s.boost=false;s.moon=false}
    const print=[];
    for(const c of parts){
      const small=pair&&!both&&cmd.full!==book[c.id].type;
      const current=balanced&&!c.up?{...c,up:true}:c;
      print.push(labels(current)+(pair?(small?"半份":"整份"):""));
      if(!s.result)applyCard(s,current,small,target,ctx,cost);
    }
    if(first&&!s.result){
      if(s.relics.includes("L01")||s.relics.includes("L02"))s.next.patches++;
      s.energy+=old(s,"ticket");
      s.block+=old(s,"apron");
      sweep(s,old(s,"whale"),true);
    }
    const saved=first&&!s.result&&s.relics.includes("L02")?
      choose(ctx,"双层饭盒想把哪一张沉底？",parts,1,true)[0]:null;
    for(const c of parts){
      if(c===saved)sink(s,c);
      else if(book[c.id].type==="能力")s.active.push(c);
      else if(rules(c).some(x=>x.op==="burn"))exhaust(s,c);
      else s.bin.push(c);
    }
    // 检查出牌后的手牌数。两张同时离手的分饭只作一次检查。
    if(!s.result){
      if(s.hand.length===1&&!s.bell&&s.relics.includes("L07")){
        s.bell=true;s.hand[0].bell=s.turn;note(s,"打烊铃响，剩下的这张本轮减一费。");
      }
      if(!s.low&&s.hand.length<=1){
        s.low=true;s.str+=before.offline;s.dex+=before.offline;
      }
      if(!s.bare&&!s.hand.length){s.bare=true;draw(s,before.hungry)}
    }
    note(s,print.join(" ＋ ")+"　打 "+(s.dmg-before.dmg)+"，挡 "+(s.block-before.block)+"。");
  }
  function step(state,cmd,auto=false){
    const err=valid(state,cmd);
    if(err)return {error:err};
    const s=structuredClone(state),ctx={cmd,auto,index:0};
    try{
      if(cmd.item)useItem(s,ctx);
      else if(cmd.end)end(s);else play(s,ctx);
      if(s.result==="win")s.debt=0;
      return {state:s};
    }catch(err){
      if(err.need)return {need:err.need};
      throw err;
    }
  }
  function moves(s,allTargets=false){
    const actions=[];
    if(s.result)return actions;
    const foes=s.foes.map((f,i)=>i).filter(i=>s.foes[i].hp>0);
    for(const target of allTargets?foes:foes.slice(0,1)){
      for(const c of s.hand){
        const cmd={ids:[c.uid],target};
        if(!valid(s,cmd)){
          actions.push(cmd);
          if(c.id==="T01"&&!s.p.both)actions.push({...cmd,mode:"block"});
        }
      }
      if(splitFee(s)<=s.energy&&!s.forbidden&&s.shares<s.quota){
        const eligible=s.hand.filter(c=>book[c.id].half.length);
        for(const a of eligible.filter(c=>book[c.id].type==="攻击")){
          for(const b of eligible.filter(c=>book[c.id].type==="技能")){
            const cmd={ids:[a.uid,b.uid],target};
            actions.push(cmd);
            if(s.p.whale&&!s.shares&&!s.boost)actions.push({...cmd,full:"攻击"},{...cmd,full:"技能"});
          }
        }
      }
    }
    return actions;
  }
  return {book,labels,create,step,valid,price,splitFee,balance,moves,incoming,starter,rules};
}
if(typeof module!=="undefined"&&module.exports)module.exports=build;
else root.makeDeepSeek=build;
})(globalThis);
