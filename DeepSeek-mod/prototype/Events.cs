using BaseLib.Utils.Attributes;
using MegaCrit.Sts2.Core.Events;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Runs;

namespace DeepSeekFish;

[CustomID("DEEPSEEKFISH-E01")] public sealed class E01 : FishEvent { }
[CustomID("DEEPSEEKFISH-E02")] public sealed class E02 : FishEvent { }
[CustomID("DEEPSEEKFISH-E03")] public sealed class E03 : FishEvent { }

public abstract class FishEvent : CustomEventModel
{
    private MegaCrit.Sts2.Core.Entities.Players.Player Player => Owner ?? throw new InvalidOperationException("Event has no owner yet.");
    private string Code => GetType().Name;
    private string Pages => "DEEPSEEKFISH-"+Code+".pages.";
    public override string CustomInitialPortraitPath => Art.Path("story/"+Code);
    public override bool IsAllowed(IRunState state) =>
        state.CurrentActIndex==(this is E01?0:this is E02?1:2) && state.Players.All(p=>p.Character is Shenshen);
    private static bool Trains(CardModel card,CardType type) =>
        card is FishCard {CanShare:true} && card.Type==type && card.IsUpgradable;
    private static bool Swaps(CardModel card) => card is B01 or B02 && card.IsRemovable;
    protected override IReadOnlyList<EventOption> GenerateInitialOptions()
    {
        var deck=Player.Deck.Cards;
        var result=new List<EventOption>();
        void Offer(string key) => result.Add(new EventOption(this,()=>Choose(key),
            Pages+"INITIAL.options."+key,Array.Empty<IHoverTip>()));
        if(this is E01 && Player.Relics.All(r=>r is not L10) ||
            this is E02 && Player.Creature.MaxHp>4 && deck.Any(c=>c.IsRemovable) || this is E03) Offer("A");
        if(this is E01 && deck.Any(c=>Trains(c,CardType.Attack)) && deck.Any(c=>Trains(c,CardType.Skill)) ||
            this is E02 && deck.Any(Swaps) || this is E03) Offer("B");
        if(Player.HasOpenPotionSlots) Offer("C");
        Offer("D");
        return result;
    }
    private async Task<CardModel?> Pick(string prompt,Func<CardModel,bool> filter) =>
        (await CardSelectCmd.FromDeckGeneric(Player,Turn.Prefs(prompt),filter)).FirstOrDefault();
    private async Task Choose(string key)
    {
        switch(Code+key)
        {
            case "E01A": await RelicCmd.Obtain<L10>(Player); break;
            case "E01B":
                foreach(var kind in new[]{CardType.Attack,CardType.Skill})
                    if(await Pick("TRAIN",c=>Trains(c,kind)) is {} c) CardCmd.Upgrade(c);
                break;
            case "E01C": await PotionCmd.TryToProcure<P01>(Player); break;
            case "E02A":
                if(await Pick("REMOVE",c=>c.IsRemovable) is {} remove)
                {
                    await CreatureCmd.LoseMaxHp(new BlockingPlayerChoiceContext(),Player.Creature,4,null);
                    await CardPileCmd.RemoveFromDeck(remove);
                }
                break;
            case "E02B":
                if(await Pick("SWAP",Swaps) is {} before)
                {
                    CardModel after=before is B01?Player.RunState.CreateCard<U06>(Player):Player.RunState.CreateCard<C16>(Player);
                    if(before.IsUpgraded) CardCmd.Upgrade(after);
                    await CardCmd.Transform(before,after);
                }
                break;
            case "E02C": await PotionCmd.TryToProcure<P02>(Player); break;
            case "E03A":
                await CardPileCmd.Add(Player.RunState.CreateCard<R26>(Player),PileType.Deck);
                if(Player.Relics.Any(r=>r is L10)) key="HOME";
                break;
            case "E03B":
                var rare=Player.RunState.CreateCard<R14>(Player);
                CardCmd.Upgrade(rare);
                await CardPileCmd.Add(rare,PileType.Deck);
                break;
            case "E03C": await PotionCmd.TryToProcure<P03>(Player); break;
        }
        SetEventFinished(new LocString("events",Pages+key+".description"));
    }
}

