using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Models.Powers;

namespace Liubai;

public sealed partial class InkHooks
{
    // 须亲自支付代价或选择赴约对象。
    public override bool ShouldPlay(CardModel card, AutoPlayType autoPlayType) =>
        card is not (C17 or U26 or D01) || autoPlayType == AutoPlayType.None;

    // 游戏先给出此次出牌来源，再求实际重放数。预览与自动打出不消耗重读。
    public override CardLocation ModifyCardPlayResultLocation(CardModel card, bool isAutoPlay,
        ResourceInfo resources, CardLocation cardLocation)
    {
        if (card.Type==CardType.Attack && card.Owner.PlayerCombatState!=null)
        {
            var t=Ink.For(card.Owner);
            if (isAutoPlay) t.ManualCandidates.Remove(card);
            else if (t.DuringTurn && t.Retained.Contains(card)) t.ManualCandidates.Add(card);
        }
        return cardLocation;
    }

    public override int ModifyCardPlayCount(CardModel card, Creature? target, int playCount)
    {
        if (card.Type!=CardType.Attack || card.Owner.PlayerCombatState==null) return playCount;
        var t=Ink.For(card.Owner);
        if (!t.DuringTurn || t.Ended || !t.ManualCandidates.Contains(card) || t.RoundOnce.Contains("R23"))
            return playCount;
        return playCount+t.Value<AuraR23>();
    }

    public override Task AfterModifyingCardPlayCount(CardModel card)
    {
        if (card.Owner.PlayerCombatState!=null)
        {
            var t=Ink.For(card.Owner);
            if (t.ManualCandidates.Remove(card)) t.RoundOnce.Add("R23");
        }
        return Task.CompletedTask;
    }

    static partial void CueCard(CardPlay play, Beat beat);
    static partial void ShowKnot(Turn turn, Beat? played, bool clear);

    public override Task BeforeCardPlayed(CardPlay cardPlay)
    {
        if (cardPlay.Player.PlayerCombatState==null) return Task.CompletedTask;
        var t=Ink.For(cardPlay.Player);
        t.ManualCandidates.Remove(cardPlay.Card);
        if (cardPlay.Card is D01 && (cardPlay.IsAutoPlay ||
            !DawnTarget.Accepts(cardPlay.Target,cardPlay.Player))) return Task.CompletedTask;
        var beat=t.Enter(cardPlay);
        if (beat==null) return Task.CompletedTask;
        ShowKnot(t,beat,false);
        CueCard(cardPlay,beat);
        if (beat.Answer!=Answer.None)
        {
            // 先锁定“这张牌是否续写”，牌本体可读。附加收益等本体完成才给。
            t.Knot?.ShowSeal(t.Pending);
            t.Knot?.Flash();
        }
        return Task.CompletedTask;
    }

    public override async Task AfterCardPlayed(PlayerChoiceContext choiceContext, CardPlay cardPlay)
    {
        var p=cardPlay.Player;
        if (p.PlayerCombatState==null) return;
        var t=Ink.For(p);
        if (!t.Beats.Remove(cardPlay,out var f) || !t.DuringTurn || t.Ended) return;
        bool Alive() => p.Creature.IsAlive && !CombatManager.Instance.IsOverOrEnding;
        if (!Alive()) return;
        if (f.Attack==2) await Ink.Gain<StrengthPower>(choiceContext,p,t.Value<AuraU31>(1,2));
        if (f.Skill==3 && t.Value<AuraR24>() is >0 and var mist)
        {
            await Ink.Ping(choiceContext,p,t.Value<AuraR24>(9,13),all:true);
            if (Alive()) await PlayerCmd.GainEnergy(mist,p);
        }
        if (!Alive()) return;
        if (f.Base>=2)
        {
            if (f.Draft>0 && t.RoundOnce.Add("U33")) await Ink.Draw(choiceContext,p,f.Draft);
            if (f.Weight>0 && t.RoundOnce.Add("R19")) await Ink.Gain<StrengthPower>(choiceContext,p,f.Weight);
        }
        if (f.IsZero && t.Value<AuraR22>(1,2) is >0 and var eye && t.RoundOnce.Add("R22"))
            await Ink.Draw(choiceContext,p,eye);
        if (f.TwoEach)
        {
            Ink.Relic<L07>(p)?.Flash();
            await Ink.Draw(choiceContext,p,2);
        }
        if (f.Answer!=Answer.None && Alive()) await Respond();
        if (f.Cut && Alive() && t.Untie(f,Seal.Claw))
        {
            t.Knot?.Flash();
            ShowKnot(t,f,false);
            await Respond();
        }
        if (!Alive()) return;
        t.Remember(f);
        t.Tie(cardPlay.Card,f);
        t.Knot?.ShowSeal(t.Pending);
        ShowKnot(t,null,false);
        await t.DeliverInvitation();

        async Task Respond()
        {
            if (f.Answer==Answer.Continue)
            {
                if (f.Open==Seal.Claw)
                {
                    // 原目标阵亡时只有尾尖的群体追击还可能命中，不对空位播放尾击。
                    bool canSweep = cardPlay.Target is not { IsHittable: false } ||
                        (Ink.Relic<L03>(p) != null && !t.BattleOnce.Contains("L03"));
                    if (p.Character is LiuBai && canSweep && p.Creature.CombatState?.HittableEnemies.Count > 0)
                        await CreatureCmd.TriggerAnim(p.Creature,"Tail",InkMotion.TailHitMs / 1000f);
                    if (Ink.Relic<L03>(p) is { } tip &&
                        t.BattleOnce.Add("L03"))
                    {
                        tip.Flash();
                        await Ink.Ping(choiceContext,p,4,all:true,tail:f);
                    }
                    // 无单体目标才选择最低血量。原目标已经倒下，普通尾击不会转火。
                    else await Ink.Ping(choiceContext,p,4,cardPlay.Target ?? Ink.Lowest(p),tail:f);
                }
                else { await Ink.Guard(p,4); f.SkillBlock+=4; }
                if (!Alive()) return;
                if (t.Knot is L02) await Ink.Scale(p,1);
            }
            else
            {
                await Ink.Draw(choiceContext,p,1);
                if (t.Knot is L02) await PlayerCmd.GainEnergy(1,p);
                if (Ink.Relic<L04>(p) is { } tag &&
                    t.BattleOnce.Add("L04"))
                {
                    tag.Flash();
                    await PlayerCmd.GainEnergy(1,p);
                }
                await Ink.Guard(p,t.Value<AuraR20>(6,9));
            }
            if (cardPlay.Card is U17 && Alive())
            {
                if (f.Answer==Answer.Continue) { await Ink.Guard(p,4); f.SkillBlock+=4; }
                else await Ink.Draw(choiceContext,p,1);
            }
        }
    }
}
