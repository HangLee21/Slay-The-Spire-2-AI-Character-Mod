from pathlib import Path
import json,re
home=Path(__file__).resolve().parent
r=home/'GPT-mod'
src=r/'prototype'
def put(p,q):p.write_text(json.dumps(q,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def get(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def edit(name,old,new):
 p=src/name;s=p.read_text(encoding='utf-8-sig')
 assert s.count(old)==1,(name,old,s.count(old))
 p.write_text(s.replace(old,new),encoding='utf8')
table="""B03|造成{Damage:diff()}点伤害。系翼结。|Deal {Damage:diff()} damage. Tie a Wing Knot.
B04|获得{Block:diff()}点格挡。系爪结。|Gain {Block:diff()} Block. Tie a Claw Knot.
C10|造成{Damage:diff()}点伤害，给予{Ink2:diff()}层虚弱。不解结，系翼结。|Deal {Damage:diff()} damage. Apply {Ink2:diff()} Weak. Skip untying. Tie a Wing Knot.
C13|不解结。抽{Ink1:diff()}张牌，可将1张手牌置顶。若置顶攻击牌，系爪结。|Skip untying. Draw {Ink1:diff()}. You may put a card from your hand on top of your draw pile. If it is an Attack, tie a Claw Knot.
C13.selection|可将一张手牌置顶。置顶攻击牌会系爪结。|You may put a card on top. An Attack ties a Claw Knot.
U05|造成{Damage:diff()}点伤害。可丢弃1张其他手牌。若丢弃技能牌，再造成4点伤害并再解1枚结。|Deal {Damage:diff()} damage. You may discard another card. If it is a Skill, deal 4 more damage and untie a second Knot.
U05.selection|可丢弃一张其他手牌。弃技能可追击并再解1枚结。|Discard a Skill to strike again and untie a second Knot. You may skip.
U13|随机造成{Damage:diff()}点伤害3次。每命中一名不同的敌人，获得{Block:diff()}点格挡。依次系翼结、爪结。|Deal {Damage:diff()} damage to a random enemy 3 times. Gain {Block:diff()} Block per distinct enemy hit. Tie Wing, then Claw.
U17|获得{Block:diff()}点格挡，抽1张牌。此牌解结时，额外结算一次该结的基础效果。|Gain {Block:diff()} Block. Draw 1 card. If this unties a Knot, repeat its base effect once.
U21|获得{Block:diff()}点格挡。将弃牌堆中1张攻击牌置顶。不解结，系爪结。|Gain {Block:diff()} Block. Put an Attack from your discard pile on top of your draw pile. Skip untying. Tie a Claw Knot.
A01|获得{Block:diff()}点格挡，抽2张牌。下回合获得1点能量。依次系爪结、翼结。|Gain {Block:diff()} Block. Draw 2 cards. Gain 1 Energy next turn. Tie Claw, then Wing.
R26|从下回合起，记住主动打出的单张攻击的最高单体伤害和单张技能的最高格挡。每回合结束时，对所有敌人造成记住的伤害并获得记住的格挡。|Starting next turn, remember your best single-target damage from one manual Attack and best Block from one manual Skill. At the end of your turn, deal that damage to ALL enemies and gain that Block.
D01|使一名晚音获得{Ink1:diff()}点格挡，下回合获得1点能量。若此牌解结，改为下回合获得2点能量。|Choose a Wanyin. She gains {Ink1:diff()} Block now and 1 Energy next turn. If this card unties a Knot, she gains 2 Energy next turn instead.
NOTE_FIRST|主动攻击或技能默认解开最早的结。攻击接爪追加4点固定伤害，技能接翼获得4点格挡。异类转意，抽1张牌。|A manual Attack or Skill normally unties the oldest Knot. Continue with an Attack on Claw for 4 extra damage or a Skill on Wing for 4 Block. Pivot with the other type to draw 1.
NOTE_END|最后主动打出的攻击或技能决定收笔。优先留下本回合新系的余结，否则按收笔留爪或翼。旧结消散。|Your last manual Attack or Skill is the Last Stroke. Carry unused new Knots first. Otherwise leave a Knot from your Last Stroke. Old Knots expire.
NOTE_TIE.title|系结|Tie
NOTE_TIE|可同时持有两枚，先系先解，新结当回合可用。每回合同名牌最多成功系结一次，满时保留原结。自动打出与重放不解不系。|Hold up to two Knots in order. New Knots can be used immediately. Each name can tie once per turn. Keep existing Knots if full. Auto-play and replays neither tie nor untie.
NOTE_MEMORY.title|白龙记忆|Dragon Memory
NOTE_MEMORY|多段按同一目标合计，群攻取单个目标最高值。计入续写与被格挡的伤害，不计过量、自动打出、重放和白龙自身的效果。|Sum hits per target and take the highest total. Count Continue bonuses and blocked damage. Exclude overkill, automatic plays, replays and the dragon itself.
relics/L01|最多持有两枚结。主动攻击或技能解开最早的结。同类续写，爪追加4伤或翼获得4挡。异类转意，抽1张。回合末留下新结，若无则按收笔留结。|Hold up to 2 Knots. Manual Attacks and Skills untie the oldest. Match Claw or Wing for 4 damage or 4 Block. Switch to draw 1. Carry new Knots, otherwise tie one from your Last Stroke.
powers/AURA_R26|从变身的下一回合起，记住主动攻击的最高单体伤害和主动技能的最高格挡。每回合结束时，重现两项记录。|From the turn after transforming, remember your best single-target Attack damage and best Skill Block. Repeat both records at the end of your turn.
powers/AURA_R26.smartDescription|每回合结束时，对所有敌人造成{InkValue}点伤害并获得{InkOther}点格挡。从变身的下一回合起分别记住单张攻击和技能的最高值。|At the end of your turn, deal {InkValue} damage to ALL enemies and gain {InkOther} Block. Remember each best manual play from the turn after transforming.
characters/LIU_BAI|一条收集半句话的白龙。\\n系下爪结与翼结，以攻击或技能续写或转意。|A white dragon who collects half-finished sentences.\\nTie Claw and Wing Knots. Continue or Pivot with Attacks and Skills."""
for lang,i in [('zhs',1),('eng',2)]:
 folder=src/'Localization'/lang
 data={k:get(folder/(k+'.json')) for k in ['cards','characters','powers','relics']}
 for line in table.splitlines():
    row=line.split('|')
    k=row[0];group,k=k.split('/') if '/' in k else ('cards',k)
    key='LIUBAI-'+k+('' if '.' in k else '.description')
    text=row[i].replace('\\n','\n')
    data[group][key]=text
    if key+'.x' in data[group]: raise AssertionError
    if k=='L01': data[group][key+'WithAmount']=text
 for k,v in data.items():put(folder/(k+'.json'),v)
cards=r/'design/data/cards.json'
rows=get(cards)
zh=get(src/'Localization/zhs/cards.json')
num={'B03':[(6,9)],'B04':[(5,8)],'C10':[(7,9),(1,2)],'C13':[(1,2)],'U05':[(4,6)],'U13':[(2,3),(2,3)],'U17':[(5,8)],'U21':[(6,9)],'A01':[(16,22)],'R26':[],'D01':[(6,9)]}
for card in rows:
 k=card['id']
 if k not in num:continue
 if k=='R26':card['keywords']=['虚无']
 for i,prop in enumerate(('text','plus')):
    it=iter(num[k])
    t=re.sub(r'\{\w+:diff\(\)\}',lambda _:str(next(it)[i]),zh['LIUBAI-'+k+'.description'])
    card[prop]=('虚无。' if k=='R26' and not i else '保留。' if k=='D01' else '')+t+('消耗。' if k in ('C13','D01') else '')
put(cards,rows)
edit('Support.cs','0.4.1.0','0.5.0.0')
meta=get(src/'Liubai.json')
meta.update(version='v0.5.0',description='双结。系下爪与翼，白龙记住一攻一守。与晚音同行时，收到一只折好的纸龙。')
put(src/'Liubai.json',meta)
