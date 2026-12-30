using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Localization.DynamicVars;
using MegaCrit.Sts2.Core.Models.Powers;

namespace ClaudeLady;

public abstract partial class LadyCard : CustomCardModel
{
    internal sealed record Definition(string Id, int Cost, int PlusCost, CardType Type,
        CardRarity Rarity, TargetType Target, CardKeyword[] Keywords, CardTag[] Tags, Effect[] Effects, bool RetainOnUpgrade=false);

    private readonly Definition spec;
    internal LadyCard(Definition definition)
        : base(definition.Cost, definition.Type, definition.Rarity, definition.Target) => spec = definition;
    public string Code => spec.Id;

    public override string CustomPortraitPath => Art.Path("cards/" + Code);
    public override string PortraitPath => CustomPortraitPath;
    public override string BetaPortraitPath => CustomPortraitPath;
    protected override string PortraitPngPath => CustomPortraitPath;
    public override IEnumerable<string> AllPortraitPaths => [CustomPortraitPath];
    public override CardMultiplayerConstraint MultiplayerConstraint => Code[0] is 'M' or 'D'
        ? CardMultiplayerConstraint.MultiplayerOnly : CardMultiplayerConstraint.None;
    public override bool CanBeGeneratedInCombat => spec.Rarity != CardRarity.Token && Code[0] != 'A';
    public override bool CanBeGeneratedByModifiers => spec.Rarity != CardRarity.Token && Code[0] != 'A';
    internal bool HasWaiting => spec.Effects.Any(e => e.When==Condition.Wait);
    public override bool GainsBlock => spec.Effects.Any(e => e.Action == Move.Block);
    public override IEnumerable<CardKeyword> CanonicalKeywords => spec.Keywords;
    protected override HashSet<CardTag> CanonicalTags => [..spec.Tags];

    protected override IEnumerable<DynamicVar> CanonicalVars
    {
        get
        {
            foreach (var e in spec.Effects)
                yield return e.Action switch {
                    Move.Hit or Move.All => new DamageVar(e.Key, e.Normal, ValueProp.Move),
                    Move.Block => new BlockVar(e.Key, e.Normal, ValueProp.Move),
                    _ => new DynamicVar(e.Key, e.Normal)
                };
        }
    }

