using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Localization;
using MegaCrit.Sts2.Core.Models.Powers;

namespace Liubai;

internal static class InkTips
{
    internal static IHoverTip Word(string name) => new HoverTip(
        new LocString("cards","LIUBAI-NOTE_"+name+".title"),
        new LocString("cards","LIUBAI-NOTE_"+name+".description"));
}

public abstract partial class InkCard
{
    protected override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            if (this is C07 or C14 or C18 or U11 or U26 or U34 or R16 or M02)
                yield return HoverTipFactory.FromCard<T01>();
            if (this is B03 or B04 or C10 or C13 or C15 or C19 or U13 or U16 or U21 or U35 or R05 or R20 or R26 or A01)
                yield return InkTips.Word("END");
            if (this is R26) yield return InkTips.Word("MEMORY");
            if (this is B03 or B04 or C10 or C13 or U13 or U21 or A01) yield return InkTips.Word("TIE");
            if (this is D01 or B03 or B04 or U05 or C01 or C02 or C03 or C06 or C16 or U17 or R01 or R03 or R20 or R23 or R26)
                yield return InkTips.Word("FIRST");
            if (this is U33 or R14 or R19) yield return InkTips.Word("BASE");
            if (this is R23 or U32) yield return InkTips.Word("KEEP");
            if (this is A02) yield return InkTips.Word("PAGE");
            if (this is C03 or C04 or U01 or U25 or R02 or R15 or M03)
                yield return HoverTipFactory.FromPower<VulnerablePower>();
            if (this is C10 or C12 or U01 or U06 or U19 or R07 or R15 or R21)
                yield return HoverTipFactory.FromPower<WeakPower>();
            if (this is U27 or U31 or R07 or R19 or R20)
                yield return HoverTipFactory.FromPower<StrengthPower>();
            if (this is R21) yield return HoverTipFactory.FromPower<DexterityPower>();
        }
    }
}

public abstract partial class InkRelic
{
    protected override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            if (this is L01 or L02)
            {
                yield return InkTips.Word("TIE");
                if (_display==Seal.Claw) yield return InkTips.Word("CLAW");
                if (_display==Seal.Wing) yield return InkTips.Word("WING");
                yield return InkTips.Word("END");
            }
            if (this is L02) yield return HoverTipFactory.FromCard<T01>();
            if (this is L03 or L04) yield return InkTips.Word("FIRST");
            if (this is L09) yield return HoverTipFactory.FromKeyword(CardKeyword.Retain);
        }
    }
}

public abstract partial class InkPotion
{
    public override IEnumerable<IHoverTip> ExtraHoverTips
    {
        get
        {
            if (this is P01) yield return HoverTipFactory.FromCard<T01>(upgrade:true);
            if (this is P03) yield return HoverTipFactory.FromKeyword(CardKeyword.Retain);
        }
    }
}
