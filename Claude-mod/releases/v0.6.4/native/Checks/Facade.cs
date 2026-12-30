// Small test-only stand-ins for commands used by the shipped source.
// They never load the game, its saves, Godot or BaseLib.
global using BaseLib.Abstracts;
global using BaseLib.Utils;
global using ClaudeLady;
global using MegaCrit.Sts2.Core.Entities.Powers;
global using MegaCrit.Sts2.Core.Models;
global using MegaCrit.Sts2.Core.Commands;
global using MegaCrit.Sts2.Core.Entities.Cards;
global using MegaCrit.Sts2.Core.GameActions.Multiplayer;
global using MegaCrit.Sts2.Core.ValueProps;
global using MegaCrit.Sts2.Core.HoverTips;
global using MegaCrit.Sts2.Core.Localization.DynamicVars;
global using MegaCrit.Sts2.Core.Combat;
global using MegaCrit.Sts2.Core.Rooms;
global using MegaCrit.Sts2.Core.Entities.Creatures;
global using MegaCrit.Sts2.Core.Entities.Players;
global using MegaCrit.Sts2.Core.Entities.Relics;
global using MegaCrit.Sts2.Core.Entities.Potions;
global using MegaCrit.Sts2.Core.Models.Powers;

namespace ClaudeLady
{
    public class LadyClaude : CharacterModel
    {
        public float CastAnimDelay => .18f;
        public float AttackAnimDelay => .19f;
    }
    public class LadyPower : PowerModel;
    public class LadyPotionPool;
    public class LadyCardPool;
    public class LadyRelicPool;
    internal static class LadyCue
    {
        public static Action<LadyCard,string,bool>? Trace;
        public static int Songs;
        public static List<(Player who,string code,int kind)> Pulses=new();
        public static void Flash(Player p,string code,int kind=0)=>Pulses.Add((p,code,kind));
        public static void Clear(Player p) { }
        public static List<(Creature foe, Creature hero, bool debuff)> Recalls = new();
        public static void Recall(Creature foe,Creature hero,bool debuff) => Recalls.Add((foe,hero,debuff));
        public static void Song(Player p) => Songs++;
        public static void Prepare(LadyCard card,string clip,bool due, Creature? recipient=null) => Trace?.Invoke(card,clip,due);
        public static void SetDial(Player player, int ticks, bool onTime) => player.Display = ticks;
    }
    internal static class Glossary { internal static IHoverTip Explain(string name) => new Tip(); }
    internal static class Art { internal static string Path(string path) => path; }
}

namespace BaseLib.Utils
{
    public enum HookType { Combat }
    public sealed class PoolAttribute : Attribute { public PoolAttribute(Type type) { } }
}
namespace BaseLib.Utils.Attributes
{
    public sealed class CustomIDAttribute : Attribute { public CustomIDAttribute(string id) { } }
}

namespace MegaCrit.Sts2.Core.HoverTips
{
    public interface IHoverTip;
    public class Tip : IHoverTip;
    public static class HoverTipFactory { public static IHoverTip FromPower<T>() => new Tip(); }
}

namespace MegaCrit.Sts2.Core.Localization.DynamicVars
{
    public class DynamicVar(string key, decimal amount)
    {
        public string Key => key;
        public decimal BaseValue = amount;
        public void UpgradeValueBy(int amount) => BaseValue += amount;
    }
    public class DamageVar(string key, decimal amount, ValueProp _) : DynamicVar(key, amount)
    { public ValueProp Props => _; }
    public class BlockVar(string key, decimal amount, ValueProp _) : DynamicVar(key, amount)
    { public ValueProp Props => _; }
}

