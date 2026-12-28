using MegaCrit.Sts2.Core.CardSelection;
using MegaCrit.Sts2.Core.Combat;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.Hooks;
using MegaCrit.Sts2.Core.Localization;

namespace Liubai;

public abstract partial class InkCard
{
    private bool CanChooseNow => Owner.Creature.IsAlive && Owner.PlayerCombatState != null
        && !CombatManager.Instance.IsOverOrEnding;

    private int HandRoom => Owner.PlayerCombatState is { } state
        ? Math.Max(0, CardPile.MaxCardsInHand - state.Hand.Cards.Count) : 0;

    private CardSelectorPrefs ChoicePrefs(int min, int max, CardModel[]? order = null)
    {
        var prompt = LocString.GetIfExists("cards", Id.Entry + ".selection") ?? TitleLocString;
        return new CardSelectorPrefs(prompt, min, max)
        {
            Cancelable = min == 0,
            RequireManualConfirmation = true,
            Comparison = order == null ? null : (a, b) =>
                Array.IndexOf(order, a).CompareTo(Array.IndexOf(order, b))
        };
    }

    private async Task<CardModel[]> ChooseHandCards(PlayerChoiceContext ctx, int min, int max,
        Func<CardModel, bool>? filter = null, bool toDiscard = false)
    {
        if (!CanChooseNow) return [];
        bool Accept(CardModel c) => c != this && (filter == null || filter(c));
        int limit = Math.Min(max, Owner.PlayerCombatState!.Hand.Cards.Count(Accept));
        if (limit < 1 || limit < min) return [];
        var prefs = ChoicePrefs(min, limit);
        var chosen = toDiscard
            ? await CardSelectCmd.FromHandForDiscard(ctx, Owner, prefs, Accept, this)
            : await CardSelectCmd.FromHand(ctx, Owner, prefs, Accept, this);
        return chosen.Where(c => c.Pile?.Type == PileType.Hand && Accept(c)).ToArray();
    }

    private async Task<CardModel?> ChooseDiscard(PlayerChoiceContext ctx, bool optional = false)
    {
        var pick = (await ChooseHandCards(ctx, optional ? 0 : 1, 1, toDiscard: true)).FirstOrDefault();
        if (pick != null) await CardCmd.Discard(ctx, pick);
        return pick;
    }

    private async Task<CardModel?> ChooseRetain(PlayerChoiceContext ctx)
    {
        var picks = await ChooseHandCards(ctx, 0, 1,
            c => !c.ShouldRetainThisTurn && !c.Keywords.Contains(CardKeyword.Ethereal));
        foreach (var pick in picks) CardCmd.ApplySingleTurnRetain(pick);
        return picks.FirstOrDefault(c=>c.ShouldRetainThisTurn);
    }

    private async Task<CardModel?> PlaceHandCardOnTop(PlayerChoiceContext ctx)
    {
        var pick = (await ChooseHandCards(ctx, 0, 1)).FirstOrDefault();
        if (pick == null) return null;
        var moved = await CardPileCmd.Add(pick, PileType.Draw, CardPilePosition.Top);
        return moved.success && moved.targetPile == PileType.Draw ? pick : null;
    }

    // 锁住原来选中的实体，消耗触发带来的新手牌不进入本次材料。自身消耗留给原生结果牌堆。
    private async Task<int> ExhaustMaterials(PlayerChoiceContext ctx, int max, bool required = false,
        bool wholeHand = false)
    {
        if (!CanChooseNow) return 0;
        var picks = wholeHand
            ? Owner.PlayerCombatState!.Hand.Cards.Where(c => c != this).ToArray()
            : await ChooseHandCards(ctx, required ? 1 : 0, max);
        int actual = 0;
        foreach (var pick in picks)
        {
            if (!CanChooseNow) break;
            if (pick.Pile?.Type != PileType.Hand) continue;
            var moved = await CardCmd.Exhaust(ctx, pick);
            if (moved is { success: true, targetPile: PileType.Exhaust }) ++actual;
        }
        return actual;
    }

