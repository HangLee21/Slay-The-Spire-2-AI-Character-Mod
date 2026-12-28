using System.Runtime.CompilerServices;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Models.Powers;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

internal enum Seal { Empty, Claw, Wing }
internal enum Answer { None, Continue, Change }

internal sealed class Beat
{
    internal int Number,Attack,Skill;
    internal int[] Melt=[];
    internal bool ZeroBefore,TwoEach;
    internal Seal Open;
    internal Answer Answer;
    internal readonly HashSet<Creature> Touched = new(ReferenceEqualityComparer.Instance);
    internal int Draft,Weight,Base;
    internal bool IsZero, ExchangeReserved;
    internal bool Manual, Cut;
    internal int SkillBlock;
    internal Dictionary<Creature,int>? ByEnemy;
    internal void AddHit(Creature enemy,int damage)
    {
        if (damage<=0 || !enemy.IsEnemy) return;
        ByEnemy ??= new(ReferenceEqualityComparer.Instance);
        ByEnemy[enemy]=ByEnemy.GetValueOrDefault(enemy)+damage;
    }
}

// 以每位玩家在本场战斗的状态为键。跨色拿牌时也要能记住此前的攻击和弃耗。
internal static class Ink
{
    private static readonly ConditionalWeakTable<PlayerCombatState,Turn> Turns = new();
    internal static Turn For(Player p)
    {
        var scope=p.PlayerCombatState ?? throw new InvalidOperationException("这位玩家尚未进入战斗。");
        return Turns.GetValue(scope,_=>new Turn(p));
    }
    internal static T? Relic<T>(Player p) where T:InkRelic =>
        p.Relics.OfType<T>().FirstOrDefault(r=>!r.IsMelted && !r.HasBeenRemovedFromState);
    internal static int BaseCost(CardModel card) =>
        card.EnergyCost.CostsX ? -1 : card.EnergyCost.GetWithModifiers(CostModifiers.None);

    internal static async Task Scale(Player p,int count,bool upgraded=false)
    {
        if (p.Creature.CombatState is not { } fight || !p.Creature.IsAlive || count<=0) return;
        var made=new List<CardModel>();
        for (var i=0;i<count;i++)
        {
            var shard=fight.CreateCard<T01>(p);
            if (upgraded) CardCmd.Upgrade(shard);
            made.Add(shard);
        }
        await CardPileCmd.AddGeneratedCardsToCombat(made,PileType.Hand,p);
    }

    internal static void Mark(Player p,Creature enemy,int layers)
    {
        var marks=For(p).Marks;
        if (!marks.TryGetValue(enemy,out var list)) marks[enemy]=list=[];
        list.Add(layers);
    }

    internal static Task Guard(Player p,int amount) => amount>0 && p.Creature.IsAlive
        ? CreatureCmd.GainBlock(p.Creature,amount,ValueProp.Unpowered,null) : Task.CompletedTask;
    internal static Task Gain<T>(PlayerChoiceContext ctx, Player p, int amount) where T:PowerModel =>
        amount>0 && p.Creature.IsAlive ? PowerCmd.Apply<T>(ctx,p.Creature,amount,p.Creature,null) : Task.CompletedTask;
    internal static Task Draw(PlayerChoiceContext ctx, Player p,int n) =>
        n>0 && p.Creature.IsAlive ? CardPileCmd.Draw(ctx,n,p) : Task.CompletedTask;
    internal static Creature? Lowest(Player p) =>
        p.Creature.CombatState?.HittableEnemies.OrderBy(c=>c.CurrentHp).FirstOrDefault();
    internal static async Task Ping(PlayerChoiceContext ctx,Player p,int amount, Creature? target=null,bool all=false,Beat? tail=null)
    {
        if (amount<=0 || !p.Creature.IsAlive || p.Creature.CombatState is not { } combat) return;
        if (all)
        {
            var enemies=combat.HittableEnemies.ToArray();
            if (enemies.Length>0)
            {
                var hits=await CreatureCmd.Damage(ctx,enemies,amount,ValueProp.Unpowered,p.Creature);
                if (tail!=null) foreach (var hit in hits) tail.AddHit(hit.Receiver,hit.TotalDamage);
            }
        }
        else if (target is { IsHittable:true })
        {
            var hits=await CreatureCmd.Damage(ctx,target,amount,ValueProp.Unpowered,p.Creature);
            if (tail!=null) foreach (var hit in hits) tail.AddHit(hit.Receiver,hit.TotalDamage);
        }
    }
}

