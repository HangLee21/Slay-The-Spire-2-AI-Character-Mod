global using MegaCrit.Sts2.Core.Entities.Creatures;
using System.Runtime.CompilerServices;
using MegaCrit.Sts2.Core.CardSelection;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Models.Powers;

namespace DeepSeekFish;

internal sealed class Turn(Player p) : Bowl
{
    private static readonly ConditionalWeakTable<PlayerCombatState,Turn> Table = new();
    internal static Turn For(Player p) => Table.GetValue(p.PlayerCombatState!, _ => new Turn(p));
    internal PlayerCombatState State => p.PlayerCombatState!;
    internal Creature Me => p.Creature;
    internal ICombatState Fight => Me.CombatState!;
    internal bool Live => Me.IsAlive && !CombatManager.Instance.IsOverOrEnding;
    internal IReadOnlyList<CardModel> Hand => State.Hand.Cards;
    internal bool Space => Hand.Count < CardPile.MaxCardsInHand;
    internal int Buff(string id) => Auras.Count(Me,id);
    internal bool Has<T>() where T:FishRelic => p.Relics.OfType<T>().Any(x => !x.IsMelted && !x.HasBeenRemovedFromState);
    internal bool CanPair => p.Character is Shenshen && CanShare && Hand.Any(IsPartner);
    internal static bool IsPartner(CardModel c) => c is FishCard {Type:CardType.Skill,CanShare:true};
    internal bool FreePair => Free || (Shares == 0 && Buff("A02")>0);
    internal FishCard? Partner;
    internal bool WholePartner, Match;
    internal CardModel? Buoy, PendingSink;
    internal readonly HashSet<CardModel> Wet = [];
    internal readonly Dictionary<CardModel,int> Thinking = [];
    internal readonly Dictionary<Player,int> Relay = [];
    private readonly List<CardModel> temporary = [];

    internal static CardSelectorPrefs Prefs(string key,int min=1,int max=1) =>
        new(new LocString("cards","DEEPSEEKFISH-NOTE_"+key+".title"),min,max)
        { Cancelable=min==0, RequireManualConfirmation=min!=max };

    internal async Task<CardModel?> Pick(PlayerChoiceContext ctx,IEnumerable<CardModel> source,string key,bool optional=false)
    {
        var cards=source.ToArray();
        if(cards.Length==0) return null;
        if(cards.Length==1 && !optional) return cards[0];
        return (await CardSelectCmd.FromSimpleGrid(ctx,cards,p,Prefs(key,optional?0:1))).FirstOrDefault();
    }

    internal async Task<CardModel?> Menu(PlayerChoiceContext ctx, bool spoon)
    {
        CardModel[] options=spoon ? [Fight.CreateCard<Wing>(p),Fight.CreateCard<Clock>(p)]
            : [Fight.CreateCard<Knock>(p),Fight.CreateCard<Cover>(p)];
        try { return await CardSelectCmd.FromChooseACardScreen(ctx,options,p,canSkip:spoon); }
        finally { foreach(var card in options) Fight.RemoveCard(card); }
    }

