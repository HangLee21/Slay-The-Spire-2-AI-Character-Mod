namespace MegaCrit.Sts2.Core.Commands;

public static class PlayerCmd
{
    public static Task GainEnergy(int n, Player p) { p.Energy += n; return Task.CompletedTask; }
}

public static class CardCmd
{
    public static void Upgrade(T01 seat) => seat.Upgrade();
    public static async Task<CardPileAddResult?> Exhaust(PlayerChoiceContext ctx, CardModel card)
    {
        return await CardPileCmd.Add(card,PileType.Exhaust);
    }
}

public sealed record CardPileAddResult(bool success, PileType targetPile);
public static class CardPileCmd
{
    public static Task RemoveFromCombat(CardModel card, bool skipVisuals)
    {
        card.Pile?.Remove(card);
        return Task.CompletedTask;
    }
    public static Task<CardPileAddResult> AddGeneratedCardToCombat(CardModel c, PileType type, Player source)
        => Add(c,type);
    public static Task<CardPileAddResult> Add(CardModel c, PileType t)
    {
        var state=c.Owner.PlayerCombatState!;
        var pile=t switch {
            PileType.Hand=>state.Hand, PileType.Exhaust=>state.ExhaustPile, PileType.Discard=>state.DiscardPile,
            PileType.Play=>state.PlayPile, PileType.Draw=>state.DrawPile, _=>throw new InvalidOperationException()
        };
        if (t==PileType.Hand && c.Owner.Hand==10) return Task.FromResult(new CardPileAddResult(false,t));
        if (c.Pile?.Type==PileType.Discard) Turn.For(c.Owner).LeftDiscard(c);
        pile.Add(c);
        return Task.FromResult(new CardPileAddResult(true,t));
    }
    public static Task Draw(PlayerChoiceContext ctx, int n, Player p)
    {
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

    // Explicitly run the same prefix in this stand-in. No runtime patching in the tests.
    public static Task Apply(PlayerChoiceContext ctx, PowerModel power, Creature target, decimal amount,
        Creature? applier, CardModel? cardSource, bool silent=false)
    {
        ReturnDebuff.Prefix(power,ref target,amount,applier);
        if (target.CanReceivePowers)
            target.Powers[power.Id]=target.Powers.GetValueOrDefault(power.Id)+(int)amount;
        return Task.CompletedTask;
    }
}

public static class CreatureCmd
{
    internal static Action<Creature, string, float>? OnCue;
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
