using System.Reflection;

// 直调正式前置/后置方法，不加载 Harmony，也不给任何真实方法装补丁。
internal static class Bridge
{
    internal delegate bool CheckTargets(PlayerChoiceContext ctx,ref IEnumerable<DamageTargetData>? targets,
        decimal amount,ValueProp props,Creature? dealer,CardModel? card,CardPlay? play,
        ModifyDamageHookType mode,ref Task<IEnumerable<DamageResult>> result);
    private const BindingFlags Flags=BindingFlags.NonPublic|BindingFlags.Static;
    internal static readonly CheckTargets Prime=typeof(FirstHit).GetMethod("PrimeTargets",Flags)!.CreateDelegate<CheckTargets>();
    internal static readonly Action<CardModel,CardModel> Copied=typeof(BookCopies).GetMethod("PreserveOrigin",Flags)!
        .CreateDelegate<Action<CardModel,CardModel>>();

    private delegate void BeginAdd(CardPile pile,CardPilePosition position,out DrawDestination.Frame? state);
    private static readonly BeginAdd Observe=typeof(DrawDestination).GetMethod("Observe",Flags)!.CreateDelegate<BeginAdd>();
    private static readonly Action<DrawDestination.Frame?> Restore=typeof(DrawDestination).GetMethod("Restore",Flags)!
        .CreateDelegate<Action<DrawDestination.Frame?>>();

    // 同步包裹调用本身。原方法一交回 Task 即执行 Finalizer，绝不等待或改写那个 Task。
    internal static T InvokeAdd<T>(CardPile pile,CardPilePosition position,Func<T> issue)
    {
        Observe(pile,position,out var state);
        try { return issue(); }
        finally { Restore(state); }
    }
}

internal sealed record Hit(Creature Victim,decimal Base,ValueProp Prop,int Vulnerable,CardModel? Card,int Strength)
{
    // 仅在无额外遗物修正、无弱化、无挡的木偶上与浏览器口径对照。Base 仍独立验证。
    internal decimal ExpectedOnDummy => Prop==ValueProp.Move
        ? Math.Floor(Math.Max(0,Base+Strength)*(Vulnerable>0 ? 1.5m : 1m)) : Base;
}
internal sealed record Offer(Player Owner,CardSelectorPrefs Prefs,CardModel[] Candidates);
internal sealed class Desk : ICombatState
{
    internal static Desk Active = null!;
    internal readonly InkHooks H=new();
    internal readonly PlayerChoiceContext Ctx=new();
    internal readonly List<Hit> Hits=[];
    internal readonly List<Offer> Offers=[];
    internal readonly List<(Creature Recipient,decimal Amount,ValueProp Prop)> Guards=[];
    internal readonly List<(Player Owner,int Count)> DrawRequests=[];
    internal readonly List<CardPlay> Plays=[];
    internal readonly List<CardModel[]> Previews=[];
    internal readonly List<(string Name,int Ms)> Animations=[];
    internal void Cue(string name,float seconds) => Animations.Add((name,(int)MathF.Round(1000f*seconds)));
    internal readonly List<CardModel> FailedExhausts=[];
    internal readonly Queue<CardModel[]> Picks=[];
    internal readonly Queue<int> EnemyOrder=[];
    internal Action<CardModel>? OnExhaust { get; set; }
    internal Action<Hit>? OnHit { get; set; }
    internal Func<CardModel,Task>? BeforePileNotice { get; set; }
    internal bool RandomTop { get; set; }
    internal bool PickMax, ForceAsync;
    public List<Player> Players { get; }=[];
    public List<Creature> Enemies { get; }=[];
    public CombatSide CurrentSide { get; set; }=CombatSide.Player;
    public IReadOnlyList<Creature> HittableEnemies => Enemies.Where(c=>c.IsHittable).ToArray();
    public T CreateCard<T>(Player p) where T:CardModel,new() => p.Card<T>();
    internal Player P=>Players[0];
    internal Creature Me=>P.Creature;
    internal PlayerCombatState S=>P.State;
    internal Creature E=>Enemies[0];
    internal Turn T=>Ink.For(P);
    internal Creature[] Everyone=>Players.Select(p=>p.Creature).ToArray();

    internal Desk(int friends=0,int enemies=1)
    {
        Active=this;
        CombatManager.Instance.IsOverOrEnding=false;
        for (int i=0;i<=friends;i++) Players.Add(new(this));
        for (int i=0;i<enemies;i++) Enemies.Add(new(this){IsEnemy=true});
    }

