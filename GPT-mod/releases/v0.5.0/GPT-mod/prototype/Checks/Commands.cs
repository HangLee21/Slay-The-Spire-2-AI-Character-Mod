using static Desk;

namespace MegaCrit.Sts2.Core.Commands;

// 所有命令仅写入当前测试桌。伤害保留原始参数与命中前的易伤层数，不模拟原版增伤算法。
public static class CreatureCmd
{
    public static Task TriggerAnim(Creature me,string name,float delay)
    {
        Active.Cue(name,delay);
        return Task.CompletedTask;
    }

    public static Task LoseBlock(PlayerChoiceContext ctx, Creature target, decimal amount, Creature? remover)
    {
        target.Block -= Math.Min(target.Block, (int)amount);
        return Task.CompletedTask;
    }

    public static Task GainBlock(Creature receiver,decimal amount,ValueProp props,CardPlay? play)
    {
        Active.Guards.Add((receiver,amount,props));
        receiver.Block+=(int)amount;
        return Active.H.AfterBlockGained(receiver,amount,props,play?.Card);
    }

    public static Task<IEnumerable<DamageResult>> Damage(PlayerChoiceContext ctx,Creature target,decimal n,ValueProp prop,Creature dealer)
        => Damage(ctx,new[]{target},n,prop,dealer);

    public static Task<IEnumerable<DamageResult>> Damage(PlayerChoiceContext ctx,IEnumerable<Creature> targets,decimal n,ValueProp prop,Creature dealer)
        => Damage(ctx,targets.Select(target=>new DamageTargetData(target)),n,prop,dealer,null,null,default);

    public static Task<IEnumerable<DamageResult>> Damage(PlayerChoiceContext ctx,IEnumerable<DamageTargetData> targets,
        decimal n,ValueProp prop,Creature dealer,CardModel? source,CardPlay? play,ModifyDamageHookType mode)
    {
        Task<IEnumerable<DamageResult>> result=null!;
        IEnumerable<DamageTargetData>? rows=targets;
        if (!Bridge.Prime(ctx,ref rows,n,prop,dealer,source,play,mode,ref result)) return result;
        List<DamageResult> done=[];
        foreach (var row in rows!)
        {
            var victim=row.target;
            var hit=new Hit(victim,n,prop,victim.GetPowerAmount<VulnerablePower>(),source,dealer.GetPowerAmount<StrengthPower>());
            Active.Hits.Add(hit);
            var total=Math.Min((int)n,victim.Block+victim.CurrentHp);
            var blocked=Math.Min((int)n,victim.Block);
            victim.Block-=blocked;
            victim.CurrentHp=Math.Max(0,victim.CurrentHp-(int)n+blocked);
            done.Add(new(victim,total));
            Turn.CreditHit(dealer,source,victim,total);
            Active.OnHit?.Invoke(hit);
        }
        return Task.FromResult<IEnumerable<DamageResult>>(done);
    }
}

public static class DamageCmd
{
    public static TestAttack Attack(decimal n) => new(n);
}

public sealed class TestAttack(decimal n)
{
    private CardPlay _play=null!;
    private Creature? _single;
    private bool _random;
    private int _times=1;
    public TestAttack FromCard(CardModel card,CardPlay play) { _play=play; return this; }
    public TestAttack Targeting(Creature enemy) { _single=enemy; return this; }
    public TestAttack TargetingAllOpponents(ICombatState combat) => this;
    public TestAttack TargetingRandomOpponents(ICombatState combat,bool allowDuplicates) { _random=true; return this; }
    public TestAttack WithAttackerAnim(string name,float seconds) { Active.Cue(name,seconds); return this; }
    public TestAttack WithNoAttackerAnim() => this;
    public TestAttack OnlyPlayAnimOnce() => this;
    public TestAttack WithHitCount(int n) { _times=n; return this; }
    public async Task Execute(PlayerChoiceContext ctx)
    {
        for (int i=0;i<_times;i++)
        {
            var all=Active.HittableEnemies;
            if (all.Count==0 || _single is {IsHittable:false}) break;
            IReadOnlyList<Creature> selected=_single!=null?[_single]:_random?
                [all[Active.EnemyOrder.TryDequeue(out var index)?index:0]]:all;
            await CreatureCmd.Damage(ctx,selected.Select(v=>new DamageTargetData(v)),n,
                ValueProp.Move,_play.Player.Creature,_play.Card,_play,default);
        }
    }
}

public static class PowerCmd
{
    public static async Task Apply<T>(PlayerChoiceContext ctx,IEnumerable<Creature> targets,int amount,
        Creature applier,CardModel? card) where T:PowerModel
    {
        foreach (var target in targets) await Apply<T>(ctx,target,amount,applier,card);
    }

    public static async Task Apply<T>(PlayerChoiceContext ctx,Creature target,int amount,
        Creature applier,CardModel? card) where T:PowerModel
    {
        if (Active.ForceAsync) await Task.Yield();
        if (!target.IsAlive || !target.CanReceivePowers) return;
        if (target.Artifacts>0 && (typeof(T)==typeof(VulnerablePower)||typeof(T)==typeof(WeakPower)))
        {
            --target.Artifacts;
            return;
        }
        var power=target.GetPower<T>()??Activator.CreateInstance<T>();
        power.Owner=target;
        target.Powers[typeof(T)]=power;
        power.Amount+=amount;
        await Active.H.AfterPowerAmountChanged(ctx,power,amount,applier,card);
    }
}

