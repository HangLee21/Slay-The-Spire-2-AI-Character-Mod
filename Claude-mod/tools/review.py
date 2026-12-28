"""Local name/effect comparison. Stores only the author's cards, counts and match references."""
import argparse, collections, itertools, json, re, unicodedata
from pathlib import Path
from local_strings import read_strings

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'design/review'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', required=True, type=Path, help='Unmodified local game directory')
parser.add_argument('--dragon',type=Path,default=ROOT.parent/'GPT-mod')
parser.add_argument('--check',action='store_true')
args=parser.parse_args()
def read(file):
    return json.loads(Path(file).read_text(encoding='utf-8-sig'))
def emit(file,data):
    p=OUT/file
    if args.check:
        if not p.is_file() or p.read_text(encoding='utf-8')!=data:
            raise SystemExit(f'Please regenerate {p}')
    else:p.write_text(data,encoding='utf-8',newline='\n')
def key(s):
    return re.sub(r'[\W_]+','',unicodedata.normalize('NFKC',s).casefold())
def read_cards(directory):
    return {c['id']:c for c in read(ROOT/directory/'卡牌设计稿.json')}
def txt(c,plus=False):
    return re.sub(r'\{(\d+)\}',lambda m:str(c['effects'][int(m[1])][1+int(plus)]),c['template'])
def groups(data):
    pool=collections.defaultdict(list)
    for i,c in data.items():
        if c['type']=='能力': continue # all Power rows have a generic power placement operation
        # Intentionally ignore amount, conditions, cost, rarity, exhaustion, retention and order.
        ops=tuple(sorted(e[0] for e in c['effects']))
        pool[ops].append(i)
    same=[v for v in pool.values() if len(v)>1]
    return {'groups':same,'pairs':sum(len(list(itertools.combinations(v,2))) for v in same)}
def clean(s):
    s=re.sub(r'\[[^]]*]','',s)
    s=re.sub(r'\{[^}]*}','#',s)
    s=re.sub(r'\d+','#',s)
    return re.sub(r'[ 。，、“”：「」\r\n]','',s)
# This coarser check only nominates candidates. In particular, an effect behind
# a cost is not the same decision as an unconditional effect with that name.
def scan(s):
    patterns={
      '伤害':r'造成[^。]*?伤害','全体':r'全体|所有敌人','格挡':r'格挡','虚弱':r'虚弱',
      '易伤':r'易伤','抽牌':r'抽[^。]*?张','能量':r'能量|Energy|energyIcons',
      '力量':r'力量','敏捷':r'敏捷','造牌':r'加入手牌|添加到你的手牌|加入你的手牌',
      '弃牌堆':r'弃牌堆','延迟':r'下个?回合','次数':r'每当|每回合|每个你的回合',
      '消耗堆':r'消耗堆','保留':r'保留','升级':r'升级','消耗':r'消耗[。 ]?$',
    }
    return {k for k,pat in patterns.items() if re.search(pat,s)}
def common_signals(s):
    # Compare external surface actions separately from our private triggers.
    return scan(s)-{'保留','消耗','次数'}

old=read_cards('design/history/tea-v01')
new=read_cards('design')
notes=read(OUT/'notes.json')
gpt=read(args.dragon/'design/data/cards.json')
gpten=read(args.dragon/'design/localization/eng/cards.json')
strings=read_strings(args.game)
zh,en=strings['zhs'],strings['eng']
version=read(args.game/'release_info.json')['version']
ids=sorted(x[:-6] for x in zh if x.endswith('.title'))
peer={}
for i in ids:
    peer['原版 '+i]=(zh[i+'.title'],en.get(i+'.title',''),zh.get(i+'.description',''))
for row in gpt:
    peer['留白 '+row['id']]=(row['name'],gpten['LIUBAI-'+row['id']+'.title'],row['text'])
