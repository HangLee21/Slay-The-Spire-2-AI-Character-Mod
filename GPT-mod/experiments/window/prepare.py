"""Assemble against a read-only release in a NEW scratch directory. Python 3.11+."""
from pathlib import Path
import json, shutil, sys

here = Path(__file__).resolve().parent
release = here.parents[1] / "releases/v0.4.0/GPT-mod"
dest = Path(sys.argv[1]).resolve() / 'GPT-mod'
if dest.exists():
    raise SystemExit("Please choose a clean scratch directory")
shutil.copytree(release, dest, ignore=shutil.ignore_patterns('__pycache__','bin','obj'))
shutil.copytree(here/'GPT-mod',dest,dirs_exist_ok=True)
src = dest/'prototype'

def edit(name,a,b):
    p=src/name
    s=p.read_text(encoding='utf-8-sig')
    if s.count(a)!=1: raise ValueError((name,a,s.count(a)))
    p.write_text(s.replace(a,b),encoding='utf-8')
def update(path,func):
    data=json.loads(path.read_text(encoding='utf-8-sig'))
    func(data)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

edit('Support.cs','0.4.0.0','0.4.1.0')
edit('Liubai.json','v0.4.0','v0.4.1')
edit('Liubai.json','云回。','云回 · 西边第三扇窗联机试作。')
edit('Pack/pack.py','len(cards) == 93','len(cards) == 94')
edit('check_build.ps1',"$id -eq 'T01'","$id -in 'T01','D01'")
edit('PlayHooks.cs','两张牌都需本人选定代价，倒悬及其他自动打出不能替玩家支付。','须亲自支付代价或选择赴约对象。')
edit('PlayHooks.cs','card is not (C17 or U26)','card is not (C17 or U26 or D01)')
edit('PlayHooks.cs','var beat=t.Enter(cardPlay);','''if (cardPlay.Card is D01 && (cardPlay.IsAutoPlay ||
            !DawnTarget.Accepts(cardPlay.Target,cardPlay.Player))) return Task.CompletedTask;
        var beat=t.Enter(cardPlay);''')
edit('PlayHooks.cs','if (f.Answer==Answer.None || !Alive()) return;','''if (Alive()) await t.DeliverInvitation();
        if (f.Answer==Answer.None || !Alive()) return;''')
edit('Tips.cs','if (this is C01 or C02 or C03', 'if (this is D01 or C01 or C02 or C03')
edit('RoundHooks.cs','if (page!=null && page.Owner==player', 'if (page!=null && (page is not D01 || DawnTarget.Available(player)) && page.Owner==player')
edit('RoundHooks.cs','var page=t.Bookmark;', '''await Turn.WithdrawInvitation(player);
        var page=t.Bookmark;''')
edit('RoundHooks.cs','''t.DrawForThisTurn=0;
            ShowKnot(t,null,false);''','''t.DrawForThisTurn=0;
            ShowKnot(t,null,false);
            return t.DeliverInvitation();''')
edit('RoundHooks.cs','t.Ended=true;', '''t.Ended=true;
            t.SealInvitation();''')
edit('ReactionHooks.cs','if (oldPileType != PileType.Discard', '''if (card is D01 && !card.HasBeenRemovedFromState && card.Pile != null &&
            card.Owner.PlayerCombatState != null && !DawnTarget.Available(card.Owner))
        {
            await Turn.WithdrawInvitation(card.Owner);
            return;
        }
        if (oldPileType != PileType.Discard''')
name='趁天还没亮'
text='使一名晚音下回合获得1点能量。若此牌解结，她立即获得{Ink1:diff()}点格挡。'
for lang,title,desc,quote in [
 ('zhs',name,text,'“鞋都换好了，还问我往哪儿飞？”'),
 ('eng','Before Daybreak','Choose a Wanyin. She gains 1 Energy next turn. If this card unties a Knot, she gains {Ink1:diff()} Block now.', '“You changed your shoes and you still want to know where we’re flying?”')]:
    update(src/f'Localization/{lang}/cards.json',lambda loc:loc.update({
        'LIUBAI-D01.title':title,'LIUBAI-D01.description':desc,'LIUBAI-D01.flavor':quote}))
def rules(n): return '保留。'+text.replace('{Ink1:diff()}',str(n))+'消耗。'
update(dest/'design/data/cards.json',lambda cards:cards.append(dict(
    id='D01',name=name,pool='衍生',rarity='衍生',type='技能',cost=0,costPlus=0,
    text=rules(6),plus=rules(9),roles=['联机'],inputs=['解结'],outputs=['能量','格挡','零费','技能','消耗'],
    **{'pass':'每场战斗首次收笔后，下回合抽牌后加入手牌。仅同场有存活晚音时生成。'},
    tags=[],keywords=['保留','消耗'],partner='M05',line='纸龙把橙花印留在心口。',gainsBlock=False)))
print(dest)
