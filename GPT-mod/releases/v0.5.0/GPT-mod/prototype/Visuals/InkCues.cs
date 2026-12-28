using System.Diagnostics.CodeAnalysis;
using System.Runtime.CompilerServices;
using Godot;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Creatures;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Helpers;
using MegaCrit.Sts2.Core.Nodes;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Rooms;
using MegaCrit.Sts2.Core.ValueProps;

namespace Liubai;

public sealed partial class InkHooks
{
    // 只按本次出牌或本段伤害对象去重。同牌重演、群攻、多段都各有自己的对象。
    // 仅在主线程访问，弱键不延长牌、玩家或战斗的寿命。
    private static readonly ConditionalWeakTable<object, object> ShownCues = new();
    private static bool FirstCue(object occurrence)
    {
        if (ShownCues.TryGetValue(occurrence, out _)) return false;
        ShownCues.Add(occurrence, new object());
        return true;
    }

    private static bool CueReady([NotNullWhen(true)] Node? node) =>
        GodotObject.IsInstanceValid(node) && !node.IsQueuedForDeletion() &&
        node.IsInsideTree() && node.IsNodeReady();

    private static NCombatRoom? CueRoom()
    {
        if (NonInteractiveMode.IsActive || !NGame.IsMainThread() ||
            DisplayServer.GetName() == "headless") return null;
        var room = NCombatRoom.Instance;
        return CueReady(room) && room.Mode == CombatRoomMode.ActiveCombat ? room : null;
    }

    private static Node2D? CuePuppet(NCombatRoom room, Creature body, string method, int arity)
    {
        var actor = room.GetCreatureNode(body);
        if (!CueReady(actor) || !CueReady(actor.Visuals)) return null;
        var puppet = actor.Visuals.GetNodeOrNull<Node2D>("Visuals/Puppet");
        return CueReady(puppet) && puppet.HasMethod(method) &&
            puppet.GetMethodArgumentCount(method) == arity ? puppet : null;
    }

    static partial void CueCard(CardPlay play, Beat beat)
    {
        try
        {
            if (play.Card is not InkCard card || play.Player.Character is not LiuBai ||
                !ReferenceEquals(card.Owner, play.Player) || CueRoom() is not { } room ||
                CuePuppet(room, play.Player.Creature, "cue_card", 4) is not { } puppet ||
                !FirstCue(play)) return;
            ResumeWing(play.Player.Creature);
            // Enter 已消费结。只读取此次出牌锁定的原结与应答，自动出牌也不会误读上次。
            puppet.Call("cue_card", card.Code, (int)beat.Open, (int)beat.Answer, card.IsUpgraded);
        }
        catch (Exception) { /* 纯演出。场景已卸载或脚本不可用时不打断出牌。 */ }
    }

    public override Task AfterDamageGiven(PlayerChoiceContext choiceContext, Creature? dealer,
        DamageResult result, ValueProp props, Creature target, CardModel? cardSource)
    {
        Turn.CreditHit(dealer,cardSource,result.Receiver,result.TotalDamage);
        try
        {
            // 结算后、死亡移除前。取整后总量为零也可能触发原生的完全格挡。
            if (cardSource is InkCard card && dealer?.Player?.Character is LiuBai &&
                ReferenceEquals(card.Owner, dealer.Player) && ReferenceEquals(card.Owner.Creature, dealer) &&
                result.Receiver.IsEnemy && (result.TotalDamage > 0 || result.WasFullyBlocked) &&
                CueRoom() is { } room &&
                CuePuppet(room, dealer, "cue_impact", 5) is { } puppet)
            {
                var hit = room.GetCreatureNodeIncludingDying(result.Receiver);
                var container = room.CombatVfxContainer;
                if (CueReady(hit) && CueReady(hit.Visuals) && CueReady(hit.Visuals.VfxSpawnPosition) &&
                    CueReady(container))
                {
                    var world = hit.VfxSpawnPosition;
                    if (world.IsFinite() && FirstCue(result))
                        puppet.Call("cue_impact", card.Code, container, world,
                            result.WasFullyBlocked || result.UnblockedDamage == 0, result.WasTargetKilled);
                }
            }
        }
        catch (Exception) { /* 不把视觉层失败传给伤害或死亡结算。 */ }
        return Task.CompletedTask;
    }
}