    internal async Task Make(int n,bool gold=false)
    {
        while(n-->0 && Live)
        {
            var c=Fight.CreateCard<T01>(p);
            if(gold) CardCmd.Upgrade(c);
            await CardPileCmd.AddGeneratedCardToCombat(c,Space?PileType.Hand:PileType.Discard,p);
        }
    }
    internal Task Guard(int n) => n>0 && Live ? CreatureCmd.GainBlock(Me,n,ValueProp.Unpowered,null) : Task.CompletedTask;
    internal Task Draw(PlayerChoiceContext ctx,int n) => n>0 && Live && Space ? CardPileCmd.Draw(ctx,n,p) : Task.CompletedTask;
    internal Task Gain(int n) => n>0 && Live ? PlayerCmd.GainEnergy(n,p) : Task.CompletedTask;
    internal Task Wave(PlayerChoiceContext ctx,int n) => n>0 && Live && Fight.HittableEnemies.Count>0
        ? CreatureCmd.Damage(ctx,Fight.HittableEnemies.ToArray(),n,ValueProp.Unpowered,Me) : Task.CompletedTask;
    internal static void Discount(CardModel c)
    {
        if(!c.EnergyCost.CostsX) c.EnergyCost.AddThisTurn(-1,true);
    }
    internal async Task Sink(CardModel c,bool generated=false)
    {
        if(!Live) return;
        if(generated) await CardPileCmd.AddGeneratedCardToCombat(c,PileType.Draw,p,CardPilePosition.Bottom);
        else if(c.Pile==State.DrawPile) State.DrawPile.MoveToBottomInternal(c);
        else await CardPileCmd.Add(c,PileType.Draw,CardPilePosition.Bottom);
        if(c.Pile?.Type!=PileType.Draw || Sunk++!=0) return;
        if(Has<L06>()) Buoy=c;
        await Guard(Buff("U33"));
    }
    internal async Task Fish(PlayerChoiceContext ctx,int n,bool free=false)
    {
        List<CardModel> landed=[];
        while(n-->0 && Live && Space && State.DrawPile.Cards.LastOrDefault() is {} c)
        {
            await CardPileCmd.Add(c,PileType.Hand);
            if(c.Pile?.Type!=PileType.Hand) break;
            landed.Add(c);
        }
        foreach(var c in landed)
        {
            if(!Live) break;
            bool first=Fished++==0;
            bool fresh=Wet.Add(c);
            if(c is C09) c.EnergyCost.SetThisTurn(1,true);
            if(c==Buoy) { Discount(c); Buoy=null; }
            if(free && !c.EnergyCost.CostsX) c.EnergyCost.SetThisTurn(0,true);
            if(!Rope && Has<L04>()) { Rope=true; await Gain(1); }
            if(c is R03 && fresh) await Wave(ctx,c.IsUpgraded?9:6);
            await Wave(ctx,Buff("R22"));
            if(Thinking.Remove(c,out int bonus)) { await Gain(bonus); await Draw(ctx,2); }
            if(first) await Draw(ctx,Buff("U32"));
        }
    }

    internal void Refresh()
    {
        foreach(var relic in p.Relics.OfType<FishRelic>()) relic.Show(this);
    }
    internal void Start()
    {
        bool opening=Round==0;
        int bonus=0;
        if(opening && Has<L09>())
        {
            var deck=p.Deck.Cards.OfType<FishCard>().Where(c=>c.CanShare);
            if(Balanced(deck.Count(c=>c.Type==CardType.Attack),deck.Count(c=>c.Type==CardType.Skill))) bonus=2;
        }
        Begin(opening && Has<L03>(),bonus);
        Refresh();
        Wet.Clear(); Thinking.Clear(); Buoy=null;
        if(opening && (Has<L01>()||Has<L02>())) NextPatch++;
    }

    internal async Task Breakfast(PlayerChoiceContext ctx)
    {
        await Make(NextPatch+Buff("U29"));
        NextPatch=0;
        for(int i=0;i<Buff("A02");i++)
        {
            foreach(var c in new CardModel[]{Fight.CreateCard<B01>(p),Fight.CreateCard<B02>(p)})
            {
                CardCmd.Upgrade(c);
                temporary.Add(c);
                await CardPileCmd.AddGeneratedCardToCombat(c,Space?PileType.Hand:PileType.Discard,p);
            }
        }
        int count=NextFish+Buff("R21");
        NextFish=0;
        await Fish(ctx,count);
    }

    internal async Task AfterPlay(PlayerChoiceContext ctx)
    {
        if(!Live) return;
        if(Hand.Count==1 && !Bell && Has<L07>()) { Bell=true; Discount(Hand[0]); }
        if(Hand.Count<=1 && !Low)
        {
            Low=true;
            int boost=Buff("R24");
            if(boost>0)
            {
                await PowerCmd.Apply<StrengthPower>(ctx,Me,boost,Me,null);
                await PowerCmd.Apply<DexterityPower>(ctx,Me,boost,Me,null);
            }
        }
        if(Hand.Count==0 && !Empty) { Empty=true; await Draw(ctx,Buff("R23")); }
    }

    internal async Task Close(PlayerChoiceContext ctx)
    {
        if(Hand.Count<=1)
        {
            NextEnergy+=Buff("U35");
            if(Buff("U35")>0) NextDraw+=TidyDraw;
            if(Buff("M05")>0)
                foreach(var (ally,amount) in Relay)
                    if(ally.PlayerCombatState!=null && ally.Creature.IsAlive) For(ally).NextDraw+=amount;
        }
        foreach(var card in temporary)
            if(card.Pile!=null) await CardPileCmd.RemoveFromCombat(card);
        temporary.Clear();
        Quiet=false;
        int amountDue=Due;
        Due=0;
        if(amountDue>0 && Live) await CreatureCmd.Damage(ctx,Me,amountDue,ValueProp.Unpowered,Me);
        if(Buff("R13")>0) await PowerCmd.Remove<AuraR13>(Me);
    }
}


