"""Reassemble the local, four-way experiment without touching a release or an earlier trial."""
from pathlib import Path
import sys, json, shutil, os
HERE = Path(__file__).resolve().parent
M = HERE.parents[1]
D = HERE.parent/'dragon'
sys.path.insert(0,str(D))
import build as base
read, one, emit, copy=base.read, base.one, base.emit, base.copy
def swap(s,changes):
    for before,after in changes.items():s=one(s,before,after)
    return s
def rules():
    # Keep 0.3.3 byte-for-byte as the first closure. Only change offline LabEngine.
    old=read(base.TRAIN)
    made=base.build_engine()
    assert made.startswith(old+'\n')
    s=made[len(old)+1:]
    s=swap(s,{
        "    if (labActive(s, 'chain')) {":"""    if (labActive(s, 'loop') || labActive(s, 'once')) {
      frame.willLink=true;
      // The limit attaches to one physical card, not a name, cost or template.
      // The first manual play spends eligibility even if no previous seal existed.
      if (labActive(s,'once')) {
        const seen=s.flags.silkCards||(s.flags.silkCards={});
        if (seen[frame.uid]) {
          note(s, '本回合已用过这张牌 · 只系新结。');
          event(s, 'threadUsed', {uid:frame.uid});
          frame.repeated=true;
        }
        seen[frame.uid]=true;
      }
    }
    if (labActive(s, 'chain')) {""",
        "labBefore(s,frame);\n      if (s.knot) {":"labBefore(s,frame);\n      if (s.knot && !frame.repeated) {",
        "      note(s, '连结 · 当场系好'":"      note(s, (s.variant==='chain'?'连结':s.variant==='loop'?'回环':'一线')+' · 当场系好'",
        "      ethereal: keywords.includes('虚无'),":"      ethereal: keywords.includes('虚无') && !(id==='R26' && plus),",
        "    if (!s.finishUid) return power(s, 'R26') ? '爪' : null;":"    if (!s.finishUid) return power(s, 'R26') && s.variant==='chain' ? '爪' : null;",
    })
    s=s.replace("labActive(s,'once')", "['once','silk'].includes(s.variant) && power(s,'R26')>0")
    s=s.replace("labActive(s, 'once')", "labActive(s,'once') || labActive(s,'silk')")
    s=s.replace("?'回环':'一线'","?'回环':s.variant==='silk'?'收束':'一线'")
    s=swap(s,{
        "if (has(s, 'L02')) scales(s, 1, '双生龙结');":"if (has(s, 'L02') && (s.variant!=='silk' || once(s,'l02SilkScale'))) scales(s, 1, '双生龙结');",
        "if (has(s, 'L02')) addEnergy(s, 1, '双生龙结');":"if (has(s, 'L02') && (s.variant!=='silk' || once(s,'l02SilkRefund'))) addEnergy(s, 1, '双生龙结');",
    })
    return old+'\n'+s
