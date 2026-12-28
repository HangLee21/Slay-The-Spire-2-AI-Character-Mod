using Godot;
using System.Runtime.CompilerServices;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

// Only read the actual defender. A positive cost, a gain request, and a
// broken shield notification by themselves do not count as a damaging hit.
public sealed partial class InkHooks
{
    private static readonly ConditionalWeakTable<Node2D, WingWatch> WingWatches = new();

    private sealed class WingWatch(Creature owner, Node2D host)
    {
        private bool? _last;
        internal bool Owns(Creature body) => ReferenceEquals(body, owner);
        internal void Connect()
        {
            host.TreeExiting += Disconnect;
            owner.BlockChanged += Refresh;
        }

        internal void Disconnect()
        {
            owner.BlockChanged -= Refresh;
            if (GodotObject.IsInstanceValid(host)) host.TreeExiting -= Disconnect;
            WingWatches.Remove(host);
        }

        private void Refresh(int _, int __)
        {
            try
            {
                if (!NGame.IsMainThread() || !CueReady(host)) return;
                Update();
            }
            catch (Exception) { /* No animation failure may interrupt a game command. */ }
        }

        internal void Update()
        {
            bool held = owner.Block > 0 && owner.IsAlive;
            if (_last == held) return;
            if (CueRoom() is not { } room ||
                !ReferenceEquals(CuePuppet(room, owner, "cue_ward", 1), host)) return;
            host.Call("cue_ward", held);
            _last = held;
        }
    }

    private static Node2D? WatchWing(Creature body)
    {
        if (body.Player?.Character is not LiuBai || !body.IsAlive ||
            !ReferenceEquals(body.Player.Creature, body) || CueRoom() is not { } room ||
            CuePuppet(room, body, "cue_ward", 1) is not { } puppet) return null;
        if (WingWatches.TryGetValue(puppet, out var watch) && !watch.Owns(body))
        {
            watch.Disconnect();
            watch = null;
        }
        if (watch == null)
        {
            watch = new WingWatch(body, puppet);
            WingWatches.Add(puppet, watch);
            try { watch.Connect(); }
            catch { watch.Disconnect(); throw; }
        }
        watch.Update();
        return puppet;
    }

    private static void ResumeWing(Creature body)
    {
        try { if (body.Block > 0) WatchWing(body); }
        catch (Exception) { /* Preserve the regular card cue on a stale rig. */ }
    }

    // Listen before a gain so that a prevented gain never raises the wing.
    public override Task BeforeBlockGained(Creature creature, decimal amount, ValueProp props, CardModel? cardSource)
    {
        try { if (amount > 0) WatchWing(creature); }
        catch (Exception) { /* An absent rig is valid, e.g. a replacement skin. */ }
        return Task.CompletedTask;
    }

    public override Task AfterDamageReceived(PlayerChoiceContext choiceContext, Creature target,
        DamageResult result, ValueProp props, Creature? dealer, CardModel? cardSource)
    {
        try
        {
            if (dealer?.IsEnemy != true || result.BlockedDamage <= 0 || result.WasTargetKilled ||
                WatchWing(result.Receiver) is not { } puppet ||
                !puppet.HasMethod("cue_parry") || puppet.GetMethodArgumentCount("cue_parry") != 1 ||
                !FirstCue(result)) return Task.CompletedTask;

            // A perfectly matched block gets a clean release, even if the
            // base game describes the zero balance as a block break.
            int impact = result.UnblockedDamage > 0 ? 3 :
                (result.WasBlockBroken || result.Receiver.Block <= 0 ? 2 : 1);
            puppet.Call("cue_parry", impact);
        }
        catch (Exception) { /* A disappearing actor must not delay combat. */ }
        return Task.CompletedTask;
    }
}
