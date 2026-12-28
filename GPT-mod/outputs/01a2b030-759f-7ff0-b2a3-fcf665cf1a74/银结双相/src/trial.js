/* Shared command journal, independent decks. The shipped rules are never monkey-patched. */
(function (G) {
  'use strict';
  const forms = {
    loop: { name:'回环', short:'每次打出', icon:'knot',
      rule:'虚无。每当你主动打出攻击或技能牌时，解结，然后按这张牌重新系结。',
      plus:'每当你主动打出攻击或技能牌时，解结，然后按这张牌重新系结。',
      edge:'没有旧结时只系结。洗回来也能再次解结。能力、自动打出和重放不参与。空过不凭空生结。升级只移除虚无。'},
    once: { name:'一线', short:'每张一次', icon:'wing',
      rule:'虚无。主动打出攻击或技能牌时，解结，然后重新系结。每张牌每回合仅首次打出时能解结。',
      plus:'主动打出攻击或技能牌时，解结，然后重新系结。每张牌每回合仅首次打出时能解结。',
      edge:'同名的两张牌各有机会。同一张牌本回合再次主动打出只系结。空结起手只系结，计入首次。自动、重放、能力和空过都跳过。升级只移除虚无。'},
    silk: { name:'收束', short:'双生各一次', icon:'claw',
      rule:'虚无。每张攻击或技能牌每回合首次主动打出时，解结。每次主动打出后，重新系结。',
      plus:'每张攻击或技能牌每回合首次主动打出时，解结。每次主动打出后，重新系结。',
      edge:'和一线的牌文相同。另调整双生龙结，每回合首次续写获得落鳞，首次转意回 1 费。无旧结时只系不解。同名牌分开算，重打只系结。'},
    live: { name:'现版', short:'v0.3.3', icon:'R26',
      rule:'变身后第 N 次解结，续写对所有敌人造成 3 × N 伤害，转意获得 2 × N 格挡。',
      plus:'变身后第 N 次解结，续写对所有敌人造成 4 × N 伤害，转意获得 3 × N 格挡。',
      edge:'直接使用 v0.3.3 训练场规则。旧结每回合只解一次，每张形态从自己上场后开始数。'}
  };
  const scenes = {
    weave:{name:'五张接力',title:'五张不同的牌，能接到第五张吗？',
      clue:'打击 → 防御 → 贴地 → 抢白 → 打击。换顺序让三张攻击相连，看看抽牌和伤害怎样互换。',
      knot:'爪',deck:'B01 B02 C16 C03 B01 B03 B04 C01 C16 C17 U10 C03',intent:[16,14,22,17],
      demo:['B01','B02','C16','C03','B01'],alt:['B01','B01','C03','B02','C16']},
    moon:{name:'借来的明天',title:'还给明天的那一费',
      clue:'点右上角查看新卡面。演示让借来的明天收笔，换顺序让它先打，比较下回合能量。',knot:'爪',
      deck:'R05 B01 B02 C16 C03 C01 C05 C10 C20 U17 B03 B04',intent:[10,14,20],life:185,
      demo:['B01','B02','R05','end'],alt:['R05','B02','B01','end']},
    attack:{name:'三次打击',title:'三连击，白龙能多打多少？',
      clue:'起手爪结。连打三张打击，或改用防御把爪结转成翼结，比较伤害和过牌。',knot:'爪',
      deck:'B01 B01 B01 B02 B02 C01 C05 C16 C03',intent:[12,17],demo:['B01','B01','B01'],alt:['B01','B02','B01']},
    block:{name:'三次防御',title:'三张防御能接住 27 吗？',
      clue:'起手翼结。连续三张防御都能续写，换顺序改成防御、打击、防御。',knot:'翼',
      deck:'B02 B02 B02 B01 B01 C01 C05 C16 C03',intent:[27,16],demo:['B02','B02','B02'],alt:['B02','B01','B02']},
    six:{name:'六张小牌组',title:'手上留四张杂牌，还能一直转意吗？',
      clue:'开局五张、牌堆一张。反复交替贴地和抢白，看看第 3 张开始抽回来的是什么。',knot:'爪',
      deck:'C16 C03 B01 B02 B03 B04',intent:[18,24],life:480,
      demo:Array(4).fill(['C16','C03']).flat(),alt:['C03','C16','C03']},
    scales:{name:'落鳞接力',title:'这张落鳞从哪儿来的？',
      clue:'翼结接防御，连续点生成的落鳞。切换到收束，第一张落鳞仍给 7 挡，但不会生出下一张。',
      knot:'翼',deck:'B02 B01 B04 B03 C17 C03 C01',twin:true,intent:[20,25],life:480,
      demo:['B02','T01','T01','T01','T01'],alt:['B02','T01','B01']},
    zero:{name:'两张零费',title:'两张普通牌能不能一直打？',
      clue:'只剩抢白和贴地。点演示看 4 轮，再手动接下去。对照「一线」，看同一张牌第二次回来时的区别。',
      knot:'爪',deck:'C16 C03',intent:[19,21,25],life:480,
      demo:Array(4).fill(['C16','C03']).flat(),alt:['C03','C16','C03']},
    twin:{name:'双生回费',title:'连打八张，手里的三费还在吗？',
      clue:'打击和防御各一张。双生龙结令每次转意回 1 费，关掉双生可重算同一牌序。',
      knot:'翼',deck:'B01 B02',twin:true,intent:[21,23,27],life:480,
      demo:Array(4).fill(['B01','B02']).flat(),alt:['B02','B01','B02']},
    pay:{name:'错过变身',title:'这一轮先保命，下一轮还能开吗？',
      clue:'演示先防御再收笔。勾选升级，比较白龙形态是否还在手里。换顺序看当场付 3 费的代价。',
      knot:'翼',field:false,deck:'R26 B02 B01 C16 C03',intent:[14,13,19],life:180,
      demo:['B02','C16','end'],alt:['R26','C16','end']},
    shut:{name:'空结起手',title:'没有旧结时，第一张只负责起笔',
      clue:'先开白龙，再贴地、抢白。空结不会多领一次奖励。换顺序先出贴地，白龙不会补算它。',
      knot:null,field:false,deck:'R26 C16 C03 B01 B02 C16 B03 C17 C03',intent:[10,14,18],
      demo:['R26','C16','C03'],alt:['C16','R26','C03']},
    intro: {name:'一手三张', title:'守住这 14 点伤害',
      clue:'先打击，再防御、贴地。把两张技能调换位置，看看谁的格挡或能量变了。',
      knot:'爪', deck:'B01 B02 C16 C01 U04 C03 B03 B04 C16 C01 R04 C17 U16 B01 B02', intent:[14,10,17,9],
      demo:['B01','B02','C16'], alt:['B01','C16','B02']},
    reverse:{name:'佯攻反写',title:'同一张贴地，会续写还是转意？',
      clue:'佯攻是攻击牌，却会留下翼结。试着立刻用贴地接它，再打追问。',
      knot:'爪', deck:'B03 C16 C01 B04 C03 U17 C17 R01 C10 C05 B01 C16 C06 U21 C07',intent:[10,17,18,10],
      demo:['B03','C16','C01'],alt:['B04','C01','C03']},
    night:{name:'长夜将尽',title:'这回合能同时拿到力量和格挡吗？',
      clue:'贴地、抢白、打击。先开着长夜将尽看转意给的挡，再关闭它重算同一手。收笔的力量要到回合结束才到账。',
      knot:'爪', night:true, deck:'C16 C03 B01 R01 B04 C17 C16 B03 U17 C01 U13 C05 C03 B02 R03',intent:[18,15,20,15],
      demo:['C16','C03','B01'],alt:['B01','C16','C03']},
    rain:{name:'双生与倾盆',title:'多解一个结，会多下几滴雨？',
      clue:'双生龙结会在转意时回费。试试贴地、抢白再倾盆。木偶有两只，倾盆读整场解结数，最多计五次。',
      knot:'爪', twin:true, enemies:2, deck:'C16 C03 R03 C18 C02 U13 B03 C03 C16 C01 R03 U28 C07 U02 B04',
      intent:[7,9,5,8],life:96,demo:['C16','C03','R03'],alt:['C03','C16','R03']},
    start:{name:'亲手变身', title:'现在花三费，还是先过这一轮？',
      clue:'白龙在手里。先开形态再贴地，或反过来。第三种走法是暂时不变身，先保住生命。',
      knot:'爪', field:false, night:true,deck:'R26 C16 U04 B02 C03 B03 C16 C01 B04 R01 C07 C05 R03 C06 C17',
      intent:[15,18,20,12],life:180, demo:['R26','C16','end'],alt:['C16','R26','end']},
    climb:{name:'长局木偶',title:'花完三费，还能走多远？',
      clue:'从空结开始。木偶的攻击逐步变强，12 回合后循环。观察同一副牌的各方案能否连续解结。',
      knot:null,field:false,life:240,intent:[6,11,13,14,16,19,20,24,26,26,28,32],
      deck:'R26 C17 C16 B01 B02 C10 B04 C16 C01 U04 U28 C03 C07 U17 C05 R04 C16 C06 B03 U16',
      demo:['R26','C17','end','C16','C01','U04'],alt:['B01','B02','C16','end','B04','C01','C16']},
    custom:{name:'自选牌组',title:'带一手自己的牌来',
      clue:'从换牌器里选牌。前五张是起手，后面按顺序抽完再洗。可以混搭攻击、格挡、消耗和保留。',
      knot:'爪',intent:[14,12,18,16],life:180,deck:'B01 B02 C16 C01 U04 C03 B03 B04 C16 C01 R04 C17 U16 B01 B02'}
  };
  const ids=Object.keys(forms), byId=Object.fromEntries(G.CARDS.map(c=>[c.id,c]));
  function trialSettings(key='weave') {
    const p=scenes[key];
    return {scene:key, plus:false, night:!!p.night, twin:!!p.twin,knot:p.knot, inHand:p.field===false,
      energy:3, deck:p.deck.split(' ').filter(id=>id!=='R26')};
  }
  function label(k) {const plus=k.endsWith('+');return (byId[k.replace(/\+$/,'')]?.name||k)+(plus?'+':'');}
  function parse(txt) {
    const list=txt.trim().replaceAll('＋','+').split(/[\s,，、]+/).filter(Boolean);
    if(!list.length||list.length>50) throw Error('请放入 1 至 50 张牌。');
    return list.map(name=>{
      const n=name.toUpperCase().replace(/\+$/,'');
      const row=Object.hasOwn(byId,n)?byId[n]:G.CARDS.find(c=>c.name===n);
      if(!row)throw Error('没有找到「'+name+'」。可用牌名或编号。');
      if(row.id==='R26')throw Error('白龙形态单独配置，请用「形态在手」开关。');
      if(name.endsWith('+')&&!row.plus)throw Error(row.name+'无法升级。');
      return row.id+(name.endsWith('+')?'+':'');
    });
  }
  function engine(id){return id==='live'?G.LiuEngine:G.LabEngine;}
  function create(id, cfg, omitPrecast=false) {
    const p=scenes[cfg.scene], e=engine(id);
    const key='R26'+(cfg.plus?'+':'');
    const deck=cfg.inHand?[key,...cfg.deck]:cfg.deck.slice();
    const powers=cfg.inHand||omitPrecast?[]:[key];
    if(cfg.night)powers.push('R20');
    const enemies=Array.from({length:p.enemies||1},()=>({hp:p.life||138,intents:p.intent.map(damage=>({damage}))}));
    const cards=id==='live'?G.CARDS:G.CARDS.map(row=>row.id==='R26'?{...row,text:forms[id].rule,plus:forms[id].plus,keywords:['loop','once','silk'].includes(id)?[...new Set([...row.keywords,'虚无'])]:row.keywords}:row);
    const state=e.create(cards,{variant:id,deck,powers,energy:cfg.energy,relics:[cfg.twin?'L02':'L01'],
       enemies,knot:cfg.knot,seed:271,shuffle:false,potions:[]});
    return {id,state,at:0,stop:null,stats:{damage:0,block:0,draw:0,hurt:0,spend:0,saved:0},path:[]};
  }
  const vOf=lane=>engine(lane.id).view(lane.state);
  // Match an actual card, not a screen position. Generated cards can have
  // different uids in different decks. Avoid binding e.g. a book copy to
  // a regular attack or a retained instance to one that wasn't retained.
  function identity(c) {
    // An upgrade toggle still represents the same single physical R26.
    if(c.id==='R26')return 'R26';
    return [c.id,!!c.plus,!!c.echo,!!c.carried,c.growth||0,!!c.noExhaust].join('/');
  }
  const shown=c=>c.id==='R26'?'白龙形态':c.name||c.label;
  function marker(zone,c) {
    const same=zone.filter(x=>identity(x)===identity(c));
    return {uid:c.uid,ident:identity(c),nth:same.findIndex(x=>x.uid===c.uid),key:c.id+(c.plus?'+':''),label:shown(c)};
  }
  function resolve(zone,mark) {
    const choices=zone.filter(x=>identity(x)===mark.ident);
    const c=choices.find(x=>x.uid===mark.uid)||choices[mark.nth];
    if(!c)throw Error('没有'+mark.label);
    return c;
  }
  function command(lane,uid,target) {
    const v=vOf(lane),c=v.hand.find(x=>x.uid===uid);
    if(!c||!c.playable)throw Error(c?.reason||'手中没有这张牌。');
    if(c.target==='enemy'&&target==null&&v.enemies.filter(e=>e.hp>0).length===1)target=v.enemies.find(e=>e.hp>0).id;
    return {type:'play',origin:lane.id,card:marker(v.hand,c),target,name:shown(c)};
  }
  function choose(lane,uids) {
    const p=vOf(lane).pending;
    if(!p) throw Error('没有待选项。');
    if(!Array.isArray(uids)||!uids.every(uid=>p.options.some(c=>c.uid===uid)))throw Error('请从候选项中选择。');
    return {type:'choose',origin:lane.id,title:p.title,kind:p.kind,picks:p.kind==='target'?uids:uids.map(uid=>marker(p.options,p.options.find(c=>c.uid===uid))),
      name:uids.length?uids.map(uid=>shown(p.options.find(c=>c.uid===uid))).join('、'):'跳过'};
  }
  function translate(lane,action) {
    const v=vOf(lane);
    if(v.status!=='playing')throw Error(v.status==='won'?'已获胜':'已倒下');
    if(action.type==='choose') {
      if(!v.pending||v.pending.kind!==action.kind||v.pending.title!==action.title)throw Error('选牌条件不同');
      const uids=v.pending.kind==='target'?action.picks:action.picks.map(p=>resolve(v.pending.options,p).uid);
      return {type:'choose',uids};
    }
    if(v.pending)throw Error('这里需要另选牌');
    if(action.type==='end')return {type:'end'};
    if(action.type==='ally')return {type:'ally',target:action.target??null};
    const c=resolve(v.hand,action.card);
    if(!c.playable)throw Error(c.reason.replace(/[。]$/,''));
    return {type:'play',uid:c.uid,target:action.target??null};
  }
  function advance(lane,action) {
    if(lane.stop)return lane;
    const at=lane.at+1, e=engine(lane.id);
    let s;
    try {s=e.step(lane.state,translate(lane,action));}
    catch(err) {return {...lane,stop:{at,name:action.name,reason:err.message}};}
    const events=s.events,stats={...lane.stats};
    let turnDraws=false;
    for(const x of events){
      if(x.type==='turn')turnDraws=true;
      if(x.type==='draw'&&!turnDraws)stats.draw++;
      if(x.type==='hit')stats.damage+=x.amount;
      if(x.type==='hurt')stats.hurt+=x.amount;
      if(x.type==='block')stats.block+=x.amount;
      if(x.type==='play')stats.spend+=x.paid;
      if(x.type==='redeem')stats.saved+=x.saved;
    }
    const path=[...lane.path,{name:action.name,type:action.type,round:lane.state.turn,events}];
    return {id:lane.id,state:s,at,stop:null,stats,path};
  }
  function start(cfg) {return Object.fromEntries(ids.map(id=>[id,create(id,cfg)]));}
  function apply(lanes,action){return Object.fromEntries(ids.map(id=>[id,advance(lanes[id],action)]));}
  function run(cfg,actions) {return actions.reduce(apply,start(cfg));}
  // Control for R20: remove only the power already in play. Do not rewrite
  // the opening hand or conjure three free energy when R26 is actually cast.
  function control(cfg,actions) {
    if(cfg.inHand)return null;
    return actions.reduce(advance,create('live',cfg,true));
  }
  function examples(cfg,steps) {
    let lanes=start(cfg);
    const list=[];
    for(const id of steps){
      const c=vOf(lanes.loop).hand.find(row=>row.id===id);
      if(id!=='end'&&!c?.playable)break;
      const action=id==='end'?{type:'end',name:'收笔'}:command(lanes.loop,c.uid,c.target==='enemy'?0:undefined);
      const next=apply(lanes,action);
      if(next.loop.stop)break;
      list.push(action);
      lanes=next;
    }
    return {list,lanes};
  }
  function pendingSeal(lane){const s=lane.state;return s.knot||s.flags.waitingSeal||null;}
  function result(lane) {
    const {state:s,stats:t}=lane;
    return {damage:s.total.damage,block:s.block,energy:s.energy,hp:Math.max(0,s.hp),draw:t.draw,
      saved:t.saved,opened:s.opened,turn:s.turn,power:s.strength,continue:s.continues,pivot:s.pivots};
  }
  G.Trial=Object.freeze({forms,scenes,ids,byId,trialSettings,create,engine,vOf,command,choose,start,apply,advance,run,control,examples,parse,label,pendingSeal,result});
})(globalThis);
