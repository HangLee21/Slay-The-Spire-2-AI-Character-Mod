using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Entities.Players;

namespace DeepSeekFish;

public sealed class FishHooks : CustomSingletonModel
{
    public FishHooks():base(HookType.Combat) {}
    public override Task BeforeSideTurnStart(PlayerChoiceContext ctx,CombatSide side,
        IReadOnlyList<Creature> participants,ICombatState combat)
    {
        if(side==CombatSide.Player)
            foreach(var actor in participants)
                if(actor.Player is {PlayerCombatState:not null} p) Turn.For(p).Start();
        return Task.CompletedTask;
    }
    public override Task BeforeHandDraw(Player player,PlayerChoiceContext ctx,ICombatState combat) =>
        player.PlayerCombatState==null ? Task.CompletedTask : Turn.For(player).Breakfast(ctx);
    public override async Task AfterEnergyReset(Player player)
    {
        if(player.PlayerCombatState==null) return;
        var t=Turn.For(player);
        int n=t.NextEnergy;
        t.NextEnergy=0;
        await t.Gain(n);
    }
    public override decimal ModifyHandDraw(Player player,decimal count) =>
        player.PlayerCombatState==null ? count : count+Turn.For(player).DrawBonus;
    public override bool ShouldDraw(Player player,bool fromHandDraw) =>
        fromHandDraw || player.PlayerCombatState==null || !Turn.For(player).Quiet;
    public override bool ShouldClearBlock(Creature creature) =>
        creature.Player is not {PlayerCombatState:not null} p || !Turn.For(p).Carry;
    public override async Task AfterPlayerTurnStart(PlayerChoiceContext ctx,Player player)
    {
        if(player.PlayerCombatState==null) return;
        var t=Turn.For(player);
        t.Carry=false;
        if(t.Live && !t.Called && t.Has<L10>() && await t.Menu(ctx,true) is {} choice)
        {
            t.Called=true;
            if(choice is Wing) await t.Guard(8);
            else await t.Gain(1);
        }
    }
    public override async Task BeforeSideTurnEnd(PlayerChoiceContext ctx,CombatSide side,IEnumerable<Creature> participants)
    {
        if(side==CombatSide.Player)
            foreach(var actor in participants.ToArray())
                if(actor.Player is {PlayerCombatState:not null} p) await Turn.For(p).Close(ctx);
    }

    public override Task AfterCombatEnd(MegaCrit.Sts2.Core.Rooms.CombatRoom room)
    {
        foreach(var p in room.CombatState.Players)
            foreach(var r in p.Relics.OfType<FishRelic>()) r.Show(null);
        return Task.CompletedTask;
    }
    public override bool TryModifyEnergyCostInCombatLate(CardModel card,decimal originalCost,out decimal modifiedCost)
    {
        modifiedCost=originalCost;
        if(originalCost!=1 || card is not FishCard {CanShare:true,Type:CardType.Attack,IsMutable:true}
            || card.Pile?.Type!=PileType.Hand || card.Owner.PlayerCombatState is not {Energy:0}) return false;
        var t=Turn.For(card.Owner);
        if(!t.FreePair || !t.CanPair) return false;
        modifiedCost=0;
        return true;
    }
    public override async Task AfterCardPlayed(PlayerChoiceContext ctx,CardPlay play)
    {
        if(play.Player.PlayerCombatState==null) return;
        var t=Turn.For(play.Player);
        if(play.Card is not FishCard) t.Played++;
        if(t.Partner==null && play.IsLastInSeries) await t.AfterPlay(ctx);
    }
    public override async Task AfterCardChangedPiles(CardModel card,PileType oldPileType,AbstractModel? clonedBy)
    {
        if(card is not FishCard || oldPileType!=PileType.Play || card.Owner.PlayerCombatState==null) return;
        var t=Turn.For(card.Owner);
        if(t.PendingSink!=card) return;
        t.PendingSink=null;
        if(card.Pile?.Type==PileType.Discard) await t.Sink(card);
    }
    public override Task AfterCardDrawn(PlayerChoiceContext ctx,CardModel card,bool fromHandDraw)
    {
        if(card.Owner.PlayerCombatState!=null)
        {
            var t=Turn.For(card.Owner);
            t.Thinking.Remove(card);
            if(t.Buoy==card) t.Buoy=null;
        }
        return Task.CompletedTask;
    }
    public override async Task AfterCardExhausted(PlayerChoiceContext ctx,CardModel card,bool causedByEthereal)
    {
        if(card.Owner.PlayerCombatState==null) return;
        var t=Turn.For(card.Owner);
        if(t.Exhausted) return;
        t.Exhausted=true;
        int count=t.Buff("R25"),gold=Math.Min(count,t.GoldSpare);
        await t.Make(count-gold);
        await t.Make(gold,true);
    }
    public override decimal ModifyHpLostAfterOstyLate(Creature target,decimal amount,ValueProp props,
        Creature? dealer,CardModel? cardSource,DamagePreviewTiming timing)
    {
        if(amount<=0 || dealer?.Monster==null || !props.HasFlag(ValueProp.Move) ||
            target.Player is not {PlayerCombatState:not null} p) return amount;
        var t=Turn.For(p);
        if(t.Rate==0) return amount;
        if(timing==DamagePreviewTiming.None) t.Debt+=(int)amount;
        return 0;
    }
    public override async Task AfterDamageReceived(PlayerChoiceContext ctx,Creature target,DamageResult result,
        ValueProp props,Creature? dealer,CardModel? cardSource)
    {
        if(dealer?.Monster==null || target.Player is not {PlayerCombatState:not null} p || !props.HasFlag(ValueProp.Move)) return;
        var t=Turn.For(p);
        if(!t.Live) return;
        if(t.Debt>t.Buff("R13")) await PowerCmd.Apply<AuraR13>(ctx,target,t.Debt-t.Buff("R13"),target,null);
        if(t.Spikes>0 && dealer.IsAlive) await CreatureCmd.Damage(ctx,dealer,t.Spikes,ValueProp.Unpowered,target);
    }
}
