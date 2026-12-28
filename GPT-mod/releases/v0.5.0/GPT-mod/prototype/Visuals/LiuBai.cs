using BaseLib.Patches.UI;
using Godot;
using MegaCrit.Sts2.Core.Assets;
using MegaCrit.Sts2.Core.Audio;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Characters;
using MegaCrit.Sts2.Core.Nodes.Combat;

namespace Liubai;

public sealed class LiuBai : CustomCharacterModel
{
    private const string Scenes = "res://Liubai/scenes/";
    private const string Portrait = "res://Liubai/art/ui/portrait.png";
    internal const string EnergyOrb = Scenes + "orb.tres";
    internal const string TextOrb = Scenes + "inline_orb.tres";

    public override CharacterGender Gender => CharacterGender.Feminine;
    public override Color NameColor => new("DECAFF");
    public override Color DialogueColor => new("553669");
    public override Color MapDrawingColor => new("773DA0");
    public override Color RemoteTargetingLineColor => new("D5A4FF");
    public override Color RemoteTargetingLineOutline => new("3D2359");
    public override Color EnergyLabelOutlineColor => new("3D2359");

    public override int StartingHp => 72;
    public override int StartingGold => 99;
    public override CardPoolModel CardPool => ModelDb.CardPool<InkCardPool>();
    public override RelicPoolModel RelicPool => ModelDb.RelicPool<InkRelicPool>();
    public override PotionPoolModel PotionPool => ModelDb.PotionPool<InkPotionPool>();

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
    public override string CustomCharacterSelectIconPath => Art.Path("special/select");
    public override string CustomCharacterSelectLockedIconPath => CustomCharacterSelectIconPath;
    public override string CustomCharacterSelectTransitionPath => Scenes + "fold.tres";
    public override string CustomMapMarkerPath => Art.Path("special/map");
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

    public override float AttackAnimDelay => InkMotion.PalmHitMs / 1000f;
    public override float CastAnimDelay => InkMotion.BloomMs / 1000f;
    public override float DeathAnimTime => .60f;

    public override NCreatureVisuals CreateCustomVisuals()
    {
        // BaseLib registers our scene for conversion to NCreatureVisuals before instantiation.
        var body = PreloadManager.Cache.GetScene(CustomVisualPath).Instantiate<NCreatureVisuals>();
        InkMotion.Attach(body);
        InkHooks.AttachScenery(body);
        return body;
    }

    // Only refer to the game's generic event names. No audio samples are distributed.
    public override string CharacterSelectSfx => FmodSfx.enchant;
    public override string CharacterTransitionSfx => FmodSfx.wipeMap;
    public override string CustomAttackSfx => FmodSfx.cardImpactIntoSingle;
    public override string CustomCastSfx => FmodSfx.cardMovementIntoPower;
    public override string CustomDeathSfx => FmodSfx.debuff;

    public override List<string> GetArchitectAttackVfx() =>
        [VfxCmd.scratchPath, VfxCmd.flyingSlashPath, VfxCmd.starryImpactVfx];
}
