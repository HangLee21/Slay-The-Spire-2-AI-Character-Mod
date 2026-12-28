using Godot;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Rooms;

namespace ClaudeLady;

// Display-only projection. Keep animations off the command/turn-state path.
internal static class LadyCue
{
    internal static void SetDial(Player player, int ticks, bool onTime = false)
    {
        try
        {
            if (player.Character is not LadyClaude || NonInteractiveMode.IsActive ||
                !NGame.IsMainThread() || DisplayServer.GetName() == "headless") return;
            var room = NCombatRoom.Instance;
            if (room == null || !GodotObject.IsInstanceValid(room) ||
                !room.IsInsideTree() || room.Mode != CombatRoomMode.ActiveCombat) return;
            var actor = room.GetCreatureNode(player.Creature);
            var cue = actor?.Visuals?.GetNodeOrNull<Node2D>("Visuals/Petals");
            if (cue != null && GodotObject.IsInstanceValid(cue) &&
                cue.IsNodeReady() && !cue.IsQueuedForDeletion() && cue.HasMethod("set_dial"))
                cue.Call("set_dial", Math.Clamp(ticks, 0, 2), onTime, player.Creature.GetPowerAmount<AuraR26>() > 0);
        }
        catch (Exception) { /* A disappearing encounter must not interrupt the card play. */ }
    }
}
