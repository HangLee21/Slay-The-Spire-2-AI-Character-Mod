using System.Runtime.CompilerServices;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Models.Powers;
using MegaCrit.Sts2.Core.Rooms;

namespace ClaudeLady;

// One dial per player and combat. Remember the *instance* of the first card,
// not its id. A shuffle or a retrieval invalidates that particular invitation.
internal sealed partial class Turn(Player player)
{
    private static readonly ConditionalWeakTable<PlayerCombatState, Turn> Turns = new();
    internal static Turn For(Player p) => Turns.GetValue(
        p.PlayerCombatState ?? throw new InvalidOperationException("No player combat state."), _ => new Turn(p));

    internal readonly Clock Clock = new();
    private readonly Dictionary<CardPlay, Receipt> pending = new(ReferenceEqualityComparer.Instance);
    private CardModel? firstPlayed;
    private CardType? firstType;
    private bool played;
    private int attacks, signPlays, waits, collections;
    private readonly HashSet<CardPlay> paid = new(ReferenceEqualityComparer.Instance);
    internal Receipt ForPlay(CardPlay play) => pending.GetValueOrDefault(play);
    private Creature Me => player.Creature;
    internal bool Live => Me.IsAlive && !CombatManager.Instance.IsOverOrEnding;
    private T? Relic<T>() where T : LadyRelic =>
        player.Relics.OfType<T>().FirstOrDefault(r => !r.IsMelted && !r.HasBeenRemovedFromState);
    private LadyRelic? Watch => (LadyRelic?)Relic<L02>() ?? Relic<L01>();

    private void Show(bool onTime = false)
    {
        Watch?.Show(Clock.Ticks);
        if (player.Character is LadyClaude) LadyCue.SetDial(player, Clock.Ticks, onTime);
    }
    internal void Advance(int ticks)
    {
        Clock.Advance(ticks);
        Show();
    }

    private void ResetReceipts()
    {
        pending.Clear();
        paid.Clear();
        firstPlayed = null;
        firstType = null;
        played = false;
        attacks = signPlays = waits = collections = 0;
    }

    internal void Begin()
    {
        ResetReceipts();
        var headStart = Clock.FirstTurn ? Relic<L03>() : null;
        Clock.Begin(headStart != null, Me.GetPowerAmount<AuraR08>());
        if(Me.GetPowerAmount<AuraR08>()>0) LadyCue.Flash(player,"R08");
        headStart?.Flash();
        Show();
    }
    internal async Task AfterDraw()
    {
        Clock.DrawBonus = 0;
        int shield = Clock.NextBlock;
        Clock.NextBlock = 0;
        if (!Clock.Playing || !Live) return;
        if (shield > 0) await Guard(shield);
        await OfferInvitation();
        int n = Me.GetPowerAmount<AuraU32>();
        if (n <= 0) return;
        LadyCue.Flash(player,"U32");
        if (Hand(player).OfType<T01>().Any()) Sign(n);
        else await GiveSeats(player, n);
    }

    internal void End()
    {
        ResetReceipts();
        Clock.End();
        Show();
    }
    internal async Task Close(PlayerChoiceContext ctx)
    {
        if (!Clock.Playing) return;
        bool two = Clock.Ticks == 2;
        if (two) Clock.WaitTurns++;
        if (Live && (two || Clock.Ticks == 1 && Clock.Dim))
        {
            int count = await Sing(ctx, CardPile.MaxCardsInHand);
            if (Live && two)
            {
                if(Me.GetPowerAmount<AuraU30>()>0) LadyCue.Flash(player,"U30");
                if(Me.GetPowerAmount<AuraU33>()>0) LadyCue.Flash(player,"U33");
                if(count>0 && Me.GetPowerAmount<AuraR23>()>0) LadyCue.Flash(player,"R23");
                Clock.NextDraw += Me.GetPowerAmount<AuraU30>();
                await Guard(Me.GetPowerAmount<AuraU33>());
                if (count > 0) Clock.NextEnergy += Me.GetPowerAmount<AuraR23>();
            }
        }
        End();
    }