    internal async Task Start()
    {
        CurrentSide=CombatSide.Player;
        foreach (var p in Players) p.State.Phase=PlayerTurnPhase.Play;
        await H.BeforeSideTurnStart(Ctx,CurrentSide,Everyone,this);
    }

    internal Task Finish() => H.BeforeSideTurnEnd(Ctx,CombatSide.Player,Everyone);

    internal async Task ResetBlock(Player p,bool notifyOnPreserve=true)
    {
        bool clear=H.ShouldClearBlock(p.Creature);
        if (clear) p.Creature.Block=0;
        if (clear || notifyOnPreserve) await H.AfterBlockCleared(p.Creature);
    }

    internal async Task Flush(Player p)
    {
        await H.BeforeFlush(Ctx,p);
        var all=p.State.Hand.Cards.ToArray();
        var kept=all.Where(c=>c.ShouldRetainThisTurn && !c.Keywords.Contains(CardKeyword.Ethereal)).ToArray();
        var lost=all.Except(kept).ToArray();
        foreach (var c in lost) CardPile.Put(c,c.Keywords.Contains(CardKeyword.Ethereal)?p.State.ExhaustPile:p.State.DiscardPile);
        await H.AfterFlush(Ctx,p,lost,kept);
        foreach (var c in all) c.SingleTurnRetain=false;
    }

    internal void Deck(int n,Player? owner=null)
    {
        while (n-->0) (owner??P).Card<B01>(PileType.Draw);
    }

    internal void Pick(params CardModel[] exact) => Picks.Enqueue(exact);

    internal Task<CardModel[]> Select(Player owner,CardSelectorPrefs prefs,IEnumerable<CardModel> candidates)
    {
        var offered=candidates.ToArray();
        Offers.Add(new(owner,prefs,offered));
        var selected=Picks.TryDequeue(out var exact)?exact:offered.Take(PickMax?prefs.Max:prefs.Min).ToArray();
        if (selected.Length<prefs.Min || selected.Length>prefs.Max || selected.Distinct().Count()!=selected.Length
            || selected.Any(c=>!offered.Contains(c)))
            throw new InvalidOperationException($"选择不合法 {prefs.Message.Key}，允许 {prefs.Min}–{prefs.Max}，实际 {selected.Length}");
        return Task.FromResult(selected);
    }

    internal async Task<T> Play<T>(bool plus=false,Creature? target=null,Player? owner=null,
        bool auto=false,int repeats=1,int? cost=null) where T:CardModel,new()
    {
        var card=(owner??P).Card<T>(plus:plus);
        await Play(card,target,auto,repeats,cost);
        return card;
    }

    // 精确指定此次发出的通知。用显式输入制造低费、免费、重放等边界，不模拟游戏付费与抽洗引擎。
    internal async Task Play(CardModel card,Creature? target=null,bool auto=false,int repeats=1,int? cost=null)
    {
        var p=card.Owner;
        var value=cost??(card.EnergyCost.CostsX?p.State.Energy:card.EnergyCost.GetResolved());
        var resource=new ResourceInfo(value,auto?0:value);
        if (card.TargetType==TargetType.AnyEnemy) target??=HittableEnemies.FirstOrDefault();
        if (card.TargetType==TargetType.AnyAlly) target??=Players.FirstOrDefault(a=>a!=p && a.Creature.IsAlive)?.Creature;
        CardPile.Put(card,null);
        card.PaidX=value;
        H.ModifyCardPlayResultLocation(card,auto,resource,new(PileType.Discard));
        var count=H.ModifyCardPlayCount(card,target,repeats);
        if (count!=repeats) await H.AfterModifyingCardPlayCount(card);
        for (int i=0;i<count;i++)
        {
            var play=new CardPlay(card,target,resource,auto,i==0);
            Plays.Add(play);
            await H.BeforeCardPlayed(play);
            await card.TestPlay(Ctx,play);
            await H.AfterCardPlayed(Ctx,play);
        }
        if (card.Keywords.Contains(CardKeyword.Exhaust)) await CardCmd.Exhaust(Ctx,card);
        else if (card.Type!=CardType.Power) await CardPileCmd.Add(card,PileType.Discard);
    }

    internal void Aura<T>(int plain=1,int upgraded=0,Player? owner=null) where T:InkPower,new()
    {
        var p=owner??P;
        var aura=new T { Owner=p.Creature, Amount=plain+upgraded };
        p.Creature.Powers[typeof(T)]=aura;
        Ink.For(p).AddAura(aura,true,upgraded);
    }
}