def trial():
    a=read(D/'trial.js')
    a=a[:a.index('    borrow: { name:')]+a[a.index('    live: { name:'):]
    a=a[:a.index("    borrow:{name:")]+a[a.index("    night:{name:"):]
    a=swap(a,{
        "  const forms = {":"""  const forms = {
    loop: { name:'回环', short:'每次打出', icon:'knot',
      rule:'虚无。每当你主动打出攻击或技能牌时，解结，然后按这张牌重新系结。',
      plus:'每当你主动打出攻击或技能牌时，解结，然后按这张牌重新系结。',
      edge:'没有旧结时只系结。洗回来也能再次解结。能力、自动打出和重放不参与。空过不凭空生结。升级只移除虚无。'},
    once: { name:'一线', short:'每张一次', icon:'wing',
      rule:'虚无。主动打出攻击或技能牌时，解结，然后重新系结。每张牌每回合仅首次打出时能解结。',
      plus:'主动打出攻击或技能牌时，解结，然后重新系结。每张牌每回合仅首次打出时能解结。',
      edge:'同名的两张牌各有机会。同一张牌本回合再次主动打出只系结。空结起手只系结，计入首次。自动、重放、能力和空过都跳过。升级只移除虚无。'},""",
        "  const scenes = {":"""  const scenes = {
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
      demo:['R26','C16','C03'],alt:['C16','R26','C03']},""",
        "  function trialSettings(key='intro')":"  function trialSettings(key='weave')",
        "{...row,text:forms[id].rule,plus:forms[id].plus}":"{...row,text:forms[id].rule,plus:forms[id].plus,keywords:['loop','once'].includes(id)?[...new Set([...row.keywords,'虚无'])]:row.keywords}",
        '观察三种新案能否把解结转化为下一手的优势。':'观察同一副牌的各方案能否连续解结。',
    })
    a=a[:a.index("    chain: { name:")]+"""    silk: { name:'收束', short:'双生各一次', icon:'claw',
      rule:'虚无。每张攻击或技能牌每回合首次主动打出时，解结。每次主动打出后，重新系结。',
      plus:'每张攻击或技能牌每回合首次主动打出时，解结。每次主动打出后，重新系结。',
      edge:'和一线的牌文相同。另调整双生龙结，每回合首次续写获得落鳞，首次转意回 1 费。无旧结时只系不解。同名牌分开算，重打只系结。'},
"""+a[a.index("    live: { name:"):]
    a=a.replace("['loop','once']","['loop','once','silk']")
    return a.replace('lanes.chain','lanes.loop').replace('next.chain','next.loop')
