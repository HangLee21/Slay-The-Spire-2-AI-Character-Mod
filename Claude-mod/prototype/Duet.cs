using BaseLib.Patches.Content;
using BaseLib.Patches.Features;
using BaseLib.Utils.Attributes;
using HarmonyLib;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Models.CardPools;

namespace ClaudeLady;

// BaseLib assigns the enum in its ModelDb.Init prefix. Only this card uses the
// filter. No reference to the other mod's assembly, pools, ID registry or RNG.
[HarmonyPatch(typeof(ModelDb), nameof(ModelDb.Init))]
internal static class WindowTarget
{
    [CustomEnum] public static TargetType WanyinInviteLiubai = default;
    internal static bool Ready { get; private set; }

    [HarmonyPostfix]
    internal static void Register()
    {
        if (Ready || WanyinInviteLiubai == default || Enum.IsDefined(WanyinInviteLiubai)) return;
        CustomTargetType.RegisterSingleTargetType(WanyinInviteLiubai, Accepts);
        Ready = true;
    }

    internal static bool IsLiubai(Player p) => p.Character.GetType().FullName == "Liubai.LiuBai";

    internal static bool Accepts(Creature? target, Player? owner) =>
        owner is { Character: LadyClaude, PlayerCombatState: not null } &&
        owner.Creature is { IsAlive: true, CombatState: { } room } &&
        target is { IsAlive: true, Player: { PlayerCombatState: not null } other } &&
        other != owner && other.Creature == target && target.CombatState == room &&
        IsLiubai(other) && room.Players.Contains(other) && room.Players.Contains(owner);

    internal static bool Available(Player? owner) =>
        Ready && owner is { Character: LadyClaude, PlayerCombatState: not null } &&
        owner.Creature.CombatState is { } room && room.Players.Any(p => Accepts(p.Creature,owner));
}

[Pool(typeof(TokenCardPool)), CustomID("CLAUDELADY-D01")]
public sealed class D01 : LadyCard
{
    public D01() : base(new("D01", 0, 0, CardType.Skill, CardRarity.Token, WindowTarget.WanyinInviteLiubai,
        [CardKeyword.Retain, CardKeyword.Exhaust], [],
        [new(Move.AllyBlock, "Time1", 9, 12), new(Move.AllyNextBlock, "Time2", 4, 4, Condition.Date)])) { }

    public override TargetType TargetType => WindowTarget.WanyinInviteLiubai;
    public override bool IsAllowedInBlitz => false;
    protected override bool IsPlayable => IsMutable && WindowTarget.Available(Owner) && base.IsPlayable;
}

internal sealed partial class Turn
{
    private bool earnedInvitation, createdInvitation;

    // One opportunity per Wanyin per combat. The hand and the source belong
    // to the same player. Never reserve a target while the card is in hand.
    private async Task OfferInvitation(bool onTime = false)
    {
        if (createdInvitation || player.Character is not LadyClaude || !Clock.Playing ||
            !Live || (!onTime && !earnedInvitation)) return;
        if (!WindowTarget.Available(player)) { earnedInvitation = false; return; }
        if (onTime) earnedInvitation = true;
        if (Hand(player).Count >= CardPile.MaxCardsInHand || Me.CombatState is not { } room) return;
        createdInvitation = true;
        earnedInvitation = false;
        await CardPileCmd.AddGeneratedCardToCombat(room.CreateCard<D01>(player), PileType.Hand, player);
    }

    internal static async Task WithdrawInvitation(Player owner)
    {
        if (owner.Character is not LadyClaude || owner.PlayerCombatState is not { } state ||
            WindowTarget.Available(owner)) return;
        For(owner).earnedInvitation = false;
        var stale = new[] {state.Hand, state.DrawPile, state.DiscardPile, state.ExhaustPile}
            .SelectMany(p => p.Cards).OfType<D01>().ToArray();
        foreach (var invitation in stale)
            await CardPileCmd.RemoveFromCombat(invitation, true);
    }
}
