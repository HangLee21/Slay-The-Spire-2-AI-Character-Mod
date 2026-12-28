using MegaCrit.Sts2.Core.CardSelection;
using MegaCrit.Sts2.Core.Commands;
using MegaCrit.Sts2.Core.Entities.Cards;
using MegaCrit.Sts2.Core.Entities.Players;
using MegaCrit.Sts2.Core.Events;
using MegaCrit.Sts2.Core.GameActions.Multiplayer;
using MegaCrit.Sts2.Core.HoverTips;
using MegaCrit.Sts2.Core.Models.Acts;
using MegaCrit.Sts2.Core.Nodes.CommonUi;
using MegaCrit.Sts2.Core.Nodes.Rooms;
using MegaCrit.Sts2.Core.Runs;
using MegaCrit.Sts2.Core.Runs.History;

namespace Liubai;

public sealed class AfterTheSpire : CustomEventModel
{
    public override ActModel[] Acts => [ModelDb.Act<Overgrowth>(), ModelDb.Act<Underdocks>()];
    public override string CustomInitialPortraitPath => "res://Liubai/art/story/E00.png";

    // RoomSet 还会按事件 ID 检查本局的 VisitedEventIds，读档也沿用原版记录。
    public override bool IsAllowed(IRunState runState) =>
        runState.Players.Count == 1 && runState.Players[0].Character is LiuBai &&
        runState.CurrentActIndex == 0 && runState.ActFloor >= 7 &&
        (runState.Act is Overgrowth or Underdocks) && base.IsAllowed(runState);

    private static bool CanRemove(Player player) =>
        player.Creature.MaxHp > 4 && player.Deck.Cards.Any(c => c.IsRemovable);

    private static bool CanChange(CardModel card) =>
        (card is B01 or B02) && card.Enchantment is null &&
        card.IsTransformable && !card.Keywords.Contains(CardKeyword.Eternal);

    // 原生 InitialOptionKey 只包含类名。这里保留 BaseLib 注册的完整前缀。
    private string Key(string choice) => $"{Id.Entry}.pages.INITIAL.options.{choice}";

    protected override IReadOnlyList<EventOption> GenerateInitialOptions()
    {
        var remove = Owner is null || CanRemove(Owner)
            ? new EventOption(this, FoldBoats, Key("S01"), Array.Empty<IHoverTip>())
                .ThatDecreasesMaxHp(4).ThatWontSaveToChoiceHistory()
            : LockedOption("S01", "LOCKED");

        var change = Owner is null || Owner.Deck.Cards.Any(CanChange)
            ? new EventOption(this, ChangeCourse, Key("S02"),
                HoverTipFactory.FromCard<B03>(), HoverTipFactory.FromCard<B04>())
                .ThatWontSaveToChoiceHistory()
            : LockedOption("S02", "LOCKED");

        var ticket = new EventOption(this, HandOverPen, Key("S03"), HoverTipFactory.FromRelic<L10>());
        return [remove, change, ticket];
    }

    private void ReturnToLetter()
    {
        // 取消后重新生成可点击的选项，避免复用 WasChosen 已置位的旧按钮。
        SetEventState(InitialDescription, GenerateInitialOptionsWrapper());
    }

    private void Finish(string branch)
    {
        // 选牌界面可以取消。S01/S02 确认后才记入航程，S03 由原版直接记录。
        if (branch != "S03" && Owner is { } player)
        {
            player.RunState.CurrentMapPointHistoryEntry?.GetEntry(player.NetId).EventChoices.Add(
                new EventOptionHistoryEntry { Title = L10NLookup(Key(branch) + ".title") });
        }

        NEventRoom.Instance?.SetPortrait(Art.Texture("story/E" + branch[1..]));
        SetEventFinished(PageDescription(branch));
    }

    private async Task FoldBoats()
    {
        var player = Owner!;
        var prefs = new CardSelectorPrefs(CardSelectorPrefs.RemoveSelectionPrompt, 1)
            { Cancelable = true, RequireManualConfirmation = true };
        var card = (await CardSelectCmd.FromDeckForRemoval(player, prefs)).FirstOrDefault();
        if (card is null || card.Pile != player.Deck || !card.IsRemovable || player.Creature.MaxHp <= 4)
        {
            ReturnToLetter();
            return;
        }

        await CardPileCmd.RemoveFromDeck(card);
        await CreatureCmd.LoseMaxHp(new BlockingPlayerChoiceContext(), player.Creature, 4, null);
        Finish("S01");
    }

    private async Task ChangeCourse()
    {
        var player = Owner!;
        var prefs = new CardSelectorPrefs(CardSelectorPrefs.TransformSelectionPrompt, 1)
            { Cancelable = true, RequireManualConfirmation = true };
        var card = (await CardSelectCmd.FromDeckGeneric(player, prefs, CanChange)).FirstOrDefault();
        if (card is null || card.Pile != player.Deck || !CanChange(card))
        {
            ReturnToLetter();
            return;
        }

        CardModel template = card is B01 ? ModelDb.Card<B03>() : ModelDb.Card<B04>();
        var replacement = player.RunState.CreateCard(template, player);
        if (card.IsUpgraded)
            CardCmd.Upgrade(replacement, CardPreviewStyle.None);
        await CardCmd.Transform(card, replacement);
        Finish("S02");
    }

    private async Task HandOverPen()
    {
        var player = Owner!;
        if (player.GetRelic<L10>() is null)
            await RelicCmd.Obtain<L10>(player);
        Finish("S03");
    }
}
