namespace MegaCrit.Sts2.Core.Entities.Cards
{
    public enum CardKeyword { Retain, Exhaust, Ethereal, Unplayable }
    public enum CardTag { Strike, Defend }
    public enum CardRarity { Basic, Common, Uncommon, Rare, Ancient, Token }
    public enum CardMultiplayerConstraint { None, MultiplayerOnly }
    public enum CardType { Attack, Skill, Power, Status }
    public enum TargetType { AnyEnemy, AllEnemies, RandomEnemy, Self, AnyAlly }
    public enum CardPilePosition { Top, Bottom, Random }
    public enum PileType { None, Hand, Draw, Discard, Exhaust }
    public enum AutoPlayType { None, Default, SlyDiscard }
    public enum CostModifiers { None }
    [Flags]
    public enum UnplayableReason { None=0, EnergyCostTooHigh=1, StarCostTooHigh=2, BlockedByHook=4, Restricted=8 }
    public readonly record struct CardLocation(PileType Pile);
    public readonly record struct ResourceInfo(int EnergyValue, int EnergySpent);
    public sealed record CardPlay(CardModel Card, Creature? Target, ResourceInfo Resources,
        bool IsAutoPlay=false, bool IsFirstInSeries=true)
    {
        public Player Player => Card.Owner;
    }
    public sealed class TestCost(int initial, bool isX)
    {
        private int _base=initial, _adjust;
        private bool _free;
        public bool CostsX => isX;
        public int GetWithModifiers(CostModifiers mods) => _base;
        public int GetResolved() => _free?0:Math.Max(0,_base+_adjust);
        public void UpgradeBy(int delta) => _base+=delta;
        public void AddThisTurn(int delta,bool reduceOnly) => _adjust+=reduceOnly ? Math.Min(0,delta) : delta;
        public void ResetTurn() => _adjust=0;
        public void Free() => _free=true;
    }
    public sealed class CardPile(PileType type)
    {
        public const int MaxCardsInHand=10;
        public PileType Type => type;
        public List<CardModel> Cards=[];
        public bool IsEmpty => Cards.Count==0;
        public static CardPile? Get(PileType id,Player p) => id switch {
            PileType.Hand=>p.PlayerCombatState?.Hand, PileType.Discard=>p.PlayerCombatState?.DiscardPile,
            PileType.Draw=>p.PlayerCombatState?.DrawPile, PileType.Exhaust=>p.PlayerCombatState?.ExhaustPile,
            _=>null
        };
        public static void Put(CardModel card, CardPile? dest, bool top=false)
        {
            card.Pile?.Cards.Remove(card);
            card.Pile=dest;
            if (dest!=null) dest.Cards.Insert(top?0:dest.Cards.Count,card);
        }
    }
    public interface ITranscendenceCard { CardModel GetTranscendenceTransformedCard(); }
    public interface ITomeCard { CharacterModel TomeCharacter { get; } }
}

namespace MegaCrit.Sts2.Core.Models
{
    public abstract class AbstractModel { public ModelId Id => new("LIUBAI-"+GetType().Name); }
    public readonly record struct ModelId(string Entry);
    public abstract class CharacterModel;
    public static class ModelDb
    {
        public static void Init() { }
        public static T Card<T>() where T:CardModel,new() => new();
        public static T Character<T>() where T:CharacterModel,new() => new();
    }
    public class PowerModel : AbstractModel
    {
        private Numbers? _powerVars;
        protected virtual IEnumerable<DynamicVar> CanonicalVars => [];
        public Numbers DynamicVars => _powerVars??=new(CanonicalVars);
        public Creature Owner = null!;
        public int Amount;
    }
    public class CardModel(int initial, CardType type, CardRarity rarity, TargetType target) : AbstractModel
    {
        public CardType Type => type;
        public CardRarity Rarity => rarity;
        public virtual TargetType TargetType => target;
        public virtual bool IsAllowedInBlitz => true;
        public Player Owner = null!;
        public bool IsMutable=true;
        public object? RunState => Owner;
        public bool IsInCombat => IsMutable && Pile!=null && Owner?.PlayerCombatState!=null;
        public ICombatState? CombatState => Owner?.Creature.CombatState;
        public CardPile? Pile;
        public CardModel? CloneOf;
        public bool IsUpgraded, HasStarCostX, SingleTurnRetain, HasBeenRemovedFromState, HookBlocksAuto;
        public bool ShouldRetainThisTurn => SingleTurnRetain || Keywords.Contains(CardKeyword.Retain);
        public int PaidX;
        public int ResolveEnergyXValue() => PaidX;
        private TestCost? _cost;
        private Numbers? _vars;
        private HashSet<CardKeyword>? _keywords;
        public TestCost EnergyCost => _cost??=new(initial,HasEnergyCostX);
        public Numbers DynamicVars => _vars??=new(CanonicalVars);
        public HashSet<CardKeyword> Keywords => _keywords??=[..CanonicalKeywords];
        public HashSet<CardTag> Tags => CanonicalTags;
        public LocString TitleLocString => new("cards",Id.Entry);
        public virtual string CustomPortraitPath => "";
        public virtual string PortraitPath => "";
        public virtual string BetaPortraitPath => "";
        protected virtual string PortraitPngPath => "";
        public virtual IEnumerable<string> AllPortraitPaths => [];
        public virtual CardMultiplayerConstraint MultiplayerConstraint => CardMultiplayerConstraint.None;
        protected virtual bool HasEnergyCostX => false;
        public virtual bool GainsBlock => false;
        public virtual IEnumerable<CardKeyword> CanonicalKeywords => [];
        protected virtual HashSet<CardTag> CanonicalTags => [];
        protected virtual bool IsPlayable => true;
        protected virtual IEnumerable<DynamicVar> CanonicalVars => [];
        protected virtual void OnUpgrade() { }
        protected virtual Task OnPlay(PlayerChoiceContext ctx,CardPlay play) => Task.CompletedTask;
        public void RemoveKeyword(CardKeyword keyword) => Keywords.Remove(keyword);
        public void AddKeyword(CardKeyword keyword) => Keywords.Add(keyword);
        public void SetToFreeThisCombat() => EnergyCost.Free();
        public void TestUpgrade() { if (!IsUpgraded) { IsUpgraded=true; OnUpgrade(); } }
        public Task TestPlay(PlayerChoiceContext ctx,CardPlay play) => OnPlay(ctx,play);
        public bool CanPlay(out UnplayableReason reason, out object? other)
        {
            other=null;
            reason=IsPlayable && !Keywords.Contains(CardKeyword.Unplayable)
                ? UnplayableReason.None : UnplayableReason.Restricted;
            if (EnergyCost.GetResolved()>Owner?.PlayerCombatState?.Energy) reason|=UnplayableReason.EnergyCostTooHigh;
            if (TargetType==TargetType.AnyAlly && CombatState?.Players.Any(p=>p!=Owner && p.Creature.IsAlive)!=true)
                reason|=UnplayableReason.Restricted;
            return reason==UnplayableReason.None;
        }
        public CardModel CreateClone()
        {
            var copy=GetType()==typeof(CardModel) ? new CardModel(initial,Type,Rarity,TargetType)
                : (CardModel)Activator.CreateInstance(GetType())!;
            copy.Owner=Owner;
            copy.CloneOf=CloneOf??this;
            if (IsUpgraded) copy.TestUpgrade();
            foreach (var v in DynamicVars) copy.DynamicVars[v.Key].BaseValue=v.Value.BaseValue;
            copy.Keywords.UnionWith(Keywords);
            Bridge.Copied(this,copy);
            return copy;
        }
    }
}

