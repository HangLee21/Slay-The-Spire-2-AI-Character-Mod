using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Localization.DynamicVars;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

public abstract partial class InkCard : CustomCardModel
{
    internal sealed record PrintedNumber(string Key, int Normal, int Plus);
    internal sealed record Recipe(string Id, int Cost, int CostPlus, CardType Type,
        CardRarity Rarity, TargetType Target, CardKeyword[] Keywords, CardTag[] Tags, PrintedNumber[] Numbers);
    private readonly Recipe _recipe;
    public string Code => _recipe.Id;

    internal InkCard(Recipe recipe) : base(Math.Max(0, recipe.Cost), recipe.Type, recipe.Rarity, recipe.Target)
    {
        _recipe=recipe;
    }

    public override string CustomPortraitPath => Art.Path((Code[0]=='A' ? "ancient/" : "cards/")+Code);
    public override string PortraitPath => CustomPortraitPath;
    public override string BetaPortraitPath => CustomPortraitPath;
    protected override string PortraitPngPath => CustomPortraitPath;
    public override IEnumerable<string> AllPortraitPaths => [CustomPortraitPath];
    public override CardMultiplayerConstraint MultiplayerConstraint => Code[0]=='M'
        ? CardMultiplayerConstraint.MultiplayerOnly : CardMultiplayerConstraint.None;
    protected override bool HasEnergyCostX => this is R03;
    public override bool GainsBlock => _recipe.Numbers.Any(s=>s.Key=="Block");
    public override IEnumerable<CardKeyword> CanonicalKeywords => _recipe.Keywords;
    protected override HashSet<CardTag> CanonicalTags => [.._recipe.Tags];
    protected override IEnumerable<DynamicVar> CanonicalVars
    {
        get
        {
            foreach (var n in _recipe.Numbers)
                yield return n.Key switch {
                    "Damage" => new DamageVar(n.Normal,ValueProp.Move),
                    "Block" => new BlockVar(n.Normal,ValueProp.Move),
                    _ => new DynamicVar(n.Key,n.Normal)
                };
        }
    }

    protected override void OnUpgrade()
    {
        if (_recipe.Cost != _recipe.CostPlus) EnergyCost.UpgradeBy(_recipe.CostPlus - _recipe.Cost);
        foreach (var n in _recipe.Numbers)
            if (n.Plus != n.Normal) DynamicVars[n.Key].UpgradeValueBy(n.Plus-n.Normal);
    }

    protected override async Task OnPlay(PlayerChoiceContext choiceContext, CardPlay cardPlay)
    {
        if (Type != CardType.Attack && Owner.Character is LiuBai)
        {
            var action = Type == CardType.Power ? "PowerUp" : GainsBlock ? "Guard" : "Cast";
            int cue = action == "Guard" ? InkMotion.CoverMs : InkMotion.BloomMs;
            await CreatureCmd.TriggerAnim(Owner.Creature, action, cue / 1000f);
        }
        if (Type == CardType.Power) await ResolvePower(choiceContext);
        else await ResolveAction(choiceContext, cardPlay);
        // 与是否收笔无关。只要本体执行过，就有下轮加费。
        if (this is A01) ++Ink.For(Owner).NextEnergy;
    }
}
