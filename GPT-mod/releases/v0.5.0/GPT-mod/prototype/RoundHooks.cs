using MegaCrit.Sts2.Core.CardSelection;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Rooms;
using MegaCrit.Sts2.Core.Models.Powers;

namespace Liubai;

// 跟随战斗订阅。所有可变数值属于 PlayerCombatState，联机玩家之间不共享。
public sealed partial class InkHooks : CustomSingletonModel
{
    public InkHooks() : base(HookType.Combat) { }

    public override Task BeforeSideTurnStart(PlayerChoiceContext choiceContext, CombatSide side,
        IReadOnlyList<Creature> participants, ICombatState combatState)
    {
        if (side == CombatSide.Player)
            foreach (var creature in participants)
                if (creature.Player is { PlayerCombatState:not null } p)
                {
                    var t=Ink.For(p);
                    t.Begin();
                    ShowKnot(t,null,false);
                    t.Knot?.ShowSeal(t.Pending);
                }
        return Task.CompletedTask;
    }

    public override bool ShouldClearBlock(Creature creature) =>
        creature.Player is not { PlayerCombatState:not null } p || !Ink.For(p).CarryBlock;

    public override async Task AfterBlockCleared(Creature creature)
    {
        if (creature.Player is not { PlayerCombatState:{ } state } p || !creature.IsAlive) return;
        var t=Ink.For(p);
        if (!t.DuringTurn || !t.RoundOnce.Add("begin-block")) return;
        t.CarryBlock=false;
        var bone=t.Value<AuraR18>();
        await Ink.Guard(p,t.BlockForThisTurn);
        await Ink.Guard(p,Math.Min(12,state.ExhaustPile.Cards.Count)*bone);
    }

    public override async Task AfterEnergyReset(Player player)
    {
        if (player.PlayerCombatState is not { } state) return;
        var t=Ink.For(player);
        if (!t.DuringTurn || !t.RoundOnce.Add("begin-energy")) return;
        if (!t.RoundOnce.Contains("begin-block")) await AfterBlockCleared(player.Creature);
        var delta=t.EnergyForThisTurn;
        if (delta>0) await PlayerCmd.GainEnergy(delta,player);
        if (delta<0) await PlayerCmd.LoseEnergy(Math.Min(-delta,state.Energy),player);
    }

    public override async Task BeforeHandDraw(Player player, PlayerChoiceContext choiceContext, ICombatState combatState)
    {
        if (player.PlayerCombatState == null || !player.Creature.IsAlive) return;
        var t=Ink.For(player);
        if (!t.DuringTurn || !t.RoundOnce.Add("begin-hand")) return;
        await Turn.WithdrawInvitation(player);
        var page=t.Bookmark;
        t.Bookmark=null;
        if (page!=null && (page is not D01 || DawnTarget.Available(player)) && page.Owner==player && !page.EnergyCost.CostsX && !BookCopies.IsCopy(page))
        {
            var count=t.Value<AuraA02>();
            for (var i=0; i<count && player.Creature.IsAlive; i++)
            {
                var copy=page.CreateClone();
                BookCopies.Label(copy);
                copy.SetToFreeThisCombat();
                if (!copy.Keywords.Contains(CardKeyword.Exhaust)) copy.AddKeyword(CardKeyword.Exhaust);
                if (!copy.Keywords.Contains(CardKeyword.Ethereal)) copy.AddKeyword(CardKeyword.Ethereal);
                await CardPileCmd.AddGeneratedCardToCombat(copy,PileType.Hand,player);
            }
        }
        await Ink.Scale(player,t.Value<AuraU34>(1,2));
    }

    public override decimal ModifyHandDraw(Player player, decimal count)
    {
        if (player.PlayerCombatState==null) return count;
        var t=Ink.For(player);
        return t.DrawForThisTurn==0 ? count : Math.Max(0,count+t.DrawForThisTurn);
    }

    public override Task AfterPlayerTurnStart(PlayerChoiceContext choiceContext, Player player)
    {
        if (player.PlayerCombatState!=null)
        {
            var t=Ink.For(player);
            t.DrawForThisTurn=0;
            ShowKnot(t,null,false);
            return t.DeliverInvitation();
        }
        return Task.CompletedTask;
    }