namespace MegaCrit.Sts2.Core.Entities.Cards
{
    public enum CardType { Attack, Skill, Power, Status }
    public enum CardRarity { Basic, Common, Uncommon, Rare, Ancient, Token }
    public enum CardKeyword { Exhaust, Retain }
    public enum CardTag { Strike, Defend }
    public enum TargetType { AnyEnemy, AllEnemies, Self, AnyAlly }
    public interface ITomeCard { CharacterModel TomeCharacter { get; } }
    public interface ITranscendenceCard { CardModel GetTranscendenceTransformedCard(); }
    public enum CardMultiplayerConstraint { None, MultiplayerOnly }
    public enum PileType { Hand, Draw, Discard, Exhaust, Play }
    public sealed class CardPile(PileType type)
    {
        public const int MaxCardsInHand = 10;
        public PileType Type => type;
        private readonly List<CardModel> cards = [];
        public IReadOnlyList<CardModel> Cards => cards;
        public void Add(CardModel c) { c.Pile?.cards.Remove(c); cards.Add(c); c.Pile = this; }
        public void Remove(CardModel c) { if (cards.Remove(c)) c.Pile = null; }
        public void Clear() { foreach (var c in cards) c.Pile=null; cards.Clear(); }
    }
    public sealed class Cost(int amount)
    {
        public int Value = amount;
        public void UpgradeBy(int delta) => Value += delta;
    }
    public sealed record CardPlay(CustomCardModel Card, Creature? Target, bool IsAutoPlay = false, bool IsFirstInSeries = true)
    {
        public Player Player => Card.Owner;
    }
}

