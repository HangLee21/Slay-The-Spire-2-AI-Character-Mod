"""Compile the playtest design into model classes and localization tables."""
import json,re,sys
from pathlib import Path
P=Path(__file__).resolve().parent
def read(name):return json.loads((P.parent/'design'/(name+'.json')).read_text(encoding='utf8'))
def put(path,text):
 f=P/path
 if '--check' in sys.argv:
  assert f.read_text(encoding='utf8')==text,path
 else:
  f.parent.mkdir(parents=True,exist_ok=True)
  f.write_text(text,encoding='utf8',newline='\n')
cards=read('cards');items=read('items')
prefix="DEEPSEEKFISH-"
char=prefix+'SHENSHEN'
src=['''// Generated from design/cards.json and design/items.json.
#nullable enable
using BaseLib.Utils.Attributes;
using MegaCrit.Sts2.Core.Models.CardPools;
using MegaCrit.Sts2.Core.Entities.Relics;
using MegaCrit.Sts2.Core.Entities.Potions;
namespace DeepSeekFish;''']
tables={k:{} for k in 'cards powers characters events relics potions ancients'.split()}
def loc(table,k,**args):
 for a,v in args.items():tables[table][k+'.'+a]=v
def attrs(pool,i):return f'[Pool(typeof({pool})), CustomID("{prefix}{i}")]'
def effects(es):
 return '['+', '.join('new("'+e['op']+'",'+str(e['n'])+',"'+e.get('when','')+'")' for e in es)+']'
def fmt(s):return json.dumps(s,ensure_ascii=False)
powers=[]
for c in cards:
 i=c['id'];k=prefix+i
 typ={'技能':'Skill','攻击':'Attack','能力':'Power'}[c['type']]
 rarity=dict(B='Basic',C='Common',U='Uncommon',R='Rare',T='Token',A='Ancient',M={'普通':'Common','罕见':'Uncommon','稀有':'Rare'}.get(c['rarity'],'Uncommon'))[i[0]]
 target='AnyEnemy' if typ=='Attack' or i in ('C14','T01') else 'AnyAlly' if i in ['M01','M02','M03','M05'] else 'Self'
 if i in ('U05','R01','R02'):target='AllEnemies'
 keyword='['+', '.join('CardKeyword.'+v for op,v in [('keep','Retain'),('burn','Exhaust')] if any(e['op']==op for e in c['effects']))+']'
 tag=dict(B01='[CardTag.Strike]',B02='[CardTag.Defend]').get(i,'[]')
 pool='TokenCardPool' if i=='T01' else 'FishCardPool'
 iface=', ITranscendenceCard' if i=='B04' else ', ITomeCard' if i=='A02' else ''
 method='public CardModel GetTranscendenceTransformedCard() => ModelDb.Card<A01>();' if i=='B04' else 'public CharacterModel TomeCharacter => ModelDb.Character<Shenshen>();' if i=='A02' else ''
 cost=str(c['cost']).replace('X','-1');up=str(c['costPlus']).replace('X','-1')
 def line(a,b):
  return c[a]+(('\n[gold]半份[/gold] '+c[b]) if c[b] else '')
 normal=line('text','halfText');plus=line('plus','halfPlusText')
 vs=[]
 def var(m):
  ix=len(vs)
  b=re.findall(r'\d+',plus)[ix]
  vs.append(f'new("Bowl{ix}",{m[0]},{b})')
  return '{Bowl'+str(ix)+':diff()}'
 if re.sub(r'\d+','#',normal)==re.sub(r'\d+','#',plus):
  text=re.sub(r'\d+',var,normal)
 else:
  text='{Meal}'
 loc('cards',k,title=c['name'],description=text)
 eff=',\n        '.join(effects(c[field]) for field in ('effects','enhanced','half','halfPlus'))
 src.append(f'''// {c["name"]}
{attrs(pool,i)}
public sealed class {i} : FishCard{iface}
{{
    public {i}() : base(new("{i}",{cost},{up},CardType.{typ},CardRarity.{rarity},TargetType.{target},{keyword},{tag},
        {eff},
        [{", ".join(vs)}],{fmt(normal)},{fmt(plus)})) {{ }}
    {method}
}}''')
 if typ=='Power' or i=='R13':
  powers.append(i)
  src.append(f'[CustomID("{prefix}AURA_{i}")] public sealed class Aura{i} : FishPower {{ }}')
  text=c['text']
  if i=='R13':text='下回合结束时，以格挡抵扣欠账。打出《我补！》可减免。'
  loc('powers',prefix+'AURA_'+i,title=c['name'] if i!='R13' else '欠账',description=text,smartDescription=('剩余欠账 {Amount}。' if i=='R13' else '累计 {Amount}。')+text)
