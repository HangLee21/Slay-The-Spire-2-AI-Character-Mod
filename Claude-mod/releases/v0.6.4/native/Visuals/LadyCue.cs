using System.Runtime.CompilerServices;
using Godot;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Rooms;

namespace ClaudeLady;

// One-way adapter. The presentation never consumes an action or waits for a tween.
internal static class LadyCue
{
    private static readonly ConditionalWeakTable<Node2D, Guard> Guards = new();
    private static readonly ConditionalWeakTable<object, object> Hits = new();
    private static bool Valid(Node? n) => GodotObject.IsInstanceValid(n) && n!.IsInsideTree()
        && n.IsNodeReady() && !n.IsQueuedForDeletion();
    private static NCombatRoom? Current()
    {
        if (NonInteractiveMode.IsActive || !NGame.IsMainThread() || DisplayServer.GetName()=="headless")
            return null;
        var room=NCombatRoom.Instance;
        return Valid(room) && room!.Mode==CombatRoomMode.ActiveCombat ? room : null;
    }
    private static Node2D? Part(NCombatRoom room, Creature owner, string child, string method)
    {
        var body=room.GetCreatureNode(owner);
        if (!Valid(body) || !Valid(body!.Visuals)) return null;
        var n=body.Visuals.GetNodeOrNull<Node2D>("Visuals/"+child);
        return Valid(n) && n!.HasMethod(method) ? n : null;
    }

    // Listen for the actual block total. A prevented gain never opens the fan.
    private sealed class Guard(Creature owner, Node2D rig)
    {
        private bool? raised;
        internal bool BelongsTo(Creature body) => ReferenceEquals(body, owner);
        internal void Attach()
        {
            rig.TreeExiting += Detach;
            owner.BlockChanged += Change;
        }
        internal void Detach()
        {
            owner.BlockChanged -= Change;
            if (GodotObject.IsInstanceValid(rig)) rig.TreeExiting -= Detach;
            Guards.Remove(rig);
        }
        internal void Change(int before=0,int after=0)
        {
            try
            {
                if(!NGame.IsMainThread() || !Valid(rig)) return;
                bool next=owner.IsAlive && owner.Block>0;
                if(raised==next) return;
                rig.Call("set_guarded",next);
                raised=next;
            }
            catch(Exception) { /* The actor may leave the tree in this callback. */ }
        }
    }
    private static void Track(Creature body, Node2D rig)
    {
        if (!rig.HasMethod("set_guarded")) return;
        if(Guards.TryGetValue(rig,out var g) && !g.BelongsTo(body))
        {
            g.Detach();
            g=null;
        }
        if(g==null)
        {
            g=new Guard(body,rig);
            Guards.Add(rig,g);
            try { g.Attach(); }
            catch { g.Detach(); throw; }
        }
        g.Change();
    }
    internal static void SetDial(Player player,int ticks,bool onTime=false)
    {
        try
        {
            if(player.Character is not LadyClaude || Current() is not { } room) return;
            var body=player.Creature;
            Project(player);
            Part(room,body,"Petals","set_dial")?.Call("set_dial",Math.Clamp(ticks,0,2),
                onTime,body.GetPowerAmount<AuraR26>()>0);
            if(Part(room,body,"Dancer","set_guarded") is { } rig) Track(body,rig);
        }
        catch(Exception) { /* Optional visuals; no changes to the watch. */ }
    }