    internal void Enter(CardPlay play)
    {
        bool manual = Clock.Playing && !play.IsAutoPlay && play.IsFirstInSeries;
        if (!manual) return;
        var receipt = Clock.Enter(false, true, Auras.Capture(Me));
        if (!played) { firstPlayed = play.Card; played = true; }
        if (receipt.Appointment == 1) firstType = play.Card.Type;
        if (play.Card.Type == CardType.Attack) attacks++;
        if (play.Card is T01) signPlays++;
        if (play.Card is LadyCard { HasWaiting:true }) waits++;
        pending.Add(play, receipt);
        Show(receipt.OnTime);
    }

    internal void LeftDiscard(CardModel card)
    {
        if (ReferenceEquals(firstPlayed, card)) firstPlayed = null;
    }
    internal static IReadOnlyList<CardModel> Hand(Player p) => p.PlayerCombatState!.Hand.Cards;
    internal async Task GiveSeats(Player recipient, int count, bool upgrade = false)
    {
        if (recipient.PlayerCombatState == null || recipient.Creature.CombatState is not { } combat) return;
        while (count-- > 0 && Live && Hand(recipient).Count < CardPile.MaxCardsInHand)
        {
            var seat = combat.CreateCard<T01>(recipient);
            if (upgrade) CardCmd.Upgrade(seat);
            await CardPileCmd.AddGeneratedCardToCombat(seat, PileType.Hand, player);
        }
    }
    internal void Sign(int n)
    {
        foreach (var card in Hand(player).OfType<T01>().Where(c => !c.IsUpgraded).Take(n).ToArray())
            CardCmd.Upgrade(card);
    }
    internal async Task<bool> Collect(PlayerChoiceContext ctx, CardPlay play)
    {
        if (paid.Contains(play)) return true;
        var sign = Hand(player).OfType<T01>().OrderBy(c => c.IsUpgraded).FirstOrDefault();
        if (sign == null) return false;
        var moved = await CardCmd.Exhaust(ctx, sign);
        if (moved is not { success:true, targetPile:PileType.Exhaust }) return false;
        if (pending.ContainsKey(play)) { paid.Add(play); collections++; }
        return true;
    }
    internal async Task TakeBack(bool fromExhaust, int count)
    {
        var state = player.PlayerCombatState!;
        var pile = fromExhaust ? state.ExhaustPile : state.DiscardPile;
        var matches = pile.Cards.Reverse().Where(c => fromExhaust ? c is T01 : c is LadyCard { HasWaiting:true });
        foreach (var c in matches.Take(count).ToArray())
        {
            if (Hand(player).Count >= CardPile.MaxCardsInHand) return;
            if (!fromExhaust) LeftDiscard(c);
            await CardPileCmd.Add(c, PileType.Hand);
        }
    }

