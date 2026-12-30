using BaseLib.Utils.Attributes;
using HarmonyLib;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Powers;
using MegaCrit.Sts2.Core.Hooks;

namespace ClaudeLady;

// A separate mark per sender/recipient pair. A second copy from the same
// player does not extend the deadline. Other party members remain valid targets.
[CustomID("CLAUDELADY-AURA_R13")]
public sealed class AuraR13 : LadyPower
{
    public override PowerType Type => PowerType.Debuff;
    public override PowerInstanceType InstanceType => PowerInstanceType.InstancedPerApplier;

    internal static bool Protects(Creature? source, Creature? recipient)
    {
        if (source is not { IsEnemy:true } || recipient?.Player == null || source == recipient)
            return false;
        return source.GetPowerInstances<AuraR13>().Any(mark =>
            mark.Amount > 0 && ReferenceEquals(mark.Applier, recipient));
    }

    internal static bool ReturnPower(Creature? source, Creature recipient, PowerModel power, decimal delta) =>
        delta != 0 && Protects(source,recipient) && power.GetTypeForAmount(delta) == PowerType.Debuff;

    public override async Task AfterSideTurnEnd(PlayerChoiceContext choiceContext, CombatSide side,
        IEnumerable<Creature> participants)
    {
        if (side == CombatSide.Enemy) await PowerCmd.Remove(this);
    }
}

// Change only recipients in the real damage command, before modifiers and
// Block. The stock pre-block sacrifice hook bypasses the new victim's armor
// and forwards overkill to the player. Neither behavior belongs to this card.
[HarmonyPatch(typeof(CreatureCmd), nameof(CreatureCmd.Damage), new Type[] {
    typeof(PlayerChoiceContext), typeof(IEnumerable<DamageTargetData>), typeof(decimal),
    typeof(ValueProp), typeof(Creature), typeof(CardModel), typeof(CardPlay), typeof(ModifyDamageHookType)
})]
internal static class ReturnDamage
{
    [HarmonyPrefix]
    internal static void Prefix(ref IEnumerable<DamageTargetData>? targetData, Creature? dealer)
    {
        if (targetData == null || dealer is not { IsEnemy:true } ||
            !dealer.GetPowerInstances<AuraR13>().Any()) return;
        // DamageTargetData is a value type. Preserve the hit VFX and every
        // unmarked ally. Never mutate the command caller's target collection.
        targetData = targetData.Select(hit => {
            if (!AuraR13.Protects(dealer,hit.target)) return hit;
            LadyCue.Recall(dealer,hit.target,false);
            return hit with {target=dealer};
        }).ToArray();
    }
}

// PowerCmd routes a fresh application and a change to an existing power
// through two distinct public entry points. Handle both before the player's
// defenses are consulted. Rerouting the original action avoids a second hit.
[HarmonyPatch(typeof(PowerCmd), nameof(PowerCmd.Apply), new Type[] {
    typeof(PlayerChoiceContext), typeof(PowerModel), typeof(Creature), typeof(decimal),
    typeof(Creature), typeof(CardModel), typeof(bool)
})]
internal static class ReturnDebuff
{
    [HarmonyPrefix]
    internal static void Prefix(PowerModel power, ref Creature target, decimal amount, Creature? applier)
    {
        if (AuraR13.ReturnPower(applier,target,power,amount))
        {
            LadyCue.Recall(applier!,target,true);
            target=applier!;
        }
    }
}

[HarmonyPatch(typeof(PowerCmd), nameof(PowerCmd.ModifyAmount), new Type[] {
    typeof(PlayerChoiceContext), typeof(PowerModel), typeof(decimal),
    typeof(Creature), typeof(CardModel), typeof(bool)
})]
internal static class ReturnDebuffStacks
{
    [HarmonyPrefix]
    internal static bool Prefix(PlayerChoiceContext choiceContext, PowerModel power, decimal offset,
        Creature? applier, CardModel? cardSource, bool silent, ref Task<int> __result)
    {
        if (applier is not { IsEnemy:true } || offset==0 ||
            !AuraR13.ReturnPower(applier,power.Owner,power,offset)) return true;
        LadyCue.Recall(applier!,power.Owner,true);
        __result = SendBack(choiceContext,power,offset,applier!,cardSource,silent);
        return false;
    }

    private static async Task<int> SendBack(PlayerChoiceContext ctx, PowerModel current, decimal delta,
        Creature source, CardModel? cardSource, bool silent)
    {
        // Never move the player's old Weak/Strength instance or copy its stacks.
        // Only this application goes back. Self-targeted changes cannot bounce.
        var fresh=ModelDb.GetById<PowerModel>(current.Id).ToMutable();
        await PowerCmd.Apply(ctx,fresh,source,delta,source,cardSource,silent);
        return current.Amount;
    }
}
