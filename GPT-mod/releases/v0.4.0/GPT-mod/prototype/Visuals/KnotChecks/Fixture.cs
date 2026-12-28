using Godot;

// Only game-facing nodes and locale lookup are stand-ins. Control, drawing,
// timers, transforms, texture import and the SubViewport are real Godot.
namespace Liubai
{
    internal static partial class Art
    {
        internal static Texture2D Texture(string rel) =>
            ResourceLoader.Load<Texture2D>($"res://Liubai/art/{rel}.png");
    }
    internal static class InkMotion
    {
        internal const int PalmHitMs = 188, BloomMs = 172, CoverMs = 87, TailHitMs = 213;
    }
}

namespace BaseLib.Abstracts
{
    public abstract partial class CustomSingletonModel
    {
        public abstract Task AfterDamageGiven(PlayerChoiceContext ctx, Creature? dealer,
            DamageResult result, ValueProp props, Creature target, CardModel? cardSource);
    }
}

namespace MegaCrit.Sts2.Core.Entities.Creatures
{
    public sealed partial record DamageResult
    {
        public Creature Receiver => Target;
        public int TotalDamage => 0;
        public int UnblockedDamage => 0;
        public bool WasFullyBlocked => false;
        public bool WasTargetKilled => false;
    }
}

namespace MegaCrit.Sts2.Core.Helpers
{
    public static class NonInteractiveMode { public static bool IsActive; }
}

namespace MegaCrit.Sts2.Core.Context
{
    public static class LocalContext
    {
        public static Player? Me;
        public static bool IsMe(Player p) => p == Me;
    }
}

namespace MegaCrit.Sts2.Core.Localization
{
    public sealed class LocManager
    {
        public static LocManager Instance { get; } = new();
        public string Language = "zhs";
    }
}

namespace MegaCrit.Sts2.Core.Localization.Fonts
{
    public enum FontType { Regular }
    public static class FontManager
    {
        private static readonly Font Chinese = new SystemFont
        {
            FontNames = ["Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC"]
        };
        public static Font GetSubstituteFont(string language, FontType type) => Chinese;
    }
}

namespace MegaCrit.Sts2.Core.Nodes
{
    public static class NGame
    {
        public static bool MainThread = true;
        public static bool IsMainThread() => MainThread;
    }
    public sealed class NRun
    {
        public static NRun Instance { get; } = new();
        public Overlay GlobalUi { get; } = new();
    }
    public partial class Overlay : Control
    {
        public Bar RelicInventory { get; } = new() { Position = new(20, 82) };
        public Control MultiplayerPlayerContainer { get; } = new();
        public Overlay Overlays => this;
        public Overlay MapScreen => this;
        public Overlay CapstoneContainer => this;
        public Overlay TargetManager => this;
        public bool IsOpen, InUse, IsInSelection;
        public int ScreenCount;
    }
    public partial class Bar : Control
    {
        public int Rows = 1;
        public Vector2 GetBottomOfInventory() => GetDefaultPosition() + Vector2.Down * 56 * Rows;
        public Vector2 GetDefaultPosition() => new(20, 82);
    }
}

namespace MegaCrit.Sts2.Core.Nodes.Multiplayer
{
    public partial class NMultiplayerPlayerState : Control
    {
        public Control Hitbox => this;
    }
}

namespace MegaCrit.Sts2.Core.Rooms
{
    public enum CombatRoomMode { ActiveCombat, VisualOnly }
}

namespace MegaCrit.Sts2.Core.Nodes.Orbs
{
    public partial class NOrb : Control { }
}

namespace MegaCrit.Sts2.Core.Nodes.Rooms
{
    public partial class CombatUi : Control
    {
        public CombatUi Hand => this;
        public bool IsInCardSelection, InCardPlay;
    }
    public partial class Visuals : Control
    {
        public Control VfxSpawnPosition => this;
        public Control Bounds { get; } = new() { Position = new(-122, -288), Size = new(222, 290) };
        public Visuals()
        {
            AddChild(Bounds);
            var art = new Node2D { Name = "Visuals" };
            art.AddChild(new Node2D { Name = "Puppet" });
            AddChild(art);
        }
    }
    public partial class Actor : Control
    {
        public Visuals Visuals { get; } = new();
        public Control Body => Visuals;
        public Control Hitbox => Visuals.Bounds;
        public Control OrbManager { get; } = new();
        public Control IntentContainer { get; } = new();
        public Vector2 VfxSpawnPosition => default;
        public Actor()
        {
            AddChild(Visuals);
            AddChild(OrbManager);
            var orbs = new Control { Name = "Orbs" };
            OrbManager.AddChild(orbs);
            orbs.Owner = OrbManager;
            orbs.UniqueNameInOwner = true;
            AddChild(IntentContainer);
        }
    }
    public partial class NCombatRoom : Control
    {
        public static NCombatRoom? Instance;
        public CombatRoomMode Mode = CombatRoomMode.ActiveCombat;
        public CombatUi Ui { get; } = new();
        public Control CombatVfxContainer => this;
        public Actor Hero { get; } = new() { Position = new(462, 740) };
        public bool Loading;
        public List<Actor> CreatureNodes { get; } = new();
        public NCombatRoom() { AddChild(Hero); CreatureNodes.Add(Hero); }
        public Actor? GetCreatureNode(Creature body) => Loading ? null : Hero;
        public Actor? GetCreatureNodeIncludingDying(Creature body) => null;
    }
}
