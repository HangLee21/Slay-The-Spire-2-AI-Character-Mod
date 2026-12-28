global using System;
global using System.Collections.Generic;
global using System.Linq;
global using System.Threading.Tasks;
global using BaseLib.Abstracts;
global using BaseLib.Utils;
global using MegaCrit.Sts2.Core.Models;
using Godot;
using HarmonyLib;
using MegaCrit.Sts2.Core.Modding;
using MegaCrit.Sts2.Core.Entities.Relics;
using MegaCrit.Sts2.Core.Entities.Powers;
using BaseLib.Utils.Attributes;

[assembly:System.Runtime.Versioning.TargetFramework(".NETCoreApp,Version=v9.0")]
[assembly:System.Reflection.AssemblyVersion("0.5.0.0")]

namespace Liubai;

[ModInitializer(nameof(Initialize))]
public static class Entry
{
    public static void Initialize()
    {
        new Harmony("Liubai").PatchAll(typeof(Entry).Assembly);
    }
}

internal static class Art
{
    internal static string Path(string relative) => $"res://Liubai/art/{relative}.png";
    internal static Texture2D Texture(string relative) => ResourceLoader.Load<Texture2D>(Path(relative));
}

public abstract partial class InkPotion : CustomPotionModel
{
    private string BottleArt => Art.Path("items/"+GetType().Name);
    public override string CustomPackedImagePath => BottleArt;
    public override string CustomPackedOutlinePath => BottleArt;
    public override string CustomLargeImagePath => BottleArt;
}

public abstract partial class InkRelic : CustomRelicModel
{
    private Seal _display;
    internal void ShowSeal(Seal seal)
    {
        if (!IsMutable || _display == seal) return;
        _display=seal;
        RelicIconChanged();
    }
    public override string PackedIconPath => Art.Path(_display switch {
        Seal.Claw => "ui/claw", Seal.Wing => "ui/wing", _ => "items-small/"+GetType().Name
    });
    protected override string PackedIconOutlinePath => PackedIconPath;
    protected override string BigIconPath => Art.Path("items/"+GetType().Name);
}

public abstract partial class InkPower : CustomPowerModel
{
    private string Code => GetType().Name[4..];
    public override string CustomPackedIconPath => Art.Path("powers-small/"+Code);
    public override string CustomBigIconPath => Art.Path("powers/"+Code);
    public override string CustomBigBetaIconPath => CustomBigIconPath;
    public override PowerType Type => PowerType.Buff;
    public override PowerStackType StackType => PowerStackType.Counter;
}

[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L01")]
public sealed class L01 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Starter;
    public override RelicModel GetUpgradeReplacement() => ModelDb.Relic<L02>();
}

// 双生龙结
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L02")]
public sealed class L02 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Ancient;
}

// 蜕下的尾尖
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L03")]
public sealed class L03 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Common;
}

// 褪色书签
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L04")]
public sealed class L04 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Uncommon;
}

// 小银秤
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L05")]
public sealed class L05 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Uncommon;
}

// 逆水梭
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L06")]
public sealed class L06 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Rare;
}

// 两面印
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L07")]
public sealed class L07 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Rare;
}

// 空心龙角
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L08")]
public sealed class L08 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Rare;
}

// 压信石
[Pool(typeof(InkRelicPool)),CustomID("LIUBAI-L09")]
public sealed class L09 : InkRelic
{
    public override RelicRarity Rarity => RelicRarity.Shop;
}
