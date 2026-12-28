using HarmonyLib;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Hooks;
using MegaCrit.Sts2.Core.Models.Powers;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

// 普通 BeforeDamageReceived 已晚于本段的伤害修正。只在“回雪”、有“化雪”或队友“指路”的
// 真实攻击中查看引擎刚刚选出的目标。无须预先抽取随机数，X 为 0 时也不会先挂易伤。
[HarmonyPatch(typeof(CreatureCmd),nameof(CreatureCmd.Damage),new[] {
    typeof(PlayerChoiceContext), typeof(IEnumerable<DamageTargetData>), typeof(decimal),
    typeof(ValueProp), typeof(Creature), typeof(CardModel), typeof(CardPlay), typeof(ModifyDamageHookType)
})]
internal static class FirstHit
{
    private static bool NeedsCheck(CardPlay play,out Beat? beat)
    {
        beat=null;
        var p=play.Player;
        if (p.PlayerCombatState==null || play.Card.Type!=CardType.Attack ||
            p.Creature.CombatState is not { } fight || !Ink.For(p).Beats.TryGetValue(play,out beat))
            return false;
        return play.Card is U13 || beat.Melt.Length>0 || fight.Players.Any(other=>other!=p &&
            other.PlayerCombatState!=null && Ink.For(other).Marks.Count!=0);
    }

    // 保留每次施加的层数和顺序。一次人工制品抵消一次施加，包括升级牌的两层。
    private static async Task Resolve(PlayerChoiceContext ctx,CardPlay play,Beat beat,Creature enemy)
    {
        if (enemy is not { IsHittable:true, IsEnemy:true } || !beat.Touched.Add(enemy)) return;
        var p=play.Player;
        var charges=new List<int>(beat.Melt);
        if (p.Creature.CombatState is { } fight)
            foreach (var other in fight.Players)
                if (other!=p && other.PlayerCombatState!=null && Ink.For(other).Marks.Remove(enemy,out var marks))
                    charges.AddRange(marks);
        foreach (int layers in charges)
        {
            if (!enemy.IsAlive || !enemy.CanReceivePowers) break;
            await PowerCmd.Apply<VulnerablePower>(ctx,enemy,layers,p.Creature,play.Card);
        }
    }

    // 白虹贯日先决定易伤带来的追加段数，再创建攻击指令。判定前须完成同一套首次命中处理。
    internal static Task BeforeHitCount(PlayerChoiceContext ctx, CardPlay play)
        => play.Target is { } enemy && NeedsCheck(play,out var beat)
            ? Resolve(ctx,play,beat!,enemy) : Task.CompletedTask;

    [HarmonyPrefix]
    private static bool PrimeTargets(PlayerChoiceContext choiceContext, ref IEnumerable<DamageTargetData>? targetData,
        decimal amount, ValueProp props, Creature? dealer, CardModel? cardSource, CardPlay? cardPlay,
        ModifyDamageHookType modifyDamageHookType,ref Task<IEnumerable<DamageResult>> __result)
    {
        if (targetData==null || cardPlay==null || dealer==null || cardSource!=cardPlay.Card ||
            !NeedsCheck(cardPlay,out var beat)) return true;
        var snapshot=targetData as DamageTargetData[] ?? targetData.ToArray();
        targetData=snapshot;
        if (!snapshot.Any(row=>row.target is { IsEnemy:true, IsHittable:true } &&
            !beat!.Touched.Contains(row.target))) return true;
        __result=ResolveThenDamage(choiceContext,snapshot,amount,props,dealer,cardSource,cardPlay,modifyDamageHookType,beat!);
        return false;
    }

    private static async Task<IEnumerable<DamageResult>> ResolveThenDamage(PlayerChoiceContext ctx,
        DamageTargetData[] data,decimal amount,ValueProp props,Creature dealer,CardModel card,
        CardPlay play,ModifyDamageHookType mode,Beat beat)
    {
        foreach (var row in data)
            await Resolve(ctx,play,beat,row.target);
        // 已逐目标登记。原方法再次经过前置检查时直接放行，保留实际伤害的全部原生修正。
        return await CreatureCmd.Damage(ctx,data,amount,props,dealer,card,play,mode);
    }
}