namespace MegaCrit.Sts2.Core.Models.Powers
{
    public sealed class StrengthPower : PowerModel;
    public sealed class DexterityPower : PowerModel;
    public sealed class VulnerablePower : PowerModel;
    public sealed class WeakPower : PowerModel;
    public sealed class DarkShacklesPower : PowerModel;
}

namespace MegaCrit.Sts2.Core.Combat
{
    public enum CombatSide { Player, Enemy }
    public sealed class CombatManager
    {
        public static CombatManager Instance { get; } = new();
        public bool IsOverOrEnding;
    }
    public interface ICombatState
    {
        CombatSide CurrentSide { get; }
        List<Player> Players { get; }
        List<Creature> Enemies { get; }
        IReadOnlyList<Creature> HittableEnemies { get; }
        T CreateCard<T>(Player p) where T:CardModel,new();
    }
}

namespace MegaCrit.Sts2.Core.Entities.Players
{
    public enum PlayerTurnPhase { AutoPrePlay, Play, End }
    public sealed class PlayerCombatState
    {
        public PlayerTurnPhase Phase=PlayerTurnPhase.Play;
        public int Energy=3;
        public CardPile Hand=new(PileType.Hand), DrawPile=new(PileType.Draw),
            DiscardPile=new(PileType.Discard), ExhaustPile=new(PileType.Exhaust);
        public IEnumerable<CardPile> Piles => [Hand,DrawPile,DiscardPile,ExhaustPile];
    }
    public sealed class Player
    {
        public object Character=new LiuBai();
        public Creature Creature { get; }
        public PlayerCombatState? PlayerCombatState=new();
        public PlayerCombatState State => PlayerCombatState!;
        public bool ForbidDraw, EndRequested;
        public readonly List<InkRelic> Relics=[];
        public Player(ICombatState combat) { Creature=new Creature(combat) { Player=this }; }
        public T? GetRelic<T>() where T:InkRelic => Relics.OfType<T>().FirstOrDefault();
        public T Give<T>() where T:InkRelic,new()
        {
            var instance=new T();
            Relics.Add(instance);
            return instance;
        }
        public T Card<T>(PileType pile=PileType.None,bool plus=false) where T:CardModel,new()
        {
            var result=new T { Owner=this };
            if (plus) result.TestUpgrade();
            CardPile.Put(result,CardPile.Get(pile,this));
            return result;
        }
    }
}

namespace MegaCrit.Sts2.Core.Entities.Creatures
{
    public sealed record DamageTargetData(Creature target);
    public sealed partial record DamageResult(Creature Target,int TotalDamage=0) {public Creature Receiver=>Target;}
    public sealed class Creature(ICombatState combat)
    {
        public Player? Player, PetOwner;
        public ICombatState? CombatState=combat;
        public int CurrentHp=500, Artifacts;
        private int _block;
        public event Action<int,int>? BlockChanged;
        public int Watchers => BlockChanged?.GetInvocationList().Length ?? 0;
        public int Block
        {
            get => _block;
            set { int was=_block; _block=value; if (value!=was) BlockChanged?.Invoke(was,value); }
        }
        public bool IsEnemy, Untargetable;
        public bool IsAlive => CurrentHp>0;
        public bool IsHittable => IsAlive && !Untargetable;
        public bool CanReceivePowers=true;
        public Dictionary<Type,PowerModel> Powers=[];
        public T? GetPower<T>() where T:PowerModel => Powers.GetValueOrDefault(typeof(T)) as T;
        public int GetPowerAmount<T>() where T:PowerModel => GetPower<T>()?.Amount??0;
        public bool HasPower<T>() where T:PowerModel => GetPowerAmount<T>()!=0;
    }
}