public static class PlayerCmd
{
    public static Task GainEnergy(int amount,Player p) { p.State.Energy+=amount; return Task.CompletedTask; }
    public static Task LoseEnergy(int amount,Player p) { p.State.Energy-=amount; return Task.CompletedTask; }
    public static void EndTurn(Player p,bool canBackOut) => p.EndRequested=true;
}

public sealed record Move(bool success,PileType targetPile,CardModel cardAdded);
public static class CardPileCmd
{
    public static Task RemoveFromCombat(CardModel c,bool silent) {
        CardPile.Put(c,null);c.HasBeenRemovedFromState=true;return Task.CompletedTask;
    }
    public static async Task<Move> Add(CardModel card,PileType dest,CardPilePosition position=CardPilePosition.Bottom)
        => (await Add([card],CardPile.Get(dest,card.Owner)!,position))[0];

    public static Task<IReadOnlyList<Move>> Add(IEnumerable<CardModel> cards,CardPile newPile,
        CardPilePosition position=CardPilePosition.Bottom,AbstractModel? clonedBy=null,
        bool skipVisuals=false,bool isChangingOwners=false)
    {
        return Bridge.InvokeAdd(newPile,position,MoveCards);

        async Task<IReadOnlyList<Move>> MoveCards()
        {
            if (Active.ForceAsync) await Task.Yield();
            var results=new List<Move>();
            foreach (var card in cards)
            {
                var old=card.Pile?.Type??PileType.None;
                if (newPile.Type==PileType.Hand && newPile.Cards.Count>=CardPile.MaxCardsInHand)
                {
                    results.Add(new(false,old,card));
                    continue;
                }
                bool top=position==CardPilePosition.Top || position==CardPilePosition.Random && Active.RandomTop;
                CardPile.Put(card,newPile,top);
                if (Active.BeforePileNotice!=null) await Active.BeforePileNotice(card);
                await Active.H.AfterCardChangedPiles(card,old,clonedBy);
                results.Add(new(true,newPile.Type,card));
            }
            return results;
        }
    }

    public static Task AddGeneratedCardToCombat(CardModel card,PileType dest,Player owner,CardPilePosition position=CardPilePosition.Bottom)
    {
        if (dest==PileType.Hand && owner.State.Hand.Cards.Count>=CardPile.MaxCardsInHand) dest=PileType.Discard;
        return Add(card,dest,position);
    }

    public static async Task AddGeneratedCardsToCombat(IEnumerable<CardModel> cards,PileType dest,Player owner)
    {
        foreach (var c in cards) await AddGeneratedCardToCombat(c,dest,owner);
    }

    public static async Task Draw(PlayerChoiceContext ctx,int n,Player p)
    {
        Active.DrawRequests.Add((p,n));
        if (p.ForbidDraw) return;
        while (n-->0 && !p.State.DrawPile.IsEmpty && p.State.Hand.Cards.Count<CardPile.MaxCardsInHand)
            await Add(p.State.DrawPile.Cards[0],PileType.Hand);
    }

    public static Task DrawWithoutBlockingOnOtherPlayers(PlayerChoiceContext ctx,int n,Player p,CardModel by) => Draw(ctx,n,p);
}

public static class CardCmd
{
    public static void Upgrade(CardModel card) => card.TestUpgrade();
    public static void ApplySingleTurnRetain(CardModel card) => card.SingleTurnRetain=true;
    public static void Preview(CardModel[] cards,float seconds) => Active.Previews.Add(cards);
    public static async Task Discard(PlayerChoiceContext ctx,CardModel card)
    {
        await CardPileCmd.Add(card,PileType.Discard);
        await Active.H.AfterCardDiscarded(ctx,card);
    }
    public static async Task<Move> Exhaust(PlayerChoiceContext ctx,CardModel card)
    {
        if (Active.FailedExhausts.Contains(card)) return new(false,card.Pile?.Type??PileType.None,card);
        var moved=await CardPileCmd.Add(card,PileType.Exhaust);
        await Active.H.AfterCardExhausted(ctx,card,false);
        Active.OnExhaust?.Invoke(card);
        return moved;
    }
    public static Task AutoPlay(PlayerChoiceContext ctx,CardModel c,Creature? target) => Active.Play(c,target,auto:true);
}

public static class Cmd { public static Task CustomScaledWait(float min,float max) => Task.CompletedTask; }

public static class CardSelectCmd
{
    public static Task<CardModel[]> FromHand(PlayerChoiceContext ctx,Player p,CardSelectorPrefs prefs,
        Func<CardModel,bool> keep,AbstractModel by) => Active.Select(p,prefs,p.State.Hand.Cards.Where(keep));
    public static Task<CardModel[]> FromHandForDiscard(PlayerChoiceContext ctx,Player p,CardSelectorPrefs prefs,
        Func<CardModel,bool> keep,AbstractModel by) => FromHand(ctx,p,prefs,keep,by);
    public static Task<CardModel[]> FromCombatPile(PlayerChoiceContext ctx,CardPile pile,Player p,
        CardSelectorPrefs prefs,Func<CardModel,bool>? keep=null) => Active.Select(p,prefs,pile.Cards.Where(keep??(_=>true)));
    public static Task<CardModel[]> FromSimpleGrid(PlayerChoiceContext ctx,CardModel[] choices,Player p,
        CardSelectorPrefs prefs) => Active.Select(p,prefs,choices);
}