namespace MegaCrit.Sts2.Core.Entities.Potions
{
    public enum PotionRarity { Common, Uncommon }
    public enum PotionUsage { CombatOnly }
}
namespace MegaCrit.Sts2.Core.Entities.Relics { public enum RelicRarity { Starter, Ancient, Common, Uncommon } }
namespace MegaCrit.Sts2.Core.Entities.Powers
{
    public enum PowerType { Buff, Debuff }
    public enum PowerInstanceType { None, Instanced, InstancedPerApplier }
}
namespace MegaCrit.Sts2.Core.Hooks { public enum ModifyDamageHookType { All } }
namespace HarmonyLib
{
    public sealed class HarmonyPrefix : Attribute;
    public sealed class HarmonyPostfix : Attribute;
    public sealed class HarmonyPatch : Attribute
    {
        public HarmonyPatch(Type type, string methodName) { }
        public HarmonyPatch(Type type, string methodName, Type[] arguments) { }
    }
}
namespace MegaCrit.Sts2.Core.ValueProps
{
    public enum ValueProp { Move, Unpowered }
    public static class ValuePropExtensions
    {
        public static bool IsPoweredAttack(this ValueProp p)=>p==ValueProp.Move;
    }
}
namespace MegaCrit.Sts2.Core.GameActions.Multiplayer { public class PlayerChoiceContext; }
namespace MegaCrit.Sts2.Core.Models
{
    public abstract class AbstractModel { public bool IsMutable = true; }
    public abstract class CardModel : AbstractModel
    {
        public Player Owner = null!;
        public CardPile? Pile;
        public bool IsUpgraded;
        public virtual CardMultiplayerConstraint MultiplayerConstraint => CardMultiplayerConstraint.None;
        public virtual bool CanBeGeneratedInCombat => true;
        public virtual bool CanBeGeneratedByModifiers => true;
    }
    public class PowerModel : AbstractModel
    {
        public Creature Owner = null!;
        public virtual PowerType Type => PowerType.Buff;
        public virtual PowerInstanceType InstanceType => PowerInstanceType.None;
        public Type Id => GetType();
        public Creature? Applier;
        public int Amount => Owner.Powers.GetValueOrDefault(Id);
        public PowerModel ToMutable() => (PowerModel)Activator.CreateInstance(Id)!;
        public PowerType GetTypeForAmount(decimal delta)
        {
            if (delta < 0 && this is StrengthPower or DexterityPower) return PowerType.Debuff;
            return delta < 0 && Type == PowerType.Debuff ? PowerType.Buff : Type;
        }
        public virtual Task AfterSideTurnEnd(PlayerChoiceContext ctx, CombatSide side, IEnumerable<Creature> players) =>
            Task.CompletedTask;
    }
    public abstract class RelicModel
    {
        public bool IsMelted, HasBeenRemovedFromState;
        public void Flash() => Flashes++;
        public int Flashes;
        public virtual RelicModel GetUpgradeReplacement() => throw new NotSupportedException();
    }
    public class CharacterModel;
    public static class ModelDb
    {
        public static void Init(Type[] types) { }
        public static T GetById<T>(Type id) => (T)Activator.CreateInstance(id)!;
        public static T Relic<T>() where T : new() => new();
        public static T Card<T>() where T : new() => new();
        public static T Character<T>() where T : new() => new();
    }
}
namespace MegaCrit.Sts2.Core.Models.CardPools { public class TokenCardPool; }
namespace Liubai { public sealed class LiuBai : CharacterModel; }
namespace MegaCrit.Sts2.Core.Models.Powers
{
    public sealed class StrengthPower : PowerModel;
    public sealed class DexterityPower : PowerModel;
    public sealed class WeakPower : PowerModel { public override PowerType Type => PowerType.Debuff; }
    public sealed class VulnerablePower : PowerModel { public override PowerType Type => PowerType.Debuff; }
}
namespace MegaCrit.Sts2.Core.Rooms { public record CombatRoom(ICombatState CombatState); }
namespace MegaCrit.Sts2.Core.Combat
{
    public enum CombatSide { Player, Enemy }
    public class ICombatState
    {
        public T CreateCard<T>(Player player) where T:CardModel,new() => new() { Owner=player };
        public List<Player> Players = [];
        public List<Creature> Enemies = [];
        public List<Creature> HittableEnemies => Enemies.Where(e => e.IsHittable).ToList();
    }
    public class CombatManager
    {
        public static CombatManager Instance { get; } = new();
        public ICombatState State = null!;
        public bool IsOverOrEnding => State.HittableEnemies.Count == 0;
    }
}
namespace MegaCrit.Sts2.Core.Entities.Players
{
    public class PlayerCombatState
    {
        public readonly CardPile Hand = new(PileType.Hand);
        public readonly CardPile DrawPile = new(PileType.Draw);
        public readonly CardPile DiscardPile = new(PileType.Discard);
        public readonly CardPile ExhaustPile = new(PileType.Exhaust);
        public readonly CardPile PlayPile = new(PileType.Play);
    }
    public class Player
    {
        public PlayerCombatState? PlayerCombatState = new();
        public Creature Creature = null!;
        public object Character = new LadyClaude();
        public List<RelicModel> Relics = [];
        public int Energy = 3, Display;
        public int Hand
        {
            get => PlayerCombatState!.Hand.Cards.Count;
            set
            {
                var h=PlayerCombatState!.Hand;
                h.Clear();
                for(int i=0; i<value; ++i) h.Add(new B01 {Owner=this});
            }
        }
    }
}
namespace MegaCrit.Sts2.Core.Entities.Creatures
{
    public record struct DamageTargetData(Creature target)
    {
        public string? hitVfx;
        public bool playVfxOnCreatureCenter;
    }
    public class Creature
    {
        public ICombatState? CombatState;
        public Player? Player;
        public int CurrentHp = 70, Block;
        public bool IsAlive => CurrentHp > 0;
        public bool IsHittable => IsAlive;
        public bool CanReceivePowers => IsAlive;
        public Dictionary<Type, int> Powers = [];
        public int GetPowerAmount<T>() => Powers.GetValueOrDefault(typeof(T));
        public bool IsEnemy => Player == null;
        internal readonly List<AuraR13> RedMarks = [];
        public IEnumerable<T> GetPowerInstances<T>() where T:PowerModel => RedMarks.OfType<T>();
        public T? GetPower<T>() where T:PowerModel,new() => typeof(T)==typeof(AuraR13)
            ? GetPowerInstances<T>().FirstOrDefault() : GetPowerAmount<T>()>0?new T {Owner=this}:null;
        public void Take(int amount)
        {
            int blocked = Math.Min(Block, amount);
            Block -= blocked;
            CurrentHp = Math.Max(0, CurrentHp - amount + blocked);
        }
    }
}
namespace BaseLib.Abstracts
{
    public abstract class CustomSingletonModel
    {
        protected CustomSingletonModel(HookType hooks) { }
        public abstract Task BeforeSideTurnStart(PlayerChoiceContext c, CombatSide side, IReadOnlyList<Creature> who, ICombatState state);
        public abstract Task AfterCardChangedPiles(CardModel card, PileType oldPileType, AbstractModel? clonedBy);
        public abstract Task BeforeCardPlayed(CardPlay play);
        public abstract Task AfterCardPlayed(PlayerChoiceContext c, CardPlay play);
        public abstract Task AfterEnergyReset(Player p);
        public abstract decimal ModifyHandDraw(Player p, decimal count);
        public abstract Task AfterPlayerTurnStart(PlayerChoiceContext c, Player p);
        public abstract Task BeforeSideTurnEnd(PlayerChoiceContext c, CombatSide side, IEnumerable<Creature> who);
        public abstract Task AfterCombatEnd(CombatRoom room);
        public abstract Task BeforeHandDraw(Player p, PlayerChoiceContext ctx, ICombatState combat);
        public abstract Task AfterDeath(PlayerChoiceContext ctx, Creature c, CardModel? source, bool saved, float length);
    }