    public override async Task BeforeSideTurnEnd(PlayerChoiceContext choiceContext, CombatSide side,
        IEnumerable<Creature> participants)
    {
        if (side!=CombatSide.Player) return;
        foreach (var creature in participants.ToArray())
        {
            if (creature.Player is not { PlayerCombatState:not null } p) continue;
            var t=Ink.For(p);
            if (!t.DuringTurn || t.Ended) continue;
            t.Ended=true;
            t.SealInvitation();
            t.CloseKnots();
            ShowKnot(t,null,false);
            t.Knot?.ShowSeal(t.Pending);
            t.Bookmark=t.Value<AuraA02>()>0 ? t.Book : null;
            t.NextEnergy-=Math.Max(0,t.Debt-(t.Last is R05 ? 1 : 0));
            if (t.Last is C15) ++t.NextDraw;
            if (t.Last is C19) t.NextDraw+=t.Last.IsUpgraded ? 2 : 1;
            if (t.Last is U16) t.NextBlock+=t.Last.IsUpgraded ? 11 : 8;
            if (t.Last!=null)
                await Ink.Gain<StrengthPower>(choiceContext,p,t.Continued ? t.Value<AuraR20>(2,3) : t.Value<AuraR20>());
            if (t.Last?.Type==CardType.Attack)
                await Ink.Ping(choiceContext,p,t.Value<AuraU35>(5,7),Ink.Lowest(p));
            else if (t.Last?.Type==CardType.Skill)
                await Ink.Guard(p,t.Value<AuraU35>(4,6));
            var dragon=t.DragonForecast();
            if (p.Creature.IsAlive && !CombatManager.Instance.IsOverOrEnding)
            {
                await Ink.Guard(p,dragon.Block);
                if (!CombatManager.Instance.IsOverOrEnding)
                    await Ink.Ping(choiceContext,p,dragon.Hit,all:true);
            }
            t.DuringTurn=false;
            t.Marks.Clear();
        }
    }

    // 在原版清手前，向实际持牌者询问。允许确认零张。虚无不占限额。
    public override async Task BeforeFlush(PlayerChoiceContext choiceContext, Player player)
    {
        if (player.PlayerCombatState is not { } state || !player.Creature.IsAlive) return;
        var t=Ink.For(player);
        if (!t.RoundOnce.Add("before-flush")) return;
        async Task Offer(int limit,AbstractModel source,bool attacksOnly=false)
        {
            bool Accept(CardModel c) => (!attacksOnly || c.Type==CardType.Attack)
                && !c.ShouldRetainThisTurn && !c.Keywords.Contains(CardKeyword.Ethereal);
            var n=Math.Min(limit,state.Hand.Cards.Count(Accept));
            if (n<=0 || CombatManager.Instance.IsOverOrEnding) return;
            var prefs=new CardSelectorPrefs(new LocString("cards",attacksOnly ? "LIUBAI-R23.selection" : "LIUBAI-KEEP.selection"),0,n)
                { Cancelable=true,RequireManualConfirmation=true };
            var chosen=await CardSelectCmd.FromHand(choiceContext,player,prefs,Accept,source);
            foreach (var c in chosen)
                if (c.Pile==state.Hand && Accept(c)) CardCmd.ApplySingleTurnRetain(c);
        }
        for (var remaining=t.ExtraRetain;remaining>0;remaining-=3)
            await Offer(Math.Min(3,remaining),this);
        if (t.Turned && t.Value<AuraR23>() is >0 and var read)
            await Offer(read,this,attacksOnly:true);
        if (t.FirstRound && Ink.Relic<L09>(player) is { } stone)
        {
            stone.Flash();
            await Offer(2,stone);
        }
    }

    public override Task AfterFlush(PlayerChoiceContext choiceContext, Player player,
        IReadOnlyCollection<CardModel> flushedCards, IReadOnlyCollection<CardModel> retainedCards)
    {
        if (player.PlayerCombatState is not { } state) return Task.CompletedTask;
        var t=Ink.For(player);
        if (!t.RoundOnce.Add("after-flush")) return Task.CompletedTask;
        t.Retained.Clear();
        foreach (var c in retainedCards)
            if (c.Pile==state.Hand && c.ShouldRetainThisTurn && t.Retained.Add(c) && c is U07)
                c.DynamicVars.Damage.BaseValue+=c.IsUpgraded ? 7 : 5;
        if (t.Retained.Count>0) t.NextBlock+=t.Value<AuraU32>(5,8);
        t.FirstRound=false;
        return Task.CompletedTask;
    }

    public override Task AfterCombatEnd(CombatRoom room)
    {
        foreach (var p in room.CombatState.Players)
            if (p.PlayerCombatState!=null)
            {
                var t=Ink.For(p);
                ShowKnot(t,null,true);
                t.Knot?.ShowSeal(Seal.Empty);
            }
        return Task.CompletedTask;
    }
}
