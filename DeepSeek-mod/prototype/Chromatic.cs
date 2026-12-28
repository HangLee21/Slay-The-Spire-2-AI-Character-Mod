using HarmonyLib;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Models.Events;

namespace DeepSeekFish;

// Give the stock event one more eligible color. Keep its own sampling,
// unlock checks and exclusions, along with all other modded pools.
[HarmonyPatch(typeof(ColorfulPhilosophers), "CardPoolColorOrder", MethodType.Getter)]
internal static class Chromatic
{
    [HarmonyPrepare]
    private static bool Prepare()
    {
        var read = AccessTools.DeclaredPropertyGetter(typeof(ColorfulPhilosophers), "CardPoolColorOrder");
        return read is { IsStatic: true } && read.ReturnType == typeof(IEnumerable<CardPoolModel>)
            && read.GetParameters().Length == 0;
    }

    [HarmonyPostfix]
    private static void Postfix(ref IEnumerable<CardPoolModel> __result)
    {
        var pool = ModelDb.CardPool<FishCardPool>();
        var key = "COLORFUL_PHILOSOPHERS.pages.INITIAL.options." + pool.EnergyColorName.ToUpperInvariant();
        if (!LocString.Exists("events", key + ".title") || !LocString.Exists("events", key + ".description")) return;
        __result = AppendOnce(__result, pool);
    }

    private static IEnumerable<CardPoolModel> AppendOnce(IEnumerable<CardPoolModel> source, CardPoolModel extra)
    {
        bool found = false;
        foreach (var pool in source)
        {
            found |= pool is FishCardPool;
            yield return pool;
        }
        if (!found) yield return extra;
    }
}
