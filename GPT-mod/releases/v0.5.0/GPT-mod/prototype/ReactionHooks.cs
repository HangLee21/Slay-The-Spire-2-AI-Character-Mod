using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Models.Powers;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

internal sealed partial class Turn
{
    // 第一张洗回空抽堆的牌恰好也在牌顶。按本次洗牌的实际实例排除这次换堆。
    internal readonly Stack<HashSet<CardModel>> ShuffleFrames = new();
}

public sealed partial class InkHooks
{
    // 跟随获得效果的玩家。其他角色持有裂谷、能力或遗物时也走同一套计数。
    private static Turn? ReactingTurn(Player? player, bool allowFinish = false)
    {
        if (player?.PlayerCombatState == null || !player.Creature.IsAlive
            || player.Creature.CombatState?.CurrentSide != CombatSide.Player
            || CombatManager.Instance.IsOverOrEnding) return null;
        var turn = Ink.For(player);
        return turn.DuringTurn && (allowFinish || !turn.Ended) ? turn : null;
    }

    private static L05? ReserveScale(Turn turn)
    {
        if (turn.Player.PlayerCombatState?.Phase != PlayerTurnPhase.Play
            || Ink.Relic<L05>(turn.Player) is not { } scale)
            return null;
        return turn.RoundOnce.Add(nameof(L05)) ? scale : null;
    }

    public override async Task AfterBlockGained(Creature creature, decimal amount, ValueProp props,
        CardModel? cardSource)
    {
        if (amount <= 0 || ReactingTurn(creature.Player, allowFinish: true) is not { } turn) return;
        var owner = turn.Player;
        if (turn.Recording(cardSource,CardType.Skill) is { } recorded)
            recorded.SkillBlock+=(int)amount;
        ++turn.BlockGains;
        var party = creature.CombatState!.Players;
        int share = turn.Value<AuraM04>(7, 7);
        int counter = turn.Value<AuraU28>(5, 7);
        // 先登记两个首次。两位同舟持有者互相给挡时，回传的格挡仍能给手中裂谷减费。
        bool toParty = share > 0 && turn.RoundOnce.Add("M04");
        bool toEnemies = counter > 0 && turn.RoundOnce.Add("U28");
        foreach (var card in owner.PlayerCombatState!.Hand.Cards.OfType<U10>().ToArray())
            card.EnergyCost.AddThisTurn(-1, reduceOnly: true);

        if (toParty)
        {
            foreach (var ally in party.ToArray())
            {
                if (ReactingTurn(owner, allowFinish: true) != turn) return;
                if (ally != owner && ally.PlayerCombatState != null && ally.Creature.IsAlive
                    && ally.Creature.CombatState == creature.CombatState)
                    await Ink.Guard(ally, share);
            }
        }
        if (toEnemies && ReactingTurn(owner, allowFinish: true) == turn)
            await Ink.Ping(new ThrowingPlayerChoiceContext(), owner, counter, all: true);
    }

    public override async Task AfterCardDiscarded(PlayerChoiceContext choiceContext, CardModel card)
    {
        // 只听弃手牌事件。照夜的抽堆移牌和回合末清手不消耗首次。
        if (ReactingTurn(card.Owner) is not { } turn) return;
        var scale = ReserveScale(turn);
        int draw = turn.Value<AuraU30>(2, 3);
        bool first = draw > 0 && turn.RoundOnce.Add("U30");
        if (scale != null)
        {
            scale.Flash();
            await Ink.Guard(turn.Player, 4);
        }
        // 银秤的格挡可能通过逆鳞直接结束战斗。
        if (first && ReactingTurn(turn.Player) == turn) await Ink.Draw(choiceContext, turn.Player, draw);
    }

