// Minimal stand-ins to exercise the production Dawn.cs without booting Godot or Steam.
// The real target API is separately checked by compiling the trial against the game's assemblies.
global using Liubai;
global using BaseLib.Patches.Features;
namespace BaseLib.Patches.Content { public class CustomEnumAttribute:Attribute {} }
namespace BaseLib.Patches.Features {
    public static class CustomTargetType {
        public static int Calls;
        public static void RegisterSingleTargetType(TargetType t,Func<Creature?,Player?,bool> accept) => Calls++;
    }
}
namespace BaseLib.Utils.Attributes {
    public class PoolAttribute:Attribute { public PoolAttribute(Type pool){} }
    public class CustomIDAttribute:Attribute { public CustomIDAttribute(string id){} }
}
namespace HarmonyLib {
    public class HarmonyPatchAttribute:Attribute { public HarmonyPatchAttribute(Type t,string name){} }
    public class HarmonyPostfixAttribute:Attribute {}
}
namespace MegaCrit.Sts2.Core {
    namespace Combat {} namespace Commands {} namespace Entities.Cards {} namespace Entities.Creatures {}
    namespace Entities.Players {} namespace GameActions.Multiplayer {} namespace Models.CardPools {}
}
namespace ClaudeLady { public class LadyClaude {} }
namespace Liubai {
    public class ModelDb { public static void Init(){} }
    public enum TargetType {Default}
    public enum Answer {None,Continue,Change}
    public enum CardKeyword {Retain,Exhaust}
    public enum CardType {Skill}
    public enum CardRarity {Token}
    public enum PileType {Hand}
    public enum CardMultiplayerConstraint {MultiplayerOnly}
    public class TokenCardPool {}
    public class LiuBai {}
    public class PlayerChoiceContext {}
    public class CombatManager {
        public static CombatManager Instance = new();
        public bool IsOverOrEnding;
    }
    public class Room {
        public List<Player> Players = [];
        public T CreateCard<T>(Player owner) where T:CardModel,new() => new T{Owner=owner};
    }
    public class Creature {
        public bool IsAlive=true;
        public Player? Player;
        public Room? CombatState;
    }
    public class Player {
        public object Character;
        public Creature Creature;
        public State? PlayerCombatState = new();
        public int Guard;
        public Player(object role,Room room) {
            Character=role; Creature=new(){Player=this,CombatState=room}; room.Players.Add(this);
        }
    }
    public class CardPile { public const int MaxCardsInHand=10; public List<CardModel> Cards=[]; }
    public class State {
        public CardPile Hand=new(),DrawPile=new(),DiscardPile=new(),ExhaustPile=new();
        public CardPile[] All=>[Hand,DrawPile,DiscardPile,ExhaustPile];
    }
    public class CardModel {public Player Owner=null!; public bool HasBeenRemovedFromState;}
    public class CardPlay {public Creature? Target; public bool IsAutoPlay;}
    public record Number(string Key,int BaseValue,int Plus);
    public record Recipe(string Id,int Cost,int Up,CardType Kind,CardRarity Rarity,TargetType Target,
        CardKeyword[] Keywords,string[] Tags, Number[] Vars);
    public abstract class InkCard:CardModel {
        public Recipe Definition;
        protected Dictionary<string,Number> DynamicVars;
        public InkCard(Recipe recipe){
            Definition=recipe;
            DynamicVars=recipe.Vars.ToDictionary(n=>n.Key);
        }
        public void Upgrade() {var n=DynamicVars["Ink1"];DynamicVars[n.Key]=n with{BaseValue=n.Plus};}
        public bool IsMutable=true,IsInCombat=true;
        public object? RunState=new();
        protected virtual bool IsPlayable=>true;
        public bool Playable=>IsPlayable;
        public abstract TargetType TargetType {get;}
        public abstract bool IsAllowedInBlitz {get;}
        public abstract CardMultiplayerConstraint MultiplayerConstraint {get;}
        protected abstract Task OnPlay(PlayerChoiceContext c,CardPlay play);
        public Task Play(CardPlay play,Answer answer) {
            Ink.For(Owner).Beats[play]=new(answer);
            return OnPlay(new(),play);
        }
    }
    internal static class Ink {
        static Dictionary<State,Turn> turns=new();
        public static Turn For(Player player) {
            var key=player.PlayerCombatState!;
            if(!turns.TryGetValue(key,out var turn))turns[key]=turn=new(player);
            return turn;
        }
        public static Task Guard(Player p,int n){p.Guard+=n;return Task.CompletedTask;}
    }
    public static class InkMotion {public const int BloomMs=200;}
    public static class CreatureCmd {
        public static Action? DuringAnim;
        public static Task TriggerAnim(Creature p,string name,float ms) {
            DuringAnim?.Invoke();DuringAnim=null;return Task.CompletedTask;
        }
    }
    public static class CardPileCmd {
        public static Task AddGeneratedCardToCombat(CardModel c,PileType pile,Player p){
            if(c.Owner!=p || pile!=PileType.Hand) throw new Exception("wrong hand");
            p.PlayerCombatState!.Hand.Cards.Add(c);return Task.CompletedTask;
        }
        public static Task RemoveFromCombat(CardModel c,bool silent){
            foreach(var pile in c.Owner.PlayerCombatState!.All)pile.Cards.Remove(c);
            c.HasBeenRemovedFromState=true;return Task.CompletedTask;
        }
    }
    public record Beat(Answer Answer);
    internal sealed partial class Turn(Player player) {
        internal readonly Player Player=player;
        public bool DuringTurn=true,Ended;
        public CardModel? Last;
        public int NextEnergy;
        public Dictionary<CardPlay,Beat> Beats=new();
    }
    public abstract class Hooks {
        public abstract Task AfterDeath(PlayerChoiceContext choiceContext,Creature creature,CardModel? source,
            bool wasRemovalPrevented,float deathAnimLength);
    }
    public sealed partial class InkHooks:Hooks {}
}