    private async Task<CardModel[]> ChoosePileCards(PlayerChoiceContext ctx, PileType from, int min, int max,
        Func<CardModel, bool>? filter = null)
    {
        if (!CanChooseNow || CardPile.Get(from, Owner) is not { } pile) return [];
        int limit = Math.Min(max, filter == null ? pile.Cards.Count : pile.Cards.Count(filter));
        if (limit < 1 || limit < min) return [];
        var picks = await CardSelectCmd.FromCombatPile(ctx, pile, Owner, ChoicePrefs(min, limit), filter);
        return picks.Where(c => c.Pile == pile).ToArray();
    }

    private async Task<bool> RecoverToTop(PlayerChoiceContext ctx, CardType type, bool optional)
    {
        var picks = await ChoosePileCards(ctx, PileType.Discard, optional ? 0 : 1, 1, c => c.Type == type);
        if (picks.Length==0) return false;
        var moved = await CardPileCmd.Add(picks[0], PileType.Draw, CardPilePosition.Top);
        return moved.success && moved.targetPile == PileType.Draw;
    }

    // 拿回、检索和查看牌顶不触发抽牌，也不在空抽堆时主动洗牌。
    private async Task TakeIntoHand(IEnumerable<CardModel> cards, PileType from, int discount = 0)
    {
        foreach (var card in cards)
        {
            if (!CanChooseNow || HandRoom == 0) break;
            if (card.Pile?.Type != from) continue;
            var moved = await CardPileCmd.Add(card, PileType.Hand);
            if (discount > 0 && moved.success && moved.cardAdded.Pile?.Type == PileType.Hand
                && !moved.cardAdded.EnergyCost.CostsX)
                moved.cardAdded.EnergyCost.AddThisTurn(-discount, reduceOnly: true);
        }
    }

    private async Task<CardModel[]> ChooseFromTop(PlayerChoiceContext ctx, int look, int min, int max,
        Func<CardModel, bool>? filter = null)
    {
        if (!CanChooseNow) return [];
        var top = Owner.PlayerCombatState!.DrawPile.Cards.Take(look).ToArray();
        if (top.Length == 0) return [];
        var options = filter == null ? top : top.Where(filter).ToArray();
        int limit = Math.Min(max, options.Length);
        // 满手的摘星、倒悬筛掉的能力与 X 牌仍要能看到。仅预览，不移动任何实例。
        if (limit == 0 || options.Length != top.Length)
        {
            CardCmd.Preview(top, 1.2f);
            await Cmd.CustomScaledWait(0.7f, 1.2f);
        }
        if (limit < 1 || limit < min || !CanChooseNow) return [];
        var picks = await CardSelectCmd.FromSimpleGrid(ctx, options, Owner, ChoicePrefs(min, limit, options));
        return picks.Where(c => c.Pile?.Type == PileType.Draw).ToArray();
    }

    private bool EligibleForAutoPlay(CardModel candidate)
    {
        if (candidate is C17 or U26 || candidate.Type is not (CardType.Attack or CardType.Skill) || Ink.BaseCost(candidate) < 0
            || candidate.HasStarCostX || candidate.Keywords.Contains(CardKeyword.Unplayable)) return false;
        // 免费打出时无须付费。卡牌自身的限制、存活队友和自动出牌的钩子仍要满足。
        candidate.CanPlay(out var reason, out _);
        const UnplayableReason ignore = UnplayableReason.EnergyCostTooHigh | UnplayableReason.StarCostTooHigh
            | UnplayableReason.BlockedByHook;
        return (reason & ~ignore) == UnplayableReason.None
            && CombatState != null && Hook.ShouldPlay(CombatState, candidate, out _, AutoPlayType.Default);
    }
}
