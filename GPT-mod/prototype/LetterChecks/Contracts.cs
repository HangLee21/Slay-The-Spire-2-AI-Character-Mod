global using System.Text.Json;
global using BaseLib.Abstracts;
global using Liubai;
global using MegaCrit.Sts2.Core.CardSelection;
global using MegaCrit.Sts2.Core.Commands;
global using MegaCrit.Sts2.Core.Context;
global using MegaCrit.Sts2.Core.Entities.Cards;
global using MegaCrit.Sts2.Core.Entities.Players;
global using MegaCrit.Sts2.Core.Entities.Relics;
global using MegaCrit.Sts2.Core.Events;
global using MegaCrit.Sts2.Core.HoverTips;
global using MegaCrit.Sts2.Core.Localization;
global using MegaCrit.Sts2.Core.Models;
global using MegaCrit.Sts2.Core.Models.Acts;
global using MegaCrit.Sts2.Core.Nodes.Rooms;
global using MegaCrit.Sts2.Core.Nodes.Screens.GameOverScreen;
global using MegaCrit.Sts2.Core.Rooms;
global using MegaCrit.Sts2.Core.Runs;
global using MegaCrit.Sts2.Core.Runs.History;
global using MegaCrit.Sts2.Core.Saves.Runs;

namespace MegaCrit.Sts2.Core.Localization
{
    public record LocString(string Table, string Key)
    {
        public static string Locale = "zhs";
        private static readonly Dictionary<string, JsonElement> Tables = [];
        public static JsonElement Data(string id)
        {
            if (!Tables.TryGetValue(id, out var data))
            {
                using var stream = typeof(LocString).Assembly.GetManifestResourceStream(id)
                    ?? throw new InvalidDataException(id);
                Tables[id] = data = JsonSerializer.Deserialize<JsonElement>(stream);
            }
            return data;
        }
        public string GetFormattedText() => Data(Locale + "." + Table).GetProperty(Key).GetString()!;
    }
}

namespace MegaCrit.Sts2.Core.Models
{
    public record Id(string Entry);
    public class ActModel;
    public class CardModel
    {
        public Deck? Pile;
        public bool IsUpgraded;
        public bool IsRemovable = true;
        public bool IsTransformable = true;
        public object? Enchantment;
        public HashSet<CardKeyword> Keywords = [];
        public string Code => GetType().Name + (IsUpgraded ? "+" : "");
    }
    public static class ModelDb
    {
        public static T Card<T>() where T : CardModel, new() => new();
        public static T Act<T>() where T : ActModel, new() => new();
    }
}
namespace MegaCrit.Sts2.Core.Models.Acts
{
    public class Overgrowth : ActModel;
    public class Underdocks : ActModel;
}
namespace MegaCrit.Sts2.Core.Entities.Cards
{
    public enum CardKeyword { Eternal }
    public enum CardPreviewStyle { None }
}
namespace MegaCrit.Sts2.Core.Entities.Players
{
    public sealed class Deck
    {
        public List<CardModel> Cards = [];
        public void Add(CardModel card) { card.Pile = this; Cards.Add(card); }
    }
    public sealed class Creature
    {
        public int MaxHp = 72, CurrentHp = 60;
        public bool IsDead => CurrentHp <= 0;
    }
    public class Player
    {
        public object Character = new LiuBai();
        public RunState RunState = new();
        public int NetId = 42;
        public Deck Deck = new();
        public Creature Creature = new();
        public List<InkRelic> Relics = [];
        public T? GetRelic<T>() where T : InkRelic => Relics.OfType<T>().FirstOrDefault();
    }
}
namespace MegaCrit.Sts2.Core.Runs
{
    public interface IRunState
    {
        List<Player> Players { get; }
        int CurrentActIndex { get; }
        int ActFloor { get; }
        ActModel Act { get; }
        bool NativeAllowed { get; }
    }
    public class RunState : IRunState
    {
        public List<Player> Players { get; } = [];
        public int CurrentActIndex { get; set; }
        public int ActFloor { get; set; } = 7;
        public ActModel Act { get; set; } = new Overgrowth();
        public bool NativeAllowed { get; set; } = true;
        public AbstractRoom? CurrentRoom;
        public HistoryPage? CurrentMapPointHistoryEntry = new();
        public CardModel CreateCard(CardModel template, Player player)
        {
            if (!Players.Contains(player)) throw new Exception("新牌的持有人不在本局中");
            return (CardModel)Activator.CreateInstance(template.GetType())!;
        }
    }
    public class RunManager
    {
        public static RunManager Instance = new();
        public bool IsAbandoned;
    }
}
namespace MegaCrit.Sts2.Core.Runs.History
{
    public class EventOptionHistoryEntry { public required LocString Title; }
    public class HistoryPage
    {
        public int? NetId;
        public List<EventOptionHistoryEntry> EventChoices = [];
        public HistoryPage GetEntry(int id) { NetId = id; return this; }
    }
}
namespace MegaCrit.Sts2.Core.Rooms
{
    public class AbstractRoom { public bool IsVictoryRoom; }
    public class RestSiteRoom : AbstractRoom;
}
namespace MegaCrit.Sts2.Core.Context
{
    public static class LocalContext
    {
        public static Player? Local;
        public static bool IsMe(Player owner) => ReferenceEquals(Local, owner);
        public static Player? GetMe(IRunState state) => state.Players.Find(IsMe);
    }
}
namespace MegaCrit.Sts2.Core.Entities.Relics
{
    public enum RelicRarity { Event }
    public enum RelicStatus { Normal, Disabled }
}
namespace MegaCrit.Sts2.Core.Saves.Runs
{
    public sealed class SavedPropertyAttribute : Attribute;
}
namespace MegaCrit.Sts2.Core.HoverTips
{
    public interface IHoverTip { Type Target { get; } }
    public record Tip(Type Target) : IHoverTip;
    public static class HoverTipFactory
    {
        public static IHoverTip FromCard<T>() where T : CardModel => new Tip(typeof(T));
        public static IHoverTip FromRelic<T>() where T : InkRelic => new Tip(typeof(T));
    }
}