    internal async Task Guard(int n)
    {
        if (n>0 && Live) await CreatureCmd.GainBlock(Me, n, ValueProp.Unpowered, null);
    }
    internal async Task Volley(PlayerChoiceContext ctx, int n)
    {
        if (n>0 && Live && Me.CombatState is { } c && c.HittableEnemies.Count > 0)
            await CreatureCmd.Damage(ctx, c.HittableEnemies.ToArray(), n, ValueProp.Unpowered, Me);
    }
    internal async Task<int> Sing(PlayerChoiceContext ctx, int limit)
    {
        // Only the snapshot receives cues. New cards produced by Waiting don't join.
        var chorus = Hand(player).OfType<LadyCard>().Where(c => c.HasWaiting).Take(limit).ToArray();
        foreach (var card in chorus)
        {
            if (!Live) break;
            if (card.Pile?.Type == PileType.Hand) await card.Waiting(ctx, this);
        }
        return chorus.Length;
    }
    private async Task Reward(PlayerChoiceContext ctx, CardType type)
    {
        if (!Live) return;
        switch (type)
        {
            case CardType.Attack:
                var target = Me.CombatState?.HittableEnemies.OrderBy(c => c.CurrentHp).FirstOrDefault();
                if (target != null) await CreatureCmd.Damage(ctx, target, 4, ValueProp.Unpowered, Me);
                break;
            case CardType.Skill: await Guard(5); break;
            case CardType.Power: await CardPileCmd.Draw(ctx, 1, player); break;
        }
    }
    private async Task OnTime(PlayerChoiceContext ctx, CardPlay play, Receipt receipt)
    {
        bool first = receipt.Appointment == 1;
        bool second = receipt.Appointment == 2;
        if (first && Watch is { } watch)
        {
            watch.Flash();
            await Reward(ctx, play.Card.Type);
            if (Live && watch is L02 && firstPlayed is { } guest && !ReferenceEquals(guest,play.Card)
                && guest.Pile?.Type == PileType.Discard && guest.Owner == player && Hand(player).Count < CardPile.MaxCardsInHand)
            {
                firstPlayed = null;
                await CardPileCmd.Add(guest, PileType.Hand);
            }
        }
        if (Live && second && Relic<L04>() is { } spoon)
        {
            spoon.Flash();
            await PlayerCmd.GainEnergy(1, player);
        }
        var a = receipt.Before;
        if(Live && a.U10>0) LadyCue.Flash(player,"U10");
        await Guard(a.U10);
        if(Live && a.U11>0) LadyCue.Flash(player,"U11");
        await Volley(ctx, a.U11);
        if(first && a.U12>0 && Live) LadyCue.Flash(player,"U12");
        if (first && a.U12>0 && Live) await CardPileCmd.Draw(ctx, a.U12, player);
        if(first && a.R06>0 && Live) LadyCue.Flash(player,"R06");
        if (first && a.R06>0 && Live) await PlayerCmd.GainEnergy(a.R06, player);
        if(a.R07>0 && Live) LadyCue.Flash(player,"R07");
        if (a.R07>0 && Live) await PowerCmd.Apply<StrengthPower>(ctx, Me, a.R07, Me, null);
        if (first && a.R22>0 && Live)
        {
            LadyCue.Flash(player,"R22",play.Card.Type==CardType.Attack?1:play.Card.Type==CardType.Skill?2:3);
            if (play.Card.Type != CardType.Skill) await Guard(a.R22);
            if (play.Card.Type != CardType.Attack) await Volley(ctx, a.R22);
        }
        if(second && firstType!=null && a.R24>0 && Live) LadyCue.Flash(player,"R24");
        if (second && firstType is { } original)
            for (int i=0; i<a.R24 && Live; ++i) await Reward(ctx, original);
        if(first && a.A02>0 && Live) LadyCue.Flash(player,"A02",1);
        if (first && a.A02>0 && Live) await GiveSeats(player, a.A02);
        if (first && a.R26>0 && Live)
        {
            LadyCue.Song(player);
            await Volley(ctx, a.R26);
            if (Live) await Sing(ctx, 2);
        }
    }
    internal async Task Settle(PlayerChoiceContext ctx, CardPlay play)
    {
        if (!pending.Remove(play, out var receipt) || !Clock.Playing) return;
        bool cashed = paid.Remove(play);
        if (!Live || Me.CombatState == null) return;
        if (receipt.OnTime) await OnTime(ctx, play, receipt);
        var a = receipt.Before;
        if (cashed)
        {
            if(a.U34>0 && collections==1 && Live) LadyCue.Flash(player,"U34");
            if (a.U34>0 && collections==1 && Live) await CardPileCmd.Draw(ctx, a.U34, player);
            if(a.A02>0 && Live) LadyCue.Flash(player,"A02",2);
            if (a.A02>0 && Live) await PowerCmd.Apply<StrengthPower>(ctx, Me, a.A02, Me, null);
        }
        if(Live && a.U31>0 && play.Card is T01 && signPlays==1) LadyCue.Flash(player,"U31");
        if (play.Card is T01 && signPlays==1) await Volley(ctx, a.U31);
        if(Live && a.U35>0 && play.Card.Type==CardType.Attack && attacks==1 && !receipt.OnTime) LadyCue.Flash(player,"U35");
        if (play.Card.Type==CardType.Attack && attacks==1 && !receipt.OnTime) await Guard(a.U35);
        if(Live && a.R25>0 && waits==1 && play.Card is LadyCard { HasWaiting:true }) LadyCue.Flash(player,"R25");
        if (waits==1 && play.Card is LadyCard { HasWaiting:true } held)
            for (int i=0; i<a.R25 && Live; i++) await held.Waiting(ctx, this);
        if (Live) await OfferInvitation(receipt.OnTime);
    }
}