for record in notes.values():
    for i,name in re.findall(r'留白 ([A-Z]\d\d) ([^、]+)',record['peer']):
        assert peer['留白 '+i][0]==name,(i,name)
    for title in re.findall(r'原版 ([^、]+)',record['peer']):
        assert any(title.removeprefix('英文名 ') in (a,b) for a,b,_ in peer.values()), title
raw={n:(key(a),key(b),clean(s),common_signals(s)) for n,(a,b,s) in peer.items()}
def compare(rows):
    hits={'names':{},'exactTextShape':{},'surface':{}}
    for i,c in rows.items():
        if i in ['B01','B02']:continue
        k1,k2,t=key(c['name']),key(c['en']),clean(c['template'])
        marks=common_signals(c['template'])
        for ref,(a,b,v,signals) in raw.items():
            title=ref+' '+peer[ref][0]
            if k1==a or k2==b:
                hits['names'].setdefault(i,[]).append(title)
            if v and v==t:hits['exactTextShape'].setdefault(i,[]).append(title)
            if len(marks)>=2 and marks==signals:
                hits['surface'].setdefault(i,[]).append(title)
    hits['skeleton']=groups(rows)
    return hits

assert set(old)==set(new)
change=[i for i in new if any(old[i].get(k)!=new[i].get(k) for k in
     ['template','effects','cost','plusCost','retain','plusRetain','exhaust','type'])]
names=[i for i in new if old[i]['name']!=new[i]['name'] or old[i]['en']!=new[i]['en']]
assert set(notes)==set(change)|set(names),set(notes)^(set(change)|set(names))
for lang in ['name','en']:
    assert len({key(c[lang]) for c in new.values()})==len(new)
data={'version':version,'zhTitles':len(ids),'enTitles':sum(k.endswith('.title') for k in en),
    'zhDescriptions':sum(k.endswith('.description') for k in zh),
    'titleAndDescription':sum(i+'.description' in zh for i in ids),
    'gptCards':len(gpt),'rules':change,'renamed':names,'otherNames':[i for i in names if i not in change],
    'before':compare(old),'after':compare(new)}
