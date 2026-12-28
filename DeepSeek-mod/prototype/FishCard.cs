using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Localization.DynamicVars;
using MegaCrit.Sts2.Core.Models.Powers;

namespace DeepSeekFish;

public abstract class MenuCard(string image) : CustomCardModel(0,CardType.Skill,CardRarity.Token,TargetType.Self,false)
{
    public override string CustomPortraitPath => Art.Path("cards/"+image);
    public override string PortraitPath => CustomPortraitPath;
    public override string BetaPortraitPath => CustomPortraitPath;
    protected override string PortraitPngPath => CustomPortraitPath;
    public override IEnumerable<string> AllPortraitPaths => [CustomPortraitPath];
    public override bool CanBeGeneratedInCombat => false;
    public override bool CanBeGeneratedByModifiers => false;
    protected override Task OnPlay(PlayerChoiceContext ctx,CardPlay play) => Task.CompletedTask;
    protected override void OnUpgrade() {}
}

public abstract partial class FishCard : CustomCardModel
{
    internal sealed record Definition(string Id,int Cost,int PlusCost,CardType Type,CardRarity Rarity,TargetType Target,
        CardKeyword[] Keywords,CardTag[] Tags,Effect[] Normal,Effect[] Plus,Effect[] Half,Effect[] HalfPlus,
        Number[] Values,string NormalText,string PlusText);
    private readonly Definition spec;
    internal FishCard(Definition d):base(d.Cost,d.Type,d.Rarity,d.Target) => spec=d;
    public string Code => spec.Id;
    internal bool CanShare => spec.Half.Length!=0;
    public override string CustomPortraitPath => Art.Path("cards/"+Code);
    public override string PortraitPath => CustomPortraitPath;
    public override string BetaPortraitPath => CustomPortraitPath;
    protected override string PortraitPngPath => CustomPortraitPath;
    public override IEnumerable<string> AllPortraitPaths => [CustomPortraitPath];
    public override CardMultiplayerConstraint MultiplayerConstraint => Code[0]=='M'
        ? CardMultiplayerConstraint.MultiplayerOnly : CardMultiplayerConstraint.None;
    public override bool CanBeGeneratedInCombat => this is not (T01 or A01 or A02);
    public override bool CanBeGeneratedByModifiers => CanBeGeneratedInCombat;
    public override bool GainsBlock => this is T01 || spec.Normal.Any(e=>e.Op=="block");
    public override IEnumerable<CardKeyword> CanonicalKeywords => spec.Keywords;
    protected override HashSet<CardTag> CanonicalTags => [..spec.Tags];
    protected override bool HasEnergyCostX => this is R01;
    protected override bool IsPlayable => this is not R09 || !IsMutable || Pile?.Type!=PileType.Hand ||
        Owner.PlayerCombatState==null || Turn.For(Owner).Shares==0;
    protected override IEnumerable<DynamicVar> CanonicalVars => spec.Values.Select(v=>new DynamicVar(v.Key,v.Normal));

    protected override void AddExtraArgsToDescription(LocString description)
    {
        base.AddExtraArgsToDescription(description);
        if(spec.Values.Length==0) description.Add("Meal",IsUpgraded?spec.PlusText:spec.NormalText);
    }
    protected override void OnUpgrade()
    {
        if(spec.PlusCost!=spec.Cost) EnergyCost.UpgradeBy(spec.PlusCost-spec.Cost);
        foreach(var v in spec.Values)
            if(v.Normal!=v.Plus) DynamicVars[v.Key].UpgradeValueBy(v.Plus-v.Normal);
    }
    protected override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            var text=spec.NormalText;
            if(CanShare || text.Contains("分饭")) yield return Glossary.Explain("SHARE");
            if(text.Contains("顶班")) yield return Glossary.Explain("HELP");
            if(text.Contains("收桌")) yield return Glossary.Explain("LOW");
            if(text.Contains("沉底") || text.Contains("捞")) yield return Glossary.Explain("FISH");
            if(text.Contains("虚弱")) yield return HoverTipFactory.FromPower<WeakPower>();
            if(text.Contains("易伤")) yield return HoverTipFactory.FromPower<VulnerablePower>();
        }
    }

    protected override async Task OnPlay(PlayerChoiceContext ctx,CardPlay play)
    {
        if(Owner.PlayerCombatState==null || CombatState==null || !Owner.Creature.IsAlive) return;
        var t=Turn.For(Owner);
        if(this==t.Partner)
        {
            await Resolve(ctx,play,t,t.WholePartner,IsUpgraded||t.Match);
            return;
        }

        FishCard? skill=null;
        if(CanShare && Type==CardType.Attack && !play.IsAutoPlay && play.IsFirstInSeries && t.CanPair &&
            (t.FreePair || play.Resources.EnergySpent+t.State.Energy>=1))
        {
            bool must=t.FreePair && t.State.Energy==0 && play.Resources.EnergySpent==0 && EnergyCost.GetWithModifiers(CostModifiers.Local)>0;
            var prefs=Turn.Prefs(must?"MUST":"PAIR",must?1:0);
            skill=(await CardSelectCmd.FromHand(ctx,Owner,prefs,Turn.IsPartner,this)).FirstOrDefault() as FishCard;
        }
        if(skill==null)
        {
            await Resolve(ctx,play,t,true,IsUpgraded);
            return;
        }
        var pair=t.Pair(t.Has<L08>(),IsUpgraded,skill.IsUpgraded,t.Buff("A02")>0);
        t.Refresh();
        int delta=play.Resources.EnergySpent-(pair.free?0:1);
        if(delta>0) await t.Gain(delta);
        if(delta<0) await PlayerCmd.LoseEnergy(-delta,Owner);
        CardModel? full=null;
        if(pair.first && !pair.both && t.Buff("R26")>0)
            full=await t.Pick(ctx,[this,skill],"FULL",true);

        // Resolve the skill through the native play pipeline to keep its triggers and card identity.
        t.Partner=skill;
        t.Match=pair.match;
        t.WholePartner=pair.both || full==skill;
        try { await CardCmd.AutoPlay(ctx,skill,skill is C14?play.Target:t.Me); }
        finally { t.Partner=null; }
        if(!t.Live) return;
        await Resolve(ctx,play,t,pair.both || full==this,IsUpgraded || pair.match);
        if(!pair.first || !t.Live) return;
        if(t.Has<L01>() || t.Has<L02>()) t.NextPatch++;
        await t.Guard(t.Buff("U28"));
        await t.Gain(t.Buff("R18"));
        await t.Wave(ctx,t.Buff("R26"));
        if(t.Live && t.Has<L02>())
        {
            var options=new CardModel[]{this,skill}.Where(c=>c.Pile?.Type is PileType.Play or PileType.Discard);
            if(await t.Pick(ctx,options,"BENTO",true) is {} chosen)
            {
                if(chosen==this) t.PendingSink=this;
                else await t.Sink(chosen);
            }
        }
    }
}
