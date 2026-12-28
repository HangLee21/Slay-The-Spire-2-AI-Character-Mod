global using BaseLib.Abstracts;
global using BaseLib.Utils;
global using MegaCrit.Sts2.Core.Models;
global using MegaCrit.Sts2.Core.Entities.Cards;
global using MegaCrit.Sts2.Core.Entities.Creatures;
global using MegaCrit.Sts2.Core.Entities.Players;
global using MegaCrit.Sts2.Core.Entities.Potions;
global using MegaCrit.Sts2.Core.Models.Powers;
global using MegaCrit.Sts2.Core.Commands;
global using MegaCrit.Sts2.Core.Combat;
global using MegaCrit.Sts2.Core.GameActions.Multiplayer;
global using MegaCrit.Sts2.Core.Localization;
global using MegaCrit.Sts2.Core.Localization.DynamicVars;
global using MegaCrit.Sts2.Core.CardSelection;
global using MegaCrit.Sts2.Core.Hooks;
global using MegaCrit.Sts2.Core.HoverTips;
global using MegaCrit.Sts2.Core.Rooms;
global using MegaCrit.Sts2.Core.ValueProps;
global using Liubai;

// 只给正式源码提供用到的输入、输出和回调签名。所有对象均在本进程中新建。
namespace HarmonyLib
{
    public sealed class HarmonyPatch : Attribute
    {
        public HarmonyPatch(Type type, string name, params Type[] parameters) { }
    }
    public sealed class HarmonyPrefix : Attribute;
    public sealed class HarmonyPostfix : Attribute;
    public sealed class HarmonyFinalizer : Attribute;
}

namespace BaseLib.Utils
{
    public enum HookType { Combat }
    public sealed class PoolAttribute : Attribute { public PoolAttribute(Type type) { } }
}

namespace BaseLib.Utils.Attributes
{
    public sealed class CustomIDAttribute : Attribute { public CustomIDAttribute(string name) { } }
}

namespace BaseLib.Abstracts
{
    public abstract partial class CustomSingletonModel : AbstractModel
    {
        protected CustomSingletonModel(HookType kind) { }
        public abstract Task BeforeSideTurnStart(PlayerChoiceContext ctx, CombatSide side, IReadOnlyList<Creature> who, ICombatState combat);
        public abstract bool ShouldClearBlock(Creature who);
        public abstract Task AfterBlockCleared(Creature who);
        public abstract Task AfterEnergyReset(Player player);
        public abstract Task BeforeHandDraw(Player player, PlayerChoiceContext ctx, ICombatState combat);
        public abstract decimal ModifyHandDraw(Player player, decimal count);
        public abstract Task AfterPlayerTurnStart(PlayerChoiceContext ctx, Player player);
        public abstract Task BeforeSideTurnEnd(PlayerChoiceContext ctx, CombatSide side, IEnumerable<Creature> who);
        public abstract Task BeforeFlush(PlayerChoiceContext ctx, Player player);
        public abstract Task AfterFlush(PlayerChoiceContext ctx, Player player, IReadOnlyCollection<CardModel> flushed, IReadOnlyCollection<CardModel> retained);
        public abstract Task AfterCombatEnd(CombatRoom room);
        public abstract CardLocation ModifyCardPlayResultLocation(CardModel card, bool auto, ResourceInfo cost, CardLocation location);
        public virtual bool ShouldPlay(CardModel card, AutoPlayType autoPlayType) => true;
        public abstract int ModifyCardPlayCount(CardModel card, Creature? target, int count);
        public abstract Task AfterModifyingCardPlayCount(CardModel card);
        public abstract Task BeforeCardPlayed(CardPlay play);
        public abstract Task AfterDeath(PlayerChoiceContext c,Creature creature,CardModel? source,bool prevented,float length);
        public abstract Task AfterCardPlayed(PlayerChoiceContext ctx, CardPlay play);
        public abstract Task AfterBlockGained(Creature who, decimal amount, ValueProp props, CardModel? source);
        public abstract Task AfterCardDiscarded(PlayerChoiceContext ctx, CardModel card);
        public abstract Task AfterCardExhausted(PlayerChoiceContext ctx, CardModel card, bool ethereal);
        public abstract Task AfterPowerAmountChanged(PlayerChoiceContext ctx, PowerModel power, decimal amount, Creature? applier, CardModel? source);
        public abstract void ModifyShuffleOrder(Player player, List<CardModel> cards, bool initial);
        public abstract Task AfterShuffle(PlayerChoiceContext ctx, Player player);
        public abstract Task AfterCardChangedPiles(CardModel card, PileType oldPile, AbstractModel? clonedBy);
    }

    public abstract class CustomCardModel(int cost, CardType type, CardRarity rarity, TargetType target)
        : CardModel(cost,type,rarity,target);
}