internal sealed partial class Turn(Player player)
{
    internal readonly Player Player=player;
    internal bool FirstRound=true, DuringTurn, Ended, HadZero, Turned, Continued, TopAttack, KeepBlock, CarryBlock;
    internal int Attacks,Skills,PlayNumber,Exhausts,ManualAttacks,ManualSkills,ExtraRetain,Debt;
    internal int NextDraw,NextEnergy,NextBlock,DrawForThisTurn,EnergyForThisTurn,BlockForThisTurn;
    internal int ExhaustTotal,ArmorCount,FlashCount;
    // 解结计数贯穿本场战斗。格挡段数只计算本回合实际获得的正值格挡。
    internal int KnotsOpened,Continuations,BlockGains;
    internal int Pivots => KnotsOpened-Continuations;
    internal bool HasKnot => Knot!=null || Value<AuraR26>()>0;
    internal CardModel? Last,Book,Bookmark;
    internal Seal Pending;
    internal readonly HashSet<string> RoundOnce=new(StringComparer.Ordinal);
    internal readonly HashSet<string> BattleOnce=new(StringComparer.Ordinal);
    internal readonly List<int> Melt=[];
    internal readonly Dictionary<Creature,List<int>> Marks=new(ReferenceEqualityComparer.Instance);
    internal readonly HashSet<CardModel> Retained=new(ReferenceEqualityComparer.Instance);
    internal readonly HashSet<CardModel> ManualCandidates=new(ReferenceEqualityComparer.Instance);
    // 只在本回合保留引用。换堆不刷新，同名副本和书页副本各用一次。
    internal readonly HashSet<CardModel> Exchanges=new(ReferenceEqualityComparer.Instance);
    internal readonly Dictionary<CardPlay,Beat> Beats=new(ReferenceEqualityComparer.Instance);
    private readonly Dictionary<InkPower,int> _plus=new(ReferenceEqualityComparer.Instance);
    internal void AddAura(InkPower power,bool plus,int stacks)
    {
        if (power is AuraR26 dragon) ObserveDragon(dragon);
        else if (plus) _plus[power]=_plus.GetValueOrDefault(power)+stacks;
        power.RefreshInkValues(this);
    }
    internal int Value<T>(int basic=1,int plus=1) where T:InkPower
    {
        if (Player.Creature.GetPower<T>() is not {Amount:>0} a) return 0;
        if (basic==plus) return a.Amount*basic;
        return a.Amount*basic+Math.Min(a.Amount,_plus.GetValueOrDefault(a))*(plus-basic);
    }
    internal bool HadZeroBefore(CardPlay p) => Beats.TryGetValue(p,out var f)&&f.ZeroBefore;
    internal bool Continues(CardPlay p) => Beats.TryGetValue(p,out var f)&&f.Answer==Answer.Continue;
    internal bool Turns(CardPlay p) => Beats.TryGetValue(p,out var f)&&f.Answer==Answer.Change;
    internal InkRelic? Knot => (InkRelic?)Ink.Relic<L02>(Player) ?? Ink.Relic<L01>(Player);
    internal Seal FallbackSeal => Last switch
    {
        B03 or C10 or U13 => Seal.Wing,
        B04 or U21 or A01 => Seal.Claw,
        C13 when TopAttack => Seal.Claw,
        {Type:CardType.Attack} => Seal.Claw,
        {Type:CardType.Skill} => Seal.Wing,
        _ => Value<AuraR26>()>0 ? Seal.Claw : Seal.Empty
    };
    internal void Begin()
    {
        ObserveDragon(Player.Creature.GetPower<AuraR26>());
        fresh=0;
        foreach (var memory in memories) memory.Ready=true;
        PlayNumber=Attacks=Skills=Exhausts=ManualAttacks=ManualSkills=Debt=ExtraRetain=0;
        Melt.Clear();
        ArmorCount=FlashCount=BlockGains=0;
        HadZero=Turned=Continued=TopAttack=Ended=false;
        DuringTurn=true;
        Last=Book=null;
        RoundOnce.Clear(); Marks.Clear(); Beats.Clear(); ManualCandidates.Clear(); Exchanges.Clear();
        (CarryBlock,KeepBlock)=(KeepBlock,false);
        (BlockForThisTurn,NextBlock)=(NextBlock,0);
        (DrawForThisTurn,NextDraw)=(NextDraw,0);
        (EnergyForThisTurn,NextEnergy)=(NextEnergy,0);
    }
    internal Beat? Enter(CardPlay p)
    {
        ObserveDragon(Player.Creature.GetPower<AuraR26>());
        var card=p.Card;
        bool exchange = card is C17 or U26;
        // 先锁定实体，再进入动画、选牌与异步触发。被拒绝的重放不参与解结和技能计数。
        if (exchange && (!DuringTurn || Ended || p.IsAutoPlay || !p.IsFirstInSeries
            || !((InkCard)card).CanPayExchange || !Exchanges.Add(card))) return null;
        var beat=new Beat { Number=++PlayNumber, ZeroBefore=HadZero, Draft=Value<AuraU33>(1,2),
            Weight=Value<AuraR19>(2,3), ExchangeReserved=exchange };
        Beats[p]=beat;
        beat.Base=Ink.BaseCost(card);
        beat.IsZero=!card.EnergyCost.CostsX && p.Resources.EnergyValue==0;
        if (beat.IsZero) HadZero=true;
        if (card.Type==CardType.Attack)
        {
            beat.Attack=++Attacks;
            beat.Melt=[..Melt];
            Melt.Clear();
        }
        if (card.Type==CardType.Skill) beat.Skill=++Skills;
        if (!DuringTurn || Ended || p.IsAutoPlay || !p.IsFirstInSeries || card.Type is not (CardType.Attack or CardType.Skill))
            return beat;
        TopAttack=false;
        beat.Manual=true;
        Last=card;
        if (!card.EnergyCost.CostsX && !BookCopies.IsCopy(card)) Book=card;
        var seal=card.Type==CardType.Attack ? Seal.Claw : Seal.Wing;
        if (card is not (C10 or C13 or U21)) Untie(beat,seal);
        if (seal==Seal.Claw) ++ManualAttacks; else ++ManualSkills;
        beat.TwoEach=ManualAttacks>=2 && ManualSkills>=2 && Ink.Relic<L07>(Player)!=null && RoundOnce.Add("L07");
        return beat;
    }
}