    protected override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            bool Uses(Move action) => spec.Effects.Any(e => e.Action == action);
            if (Type == CardType.Power || Uses(Move.Tick) || spec.Effects.Any(e => e.When != Condition.Always))
                yield return Glossary.Explain("DATE");
            if (HasWaiting || this is R26 or R25 or U13 or U28 or U30 or U33 or R23 or U03 or C10 or R11)
                yield return Glossary.Explain("WAIT");
            if (Uses(Move.Seat) || Uses(Move.AllySeat) || spec.Effects.Any(e => e.When==Condition.Cash)
                || this is T01 or U06 or U20 or U31 or U32 or U34 or R09 or A02)
                yield return Glossary.Explain("PLACE");
            if (Uses(Move.Tick) || Uses(Move.Rewind) || Uses(Move.NextTick) || this is R08) yield return Glossary.Explain("TICK");
            if (Uses(Move.Weak) || Uses(Move.WeakAll) || Uses(Move.WeakHigh) || Uses(Move.WeakOthers) || Uses(Move.Extend)) yield return HoverTipFactory.FromPower<WeakPower>();
            if (Uses(Move.Vuln) || Uses(Move.GuestVuln) || Uses(Move.Extend)) yield return HoverTipFactory.FromPower<VulnerablePower>();
            if (Uses(Move.Suspend)) yield return HoverTipFactory.FromPower<AuraR13>();
            if (Uses(Move.Str) || this is R07) yield return HoverTipFactory.FromPower<StrengthPower>();
            if (Uses(Move.Dex)) yield return HoverTipFactory.FromPower<DexterityPower>();
        }
    }

    protected override void OnUpgrade()
    {
        if (spec.RetainOnUpgrade) AddKeyword(CardKeyword.Retain);
        if (spec.PlusCost != spec.Cost) EnergyCost.UpgradeBy(spec.PlusCost - spec.Cost);
        foreach (var e in spec.Effects)
            if (e.Normal != e.Plus) DynamicVars[e.Key].UpgradeValueBy(e.Plus - e.Normal);
    }

    private int Value(Effect e) => (int)DynamicVars[e.Key].BaseValue;
    private int Bonus(Move action) => spec.Effects.Where(e => e.Action==action).Sum(Value);
    internal async Task Waiting(PlayerChoiceContext ctx, Turn turn)
    {
        foreach (var e in spec.Effects.Where(e => e.When == Condition.Wait))
        {
            if (!turn.Live) break;
            int n = Value(e);
            switch (e.Action)
            {
                case Move.Guard: await turn.Guard(n); break;
                case Move.Volley: await turn.Volley(ctx, n); break;
                case Move.NextTick: turn.Clock.NextTick += n; break;
                case Move.NextEnergy: turn.Clock.NextEnergy += n; break;
                case Move.NextDraw: turn.Clock.NextDraw += n; break;
                case Move.NextBlock: turn.Clock.NextBlock += n; break;
                case Move.Seat: await turn.GiveSeats(Owner, n); break;
                default: throw new InvalidOperationException($"Unknown Waiting line {e.Action}");
            }
        }
    }

    protected override async Task OnPlay(PlayerChoiceContext ctx, CardPlay play)
    {
        var me = Owner.Creature;
        if (!me.IsAlive || CombatState is not { } combat || Owner.PlayerCombatState == null) return;
        if (this is D01 && !WindowTarget.Accepts(play.Target, Owner)) return;
        var turn = Turn.For(Owner);
        var clock = turn.Clock;
        var receipt = turn.ForPlay(play);
        var target = play.Target;
        var ally = target?.Player;
        if (ally==Owner || ally?.PlayerCombatState==null || !ally.Creature.IsAlive) ally=null;
        bool guarded = me.Block > 0, weak = target?.GetPowerAmount<WeakPower>() > 0;
        bool attacked = false, paid = false, attempted = false;
        int seats = Turn.Hand(Owner).OfType<T01>().Count();
        int waiting = Turn.Hand(Owner).OfType<LadyCard>().Count(c => c != this && c.HasWaiting);
        if (Type != CardType.Attack && Owner.Character is LadyClaude lady)
        {
            string action = Code switch
            {
                "R26" => "Nightingale",
                "R13" => "Seal",
                _ => Type == CardType.Power ? "PowerUp" : GainsBlock ? "Guard" : "Cast"
            };
            LadyCue.Prepare(this, action, receipt.OnTime, target);
            await CreatureCmd.TriggerAnim(me, action, lady.CastAnimDelay);
        }

        async Task Hit(int n, bool all)
        {
            if (!turn.Live || combat.HittableEnemies.Count == 0) return;
            var attack = DamageCmd.Attack(n).FromCard(this, play);
            if (all) attack.TargetingAllOpponents(combat);
            else if (target is { IsHittable: true }) attack.Targeting(target);
            else return;
            if (attacked) attack.WithNoAttackerAnim();
            else if (Owner.Character is LadyClaude caster)
            {
                LadyCue.Prepare(this, "Attack", receipt.OnTime);
                attack.WithAttackerAnim("Attack", caster.AttackAnimDelay).OnlyPlayAnimOnce();
            }
            attacked = true;
            await attack.Execute(ctx);
        }
        foreach (var e in spec.Effects)
        {
            if (!turn.Live || (this is D01 && !WindowTarget.Accepts(play.Target, Owner))) break;
            if (e.When == Condition.Cash && !attempted)
            {
                attempted = true;
                paid = seats>0 && await turn.Collect(ctx, play);
            }
            if (!receipt.Allows(e.When, guarded, weak, seats, paid)) continue;
            int n = Value(e);
            if (n<=0) continue;
            switch (e.Action)
            {
                case Move.Hit: await Hit(n + Bonus(Move.Vigil)*Math.Min(4,clock.WaitTurns), false); break;
                case Move.All: await Hit(n, true); break;
                case Move.EchoSeat:
                    for (int i=0; i<Math.Min(3,seats); ++i) await Hit(n,false);
                    break;
                case Move.Vigil:
                case Move.Lined:
                    break; // Included once in the connected attack or block.
                case Move.Block:
                    await CreatureCmd.GainBlock(me, n+Bonus(Move.Lined)*Math.Min(2,waiting), ValueProp.Move, play);
                    break;
                case Move.Draw: await CardPileCmd.Draw(ctx, n, Owner); break;
                case Move.Energy: await PlayerCmd.GainEnergy(n, Owner); break;
                case Move.Tick:
                case Move.Rewind:
                    if (receipt.Manual) turn.Advance(e.Action==Move.Tick?n:-n);
                    break;
                case Move.Str: await PowerCmd.Apply<StrengthPower>(ctx, me, n, me, this); break;
                case Move.Dex: await PowerCmd.Apply<DexterityPower>(ctx, me, n, me, this); break;
                case Move.Weak:
                    if (target is { IsAlive:true, CanReceivePowers:true })
                        await PowerCmd.Apply<WeakPower>(ctx, target, n, me, this);
                    break;
                case Move.WeakAll:
                case Move.WeakOthers:
                case Move.WeakHigh:
                    var targets = combat.HittableEnemies.AsEnumerable();
                    if (e.Action==Move.WeakOthers) targets=targets.Where(t => t!=target);
                    if (e.Action==Move.WeakHigh) targets=targets.OrderByDescending(t => t.CurrentHp).Take(1);
                    foreach (var t in targets.ToArray())
                        if (turn.Live && t.IsAlive && t.CanReceivePowers) await PowerCmd.Apply<WeakPower>(ctx,t,n,me,this);
                    break;
                case Move.Vuln:
                case Move.GuestVuln:
                    int amount = e.Action==Move.GuestVuln ? n*Math.Min(3,seats) : n;
                    if (amount>0 && target is { IsAlive:true, CanReceivePowers:true })
                        await PowerCmd.Apply<VulnerablePower>(ctx, target, amount, me, this);
                    break;
                case Move.Extend:
                    if (target is not { IsAlive:true, CanReceivePowers:true }) break;
                    if (target.GetPower<WeakPower>() is { } w) await PowerCmd.ModifyAmount(ctx,w,n,me,this);
                    if (target.GetPower<VulnerablePower>() is { } v) await PowerCmd.ModifyAmount(ctx,v,n,me,this);
                    break;
                case Move.Suspend:
                    if (target is { IsAlive:true, CanReceivePowers:true } && !AuraR13.Protects(target,me))
                        await PowerCmd.Apply<AuraR13>(ctx,target,1,me,this);
                    break;
                case Move.Seat:
                case Move.SeatPlus:
                    await turn.GiveSeats(Owner,n,e.Action==Move.SeatPlus);
                    break;
                case Move.Sign: turn.Sign(n); break;
                case Move.Rescue: await turn.TakeBack(true,n); break;
                case Move.RecallWait: await turn.TakeBack(false,n); break;
                case Move.Whisper: await turn.Sing(ctx,n); break;
                case Move.Dim: clock.Dim=true; break;
                case Move.NextEnergy: clock.NextEnergy+=n; break;
                case Move.NextDraw: clock.NextDraw+=n; break;
                case Move.NextTick: clock.NextTick+=n; break;
                case Move.NextBlock: clock.NextBlock+=n; break;
                case Move.Power: await ApplyAura(ctx, n); break;
                case Move.AllyBlock:
                    if (ally!=null) await CreatureCmd.GainBlock(ally.Creature,n,ValueProp.Move,play);
                    break;
                case Move.AllySeat:
                    if (ally!=null) await turn.GiveSeats(ally,n);
                    break;
                case Move.AllyNextBlock:
                    if (ally!=null) Turn.For(ally).Clock.NextBlock+=n;
                    break;
                case Move.AllyEnergy:
                    if (ally!=null) await PlayerCmd.GainEnergy(n,ally);
                    break;
                case Move.FriendsDraw:
                    foreach (var p in combat.Players)
                        if (p!=Owner && p.PlayerCombatState!=null && p.Creature.IsAlive)
                            Turn.For(p).Clock.NextDraw+=n;
                    break;
                default: throw new InvalidOperationException($"Unknown card action: {e.Action}");
            }
        }
    }
}
