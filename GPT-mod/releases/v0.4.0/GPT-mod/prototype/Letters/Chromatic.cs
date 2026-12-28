using HarmonyLib;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Models.Events;

namespace Liubai;

// 只补充原事件的候选顺序。解锁、排除本色、抽样、奖励和历史都由原事件处理。
[HarmonyPatch(typeof(ColorfulPhilosophers), "CardPoolColorOrder", MethodType.Getter)]
internal static class Chromatic
{
    [HarmonyPrepare]
    private static bool Prepare()
    {
        var getter = AccessTools.DeclaredPropertyGetter(typeof(ColorfulPhilosophers), "CardPoolColorOrder");
        return getter is { IsStatic: true } && getter.ReturnType == typeof(IEnumerable<CardPoolModel>) &&
               getter.GetParameters().Length == 0;
    }

    [HarmonyPostfix]
    private static void Postfix(ref IEnumerable<CardPoolModel> __result)
    {
        var ink = ModelDb.CardPool<InkCardPool>();
        // 原生 EventOption 要求标题与描述同时存在。缺少任一键时保留原候选。
        var option = "COLORFUL_PHILOSOPHERS.pages.INITIAL.options." + ink.EnergyColorName.ToUpperInvariant();
        if (LocString.Exists("events", option + ".title") && LocString.Exists("events", option + ".description"))
            __result = WithInk(__result, ink);
    }

    private static IEnumerable<CardPoolModel> WithInk(IEnumerable<CardPoolModel> pools, InkCardPool ink)
    {
        // 兼容其他扩展返回的惰性序列，只枚举一次，不改写原顺序或重复追加。
        bool listed = false;
        foreach (var pool in pools)
        {
            if (pool is InkCardPool)
                listed = true;
            yield return pool;
        }
        if (!listed)
            yield return ink;
    }
}
