using BaseLib.Utils.Attributes;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Potions;
using MegaCrit.Sts2.Core.Entities.Relics;
using MegaCrit.Sts2.Core.HoverTips;

namespace ClaudeLady;

public abstract class LadyRelic : CustomRelicModel
{
    private int _ticks;

    public override string PackedIconPath => Art.Path("items-small/" + GetType().Name);
    protected override string PackedIconOutlinePath => PackedIconPath;
    protected override string BigIconPath => Art.Path("items/" + GetType().Name);

    public override bool ShowCounter => this is L01 or L02;
    public override int DisplayAmount => _ticks;
    internal void Show(int ticks)
    {
        if (!IsMutable || _ticks == ticks) return;
        _ticks = ticks;
        InvokeDisplayAmountChanged();
    }

    protected override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            yield return Glossary.Explain("DATE");
            if (this is L03) yield return Glossary.Explain("TICK");
            if (this is L01 or L02 && _ticks == 2) yield return Glossary.Explain("READY");
        }
    }
}

[Pool(typeof(LadyRelicPool)), CustomID("CLAUDELADY-L01")]
public sealed class L01 : LadyRelic
{
    public override RelicRarity Rarity => RelicRarity.Starter;
    public override RelicModel GetUpgradeReplacement() => ModelDb.Relic<L02>();
}

[Pool(typeof(LadyRelicPool)), CustomID("CLAUDELADY-L02")]
public sealed class L02 : LadyRelic
{
    public override RelicRarity Rarity => RelicRarity.Ancient;
}

[Pool(typeof(LadyRelicPool)), CustomID("CLAUDELADY-L03")]
public sealed class L03 : LadyRelic
{
    public override RelicRarity Rarity => RelicRarity.Common;
}

[Pool(typeof(LadyRelicPool)), CustomID("CLAUDELADY-L04")]
public sealed class L04 : LadyRelic
{
    public override RelicRarity Rarity => RelicRarity.Uncommon;
}

public abstract class LadyPotion : CustomPotionModel
{
    private string Bottle => Art.Path("items/" + GetType().Name);
    public override string CustomPackedImagePath => Bottle;
    public override string CustomPackedOutlinePath => Bottle;
    public override string CustomLargeImagePath => Bottle;
    public override PotionUsage Usage => PotionUsage.CombatOnly;
    public override TargetType TargetType => TargetType.Self;
}

[Pool(typeof(LadyPotionPool)), CustomID("CLAUDELADY-P01")]
public sealed class P01 : LadyPotion
{
    public override PotionRarity Rarity => PotionRarity.Common;
    public override IEnumerable<IHoverTip> ExtraHoverTips =>
        [Glossary.Explain("DATE"), Glossary.Explain("TICK")];

    protected override async Task OnUse(PlayerChoiceContext choiceContext, Creature? target)
    {
        if (Owner.PlayerCombatState == null || !Owner.Creature.IsAlive) return;
        Turn.For(Owner).Advance(2);
        await CardPileCmd.Draw(choiceContext, 1, Owner);
    }
}

[Pool(typeof(LadyPotionPool)), CustomID("CLAUDELADY-P02")]
public sealed class P02 : LadyPotion
{
    public override PotionRarity Rarity => PotionRarity.Uncommon;

    protected override async Task OnUse(PlayerChoiceContext choiceContext, Creature? target)
    {
        if (Owner.PlayerCombatState == null || !Owner.Creature.IsAlive) return;
        Turn.For(Owner).Clock.NextDraw += 2;
        await CreatureCmd.GainBlock(Owner.Creature, 12, ValueProp.Unpowered, null);
    }
}
