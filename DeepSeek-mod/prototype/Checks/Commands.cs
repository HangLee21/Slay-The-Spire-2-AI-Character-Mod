namespace MegaCrit.Sts2.Core.Commands;

public static class PlayerCmd
{
    public static Task LoseEnergy(int n, Player p) {p.Energy-=n; return Task.CompletedTask;}
    public static Task GainEnergy(int n, Player p) { p.Energy += n; return Task.CompletedTask; }
}

public static class CardCmd
{
    public static void Upgrade(CardModel card) => ((CustomCardModel)card).Upgrade();
    public static void ApplySingleTurnRetain(CardModel c) {}
    public static async Task AutoPlay(PlayerChoiceContext ctx,CardModel card,Creature? target)
    {
        await CardPileCmd.Add(card,PileType.Play);
        var play=new CardPlay((CustomCardModel)card,target,true);
        await play.Card.Play(ctx,play);
        await CardPileCmd.Add(card,PileType.Discard);
        await new FishHooks().AfterCardPlayed(ctx,play);
    }
    public static async Task<CardPileAddResult?> Exhaust(PlayerChoiceContext ctx, CardModel card)
    {
        var result=await CardPileCmd.Add(card,PileType.Exhaust);
        await new FishHooks().AfterCardExhausted(ctx,card,false);
        return result;
    }
}

public sealed record CardPileAddResult(bool success, PileType targetPile);
public static class CardPileCmd
{
    public static Task<CardPileAddResult> AddGeneratedCardToCombat(CardModel c, PileType type, Player source,CardPilePosition pos=CardPilePosition.Bottom)
        => Add(c,type);
    public static Task<CardPileAddResult> Add(CardModel c, PileType t,CardPilePosition pos=CardPilePosition.Bottom)
    {
        var state=c.Owner.PlayerCombatState!;
        var pile=t switch {
            PileType.Hand=>state.Hand, PileType.Exhaust=>state.ExhaustPile, PileType.Discard=>state.DiscardPile,
            PileType.Play=>state.PlayPile, PileType.Draw=>state.DrawPile, _=>throw new InvalidOperationException()
        };
        if (t==PileType.Hand && c.Owner.Hand==10) return Task.FromResult(new CardPileAddResult(false,t));

        pile.Add(c);
        return Task.FromResult(new CardPileAddResult(true,t));
    }
    public static Task RemoveFromCombat(CardModel c) {c.Pile?.Remove(c);return Task.CompletedTask;}
    public static Task Draw(PlayerChoiceContext ctx, int n, Player p)
    {
        if(Turn.For(p).Quiet)return Task.CompletedTask;
        var board=p.PlayerCombatState!;
        for (int i=0;i<n && p.Hand<CardPile.MaxCardsInHand;++i)
            board.Hand.Add(board.DrawPile.Cards.FirstOrDefault()??new B01{Owner=p});
        return Task.CompletedTask;
    }
}

public static class PowerCmd
{
    public static Task ModifyAmount(PlayerChoiceContext ctx, PowerModel power, int n, Creature from, CardModel source)
    {
        power.Owner.Powers[power.GetType()] += n;
        return Task.CompletedTask;
    }
    public static Task Remove(PowerModel power)
    {
        if (power is AuraR13 stamp)
        {
            power.Owner.RedMarks.Remove(stamp);
            if (power.Owner.RedMarks.Count>0)
            {
                power.Owner.Powers[power.GetType()]=power.Owner.RedMarks.Count;
                return Task.CompletedTask;
            }
        }
        power.Owner.Powers.Remove(power.GetType());
        return Task.CompletedTask;
    }
    public static Task Apply<T>(PlayerChoiceContext ctx, Creature target, int n, Creature from, CustomCardModel? source)
    {
        if (typeof(T)==typeof(AuraR13))
            target.RedMarks.Add(new AuraR13 {Owner=target,Applier=from});
        target.Powers[typeof(T)] = target.GetPowerAmount<T>() + n;
        return Task.CompletedTask;
    }


    public static Task Remove<T>(Creature c) {c.Powers.Remove(typeof(T)); if(typeof(T)==typeof(AuraR13)) c.RedMarks.Clear();return Task.CompletedTask;}
}

public static class CreatureCmd
{
    internal static Action<Creature, string, float>? OnCue {get;set;}
    public static Task LoseBlock(PlayerChoiceContext ctx,Creature target,int n,Creature me)
    { target.Block-=n;return Task.CompletedTask; }
    public static Task TriggerAnim(Creature c, string action, float timing)
    {
        OnCue?.Invoke(c, action, timing);
        return Task.CompletedTask;
    }
    public static Task GainBlock(Creature c, decimal n, ValueProp props, CardPlay? play)
    {
        if (props == ValueProp.Move) n += c.GetPowerAmount<DexterityPower>();
        c.Block += (int)n;
        return Task.CompletedTask;
    }
    public static Task Damage(PlayerChoiceContext ctx, Creature target, int n, ValueProp props, Creature from)
    {
        if (props != ValueProp.Unpowered) throw new Exception("Expected fixed damage");
        target.Take(n);
        return Task.CompletedTask;
    }
    public static Task Damage(PlayerChoiceContext ctx, Creature[] targets, int n, ValueProp props, Creature from) =>
        Task.WhenAll(targets.Select(target => Damage(ctx, target, n, props, from)));
}

public static class DamageCmd
{
    public static AttackBuilder Attack(decimal n) => new(n);
    public class AttackBuilder(decimal n)
    {
        private Creature actor = null!;
        private List<Creature> targets = [];
        public AttackBuilder FromCard(CustomCardModel card, CardPlay play) { actor = card.Owner.Creature; return this; }
        public void TargetingAllOpponents(ICombatState combat) => targets = combat.HittableEnemies;
        public void Targeting(Creature who) => targets = [who];
        public void WithNoAttackerAnim() { }
        public AttackBuilder WithAttackerAnim(string key, float timing)
        {
            CreatureCmd.OnCue?.Invoke(actor, key, timing);
            return this;
        }
        public void OnlyPlayAnimOnce() { }
        public Task Execute(PlayerChoiceContext ctx)
        {
            foreach (var enemy in targets)
            {
                if (!enemy.IsAlive) throw new Exception("Hit after lethal");
                decimal value = n + actor.GetPowerAmount<StrengthPower>();
                if (enemy.GetPowerAmount<VulnerablePower>() > 0) value *= 1.5m;
                enemy.Take((int)value);
            }
            return Task.CompletedTask;
        }
    }
}


public static class CardSelectCmd
{
    public static bool Skip;
    public static Task<CardModel?> FromChooseACardScreen(PlayerChoiceContext ctx,CardModel[] cards,Player player,bool canSkip) =>
        Task.FromResult<CardModel?>(canSkip && Skip ? null : cards[0]);
    public static Task<CardModel[]> FromSimpleGrid(PlayerChoiceContext ctx,CardModel[] cards,Player player,MegaCrit.Sts2.Core.CardSelection.CardSelectorPrefs prefs) =>
        Task.FromResult(cards.Take(Skip?prefs.Min:prefs.Max).ToArray());
    public static Task<CardModel[]> FromHand(PlayerChoiceContext ctx,Player p,MegaCrit.Sts2.Core.CardSelection.CardSelectorPrefs prefs,Func<CardModel,bool> accept,AbstractModel source) =>
        FromSimpleGrid(ctx,Turn.For(p).Hand.Where(accept).ToArray(),p,prefs);
}
public static class PotionCmd {public static Task TryToProcure<T>(Player player)=>Task.CompletedTask;}
