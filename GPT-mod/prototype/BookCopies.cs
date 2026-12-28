using System.Runtime.CompilerServices;
using HarmonyLib;

namespace Liubai;

// CreateClone 会把 CloneOf 折回初次来源，单看 CloneOf 会丢失中间的书页。
// 以弱键记住书页及其复制品，不改牌在存档里的 ID，不把原牌也标为书页。
[HarmonyPatch(typeof(CardModel),nameof(CardModel.CreateClone))]
internal static class BookCopies
{
    private static readonly ConditionalWeakTable<CardModel,object> Pages=new();
    internal static void Label(CardModel card) => Pages.GetValue(card,_=>new object());
    internal static bool IsCopy(CardModel card) => Pages.TryGetValue(card,out _);

    [HarmonyPostfix]
    private static void PreserveOrigin(CardModel __instance,CardModel __result)
    {
        if (IsCopy(__instance)) Label(__result);
    }
}
