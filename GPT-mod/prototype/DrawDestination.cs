using System.Threading;
using HarmonyLib;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;

namespace Liubai;

// 换堆通知只给出落点。空抽堆的牌底和随机插入也可能恰好是第一张，
// 因此逆水梭还要核对这次 Add 明确要求的位置。只观察公共批量入口。
[HarmonyPatch(typeof(CardPileCmd), nameof(CardPileCmd.Add), new[] {
    typeof(IEnumerable<CardModel>), typeof(CardPile), typeof(CardPilePosition),
    typeof(AbstractModel), typeof(bool), typeof(bool)
})]
internal static class DrawDestination
{
    // 每次调用独占不可变记录，避免并发等待时共用同一个可变栈。
    internal sealed record Frame(CardPile? Draw, CardPilePosition Position, Frame? Caller);
    private static readonly AsyncLocal<Frame?> Current = new();

    internal static bool RequestedTop(CardPile pile) =>
        Current.Value is { Position: CardPilePosition.Top } frame && ReferenceEquals(frame.Draw, pile);

    [HarmonyPrefix]
    private static void Observe(CardPile newPile, CardPilePosition position, out Frame? __state)
    {
        var caller = Current.Value;
        var draw = newPile is { Type: PileType.Draw } ? newPile : null;
        // 普通的非抽堆命令无需创建记录。嵌套命令须暂时遮住外层的置顶请求。
        __state = draw == null && caller == null ? null : new Frame(draw, position, caller);
        if (__state != null) Current.Value = __state;
    }

    // 原方法交回 Task 时立即恢复调用者。未完成的 await 已捕获自己的执行上下文。
    // 同步抛错时也只还原上下文，不替换返回值或异常。
    [HarmonyFinalizer]
    private static void Restore(Frame? __state)
    {
        if (__state != null && ReferenceEquals(Current.Value, __state))
            Current.Value = __state.Caller;
    }
}
