using System.Diagnostics.CodeAnalysis;
using Godot;

// 只给本项目编译出的替身补齐受击通知。原有战斗检查不依赖渲染层。
namespace BaseLib.Abstracts
{
    public abstract partial class CustomSingletonModel
    {
        public abstract Task BeforeBlockGained(Creature creature, decimal amount, ValueProp props, CardModel? cardSource);
        public abstract Task AfterDamageReceived(PlayerChoiceContext choiceContext, Creature target,
            DamageResult result, ValueProp props, Creature? dealer, CardModel? cardSource);
        public abstract Task AfterDamageGiven(PlayerChoiceContext choiceContext, Creature? dealer,
            DamageResult result, ValueProp props, Creature target, CardModel? cardSource);
    }
}

namespace MegaCrit.Sts2.Core.Entities.Creatures
{
    public sealed partial record DamageResult
    {
        public Creature Receiver => Target;
        public int BlockedDamage, UnblockedDamage;
        public int TotalDamage => BlockedDamage + UnblockedDamage;
        public bool WasTargetKilled, WasFullyBlocked, WasBlockBroken;
    }
}

namespace Godot
{
    public static class DisplayServer
    {
        public static string Name = "window";
        public static string GetName() => Name;
    }

    public static class VectorChecks
    {
        public static bool IsFinite(this Vector2 v) => float.IsFinite(v.X) && float.IsFinite(v.Y);
    }

    public class GodotObject
    {
        public bool Valid = true;
        public static bool IsInstanceValid([NotNullWhen(true)] GodotObject? obj) => obj is { Valid: true };
    }

    public class Node : GodotObject
    {
        public enum InternalMode { Front, Back }
        public Timer? Pulse;
        public void AddChild(Timer watch, bool named, InternalMode side)
        {
            if (named || side != InternalMode.Back || Pulse != null) throw new InvalidOperationException();
            Pulse = watch;
        }
        public event Action? TreeExiting;
        public void ExitTree() { TreeExiting?.Invoke(); InTree=false; }
        public bool Queued, ThrowCall, InTree = true, Ready = true;
        public bool IsInsideTree() => InTree;
        public bool IsNodeReady() => Ready;
        public bool IsQueuedForDeletion() => Queued;
        public readonly Dictionary<string, int> Api = new() { ["cue_card"] = 4, ["cue_impact"] = 5 };
        public bool HasMethod(string name) => Api.ContainsKey(name);
        public int GetMethodArgumentCount(string name) => Api[name];
        public Node2D? Puppet;
        public int Attempts;
        public readonly List<(string Name, object[] Args)> Events = [];
        public T? GetNodeOrNull<T>(string path) where T : class =>
            path == "Visuals/Puppet" ? Puppet as T : null;

        public void Call(string name, params object[] args)
        {
            ++Attempts;
            if (ThrowCall) throw new InvalidOperationException("模拟脚本不可用");
            if (Api[name] != args.Length) throw new InvalidOperationException("脚本参数数量不符");
            Events.Add((name, args));
        }
    }

    public class Node2D : Node { public Vector2 GlobalPosition; }
    public class Control : Node;
}

namespace MegaCrit.Sts2.Core.Helpers
{
    public static class NonInteractiveMode { public static bool IsActive; }
}

namespace MegaCrit.Sts2.Core.Nodes
{
    public static class NGame
    {
        public static bool MainThread = true;
        public static bool IsMainThread() => MainThread;
    }
}

namespace MegaCrit.Sts2.Core.Rooms
{
    public enum CombatRoomMode { ActiveCombat, VisualOnly, FinishedCombat }
}

namespace MegaCrit.Sts2.Core.Nodes.Rooms
{
    public sealed class MockVisuals : Node2D { public readonly Node2D VfxSpawnPosition = new(); }

    public sealed class NCreature : Node
    {
        public required Creature Entity;
        public readonly MockVisuals Visuals = new() { Puppet = new Node2D() };
        public Vector2 VfxSpawnPosition => Visuals.VfxSpawnPosition.GlobalPosition;
    }

    public sealed class NCombatRoom : Node
    {
        public IEnumerable<NCreature> CreatureNodes => Active.Values;
        public static NCombatRoom? Instance;
        public CombatRoomMode Mode = CombatRoomMode.ActiveCombat;
        public readonly Control CombatVfxContainer = new();
        public readonly Dictionary<Creature, NCreature> Active = new(ReferenceEqualityComparer.Instance);
        public readonly Dictionary<Creature, NCreature> Dying = new(ReferenceEqualityComparer.Instance);
        public NCreature? GetCreatureNode(Creature c) => Active.GetValueOrDefault(c);
        public NCreature? GetCreatureNodeIncludingDying(Creature c) =>
            GetCreatureNode(c) ?? Dying.GetValueOrDefault(c);

        public NCreature Add(Creature c, float x, float y)
        {
            var node = Active[c] = new NCreature { Entity = c };
            node.Visuals.VfxSpawnPosition.GlobalPosition = new Vector2(x, y);
            return node;
        }
    }
}
