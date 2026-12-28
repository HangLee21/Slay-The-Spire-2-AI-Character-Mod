"""Build only the energy trial's data overlays. The previous game files are read-only."""
from pathlib import Path
import json, re, shutil, sys
HOME=Path(__file__).resolve().parent
ROOT=HOME.parents[1]
OV=HOME/'overlay'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,x):
 p.parent.mkdir(exist_ok=True,parents=True)
 p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
def get(f):return read(ROOT/'design'/f)
def put(f,x):write(OV/'design'/f,x)
def replace_once(s,old,new):
 assert s.count(old)==1,old
 return s.replace(old,new)

cards=get('data/cards.json')
index={c['id']:c for c in cards}
assert len(cards)==93 and len(index)==93
assert len([c for c in cards if c['pool']!='衍生'])==92
assert index['C17']['name']=='换气' and index['U26']['name']=='换鳞'
index['C17'].update(cost=0,costPlus=0,
 text='失去4点格挡，获得1点能量。每回合限打出1次。',
 plus='失去3点格挡，获得1点能量。每回合限打出1次。',
 roles=['回费','格挡转化'],inputs=['格挡'],outputs=['能量','零费','技能'],keywords=[],
 partner='C16',line='贴地给4点格挡，够换1费。换气升级后，打出一片落鳞的3点格挡也能换。',**{'pass':'手中的格挡刚好够挡住下一击，或者很难在攻击前先垫出格挡。'})
index['U26'].update(cost=0,costPlus=0,
 text='消耗1张其他手牌，获得1点能量。若消耗的是落鳞，改为获得2点。每回合限打出1次。',
 plus='保留。消耗1张其他手牌，获得1点能量。若消耗的是落鳞，改为获得2点。每回合限打出1次。',
 retainedPlus=True,roles=['回费','消耗'],inputs=['手牌','落鳞'],outputs=['能量','零费','消耗','技能'],keywords=[],
 partner='C18',line='鳞雨给两张落鳞。交出一张换2费，另一张仍可打出挡伤害。',**{'pass':'经常只剩最后一张手牌，或牌组里几乎没有愿意消耗的牌。'})
assert all(c['id'] in ('C17','U26') or c==d for c,d in zip(cards,get('data/cards.json')))
put('data/cards.json',cards);write(HOME/'data/cards.json',cards)
ports=get('data/ports.json')
q={e['id']:e for e in ports}
q['Q01']['feed']=['C17','U26','U15','R10','U24','R13','A01']
q['Q01']['why']='换气花格挡，换鳞花手牌，两张都能当回合加费。偷闲可以空手启动，登云梯还照顾下一轮。'
q['Q04']['feed'].remove('U26');q['Q04']['use'].insert(0,'U26')
q['Q04']['why']='一片落鳞可以直接挡3，也可以交给换鳞拿2费。两种都会消耗落鳞，只有前者算打出落鳞。'
q['Q09']['feed'].remove('U26')
q['Q09']['why']='振翼先抽两张，再丢一张触发风读。回钩可以找回丢掉的技能。换鳞消耗手牌，无法触发风读。'
q['Q14']['feed'].remove('C17')
assert set(index)=={x for z in ports for a in ['feed','use'] for x in z[a]}
put('data/ports.json',ports)
edges=get('data/integration.json')
for v in edges:
 if v['item']=='棱彩宝石与玻璃眼珠':
  v['check']='非留白使用换气也要先有足够的格挡，支付后本回合立即得到1点能量。换鳞可以消耗其他手牌，只有落鳞能换2点能量。'
 if v['item']=='佩尔之泪':
  v.update(plan='换气只增加当前能量。回合结束时，由佩尔之泪按实际剩余能量计算。',check='比较换气后花完费用和留有费用的两次收笔，换气本身不得再给下回合加费。')
put('data/integration.json',edges)
rules=get('data/rules.json')
for v in rules:
 if '换气、伏山' in v.get('veto',''):v['veto']=v['veto'].replace('换气、伏山、越冬','伏山、越冬')
put('data/rules.json',rules)
en=get('localization/eng/cards.json')
en.update({'LIUBAI-C17.description':'Lose {Ink1:diff()} Block to gain 1 Energy. Play this card only 1 time each turn.',
 'LIUBAI-U26.description':'Exhaust 1 other card in your hand to gain 1 Energy, or 2 if it was a Shed Scale. Play this card only 1 time each turn.',
 'LIUBAI-U26.selection':'Exhaust another card in your hand. A Shed Scale grants 2 Energy instead.'})
put('localization/eng/cards.json',en)
s=(ROOT/'prototype/generate.py').read_text(encoding='utf-8-sig')
s=replace_once(s,'    text, upgraded=strip(a["text"]),strip(a["plus"])','''    text, upgraded=strip(a["text"]),strip(a["plus"])
    if a.get("retainedPlus"):
        # The original card does not retain. OnUpgrade applies the native keyword.
        assert a["id"]=="U26" and upgraded.startswith("保留。") and "保留" not in a["keywords"]
        upgraded=upgraded.removeprefix("保留。")''')
gen=OV/'prototype/generate.py';gen.parent.mkdir(parents=True,exist_ok=True);gen.write_text(s,encoding='utf-8',newline='\n')
if len(sys.argv)>1:
 target=Path(sys.argv[1]).resolve()
 assert target.name=='GPT-mod' and target!=ROOT and (target/'prototype/generate.py').exists()
 if not (target/'design').exists():
  shutil.copytree(ROOT/'design',target/'design',ignore=shutil.ignore_patterns('__pycache__','.cache','node_modules'))
 for f in list((OV/'design').rglob('*.json'))+[gen]:
  dest=target/f.relative_to(OV);dest.parent.mkdir(exist_ok=True,parents=True);shutil.copy2(f,dest)
print('92 + 1. Slots unchanged. Edited C17, U26 and related documentation.')

