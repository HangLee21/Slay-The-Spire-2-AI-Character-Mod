using MegaCrit.Sts2.Core.Entities.Potions;
using MegaCrit.Sts2.Core.HoverTips;

namespace DeepSeekFish;

public abstract class FishRelic : CustomRelicModel
{
    public override string PackedIconPath => Art.Path("items-small/"+GetType().Name);
    protected override string PackedIconOutlinePath => PackedIconPath;
    protected override string BigIconPath => Art.Path("items/"+GetType().Name);
    private WeakReference<Turn>? combat;
    private int remaining;
    public override bool ShowCounter => combat!=null;
    public override int DisplayAmount => remaining;
    internal void Show(Turn? t)
    {
        if(!IsMutable || this is not (L01 or L02)) return;
        combat=t==null?null:new WeakReference<Turn>(t);
        remaining=t is {CanShare:true}?t.Quota-t.Shares:0;
        InvokeDisplayAmountChanged();
    }
    protected override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            if(this is L10) yield break;
            yield return Glossary.Explain(this is L04 or L05 or L06 ? "FISH" : this is L07 ? "LOW" : "SHARE");
            if(combat!=null && combat.TryGetTarget(out var t) && t.Me.IsAlive && t.Me.CombatState!=null)
            {
                string bottom=t.State.DrawPile.Cards.LastOrDefault()?.Title ?? "空";
                yield return new HoverTip(new MegaCrit.Sts2.Core.Localization.LocString("cards","DEEPSEEKFISH-NOTE_FISH.title"),
                    $"本回合还可以分饭 {remaining} 次。\n抽牌堆底　[gold]{bottom}[/gold]");
            }
        }
    }
}

public abstract class FishPotion : CustomPotionModel
{
    private string Bottle => Art.Path("items/"+GetType().Name);
    public override string CustomPackedImagePath => Bottle;
    public override string CustomPackedOutlinePath => Bottle;
    public override string CustomLargeImagePath => Bottle;
    public override PotionUsage Usage => PotionUsage.CombatOnly;
    public override TargetType TargetType => TargetType.Self;

    protected override async Task OnUse(PlayerChoiceContext ctx, Creature? target)
    {
        if(Owner.PlayerCombatState==null || !Owner.Creature.IsAlive) return;
        var t=Turn.For(Owner);
        switch(this)
        {
            case P01: await t.Make(2,true); break;
            case P02 when t.Space && await t.Pick(ctx,t.State.DiscardPile.Cards,"DIVE") is {} c:
                await t.Sink(c);
                await t.Fish(ctx,1);
                break;
            case P03 when !t.Forbidden: t.Moon(); t.Refresh(); break;
            case P02: await PotionCmd.TryToProcure<P02>(Owner); break;
            case P03: await PotionCmd.TryToProcure<P03>(Owner); break;
        }
    }
}

