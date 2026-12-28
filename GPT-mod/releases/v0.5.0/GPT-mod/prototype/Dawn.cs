using BaseLib.Patches.Content;
using BaseLib.Patches.Features;
using BaseLib.Utils.Attributes;
using HarmonyLib;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Models.CardPools;

namespace Liubai;

[HarmonyPatch(typeof(ModelDb), nameof(ModelDb.Init))]
internal static class DawnTarget
{
    [CustomEnum] public static TargetType LiubaiInviteWanyin = default;
    private static bool registered;

    [HarmonyPostfix]
    internal static void Register()
    {
        if (registered || LiubaiInviteWanyin == default || Enum.IsDefined(LiubaiInviteWanyin)) return;
        CustomTargetType.RegisterSingleTargetType(LiubaiInviteWanyin, Accepts);
        registered = true;
    }

    internal static bool IsWanyin(Player p) => p.Character.GetType().FullName == "ClaudeLady.LadyClaude";

    internal static bool Accepts(Creature? target, Player? owner) =>
        registered && owner is {Character: LiuBai, PlayerCombatState: not null} &&
        owner.Creature is {IsAlive:true, CombatState:{ } room} &&
        target is {IsAlive:true, Player:{ PlayerCombatState:not null } guest} &&
        owner != guest && guest.Creature == target && target.CombatState == room &&
        IsWanyin(guest) && room.Players.Contains(owner) && room.Players.Contains(guest);

    internal static bool Available(Player? owner) =>
        registered && owner is {Character:LiuBai, PlayerCombatState:not null} &&
        owner.Creature.CombatState is { } room && room.Players.Any(p => Accepts(p.Creature, owner));
}

[Pool(typeof(TokenCardPool)), CustomID("LIUBAI-D01")]
public sealed class D01 : InkCard
{
    public D01() : base(new("D01",0,0,CardType.Skill,CardRarity.Token,DawnTarget.LiubaiInviteWanyin,
        [CardKeyword.Retain, CardKeyword.Exhaust], [], [new("Ink1",6,9)])) { }

    public override TargetType TargetType => DawnTarget.LiubaiInviteWanyin;
    public override CardMultiplayerConstraint MultiplayerConstraint => CardMultiplayerConstraint.MultiplayerOnly;
    public override bool IsAllowedInBlitz => false;
    protected override bool IsPlayable => IsMutable && RunState != null && IsInCombat &&
        DawnTarget.Available(Owner) && base.IsPlayable;

    protected override async Task OnPlay(PlayerChoiceContext choiceContext, CardPlay play)
    {
        var target = play.Target;
        if (play.IsAutoPlay || !DawnTarget.Accepts(target,Owner)) return;
        var guest = target!.Player!;
        var combat = guest.PlayerCombatState;
        var answered = Ink.For(Owner).Beats.TryGetValue(play,out var beat) && beat.Answer != Answer.None;
        await CreatureCmd.TriggerAnim(Owner.Creature,"Cast",InkMotion.BloomMs/1000f);
        if (!DawnTarget.Accepts(target,Owner) || target.Player != guest ||
            guest.PlayerCombatState != combat || CombatManager.Instance.IsOverOrEnding) return;
        // NextEnergy is the same Player-scoped ledger as M05. No hand mutation or clock hooks.
        Ink.For(guest).NextEnergy+=answered ? 2 : 1;
        await Ink.Guard(guest,(int)DynamicVars["Ink1"].BaseValue);
    }
}

internal sealed partial class Turn
{
    private bool dawnDue, dawnGiven;

    internal void SealInvitation()
    {
        if (!dawnGiven && Last != null && DawnTarget.Available(Player)) dawnDue=true;
    }

    internal async Task DeliverInvitation()
    {
        if (!dawnDue || dawnGiven || !DuringTurn || Ended || CombatManager.Instance.IsOverOrEnding) return;
        if (!DawnTarget.Available(Player)) { dawnDue=false; return; }
        if (Player.PlayerCombatState!.Hand.Cards.Count >= CardPile.MaxCardsInHand) return;
        var room = Player.Creature.CombatState!;
        dawnGiven=true;
        dawnDue=false;
        await CardPileCmd.AddGeneratedCardToCombat(room.CreateCard<D01>(Player), PileType.Hand, Player);
    }

    internal static async Task WithdrawInvitation(Player owner)
    {
        if (owner.Character is not LiuBai || owner.PlayerCombatState is not { } state ||
            DawnTarget.Available(owner)) return;
        Ink.For(owner).dawnDue=false;
        var stale = new[] {state.Hand,state.DrawPile,state.DiscardPile,state.ExhaustPile}
            .SelectMany(pile=>pile.Cards).OfType<D01>().ToArray();
        foreach (var card in stale)
            if (!card.HasBeenRemovedFromState) await CardPileCmd.RemoveFromCombat(card,true);
    }
}

public sealed partial class InkHooks
{
    public override async Task AfterDeath(PlayerChoiceContext choiceContext, Creature creature, CardModel? source,
        bool wasRemovalPrevented, float deathAnimLength)
    {
        if (wasRemovalPrevented || creature.Player is not { } fallen) return;
        if (fallen.Character is LiuBai) await Turn.WithdrawInvitation(fallen);
        if (!DawnTarget.IsWanyin(fallen) || creature.CombatState is not { } room) return;
        foreach (var p in room.Players.ToArray()) await Turn.WithdrawInvitation(p);
    }
}