    public override async Task AfterCardExhausted(PlayerChoiceContext choiceContext, CardModel card,
        bool causedByEthereal)
    {
        if (causedByEthereal || ReactingTurn(card.Owner) is not { } turn) return;
        var owner = turn.Player;
        ++turn.Exhausts;
        var scale = ReserveScale(turn);
        int guard = turn.Value<AuraU29>(4, 5);
        int ping = turn.Value<AuraR25>(4, 4) + turn.FlashCount * turn.Value<AuraR25>(2, 2);
        // 层数只增大每次的收益。两个次数上限各自独立，未铺能力不提前用掉次数。
        if (guard > 0 && turn.ArmorCount < 3) ++turn.ArmorCount;
        else guard = 0;
        if (ping > 0 && turn.FlashCount < 4) ++turn.FlashCount;
        else ping = 0;
        L08? horn = null;
        if (owner.PlayerCombatState?.Phase == PlayerTurnPhase.Play && ++turn.ExhaustTotal == 3
            && Ink.Relic<L08>(owner) is { } relic
            && turn.BattleOnce.Add(nameof(L08))) horn = relic;

        if (scale != null)
        {
            scale.Flash();
            await Ink.Guard(owner, 4);
        }
        if (guard > 0 && ReactingTurn(owner) == turn) await Ink.Guard(owner, guard);
        if (ping > 0 && ReactingTurn(owner) == turn) await Ink.Ping(choiceContext, owner, ping, Ink.Lowest(owner));
        if (horn != null && ReactingTurn(owner) == turn)
        {
            horn.Flash();
            await Ink.Gain<StrengthPower>(choiceContext, owner, 2);
            if (ReactingTurn(owner) == turn) await Ink.Gain<DexterityPower>(choiceContext, owner, 1);
        }
    }

    public override async Task AfterPowerAmountChanged(PlayerChoiceContext choiceContext, PowerModel power,
        decimal amount, Creature? applier, CardModel? cardSource)
    {
        if (power is not WeakPower || amount <= 0 || power.Amount <= 0 || !power.Owner.IsEnemy) return;
        var player = applier == null ? cardSource?.Owner : applier.Player ?? applier.PetOwner;
        if (ReactingTurn(player) is not { } turn) return;
        int dexterity = turn.Value<AuraR21>(2, 2);
        if (dexterity > 0 && turn.RoundOnce.Add("R21"))
            await Ink.Gain<DexterityPower>(choiceContext, turn.Player, dexterity);
    }

    public override void ModifyShuffleOrder(Player player, List<CardModel> cards, bool isInitialShuffle)
    {
        if (isInitialShuffle || player.PlayerCombatState == null) return;
        Ink.For(player).ShuffleFrames.Push(new HashSet<CardModel>(cards, ReferenceEqualityComparer.Instance));
    }

    public override Task AfterShuffle(PlayerChoiceContext choiceContext, Player shuffler)
    {
        if (shuffler.PlayerCombatState != null) Ink.For(shuffler).ShuffleFrames.TryPop(out _);
        return Task.CompletedTask;
    }

    public override async Task AfterCardChangedPiles(CardModel card, PileType oldPileType, AbstractModel? clonedBy)
    {
        if (card is D01 && !card.HasBeenRemovedFromState && card.Pile != null &&
            card.Owner.PlayerCombatState != null && !DawnTarget.Available(card.Owner))
        {
            await Turn.WithdrawInvitation(card.Owner);
            return;
        }
        if (oldPileType != PileType.Discard || card.HasBeenRemovedFromState || clonedBy != null
            || card.Pile is not { } pile || card.Owner.PlayerCombatState is not { } state) return;
        var turn = Ink.For(card.Owner);
        if (pile == state.DrawPile)
        {
            if (turn.ShuffleFrames.Any(frame => frame.Remove(card))) return;
            if (!DrawDestination.RequestedTop(pile) || !ReferenceEquals(pile.Cards.FirstOrDefault(), card)) return;
        }
        else if (pile != state.Hand) return;
        if (ReactingTurn(card.Owner) == null
            || Ink.Relic<L06>(card.Owner) is not { } shuttle
            || !turn.RoundOnce.Add(nameof(L06))) return;
        shuttle.Flash();
        await PlayerCmd.GainEnergy(1, card.Owner);
    }
}