namespace Liubai
{
    public sealed class LiuBai : CharacterModel;
    public sealed class InkCardPool;
    public sealed class InkPotionPool;
    internal static partial class Art { internal static string Path(string path) => path; }
    public abstract partial class InkPower : PowerModel;
    public abstract class InkRelic : AbstractModel
    {
        public bool IsMelted, HasBeenRemovedFromState;
        public int Flashes;
        internal Seal Display;
        internal void ShowSeal(Seal seal) => Display = seal;
        public void Flash() => ++Flashes;
    }
    public sealed class L01 : InkRelic;
    public sealed class L02 : InkRelic;
    public sealed class L03 : InkRelic;
    public sealed class L04 : InkRelic;
    public sealed class L05 : InkRelic;
    public sealed class L06 : InkRelic;
    public sealed class L07 : InkRelic;
    public sealed class L08 : InkRelic;
    public sealed class L09 : InkRelic;
    public abstract class InkPotion : AbstractModel
    {
        public Player Owner { get; set; } = null!;
        public bool IsMutable = true;
        public abstract PotionRarity Rarity { get; }
        public abstract PotionUsage Usage { get; }
        public abstract TargetType TargetType { get; }
        public virtual IEnumerable<IHoverTip> ExtraHoverTips => [];
        public virtual bool PassesCustomUsabilityCheck => true;
        public LocString SelectionScreenPrompt => new("","");
        protected abstract Task OnUse(PlayerChoiceContext ctx, Creature? target);
        public Task TestUse(PlayerChoiceContext ctx) => OnUse(ctx,Owner.Creature);
    }
}

namespace MegaCrit.Sts2.Core.GameActions.Multiplayer
{
    public class PlayerChoiceContext;
    public sealed class ThrowingPlayerChoiceContext : PlayerChoiceContext;
}

namespace MegaCrit.Sts2.Core.Localization
{
    public sealed record LocString(string Table, string Key)
    {
        public Dictionary<string,int> Inputs = [];
        public static LocString? GetIfExists(string table, string key) => new(table,key);
        public void Add(string name,int value) => Inputs[name] = value;
    }
}

namespace MegaCrit.Sts2.Core.Localization.DynamicVars
{
    public class DynamicVar(string key, decimal initial)
    {
        public string Key => key;
        public decimal BaseValue = initial;
        public void UpgradeValueBy(int n) => BaseValue += n;
    }
    public sealed class DamageVar : DynamicVar { public DamageVar(int n,ValueProp prop) : base("Damage",n) { } }
    public sealed class BlockVar : DynamicVar { public BlockVar(int n,ValueProp prop) : base("Block",n) { } }
    public sealed class Numbers(IEnumerable<DynamicVar> vars) : Dictionary<string,DynamicVar>(vars.ToDictionary(v=>v.Key))
    {
        public DynamicVar Damage => this["Damage"];
        public DynamicVar Block => this["Block"];
    }
}

namespace MegaCrit.Sts2.Core.HoverTips
{
    public interface IHoverTip;
    public sealed record HoverTip(LocString Text) : IHoverTip;
    public static class HoverTipFactory
    {
        public static IHoverTip FromCard<T>(bool upgrade) => new HoverTip(new("cards",typeof(T).Name));
    }
}

namespace MegaCrit.Sts2.Core.CardSelection
{
    public sealed class CardSelectorPrefs(LocString message, int min, int? max=null)
    {
        public readonly LocString Message = message;
        public readonly int Min=min, Max=max??min;
        public bool Cancelable, RequireManualConfirmation;
        public Comparison<CardModel>? Comparison;
    }
}

namespace MegaCrit.Sts2.Core.Entities.Potions
{
    public enum PotionUsage { CombatOnly }
    public enum PotionRarity { Common, Uncommon, Rare }
}

namespace MegaCrit.Sts2.Core.Entities.Powers { }
namespace MegaCrit.Sts2.Core.Models.CardPools { public sealed class TokenCardPool; }
namespace MegaCrit.Sts2.Core.Models.Cards
{
    public sealed class Dazed : CardModel { public Dazed() : base(0,CardType.Status,CardRarity.Token,TargetType.Self) { } }
}
namespace MegaCrit.Sts2.Core.Rooms { public sealed record CombatRoom(ICombatState CombatState); }
namespace MegaCrit.Sts2.Core.ValueProps { public enum ValueProp { Move, Unpowered } }
namespace MegaCrit.Sts2.Core.Hooks
{
    public enum ModifyDamageHookType { Default }
    public static class Hook
    {
        public static bool ShouldPlay(ICombatState combat, CardModel c, out object? blocker, AutoPlayType type)
        {
            blocker=null;
            return !c.HookBlocksAuto;
        }
    }
}

namespace BaseLib.Patches.Content { public class CustomEnumAttribute:Attribute {} }
namespace BaseLib.Patches.Features {
 public static class CustomTargetType {
    public static void RegisterSingleTargetType(TargetType t,Func<Creature?,Player?,bool> accept) {}
 }
}
namespace ClaudeLady {public class LadyClaude {}}