    public abstract class CustomCardModel(int cost, CardType type, CardRarity rarity, TargetType target) : CardModel
    {
        public ICombatState? CombatState => Owner.Creature.CombatState;
        public CardType Type => type;
        public virtual TargetType TargetType => target;
        public virtual bool IsAllowedInBlitz => true;
        protected virtual bool IsPlayable => true;
        public bool PlayableForTest => IsPlayable;
        public CardRarity Rarity => rarity;
        public Cost EnergyCost = new(cost);
        private Dictionary<string, DynamicVar>? vars;
        public Dictionary<string, DynamicVar> DynamicVars => vars ??= CanonicalVars.ToDictionary(v => v.Key);
        public abstract string CustomPortraitPath { get; }
        public abstract string PortraitPath { get; }
        public abstract string BetaPortraitPath { get; }
        protected abstract string PortraitPngPath { get; }
        public abstract IEnumerable<string> AllPortraitPaths { get; }
        public abstract bool GainsBlock { get; }
        public abstract IEnumerable<CardKeyword> CanonicalKeywords { get; }
        private readonly HashSet<CardKeyword> extraKeywords=[];
        protected void AddKeyword(CardKeyword keyword) => extraKeywords.Add(keyword);
        public IEnumerable<CardKeyword> Keywords => CanonicalKeywords.Concat(extraKeywords);
        protected abstract HashSet<CardTag> CanonicalTags { get; }
        protected abstract IEnumerable<DynamicVar> CanonicalVars { get; }
        protected abstract IEnumerable<IHoverTip> ExtraHoverTips { get; }
        protected abstract void OnUpgrade();
        protected abstract Task OnPlay(PlayerChoiceContext c, CardPlay play);
        public void Upgrade() { if(!IsUpgraded){OnUpgrade();IsUpgraded=true;} }
        public Task Play(PlayerChoiceContext c, CardPlay play) => OnPlay(c, play);
    }

    public abstract class CustomRelicModel : RelicModel
    {
        public abstract RelicRarity Rarity { get; }
        public abstract string PackedIconPath { get; }
        protected abstract string PackedIconOutlinePath { get; }
        protected abstract string BigIconPath { get; }
        public abstract bool ShowCounter { get; }
        public abstract int DisplayAmount { get; }
        public bool IsMutable => true;
        protected void InvokeDisplayAmountChanged() { }
        protected abstract IEnumerable<IHoverTip> ExtraHoverTips { get; }
    }
    public abstract class CustomPotionModel
    {
        public Player Owner = null!;
        public abstract string CustomPackedImagePath { get; }
        public abstract string CustomPackedOutlinePath { get; }
        public abstract string CustomLargeImagePath { get; }
        public abstract PotionRarity Rarity { get; }
        public abstract PotionUsage Usage { get; }
        public abstract TargetType TargetType { get; }
        public virtual IEnumerable<IHoverTip> ExtraHoverTips => [];
        protected abstract Task OnUse(PlayerChoiceContext c, Creature? target);
        public Task Drink(PlayerChoiceContext c) => OnUse(c, Owner.Creature);
    }
}
namespace BaseLib.Patches.Content { public sealed class CustomEnumAttribute : Attribute; }
namespace BaseLib.Patches.Features
{
    public static class CustomTargetType
    {
        public static readonly Dictionary<TargetType,Func<Creature,Player,bool>> Filters = [];
        public static void RegisterSingleTargetType(TargetType key, Func<Creature,Player,bool> filter) =>
            Filters.Add(key,filter);
    }
}