def site(out,check):
    out.mkdir(exist_ok=True,parents=True)
    for name,p in base.reference_assets().items():
        if name=='R05':p=HERE/'art/R05.png'
        if name in ['claw','wing'] and (out/('结饰/'+name+'.png')).is_file():p=out/('结饰/'+name+'.png')
        copy(out/'画稿'/f'{name}.png',p,check)
    emit(out/'src/cards.js','globalThis.CARDS='+base.js(base.data(base.CARDS))+';\n',check)
    emit(out/'src/rules.js',rules(),check)
    emit(out/'src/trial.js',trial(),check)
    emit(out/'src/session.js',read(D/'session.js').replace("'chain'","'loop'"),check)
    table=read(D/'table.js')
    table=table[:table.index(" }else if(lane.id==='borrow')")]+table[table.index(" }else{\n   const n=LiuEngine"):]
    table=swap(table,{
        " else if(lane.id==='chain'){":""" else if(lane.id==='loop'||lane.id==='once'){
   note=(lane.id==='loop'?'每次都解':'每张首次可解')+' · 已系 '+(f.linksMade||0)+' 次';
 }else if(lane.id==='chain'){""",
        " if(!k||f.waitingFor&&f.waitingFor!==c.type){":""" if(lane.id==='once'&&f.silkCards?.[c.uid])return '已用 · 只系结';
 if(!k||f.waitingFor&&f.waitingFor!==c.type){
   if(['loop','once'].includes(lane.id)&&s.powers.some(uid=>s.cards[uid].key.startsWith('R26')))return '只系新结';""",
        "四案都保留空过时留下爪结的效果。":"回环和一线空过时不留结，连结和现版保留空过留爪的旧规则。虚无牌若在手中过回合就会消耗。升级后去掉虚无，强度不变。",
        " if(!on)note='白龙未生效 · 变身需 3 费';":" if(!on)note=v.exhaust?.some(c=>c.id==='R26')?'白龙已虚无消耗':v.hand.some(c=>c.id==='R26'&&c.ethereal)?'3 费 · 这回合不打将消耗':'白龙未生效 · 变身需 3 费';"
    })
    table=table.replace("　借势省下 '+l.stats.saved+' 费","　此回合即时系结 '+(l.state.flags.linksMade||0)+' 次")
    table=table.replace("lane.id==='loop'||lane.id==='once'", "['loop','once','silk'].includes(lane.id)").replace("lane.id==='once'&&f.silkCards","['once','silk'].includes(lane.id)&&f.silkCards").replace("['loop','once'].includes(lane.id)","['loop','once','silk'].includes(lane.id)")
    table=table.replace("回环和一线空过时不留结，连结和现版保留空过留爪的旧规则。","前三案空过不留结。现版空过留爪。").replace("双生龙结在每次续写时给予 1 张落鳞，每次转意时回 1 费。","双生龙结在续写时给予 1 张落鳞，转意时回 1 费。只有收束一案把两种奖励各限为每回合一次。")
    table=table.replace("(c.id==='R26'?'<p>未收笔时留下爪结。</p>':'')","(c.id==='R26'?'<p>'+esc(T.forms[board.id].edge)+'</p>':'')")
    table=table.replace("const warmed=v.powers", "const faded=v.exhaust.some(c=>c.id==='R26');const warmed=v.powers").replace("warmed?'已变身':'未变身'", "warmed?'已变身':faded?'已消耗':'未变身'")
    table=table.replace("cfg.plus?f.plus:f.rule;", "(cfg.plus?f.plus:f.rule)+(id==='silk'&&cfg.twin?' 双生龙结每回合两种奖励各限一次。':'');")
    table=table.replace("c.id==='R26'?'变身':'能力'", "c.id==='R26'?(c.ethereal?'虚无 · 变身':'变身'):'能力'")
    table=table.replace("每张首次可解","首次可解").replace(" · 已系 "," · 系 ").replace("升级后去掉虚无，强度不变。","前三案升级后仅去掉虚无，变身后的效果不变。")
    table=swap(table,{
        "function seat(){":read(HERE/'site/stitches.js')+"\nfunction seat(){",
        "btn('seal',art(k===":"btn('seal','<span class=\"knotwell\">'+art(k===",
        "'turn':'knot','seal-art')+'<span><strong>'":"'turn':'knot','seal-art')+'</span><span><strong>'",
        "board.act(uid);draw();":"board.act(uid);draw();flashSeal();",
        " else run.token=setTimeout(step,850);\n draw();":" else run.token=setTimeout(step,1075);\n draw();flashSeal();",
        " default:return;\n }\n draw();":" default:return;\n }\n draw();if(['target','skip','confirm','redo'].includes(a))flashSeal();",
        " if(run.at===run.list.length)run=null;":" if(run.at===run.list.length||board.here.stop)run=null;",
    })
    emit(out/'src/table.js',table,check)
    html=read(D/'table.html').replace('五官修画对照.html','银结试映.html').replace('五官修画对照','银结与修画').replace('白龙试牌桌','白龙 · 回环试打')
    html=html.replace('<a href="银结试映.html"', '<a href="强度笔记.html">强度笔记</a><a href="银结试映.html"')
    emit(out/'白龙回环试打.html',html,check)
    emit(out/'src/style.css',read(D/'style.css')+'''
.knotwell{flex:0 0 50px;display:grid;place-items:center;position:relative;width:50px;height:49px;}
.knotwell .seal-art{object-fit:contain;width:54px;height:54px;display:block;max-width:none;position:absolute}
.loom{position:absolute;width:70px;height:70px;background-size:800% 800%;pointer-events:none;filter:drop-shadow(0 1px 5px #b298f04a)}
@media(max-width:480px){.trial .nav{min-height:62px}.trial .nav nav{gap:8px;justify-content:flex-end;flex-wrap:wrap;row-gap:0}.trial .nav nav button{padding:4px 0}.trial .nav .brand{flex-shrink:0}}
@media(max-width:600px){.knotwell{flex-basis:43px;width:43px;height:44px}.knotwell .seal-art{width:47px;height:47px}.loom{width:58px;height:58px}}
''',check)
if __name__=='__main__':
    out=Path(sys.argv[1]).resolve()
    assert out.name=='银结双相' and M/'outputs' in out.parents
    site(out,'--check' in sys.argv)

