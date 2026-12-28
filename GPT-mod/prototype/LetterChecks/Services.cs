using MegaCrit.Sts2.Core.GameActions.Multiplayer;

namespace MegaCrit.Sts2.Core.GameActions.Multiplayer
{
    public class BlockingPlayerChoiceContext;
}
namespace MegaCrit.Sts2.Core.CardSelection
{
    public class CardSelectorPrefs(string prompt, int count)
    {
        public const string RemoveSelectionPrompt = "remove", TransformSelectionPrompt = "transform";
        public string Prompt => prompt;
        public int Count => count;
        public bool Cancelable, RequireManualConfirmation;
    }
}
namespace MegaCrit.Sts2.Core.Commands
{
    // 仅提供选牌应答与可观察的命令，业务条件由链接的正式源码决定。
    public static class Probe
    {
        public static List<string> Calls = [];
        public static Func<Task>? DuringHeal;
        public static Func<Task<CardModel[]>> Answer = null!;
        public static CardModel[] Offered = [];
        public static CardSelectorPrefs? Prefs;
        public static Player? Asked;
        public static void Reset()
        {
            Calls.Clear();
            DuringHeal = null;
            Answer = () => throw new Exception("意外弹出选牌");
            Offered = [];
            Prefs = null;
            Asked = null;
        }
    }
    public static class CardSelectCmd
    {
        public static Task<CardModel[]> FromDeckForRemoval(Player player, CardSelectorPrefs prefs)
            => FromDeckGeneric(player, prefs, card => card.IsRemovable);
        public static Task<CardModel[]> FromDeckGeneric(Player player, CardSelectorPrefs prefs, Func<CardModel, bool> filter)
        {
            Probe.Asked = player;
            Probe.Prefs = prefs;
            Probe.Offered = player.Deck.Cards.Where(filter).ToArray();
            return Probe.Answer();
        }
    }
    public static class CardPileCmd
    {
        public static Task RemoveFromDeck(CardModel card)
        {
            Probe.Calls.Add("remove " + card.Code);
            if (card.Pile?.Cards.Remove(card) != true) throw new Exception("牌已离开牌组");
            card.Pile = null;
            return Task.CompletedTask;
        }
    }
    public static class CardCmd
    {
        public static void Upgrade(CardModel card, CardPreviewStyle style)
        {
            Probe.Calls.Add($"upgrade {card.Code} {style}");
            card.IsUpgraded = true;
        }
        public static Task Transform(CardModel card, CardModel replacement)
        {
            Probe.Calls.Add($"transform {card.Code} {replacement.Code}");
            var deck = card.Pile!;
            deck.Cards[deck.Cards.IndexOf(card)] = replacement;
            card.Pile = null;
            replacement.Pile = deck;
            return Task.CompletedTask;
        }
    }
    public static class CreatureCmd
    {
        public static Task LoseMaxHp(BlockingPlayerChoiceContext context, Creature who, int amount, object? source)
        {
            ArgumentNullException.ThrowIfNull(context);
            Probe.Calls.Add($"lose {amount} source={source ?? "null"}");
            who.MaxHp -= amount;
            who.CurrentHp = Math.Min(who.MaxHp, who.CurrentHp);
            return Task.CompletedTask;
        }
        public static async Task Heal(Creature who, int amount, bool playAnim)
        {
            Probe.Calls.Add($"heal {amount} anim={playAnim}");
            if (Probe.DuringHeal != null) await Probe.DuringHeal();
            who.CurrentHp = Math.Min(who.MaxHp, who.CurrentHp + amount);
        }
    }
    public static class RelicCmd
    {
        public static Task Obtain<T>(Player player) where T : InkRelic, new()
        {
            Probe.Calls.Add("obtain " + typeof(T).Name);
            player.Relics.Add(new T { Owner = player });
            return Task.CompletedTask;
        }
    }
}

namespace HarmonyLib
{
    public sealed class HarmonyPatch(Type target, string name) : Attribute
    {
        public Type Target => target;
        public string Name => name;
    }
}
namespace MegaCrit.Sts2.Core.Nodes.CommonUi { }
namespace MegaCrit.Sts2.Core.Nodes.Rooms
{
    public sealed class NEventRoom
    {
        public static NEventRoom? Instance;
        public string? Portrait;
        public void SetPortrait(string texture) => Portrait = texture;
    }
    public class NRestSiteRoom : Godot.Control { public static void Create() { } }
}
namespace MegaCrit.Sts2.Core.Nodes.Screens.GameOverScreen
{
    public class NGameOverScreen : Godot.Control { public static void Create() { } }
}

// 无窗口的节点记录器。只追踪添加了哪些节点、订阅的回调以及显示的文本。
namespace Godot
{
    public record Color(string Hex);
    public record Vector2(int X, int Y);
    public enum VerticalAlignment { Center }
    public static class TextServer { public enum AutowrapMode { WordSmart } }
    public static class Callable { public static Action From(Action action) => action; }
    public class Tween
    {
        public int Seconds;
        public Action? Timeout;
        public void TweenInterval(int seconds) => Seconds = seconds;
        public void TweenCallback(Action callback) => Timeout = callback;
    }
    public class Control
    {
        public enum MouseFilterEnum { Stop, Ignore }
        public enum FocusModeEnum { All, None }
        public enum SizeFlags { ExpandFill, ShrinkCenter }
        public string Name = "";
        public int ZIndex, AnchorLeft, AnchorRight, OffsetLeft, OffsetRight, OffsetTop, OffsetBottom;
        public SizeFlags SizeFlagsHorizontal, SizeFlagsVertical;
        public MouseFilterEnum MouseFilter;
        public FocusModeEnum FocusMode;
        public bool Disposed;
        public event Action? Ready;
        public Tween? Timer;
        public List<Control> Children = [];
        public void AddChild(Control child) { Children.Add(child); child.Ready?.Invoke(); }
        public Tween CreateTween() => Timer = new();
        public void QueueFree() => Disposed = true;
        public void AddThemeStyleboxOverride(string key, StyleBoxFlat style) { }
        public void AddThemeConstantOverride(string key, int n) { }
        public void AddThemeFontSizeOverride(string key, int n) { }
        public void AddThemeColorOverride(string key, Color c) { }
    }
    public class PanelContainer : Control;
    public class HBoxContainer : Control;
    public class StyleBoxFlat
    {
        public Color? BgColor;
        public int CornerRadiusTopLeft, CornerRadiusTopRight, CornerRadiusBottomLeft, CornerRadiusBottomRight;
        public int ContentMarginLeft, ContentMarginRight, ContentMarginTop, ContentMarginBottom;
    }
    public class TextureRect : Control
    {
        public enum ExpandModeEnum { IgnoreSize }
        public enum StretchModeEnum { KeepAspectCentered }
        public ExpandModeEnum ExpandMode;
        public StretchModeEnum StretchMode;
        public Vector2? CustomMinimumSize;
        public string? Texture;
    }
    public class Label : Control
    {
        public string? Text;
        public TextServer.AutowrapMode AutowrapMode;
        public VerticalAlignment VerticalAlignment;
    }
    public class Button : Control
    {
        public string? Text;
        public event Action? Pressed;
        public void Click() => Pressed?.Invoke();
    }
}