    // The live power list is authoritative, even when a fight was restored or a power removed.
    internal static void Project(Player p)
    {
        try
        {
            if(p.Character is not LadyClaude || Current() is not { } room ||
               Part(room,p.Creature,"Reverie","set_powers") is not { } stage) return;
            var a=Auras.Capture(p.Creature);
            int mask=0;
            if(a.U10>0) mask|=1<<0;
            if(a.U11>0) mask|=1<<1;
            if(a.U12>0) mask|=1<<2;
            if(a.U30>0) mask|=1<<3;
            if(a.U31>0) mask|=1<<4;
            if(a.U32>0) mask|=1<<5;
            if(a.U33>0) mask|=1<<6;
            if(a.U34>0) mask|=1<<7;
            if(a.U35>0) mask|=1<<8;
            if(a.R06>0) mask|=1<<9;
            if(a.R07>0) mask|=1<<10;
            if(a.R08>0) mask|=1<<11;
            if(a.R22>0) mask|=1<<12;
            if(a.R23>0) mask|=1<<13;
            if(a.R24>0) mask|=1<<14;
            if(a.R25>0) mask|=1<<15;
            if(a.R26>0) mask|=1<<16;
            if(a.A02>0) mask|=1<<17;
            stage.Call("set_powers",mask,p.Creature.CombatState?.Players.Count>1);
        }
        catch(Exception) { /* A stale view cannot invalidate a power. */ }
    }
    internal static void Flash(Player p,string code,int kind=0)
    {
        try
        {
            if(p.Character is LadyClaude && Current() is { } room)
                Part(room,p.Creature,"Reverie","respond")?.Call("respond",code,kind);
        }
        catch(Exception) { /* Combat can end during a multi-target effect. */ }
    }
    internal static void Clear(Player p)
    {
        try
        {
            if(p.Character is LadyClaude && Current() is { } room)
                Part(room,p.Creature,"Reverie","clear_stage")?.Call("clear_stage");
        }
        catch(Exception) { /* Normal room teardown will also release the set. */ }
    }
    internal static void Song(Player player)
    {
        try
        {
            if(player.Character is LadyClaude && Current() is { } room)
                Part(room,player.Creature,"Petals","sing")?.Call("sing");
        }
        catch(Exception) { /* The room may already have closed. */ }
    }
    internal static void Prepare(LadyCard card,string clip,bool onTime,Creature? recipient=null)
    {
        try
        {
            if(card.Owner.Character is not LadyClaude || Current() is not { } room) return;
            var body=card.Owner.Creature;
            if(Part(room,body,"Dancer","cue_card") is not { } rig) return;
            var point=Vector2.Zero;
            if(recipient!=null && card is D01 or R13)
            {
                var target=room.GetCreatureNode(recipient);
                if (Valid(target) && Valid(target!.Visuals) && Valid(target.Visuals.VfxSpawnPosition)
                    && target.VfxSpawnPosition.IsFinite() && Math.Abs(rig.GlobalTransform.Determinant())>.00001f)
                    point=rig.ToLocal(target.VfxSpawnPosition);
            }
            rig.Call("cue_card",card.Code,clip,onTime,card.IsUpgraded,body.Block>0,point);
            Track(body,rig);
        }
        catch(Exception) { /* Fall back to the host's regular animation. */ }
    }
    internal static void Recall(Creature source, Creature protectedOne, bool debuff)
    {
        try
        {
            if(protectedOne.Player?.Character is not LadyClaude || Current() is not { } room ||
                Part(room,protectedOne,"Petals","recall") is not { } stage) return;
            var target=room.GetCreatureNodeIncludingDying(source);
            if(!Valid(target) || !Valid(target!.Visuals) || !Valid(target.Visuals.VfxSpawnPosition) ||
                Math.Abs(stage.GlobalTransform.Determinant())<=.00001f) return;
            var point=target.VfxSpawnPosition;
            if(point.IsFinite()) stage.Call("recall",stage.ToLocal(point),debuff);
        }
        catch(Exception) { /* A missing target must never affect the redirect. */ }
    }
    internal static void Impact(Creature? dealer,DamageResult result,CardModel? origin)
    {
        try
        {
            if(origin is not LadyCard card || dealer?.Player?.Character is not LadyClaude ||
                !ReferenceEquals(card.Owner.Creature,dealer) || !result.Receiver.IsEnemy ||
                (result.TotalDamage<=0 && !result.WasFullyBlocked) || Current() is not { } room ||
                Part(room,dealer,"Petals","impact") is not { } stage) return;
            var target=room.GetCreatureNodeIncludingDying(result.Receiver);
            var host=room.CombatVfxContainer;
            if(!Valid(host) || !Valid(target) || !Valid(target!.Visuals) ||
                !Valid(target.Visuals.VfxSpawnPosition)) return;
            Vector2 contact=target.VfxSpawnPosition;
            if (!contact.IsFinite() || Hits.TryGetValue(result,out _)) return;
            Hits.Add(result,new object());
            stage.Call("impact",card.Code,host,contact,result.WasFullyBlocked || result.UnblockedDamage==0);
        }
        catch(Exception) { /* Removing a foe must not abort the attack. */ }
    }
}
public sealed partial class LadyHooks
{
    public override Task AfterPowerAmountChanged(PlayerChoiceContext choiceContext,PowerModel power,
        decimal amount,Creature? applier,CardModel? cardSource)
    {
        try { if (power is LadyPower && power.Owner?.Player is { } p) LadyCue.Project(p); }
        catch(Exception) { /* Freed player. */ }
        return Task.CompletedTask;
    }
    public override Task AfterDamageGiven(PlayerChoiceContext choiceContext,Creature? dealer,
        DamageResult result,ValueProp props,Creature target,CardModel? cardSource)
    {
        LadyCue.Impact(dealer,result,cardSource);
        return Task.CompletedTask;
    }
}
