using Godot;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;

namespace Liubai;

public sealed partial class InkHooks
{
    // Presence only. Never infer a power from a card cue, or count an application
    // which was prevented. A second copy of a power lights the same object.
    private static int SceneryFor(Creature owner)
    {
        int mask = 0;
        if (owner.GetPowerAmount<AuraU28>() > 0) mask |= 1 << 0;
        if (owner.GetPowerAmount<AuraU29>() > 0) mask |= 1 << 1;
        if (owner.GetPowerAmount<AuraU30>() > 0) mask |= 1 << 2;
        if (owner.GetPowerAmount<AuraU31>() > 0) mask |= 1 << 3;
        if (owner.GetPowerAmount<AuraU32>() > 0) mask |= 1 << 4;
        if (owner.GetPowerAmount<AuraU33>() > 0) mask |= 1 << 5;
        if (owner.GetPowerAmount<AuraU34>() > 0) mask |= 1 << 6;
        if (owner.GetPowerAmount<AuraU35>() > 0) mask |= 1 << 7;
        if (owner.GetPowerAmount<AuraR18>() > 0) mask |= 1 << 8;
        if (owner.GetPowerAmount<AuraR19>() > 0) mask |= 1 << 9;
        if (owner.GetPowerAmount<AuraR20>() > 0) mask |= 1 << 10;
        if (owner.GetPowerAmount<AuraR21>() > 0) mask |= 1 << 11;
        if (owner.GetPowerAmount<AuraR22>() > 0) mask |= 1 << 12;
        if (owner.GetPowerAmount<AuraR23>() > 0) mask |= 1 << 13;
        if (owner.GetPowerAmount<AuraR24>() > 0) mask |= 1 << 14;
        if (owner.GetPowerAmount<AuraR25>() > 0) mask |= 1 << 15;
        if (owner.GetPowerAmount<AuraR26>() > 0) mask |= 1 << 16;
        if (owner.GetPowerAmount<AuraA02>() > 0) mask |= 1 << 17;
        if (owner.GetPowerAmount<AuraM04>() > 0) mask |= 1 << 18;
        return mask;
    }

    private static int VisibleScenery(Node body, NCombatRoom room)
    {
        if (CombatManager.Instance.IsOverOrEnding) return 0;
        foreach (var actor in room.CreatureNodes)
        {
            if (!CueReady(actor) || !ReferenceEquals(actor.Visuals, body)) continue;
            var entity = actor.Entity;
            if (entity is { IsAlive: true } && entity.Player?.Character is LiuBai &&
                ReferenceEquals(entity.Player.Creature, entity) && entity.Player.PlayerCombatState != null)
                return SceneryFor(entity);
            break;
        }
        return 0;
    }

    // The timer is a private child of this one visual. It follows tree pause and
    // destruction. There is no singleton subscription or retained combat model.
    // This also restores an existing display after rejoining an active battle.
    internal static void AttachScenery(Node body)
    {
        var watch = new Godot.Timer { Name = "InkScenery", WaitTime = .10, Autostart = true, OneShot = false };
        int last = -1;
        Node2D? lastPuppet = null;
        void Refresh()
        {
            try
            {
                if (!NGame.IsMainThread() || !CueReady(body)) return;
                var puppet = body.GetNodeOrNull<Node2D>("Visuals/Puppet");
                if (!CueReady(puppet)) { last = -1; lastPuppet = null; return; }
                int next = CueRoom() is { } room ? VisibleScenery(body, room) : 0;
                if (last == next && ReferenceEquals(lastPuppet, puppet)) return;
                if (!puppet.HasMethod("cue_scenery") || puppet.GetMethodArgumentCount("cue_scenery") != 1) return;
                puppet.Call("cue_scenery", next);
                last = next;
                lastPuppet = puppet;
            }
            catch (Exception) { /* Scene replacement can invalidate the target. Retry the next tick. */ }
        }
        watch.Timeout += Refresh;
        body.AddChild(watch, false, Node.InternalMode.Back);
    }
}