public sealed partial class LadyHooks : CustomSingletonModel
{
    public LadyHooks() : base(HookType.Combat) { }

    public override Task BeforeSideTurnStart(PlayerChoiceContext choiceContext, CombatSide side,
        IReadOnlyList<Creature> participants, ICombatState combatState)
    {
        if (side == CombatSide.Player)
            foreach (var actor in participants)
                if (actor.Player is { PlayerCombatState: not null } p) Turn.For(p).Begin();
        return Task.CompletedTask;
    }

    public override Task AfterCardChangedPiles(CardModel card, PileType oldPileType, AbstractModel? clonedBy)
    {
        if (oldPileType == PileType.Discard && card.Owner is { PlayerCombatState:not null } p)
            Turn.For(p).LeftDiscard(card);
        return Task.CompletedTask;
    }

    public override Task BeforeCardPlayed(CardPlay cardPlay)
    {
        if (cardPlay.Player.PlayerCombatState != null) Turn.For(cardPlay.Player).Enter(cardPlay);
        return Task.CompletedTask;
    }

    public override Task AfterCardPlayed(PlayerChoiceContext choiceContext, CardPlay cardPlay) =>
        cardPlay.Player.PlayerCombatState != null
            ? Turn.For(cardPlay.Player).Settle(choiceContext, cardPlay) : Task.CompletedTask;

    public override async Task AfterEnergyReset(Player player)
    {
        if (player.PlayerCombatState == null) return;
        var c = Turn.For(player).Clock;
        int amount = c.EnergyBonus;
        c.EnergyBonus = 0;
        if (c.Playing && amount > 0) await PlayerCmd.GainEnergy(amount, player);
    }

    public override decimal ModifyHandDraw(Player player, decimal count) =>
        player.PlayerCombatState == null ? count : count + Turn.For(player).Clock.DrawBonus;

    public override Task AfterPlayerTurnStart(PlayerChoiceContext choiceContext, Player player)
    {
        if (player.PlayerCombatState != null) return Turn.For(player).AfterDraw();
        return Task.CompletedTask;
    }

    public override async Task BeforeSideTurnEnd(PlayerChoiceContext choiceContext, CombatSide side,
        IEnumerable<Creature> participants)
    {
        if (side == CombatSide.Player)
            foreach (var actor in participants)
                if (actor.Player is { PlayerCombatState: not null } p) await Turn.For(p).Close(choiceContext);
    }

    public override Task BeforeHandDraw(Player player, PlayerChoiceContext choiceContext, ICombatState state) =>
        Turn.WithdrawInvitation(player);

    public override async Task AfterDeath(PlayerChoiceContext choiceContext, Creature creature, CardModel? source,
        bool wasRemovalPrevented, float deathAnimLength)
    {
        if (wasRemovalPrevented || creature.Player is not { } fallen ||
            !WindowTarget.IsLiubai(fallen) || creature.CombatState is not { } room) return;
        foreach (var p in room.Players.ToArray()) await Turn.WithdrawInvitation(p);
    }

    public override Task AfterCombatEnd(CombatRoom room)
    {
        foreach (var p in room.CombatState.Players)
            if (p.PlayerCombatState != null) { Turn.For(p).End(); LadyCue.Clear(p); }
        return Task.CompletedTask;
    }
}
