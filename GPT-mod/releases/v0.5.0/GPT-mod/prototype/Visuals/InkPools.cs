using Godot;

namespace Liubai;

// BaseLib adds models bearing [Pool] to these private character pools.
public sealed class InkCardPool : CustomCardPoolModel
{
    public override string Title => "liubai";
    public override bool IsColorless => false;
    public override Color ShaderColor => new("AE79E9");
    public override Color DeckEntryCardColor => new("965CCC");
    public override Color EnergyOutlineColor => new("3D2359");
    public override string BigEnergyIconPath => LiuBai.EnergyOrb;
    public override string TextEnergyIconPath => LiuBai.TextOrb;
}

public sealed class InkRelicPool : CustomRelicPoolModel
{
    public override Color LabOutlineColor => new("563576");
    public override string BigEnergyIconPath => LiuBai.EnergyOrb;
    public override string TextEnergyIconPath => LiuBai.TextOrb;
}

public sealed class InkPotionPool : CustomPotionPoolModel
{
    public override Color LabOutlineColor => new("563576");
    public override string BigEnergyIconPath => LiuBai.EnergyOrb;
    public override string TextEnergyIconPath => LiuBai.TextOrb;
}
