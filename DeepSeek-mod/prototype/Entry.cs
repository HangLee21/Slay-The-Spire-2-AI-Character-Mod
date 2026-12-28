global using System;
global using System.Linq;
global using System.Collections.Generic;
global using System.Threading.Tasks;
global using BaseLib.Abstracts;
global using BaseLib.Utils;
global using MegaCrit.Sts2.Core.Models;
global using MegaCrit.Sts2.Core.Commands;
global using MegaCrit.Sts2.Core.Entities.Cards;
global using MegaCrit.Sts2.Core.GameActions.Multiplayer;
global using MegaCrit.Sts2.Core.ValueProps;
using Godot;
using HarmonyLib;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Modding;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Entities.Powers;

[assembly:System.Runtime.Versioning.TargetFramework(".NETCoreApp,Version=v9.0")]
[assembly:System.Reflection.AssemblyVersion("0.1.0.0")]

namespace DeepSeekFish;

[ModInitializer(nameof(Initialize))]
public static class Entry
{
    public static void Initialize() => new Harmony("DeepSeekFish").PatchAll(typeof(Entry).Assembly);
}

internal static class Art
{
    internal static string Path(string relative) => $"res://DeepSeekFish/art/{relative}.png";
    internal static Texture2D Texture(string relative) => ResourceLoader.Load<Texture2D>(Path(relative));
}

internal static class Glossary
{
    internal static IHoverTip Explain(string name) => new HoverTip(
        new LocString("cards", $"DEEPSEEKFISH-NOTE_{name}.title"),
        new LocString("cards", $"DEEPSEEKFISH-NOTE_{name}.description"));
}

public abstract class FishPower : CustomPowerModel
{
    private string Code => GetType().Name[4..];
    public override string CustomPackedIconPath => Art.Path("powers-small/" + Code);
    public override string CustomBigIconPath => Art.Path("powers/" + Code);
    public override string CustomBigBetaIconPath => CustomBigIconPath;
    public override PowerType Type => PowerType.Buff;
    public override PowerStackType StackType => PowerStackType.Counter;
}