namespace Liubai
{
    public class LiuBai;
    public class B01 : CardModel;
    public class B02 : CardModel;
    public class B03 : CardModel;
    public class B04 : CardModel;
    public class C01 : CardModel;
    public class InkRelicPool;
    public class PoolAttribute(Type pool) : Attribute { public Type Pool => pool; }
    public abstract class InkRelic
    {
        public Id Id => new("LIUBAI-" + GetType().Name);
        public Player Owner = null!;
        public int Flashes;
        public RelicStatus Status;
        public void Flash() => Flashes++;
        public abstract RelicRarity Rarity { get; }
        public abstract bool IsAllowedInShops { get; }
        public abstract bool IsAllowedAtNeow(Player player);
        public abstract bool IsUsedUp { get; }
        public abstract Task AfterRoomEntered(AbstractRoom room);
    }
    public static class Art { public static string Texture(string path) => path; }
}
namespace MegaCrit.Sts2.Core.Events
{
    // 保存按钮回调和自动写入标志。原生历史写入不在本项目内执行。
    public class EventOption(CustomEventModel model, Func<Task>? use, string key, params IHoverTip[] tips)
    {
        public CustomEventModel Model => model;
        public bool Locked => use is null;
        public string Key => key;
        public Type[] Hints => tips.Select(x => x.Target).ToArray();
        public bool Automatic = true, WasChosen;
        public int Cost;
        public EventOption ThatWontSaveToChoiceHistory() { Automatic = false; return this; }
        public EventOption ThatDecreasesMaxHp(int cost) { Cost = cost; return this; }
        public Task Use()
        {
            if (use is null || WasChosen) throw new InvalidOperationException(Key);
            WasChosen = true;
            return use();
        }
    }
}
namespace BaseLib.Abstracts
{
    public abstract class CustomEventModel
    {
        public Player? Owner;
        public Id Id => new("LIUBAI-AFTER_THE_SPIRE");
        public bool Finished;
        public LocString? Page;
        public IReadOnlyList<EventOption> Choices = [];
        public abstract ActModel[] Acts { get; }
        public abstract string CustomInitialPortraitPath { get; }
        public virtual bool IsAllowed(IRunState state) => state.NativeAllowed;
        protected abstract IReadOnlyList<EventOption> GenerateInitialOptions();
        protected IReadOnlyList<EventOption> GenerateInitialOptionsWrapper() => GenerateInitialOptions();
        protected LocString L10NLookup(string key) => new("events", key);
        protected LocString PageDescription(string page) => L10NLookup($"{Id.Entry}.pages.{page}.description");
        protected LocString InitialDescription => PageDescription("INITIAL");
        protected EventOption LockedOption(string id, string page) =>
            new(this, null, $"{Id.Entry}.pages.{page}.options.{id}");
        protected void SetEventState(LocString page, IReadOnlyList<EventOption> choices)
            => (Page, Choices) = (page, choices);
        protected void SetEventFinished(LocString page) => (Finished, Page) = (true, page);
        public void Open() => SetEventState(InitialDescription, GenerateInitialOptionsWrapper());
    }
}