emit('overlap.json',json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('AUDIT_OK',len(change),'reworks',len(data['otherNames']),'renames only')
for label in ('before','after'):
    r=data[label]
    print(label,r['names'],r['exactTextShape'],r['skeleton'],len(r['surface']))

def roster(items):
    return '、'.join(f"{i}《{new[i]['name']}》" for i in items)
def full(c):
    return str(c['cost'])+' 费　'+txt(c)+('升级后保留。' if c.get('plusRetain') else '')
report=f"""# 大小姐与留白的牌，哪些还像

对照 {len(gpt)} 张留白牌和本机原版 {version} 中英文本。中文表有 {len(ids)} 个标题、{data['zhDescriptions']} 条说明，{data['titleAndDescription']} 个编号两者兼有。这里有状态等非奖励条目，不能把标题数当作可选牌数。

改动 {len(change)} 张牌的规则。另有 {len(data['otherNames'])} 张只改名字。《落雪无声》让给留白，R20 改叫《拂去肩雪》。R06 的英文名从 Encore 改为 One More Bow。R26 取代旧稿《第三声以前》，没有增加金卡数量。角色的共用基础牌《打击》《防御》保留。

## 对照结果该怎么看

| 检查 | 上一稿 | 这一稿 | 范围 |
| --- | ---: | ---: | --- |
| 与外部同名的牌 | {len(data['before']['names'])} | {len(data['after']['names'])} | 中英名去标点、空白并合并大小写，跳过两张共用基础牌 |
| 与外部说明文字去数值后相同的牌 | {len(data['before']['exactTextShape'])} | {len(data['after']['exactTextShape'])} | 中文基础文本，去除富文本标记，替换数字及变量。旧稿命中回旋托盘和裙边藏针 |
| 自己牌池里效果种类和次数都一样的牌对 | {data['before']['skeleton']['pairs']} | {data['after']['skeleton']['pairs']} | 忽略数字、费用、顺序和触发条件，含初始牌。能力在数据里共用一个挂载动作，单独读牌复核 |
| 与外部共享至少两类表面效果的候选牌 | {len(data['before']['surface'])} | {len(data['after']['surface'])} | 关键词集合相等才记一次。例如“群体＋伤害”也会命中。见文末 |

前两行只检查文本。第三行的单位是牌对，同组三张算三对。最后一行只是提醒人回看。给敌人虚弱和易伤的《请换一支舞》仍然会命中《震荡波》，但把单个敌人交给队友集火，和让全场同时吃两层减益，打法已经不同。重复风险也可能漏检，尤其是能力、不同写法、用词相同但目标不同的牌。未用这个数字推导“原创率”。

## 还像的八对，值不值得留

| 哪些牌 | 有意保留的区别 |
| --- | --- |
| B03 请柬奉还、C01 先斩后奏、U14 撕掉名单 | 都打两下。前者付两费抢第三声，中者零费而且要避开第三声，后者拿一张签作代价。相同手牌会抢不同的顺位。 |
| B04 借一刻、C08 倒数第二块糖、R05 把表拨回去 | 同是格挡加拨表。一个用于开局，一个一次性免费补位，一个只有赴约时才直接接第二声。 |
| C04 失礼了、U17 下马威 | 都能打伤害和易伤。失礼了先打再挂，下马威在零刻先挂再打，能吃到自己的易伤。 |
| C12 白手套、U23 偏心 | 都有格挡和抽牌。一张零费要用第三声，一张花费和签，时间、资源门槛不同。 |

还要留心《明早见》和原版《充电》《拖延》，以及《侧身让路》和《违逆》。它们依旧做熟悉的事，前者要在首次赴约后再多打一张，后者要从零刻打出。优先观察这两张是否经常不用考虑顺序就能打。两张基础牌、部分常用攻防和过牌刻意留得简单。

## 形态与能力

- 留白《白龙形态》记的是变身以来解结的次数，先写结、下轮解结，决定成长为群伤还是格挡。大小姐《夜莺形态》只看本回合第一次赴约和手里还留着什么。她可以先唱两张，停在两刻再等全手。
- 原版《回响形态》会重打牌。夜莺只读等候一行，既不走表也不会消耗被唱的牌。普通《碎瓷舞》奖励每一次赴约，《缄默舞会》跟着第一次的牌型给攻防。《等你很久了》读的是主动交出去的那一张。
- 《橙花怀表》和留白《偏锋》都有追击和格挡的结果。前者按首次赴约立即结算，后者看收笔。删掉了先古怀表送签的中间方案，避免再做一份《双生龙结》的产牌奖励。

## 改了什么

| 牌 | 对照 | 旧效果 | 新效果 | 选择变在哪里 |
| --- | --- | --- | --- | --- |
"""
for i in sorted(notes,key=lambda i:list(new).index(i)):
    was,now=old[i],new[i]
    label=i+' '+now['name']
    if i in data['otherNames']:
        left,right=(was['name'],now['name']) if i=='R20' else (was['en'],now['en'])
    else: left,right=full(was),full(now)
    report+=f"| {label} | {notes[i]['peer']} | {left} | {right} | {notes[i]['why']} |\n"
report+="""
## 表面效果相似的候选

按共用词汇初筛，每张只列出最多三个例子。完整候选和旧稿在 [overlap.json](overlap.json)。部分牌因描述里的条件也用了“伤害”“格挡”等词而被列出。逐张看费用、作用目标、先后顺序、一次性限制、实际支付和留手价值，不能按第一列直接删牌。

| 大小姐 | 匹配条目数 | 例子 |
| --- | ---: | --- |
"""
for i,hits in data['after']['surface'].items():
    show=sorted(hits,key=lambda v:(not v.startswith('留白'),v))[:3]
    report+=f"| {roster([i])} | {len(hits)} | {'、'.join(show)} |\n"
emit('重复度复核.md',report)
