using System;
using System.Collections.Generic;
using Godot;
using HarmonyLib;
using MegaCrit.Sts2.Core.Modding;
using MegaCrit.Sts2.Core.Models;

[assembly: System.Runtime.Versioning.TargetFramework(".NETCoreApp,Version=v9.0")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]

namespace SilentBrush;

[ModInitializer(nameof(Initialize))]
public static class Entry
{
    public static void Initialize()
    {
        var n = Install(path => ResourceLoader.Exists(path));
        GD.Print($"[SilentBrush] {n}/{Routes.Cards.Length} portrait pairs mounted.");
    }

    // Resolve imports once, after the game mounts this mod's PCK.
    internal static int Install(Func<string, bool> exists)
    {
        int count = Routes.Prepare(exists);
        if (count != 0)
            new Harmony("OriginCharacter.SilentBrush").PatchAll(typeof(Entry).Assembly);
        return count;
    }
}

internal readonly record struct Page(string Pool, string Name);

internal static partial class Routes
{
    private static Dictionary<string, string> _paths = new(StringComparer.Ordinal);

    internal static int Prepare(Func<string, bool> exists)
    {
        var next = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var card in Cards)
        {
            string icon = $"res://SilentBrush/small/{card.Name}.png";
            string full = $"res://SilentBrush/large/{card.Name}.png";
            // Missing either size? Keep both vanilla views consistent.
            if (!exists(icon) || !exists(full)) continue;
            next.Add($"res://images/atlases/card_atlas.sprites/{card.Pool}/{card.Name}.tres", icon);
            next.Add($"res://images/packed/card_portraits/{card.Pool}/{card.Name}.png", full);
        }
        _paths = next;
        return next.Count / 2;
    }

    // Only change exact normal paths from base-game models. Leave beta art,
    // other mods' models, and paths already replaced by another skin alone.
    internal static void Replace(CardModel card, ref string path)
    {
        if (path != null && card.GetType().Assembly == typeof(CardModel).Assembly &&
            _paths.TryGetValue(path, out var replacement))
            path = replacement;
    }
}

[HarmonyPatch(typeof(CardModel), "get_PortraitPath")]
internal static class Small
{
    [HarmonyPostfix, HarmonyPriority(Priority.Last)]
    internal static void Postfix(CardModel __instance, ref string __result) =>
        Routes.Replace(__instance, ref __result);
}

[HarmonyPatch(typeof(CardModel), "get_PortraitPngPath")]
internal static class Large
{
    [HarmonyPostfix, HarmonyPriority(Priority.Last)]
    internal static void Postfix(CardModel __instance, ref string __result) =>
        Routes.Replace(__instance, ref __result);
}
