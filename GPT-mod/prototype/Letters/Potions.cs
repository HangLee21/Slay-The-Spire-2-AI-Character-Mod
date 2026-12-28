using MegaCrit.Sts2.Core.CardSelection;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Potions;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Localization;

namespace Liubai;

[Pool(typeof(InkPotionPool))]
public sealed class P01 : InkPotion
{
    public override PotionRarity Rarity => PotionRarity.Common;
    public override PotionUsage Usage => PotionUsage.CombatOnly;
    public override TargetType TargetType => TargetType.Self;

    public override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            yield return HoverTipFactory.FromCard<T01>(upgrade: true);
            if (!IsMutable || Owner?.PlayerCombatState is not { } combat)
                yield break;

            var space = new LocString("potions", Id.Entry + ".space");
            space.Add("Slots", Math.Max(0, CardPile.MaxCardsInHand - combat.Hand.Cards.Count));
            yield return new HoverTip(space);
        }
    }

    protected override async Task OnUse(PlayerChoiceContext choiceContext, Creature? target)
    {
        await Ink.Scale(Owner, 2, true);
    }
}

[Pool(typeof(InkPotionPool))]
public sealed class P02 : InkPotion
{
    public override PotionRarity Rarity => PotionRarity.Uncommon;
    public override PotionUsage Usage => PotionUsage.CombatOnly;
    public override TargetType TargetType => TargetType.Self;

    public override bool PassesCustomUsabilityCheck =>
        IsMutable && Owner?.PlayerCombatState is { } combat &&
        !combat.DiscardPile.IsEmpty && combat.Hand.Cards.Count < CardPile.MaxCardsInHand;

    protected override async Task OnUse(PlayerChoiceContext choiceContext, Creature? target)
    {
        if (!PassesCustomUsabilityCheck || Owner.PlayerCombatState is not { } combat)
            return;

        var prefs = new CardSelectorPrefs(SelectionScreenPrompt, 1);
        var cards = await CardSelectCmd.FromCombatPile(choiceContext, combat.DiscardPile, Owner, prefs);
        var card = cards.FirstOrDefault();
        if (card is null || card.Pile != combat.DiscardPile || !PassesCustomUsabilityCheck)
            return;

        // 直接移动原牌，让逆水梭通过标准换堆钩子结算。手牌溢出时不打折。
        var moved = await CardPileCmd.Add(card, PileType.Hand);
        if (moved.success && card.Pile == combat.Hand && !card.EnergyCost.CostsX &&
            card.EnergyCost.GetResolved() > 0)
            card.EnergyCost.AddThisTurn(-1, reduceOnly: true);
    }
}

[Pool(typeof(InkPotionPool))]
public sealed class P03 : InkPotion
{
    public override PotionRarity Rarity => PotionRarity.Rare;
    public override PotionUsage Usage => PotionUsage.CombatOnly;
    public override TargetType TargetType => TargetType.Self;

    protected override Task OnUse(PlayerChoiceContext choiceContext, Creature? target)
    {
        Ink.For(Owner).ExtraRetain += 3;
        Ink.For(Owner).NextEnergy += 2;
        return Task.CompletedTask;
    }
}