src.append('''internal static class Auras
{
    internal static int Count(Creature me,string key)=>key switch {
'''+''.join('        "'+i+'"=>me.GetPowerAmount<Aura'+i+'>(),\n' for i in powers)+'''        _=>0 };
    internal static async Task Install(PlayerChoiceContext ctx,Creature me,FishCard card,int n)
    {
        switch(card.Code)
        {
'''+''.join('            case "'+i+'": await PowerCmd.Apply<Aura'+i+'>(ctx,me,n,me,card);break;\n' for i in powers)+'''            default:throw new InvalidOperationException(card.Code);
        }
    }
}''')
for x in items:
 i=x['id'];r='Relic' if i[0]=='L' else 'Potion'
 rarity={'普通':'Common','罕见':'Uncommon','稀有':'Rare','初始':'Starter','先古':'Ancient','商店':'Shop','事件':'Event'}[x['rarity']]
 special='public override RelicModel GetUpgradeReplacement()=>ModelDb.Relic<L02>();' if i=='L01' else ''
 src.append(f'''{attrs("Fish"+r+"Pool",i)}
public sealed class {i} : Fish{r}
{{
    public override {r}Rarity Rarity => {r}Rarity.{rarity};
    {special}
}}''')
 text=x['effect']
 if i=='L10':text='每回合开始时可喊姐姐，每场限一次。留白给 8 点固定格挡，大小姐给 1 点能量。'
 if i=='P02':text='选择弃牌堆的一张牌沉底，立即捞起。需要空手位与弃牌。'
 if i=='P03':text+=' 请在仍能分饭时饮用。'
 if r=='Relic':loc('relics',prefix+i,title=x['name'],description=text,flavor=x['flavor'],descriptionWithAmount=text)
 else:loc('potions',prefix+i,title=x['name'],description=text,shortDescription=text)
loc('relics','SEA_GLASS.'+char,title='潮蓝海玻璃')
for key,name,detail in [('SHARE','分饭','每回合一次。打出带半份的攻击后选一张带半份的技能，两张共耗 1 费，先技能后攻击。跳过则只打整份攻击。'),('HELP','顶班','自动消耗一张手中的《我补！》以获得额外效果。先用未升级的。'),('FISH','沉底与捞起','沉底放在抽牌堆最下方。捞起直接拿回底牌，空堆不洗，满手不拿。'),('LOW','收桌','这张牌离手后，手里至多还剩一张。')]:
 loc('cards',prefix+'NOTE_'+key,title=name,description=detail)
for key,text in dict(PAIR='选技能分饭，跳过则单打整份',MUST='本次免费分饭，请选一张搭档技能',FULL='选一张吃整份，或跳过',BENTO='选一张放回饭盒底，或跳过',SINK='选一张牌沉底',DIVE='选一张牌沉底再捞起',TRASH='选择要消耗的牌',HOLD='选择要保留的手牌',GET='选择一张牌拿回手中',TRAIN='选一张能分饭的牌升级',SWAP='选择打击或防御改装',REMOVE='选择一张牌移除').items():loc('cards',prefix+'NOTE_'+key,title=text)
for code,title,desc,art in [('Knock','敲盆','对选中的敌人造成固定伤害。','T01'),('Cover','盖盆','获得等量的固定格挡。','B02'),('Wing','喊留白','获得 8 点固定格挡。','R05'),('Clock','喊大小姐','获得 1 点能量。','U29')]:
 loc('cards',prefix+code.upper(),title=title,description=desc)
 src.append(f'''{attrs("TokenCardPool",code.upper())}
public sealed class {code} : MenuCard {{ public {code}() : base("{art}") {{ }} }}''')
loc('characters',char,title='深深',shortTitle='深深',titleObject='深深',description='“人，这把我带你！”\n打出有半份的攻击时，可选一张技能分饭。每回合一次，先技能后攻击。',possessiveAdjective='她的',pronounObject='她',pronounPossessive='她的',pronounSubject='她',aromaPrinciple='饭香越近，水声越响。',goldMonologue='五个烧饼……你那份是三。',eventDeathPrevention='等一下，我还有个姐姐！',bestiaryQuote='这个螃蟹我认识。它欠我两只碗。',cardsModifierDescription='深深的卡牌会出现在奖励和商店中。',cardsModifierTitle='深深的卡牌',unlockText='启用模组即可选择深深。')
tables['characters'][char+'.banter.alive.endTurnPing']='人，饭要凉了！'
tables['characters'][char+'.banter.dead.endTurnPing']='这回，换你带我了。'
loc('events','COLORFUL_PHILOSOPHERS.pages.INITIAL.options.CARD_POOL∴DEEPSEEKFISH-FISH_CARD_POOL',title='潮蓝色',description='从深深的普通、罕见和稀有牌中各选 1 张。每次有 {Cards} 张可选。')
for t in read('talk'):
 key=t['id']+'.talk.'+char+'.'+str(t['ind'])+'-'
 dest=tables['ancients']
 dest[key+'visit']=str(t['visit'])
 for j,x in enumerate(t['lines']):
  pos=key+str(j)+('r' if t['rep'] else '')+'.'
  dest[pos+('char' if x['speaker']=='深深' else 'ancient')]=x['line']
  if j<len(t['lines'])-1:dest[pos+'next']=['点点头','听她说','等一等','接过饭盆'][j%4]
for e in read('events'):
 k=prefix+e['id'];loc('events',k,title=e['title'])
 loc('events',k+'.pages.INITIAL',description='\n'.join(e['text']))
 for ch in e['choices']+[dict(id='D',label='离开',effect='和深深继续赶路。',end=[e['leave']])]:
  o=ch['id'][-1]
  loc('events',k+'.pages.INITIAL.options.'+o,title=ch['label'],description=ch['effect'])
  loc('events',k+'.pages.'+o,description='\n'.join(ch['end']))
 loc('events',k+'.pages.HOME',description='\n'.join(e['choices'][0]['end'])+'\n远处两扇窗户里，同时亮起了灯。')
put('Models.g.cs','\n\n'.join(src)+'\n')
for lang in ['zhs','eng']:
 for table,values in tables.items():put(f'Localization/{lang}/{table}.json',json.dumps(values,ensure_ascii=False,indent=2)+'\n')
print('93 cards,',len(powers),'power models,',len(items),'items,',len(tables['ancients']),'dialogue keys')
