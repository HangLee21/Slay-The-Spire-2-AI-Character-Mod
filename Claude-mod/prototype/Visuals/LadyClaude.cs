using BaseLib.Patches.UI;
using BaseLib.Utils.Attributes;
using Godot;
using MegaCrit.Sts2.Core.Assets;
using MegaCrit.Sts2.Core.Audio;
using MegaCrit.Sts2.Core.Entities.Characters;
using MegaCrit.Sts2.Core.Nodes.Combat;

namespace ClaudeLady;

[CustomID("CLAUDELADY-LADY_CLAUDE")]
public sealed class LadyClaude : CustomCharacterModel
{
    private const string Scenes = "res://ClaudeLady/scenes/";
    private const string Portrait = "res://ClaudeLady/art/ui/portrait.png";
    internal const string EnergyOrb = Scenes + "orb.tres";
    internal const string TextOrb = Scenes + "inline_orb.tres";

    public override CharacterGender Gender => CharacterGender.Feminine;
    public override Color NameColor => new("FFCB95");
    public override Color DialogueColor => new("743320");
    public override Color MapDrawingColor => new("AE4429");
    public override Color RemoteTargetingLineColor => new("FFBC70");
    public override Color RemoteTargetingLineOutline => new("57271D");
    public override Color EnergyLabelOutlineColor => new("57271D");

    public override int StartingHp => 70;
    public override int StartingGold => 99;
    public override CardPoolModel CardPool => ModelDb.CardPool<LadyCardPool>();
    public override RelicPoolModel RelicPool => ModelDb.RelicPool<LadyRelicPool>();
    public override PotionPoolModel PotionPool => ModelDb.PotionPool<LadyPotionPool>();

    public override IEnumerable<CardModel> StartingDeck
    {
        get
        {
            for (int i = 0; i < 4; ++i) yield return ModelDb.Card<B01>();
            for (int i = 0; i < 4; ++i) yield return ModelDb.Card<B02>();
            yield return ModelDb.Card<B03>();
            yield return ModelDb.Card<B04>();
        }
    }

    public override IReadOnlyList<RelicModel> StartingRelics => [ModelDb.Relic<L01>()];

    public override string CustomCharacterSelectBg => Scenes + "select.tscn";
    public override string CustomCharacterSelectIconPath => Art.Path("ui/select");
    public override string CustomCharacterSelectLockedIconPath => CustomCharacterSelectIconPath;
    public override string CustomCharacterSelectTransitionPath => Scenes + "fold.tres";
    public override string CustomMapMarkerPath => Art.Path("ui/map");
    public override string CustomIconTexturePath => Portrait;
    public override string CustomIconOutlineTexturePath => Portrait;
    public override string CustomIconPath => Scenes + "portrait.tscn";
    public override string CustomVisualPath => Scenes + "battle.tscn";
    public override string CustomMerchantAnimPath => Scenes + "shop.tscn";
    public override string CustomRestSiteAnimPath => Scenes + "camp.tscn";
    public override string CustomEnergyCounterPath => Scenes + "energy.tscn";
    public override string CustomTrailPath => Scenes + "thread.tscn";

    public override string CustomArmPointingTexturePath => Art.Path("hands/point");
    public override string CustomArmRockTexturePath => Art.Path("hands/rock");
    public override string CustomArmPaperTexturePath => Art.Path("hands/paper");
    public override string CustomArmScissorsTexturePath => Art.Path("hands/scissors");
    public override RelicIconData CustomYummyCookie => new(
        BigIconPath: Art.Path("special/cookie"),
        PackedIconPath: Art.Path("special-small/cookie"),
        PackedIconOutlinePath: Art.Path("special-small/cookie"));

    protected override IEnumerable<string> ExtraAssetPaths =>
        [CustomArmPointingTexturePath, CustomArmRockTexturePath, CustomArmPaperTexturePath,
         CustomArmScissorsTexturePath, Art.Path("special/cookie"), Art.Path("special-small/cookie")];

    public override float AttackAnimDelay => .19f;
    public override float CastAnimDelay => .18f;
    public override float DeathAnimTime => .60f;

    public override NCreatureVisuals CreateCustomVisuals() =>
        PreloadManager.Cache.GetScene(CustomVisualPath).Instantiate<NCreatureVisuals>();

    // Only refer to the game's generic event names. No audio samples are distributed.
    public override string CharacterSelectSfx => FmodSfx.enchant;
    public override string CharacterTransitionSfx => FmodSfx.wipeMap;
    public override string CustomAttackSfx => FmodSfx.cardImpactIntoSingle;
    public override string CustomCastSfx => FmodSfx.cardMovementIntoPower;
    public override string CustomDeathSfx => FmodSfx.debuff;

    public override List<string> GetArchitectAttackVfx() =>
        [VfxCmd.scratchPath, VfxCmd.flyingSlashPath, VfxCmd.starryImpactVfx];
}

// BaseLib adds models bearing [Pool] to these private character pools.
[CustomID("CLAUDELADY-LADY_CARD_POOL")]
public sealed class LadyCardPool : CustomCardPoolModel
{
    public override string Title => "claudelady";
    public override bool IsColorless => false;
    public override Color ShaderColor => new("DE713D");
    public override Color DeckEntryCardColor => new("CE5A31");
    public override Color EnergyOutlineColor => new("57271D");
    public override string BigEnergyIconPath => LadyClaude.EnergyOrb;
    public override string TextEnergyIconPath => LadyClaude.TextOrb;
}

[CustomID("CLAUDELADY-LADY_RELIC_POOL")]
public sealed class LadyRelicPool : CustomRelicPoolModel
{
    public override Color LabOutlineColor => new("923E27");
    public override string BigEnergyIconPath => LadyClaude.EnergyOrb;
    public override string TextEnergyIconPath => LadyClaude.TextOrb;
}

[CustomID("CLAUDELADY-LADY_POTION_POOL")]
public sealed class LadyPotionPool : CustomPotionPoolModel
{
    public override Color LabOutlineColor => new("923E27");
    public override string BigEnergyIconPath => LadyClaude.EnergyOrb;
    public override string TextEnergyIconPath => LadyClaude.TextOrb;
}
